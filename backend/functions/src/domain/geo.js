function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371e3;
    const p1 = lat1 * Math.PI / 180;
    const p2 = lat2 * Math.PI / 180;
    const dp = (lat2 - lat1) * Math.PI / 180;
    const dl = (lon2 - lon1) * Math.PI / 180;

    const a = Math.sin(dp / 2) * Math.sin(dp / 2)
        + Math.cos(p1) * Math.cos(p2)
        * Math.sin(dl / 2) * Math.sin(dl / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
}

function esCoordenadaValida(latitud, longitud) {
    return Number.isFinite(latitud) && latitud >= -90 && latitud <= 90
        && Number.isFinite(longitud) && longitud >= -180 && longitud <= 180
        && !(latitud === 0 && longitud === 0);
}

function normalizarUbicacionEmergencia(payload = {}) {
    if (payload.ubicacionDisponible === false) {
        return { valida: true, ubicacionDisponible: false };
    }

    const latitud = Number(payload.latitud);
    const longitud = Number(payload.longitud);
    const valida = esCoordenadaValida(latitud, longitud);

    return { valida, ubicacionDisponible: true, latitud, longitud };
}

module.exports = {
    calculateDistance,
    esCoordenadaValida,
    normalizarUbicacionEmergencia
};
