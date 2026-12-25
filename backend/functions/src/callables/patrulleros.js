const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { admin, db } = require('../config/firebase');
const {
    ENFORCE_WEB_APP_CHECK,
    ENFORCE_PATRULLA_APP_CHECK,
} = require('../config/constants');
const { logger, withRequestId } = require('../config/logger');
const { usableDispatchPosition } = require('../../dispatch-location');
const {
    clasificarConfirmacionLlegada,
    getPrioridadEmergencia
} = require('../domain/emergencies');
const { registrarAuditoria } = require('../services/audit');
const { exigirAdministradorActivo } = require('../services/authGuards');
const { intentarAsignarUnidad } = require('../services/dispatch');
const {
    validateInput,
    crearPatrulleroSchema,
    editarPatrulleroSchema,
    confirmarLlegadaUnidadSchema,
    actualizarDisponibilidadUnidadSchema,
} = require('../services/validation');

exports.crearPatrullero = onCall({ enforceAppCheck: ENFORCE_WEB_APP_CHECK }, async (request) => {
    await exigirAdministradorActivo(request, 'Solo el ADMIN puede crear unidades móviles.');
    const meta = withRequestId({ callable: 'crearPatrullero', uid: request.auth.uid });
    const {
        email, password, nombre, turno, tipoServicio, unidad, placa, cip,
    } = validateInput(crearPatrulleroSchema, request.data);

    let createdUid = null;
    try {
        const userRecord = await admin.auth().createUser({
            email,
            password,
            displayName: nombre
        });

        const uid = userRecord.uid;
        createdUid = uid;
        await admin.auth().setCustomUserClaims(uid, {
            role: 'PATRULLERO',
            tipoServicio
        });

        await db.collection('patrulleros').doc(uid).set({
            id: uid,
            uid,
            activo: true,
            nombre,
            turno,
            email,
            tipoServicio,
            estado: 'FUERA_DE_SERVICIO',
            latitud: -11.9765,
            longitud: -76.7725,
            ultimaActualizacion: Date.now(),
            tokenFCM: '',
            unidad,
            placa: placa || '-',
            cip: cip || '-',
            emergenciasAtendidasHoy: 0,
            frenadasBruscasTotales: 0
        });

        await registrarAuditoria('PATRULLERO_CREADO', request.auth.uid, null,
            `Creado: ${unidad} (${tipoServicio})`);

        return { success: true, uid };
    } catch (error) {
        if (createdUid) {
            await db.collection('patrulleros').doc(createdUid).delete()
                .catch((err) => logger.warn('Error revirtiendo doc patrullero', { ...meta, error: err?.message }));
            await admin.auth().deleteUser(createdUid)
                .catch((err) => logger.warn('Error revirtiendo Auth patrullero', { ...meta, error: err?.message }));
        }
        logger.error('Error creando patrullero', { ...meta, error: error?.message || String(error) });
        throw new HttpsError('internal', error.message);
    }
});

exports.editarPatrullero = onCall({ enforceAppCheck: ENFORCE_WEB_APP_CHECK }, async (request) => {
    await exigirAdministradorActivo(request, 'Solo el ADMIN puede editar unidades móviles.');
    const meta = withRequestId({ callable: 'editarPatrullero', uid: request.auth.uid });
    const {
        uid, nombre, tipoServicio, unidad, placa, cip, turno,
    } = validateInput(editarPatrulleroSchema, request.data);

    try {
        const patrulleroActual = await db.collection('patrulleros').doc(uid).get();
        if (!patrulleroActual.exists) throw new HttpsError('not-found', 'La unidad no existe.');
        if (patrulleroActual.data().estado === 'EN_SERVICIO'
            && patrulleroActual.data().tipoServicio !== tipoServicio) {
            throw new HttpsError('failed-precondition', 'No se puede cambiar el servicio de una unidad durante una atención.');
        }
        const updateData = {
            nombre,
            tipoServicio,
            unidad,
            placa: placa || '-',
            cip: cip || '-'
        };
        if (turno !== undefined) updateData.turno = turno;
        await db.collection('patrulleros').doc(uid).update(updateData);

        await admin.auth().updateUser(uid, { displayName: nombre });
        await admin.auth().setCustomUserClaims(uid, { role: 'PATRULLERO', tipoServicio });

        await registrarAuditoria('PATRULLERO_EDITADO', request.auth.uid, null, `Editado: ${unidad} (${tipoServicio})`);
        return { success: true };
    } catch (error) {
        if (error instanceof HttpsError) throw error;
        logger.error('Error editando patrullero', { ...meta, error: error?.message || String(error) });
        throw new HttpsError('internal', error.message);
    }
});

exports.confirmarLlegadaUnidad = onCall({ enforceAppCheck: ENFORCE_PATRULLA_APP_CHECK }, async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Debe iniciar sesión como unidad.');

    const { emergenciaId } = validateInput(confirmarLlegadaUnidadSchema, request.data);

    const unidadUid = request.auth.uid;
    const unidadRef = db.collection('patrulleros').doc(unidadUid);
    const emergenciaRef = db.collection('emergencias').doc(emergenciaId);
    const auditoriaRef = db.collection('auditoria').doc();
    let yaConfirmada = false;

    await db.runTransaction(async (transaction) => {
        const [unidadSnap, emergenciaSnap] = await transaction.getAll(unidadRef, emergenciaRef);
        const clasificacion = clasificarConfirmacionLlegada(
            emergenciaSnap.exists ? emergenciaSnap.data() : null,
            unidadUid,
            unidadSnap.exists ? unidadSnap.data() : null
        );

        if (clasificacion === 'EMERGENCIA_INEXISTENTE') {
            throw new HttpsError('not-found', 'La emergencia no existe.');
        }
        if (clasificacion === 'UNIDAD_INEXISTENTE') {
            throw new HttpsError('permission-denied', 'La cuenta no corresponde a una unidad.');
        }
        if (clasificacion === 'UNIDAD_NO_ASIGNADA' || clasificacion === 'SERVICIO_INCOMPATIBLE') {
            throw new HttpsError('permission-denied', 'La unidad no está asignada a esta emergencia.');
        }
        if (clasificacion === 'ESTADO_INVALIDO' || clasificacion === 'UNIDAD_NO_EN_SERVICIO') {
            throw new HttpsError('failed-precondition', 'La emergencia o la unidad ya no admite confirmar llegada.');
        }
        if (clasificacion === 'YA_CONFIRMADA') {
            yaConfirmada = true;
            return;
        }

        const now = Date.now();
        transaction.update(emergenciaRef, {
            estado: 'EN_SITIO',
            horaLlegadaMs: now,
            ultimaActualizacionMs: now,
            gestionadoPor: unidadUid
        });
        transaction.set(auditoriaRef, {
            accion: 'UNIDAD_EN_SITIO',
            ejecutadoPor: unidadUid,
            emergenciaId,
            detalles: 'Estado final: EN_SITIO',
            timestamp: admin.firestore.FieldValue.serverTimestamp()
        });
    });

    return { success: true, estado: 'EN_SITIO', idempotente: yaConfirmada };
});

exports.actualizarDisponibilidadUnidad = onCall({ enforceAppCheck: ENFORCE_PATRULLA_APP_CHECK }, async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Debe iniciar sesión como unidad.');
    const unidadRef = db.collection('patrulleros').doc(request.auth.uid);
    const unidadSnap = await unidadRef.get();
    if (!unidadSnap.exists) throw new HttpsError('permission-denied', 'La cuenta no corresponde a una unidad.');

    const { estado: nuevoEstado, motivo } = validateInput(actualizarDisponibilidadUnidadSchema, request.data);
    if (nuevoEstado === 'FUERA_DE_SERVICIO' && motivo.length < 5) {
        throw new HttpsError('invalid-argument', 'Debe indicar el motivo de salida de servicio.');
    }
    const gpsDisponibilidad = nuevoEstado === 'DISPONIBLE'
        ? (await admin.database().ref(`tracking/patrulleros/${request.auth.uid}`).get()).val() : null;
    if (nuevoEstado === 'DISPONIBLE' && !usableDispatchPosition(gpsDisponibilidad)) {
        throw new HttpsError('failed-precondition', 'Activa el GPS y espera una ubicación precisa reciente antes de iniciar patrullaje.');
    }

    const asignadasSnap = await db.collection('emergencias')
        .where('patrullaAsignadaId', '==', request.auth.uid)
        .where('estado', 'in', ['DESPACHADA', 'EN_SITIO', 'COACCION', 'ESCALADA'])
        .get();
    const emergenciaActiva = asignadasSnap.docs.find((doc) =>
        ['DESPACHADA', 'EN_SITIO'].includes(doc.data().estado));
    if (nuevoEstado === 'DISPONIBLE' && emergenciaActiva) {
        throw new HttpsError('failed-precondition', 'La unidad no puede quedar disponible mientras atiende una emergencia.');
    }

    let emergenciaLiberada = null;
    await db.runTransaction(async (transaction) => {
        const unidadActual = await transaction.get(unidadRef);
        if (!unidadActual.exists) throw new HttpsError('not-found', 'La unidad ya no existe.');
        if (nuevoEstado === 'DISPONIBLE' && (unidadActual.data().estado === 'EN_SERVICIO'
            || !usableDispatchPosition(gpsDisponibilidad))) {
            throw new HttpsError('failed-precondition', 'La unidad está atendiendo un caso o el GPS dejó de estar vigente.');
        }

        if (emergenciaActiva && nuevoEstado === 'FUERA_DE_SERVICIO') {
            const emergenciaActual = await transaction.get(emergenciaActiva.ref);
            if (emergenciaActual.exists
                && emergenciaActual.data().patrullaAsignadaId === request.auth.uid
                && ['DESPACHADA', 'EN_SITIO'].includes(emergenciaActual.data().estado)) {
                const data = emergenciaActual.data();
                transaction.update(emergenciaActiva.ref, {
                    estado: 'PENDIENTE_SIN_UNIDAD',
                    patrullaAsignadaId: admin.firestore.FieldValue.delete(),
                    unidadAsignada: admin.firestore.FieldValue.delete(),
                    motivoPendiente: 'UNIDAD_FUERA_DE_SERVICIO',
                    detalleMotivoPendiente: motivo,
                    horaSinUnidadMs: Date.now(),
                    requiereEscalamiento: getPrioridadEmergencia(data) === 'P1',
                    ultimaActualizacionMs: Date.now()
                });
                emergenciaLiberada = {
                    id: emergenciaActiva.id,
                    data: { ...data, estado: 'PENDIENTE_SIN_UNIDAD', patrullaAsignadaId: null }
                };
            }
        }
        transaction.update(unidadRef, { estado: nuevoEstado, ultimaActualizacion: Date.now() });
    });

    await registrarAuditoria('DISPONIBILIDAD_UNIDAD', request.auth.uid,
        emergenciaLiberada?.id || null, `Estado: ${nuevoEstado}${motivo ? ` | Motivo: ${motivo}` : ''}`);
    if (emergenciaLiberada) await intentarAsignarUnidad(emergenciaLiberada.id, emergenciaLiberada.data);
    return { success: true, estado: nuevoEstado, emergenciaLiberada: emergenciaLiberada?.id || null };
});
