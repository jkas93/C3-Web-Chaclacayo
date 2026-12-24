import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_DATABASE_EMULATOR_HOST) {
  throw new Error('Estas pruebas requieren emuladores; nunca deben ejecutarse contra servicios reales.');
}
const require = createRequire(import.meta.url);
const projectId = 'demo-c3-tracking';
process.env.NODE_ENV = 'test';
process.env.GCLOUD_PROJECT = projectId;
process.env.FIREBASE_CONFIG = JSON.stringify({ projectId, databaseURL: `https://${projectId}-default-rtdb.firebaseio.com` });
process.env.GOOGLE_MAPS_SERVER_API_KEY = 'fake-emulator-key';
const admin = require('../functions/node_modules/firebase-admin');
const functions = require('../functions/index.js');
const { actualizarRutaDespacho } = require('../functions/src/services/dispatchTracking.js');
const db = admin.firestore();
const rtdb = admin.database();
const fetchOriginal = globalThis.fetch;
const routeResponse = () => ({ ok: true, json: async () => ({ status: 'OK', routes: [{
  overview_polyline: { points: '_p~iF~ps|U_ulLnnqC_mqNvxq`@' },
  legs: [{ distance: { value: 1000 }, duration: { value: 180 } }],
}] }) });

test.beforeEach(async () => {
  for (const collection of ['emergencias', 'patrulleros', 'auditoria']) {
    const snap = await db.collection(collection).get();
    const batch = db.batch();
    snap.docs.forEach(doc => batch.delete(doc.ref));
    await batch.commit();
  }
  await rtdb.ref('tracking').remove();
  await db.doc('emergencias/e1').set({ estado: 'DESPACHADA', tipo: 'POLICIA', vecinoId: 'v1',
    patrullaAsignadaId: 'p1', latitud: -11.97, longitud: -76.77 });
  await db.doc('patrulleros/p1').set({ estado: 'EN_SERVICIO', tipoServicio: 'POLICIA' });
  await rtdb.ref('tracking/patrulleros/p1').set({ latitud: -11.98, longitud: -76.77, ultimaActualizacion: Date.now() });
  globalThis.fetch = async () => routeResponse();
});
test.after(async () => { globalThis.fetch = fetchOriginal; await admin.app().delete(); });

test('el GPS avanza durante el cálculo lento de ruta y no retrocede al terminarlo', { timeout: 30_000 }, async () => {
  await actualizarRutaDespacho('e1');
  let release, entered;
  const pending = new Promise(resolve => { release = resolve; });
  const started = new Promise(resolve => { entered = resolve; });
  globalThis.fetch = async () => { entered(); await pending; return routeResponse(); };
  const slow = actualizarRutaDespacho('e1', true);
  await started;
  await rtdb.ref('tracking/patrulleros/p1').update({ latitud: -11.9799, ultimaActualizacion: Date.now() + 1 });
  await actualizarRutaDespacho('e1');
  assert.equal((await rtdb.ref('tracking/despachos/e1/posicion/latitud').get()).val(), -11.9799);
  release();
  await slow;
  assert.equal((await rtdb.ref('tracking/despachos/e1/patrullaLatitud').get()).val(), -11.9799);
});

test('una respuesta de ruta pendiente no revive un caso cerrado', { timeout: 30_000 }, async () => {
  let release, entered;
  const pending = new Promise(resolve => { release = resolve; });
  const started = new Promise(resolve => { entered = resolve; });
  globalThis.fetch = async () => { entered(); await pending; return routeResponse(); };
  const slow = actualizarRutaDespacho('e1', true);
  await started;
  await db.doc('emergencias/e1').update({ estado: 'RESUELTA' });
  await actualizarRutaDespacho('e1', true);
  release(); await slow;
  const tracking = (await rtdb.ref('tracking/despachos/e1').get()).val();
  assert.equal(tracking.estado, 'FINALIZADO');
  assert.equal(tracking.posicion, undefined);
  assert.equal(tracking.vecinoId, undefined);
});

test('retirar la asignación elimina el vehículo y conserva únicamente el acceso del vecino', async () => {
  await actualizarRutaDespacho('e1');
  await db.doc('emergencias/e1').update({ patrullaAsignadaId: null, estado: 'PENDIENTE_SIN_UNIDAD' });
  await actualizarRutaDespacho('e1');
  const tracking = (await rtdb.ref('tracking/despachos/e1').get()).val();
  assert.equal(tracking.vecinoId, 'v1');
  assert.equal(tracking.posicion, undefined);
  assert.equal(tracking.polyline, undefined);
});

test('dos confirmaciones de llegada producen un solo registro y no cierran la emergencia', async () => {
  const request = { auth: { uid: 'p1' }, data: { emergenciaId: 'e1' } };
  const results = await Promise.all([
    functions.confirmarLlegadaUnidad.run(request), functions.confirmarLlegadaUnidad.run(request),
  ]);
  assert.ok(results.every(result => result.success));
  assert.ok(results.some(result => result.idempotente));
  assert.equal((await db.doc('emergencias/e1').get()).data().estado, 'EN_SITIO');
  assert.equal((await db.collection('auditoria').where('accion', '==', 'UNIDAD_EN_SITIO').get()).size, 1);
  await assert.rejects(functions.confirmarLlegadaUnidad.run({ auth: { uid: 'p2' }, data: request.data }));
});
