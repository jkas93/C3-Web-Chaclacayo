const { db } = require('../config/firebase');

async function findUsuarioByUid(uid) {
    const userQuery = await db.collection('usuarios')
        .where('uid', '==', uid)
        .limit(1)
        .get();

    if (!userQuery.empty) {
        return userQuery.docs[0].data();
    }

    const vecinoDoc = await db.collection('usuarios').doc(uid).get();
    if (vecinoDoc.exists) {
        return vecinoDoc.data();
    }

    return null;
}

async function findUsuarioForEmergencia(emergencia) {
    if (emergencia.vecinoDni) {
        const doc = await db.collection('usuarios').doc(emergencia.vecinoDni).get();
        if (doc.exists) return doc.data();
    }
    return await findUsuarioByUid(emergencia.vecinoId);
}

async function aplicarOperacionesEnLotes(operaciones, tamano = 400) {
    for (let inicio = 0; inicio < operaciones.length; inicio += tamano) {
        const batch = db.batch();
        for (const operacion of operaciones.slice(inicio, inicio + tamano)) {
            batch.set(operacion.ref, operacion.data, { merge: true });
        }
        await batch.commit();
    }
}

async function fetchAllPaginated(queryRef, pageSize = 500) {
    const docs = [];
    let lastDoc = null;
    while (true) {
        const paged = lastDoc ? queryRef.startAfter(lastDoc).limit(pageSize) : queryRef.limit(pageSize);
        const snap = await paged.get();
        if (snap.empty) break;
        docs.push(...snap.docs);
        if (snap.docs.length < pageSize) break;
        lastDoc = snap.docs[snap.docs.length - 1];
    }
    return docs;
}

/**
 * Desactiva las alertas SLA activas de una emergencia al cerrar o avanzar de estado.
 * Filtra `activa` y `codigo` en memoria para evitar índices compuestos adicionales.
 */
async function cerrarAlertasOperativasDeEmergencia(emergenciaId, resueltaPor = 'system', codigos = null) {
    if (!emergenciaId) return 0;
    const snap = await db.collection('alertas_operativas')
        .where('emergenciaId', '==', emergenciaId)
        .get();
    if (snap.empty) return 0;
    const now = Date.now();
    const codigoSet = Array.isArray(codigos) && codigos.length > 0 ? new Set(codigos) : null;
    const operaciones = snap.docs
        .filter((doc) => {
            const data = doc.data();
            return data.activa === true && (!codigoSet || codigoSet.has(data.codigo));
        })
        .map((doc) => ({
            ref: doc.ref,
            data: { activa: false, resueltaEnMs: now, resueltaPor }
        }));
    if (operaciones.length > 0) {
        await aplicarOperacionesEnLotes(operaciones);
    }
    return operaciones.length;
}

module.exports = {
    findUsuarioByUid,
    findUsuarioForEmergencia,
    aplicarOperacionesEnLotes,
    fetchAllPaginated,
    cerrarAlertasOperativasDeEmergencia
};
