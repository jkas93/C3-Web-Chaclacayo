// Restaura la clave web de Maps desde GCP API Keys API sin exponer valores ni usar rutas de SO fijas.
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const auth = require(path.resolve(__dirname, '../../node_modules/firebase-tools/lib/auth'));

(async () => {
  const gcpProjectNumber = process.env.C3_GCP_PROJECT_NUMBER;
  const mapsKeyId = process.env.C3_MAPS_KEY_ID;
  const allowedReferer = process.env.C3_ALLOWED_REFERER;
  const expectedVercelProjectId = process.env.C3_VERCEL_PROJECT_ID;
  if (!gcpProjectNumber || !mapsKeyId || !allowedReferer) {
    throw new Error('Defina C3_GCP_PROJECT_NUMBER, C3_MAPS_KEY_ID y C3_ALLOWED_REFERER en el entorno.');
  }

  const projectPath = path.resolve(process.cwd(), '.vercel/project.json');
  const project = fs.existsSync(projectPath)
    ? JSON.parse(fs.readFileSync(projectPath, 'utf8'))
    : null;
  if (expectedVercelProjectId && project?.projectId !== expectedVercelProjectId) {
    throw new Error('Destino Vercel no coincide con C3_VERCEL_PROJECT_ID.');
  }

  const account = auth.getGlobalDefaultAccount();
  if (!account) throw new Error('Sesión Firebase requerida (ejecute firebase login).');
  const token = await auth.getAccessToken(account.tokens.refresh_token, ['https://www.googleapis.com/auth/cloud-platform']);
  const keyName = `projects/${gcpProjectNumber}/locations/global/keys/${mapsKeyId}`;
  const get = async (suffix) => {
    const response = await fetch(`https://apikeys.googleapis.com/v2/${keyName}${suffix}`, {
      headers: { Authorization: `Bearer ${token.access_token}` },
    });
    if (!response.ok) throw new Error(`Consulta de clave: HTTP ${response.status}`);
    return response.json();
  };

  const key = await get('');
  if (!key.restrictions?.browserKeyRestrictions?.allowedReferrers?.includes(allowedReferer)) {
    throw new Error('Dominio web no autorizado en restricciones de clave');
  }
  const { keyString } = await get('/keyString');
  const isWin = process.platform === 'win32';
  const cmd = isWin ? (process.env.ComSpec || 'cmd.exe') : 'npx';
  const args = isWin
    ? ['/d', '/s', '/c', 'npx vercel env add VITE_GOOGLE_MAPS_API_KEY production --force']
    : ['vercel', 'env', 'add', 'VITE_GOOGLE_MAPS_API_KEY', 'production', '--force'];
  const result = spawnSync(cmd, args, {
    input: keyString,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 60_000,
  });
  if (result.status !== 0) throw new Error('No se pudo actualizar la variable Maps en Vercel');
  console.log('Clave web existente restaurada en Vercel; restricciones conservadas.');
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
