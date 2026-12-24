const { TIPOS_SERVICIO_VALIDOS, UMBRALES_SLA_MS } = require('../config/constants');

function clasificarAlertaSla(emergencia, nowMs = Date.now()) {
    const estado = String(emergencia?.estado || '').toUpperCase();
    const tipo = String(emergencia?.tipo || '').toUpperCase();
    if (!TIPOS_SERVICIO_VALIDOS.includes(tipo)) return null;

    const creadaEnMs = Number(emergencia?.timestampMs || emergencia?.recibidoEnMs);
    const esP1 = emergencia?.prioridad === 'P1'
        || emergencia?.esCoaccion === true
        || estado === 'COACCION';
    const estadosPendientes = ['PENDIENTE', 'PENDIENTE_SIN_UNIDAD', 'COACCION'];

    if (esP1 && estadosPendientes.includes(estado) && Number.isFinite(creadaEnMs)
        && nowMs - creadaEnMs >= UMBRALES_SLA_MS.P1_SIN_RESPUESTA) {
        return {
            codigo: 'P1_SIN_RESPUESTA',
            severidad: 'CRITICA',
            tipo,
            detectadaEnMs: creadaEnMs + UMBRALES_SLA_MS.P1_SIN_RESPUESTA
        };
    }

    if (!esP1 && estadosPendientes.includes(estado) && !emergencia?.patrullaAsignadaId
        && Number.isFinite(creadaEnMs)
        && nowMs - creadaEnMs >= UMBRALES_SLA_MS.COLA_SIN_UNIDAD) {
        return {
            codigo: 'COLA_SIN_UNIDAD',
            severidad: 'ALTA',
            tipo,
            detectadaEnMs: creadaEnMs + UMBRALES_SLA_MS.COLA_SIN_UNIDAD
        };
    }

    const horaAsignacionMs = Number(emergencia?.horaAsignacionMs || creadaEnMs);
    if (estado === 'DESPACHADA' && Number.isFinite(horaAsignacionMs)
        && nowMs - horaAsignacionMs >= UMBRALES_SLA_MS.LLEGADA_DEMORADA) {
        return {
            codigo: 'LLEGADA_DEMORADA',
            severidad: 'ALTA',
            tipo,
            detectadaEnMs: horaAsignacionMs + UMBRALES_SLA_MS.LLEGADA_DEMORADA
        };
    }

    const horaLlegadaMs = Number(emergencia?.horaLlegadaMs);
    if (estado === 'EN_SITIO' && Number.isFinite(horaLlegadaMs)
        && nowMs - horaLlegadaMs >= UMBRALES_SLA_MS.ATENCION_PROLONGADA) {
        return {
            codigo: 'ATENCION_PROLONGADA',
            severidad: 'MEDIA',
            tipo,
            detectadaEnMs: horaLlegadaMs + UMBRALES_SLA_MS.ATENCION_PROLONGADA
        };
    }

    return null;
}

module.exports = {
    clasificarAlertaSla
};
