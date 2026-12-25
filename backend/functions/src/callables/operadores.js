const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { admin, db } = require('../config/firebase');
const { ENFORCE_WEB_APP_CHECK } = require('../config/constants');
const { logger, withRequestId } = require('../config/logger');
const { registrarAuditoria } = require('../services/audit');
const { exigirAdministradorActivo } = require('../services/authGuards');
const {
    validateInput,
    crearOperadorC3Schema,
    editarOperadorC3Schema,
    cambiarEstadoOperadorC3Schema,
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

exports.editarOperadorC3 = onCall({ enforceAppCheck: ENFORCE_WEB_APP_CHECK }, async (request) => {
    await exigirAdministradorActivo(request, 'Solo el ADMIN puede editar operadores C3.');
    const meta = withRequestId({ callable: 'editarOperadorC3', uid: request.auth.uid });
    const { uid, nombre, rol } = validateInput(editarOperadorC3Schema, request.data);

    if (uid === request.auth.uid) {
        throw new HttpsError('failed-precondition', 'No puede modificar su propia cuenta administrativa.');
    }

    try {
        const operadorRef = db.collection('operadores_c3').doc(uid);
        const operadorSnap = await operadorRef.get();
        if (!operadorSnap.exists) {
            throw new HttpsError('not-found', 'El operador no existe.');
        }

        const prev = operadorSnap.data();
        if (prev.rol === 'ADMIN') {
            throw new HttpsError('permission-denied', 'No se pueden modificar cuentas ADMIN desde este formulario.');
        }

        await admin.auth().updateUser(uid, { displayName: nombre });
        await admin.auth().setCustomUserClaims(uid, { role: rol });
        if (prev.rol !== rol) {
            await admin.auth().revokeRefreshTokens(uid);
        }

        await operadorRef.update({
            nombre,
            rol,
            actualizadoEnMs: Date.now(),
            actualizadoPor: request.auth.uid,
        });

        await registrarAuditoria('OPERADOR_EDITADO', request.auth.uid, null, `UID: ${uid} | Rol: ${rol}`);
        return { success: true };
    } catch (error) {
        if (error instanceof HttpsError) throw error;
        logger.error('Error editando operador C3', { ...meta, error: error?.message || String(error) });
        throw new HttpsError('internal', error.message);
    }
});

exports.cambiarEstadoOperadorC3 = onCall({ enforceAppCheck: ENFORCE_WEB_APP_CHECK }, async (request) => {
    await exigirAdministradorActivo(request, 'Solo el ADMIN puede cambiar el estado de operadores C3.');
    const meta = withRequestId({ callable: 'cambiarEstadoOperadorC3', uid: request.auth.uid });
    const { uid, activo, motivo } = validateInput(cambiarEstadoOperadorC3Schema, request.data);

    if (uid === request.auth.uid) {
        throw new HttpsError('failed-precondition', 'No puede desactivar su propia cuenta activa.');
    }

    try {
        const operadorRef = db.collection('operadores_c3').doc(uid);
        const operadorSnap = await operadorRef.get();
        if (!operadorSnap.exists) {
            throw new HttpsError('not-found', 'El operador no existe.');
        }

        const prev = operadorSnap.data();
        if (prev.rol === 'ADMIN') {
            throw new HttpsError('permission-denied', 'No se pueden suspender cuentas ADMIN desde este formulario.');
        }

        await admin.auth().updateUser(uid, { disabled: !activo });
        if (!activo) {
            await admin.auth().revokeRefreshTokens(uid);
        } else {
            await admin.auth().setCustomUserClaims(uid, { role: prev.rol });
        }

        const now = Date.now();
        await operadorRef.update(
            activo
                ? {
                    activo: true,
                    reactivadoEnMs: now,
                    reactivadoPor: request.auth.uid,
                }
                : {
                    activo: false,
                    desactivadoEnMs: now,
                    desactivadoPor: request.auth.uid,
                    motivoDesactivacion: motivo,
                }
        );

        await registrarAuditoria(
            activo ? 'OPERADOR_REACTIVADO' : 'OPERADOR_DESACTIVADO',
            request.auth.uid,
            null,
            activo ? `UID: ${uid}` : `UID: ${uid} | Motivo: ${motivo}`
        );

        return { success: true, activo };
    } catch (error) {
        if (error instanceof HttpsError) throw error;
        logger.error('Error cambiando estado operador C3', { ...meta, error: error?.message || String(error) });
        throw new HttpsError('internal', error.message);
    }
});
