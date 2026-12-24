const { contextoSeguimiento, debeRecalcularRuta } = require('../src/domain/publicTracking');

describe('seguimiento continuo y privacidad', () => {
    const emergency = { vecinoId: 'v1', patrullaAsignadaId: 'p1', estado: 'DESPACHADA', tipo: 'POLICIA' };
    test('autoriza al propietario antes de disponer de coordenadas o ruta', () => {
        expect(contextoSeguimiento(null, { ...emergency, patrullaAsignadaId: null }, 'e1', 100))
            .toMatchObject({ vecinoId: 'v1', patrullaId: '', revisionEmergencia: 100 });
    });
    test('una reasignación o retiro elimina los datos de la unidad anterior', () => {
        const old = { vecinoId: 'v1', patrullaId: 'p1', posicion: { latitud: -12 }, polyline: 'old', revisionEmergencia: 100 };
        expect(contextoSeguimiento(old, { ...emergency, patrullaAsignadaId: 'p2' }, 'e1', 101).posicion).toBeUndefined();
        expect(contextoSeguimiento(old, { ...emergency, patrullaAsignadaId: null }, 'e1', 101).polyline).toBeUndefined();
    });
    test('un cierre retira la ubicación y una ejecución antigua no puede revivirla', () => {
        const closed = contextoSeguimiento({ posicion: { latitud: -12 } }, { ...emergency, estado: 'RESUELTA' }, 'e1', 200);
        expect(closed.vecinoId).toBeUndefined();
        expect(closed.posicion).toBeUndefined();
        expect(contextoSeguimiento(closed, emergency, 'e1', 100)).toBeUndefined();
    });
    test('el GPS nuevo no borra el origen usado para decidir refrescar la ruta', () => {
        const previous = { calculadoEnMs: 100_000, ultimaActualizacion: 110_000,
            patrullaLatitud: -11.979, patrullaLongitud: -76.77,
            origenRutaLatitud: -11.98, origenRutaLongitud: -76.77,
            destinoLatitud: -11.97, destinoLongitud: -76.77 };
        expect(debeRecalcularRuta(previous, { latitud: -11.979, longitud: -76.77 },
            { latitud: -11.97, longitud: -76.77 }, 111_000)).toBe(true);
        expect(debeRecalcularRuta(previous, { latitud: -11.98, longitud: -76.77 },
            { latitud: -11.97, longitud: -76.77 }, 131_000)).toBe(true);
    });
});
