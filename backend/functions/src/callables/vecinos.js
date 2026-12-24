const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { admin, db } = require('../config/firebase');
const { ENFORCE_WEB_APP_CHECK, TIPOS_SERVICIO_VALIDOS } = require('../config/constants');
const { clasificarVinculoDispositivo } = require('../domain/deviceBinding');
const { normalizarUbicacionEmergencia } = require('../domain/geo');
const { hashPin, validarNuevaClaveVecino, verificarPinHash } = require('../domain/pin');
const { registrarAuditoria } = require('../services/audit');
const { exigirAdministradorActivo } = require('../services/authGuards');
const { prepararSeguimiento } = require('../services/dispatchTracking');

exports.crearVecino = onCall({ enforceAppCheck: ENFORCE_WEB_APP_CHECK }, async (request) => {
    await exigirAdministradorActivo(request, 'Solo C3-DIOS puede registrar vecinos.');

    const cleanNombre = String(request.data?.nombre || '').trim().slice(0, 120);
    const cleanDni = String(request.data?.dni || '').trim();
    const cleanPhone = String(request.data?.telefono || '').trim();
    const cleanDireccion = String(request.data?.direccion || '').trim().slice(0, 250);
    const cleanCorreo = String(request.data?.correo || '').trim().slice(0, 160);
    const cleanFechaNac = String(request.data?.fechaNacimiento || '').trim().slice(0, 10);
    const cleanContactoNombre = String(request.data?.contactoEmergenciaNombre || '').trim().slice(0, 120);
    const cleanContactoTel = String(request.data?.contactoEmergenciaTelefono || '').trim();
    const claveTemporal = String(request.data?.claveTemporal || '');
    const pinNormal = String(request.data?.pinNormal || '').trim();
    const pinCoaccion = String(request.data?.pinCoaccion || '').trim();

    if (!cleanNombre || !/^\d{8}$/.test(cleanDni) || !/^9\d{8}$/.test(cleanPhone) || !cleanDireccion
        || !claveTemporal || !/^\d{4}$/.test(pinNormal) || !/^\d{4}$/.test(pinCoaccion)) {
        throw new HttpsError('invalid-argument', 'Los datos del vecino, clave temporal y PINes no son válidos.');
    }
    if (cleanCorreo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanCorreo)) {
        throw new HttpsError('invalid-argument', 'El correo electrónico no es válido.');
    }
    if (cleanContactoTel && !/^9\d{8}$/.test(cleanContactoTel)) {
        throw new HttpsError('invalid-argument', 'El teléfono del contacto de emergencia no es válido.');
    }
    validarNuevaClaveVecino(claveTemporal);
    if (pinNormal === pinCoaccion) {
        throw new HttpsError('invalid-argument', 'El PIN de coacción debe ser distinto al PIN normal.');
    }

    const vecinoRef = db.collection('usuarios').doc(cleanDni);
    if ((await vecinoRef.get()).exists) {
        throw new HttpsError('already-exists', 'Ya existe un vecino registrado con ese DNI.');
    }

    const authEmail = `vecino.${cleanDni}@c3-chaclacayo.local`;
    let createdUid = null;
    try {
        const userRecord = await admin.auth().createUser({
            email: authEmail,
            password: claveTemporal,
            displayName: cleanNombre,
            disabled: false
        });
        createdUid = userRecord.uid;
        await admin.auth().setCustomUserClaims(userRecord.uid, { role: 'VECINO' });

        await vecinoRef.set({
            uid: userRecord.uid,
            nombre: cleanNombre,
            dni: cleanDni,
            telefono: cleanPhone,
            direccion: cleanDireccion,
            correo: cleanCorreo,
            fechaNacimiento: cleanFechaNac,
            contactoEmergenciaNombre: cleanContactoNombre,
            contactoEmergenciaTelefono: cleanContactoTel,
            pinNormal: hashPin(pinNormal, cleanDni),
            pinCoaccion: hashPin(pinCoaccion, cleanDni),
            deviceId: '',
            tokenFCM: '',
            creadoEnMs: Date.now(),
            creadoPor: request.auth.uid,
            activo: true,
            debeCambiarClave: true,
            requiereProvisionAcceso: false,
            versionEsquema: 2
        });

        await registrarAuditoria('VECINO_CREADO', request.auth.uid, null, `DNI: ${cleanDni}`);
        return { success: true, uid: userRecord.uid };
    } catch (error) {
        if (createdUid) await vecinoRef.delete().catch(() => null);
        if (createdUid) await admin.auth().deleteUser(createdUid).catch(() => null);
        if (error.code === 'auth/email-already-exists') {
            throw new HttpsError('already-exists', 'Ya existe una cuenta para este vecino.');
        }
        console.error('Error creando vecino:', error);
        throw new HttpsError('internal', error.message);
    }
});

exports.provisionarAccesoVecino = onCall({ enforceAppCheck: ENFORCE_WEB_APP_CHECK }, async (request) => {
    await exigirAdministradorActivo(request, 'Solo C3-DIOS puede provisionar accesos.');

    const dni = String(request.data?.dni || '').trim();
    const claveTemporal = String(request.data?.claveTemporal || '');
    if (!/^\d{8}$/.test(dni) || claveTemporal.length < 8) {
        throw new HttpsError('invalid-argument', 'DNI o clave temporal no válidos.');
    }

    const vecinoRef = db.collection('usuarios').doc(dni);
    const vecinoSnap = await vecinoRef.get();
    if (!vecinoSnap.exists) {
        throw new HttpsError('not-found', 'El vecino no existe.');
    }

    const authEmail = `vecino.${dni}@c3-chaclacayo.local`;
    let userRecord;
    try {
        userRecord = await admin.auth().getUserByEmail(authEmail);
        userRecord = await admin.auth().updateUser(userRecord.uid, {
            password: claveTemporal,
            disabled: false,
            displayName: vecinoSnap.data().nombre || dni
        });
    } catch (error) {
        if (error.code !== 'auth/user-not-found') throw error;
        userRecord = await admin.auth().createUser({
            email: authEmail,
            password: claveTemporal,
            disabled: false,
            displayName: vecinoSnap.data().nombre || dni
        });
    }

    await admin.auth().setCustomUserClaims(userRecord.uid, { role: 'VECINO' });
    await vecinoRef.update({
        uid: userRecord.uid,
        activo: true,
        deviceId: '',
        debeCambiarClave: true,
        requiereProvisionAcceso: false,
        versionEsquema: 2,
        accesoProvisionadoEnMs: Date.now(),
        accesoProvisionadoPor: request.auth.uid
    });
    await registrarAuditoria('ACCESO_VECINO_PROVISIONADO', request.auth.uid, null, `DNI: ${dni}`);
    return { success: true, uid: userRecord.uid };
});

exports.editarVecino = onCall({ enforceAppCheck: ENFORCE_WEB_APP_CHECK }, async (request) => {
    await exigirAdministradorActivo(request, 'Solo C3-DIOS puede editar vecinos.');

    const dni = String(request.data?.dni || '').trim();
    const nombre = String(request.data?.nombre || '').trim().slice(0, 120);
    const telefono = String(request.data?.telefono || '').trim();
    const direccion = String(request.data?.direccion || '').trim().slice(0, 250);
    const correo = String(request.data?.correo || '').trim().slice(0, 160);
    const fechaNacimiento = String(request.data?.fechaNacimiento || '').trim().slice(0, 10);
    const contactoEmergenciaNombre = String(request.data?.contactoEmergenciaNombre || '').trim().slice(0, 120);
    const contactoEmergenciaTelefono = String(request.data?.contactoEmergenciaTelefono || '').trim();

    if (!/^\d{8}$/.test(dni) || !nombre || !/^9\d{8}$/.test(telefono) || !direccion) {
        throw new HttpsError('invalid-argument', 'DNI, nombre, teléfono o dirección no válidos.');
    }
    if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
        throw new HttpsError('invalid-argument', 'El correo electrónico no es válido.');
    }
    if (contactoEmergenciaTelefono && !/^9\d{8}$/.test(contactoEmergenciaTelefono)) {
        throw new HttpsError('invalid-argument', 'El teléfono del contacto de emergencia no es válido.');
    }

    const vecinoRef = db.collection('usuarios').doc(dni);
    const vecinoSnap = await vecinoRef.get();
    if (!vecinoSnap.exists) throw new HttpsError('not-found', 'El vecino no existe.');

    await vecinoRef.update({
        nombre,
        telefono,
        direccion,
        correo,
        fechaNacimiento,
        contactoEmergenciaNombre,
        contactoEmergenciaTelefono,
        actualizadoEnMs: Date.now(),
        actualizadoPor: request.auth.uid
    });
    if (vecinoSnap.data().uid) {
        await admin.auth().updateUser(vecinoSnap.data().uid, { displayName: nombre }).catch(() => null);
    }
    await registrarAuditoria('VECINO_EDITADO', request.auth.uid, null, `DNI: ${dni}`);
    return { success: true };
});

exports.desactivarVecino = onCall({ enforceAppCheck: ENFORCE_WEB_APP_CHECK }, async (request) => {
    await exigirAdministradorActivo(request, 'Solo C3-DIOS puede desactivar vecinos.');

    const dni = String(request.data?.dni || '').trim();
    const motivo = String(request.data?.motivo || '').trim().slice(0, 500);
    if (!/^\d{8}$/.test(dni) || motivo.length < 5) {
        throw new HttpsError('invalid-argument', 'Se requiere un DNI válido y un motivo de al menos 5 caracteres.');
    }

    const estadosActivos = ['PENDIENTE', 'PENDIENTE_SIN_UNIDAD', 'COACCION', 'DESPACHADA', 'EN_SITIO', 'ESCALADA'];
    const vecinoRef = db.collection('usuarios').doc(dni);
    const [vecinoSnap, emergenciasActivasSnap] = await Promise.all([
        vecinoRef.get(),
        db.collection('emergencias')
            .where('vecinoDni', '==', dni)
            .where('estado', 'in', estadosActivos)
            .limit(1)
            .get()
    ]);
    if (!vecinoSnap.exists) throw new HttpsError('not-found', 'El vecino no existe.');

    if (!emergenciasActivasSnap.empty) {
        throw new HttpsError('failed-precondition', 'El vecino tiene una emergencia activa. Debe cerrarse antes de desactivar su cuenta.');
    }

    const uid = vecinoSnap.data().uid;
    if (uid) {
        await admin.auth().updateUser(uid, { disabled: true });
        await admin.auth().revokeRefreshTokens(uid);
    }
    await vecinoRef.update({
        activo: false,
        deviceId: '',
        tokenFCM: '',
        desactivadoEnMs: Date.now(),
        desactivadoPor: request.auth.uid,
        motivoDesactivacion: motivo
    });
    await registrarAuditoria('VECINO_DESACTIVADO', request.auth.uid, null, `DNI: ${dni} | Motivo: ${motivo}`);
    return { success: true };
});

exports.resetearDispositivoVecino = onCall({ enforceAppCheck: ENFORCE_WEB_APP_CHECK }, async (request) => {
    await exigirAdministradorActivo(request, 'Solo el ADMIN activo puede resetear dispositivos de vecinos.');

    const dni = String(request.data?.dni || request.data?.vecinoDni || '').trim();
    if (!/^\d{8}$/.test(dni)) {
        throw new HttpsError('invalid-argument', 'Se requiere un DNI válido de 8 dígitos.');
    }

    try {
        const vecinoRef = db.collection('usuarios').doc(dni);
        const vecinoDoc = await vecinoRef.get();

        if (!vecinoDoc.exists) {
            throw new HttpsError('not-found', `No se encontró vecino con DNI: ${dni}`);
        }

        await vecinoRef.update({
            deviceId: '',
            dispositivoReseteadoEnMs: Date.now(),
            dispositivoReseteadoPor: request.auth.uid
        });
        if (vecinoDoc.data().uid) {
            await admin.auth().revokeRefreshTokens(vecinoDoc.data().uid);
        }

        await registrarAuditoria('DISPOSITIVO_RESETEADO', request.auth.uid, null,
            `DNI vecino: ${dni}`);

        return { success: true };
    } catch (error) {
        if (error instanceof HttpsError) throw error;
        console.error('Error reseteando dispositivo:', error);
        throw new HttpsError('internal', error.message);
    }
});

exports.vincularDispositivoVecino = onCall({ enforceAppCheck: true }, async (request) => {
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Debe iniciar sesión como vecino.');
    }

    const deviceId = String(request.data?.deviceId || '').trim().toLowerCase();
    if (clasificarVinculoDispositivo('', deviceId) === 'INVALIDO') {
        throw new HttpsError('invalid-argument', 'El identificador del dispositivo no es válido.');
    }

    const vecinoQuery = await db.collection('usuarios')
        .where('uid', '==', request.auth.uid)
        .limit(1)
        .get();
    if (vecinoQuery.empty) {
        throw new HttpsError('permission-denied', 'La sesión no pertenece a un vecino registrado.');
    }

    const vecinoRef = vecinoQuery.docs[0].ref;
    let nuevoVinculo = false;
    await db.runTransaction(async (transaction) => {
        const vecinoSnap = await transaction.get(vecinoRef);
        if (!vecinoSnap.exists || vecinoSnap.data().activo === false) {
            throw new HttpsError('permission-denied', 'La cuenta vecinal no está activa.');
        }

        const estadoVinculo = clasificarVinculoDispositivo(vecinoSnap.data().deviceId, deviceId);
        if (estadoVinculo === 'CONFLICTO') {
            throw new HttpsError('failed-precondition',
                'Esta cuenta ya está vinculada a otro dispositivo. Contacte a la central.');
        }
        if (estadoVinculo === 'NUEVO') {
            transaction.update(vecinoRef, {
                deviceId,
                dispositivoVinculadoEnMs: Date.now(),
                dispositivoVinculadoPor: request.auth.uid
            });
            nuevoVinculo = true;
        }
    });

    if (nuevoVinculo) {
        await registrarAuditoria('DISPOSITIVO_VECINO_VINCULADO', request.auth.uid, null,
            `DNI: ${vecinoRef.id}`);
    }
    return { success: true, nuevoVinculo };
});

exports.crearEmergenciaVecino = onCall({ enforceAppCheck: true }, async (request) => {
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Debe iniciar sesión como vecino.');
    }

    const emergenciaId = String(request.data?.id || '').trim().toLowerCase();
    const deviceId = String(request.data?.deviceId || '').trim().toLowerCase();
    const tipo = String(request.data?.tipo || '').trim().toUpperCase();
    const estado = String(request.data?.estado || '').trim().toUpperCase();
    const ubicacion = normalizarUbicacionEmergencia(request.data);
    const timestampClienteMs = Number(request.data?.timestampMs);
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

    if (!uuidPattern.test(emergenciaId)) {
        throw new HttpsError('invalid-argument', 'El identificador de emergencia no es válido.');
    }
    if (clasificarVinculoDispositivo('', deviceId) === 'INVALIDO') {
        throw new HttpsError('invalid-argument', 'El identificador del dispositivo no es válido.');
    }
    if (!TIPOS_SERVICIO_VALIDOS.includes(tipo)
        || !['PENDIENTE', 'COACCION'].includes(estado)
        || (estado === 'COACCION' && tipo !== 'POLICIA')) {
        throw new HttpsError('invalid-argument', 'El tipo o estado inicial no es válido.');
    }
    if (!ubicacion.valida) {
        throw new HttpsError('invalid-argument', 'La ubicación de la emergencia no es válida.');
    }

    const vecinoQuery = await db.collection('usuarios')
        .where('uid', '==', request.auth.uid)
        .limit(1)
        .get();
    if (vecinoQuery.empty) {
        throw new HttpsError('permission-denied', 'La sesión no pertenece a un vecino registrado.');
    }

    const vecinoRef = vecinoQuery.docs[0].ref;
    const emergenciaRef = db.collection('emergencias').doc(emergenciaId);
    let idempotente = false;
    await db.runTransaction(async (transaction) => {
        const [vecinoSnap, emergenciaSnap] = await Promise.all([
            transaction.get(vecinoRef),
            transaction.get(emergenciaRef)
        ]);
        if (!vecinoSnap.exists || vecinoSnap.data().activo === false) {
            throw new HttpsError('permission-denied', 'La cuenta vecinal no está activa.');
        }

        const estadoVinculo = clasificarVinculoDispositivo(vecinoSnap.data().deviceId, deviceId);
        if (estadoVinculo !== 'EXISTENTE') {
            throw new HttpsError('failed-precondition',
                'El dispositivo no está vinculado a esta cuenta. Contacte a la central.');
        }

        if (emergenciaSnap.exists) {
            if (emergenciaSnap.data().vecinoId !== request.auth.uid) {
                throw new HttpsError('already-exists', 'El identificador de emergencia ya está en uso.');
            }
            idempotente = true;
            return;
        }

        const esCoaccionInicial = estado === 'COACCION';
        const datosEmergencia = {
            id: emergenciaId,
            vecinoId: request.auth.uid,
            vecinoDni: vecinoRef.id,
            ubicacionDisponible: ubicacion.ubicacionDisponible,
            estado,
            tipo,
            esCoaccion: esCoaccionInicial,
            prioridad: esCoaccionInicial ? 'P1' : 'P2',
            timestampMs: Date.now(),
            timestampClienteMs: Number.isFinite(timestampClienteMs) ? timestampClienteMs : null,
            creadoDesdeDispositivoVinculado: true
        };
        if (ubicacion.ubicacionDisponible) {
            datosEmergencia.latitud = ubicacion.latitud;
            datosEmergencia.longitud = ubicacion.longitud;
        }
        transaction.set(emergenciaRef, datosEmergencia);
    });

    await prepararSeguimiento(emergenciaId);
    return { success: true, id: emergenciaId, idempotente };
});

exports.cambiarClaveInicialVecino = onCall({ enforceAppCheck: true }, async (request) => {
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Debe iniciar sesión como vecino.');
    }

    const nuevaClave = request.data?.nuevaClave;
    validarNuevaClaveVecino(nuevaClave);

    const uid = request.auth.uid;
    const vecinoQuery = await db.collection('usuarios')
        .where('uid', '==', uid)
        .limit(1)
        .get();
    if (vecinoQuery.empty) {
        throw new HttpsError('permission-denied', 'La sesión no pertenece a un vecino registrado.');
    }

    const vecinoDoc = vecinoQuery.docs[0];
    const vecino = vecinoDoc.data();
    if (vecino.activo === false) {
        throw new HttpsError('permission-denied', 'La cuenta del vecino está inactiva.');
    }
    if (vecino.debeCambiarClave !== true) {
        throw new HttpsError('failed-precondition', 'La clave temporal ya fue reemplazada.');
    }

    await admin.auth().updateUser(uid, { password: nuevaClave });
    await vecinoDoc.ref.update({
        debeCambiarClave: false,
        claveCambiadaEnMs: Date.now(),
        claveCambiadaPor: uid
    });
    await registrarAuditoria('CLAVE_INICIAL_VECINO_CAMBIADA', uid, null,
        `DNI: ${vecinoDoc.id}`);

    return { success: true };
});

exports.cambiarPinVecino = onCall({ enforceAppCheck: true }, async (request) => {
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Debe iniciar sesión como vecino.');
    }
    const pinActual = String(request.data?.pinActual || '').trim();
    const pinNuevo = String(request.data?.pinNuevo || '').trim();
    if (!/^\d{4}$/.test(pinActual) || !/^\d{4}$/.test(pinNuevo)) {
        throw new HttpsError('invalid-argument', 'Los PIN deben contener exactamente cuatro dígitos.');
    }
    if (pinActual === pinNuevo) {
        throw new HttpsError('invalid-argument', 'El nuevo PIN debe ser diferente del actual.');
    }

    const vecinoQuery = await db.collection('usuarios')
        .where('uid', '==', request.auth.uid)
        .limit(1)
        .get();
    if (vecinoQuery.empty || vecinoQuery.docs[0].data().activo === false) {
        throw new HttpsError('permission-denied', 'La sesión no pertenece a un vecino activo.');
    }
    const vecinoDoc = vecinoQuery.docs[0];
    const vecino = vecinoDoc.data();
    if (!verificarPinHash(vecino.pinNormal, pinActual, vecinoDoc.id)) {
        throw new HttpsError('permission-denied', 'El PIN actual es incorrecto.');
    }
    if (verificarPinHash(vecino.pinCoaccion, pinNuevo, vecinoDoc.id)) {
        throw new HttpsError('invalid-argument', 'El PIN normal no puede coincidir con el PIN de coacción.');
    }

    await vecinoDoc.ref.update({
        pinNormal: hashPin(pinNuevo, vecinoDoc.id),
        pinCambiadoEnMs: Date.now(),
        pinCambiadoPor: request.auth.uid
    });
    await registrarAuditoria('PIN_VECINO_CAMBIADO', request.auth.uid, null, `DNI: ${vecinoDoc.id}`);
    return { success: true };
});
