const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const dotenv = require('dotenv');
const project = JSON.parse(fs.readFileSync('.vercel/project.json', 'utf8'));
const env = dotenv.parse(fs.readFileSync('.env'));
if (project.projectId !== 'prj_s0FZagDoIebxBHLlMndUrSndmgPD'
    || env.VITE_FIREBASE_PROJECT_ID !== 'c3-chaclacayo') throw new Error('Destino de staging incorrecto');
const names = ['VITE_FIREBASE_API_KEY','VITE_FIREBASE_AUTH_DOMAIN','VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET','VITE_FIREBASE_MESSAGING_SENDER_ID','VITE_FIREBASE_APP_ID',
  'VITE_DEV_MODE'];
// Maps tiene clave web independiente. No copiar la clave Android del .env local.
// Para restaurar la clave web validada utilizar restore-web-maps.cjs.
const cli = path.join(process.env.APPDATA, 'npm/node_modules/vercel/dist/index.js');
for (const name of names) {
  if (!env[name]?.trim()) throw new Error(`Variable local ausente: ${name}`);
  const result = spawnSync(process.execPath, [cli,'env','add',name,'production','--force'], {
    input: env[name], encoding: 'utf8', timeout: 60_000, windowsHide: true,
  });
  // Nunca imprimir stdin, variables o respuestas de configuración con valores.
  if (result.status !== 0) throw new Error(`No se pudo configurar ${name}; código ${result.status}`);
  console.log(`${name}: configurada para la web de staging`);
}
