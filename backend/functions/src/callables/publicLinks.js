const crypto = require('crypto');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { admin, db } = require('../config/firebase');
const { ENFORCE_WEB_APP_CHECK, PUBLIC_UNITS_CACHE_MS } = require('../config/constants');
const { esUnidadVisiblePublicamente } = require('../domain/publicTracking');
const { registrarAuditoria } = require('../services/audit');
const { exigirAdministradorActivo } = require('../services/authGuards');
const { fetchAllPaginated } = require('../services/firestoreHelpers');
const {
    validateInput,
    obtenerUnidadesPublicasSchema,
    gestionarEnlacePublicoSchema,
} = require('../services/validation');

let publicUnitsCache = { expiresAtMs: 0, payload: null };

exports.obtenerUnidadesPublicas = onCall({ enforceAppCheck: ENFORCE_WEB_APP_CHECK }, async (request) => {
    const { token } = validateInput(obtenerUnidadesPublicasSchema, request.data);

    const enlaceSnap = await db.collection('enlaces_publicos').doc(token).get();
    if (!enlaceSnap.exists) {
        throw new HttpsError('not-found', 'El enlace público no existe.');
    }
    const enlace = enlaceSnap.data();
    const createdAtMs = Number(enlace.createdAt || 0);
    const expiresAtMs = Number(enlace.expiresAtMs || (createdAtMs + 8 * 60 * 60 * 1000));
    if (enlace.activo === false || !Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now()) {
        throw new HttpsError('permission-denied', 'El enlace público expiró o fue revocado.');
    }

    const now = Date.now();
    let baseUnits = publicUnitsCache.payload;
    if (!baseUnits || now >= publicUnitsCache.expiresAtMs) {
        const [unidadesSnap, trackingSnap] = await Promise.all([
            db.collection('patrulleros').get(),
            admin.database().ref('tracking/patrulleros').once('value')
        ]);
        const tracking = trackingSnap.val() || {};
        baseUnits = unidadesSnap.docs
            .map((doc) => {
                const unidad = doc.data();
                const ubicacion = tracking[doc.id];
                if (unidad.activo === false || !ubicacion) return null;
                return {
                    rawId: doc.id,
                    tipoServicio: unidad.tipoServicio,
                    estado: unidad.estado,
                    latitud: Number(ubicacion.latitud),
                    longitud: Number(ubicacion.longitud),
                    ultimaActualizacion: Number(ubicacion.ultimaActualizacion || 0)
                };
            })
            .filter((unidad) => unidad && esUnidadVisiblePublicamente(unidad, now));
        publicUnitsCache = { expiresAtMs: now + PUBLIC_UNITS_CACHE_MS, payload: baseUnits };
    }

    const unidades = baseUnits.map(({ rawId, ...rest }) => ({
        id: crypto.createHash('sha256').update(`${token}:${rawId}`).digest('hex').slice(0, 16),
        ...rest
    }));

    return { unidades, expiresAtMs };
});

exports.gestionarEnlacePublico = onCall({ enforceAppCheck: ENFORCE_WEB_APP_CHECK }, async (request) => {
    await exigirAdministradorActivo(request, 'Solo C3-DIOS puede administrar enlaces públicos.');
    const { accion, token: rawToken } = validateInput(gestionarEnlacePublicoSchema, request.data);

    if (accion === 'CREAR') {
        const token = crypto.randomBytes(24).toString('hex');
        const createdAt = Date.now();
        const expiresAtMs = createdAt + 8 * 60 * 60 * 1000;
        const nuevoEnlaceRef = db.collection('enlaces_publicos').doc(token);
        const activosDocs = await fetchAllPaginated(
            db.collection('enlaces_publicos').where('activo', '==', true), 400);
        for (let i = 0; i < activosDocs.length; i += 400) {
            const batch = db.batch();
            for (const enlaceActivo of activosDocs.slice(i, i + 400)) {
                batch.update(enlaceActivo.ref, {
                    activo: false,
                    revocadoEnMs: createdAt,
                    revocadoPor: request.auth.uid,
                    motivoRevocacion: 'REEMPLAZADO_POR_NUEVO_ENLACE'
                });
            }
            await batch.commit();
        }
        await nuevoEnlaceRef.set({
            activo: true,
            createdAt,
            expiresAtMs,
            creadoPor: request.auth.uid
        });
        await registrarAuditoria('ENLACE_PUBLICO_CREADO', request.auth.uid, null,
            `Token: ${token.slice(0, 8)}... | Expira: ${expiresAtMs}`);
        return { success: true, token, expiresAtMs };
    }

    if (accion === 'REVOCAR') {
        const token = String(rawToken || '').trim();
        if (token.length < 10 || token.length > 128) {
            throw new HttpsError('invalid-argument', 'El token no es válido.');
        }
        const enlaceRef = db.collection('enlaces_publicos').doc(token);
        if (!(await enlaceRef.get()).exists) throw new HttpsError('not-found', 'El enlace no existe.');
        await enlaceRef.update({
            activo: false,
            revocadoEnMs: Date.now(),
            revocadoPor: request.auth.uid
        });
        await registrarAuditoria('ENLACE_PUBLICO_REVOCADO', request.auth.uid, null,
            `Token: ${token.slice(0, 8)}...`);
        return { success: true };
    }

    throw new HttpsError('invalid-argument', 'Acción de enlace público no reconocida.');
});
