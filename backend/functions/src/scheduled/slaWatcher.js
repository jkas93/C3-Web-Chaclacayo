const { onSchedule } = require('firebase-functions/v2/scheduler');
const { db } = require('../config/firebase');
const { logger, withRequestId } = require('../config/logger');
const { clasificarAlertaSla } = require('../domain/sla');
const { registrarAuditoria } = require('../services/audit');
const { aplicarOperacionesEnLotes, fetchAllPaginated } = require('../services/firestoreHelpers');

exports.vigilarSlaOperativo = onSchedule({
    schedule: 'every 1 minutes',
    timeZone: 'America/Lima'
}, async () => {
    const now = Date.now();
    const meta = withRequestId({ scheduled: 'vigilarSlaOperativo' });
    const [emergenciasDocs, alertasActivasDocs] = await Promise.all([
        fetchAllPaginated(
            db.collection('emergencias')
                .where('estado', 'in', [
                    'PENDIENTE', 'PENDIENTE_SIN_UNIDAD', 'COACCION',
                    'DESPACHADA', 'EN_SITIO'
                ]),
            200
        ),
        fetchAllPaginated(db.collection('alertas_operativas').where('activa', '==', true), 200)
    ]);

    const alertasActuales = new Map();
    for (const emergenciaDoc of emergenciasDocs) {
        const clasificacion = clasificarAlertaSla(emergenciaDoc.data(), now);
        if (!clasificacion) continue;
        const alertaId = `${clasificacion.codigo}_${emergenciaDoc.id}`;
        alertasActuales.set(alertaId, {
            ref: db.collection('alertas_operativas').doc(alertaId),
            data: {
                emergenciaId: emergenciaDoc.id,
                tipo: clasificacion.tipo,
                estadoEmergencia: emergenciaDoc.data().estado,
                codigo: clasificacion.codigo,
                severidad: clasificacion.severidad,
                detectadaEnMs: clasificacion.detectadaEnMs,
                activa: true,
                versionEsquema: 2
            }
        });
    }

    const alertasActivas = new Map(alertasActivasDocs.map((doc) => [doc.id, doc]));
    const operaciones = [];
    let activadas = 0;
    let resueltas = 0;

    for (const [alertaId, alerta] of alertasActuales) {
        if (!alertasActivas.has(alertaId)) {
            operaciones.push(alerta);
            activadas += 1;
        }
    }
    for (const [alertaId, alertaDoc] of alertasActivas) {
        if (!alertasActuales.has(alertaId)) {
            operaciones.push({
                ref: alertaDoc.ref,
                data: { activa: false, resueltaEnMs: now, resueltaPor: 'system' }
            });
            resueltas += 1;
        }
    }

    if (operaciones.length > 0) {
        await aplicarOperacionesEnLotes(operaciones);
        logger.info('Vigilancia SLA ejecutada', { ...meta, activadas, resueltas });
        await registrarAuditoria('VIGILANCIA_SLA', 'system', null,
            `Activadas: ${activadas} | Resueltas: ${resueltas}`);
    }
});
