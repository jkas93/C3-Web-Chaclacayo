const { z } = require('zod');
const { HttpsError } = require('firebase-functions/v2/https');

// Esquemas de validación de entrada para callables C3.
// Todos usan .strict() para rechazar campos inesperados.

const dniSchema = z.string().trim().regex(/^\d{8}$/, 'DNI debe tener 8 dígitos');
const telefonoSchema = z.string().trim().regex(/^9\d{8}$/, 'Teléfono debe empezar con 9 y tener 9 dígitos');
const pinSchema = z.string().regex(/^\d{4}$/, 'PIN debe tener exactamente 4 dígitos');
const claveTemporalSchema = z.string().min(8, 'Clave temporal mínima 8 caracteres').max(128);
const tipoServicioSchema = z.enum(['POLICIA', 'SALUD', 'BOMBEROS']);
const rolOperadorSchema = z.enum(['ADMIN', 'POLICIA', 'SALUD', 'BOMBEROS']);
const turnoSchema = z.enum(['DIA', 'NOCHE']);

const optionalTrimmed = (max) => z.string().trim().max(max).optional().or(z.literal(''));
const optionalNumber = z.preprocess(
    (value) => (value === undefined || value === null || value === '' ? undefined : Number(value)),
    z.number().optional()
);

/**
 * Valida el payload contra un esquema Zod y convierte errores de validación
 * en `HttpsError('invalid-argument', ...)` para el cliente.
 */
function validateInput(schema, payload) {
    const result = schema.safeParse(payload ?? {});
    if (!result.success) {
        const firstIssue = result.error.issues[0];
        throw new HttpsError('invalid-argument', firstIssue?.message || 'Datos de entrada inválidos.');
    }
    return result.data;
}

const crearVecinoSchema = z.object({
    nombre: z.string().trim().min(1, 'El nombre es obligatorio.').max(120),
    dni: dniSchema,
    telefono: telefonoSchema,
    direccion: z.string().trim().min(1, 'La dirección es obligatoria.').max(250),
    correo: z.string().trim().email('Correo inválido.').optional().or(z.literal('')),
    fechaNacimiento: z.string().trim().max(32).optional().or(z.literal('')),
    contactoEmergenciaNombre: optionalTrimmed(120),
    contactoEmergenciaTelefono: telefonoSchema.optional().or(z.literal('')),
    claveTemporal: claveTemporalSchema,
    pinNormal: pinSchema,
    pinCoaccion: pinSchema,
}).strict().refine((data) => data.pinNormal !== data.pinCoaccion, {
    message: 'El PIN de coacción debe ser distinto al PIN normal.',
    path: ['pinCoaccion'],
});

const provisionarAccesoVecinoSchema = z.object({
    dni: dniSchema,
    claveTemporal: claveTemporalSchema,
}).strict();

const editarVecinoSchema = z.object({
    dni: dniSchema,
    nombre: z.string().trim().min(1, 'El nombre es obligatorio.').max(120),
    telefono: telefonoSchema,
    direccion: z.string().trim().min(1, 'La dirección es obligatoria.').max(250),
    correo: z.string().trim().email('Correo inválido.').optional().or(z.literal('')),
    fechaNacimiento: z.string().trim().max(32).optional().or(z.literal('')),
    contactoEmergenciaNombre: optionalTrimmed(120),
    contactoEmergenciaTelefono: telefonoSchema.optional().or(z.literal('')),
}).strict();

const desactivarVecinoSchema = z.object({
    dni: dniSchema,
    motivo: z.string().trim().min(5, 'Motivo mínimo 5 caracteres').max(500),
}).strict();

const resetearDispositivoVecinoSchema = z.object({
    dni: dniSchema.optional(),
    vecinoDni: dniSchema.optional(),
}).strict().refine((data) => Boolean(data.dni || data.vecinoDni), {
    message: 'Se requiere un DNI válido de 8 dígitos.',
});

const vincularDispositivoVecinoSchema = z.object({
    deviceId: z.string().trim().min(1, 'El identificador del dispositivo no es válido.').toLowerCase(),
}).strict();

const cambiarClaveInicialVecinoSchema = z.object({
    nuevaClave: z.string().min(8, 'La clave debe tener al menos 8 caracteres.').max(128),
}).strict();

const cambiarPinVecinoSchema = z.object({
    pinActual: pinSchema,
    pinNuevo: pinSchema,
}).strict().refine((data) => data.pinActual !== data.pinNuevo, {
    message: 'El nuevo PIN debe ser diferente del actual.',
    path: ['pinNuevo'],
});

const crearEmergenciaVecinoSchema = z.object({
    deviceId: z.string().trim().min(1, 'El identificador del dispositivo no es válido.').toLowerCase(),
    tipo: z.preprocess(
        (value) => (typeof value === 'string' ? value.trim().toUpperCase() : value),
        tipoServicioSchema
    ),
    coaccion: z.boolean().optional().default(false),
    ubicacionDisponible: z.boolean().optional(),
    latitud: optionalNumber,
    longitud: optionalNumber,
    timestampMs: z.preprocess(
        (value) => (value === undefined || value === null ? undefined : Number(value)),
        z.number().optional()
    ),
}).strict();

const gestionarEmergenciaSchema = z.object({
    emergenciaId: z.string().trim().min(1, 'Se requiere el ID de emergencia.').max(160),
    accion: z.enum([
        'ASIGNAR', 'ACTUALIZAR_ETA', 'MARCAR_EN_SITIO',
        'RESOLVER', 'CANCELAR', 'FALSA_ALARMA', 'ESCALAR',
    ]),
    unidadId: z.string().trim().max(160).optional().default(''),
    motivo: z.string().trim().max(500).optional().default(''),
    etaMinutos: z.number().int().min(1).max(240).optional(),
}).strict();

const crearOperadorC3Schema = z.object({
    email: z.string().trim().max(160).email('El correo electrónico del operador no es válido.'),
    password: z.string().min(8, 'La contraseña del operador debe tener entre 8 y 128 caracteres.').max(128),
    nombre: z.string().trim().min(1, 'El nombre del operador es obligatorio.').max(120),
    rol: z.preprocess(
        (value) => (typeof value === 'string' ? value.trim().toUpperCase() : value),
        rolOperadorSchema
    ),
}).strict();

const editarOperadorC3Schema = z.object({
    uid: z.string().trim().min(1, 'Se requiere el UID del operador.').max(160),
    nombre: z.string().trim().min(1, 'El nombre del operador es obligatorio.').max(120),
    rol: z.preprocess(
        (value) => (typeof value === 'string' ? value.trim().toUpperCase() : value),
        tipoServicioSchema
    ),
}).strict();

const cambiarEstadoOperadorC3Schema = z.object({
    uid: z.string().trim().min(1, 'Se requiere el UID del operador.').max(160),
    activo: z.boolean(),
    motivo: z.string().trim().max(500).optional().default(''),
}).strict().refine(
    (data) => data.activo || data.motivo.length >= 5,
    {
        message: 'Debe registrar un motivo de al menos 5 caracteres al desactivar un operador.',
        path: ['motivo'],
    }
);

const crearCuadranteSchema = z.object({
    nombre: z.string().trim().min(1, 'El nombre del cuadrante es obligatorio.').max(80),
    path: z.array(z.object({
        lat: z.number().finite().min(-90).max(90),
        lng: z.number().finite().min(-180).max(180),
    }).strict()).min(3, 'El cuadrante requiere al menos 3 puntos.').max(100),
}).strict();

const crearPatrulleroSchema = z.object({
    email: z.string().trim().max(160).email('El correo electrónico de la unidad no es válido.'),
    password: z.string().min(8, 'La contraseña debe tener entre 8 y 128 caracteres.').max(128),
    nombre: z.string().trim().min(1, 'El nombre es obligatorio.').max(120),
    turno: z.preprocess(
        (value) => (typeof value === 'string' ? value.trim().toUpperCase() : (value ?? 'DIA')),
        turnoSchema
    ).default('DIA'),
    tipoServicio: z.preprocess(
        (value) => (typeof value === 'string' ? value.trim().toUpperCase() : value),
        tipoServicioSchema
    ),
    unidad: z.string().trim().min(1, 'La unidad es obligatoria.').max(60),
    placa: z.string().trim().max(20).optional().default('-'),
    cip: z.string().trim().max(30).optional().default('-'),
}).strict();

const editarPatrulleroSchema = z.object({
    uid: z.string().trim().min(1, 'Se requiere el UID de la unidad.').max(160),
    nombre: z.string().trim().min(1, 'El nombre es obligatorio.').max(120),
    tipoServicio: z.preprocess(
        (value) => (typeof value === 'string' ? value.trim().toUpperCase() : value),
        tipoServicioSchema
    ),
    unidad: z.string().trim().min(1, 'La unidad es obligatoria.').max(60),
    placa: z.string().trim().max(20).optional().default('-'),
    cip: z.string().trim().max(30).optional().default('-'),
    turno: z.preprocess(
        (value) => (typeof value === 'string' ? value.trim().toUpperCase() : value),
        turnoSchema
    ).optional(),
}).strict();

const confirmarLlegadaUnidadSchema = z.object({
    emergenciaId: z.string().trim().min(1, 'Se requiere un identificador de emergencia válido.').max(160),
}).strict();

const actualizarDisponibilidadUnidadSchema = z.object({
    estado: z.preprocess(
        (value) => (typeof value === 'string' ? value.trim().toUpperCase() : value),
        z.enum(['DISPONIBLE', 'FUERA_DE_SERVICIO'])
    ),
    motivo: z.string().trim().max(250).optional().default(''),
}).strict();

const obtenerUnidadesPublicasSchema = z.object({
    token: z.string().trim().min(10, 'El enlace público no es válido.').max(128),
}).strict();

const gestionarEnlacePublicoSchema = z.object({
    accion: z.preprocess(
        (value) => (typeof value === 'string' ? value.trim().toUpperCase() : value),
        z.enum(['CREAR', 'REVOCAR'])
    ),
    token: z.string().trim().optional(),
}).strict();

module.exports = {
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
    gestionarEmergenciaSchema,
    crearOperadorC3Schema,
    editarOperadorC3Schema,
    cambiarEstadoOperadorC3Schema,
    crearCuadranteSchema,
    crearPatrulleroSchema,
    editarPatrulleroSchema,
    confirmarLlegadaUnidadSchema,
    actualizarDisponibilidadUnidadSchema,
    obtenerUnidadesPublicasSchema,
    gestionarEnlacePublicoSchema,
};
