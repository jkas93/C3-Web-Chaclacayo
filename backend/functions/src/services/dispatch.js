const { admin, db, messaging } = require('../config/firebase');
const { ESTADOS_ASIGNABLES, TIPOS_SERVICIO_VALIDOS } = require('../config/constants');
const { usableDispatchPosition } = require('../../dispatch-location');
const { calculateDistance } = require('../domain/geo');
const { getPrioridadEmergencia } = require('../domain/emergencies');
const { registrarAuditoria } = require('./audit');

async function marcarSinUnidad(emergenciaId, tipoServicio, esCoaccion, motivo) {
    const emergenciaRef = db.collection('emergencias').doc(emergenciaId);
    const actualizado = await db.runTransaction(async (transaction) => {
        const snap = await transaction.get(emergenciaRef);
        if (!snap.exists) return;
        const emergencia = snap.data();
        if (!ESTADOS_ASIGNABLES.includes(emergencia.estado) || emergencia.patrullaAsignadaId) return;

        const coaccionActiva = Boolean(emergencia.esCoaccion || esCoaccion);
        const prioridad = getPrioridadEmergencia(emergencia, coaccionActiva);
        if (emergencia.estado === 'PENDIENTE_SIN_UNIDAD' && emergencia.motivoPendiente === motivo
            && emergencia.prioridad === prioridad && emergencia.esCoaccion === coaccionActiva) return false;
        transaction.update(emergenciaRef, {
            estado: 'PENDIENTE_SIN_UNIDAD',
            esCoaccion: coaccionActiva,
            prioridad,
            requiereEscalamiento: prioridad === 'P1',
            motivoPendiente: motivo,
            horaSinUnidadMs: emergencia.horaSinUnidadMs || Date.now()
        });
        return true;
    });

    if (actualizado) {
        await registrarAuditoria('SIN_UNIDADES', 'system', emergenciaId,
            `Tipo: ${tipoServicio} | Motivo: ${motivo}`);
    }
    return actualizado;
}

async function intentarAsignarUnidad(emergenciaId, emergencia) {
    if (!ESTADOS_ASIGNABLES.includes(emergencia.estado) || emergencia.patrullaAsignadaId) {
        return { assigned: false, reason: 'ESTADO_NO_ASIGNABLE' };
    }

    const tipoServicio = emergencia.tipo;
    const esCoaccion = emergencia.estado === 'COACCION' || emergencia.esCoaccion === true;
    if (!TIPOS_SERVICIO_VALIDOS.includes(tipoServicio)) {
        await registrarAuditoria('TIPO_INVALIDO', 'system', emergenciaId, `Tipo recibido: ${tipoServicio}`);
        return { assigned: false, reason: 'TIPO_INVALIDO' };
    }

    const eLat = emergencia.latitud;
    const eLon = emergencia.longitud;
    if (!Number.isFinite(eLat) || Math.abs(eLat) > 90 || !Number.isFinite(eLon)
        || Math.abs(eLon) > 180 || emergencia.ubicacionDisponible === false || (eLat === 0 && eLon === 0)) {
        await marcarSinUnidad(emergenciaId, tipoServicio, esCoaccion, 'UBICACION_NO_DISPONIBLE');
        return { assigned: false, reason: 'UBICACION_NO_DISPONIBLE' };
    }

    try {
        const unidadesSnapshot = await db.collection('patrulleros')
            .where('estado', '==', 'DISPONIBLE')
            .where('tipoServicio', '==', tipoServicio)
            .get();

        if (unidadesSnapshot.empty) {
            await marcarSinUnidad(emergenciaId, tipoServicio, esCoaccion, 'SIN_UNIDADES_DISPONIBLES');
            return { assigned: false, reason: 'SIN_UNIDADES_DISPONIBLES' };
        }

        const trackingSnaps = await Promise.all(
            unidadesSnapshot.docs.map((doc) =>
                admin.database().ref(`tracking/patrulleros/${doc.id}`).once('value'))
        );
        const tracking = Object.fromEntries(
            unidadesSnapshot.docs.map((doc, idx) => [doc.id, trackingSnaps[idx].val()])
        );
        const unidades = unidadesSnapshot.docs
            .map((doc) => ({ ...doc.data(), id: doc.id, gps: tracking[doc.id] }))
            .filter((unidad) => unidad.activo !== false && typeof unidad.tokenFCM === 'string'
                && unidad.tokenFCM.trim() && usableDispatchPosition(unidad.gps))
            .map((unidad) => ({ ...unidad, dist: calculateDistance(eLat, eLon, unidad.gps.latitud, unidad.gps.longitud) }))
            .sort((a, b) => a.dist - b.dist || a.id.localeCompare(b.id));

        if (unidades.length === 0) {
            await marcarSinUnidad(emergenciaId, tipoServicio, esCoaccion, 'SIN_UNIDADES_CON_GPS_RECIENTE_Y_NOTIFICACIONES');
            return { assigned: false, reason: 'SIN_UNIDADES_CON_GPS_RECIENTE_Y_NOTIFICACIONES' };
        }

        for (const candidata of unidades) {
            let identidad;
            try {
                identidad = await admin.auth().getUser(candidata.id);
            } catch (error) {
                if (error.code === 'auth/user-not-found') continue;
                throw error;
            }
            if (identidad.disabled || identidad.customClaims?.role !== 'PATRULLERO'
                || identidad.customClaims?.tipoServicio !== tipoServicio) continue;

            const emergenciaRef = db.collection('emergencias').doc(emergenciaId);
            const unidadRef = db.collection('patrulleros').doc(candidata.id);
            const asignada = await db.runTransaction(async (transaction) => {
                const [emergenciaActual, unidadActual] = await Promise.all([
                    transaction.get(emergenciaRef),
                    transaction.get(unidadRef)
                ]);
                if (!emergenciaActual.exists || !unidadActual.exists) return;

                const datosEmergencia = emergenciaActual.data();
                const datosUnidad = unidadActual.data();
                if (!ESTADOS_ASIGNABLES.includes(datosEmergencia.estado)
                    || datosEmergencia.patrullaAsignadaId
                    || datosUnidad.estado !== 'DISPONIBLE'
                    || datosUnidad.activo === false
                    || datosUnidad.tokenFCM !== candidata.tokenFCM
                    || !usableDispatchPosition(candidata.gps)
                    || datosUnidad.tipoServicio !== tipoServicio) return false;

                transaction.update(unidadRef, { estado: 'EN_SERVICIO' });
                transaction.update(emergenciaRef, {
                    patrullaAsignadaId: candidata.id,
                    unidadAsignada: {
                        nombre: candidata.nombre || '',
                        unidad: candidata.unidad || '',
                        placa: candidata.placa || '',
                        telefono: candidata.telefono || '',
                        tipoServicio: candidata.tipoServicio
                    },
                    estado: 'DESPACHADA',
                    esCoaccion,
                    prioridad: getPrioridadEmergencia(datosEmergencia, esCoaccion),
                    motivoPendiente: admin.firestore.FieldValue.delete(),
                    requiereEscalamiento: false,
                    horaAsignacionMs: Date.now(),
                    criterioAsignacion: 'DISTANCIA_DIRECTA_GPS_RTDB',
                    distanciaAsignacionMetros: Math.round(candidata.dist),
                    gpsAsignacionCapturadoEnMs: candidata.gps.capturadaEnMs,
                    notificacionDespacho: 'PENDIENTE_ENVIO'
                });
                transaction.create(db.collection('auditoria').doc(), {
                    accion: 'DESPACHO_AUTOMATICO',
                    ejecutadoPor: 'system',
                    emergenciaId,
                    detalles: `Tipo: ${tipoServicio} | Asignado: ${candidata.id} | Criterio: DISTANCIA_DIRECTA_GPS_RTDB | Metros: ${Math.round(candidata.dist)} | EdadGPSms: ${Date.now() - candidata.gps.capturadaEnMs}`,
                    timestamp: admin.firestore.FieldValue.serverTimestamp()
                });
                return true;
            });

            if (!asignada) continue;

            let notificacion = 'ENVIADA_A_FCM';
            try {
                await messaging.send({
                    token: candidata.tokenFCM,
                    data: {
                        emergenciaId,
                        tipo: tipoServicio,
                        coaccion: esCoaccion ? 'true' : 'false',
                        accion: 'NUEVA_EMERGENCIA'
                    },
                    android: { priority: 'high' }
                });
            } catch (error) {
                notificacion = 'ERROR_ENVIO';
                await registrarAuditoria('ERROR_NOTIFICACION_DESPACHO', 'system', emergenciaId,
                    `Código: ${error.code || 'ERROR_FCM'}; asignación conservada, verificar recepción desde central.`);
            }
            await db.runTransaction(async (transaction) => {
                const current = await transaction.get(emergenciaRef);
                if (current.exists && current.data().patrullaAsignadaId === candidata.id
                    && current.data().estado === 'DESPACHADA') {
                    transaction.update(emergenciaRef, { notificacionDespacho: notificacion });
                }
            });
            return { assigned: true, unidadId: candidata.id, notificacion };
        }
        await marcarSinUnidad(emergenciaId, tipoServicio, esCoaccion, 'SIN_CANDIDATAS_VALIDAS_AL_CONFIRMAR');
        return { assigned: false, reason: 'SIN_CANDIDATAS_VALIDAS_AL_CONFIRMAR' };
    } catch (error) {
        console.error('Error en despacho automatico:', error);
        await registrarAuditoria('ERROR_DESPACHO', 'system', emergenciaId, error.message);
        return { assigned: false, reason: 'ERROR_DESPACHO' };
    }
}

module.exports = {
    marcarSinUnidad,
    intentarAsignarUnidad
};
