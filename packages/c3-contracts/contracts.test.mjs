import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const enums = JSON.parse(fs.readFileSync(path.join(__dirname, 'enums.json'), 'utf8'));
const paths = JSON.parse(fs.readFileSync(path.join(__dirname, 'paths.json'), 'utf8'));
const palette = JSON.parse(fs.readFileSync(path.join(__dirname, 'palette.json'), 'utf8'));

test('c3-contracts define conjuntos consistentes y sin duplicados', () => {
  for (const key of [
    'tiposServicio',
    'rolesOperador',
    'rolesClaim',
    'estadosEmergencia',
    'estadosEmergenciaActivos',
    'estadosEmergenciaSinUnidad',
    'estadosEmergenciaTerminales',
    'estadosPatrullero',
    'turnos',
    'prioridades',
    'accionesOperador',
  ]) {
    const arr = enums[key];
    assert.ok(Array.isArray(arr) && arr.length > 0, `Missing array ${key}`);
    assert.equal(new Set(arr).size, arr.length, `Duplicate entries in ${key}`);
  }

  for (const active of enums.estadosEmergenciaActivos) {
    assert.ok(enums.estadosEmergencia.includes(active), `Active state ${active} missing from estadosEmergencia`);
    assert.ok(!enums.estadosEmergenciaTerminales.includes(active), `${active} cannot be both active and terminal`);
  }
  for (const term of enums.estadosEmergenciaTerminales) {
    assert.ok(enums.estadosEmergencia.includes(term), `Terminal state ${term} missing from estadosEmergencia`);
  }
  assert.equal(
    enums.estadosEmergenciaActivos.length + enums.estadosEmergenciaTerminales.length,
    enums.estadosEmergencia.length,
    'Active + Terminal must partition estadosEmergencia'
  );

  for (const svc of enums.tiposServicio) {
    assert.ok(palette.servicios[svc]?.color, `Palette missing service color for ${svc}`);
    assert.ok(enums.rolesOperador.includes(svc), `Operator roles missing service ${svc}`);
    assert.ok(enums.rolesClaim.includes(svc), `Claim roles missing service ${svc}`);
  }

  for (const state of enums.estadosEmergencia) {
    assert.ok(palette.estados?.[state], `Palette missing state color for ${state}`);
  }
  for (const state of Object.keys(palette.estados)) {
    assert.ok(enums.estadosEmergencia.includes(state), `Palette state ${state} missing from enums`);
  }
  for (const svc of Object.keys(palette.servicios)) {
    assert.ok(enums.tiposServicio.includes(svc), `Palette service ${svc} missing from enums`);
    assert.ok(enums.rolesOperador.includes(svc), `Operator roles missing service ${svc}`);
  }
  assert.ok(palette.brand?.c3Cyan);
  assert.ok(palette.coaccion?.darkBgColor);

  assert.ok(Object.keys(paths.firestore).length >= 8);
  assert.equal(Object.keys(paths.rtdb).length, 3);
  assert.equal(Object.keys(paths.storage).length, 3);
});
