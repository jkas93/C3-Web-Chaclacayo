const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { admin, db } = require('../config/firebase');
const { ENFORCE_WEB_APP_CHECK } = require('../config/constants');
const { logger, withRequestId } = require('../config/logger');
const { registrarAuditoria } = require('../services/audit');
const { exigirAdministradorActivo } = require('../services/authGuards');
const {
    validateInput,
    crearOperadorC3Schema,
    crearCuadranteSchema,
} = require('../services/validation');

exports.crearOperadorC3 = onCall({ enforceAppCheck: ENFORCE_WEB_APP_CHECK }, async (request) => {
    await exigirAdministradorActivo(request, 'Solo el ADMIN puede crear operadores C3.');
    const meta = withRequestId({ callable: 'crearOperadorC3', uid: request.auth.uid });
    const { email, password, nombre, rol } = validateInput(crearOperadorC3Schema, request.data);

    if (rol === 'ADMIN') {
        throw new HttpsError('permission-denied',
            'No se pueden crear operadores con rol ADMIN desde este formulario. Contacte al super-administrador.');
    }

    let createdUid = null;
    try {
        const userRecord = await admin.auth().createUser({
            email,
            password,
            displayName: nombre
        });

        const uid = userRecord.uid;
        createdUid = uid;
        await admin.auth().setCustomUserClaims(uid, { role: rol });

        await db.collection('operadores_c3').doc(uid).set({
            uid,
            nombre,
            email,
            rol,
            creadoPor: request.auth.uid,
            creadoEn: admin.firestore.FieldValue.serverTimestamp(),
            activo: true
        });

        await registrarAuditoria('OPERADOR_CREADO', request.auth.uid, null,
            `Operador: ${email} | Rol: ${rol}`);

        return { success: true, uid };
    } catch (error) {
        if (createdUid) {
            await db.collection('operadores_c3').doc(createdUid).delete()
                .catch((err) => logger.warn('Error revirtiendo doc operador', { ...meta, error: err?.message }));
            await admin.auth().deleteUser(createdUid)
                .catch((err) => logger.warn('Error revirtiendo Auth operador', { ...meta, error: err?.message }));
        }
        if (error.code === 'auth/email-already-exists') {
            throw new HttpsError('already-exists', 'Ya existe un usuario con ese correo electrónico.');
        }
        logger.error('Error creando operador C3', { ...meta, error: error?.message || String(error) });
        throw new HttpsError('internal', error.message);
    }
});

exports.crearCuadrante = onCall({ enforceAppCheck: ENFORCE_WEB_APP_CHECK }, async (request) => {
    await exigirAdministradorActivo(request, 'Solo C3-DIOS puede crear cuadrantes.');
    const { nombre, path } = validateInput(crearCuadranteSchema, request.data);
    const puntos = path.map((punto) => ({ lat: punto.lat, lng: punto.lng }));
    const ref = await db.collection('cuadrantes').add({
        nombre,
        path: puntos,
        creadoEnMs: Date.now(),
        creadoPor: request.auth.uid
    });
    await registrarAuditoria('CUADRANTE_CREADO', request.auth.uid, null,
        `Cuadrante: ${ref.id} | Nombre: ${nombre} | Puntos: ${puntos.length}`);
    return { success: true, id: ref.id };
});

exports.sincronizarClaimsSesion = onCall({ enforceAppCheck: ENFORCE_WEB_APP_CHECK }, async (request) => {
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Debe iniciar sesión.');
    }
    const uid = request.auth.uid;
    const [authUser, operadorSnap, patrulleroSnap, vecinoQuery] = await Promise.all([
        admin.auth().getUser(uid).catch(() => null),
        db.collection('operadores_c3').doc(uid).get(),
        db.collection('patrulleros').doc(uid).get(),
        db.collection('usuarios').where('uid', '==', uid).limit(1).get()
    ]);

    if (!authUser || authUser.disabled) {
        throw new HttpsError('permission-denied', 'La cuenta está deshabilitada.');
    }

    let claims = null;
    if (operadorSnap.exists && operadorSnap.data().activo !== false) {
        claims = { role: operadorSnap.data().rol };
    } else if (patrulleroSnap.exists && patrulleroSnap.data().activo !== false) {
        claims = { role: 'PATRULLERO', tipoServicio: patrulleroSnap.data().tipoServicio };
    } else if (!vecinoQuery.empty && vecinoQuery.docs[0].data().activo !== false) {
        claims = { role: 'VECINO' };
    }

    if (!claims) {
        throw new HttpsError('permission-denied', 'La cuenta no tiene un perfil activo.');
    }
    await admin.auth().setCustomUserClaims(uid, claims);
    return { success: true, ...claims };
});
