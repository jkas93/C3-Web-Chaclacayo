function decodePolyline(encoded) {
    const points = [];
    let index = 0, lat = 0, lng = 0;
    function component() {
        let value = 0, shift = 0, part;
        do {
            if (index >= encoded.length || shift > 30) throw new Error('POLYLINE_INVALIDA');
            part = encoded.charCodeAt(index++) - 63;
            if (part < 0 || part > 63) throw new Error('POLYLINE_INVALIDA');
            value |= (part & 31) << shift;
            shift += 5;
        } while (part >= 32);
        return value & 1 ? ~(value >> 1) : value >> 1;
    }
    while (index < encoded.length) {
        lat += component(); lng += component();
        points.push([lat, lng]);
    }
    return points;
}

function encodePolyline(points) {
    let lat = 0, lng = 0, encoded = '';
    function component(delta) {
        let value = delta < 0 ? ~(delta << 1) : delta << 1;
        while (value >= 32) { encoded += String.fromCharCode((32 | (value & 31)) + 63); value >>>= 5; }
        encoded += String.fromCharCode(value + 63);
    }
    for (const point of points) {
        component(point[0] - lat); component(point[1] - lng);
        [lat, lng] = point;
    }
    return encoded;
}

// La geometría de cada maniobra conserva esquinas que el overview simplifica.
function detailedPolyline(leg, fallback) {
    try {
        if (!leg?.steps?.length || leg.steps.some(step => !step.polyline?.points)) return fallback;
        const points = [];
        for (const step of leg.steps) {
            for (const point of decodePolyline(step.polyline.points)) {
                const last = points[points.length - 1];
                if (!last || last[0] !== point[0] || last[1] !== point[1]) points.push(point);
            }
        }
        return points.length > 1 ? encodePolyline(points) : fallback;
    } catch { return fallback; }
}

module.exports = { decodePolyline, encodePolyline, detailedPolyline };
