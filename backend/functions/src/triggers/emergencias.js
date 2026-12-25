const { onDocumentCreated, onDocumentUpdated, onDocumentWritten } = require('firebase-functions/v2/firestore');
const { db, messaging } = require('../config/firebase');
const { TIPOS_SERVICIO_VALIDOS } = require('../config/constants');
const { logger, withRequestId } = require('../config/logger');
const { getLabelServicio } = require('../domain/emergencies');
const { esEmergenciaElegibleParaPurga } = require('../domain/retention');
const { registrarAuditoria } = require('../services/audit');
const { cerrarAlertasOperativasDeEmergencia, findUsuarioForEmergencia } = require('../services/firestoreHelpers');
const { intentarAsignarUnidad } = require('../services/dispatch');
const { prepararSeguimiento } = require('../services/dispatchTracking');

exports.asignarUnidadCercana = onDocumentCreated('emergencias/{emergenciaId}', async (event) => {
    const emergenciaId = event.params.emergenciaId;
    const emergencia = event.data.data();
    await prepararSeguimiento(emergenciaId);
    const vecino = await findUsuarioForEmergencia(emergencia);
    if (vecino) {
        emergencia.vecinoNombre = vecino.nombre || '';
        await db.collection('emergencias').doc(emergenciaId).update({
            vecinoNombre: emergencia.vecinoNombre,
            recibidoEnMs: Date.now()
        });
    }
    return intentarAsignarUnidad(emergenciaId, emergencia);
});

exports.reintentarDespachoAlLiberarUnidad = onDocumentUpdated('patrulleros/{patrulleroId}', async (event) => {
    const before = event.data.before.data();
    const after = event.data.after.data();
    if (before.estado === 'DISPONIBLE' || after.estado !== 'DISPONIBLE' || after.activo === false
        || !TIPOS_SERVICIO_VALIDOS.includes(after.tipoServicio)) {
        return null;
    }

    const pendientes = await db.collection('emergencias')
        .where('tipo', '==', after.tipoServicio)
        .where('estado', 'in', ['PENDIENTE_SIN_UNIDAD', 'PENDIENTE', 'COACCION'])
        .orderBy('prioridad', 'asc')
        .orderBy('timestampMs', 'asc')
        .limit(15)
        .get();

    const now = Date.now();
    for (const emergencia of pendientes.docs) {
        const data = emergencia.data();
        if (data.patrullaAsignadaId) continue;
        if (data.estado !== 'PENDIENTE_SIN_UNIDAD' && now - Number(data.timestampMs || 0) < 15_000) continue;
        const result = await intentarAsignarUnidad(emergencia.id, data);
        if (result.assigned) return result;
    }
    return null;
});

exports.procesarCambioEmergencia = onDocumentUpdated('emergencias/{emergenciaId}', async (event) => {
    const change = event.data;
    const before = change.before.data();
    const after = change.after.data();
    const emergenciaId = event.params.emergenciaId;

    if (before.estado === after.estado) {
        return null;
    }

    const resultados = [];
    const servicioLabel = getLabelServicio(after.tipo);

    const vecinoId = after.vecinoId;
    if (vecinoId) {
        try {
            const vecino = await findUsuarioForEmergencia(after);
            if (vecino && vecino.tokenFCM) {
                let titulo = '';
                let cuerpo = '';

                switch (after.estado) {
                    case 'PENDIENTE_SIN_UNIDAD':
                        titulo = 'Alerta recibida';
                        cuerpo = 'El servicio fue notificado. Aún no hay una unidad disponible; el caso permanece en atención.';
                        break;
                    case 'DESPACHADA':
                        titulo = `${servicioLabel.emoji} ${servicioLabel.nombre} en camino`;
                        cuerpo = `Una unidad de ${servicioLabel.nombre} ha sido despachada a su ubicación. Mantenga la calma.`;
                        break;
                    case 'EN_SITIO':
                        titulo = `✅ ${servicioLabel.nombre} en el sitio`;
                        cuerpo = `La unidad de ${servicioLabel.nombre} ha llegado a su ubicación.`;
                        break;
                    case 'RESUELTA':
                        titulo = '📋 Emergencia resuelta';
                        cuerpo = 'Su emergencia ha sido atendida y cerrada. Gracias por reportar.';
                        break;
                    case 'CANCELADA':
                        titulo = 'ℹ️ Emergencia cancelada';
                        cuerpo = 'Su reporte de emergencia fue cerrado como cancelado por la central.';
                        break;
                    case 'ESCALADA':
                        titulo = '⚠️ Emergencia escalada';
                        cuerpo = 'Su emergencia ha sido escalada para atención prioritaria de la central.';
                        break;
                }

                if (titulo) {
                    await messaging.send({
                        token: vecino.tokenFCM,
                        notification: { title: titulo, body: cuerpo },
                        data: { emergenciaId, estado: after.estado, tipo: after.tipo || '' },
                        android: { priority: 'high' }
                    });
                    await registrarAuditoria('NOTIFICACION_VECINO', 'system', emergenciaId,
                        `Estado: ${before.estado} → ${after.estado}`);
                    resultados.push('notificacion_enviada');
                }
            }
        } catch (error) {
            logger.error('Error notificando al vecino en cambio de estado', {
                ...withRequestId({ emergenciaId, estado: after.estado }),
                error: error?.message || String(error),
            });
            await registrarAuditoria('ERROR_NOTIFICACION_VECINO', 'system', emergenciaId,
                `Error: ${error?.message || String(error)}`);
        }
    }

    if (after.estado === 'RESUELTA' || after.estado === 'CANCELADA') {
        const liberarUnidad = async (unidadId) => {
            if (!unidadId) return;
            try {
                const liberada = await db.runTransaction(async (transaction) => {
                    const unidadRef = db.collection('patrulleros').doc(unidadId);
                    const unidadSnap = await transaction.get(unidadRef);
                    if (!unidadSnap.exists) return false;
                    const uData = unidadSnap.data();
                    if (uData.activo === false || uData.estado !== 'EN_SERVICIO') return false;
                    transaction.update(unidadRef, {
                        estado: 'DISPONIBLE',
                        ultimaActualizacion: Date.now()
                    });
                    return true;
                });
                if (liberada) {
                    await registrarAuditoria('UNIDAD_LIBERADA', 'system', emergenciaId,
                        `Unidad ${unidadId} liberada tras ${after.estado.toLowerCase()}`);
                    resultados.push(`liberada_${unidadId}`);
                }
            } catch (error) {
                logger.error('Error liberando unidad al cerrar emergencia', {
                    ...withRequestId({ emergenciaId, unidadId }),
                    error: error?.message || String(error),
                });
                await registrarAuditoria('ERROR_LIBERAR_UNIDAD', 'system', emergenciaId,
                    `Unidad ${unidadId}: ${error?.message || String(error)}`);
            }
        };

        await liberarUnidad(after.patrullaAsignadaId || before.patrullaAsignadaId);
        await cerrarAlertasOperativasDeEmergencia(emergenciaId, after.gestionadoPor || 'system').catch(async (err) => {
            logger.error('Error cerrando alertas SLA en trigger', {
                ...withRequestId({ emergenciaId }),
                error: err?.message || String(err),
            });
            await registrarAuditoria('ERROR_CIERRE_ALERTAS_SLA', 'system', emergenciaId,
                `Error trigger: ${err?.message || String(err)}`);
        });
    }

    return { resultados };
});

exports.auditarEmergencia = onDocumentWritten('emergencias/{emergenciaId}', async (event) => {
    const change = event.data;
    const emergenciaId = event.params.emergenciaId;

    if (!change.before.exists) {
        const data = change.after.data();
        await registrarAuditoria('EMERGENCIA_CREADA', data.vecinoId || 'unknown', emergenciaId,
            `Tipo: ${data.tipo}, Estado: ${data.estado}`);
    } else if (!change.after.exists) {
        const prev = change.before.data();
        const esPurga = esEmergenciaElegibleParaPurga(prev);
        await registrarAuditoria('EMERGENCIA_ELIMINADA', esPurga ? 'sistema_retencion' : 'admin',
            emergenciaId, esPurga ? 'Documento purgado por política de retención' : 'Documento eliminado');
    }
    return null;
});
