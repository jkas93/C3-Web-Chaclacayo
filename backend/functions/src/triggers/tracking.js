const { onDocumentWritten } = require('firebase-functions/v2/firestore');
const { onValueWritten } = require('firebase-functions/v2/database');
const { db } = require('../config/firebase');
const {
    ESTADOS_CON_RUTA,
    GOOGLE_MAPS_SERVER_API_KEY,
    TIPOS_SERVICIO_VALIDOS
} = require('../config/constants');
const { usableDispatchPosition } = require('../../dispatch-location');
const { intentarAsignarUnidad } = require('../services/dispatch');
const { actualizarRutaDespacho, prepararSeguimiento } = require('../services/dispatchTracking');

exports.sincronizarRutaDespachoPorUnidad = onValueWritten({
    ref: 'tracking/patrulleros/{unidadId}',
    secrets: [GOOGLE_MAPS_SERVER_API_KEY]
}, async (event) => {
    if (!event.data.after.exists()) return null;
    const unidadId = event.params.unidadId;
    const gpsActual = event.data.after.val();
    const gpsUsable = usableDispatchPosition(gpsActual);

    const emergencias = await db.collection('emergencias')
        .where('patrullaAsignadaId', '==', unidadId)
        .where('estado', 'in', [...ESTADOS_CON_RUTA, 'EN_SITIO'])
        .get();

    if (!emergencias.empty) {
        return Promise.all(emergencias.docs.map((doc) => actualizarRutaDespacho(doc.id)));
    }

    // Reanudar cola cuando vuelve el GPS, incluso sin cambio de disponibilidad.
    if (gpsUsable) {
        const unit = await db.collection('patrulleros').doc(unidadId).get();
        const data = unit.data();
        if (data?.estado === 'DISPONIBLE' && data.activo !== false
            && TIPOS_SERVICIO_VALIDOS.includes(data.tipoServicio)) {
            const pending = await db.collection('emergencias')
                .where('tipo', '==', data.tipoServicio)
                .where('estado', 'in', ['PENDIENTE_SIN_UNIDAD', 'PENDIENTE', 'COACCION'])
                .orderBy('prioridad', 'asc').orderBy('timestampMs', 'asc').limit(15).get();
            const now = Date.now();
            for (const doc of pending.docs) {
                const emData = doc.data();
                if (emData.patrullaAsignadaId) continue;
                if (emData.estado !== 'PENDIENTE_SIN_UNIDAD' && now - Number(emData.timestampMs || 0) < 15_000) continue;
                const assigned = await intentarAsignarUnidad(doc.id, emData);
                if (assigned.assigned) break;
            }
        }
    }
    return null;
});

exports.sincronizarRutaDespachoPorVecino = onValueWritten({
    ref: 'tracking/emergencias/{emergenciaId}',
    secrets: [GOOGLE_MAPS_SERVER_API_KEY]
}, async (event) => {
    if (!event.data.after.exists()) return null;
    return actualizarRutaDespacho(event.params.emergenciaId);
});

exports.sincronizarRutaDespachoPorEmergencia = onDocumentWritten({
    document: 'emergencias/{emergenciaId}',
    secrets: [GOOGLE_MAPS_SERVER_API_KEY]
}, async (event) => {
    const emergenciaId = event.params.emergenciaId;
    if (!event.data.after.exists) {
        await prepararSeguimiento(emergenciaId);
        return null;
    }
    const before = event.data.before.exists ? event.data.before.data() : {};
    const after = event.data.after.data();
    // En creación sin unidad aún, asignarUnidadCercana ya ejecuta prepararSeguimiento.
    if (!event.data.before.exists && !after.patrullaAsignadaId) return null;
    const cambioRelevante = !event.data.before.exists
        || before.estado !== after.estado
        || before.patrullaAsignadaId !== after.patrullaAsignadaId
        || before.latitud !== after.latitud
        || before.longitud !== after.longitud;
    if (!cambioRelevante) return null;
    return actualizarRutaDespacho(emergenciaId, true);
});
