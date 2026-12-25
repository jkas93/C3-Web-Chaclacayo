const { admin, db } = require('../config/firebase');
const {
    ESTADOS_CON_RUTA,
    ESTADOS_TERMINALES_RETENCION,
    GOOGLE_MAPS_SERVER_API_KEY
} = require('../config/constants');
const { logger } = require('../config/logger');
const { detailedPolyline } = require('../../route-geometry');
const { calculateDistance, esCoordenadaValida } = require('../domain/geo');
const {
    calcularProgresoRuta,
    contextoSeguimiento,
    debeRecalcularRuta
} = require('../domain/publicTracking');

// Caché en memoria para rutas Google (TTL 5 minutos) + circuit breaker.
const rutaCache = new Map();
const RUTA_CACHE_TTL_MS = 5 * 60 * 1000;
const CIRCUIT_FAILURE_THRESHOLD = 3;
const CIRCUIT_COOLDOWN_MS = 60 * 1000;
let consecutiveDirectionsFailures = 0;
let directionsCircuitOpenUntilMs = 0;

function resetDirectionsCircuitBreaker() {
    consecutiveDirectionsFailures = 0;
    directionsCircuitOpenUntilMs = 0;
    rutaCache.clear();
}

function cacheKey(origen, destino) {
    return `${origen.latitud},${origen.longitud}|${destino.latitud},${destino.longitud}`;
}

async function solicitarRutaGoogle(origen, destino, bypassCache = false) {
    const apiKey = GOOGLE_MAPS_SERVER_API_KEY.value();
    if (!apiKey) throw new Error('GOOGLE_MAPS_SERVER_API_KEY no configurada');

    const key = cacheKey(origen, destino);
    const ahora = Date.now();
    const entrada = rutaCache.get(key);
    if (!bypassCache && entrada && ahora - entrada.timestamp < RUTA_CACHE_TTL_MS) {
        return entrada.data;
    }

    if (ahora < directionsCircuitOpenUntilMs) {
        throw new Error('GOOGLE_DIRECTIONS_CIRCUIT_OPEN');
    }

    const params = new URLSearchParams({
        origin: `${origen.latitud},${origen.longitud}`,
        destination: `${destino.latitud},${destino.longitud}`,
        mode: 'driving',
        language: 'es',
        region: 'pe',
        key: apiKey
    });
    try {
        const response = await fetch(`https://maps.googleapis.com/maps/api/directions/json?${params}`, {
            signal: AbortSignal.timeout(10000)
        });
        if (!response.ok) throw new Error(`Google Directions HTTP ${response.status}`);

        const body = await response.json();
        const route = body?.routes?.[0];
        const leg = route?.legs?.[0];
        const polyline = route?.overview_polyline?.points;
        if (body?.status !== 'OK' || !route || !leg || !polyline) {
            const status = body?.status || 'SIN_RUTA';
            if (status === 'ZERO_RESULTS' || status === 'NOT_FOUND') {
                consecutiveDirectionsFailures = 0;
            }
            throw new Error(`Google Directions ${status}`);
        }
        consecutiveDirectionsFailures = 0;
        directionsCircuitOpenUntilMs = 0;
        const resultado = {
            distanciaMetros: Number(leg.distance?.value),
            duracionSegundos: Number(leg.duration_in_traffic?.value || leg.duration?.value),
            polyline: detailedPolyline(leg, String(polyline))
        };
        rutaCache.set(key, { timestamp: ahora, data: resultado });
        return resultado;
    } catch (error) {
        const msg = error?.message || 'ERROR_DIRECTIONS';
        const esFallaServicio = !msg.includes('ZERO_RESULTS') && !msg.includes('NOT_FOUND')
            && msg !== 'GOOGLE_DIRECTIONS_CIRCUIT_OPEN';
        if (esFallaServicio) {
            consecutiveDirectionsFailures += 1;
            if (consecutiveDirectionsFailures >= CIRCUIT_FAILURE_THRESHOLD) {
                directionsCircuitOpenUntilMs = Date.now() + CIRCUIT_COOLDOWN_MS;
                logger.warn('Circuit breaker abierto para Google Directions', {
                    consecutiveDirectionsFailures,
                    cooldownMs: CIRCUIT_COOLDOWN_MS,
                });
            }
        }
        throw error;
    }
}

// El propietario procede de Firestore, nunca de un nodo escrito por el cliente.
async function prepararSeguimiento(emergenciaId) {
    const snap = await db.collection('emergencias').doc(emergenciaId).get();
    await admin.database().ref(`tracking/despachos/${emergenciaId}`).transaction((actual) =>
        contextoSeguimiento(actual, snap.exists ? snap.data() : null, emergenciaId,
            snap.updateTime?.toMillis() || Date.now()));
}

async function actualizarRutaDespacho(emergenciaId, force = false) {
    const emergenciaRef = db.collection('emergencias').doc(emergenciaId);
    const despachoRef = admin.database().ref(`tracking/despachos/${emergenciaId}`);
    const emergenciaSnap = await emergenciaRef.get();
    const revision = emergenciaSnap.updateTime?.toMillis() || Date.now();
    await despachoRef.transaction((actual) => contextoSeguimiento(actual,
        emergenciaSnap.exists ? emergenciaSnap.data() : null, emergenciaId, revision));
    if (!emergenciaSnap.exists) {
        return { actualizado: false, motivo: 'EMERGENCIA_INEXISTENTE' };
    }

    const emergencia = emergenciaSnap.data();
    const patrullaId = String(emergencia.patrullaAsignadaId || '');
    if (ESTADOS_TERMINALES_RETENCION.includes(emergencia.estado)) {
        return { actualizado: false, motivo: 'SIN_DESPACHO_ACTIVO' };
    }
    if (!patrullaId) {
        return { actualizado: false, motivo: 'SIN_UNIDAD' };
    }

    const [patrullaTrackingSnap, vecinoTrackingSnap, despachoSnap] = await Promise.all([
        admin.database().ref(`tracking/patrulleros/${patrullaId}`).once('value'),
        admin.database().ref(`tracking/emergencias/${emergenciaId}`).once('value'),
        despachoRef.once('value')
    ]);
    const patrullaTracking = patrullaTrackingSnap.val() || {};
    const vecinoTracking = vecinoTrackingSnap.val() || {};
    const despachoAnterior = despachoSnap.val() || null;

    const origen = {
        latitud: Number(patrullaTracking.latitud),
        longitud: Number(patrullaTracking.longitud)
    };
    // Publicar GPS antes de consultar Directions: el coche no espera al ETA.
    const rawCapturada = Number(patrullaTracking.capturadaEnMs);
    const rawUltima = Number(patrullaTracking.ultimaActualizacion);
    const gpsTimestamp = Number.isFinite(rawCapturada) && rawCapturada > 0
        && Number.isFinite(rawUltima) && rawUltima > 0
        ? Math.min(rawCapturada, rawUltima)
        : (Number.isFinite(rawCapturada) && rawCapturada > 0
            ? rawCapturada
            : (Number.isFinite(rawUltima) && rawUltima > 0 ? rawUltima : 0));
    if (esCoordenadaValida(origen.latitud, origen.longitud)) {
        const posicion = {
            latitud: origen.latitud,
            longitud: origen.longitud,
            rumbo: Number.isFinite(Number(patrullaTracking.rumbo)) ? Number(patrullaTracking.rumbo) : 0,
            precision: Number.isFinite(Number(patrullaTracking.precision)) ? Number(patrullaTracking.precision) : 0,
            timestamp: gpsTimestamp,
            patrullaId
        };
        await despachoRef.transaction((actual) => {
            if (!actual) return null;
            if (actual?.revisionEmergencia !== revision || actual?.patrullaId !== patrullaId) return;
            if (actual?.posicion?.patrullaId === patrullaId
                && Number(actual.posicion.timestamp) > posicion.timestamp) return;
            return {
                ...actual,
                emergenciaId,
                vecinoId: emergencia.vecinoId,
                patrullaId,
                estado: emergencia.estado,
                tipo: emergencia.tipo,
                posicion,
                patrullaLatitud: origen.latitud,
                patrullaLongitud: origen.longitud,
                ubicacionPatrullaEnMs: posicion.timestamp
            };
        });
    }

    const trackingPerteneceAlVecino = vecinoTracking.vecinoId === emergencia.vecinoId;
    const destinoTrackingValido = trackingPerteneceAlVecino
        && esCoordenadaValida(Number(vecinoTracking.latitud), Number(vecinoTracking.longitud));
    const destino = {
        latitud: destinoTrackingValido ? Number(vecinoTracking.latitud) : Number(emergencia.latitud),
        longitud: destinoTrackingValido ? Number(vecinoTracking.longitud) : Number(emergencia.longitud)
    };

    if (!esCoordenadaValida(origen.latitud, origen.longitud)
        || !esCoordenadaValida(destino.latitud, destino.longitud)) {
        return { actualizado: false, motivo: 'COORDENADAS_NO_DISPONIBLES' };
    }

    const now = Date.now();
    const enSitio = emergencia.estado === 'EN_SITIO';
    if (!enSitio && !ESTADOS_CON_RUTA.includes(emergencia.estado)) {
        return { actualizado: false, motivo: 'ESTADO_SIN_RUTA' };
    }
    if (!enSitio && !debeRecalcularRuta(despachoAnterior, origen, destino, now, force)) {
        return { actualizado: false, motivo: 'THROTTLED' };
    }

    let ruta = null;
    let errorRuta = null;
    if (!enSitio) {
        try {
            ruta = await solicitarRutaGoogle(origen, destino, force);
        } catch (error) {
            errorRuta = error?.message || 'RUTA_NO_DISPONIBLE';
            logger.warn('Fallback a línea recta en cálculo de ruta', { emergenciaId, errorRuta });
        }
    }

    const distanciaDirecta = Math.round(calculateDistance(
        origen.latitud, origen.longitud, destino.latitud, destino.longitud
    ));
    const distanciaActual = enSitio ? 0
        : (Number.isFinite(ruta?.distanciaMetros) ? Math.round(ruta.distanciaMetros) : distanciaDirecta);
    const mismaUnidad = despachoAnterior?.patrullaId === patrullaId;
    const distanciaInicialAnterior = mismaUnidad ? Number(despachoAnterior?.distanciaInicialMetros) : NaN;
    const distanciaInicial = Number.isFinite(distanciaInicialAnterior) && distanciaInicialAnterior > 0
        ? distanciaInicialAnterior
        : Math.max(1, distanciaActual);
    const progresoPct = enSitio ? 100 : calcularProgresoRuta(
        distanciaInicial, distanciaActual, mismaUnidad ? despachoAnterior?.progresoPct : 0
    );
    const duracionSegundos = enSitio ? 0 : (Number.isFinite(ruta?.duracionSegundos)
        ? Math.max(1, Math.round(ruta.duracionSegundos))
        : Math.max(60, Math.ceil(distanciaDirecta / 9.72)));
    const etaMinutos = enSitio ? 0 : Math.max(1, Math.ceil(duracionSegundos / 60));
    const payload = {
        emergenciaId,
        vecinoId: emergencia.vecinoId,
        patrullaId,
        estado: emergencia.estado,
        tipo: emergencia.tipo,
        patrullaLatitud: origen.latitud,
        patrullaLongitud: origen.longitud,
        origenRutaLatitud: origen.latitud,
        origenRutaLongitud: origen.longitud,
        destinoLatitud: destino.latitud,
        destinoLongitud: destino.longitud,
        distanciaMetros: distanciaActual,
        distanciaInicialMetros: distanciaInicial,
        duracionSegundos,
        etaMinutos,
        progresoPct,
        polyline: ruta?.polyline || '',
        rutaDisponible: Boolean(ruta?.polyline) || enSitio,
        estimadoPor: enSitio ? 'LLEGADA_CONFIRMADA' : (ruta ? 'GOOGLE_DIRECTIONS' : 'LINEA_RECTA'),
        errorRuta: errorRuta || '',
        calculadoEnMs: now,
        ubicacionPatrullaEnMs: gpsTimestamp,
        ubicacionDestinoEnMs: destinoTrackingValido
            ? Number(vecinoTracking.ultimaActualizacion || 0)
            : Number(emergencia.timestampMs || 0),
        ultimaActualizacion: now
    };

    await despachoRef.transaction((actual) => {
        if (!actual) return null;
        if (actual?.revisionEmergencia !== revision || actual?.patrullaId !== patrullaId
            || Number(actual?.calculadoEnMs || 0) > now) return;
        const posicion = actual?.posicion?.patrullaId === patrullaId ? actual.posicion : null;
        return {
            ...payload,
            revisionEmergencia: revision,
            ...(posicion ? {
                posicion,
                patrullaLatitud: posicion.latitud,
                patrullaLongitud: posicion.longitud,
                ubicacionPatrullaEnMs: posicion.timestamp
            } : {})
        };
    });
    await db.runTransaction(async (transaction) => {
        const latest = await transaction.get(emergenciaRef);
        if (!latest.exists || latest.data().patrullaAsignadaId !== patrullaId
            || latest.data().estado !== emergencia.estado
            || Number(latest.data().rutaActualizadaEnMs || 0) > now) return;
        transaction.update(emergenciaRef, {
            etaMinutos,
            distanciaMetros: distanciaActual,
            progresoRutaPct: progresoPct,
            rutaDisponible: payload.rutaDisponible,
            rutaActualizadaEnMs: now
        });
    });
    return { actualizado: true, rutaDisponible: payload.rutaDisponible };
}

module.exports = {
    solicitarRutaGoogle,
    prepararSeguimiento,
    actualizarRutaDespacho,
    resetDirectionsCircuitBreaker
};
