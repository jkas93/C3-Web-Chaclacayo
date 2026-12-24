const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { admin, db } = require('../config/firebase');
const { ENFORCE_WEB_APP_CHECK, TIPOS_SERVICIO_VALIDOS } = require('../config/constants');
const { usableDispatchPosition } = require('../../dispatch-location');
const {
    clasificarConfirmacionLlegada,
    getPrioridadEmergencia
} = require('../domain/emergencies');
const { registrarAuditoria } = require('../services/audit');
const { exigirAdministradorActivo } = require('../services/authGuards');
const { intentarAsignarUnidad } = require('../services/dispatch');

exports.crearPatrullero = onCall({ enforceAppCheck: ENFORCE_WEB_APP_CHECK }, async (request) => {
    await exigirAdministradorActivo(request, 'Solo el ADMIN puede crear unidades móviles.');

    const email = String(request.data?.email || '').trim().slice(0, 160);
    const password = String(request.data?.password || '');
    const nombre = String(request.data?.nombre || '').trim().slice(0, 120);
    const turno = String(request.data?.turno || 'DIA').trim().toUpperCase();
    const tipoServicio = String(request.data?.tipoServicio || '').trim().toUpperCase();
    const unidad = String(request.data?.unidad || '').trim().slice(0, 60);
    const placa = String(request.data?.placa || '-').trim().slice(0, 20);
    const cip = String(request.data?.cip || '-').trim().slice(0, 30);

    if (!email || !password || !nombre || !tipoServicio || !unidad) {
        throw new HttpsError('invalid-argument', 'Faltan campos obligatorios: email, password, nombre, tipoServicio, unidad.');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new HttpsError('invalid-argument', 'El correo electrónico de la unidad no es válido.');
    }
    if (!['DIA', 'NOCHE'].includes(turno)) {
        throw new HttpsError('invalid-argument', 'El turno debe ser DIA o NOCHE.');
    }
    if (!TIPOS_SERVICIO_VALIDOS.includes(tipoServicio)) {
        throw new HttpsError('invalid-argument',
            `tipoServicio inválido. Valores permitidos: ${TIPOS_SERVICIO_VALIDOS.join(', ')}`);
    }
    if (password.length < 8 || password.length > 128) {
        throw new HttpsError('invalid-argument', 'La contraseña debe tener entre 8 y 128 caracteres.');
    }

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
        if (createdUid) await db.collection('patrulleros').doc(createdUid).delete().catch(() => null);
        if (createdUid) await admin.auth().deleteUser(createdUid).catch(() => null);
        console.error('Error creando patrullero:', error);
        throw new HttpsError('internal', error.message);
    }
});

exports.editarPatrullero = onCall({ enforceAppCheck: ENFORCE_WEB_APP_CHECK }, async (request) => {
    await exigirAdministradorActivo(request, 'Solo el ADMIN puede editar unidades móviles.');

    const uid = String(request.data?.uid || '').trim();
    const nombre = String(request.data?.nombre || '').trim().slice(0, 120);
    const tipoServicio = String(request.data?.tipoServicio || '').trim().toUpperCase();
    const unidad = String(request.data?.unidad || '').trim().slice(0, 60);
    const placa = String(request.data?.placa || '-').trim().slice(0, 20);
    const cip = String(request.data?.cip || '-').trim().slice(0, 30);
    const turnoRaw = request.data?.turno;
    const turno = turnoRaw !== undefined ? String(turnoRaw).trim().toUpperCase() : undefined;

    if (!uid || !nombre || !tipoServicio || !unidad) {
        throw new HttpsError('invalid-argument', 'Faltan campos obligatorios para editar.');
    }
    if (!TIPOS_SERVICIO_VALIDOS.includes(tipoServicio)) {
        throw new HttpsError('invalid-argument', 'tipoServicio inválido.');
    }
    if (turno !== undefined && !['DIA', 'NOCHE'].includes(turno)) {
        throw new HttpsError('invalid-argument', 'El turno debe ser DIA o NOCHE.');
    }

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
        console.error('Error editando patrullero:', error);
        throw new HttpsError('internal', error.message);
    }
});

exports.confirmarLlegadaUnidad = onCall({ enforceAppCheck: true }, async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Debe iniciar sesión como unidad.');

    const emergenciaId = String(request.data?.emergenciaId || '').trim();
    if (!emergenciaId || emergenciaId.length > 160) {
        throw new HttpsError('invalid-argument', 'Se requiere un identificador de emergencia válido.');
    }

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

exports.actualizarDisponibilidadUnidad = onCall({ enforceAppCheck: true }, async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Debe iniciar sesión como unidad.');
    const unidadRef = db.collection('patrulleros').doc(request.auth.uid);
    const unidadSnap = await unidadRef.get();
    if (!unidadSnap.exists) throw new HttpsError('permission-denied', 'La cuenta no corresponde a una unidad.');

    const nuevoEstado = String(request.data?.estado || '').trim().toUpperCase();
    const motivo = String(request.data?.motivo || '').trim().slice(0, 250);
    if (!['DISPONIBLE', 'FUERA_DE_SERVICIO'].includes(nuevoEstado)) {
        throw new HttpsError('invalid-argument', 'La unidad solo puede declararse disponible o fuera de servicio.');
    }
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
