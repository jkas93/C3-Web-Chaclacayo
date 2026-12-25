const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { admin, db } = require('../config/firebase');
const { ENFORCE_WEB_APP_CHECK, ENFORCE_VECINO_APP_CHECK, TIPOS_SERVICIO_VALIDOS } = require('../config/constants');
const { logger, withRequestId } = require('../config/logger');
const { clasificarVinculoDispositivo } = require('../domain/deviceBinding');
const { normalizarUbicacionEmergencia } = require('../domain/geo');
const { hashPin, validarNuevaClaveVecino, verificarPinHash } = require('../domain/pin');
const { registrarAuditoria } = require('../services/audit');
const { exigirAdministradorActivo } = require('../services/authGuards');
const { prepararSeguimiento } = require('../services/dispatchTracking');
const {
    validateInput,
    crearVecinoSchema,
    provisionarAccesoVecinoSchema,
    editarVecinoSchema,
    desactivarVecinoSchema,
    resetearDispositivoVecinoSchema,
    vincularDispositivoVecinoSchema,
    cambiarClaveInicialVecinoSchema,
    cambiarPinVecinoSchema,
    crearEmergenciaVecinoSchema,
} = require('../services/validation');

exports.crearVecino = onCall({ enforceAppCheck: ENFORCE_WEB_APP_CHECK }, async (request) => {
    await exigirAdministradorActivo(request, 'Solo C3-DIOS puede registrar vecinos.');
    const meta = withRequestId({ callable: 'crearVecino', uid: request.auth.uid });
    const data = validateInput(crearVecinoSchema, request.data);

    const cleanNombre = data.nombre;
    const cleanDni = data.dni;
    const cleanPhone = data.telefono;
    const cleanDireccion = data.direccion;
    const cleanCorreo = data.correo || '';
    const cleanFechaNac = data.fechaNacimiento || '';
    const cleanContactoNombre = data.contactoEmergenciaNombre || '';
    const cleanContactoTel = data.contactoEmergenciaTelefono || '';
    const claveTemporal = data.claveTemporal;
    const pinNormal = data.pinNormal;
    const pinCoaccion = data.pinCoaccion;

    validarNuevaClaveVecino(claveTemporal);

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
        if (createdUid) {
            await vecinoRef.delete().catch((err) => logger.warn('Error revirtiendo doc vecino', { ...meta, error: err?.message }));
            await admin.auth().deleteUser(createdUid).catch((err) => logger.warn('Error revirtiendo Auth vecino', { ...meta, error: err?.message }));
        }
        if (error.code === 'auth/email-already-exists') {
            throw new HttpsError('already-exists', 'Ya existe una cuenta para este vecino.');
        }
        logger.error('Error creando vecino', { ...meta, error: error?.message || String(error) });
        throw new HttpsError('internal', error.message);
    }
});

exports.provisionarAccesoVecino = onCall({ enforceAppCheck: ENFORCE_WEB_APP_CHECK }, async (request) => {
    await exigirAdministradorActivo(request, 'Solo C3-DIOS puede provisionar accesos.');

    const { dni, claveTemporal } = validateInput(provisionarAccesoVecinoSchema, request.data);
    validarNuevaClaveVecino(claveTemporal);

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
    const meta = withRequestId({ callable: 'editarVecino', uid: request.auth.uid });
    const data = validateInput(editarVecinoSchema, request.data);

    const dni = data.dni;
    const nombre = data.nombre;
    const telefono = data.telefono;
    const direccion = data.direccion;
    const correo = data.correo || '';
    const fechaNacimiento = data.fechaNacimiento || '';
    const contactoEmergenciaNombre = data.contactoEmergenciaNombre || '';
    const contactoEmergenciaTelefono = data.contactoEmergenciaTelefono || '';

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
        await admin.auth().updateUser(vecinoSnap.data().uid, { displayName: nombre })
            .catch((err) => logger.warn('No se pudo actualizar displayName del vecino', { ...meta, error: err?.message }));
    }
    await registrarAuditoria('VECINO_EDITADO', request.auth.uid, null, `DNI: ${dni}`);
    return { success: true };
});

exports.desactivarVecino = onCall({ enforceAppCheck: ENFORCE_WEB_APP_CHECK }, async (request) => {
    await exigirAdministradorActivo(request, 'Solo C3-DIOS puede desactivar vecinos.');

    const data = validateInput(desactivarVecinoSchema, request.data);

    const dni = data.dni;
    const motivo = data.motivo;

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
    const meta = withRequestId({ callable: 'resetearDispositivoVecino', uid: request.auth.uid });
    const validated = validateInput(resetearDispositivoVecinoSchema, request.data);
    const dni = validated.dni || validated.vecinoDni;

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
        logger.error('Error reseteando dispositivo', { ...meta, error: error?.message || String(error) });
        throw new HttpsError('internal', error.message);
    }
});

exports.vincularDispositivoVecino = onCall({ enforceAppCheck: ENFORCE_VECINO_APP_CHECK }, async (request) => {
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Debe iniciar sesión como vecino.');
    }

    const { deviceId } = validateInput(vincularDispositivoVecinoSchema, request.data);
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

exports.crearEmergenciaVecino = onCall({ enforceAppCheck: ENFORCE_VECINO_APP_CHECK }, async (request) => {
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Debe iniciar sesión como vecino.');
    }

    // El servidor genera el identificador y forza el estado inicial.
    // El cliente no debe enviar id ni estado.
    if (request.data?.id !== undefined) {
        throw new HttpsError('invalid-argument', 'El identificador de emergencia es generado por el servidor.');
    }
    if (request.data?.estado !== undefined) {
        throw new HttpsError('invalid-argument', 'El estado inicial es asignado por el servidor.');
    }

    const validated = validateInput(crearEmergenciaVecinoSchema, request.data);
    const deviceId = validated.deviceId;
    const tipo = validated.tipo;
    const ubicacion = normalizarUbicacionEmergencia(validated);
    const timestampClienteMs = Number(validated.timestampMs);

    if (clasificarVinculoDispositivo('', deviceId) === 'INVALIDO') {
        throw new HttpsError('invalid-argument', 'El identificador del dispositivo no es válido.');
    }
    if (!TIPOS_SERVICIO_VALIDOS.includes(tipo)) {
        throw new HttpsError('invalid-argument', 'El tipo de servicio no es válido.');
    }
    if (!ubicacion.valida) {
        throw new HttpsError('invalid-argument', 'La ubicación de la emergencia no es válida.');
    }

    const esCoaccionInicial = tipo === 'POLICIA' && Boolean(validated.coaccion === true);
    const estadoInicial = esCoaccionInicial ? 'COACCION' : 'PENDIENTE';
    const emergenciaId = crypto.randomUUID();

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

        const datosEmergencia = {
            id: emergenciaId,
            vecinoId: request.auth.uid,
            vecinoDni: vecinoRef.id,
            ubicacionDisponible: ubicacion.ubicacionDisponible,
            estado: estadoInicial,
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
    return { success: true, id: emergenciaId, idempotente, estado: estadoInicial };
});

exports.cambiarClaveInicialVecino = onCall({ enforceAppCheck: ENFORCE_VECINO_APP_CHECK }, async (request) => {
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Debe iniciar sesión como vecino.');
    }

    const { nuevaClave } = validateInput(cambiarClaveInicialVecinoSchema, request.data);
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

exports.cambiarPinVecino = onCall({ enforceAppCheck: ENFORCE_VECINO_APP_CHECK }, async (request) => {
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Debe iniciar sesión como vecino.');
    }
    const data = validateInput(cambiarPinVecinoSchema, request.data);
    const pinActual = data.pinActual;
    const pinNuevo = data.pinNuevo;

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
