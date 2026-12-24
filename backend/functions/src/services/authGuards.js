const { HttpsError } = require('firebase-functions/v2/https');
const { db } = require('../config/firebase');

async function exigirAdministradorActivo(request, mensaje = 'Solo C3-DIOS puede realizar esta operación.') {
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Debe iniciar sesión como administrador C3.');
    }
    const operadorDoc = await db.collection('operadores_c3').doc(request.auth.uid).get();
    if (!operadorDoc.exists || operadorDoc.data().rol !== 'ADMIN' || operadorDoc.data().activo === false) {
        throw new HttpsError('permission-denied', mensaje);
    }
    return operadorDoc.data();
}

async function exigirOperadorActivo(request) {
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Debe iniciar sesión como operador C3.');
    }
    const operadorSnap = await db.collection('operadores_c3').doc(request.auth.uid).get();
    if (!operadorSnap.exists || operadorSnap.data().activo === false) {
        throw new HttpsError('permission-denied', 'La cuenta no es un operador C3 activo.');
    }
    return operadorSnap.data();
}

module.exports = {
    exigirAdministradorActivo,
    exigirOperadorActivo
};
