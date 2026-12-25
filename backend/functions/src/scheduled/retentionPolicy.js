const { onSchedule } = require('firebase-functions/v2/scheduler');
const { admin, db } = require('../config/firebase');
const {
    ESTADOS_TERMINALES_RETENCION,
    RETENCION_EVIDENCIA_MS,
    RETENCION_TRACKING_MS
} = require('../config/constants');
const { logger, withRequestId } = require('../config/logger');
const { esEmergenciaElegibleParaPurga, esTrackingExpirado } = require('../domain/retention');
const { registrarAuditoria } = require('../services/audit');
const { fetchAllPaginated } = require('../services/firestoreHelpers');

async function conReintentos(fn, intentos = 2) {
    let ultimoError;
    for (let i = 0; i < intentos; i += 1) {
        try {
            return await fn();
        } catch (error) {
            ultimoError = error;
        }
    }
    throw ultimoError;
}

exports.aplicarPoliticaRetencion = onSchedule({
    schedule: 'every day 03:00',
    timeZone: 'America/Lima'
}, async () => {
    const now = Date.now();
    const meta = withRequestId({ scheduled: 'aplicarPoliticaRetencion' });
    const cutoffSixMonths = now - RETENCION_EVIDENCIA_MS;
    const cutoffTracking = now - RETENCION_TRACKING_MS;
    const bucket = admin.storage().bucket();

    const expiradasPorEstado = await Promise.all(ESTADOS_TERMINALES_RETENCION.map((estado) =>
        fetchAllPaginated(
            db.collection('emergencias')
                .where('estado', '==', estado)
                .where('horaCierreMs', '<', cutoffSixMonths)
                .orderBy('horaCierreMs', 'asc'),
            250
        )));
    const expiradas = expiradasPorEstado.flat()
        .filter((doc) => esEmergenciaElegibleParaPurga(doc.data(), now));

    let emergenciasEliminadas = 0;
    let emergenciasFallidas = 0;
    let trackingEmergenciasEliminados = 0;
    let trackingDespachosEliminados = 0;
    let artefactosFallidos = 0;

    const purgadas = [];
    for (let i = 0; i < expiradas.length; i += 200) {
        const chunk = expiradas.slice(i, i + 200);
        const batch = db.batch();
        const alertasPorChunk = await Promise.all(
            chunk.map((em) => db.collection('alertas_operativas').where('emergenciaId', '==', em.id).get())
        );
        chunk.forEach((em, idx) => {
            batch.delete(em.ref);
            alertasPorChunk[idx].docs.forEach((aDoc) => batch.delete(aDoc.ref));
        });
        try {
            await conReintentos(() => batch.commit());
            emergenciasEliminadas += chunk.length;
            purgadas.push(...chunk);
        } catch (error) {
            emergenciasFallidas += chunk.length;
            logger.error('Error confirmando purga en Firestore', {
                ...meta,
                cantidad: chunk.length,
                error: error?.message || String(error),
            });
        }
    }

    for (const emergencia of purgadas) {
        let limpiezaExitosa = true;
        try {
            const trackingEmergenciaRef = admin.database().ref(`tracking/emergencias/${emergencia.id}`);
            const trackingDespachoRef = admin.database().ref(`tracking/despachos/${emergencia.id}`);
            const [trackingEmergenciaSnap, trackingDespachoSnap] = await Promise.all([
                trackingEmergenciaRef.once('value'),
                trackingDespachoRef.once('value')
            ]);
            const resultados = await Promise.allSettled([
                conReintentos(() => bucket.deleteFiles({ prefix: `emergencias_audio/${emergencia.id}/` })),
                conReintentos(() => trackingEmergenciaRef.remove()),
                conReintentos(() => trackingDespachoRef.remove())
            ]);
            resultados.forEach((r, idx) => {
                if (r.status === 'rejected') {
                    limpiezaExitosa = false;
                    logger.error('Fallo compensatorio limpiando artefacto de emergencia', {
                        ...meta,
                        emergenciaId: emergencia.id,
                        artefactoIndex: idx,
                        error: r.reason?.message || String(r.reason),
                    });
                }
            });
            if (trackingEmergenciaSnap.exists()) trackingEmergenciasEliminados += 1;
            if (trackingDespachoSnap.exists()) trackingDespachosEliminados += 1;
            if (!limpiezaExitosa) artefactosFallidos += 1;
        } catch (error) {
            artefactosFallidos += 1;
            logger.error('Error limpiando artefactos de emergencia purgada', {
                ...meta,
                emergenciaId: emergencia.id,
                error: error?.message || String(error),
            });
        }
    }

    const trackingRoot = admin.database().ref('tracking');
    const updates = {};
    for (const grupo of ['patrulleros', 'emergencias', 'despachos']) {
        const snap = await trackingRoot.child(grupo)
            .orderByChild('ultimaActualizacion')
            .endAt(cutoffTracking - 1)
            .once('value');
        snap.forEach((item) => {
            const ultimaActualizacion = Number(item.child('ultimaActualizacion').val() || 0);
            if (esTrackingExpirado(ultimaActualizacion, now)) {
                updates[`${grupo}/${item.key}`] = null;
            }
        });
    }
    if (Object.keys(updates).length > 0) await trackingRoot.update(updates);

    const usuariosInactivos = await fetchAllPaginated(
        db.collection('usuarios')
            .where('activo', '==', false)
            .where('desactivadoEnMs', '<', cutoffSixMonths),
        250
    );
    let usuariosEliminados = 0;
    let usuariosFallidos = 0;
    for (const usuario of usuariosInactivos) {
        const data = usuario.data();
        try {
            if (data.uid) {
                try {
                    await admin.auth().deleteUser(data.uid);
                } catch (error) {
                    if (error?.code !== 'auth/user-not-found') throw error;
                }
                await conReintentos(() => bucket.deleteFiles({ prefix: `vecinos_fotos/${data.uid}.webp` }));
            }
            await usuario.ref.delete();
            usuariosEliminados += 1;
        } catch (error) {
            usuariosFallidos += 1;
            logger.error('No se pudo purgar el perfil inactivo', {
                ...meta,
                usuarioId: usuario.id,
                error: error?.message || String(error),
            });
        }
    }

    const enlacesAntiguos = await db.collection('enlaces_publicos')
        .where('expiresAtMs', '<', now - 30 * 24 * 60 * 60 * 1000)
        .limit(200)
        .get();
    if (!enlacesAntiguos.empty) {
        const b = db.batch();
        enlacesAntiguos.docs.forEach((d) => b.delete(d.ref));
        await b.commit();
    }

    await registrarAuditoria('PURGA_RETENCION', 'system', null,
        `Emergencias: ${emergenciasEliminadas} | Emergencias fallidas: ${emergenciasFallidas}`
        + ` | Tracking: ${Object.keys(updates).length + trackingEmergenciasEliminados + trackingDespachosEliminados}`
        + ` | Artefactos fallidos: ${artefactosFallidos}`
        + ` | Usuarios: ${usuariosEliminados}`
        + ` | Usuarios fallidos: ${usuariosFallidos}`);
});
