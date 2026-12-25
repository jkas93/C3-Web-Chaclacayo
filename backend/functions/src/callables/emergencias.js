const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { admin, db, messaging } = require('../config/firebase');
const { ENFORCE_WEB_APP_CHECK } = require('../config/constants');
const { logger, withRequestId } = require('../config/logger');
const { TRANSICIONES_OPERADOR } = require('../domain/emergencies');
const { registrarAuditoria } = require('../services/audit');
const { cerrarAlertasOperativasDeEmergencia } = require('../services/firestoreHelpers');
const { exigirOperadorActivo } = require('../services/authGuards');
const { gestionarEmergenciaSchema, validateInput } = require('../services/validation');
const { asignarUnidadEnTransaccion } = require('../services/dispatch');

exports.gestionarEmergencia = onCall({ enforceAppCheck: ENFORCE_WEB_APP_CHECK }, async (request) => {
    const operador = await exigirOperadorActivo(request);
    const data = validateInput(gestionarEmergenciaSchema, request.data);

    const emergenciaId = data.emergenciaId;
    const accion = data.accion;
    const unidadId = data.unidadId;
    const motivo = data.motivo;
    const etaMinutos = data.etaMinutos;
    const meta = withRequestId({ callable: 'gestionarEmergencia', emergenciaId, accion, uid: request.auth.uid });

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

            const asignada = await asignarUnidadEnTransaccion(
                transaction, emergenciaRef, unidadRef, unidadId, unidad, emergencia, esCoaccion, request.auth.uid
            );
            if (!asignada.ok) {
                throw new HttpsError('failed-precondition', asignada.reason === 'UNIDAD_NO_DISPONIBLE'
                    ? 'La unidad no está activa, disponible o no corresponde al servicio.'
                    : 'La unidad seleccionada no existe.');
            }
            tokenUnidad = asignada.tokenFCM;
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
            logger.warn('Error enviando notificación FCM en asignación manual', {
                ...meta,
                code: error?.code || 'ERROR_FCM',
            });
            await registrarAuditoria('ERROR_NOTIFICACION_DESPACHO', 'system', emergenciaId,
                `Código: ${error?.code || 'ERROR_FCM'}; asignación manual conservada.`);
        }
        try {
            await emergenciaRef.update({ notificacionDespacho: notificacionEstado });
        } catch (err) {
            logger.error('No se pudo actualizar notificacionDespacho', {
                ...meta,
                error: err?.message || String(err),
            });
        }
    }

    const registrarErrorSla = async (codigo, err) => {
        logger.error('Error cerrando alertas SLA', {
            ...meta,
            codigo,
            error: err instanceof Error ? err.message : String(err),
        });
        await registrarAuditoria(codigo, request.auth.uid, emergenciaId,
            `Error: ${err instanceof Error ? err.message : String(err)}`);
    };

    if (estadoFinal === 'RESUELTA' || estadoFinal === 'CANCELADA') {
        await cerrarAlertasOperativasDeEmergencia(emergenciaId, request.auth.uid).catch((err) =>
            registrarErrorSla('ERROR_CIERRE_ALERTAS_SLA', err)
        );
    } else if (accion === 'ASIGNAR' || accion === 'ESCALAR') {
        await cerrarAlertasOperativasDeEmergencia(emergenciaId, request.auth.uid, ['P1_SIN_RESPUESTA', 'COLA_SIN_UNIDAD']).catch((err) =>
            registrarErrorSla('ERROR_CIERRE_ALERTAS_SLA', err)
        );
    } else if (accion === 'MARCAR_EN_SITIO') {
        await cerrarAlertasOperativasDeEmergencia(emergenciaId, request.auth.uid, ['LLEGADA_DEMORADA']).catch((err) =>
            registrarErrorSla('ERROR_CIERRE_ALERTAS_SLA', err)
        );
    }

    await registrarAuditoria(`EMERGENCIA_${accion}`, request.auth.uid, emergenciaId,
        `Estado final: ${estadoFinal}${motivo ? ` | Motivo: ${motivo}` : ''}`);
    return { success: true, estado: estadoFinal };
});
