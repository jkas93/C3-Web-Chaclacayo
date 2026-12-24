const crypto = require('crypto');
const { HttpsError } = require('firebase-functions/v2/https');
const { PIN_HASH_ITERATIONS } = require('../config/constants');

function hashPinLegacy(pin, dni) {
    return crypto.createHash('sha256').update(`${dni}:${pin}`, 'utf8').digest('hex');
}

function hashPin(pin, dni) {
    const salt = crypto.randomBytes(16);
    const digest = crypto.pbkdf2Sync(`${dni}:${pin}`, salt, PIN_HASH_ITERATIONS, 32, 'sha256');
    return `pbkdf2_sha256$${PIN_HASH_ITERATIONS}$${salt.toString('base64')}$${digest.toString('base64')}`;
}

function verificarPinHash(storedHash, pin, dni) {
    const stored = String(storedHash || '');
    if (/^[a-f0-9]{64}$/i.test(stored)) {
        const expected = Buffer.from(stored, 'hex');
        const actual = Buffer.from(hashPinLegacy(pin, dni), 'hex');
        return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
    }
    const [scheme, iterationsText, saltText, digestText] = stored.split('$');
    const iterations = Number(iterationsText);
    if (scheme !== 'pbkdf2_sha256' || !Number.isInteger(iterations)
        || iterations < 100000 || iterations > 1000000 || !saltText || !digestText) {
        return false;
    }
    try {
        const salt = Buffer.from(saltText, 'base64');
        const expected = Buffer.from(digestText, 'base64');
        const actual = crypto.pbkdf2Sync(`${dni}:${pin}`, salt, iterations, expected.length, 'sha256');
        return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
    } catch (_error) {
        return false;
    }
}

function validarNuevaClaveVecino(clave) {
    if (typeof clave !== 'string' || clave.length < 8 || clave.length > 128) {
        throw new HttpsError('invalid-argument', 'La nueva clave debe tener entre 8 y 128 caracteres.');
    }
    if (/\s/.test(clave)) {
        throw new HttpsError('invalid-argument', 'La nueva clave no puede contener espacios.');
    }
}

module.exports = {
    hashPinLegacy,
    hashPin,
    verificarPinHash,
    validarNuevaClaveVecino
};
