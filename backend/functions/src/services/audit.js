const { admin, db } = require('../config/firebase');

async function registrarAuditoria(accion, ejecutadoPor, emergenciaId, detalles) {
    await db.collection('auditoria').add({
        accion,
        ejecutadoPor,
        emergenciaId: emergenciaId || null,
        detalles,
        timestamp: admin.firestore.FieldValue.serverTimestamp()
    });
}

module.exports = {
    registrarAuditoria
};
