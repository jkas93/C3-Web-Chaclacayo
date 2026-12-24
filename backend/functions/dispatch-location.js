const MAX_GPS_AGE_MS = 30_000;
function usableDispatchPosition(position, now = Date.now()) {
    if (!position) return false;
    const { latitud, longitud, capturadaEnMs, ultimaActualizacion, precision } = position;
    return Number.isFinite(latitud) && Math.abs(latitud) <= 90
        && Number.isFinite(longitud) && Math.abs(longitud) <= 180
        && !(latitud === 0 && longitud === 0)
        && Number.isFinite(precision) && precision >= 0 && precision <= 40
        && [capturadaEnMs, ultimaActualizacion].every(t => Number.isFinite(t)
            && now - t <= MAX_GPS_AGE_MS && t <= now + 5_000);
}
module.exports = { usableDispatchPosition, MAX_GPS_AGE_MS };
