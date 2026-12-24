function clasificarVinculoDispositivo(storedDeviceId, requestedDeviceId) {
    const requested = String(requestedDeviceId || '').trim().toLowerCase();
    const stored = String(storedDeviceId || '').trim().toLowerCase();
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    if (!uuidPattern.test(requested)) return 'INVALIDO';
    if (!stored) return 'NUEVO';
    if (stored === requested) return 'EXISTENTE';
    return 'CONFLICTO';
}

module.exports = {
    clasificarVinculoDispositivo
};
