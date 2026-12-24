const {
    ESTADOS_TERMINALES_RETENCION,
    RETENCION_EVIDENCIA_MS,
    RETENCION_TRACKING_MS
} = require('../config/constants');

function esEmergenciaElegibleParaPurga(emergencia, nowMs = Date.now()) {
    const horaCierreMs = Number(emergencia?.horaCierreMs);
    return ESTADOS_TERMINALES_RETENCION.includes(emergencia?.estado)
        && Number.isFinite(horaCierreMs)
        && horaCierreMs > 0
        && horaCierreMs < nowMs - RETENCION_EVIDENCIA_MS;
}

function esTrackingExpirado(ultimaActualizacionMs, nowMs = Date.now()) {
    const timestamp = Number(ultimaActualizacionMs);
    return Number.isFinite(timestamp)
        && timestamp > 0
        && timestamp < nowMs - RETENCION_TRACKING_MS;
}

module.exports = {
    esEmergenciaElegibleParaPurga,
    esTrackingExpirado
};
