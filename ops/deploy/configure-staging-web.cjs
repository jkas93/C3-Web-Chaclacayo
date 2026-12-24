const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const dotenv = require('dotenv');

const targetProjectId = process.env.C3_FIREBASE_PROJECT_ID || 'c3-chaclacayo';
const expectedVercelProjectId = process.env.C3_VERCEL_PROJECT_ID;
const projectJsonPath = path.resolve(process.cwd(), '.vercel/project.json');
const project = fs.existsSync(projectJsonPath)
  ? JSON.parse(fs.readFileSync(projectJsonPath, 'utf8'))
  : null;
const env = dotenv.parse(fs.readFileSync(path.resolve(process.cwd(), '.env')));

if (expectedVercelProjectId && project?.projectId !== expectedVercelProjectId) {
  throw new Error('Destino de Vercel no coincide con C3_VERCEL_PROJECT_ID.');
}
if (env.VITE_FIREBASE_PROJECT_ID !== targetProjectId) {
  throw new Error(`Destino de staging incorrecto en .env (${env.VITE_FIREBASE_PROJECT_ID} != ${targetProjectId}).`);
}

const names = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
  'VITE_DEV_MODE',
];
if (env.VITE_FIREBASE_APP_CHECK_SITE_KEY?.trim()) {
  names.push('VITE_FIREBASE_APP_CHECK_SITE_KEY');
}

const isWin = process.platform === 'win32';
const cmd = isWin ? (process.env.ComSpec || 'cmd.exe') : 'npx';
for (const name of names) {
  if (!env[name]?.trim()) throw new Error(`Variable local ausente: ${name}`);
  const args = isWin
    ? ['/d', '/s', '/c', `npx vercel env add ${name} production --force`]
    : ['vercel', 'env', 'add', name, 'production', '--force'];
  const result = spawnSync(cmd, args, {
    input: env[name],
    encoding: 'utf8',
    timeout: 60_000,
    windowsHide: true,
  });
  if (result.status !== 0) {
    throw new Error(`No se pudo configurar ${name}; código ${result.status}`);
  }
  console.log(`${name}: configurada para la web de staging`);
}
