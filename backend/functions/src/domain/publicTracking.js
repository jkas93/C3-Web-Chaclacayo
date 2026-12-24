const {
    ESTADOS_TERMINALES_RETENCION,
    ROUTE_REFRESH_MIN_DISTANCE_M,
    ROUTE_REFRESH_MIN_MS,
    TIPOS_SERVICIO_VALIDOS,
    TRACKING_PUBLICO_MAX_AGE_MS
} = require('../config/constants');
const { calculateDistance } = require('./geo');

function calcularProgresoRuta(distanciaInicialMetros, distanciaActualMetros, progresoAnterior = 0) {
    const inicial = Number(distanciaInicialMetros);
    const actual = Number(distanciaActualMetros);
    const anterior = Number(progresoAnterior);
    if (!Number.isFinite(inicial) || inicial <= 0 || !Number.isFinite(actual) || actual < 0) {
        return Math.max(0, Math.min(99, Number.isFinite(anterior) ? Math.round(anterior) : 0));
    }
    const calculado = Math.round((1 - (actual / inicial)) * 100);
    return Math.max(
        Number.isFinite(anterior) ? Math.round(anterior) : 0,
        Math.max(0, Math.min(99, calculado))
    );
}

function debeRecalcularRuta(trackingAnterior, origen, destino, nowMs = Date.now(), force = false) {
    if (force || !trackingAnterior) return true;
    const ultima = Number(trackingAnterior.calculadoEnMs || trackingAnterior.ultimaActualizacion || 0);
    if (!Number.isFinite(ultima) || nowMs - ultima >= ROUTE_REFRESH_MIN_MS) return true;
    const movimientoUnidad = calculateDistance(
        Number(trackingAnterior.origenRutaLatitud ?? trackingAnterior.patrullaLatitud),
        Number(trackingAnterior.origenRutaLongitud ?? trackingAnterior.patrullaLongitud),
        origen.latitud,
        origen.longitud
    );
    const movimientoVecino = calculateDistance(
        Number(trackingAnterior.destinoLatitud),
        Number(trackingAnterior.destinoLongitud),
        destino.latitud,
        destino.longitud
    );
    return movimientoUnidad >= ROUTE_REFRESH_MIN_DISTANCE_M
        || movimientoVecino >= ROUTE_REFRESH_MIN_DISTANCE_M;
}

function contextoSeguimiento(actual, emergencia, emergenciaId, revision) {
    if (Number(actual?.revisionEmergencia || 0) > revision) return;
    if (!emergencia || ESTADOS_TERMINALES_RETENCION.includes(emergencia.estado)) {
        // Sin coordenadas ni permisos: impide que una ejecución antigua reviva el seguimiento.
        return { revisionEmergencia: revision, estado: 'FINALIZADO', ultimaActualizacion: Date.now() };
    }
    const patrullaId = String(emergencia.patrullaAsignadaId || '');
    const conservar = actual?.patrullaId === patrullaId && actual?.vecinoId === emergencia.vecinoId;
    return {
        ...(conservar ? actual : {}),
        emergenciaId,
        vecinoId: emergencia.vecinoId,
        patrullaId,
        estado: emergencia.estado,
        tipo: emergencia.tipo,
        revisionEmergencia: revision
    };
}

function esUnidadVisiblePublicamente(unidad, nowMs = Date.now()) {
    const latitud = Number(unidad?.latitud);
    const longitud = Number(unidad?.longitud);
    const ultimaActualizacion = Number(unidad?.ultimaActualizacion);
    return ['DISPONIBLE', 'EN_SERVICIO'].includes(unidad?.estado)
        && TIPOS_SERVICIO_VALIDOS.includes(unidad?.tipoServicio)
        && Number.isFinite(latitud) && latitud >= -90 && latitud <= 90
        && Number.isFinite(longitud) && longitud >= -180 && longitud <= 180
        && !(latitud === 0 && longitud === 0)
        && Number.isFinite(ultimaActualizacion) && ultimaActualizacion > 0
        && ultimaActualizacion <= nowMs + 5 * 60 * 1000
        && nowMs - ultimaActualizacion <= TRACKING_PUBLICO_MAX_AGE_MS;
}

module.exports = {
    calcularProgresoRuta,
    debeRecalcularRuta,
    contextoSeguimiento,
    esUnidadVisiblePublicamente
};
