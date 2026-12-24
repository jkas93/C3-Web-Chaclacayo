const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { admin, db } = require('../config/firebase');
const { ENFORCE_WEB_APP_CHECK, ROLES_OPERADOR_VALIDOS } = require('../config/constants');
const { registrarAuditoria } = require('../services/audit');
const { exigirAdministradorActivo } = require('../services/authGuards');

exports.crearOperadorC3 = onCall({ enforceAppCheck: ENFORCE_WEB_APP_CHECK }, async (request) => {
    await exigirAdministradorActivo(request, 'Solo el ADMIN puede crear operadores C3.');

    const email = String(request.data?.email || '').trim().slice(0, 160);
    const password = String(request.data?.password || '');
    const nombre = String(request.data?.nombre || '').trim().slice(0, 120);
    const rol = String(request.data?.rol || '').trim().toUpperCase();

    if (!email || !password || !nombre || !rol) {
        throw new HttpsError('invalid-argument', 'Faltan campos obligatorios: email, password, nombre, rol.');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new HttpsError('invalid-argument', 'El correo electrónico del operador no es válido.');
    }
    if (!ROLES_OPERADOR_VALIDOS.includes(rol)) {
        throw new HttpsError('invalid-argument',
            `Rol inválido. Valores permitidos: ${ROLES_OPERADOR_VALIDOS.join(', ')}`);
    }
    if (password.length < 8 || password.length > 128) {
        throw new HttpsError('invalid-argument', 'La contraseña del operador debe tener entre 8 y 128 caracteres.');
    }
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
        if (createdUid) await db.collection('operadores_c3').doc(createdUid).delete().catch(() => null);
        if (createdUid) await admin.auth().deleteUser(createdUid).catch(() => null);
        if (error.code === 'auth/email-already-exists') {
            throw new HttpsError('already-exists', 'Ya existe un usuario con ese correo electrónico.');
        }
        console.error('Error creando operador C3:', error);
        throw new HttpsError('internal', error.message);
    }
});

exports.crearCuadrante = onCall({ enforceAppCheck: ENFORCE_WEB_APP_CHECK }, async (request) => {
    await exigirAdministradorActivo(request, 'Solo C3-DIOS puede crear cuadrantes.');
    const nombre = String(request.data?.nombre || '').trim().slice(0, 80);
    const path = request.data?.path;
    if (!nombre || !Array.isArray(path) || path.length < 3 || path.length > 100) {
        throw new HttpsError('invalid-argument', 'El cuadrante requiere nombre y entre 3 y 100 puntos.');
    }
    const puntos = path.map((punto) => ({ lat: Number(punto?.lat), lng: Number(punto?.lng) }));
    if (puntos.some((punto) => !Number.isFinite(punto.lat) || !Number.isFinite(punto.lng)
        || punto.lat < -90 || punto.lat > 90 || punto.lng < -180 || punto.lng > 180)) {
        throw new HttpsError('invalid-argument', 'El cuadrante contiene coordenadas no válidas.');
    }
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
