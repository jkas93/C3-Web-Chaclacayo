// Restaura exclusivamente la clave web existente; no modifica restricciones ni Android.
const {spawnSync} = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const auth = require('../node_modules/firebase-tools/lib/auth');
(async () => {
  const project = JSON.parse(fs.readFileSync('.vercel/project.json','utf8'));
  if (project.projectId !== 'prj_s0FZagDoIebxBHLlMndUrSndmgPD') throw new Error('Destino Vercel incorrecto');
  const account = auth.getGlobalDefaultAccount();
  if (!account) throw new Error('Sesión Firebase requerida');
  const token = await auth.getAccessToken(account.tokens.refresh_token, ['https://www.googleapis.com/auth/cloud-platform']);
  const keyName = 'projects/860814949797/locations/global/keys/3c4c9414-7558-4547-b698-41b6af083b0b';
  const get = async suffix => {
    const response = await fetch(`https://apikeys.googleapis.com/v2/${keyName}${suffix}`, {headers:{Authorization:`Bearer ${token.access_token}`}});
    if (!response.ok) throw new Error(`Consulta de clave: HTTP ${response.status}`);
    return response.json();
  };
  const key = await get('');
  if (!key.restrictions?.browserKeyRestrictions?.allowedReferrers?.includes('https://c3-chaclacayo.vercel.app/*')) throw new Error('Dominio web no autorizado');
  const {keyString} = await get('/keyString');
  const cli = path.join(process.env.APPDATA, 'npm/node_modules/vercel/dist/index.js');
  const result = spawnSync(process.execPath, [cli,'env','add','VITE_GOOGLE_MAPS_API_KEY','production','--force'], {input:keyString, encoding:'utf8',windowsHide:true,timeout:60000});
  if (result.status !== 0) throw new Error('No se pudo actualizar la variable Maps');
  console.log('Clave web existente restaurada en Vercel; restricciones conservadas.');
})().catch(e => { console.error(e.message); process.exitCode=1; });
