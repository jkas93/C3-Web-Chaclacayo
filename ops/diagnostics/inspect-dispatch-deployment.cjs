const path = require('node:path');
const auth = require(path.resolve(__dirname, '../../node_modules/firebase-tools/lib/auth'));

const projectId = process.env.C3_FIREBASE_PROJECT_ID || process.argv[2] || 'c3-chaclacayo';
const region = process.env.C3_FUNCTIONS_REGION || 'us-central1';

(async () => {
  const account = auth.getGlobalDefaultAccount();
  if (!account) throw new Error('Sesión Firebase CLI requerida.');
  const token = await auth.getAccessToken(account.tokens.refresh_token, ['https://www.googleapis.com/auth/cloud-platform']);
  for (const name of ['asignarUnidadCercana', 'reintentarDespachoAlLiberarUnidad', 'sincronizarRutaDespachoPorUnidad', 'actualizarDisponibilidadUnidad']) {
    const r = await fetch(`https://cloudfunctions.googleapis.com/v2/projects/${projectId}/locations/${region}/functions/${name}`, {
      headers: { Authorization: `Bearer ${token.access_token}` },
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const f = await r.json();
    console.log(JSON.stringify({ name, state: f.state, updated: f.updateTime, runtime: f.buildConfig?.runtime }));
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
