const TRANSICIONES_OPERADOR = {
    MARCAR_EN_SITIO: { desde: ['DESPACHADA'], hacia: 'EN_SITIO' },
    RESOLVER: { desde: ['EN_SITIO', 'ESCALADA'], hacia: 'RESUELTA', requiereMotivo: true },
    CANCELAR: {
        desde: ['PENDIENTE', 'PENDIENTE_SIN_UNIDAD', 'COACCION', 'DESPACHADA', 'EN_SITIO', 'ESCALADA'],
        hacia: 'CANCELADA',
        requiereMotivo: true
    },
    FALSA_ALARMA: {
        desde: ['PENDIENTE', 'PENDIENTE_SIN_UNIDAD', 'COACCION', 'DESPACHADA', 'EN_SITIO'],
        hacia: 'CANCELADA',
        requiereMotivo: true
    },
    ESCALAR: {
        desde: ['PENDIENTE', 'PENDIENTE_SIN_UNIDAD', 'COACCION'],
        hacia: 'ESCALADA',
        requiereMotivo: true
    }
};

function getLabelServicio(tipo) {
    switch (tipo) {
        case 'POLICIA': return { emoji: '🚔', nombre: 'Patrullero' };
        case 'SALUD': return { emoji: '🚑', nombre: 'Ambulancia' };
        case 'BOMBEROS': return { emoji: '🚒', nombre: 'Bomberos' };
        default: return { emoji: '🚨', nombre: 'Unidad' };
    }
}

function getPrioridadEmergencia(emergencia, esCoaccion = false) {
    if (emergencia?.prioridad === 'P1' || emergencia?.esCoaccion === true || esCoaccion) return 'P1';
    if (emergencia?.prioridad === 'P3') return 'P3';
    return 'P2';
}

function getMotivoPendienteTrasCarrera(asignada) {
    return asignada ? null : 'UNIDAD_YA_NO_DISPONIBLE';
}

function clasificarConfirmacionLlegada(emergencia, unidadUid, unidad) {
    if (!emergencia) return 'EMERGENCIA_INEXISTENTE';
    if (!unidad) return 'UNIDAD_INEXISTENTE';
    if (emergencia.patrullaAsignadaId !== unidadUid) return 'UNIDAD_NO_ASIGNADA';
    if (unidad.tipoServicio !== emergencia.tipo) return 'SERVICIO_INCOMPATIBLE';
    if (emergencia.estado === 'EN_SITIO') return 'YA_CONFIRMADA';
    if (emergencia.estado !== 'DESPACHADA') return 'ESTADO_INVALIDO';
    if (unidad.estado !== 'EN_SERVICIO') return 'UNIDAD_NO_EN_SERVICIO';
    return 'CONFIRMAR';
}

module.exports = {
    TRANSICIONES_OPERADOR,
    getLabelServicio,
    getPrioridadEmergencia,
    getMotivoPendienteTrasCarrera,
    clasificarConfirmacionLlegada
};
