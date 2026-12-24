const { decodePolyline, encodePolyline, detailedPolyline } = require('../route-geometry');

test('conserva cada esquina y elimina el punto duplicado entre maniobras', () => {
    const points = [[-1200000, -7700000], [-1199990, -7700000], [-1199990, -7699990]];
    const leg = { steps: [
        { polyline: { points: encodePolyline(points.slice(0, 2)) } },
        { polyline: { points: encodePolyline(points.slice(1)) } },
    ] };
    expect(decodePolyline(detailedPolyline(leg, 'fallback'))).toEqual(points);
});

test('una geometría incompleta conserva el overview válido', () => {
    expect(detailedPolyline({ steps: [{ polyline: { points: '_' } }] }, 'fallback')).toBe('fallback');
    expect(detailedPolyline({ steps: [{}] }, 'fallback')).toBe('fallback');
});
