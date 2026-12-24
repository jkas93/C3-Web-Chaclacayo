const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { admin, db, messaging } = require('../config/firebase');
const { ENFORCE_WEB_APP_CHECK } = require('../config/constants');
const { getPrioridadEmergencia, TRANSICIONES_OPERADOR } = require('../domain/emergencies');
const { registrarAuditoria } = require('../services/audit');
const { exigirOperadorActivo } = require('../services/authGuards');

exports.gestionarEmergencia = onCall({ enforceAppCheck: ENFORCE_WEB_APP_CHECK }, async (request) => {
    const operador = await exigirOperadorActivo(request);
    const emergenciaId = String(request.data?.emergenciaId || '').trim();
    const accion = String(request.data?.accion || '').trim().toUpperCase();
    const unidadId = String(request.data?.unidadId || '').trim();
    const motivo = String(request.data?.motivo || '').trim().slice(0, 500);
    const etaMinutos = Number(request.data?.etaMinutos);
    if (!emergenciaId || !accion) {
        throw new HttpsError('invalid-argument', 'Se requiere emergenciaId y acción.');
    }

    if (accion === 'ASIGNAR' && unidadId) {
        const authUser = await admin.auth().getUser(unidadId).catch(() => null);
        if (!authUser || authUser.disabled || authUser.customClaims?.role !== 'PATRULLERO') {
            throw new HttpsError('failed-precondition', 'La unidad seleccionada no tiene cuenta habilitada.');
        }
    }

    const emergenciaRef = db.collection('emergencias').doc(emergenciaId);
    let tokenUnidad = null;
    let tipoEmergencia = null;
    let esCoaccion = false;
    let estadoFinal = null;

    await db.runTransaction(async (transaction) => {
        const emergenciaSnap = await transaction.get(emergenciaRef);
        if (!emergenciaSnap.exists) {
            throw new HttpsError('not-found', 'La emergencia no existe.');
        }

        const emergencia = emergenciaSnap.data();
        tipoEmergencia = emergencia.tipo;
        esCoaccion = emergencia.estado === 'COACCION' || emergencia.esCoaccion === true;
        if (operador.rol !== 'ADMIN' && operador.rol !== emergencia.tipo) {
            throw new HttpsError('permission-denied', 'El operador no pertenece al servicio de esta emergencia.');
        }

        if (accion === 'ACTUALIZAR_ETA') {
            if (!['DESPACHADA', 'EN_SITIO'].includes(emergencia.estado)
                || !Number.isInteger(etaMinutos) || etaMinutos < 1 || etaMinutos > 240) {
                throw new HttpsError('invalid-argument', 'El ETA no es válido para el estado actual.');
            }
            transaction.update(emergenciaRef, {
                etaMinutos,
                ultimaActualizacionMs: Date.now()
            });
            estadoFinal = emergencia.estado;
            return;
        }

        if (accion === 'ASIGNAR') {
            if (!unidadId) {
                throw new HttpsError('invalid-argument', 'Debe seleccionar una unidad.');
            }
            if (!['PENDIENTE', 'PENDIENTE_SIN_UNIDAD', 'COACCION'].includes(emergencia.estado)
                || emergencia.patrullaAsignadaId) {
                throw new HttpsError('failed-precondition', 'La emergencia ya no admite asignación.');
            }

            const unidadRef = db.collection('patrulleros').doc(unidadId);
            const unidadSnap = await transaction.get(unidadRef);
            if (!unidadSnap.exists) {
                throw new HttpsError('not-found', 'La unidad seleccionada no existe.');
            }
            const unidad = unidadSnap.data();
            if (unidad.activo === false || unidad.estado !== 'DISPONIBLE' || unidad.tipoServicio !== emergencia.tipo) {
                throw new HttpsError('failed-precondition', 'La unidad no está activa, disponible o no corresponde al servicio.');
            }

            transaction.update(unidadRef, { estado: 'EN_SERVICIO' });
            transaction.update(emergenciaRef, {
                estado: 'DESPACHADA',
                patrullaAsignadaId: unidadId,
                unidadAsignada: {
                    nombre: unidad.nombre || '',
                    unidad: unidad.unidad || '',
                    placa: unidad.placa || '',
                    telefono: unidad.telefono || '',
                    tipoServicio: unidad.tipoServicio
                },
                esCoaccion,
                prioridad: getPrioridadEmergencia(emergencia, esCoaccion),
                horaAsignacionMs: Date.now(),
                gestionadoPor: request.auth.uid,
                ultimaActualizacionMs: Date.now(),
                motivoPendiente: admin.firestore.FieldValue.delete(),
                requiereEscalamiento: false,
                notificacionDespacho: unidad.tokenFCM ? 'PENDIENTE_ENVIO' : 'ERROR_ENVIO'
            });
            tokenUnidad = unidad.tokenFCM || null;
            estadoFinal = 'DESPACHADA';
            return;
        }

        const transicion = TRANSICIONES_OPERADOR[accion];
        if (!transicion) {
            throw new HttpsError('invalid-argument', 'Acción operativa no reconocida.');
        }
        if (!transicion.desde.includes(emergencia.estado)) {
            throw new HttpsError('failed-precondition',
                `No se permite ${accion} desde el estado ${emergencia.estado}.`);
        }
        if (transicion.requiereMotivo && motivo.length < 5) {
            throw new HttpsError('invalid-argument', 'Debe registrar un motivo de al menos 5 caracteres.');
        }
        if (accion === 'ESCALAR' && emergencia.patrullaAsignadaId) {
            throw new HttpsError('failed-precondition', 'Una emergencia con unidad asignada no puede escalarse con este flujo.');
        }

        const cambios = {
            estado: transicion.hacia,
            gestionadoPor: request.auth.uid,
            ultimaActualizacionMs: Date.now()
        };
        if (motivo && accion === 'ESCALAR') cambios.motivoEscalamiento = motivo;
        if (motivo && accion !== 'ESCALAR') cambios.motivoCierre = motivo;
        if (accion === 'FALSA_ALARMA') cambios.esFalsaAlarma = true;
        if (accion === 'ESCALAR') {
            cambios.horaEscalamientoMs = Date.now();
            cambios.requiereEscalamiento = false;
        }
        if (accion === 'MARCAR_EN_SITIO') cambios.horaLlegadaMs = Date.now();
        if (accion === 'RESOLVER' || accion === 'CANCELAR' || accion === 'FALSA_ALARMA') {
            cambios.horaCierreMs = Date.now();
        }
        transaction.update(emergenciaRef, cambios);
        estadoFinal = transicion.hacia;
    });

    if (accion === 'ASIGNAR' && tokenUnidad) {
        let notificacionEstado = 'ENVIADA_A_FCM';
        try {
            await messaging.send({
                token: tokenUnidad,
                data: {
                    emergenciaId,
                    tipo: tipoEmergencia || '',
                    coaccion: esCoaccion ? 'true' : 'false',
                    accion: 'NUEVA_EMERGENCIA'
                },
                android: { priority: 'high' }
            });
        } catch (error) {
            notificacionEstado = 'ERROR_ENVIO';
            await registrarAuditoria('ERROR_NOTIFICACION_DESPACHO', 'system', emergenciaId,
                `Código: ${error?.code || 'ERROR_FCM'}; asignación manual conservada.`);
        }
        await emergenciaRef.update({ notificacionDespacho: notificacionEstado }).catch(() => null);
    }

    await registrarAuditoria(`EMERGENCIA_${accion}`, request.auth.uid, emergenciaId,
        `Estado final: ${estadoFinal}${motivo ? ` | Motivo: ${motivo}` : ''}`);
    return { success: true, estado: estadoFinal };
});
