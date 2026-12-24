const path = require('node:path');
const admin = require(path.resolve(__dirname, '../../backend/functions/node_modules/firebase-admin'));

const projectId = process.env.C3_FIREBASE_PROJECT_ID || process.argv[2] || 'c3-chaclacayo';
admin.initializeApp({
  credential: admin.credential.applicationDefault(),
  projectId,
  databaseURL: `https://${projectId}-default-rtdb.firebaseio.com`,
});

(async () => {
  const active = await admin.firestore().collection('emergencias')
    .where('estado', 'in', ['PENDIENTE', 'COACCION', 'PENDIENTE_SIN_UNIDAD', 'DESPACHADA', 'EN_SITIO', 'ESCALADA'])
    .select('estado', 'vecinoId', 'patrullaAsignadaId')
    .get();
  let missingAuthorization = 0;
  for (const doc of active.docs) {
    const tracking = (await admin.database().ref(`tracking/despachos/${doc.id}/vecinoId`).get()).val();
    if (tracking !== doc.data().vecinoId) missingAuthorization++;
  }
  console.log(JSON.stringify({
    projectId,
    activeEmergencies: active.size,
    missingAuthorization,
    safeToTightenRules: missingAuthorization === 0,
  }));
  if (missingAuthorization) process.exitCode = 2;
})().catch((error) => {
  console.error('Preflight no completado:', error.code || error.name);
  process.exitCode = 1;
}).finally(() => admin.app().delete());
