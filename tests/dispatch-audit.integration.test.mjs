import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_DATABASE_EMULATOR_HOST) throw new Error('Solo emuladores');
process.env.NODE_ENV='test';
process.env.GCLOUD_PROJECT='demo-c3-dispatch-audit';
process.env.FIREBASE_CONFIG=JSON.stringify({projectId:'demo-c3-dispatch-audit',databaseURL:'https://demo-c3-dispatch-audit-default-rtdb.firebaseio.com'});
const require=createRequire(import.meta.url);
const admin=require('../functions/node_modules/firebase-admin');
const backend=require('../functions/index.js');
const db=admin.firestore(),rt=admin.database();
const originalGet=admin.auth().getUser,originalSend=admin.messaging().send;
const emergency={tipo:'POLICIA',estado:'PENDIENTE',vecinoId:'synthetic-neighbor',latitud:-12,longitud:-77,prioridad:'P2',timestampMs:1};
const gps=(latitud,extra={})=>({latitud,longitud:-77,precision:10,capturadaEnMs:Date.now(),ultimaActualizacion:Date.now(),...extra});
const seed=async(id,lat,extra={},position={})=>{
  await db.doc(`patrulleros/${id}`).set({estado:'DISPONIBLE',tipoServicio:'POLICIA',latitud:-12.5,longitud:-77,tokenFCM:'fake-token',...extra});
  await rt.ref(`tracking/patrulleros/${id}`).set(gps(lat,position));
};
test.beforeEach(async()=>{
  admin.auth().getUser=async()=>({disabled:false,customClaims:{role:'PATRULLERO',tipoServicio:'POLICIA'}});
  admin.messaging().send=async()=> 'fake-message';
  for(const name of ['patrulleros','emergencias','auditoria','usuarios']){
    const docs=await db.collection(name).get();const batch=db.batch();docs.forEach(d=>batch.delete(d.ref));await batch.commit();
  }
  await rt.ref('tracking').remove();await db.doc('emergencias/test-case').set(emergency);
});
test.after(async()=>{admin.auth().getUser=originalGet;admin.messaging().send=originalSend;await admin.app().delete();});
const dispatch=()=>backend.asignarUnidadCercana.run({params:{emergenciaId:'test-case'},data:{data:()=>({...emergency})}});
const result=async()=>(await db.doc('emergencias/test-case').get()).data();
test('elige GPS RTDB más cercano, ignora Firestore, ocupadas y otro servicio',async()=>{
  await seed('far',-12.02,{latitud:-12.00001});await seed('near',-12.001);await seed('busy',-12.0001,{estado:'EN_SERVICIO'});await seed('health',-12.00001,{tipoServicio:'SALUD'});
  await dispatch();assert.equal((await result()).patrullaAsignadaId,'near');
});
test('descarta captura antigua aunque haya sido recibida recientemente',async()=>{
  await seed('stale',-12.001,{}, {capturadaEnMs:Date.now()-86400000});await seed('fresh',-12.02);
  await dispatch();assert.equal((await result()).patrullaAsignadaId,'fresh');
});
test('no usa ubicación inicial Firestore cuando falta GPS',async()=>{
  await seed('a',-12.001);await rt.ref('tracking').remove();await dispatch();
  assert.equal((await result()).estado,'PENDIENTE_SIN_UNIDAD');
});
test('excluye sin FCM, inactiva y cuenta deshabilitada',async()=>{
  await seed('no-fcm',-12.0001,{tokenFCM:''});await seed('inactive',-12.0002,{activo:false});await seed('disabled',-12.0003);await seed('valid',-12.02);
  admin.auth().getUser=async id=>({disabled:id==='disabled',customClaims:{role:'PATRULLERO',tipoServicio:'POLICIA'}});
  await dispatch();assert.equal((await result()).patrullaAsignadaId,'valid');
});
test('prueba segunda candidata cuando la primera se ocupa',async()=>{
  await seed('near',-12.001);await seed('far',-12.02);
  const original=db.runTransaction.bind(db);
  db.runTransaction=async callback=>{db.runTransaction=original;await db.doc('patrulleros/near').update({estado:'EN_SERVICIO'});return original(callback);};
  try{await dispatch();}finally{db.runTransaction=original;}
  assert.equal((await result()).patrullaAsignadaId,'far');
});
test('fallo FCM no se confunde con fallo de asignación',async()=>{
  await seed('near',-12.001);admin.messaging().send=async()=>{throw Object.assign(new Error('simulated'),{code:'messaging/registration-token-not-registered'});};
  const response=await dispatch();assert.equal(response.assigned,true);assert.equal((await result()).notificacionDespacho,'ERROR_ENVIO');
  assert.equal((await db.collection('auditoria').where('accion','==','DESPACHO_AUTOMATICO').get()).size,1);
});
test('dos incidentes concurrentes no ocupan la misma unidad',async()=>{
  await seed('a',-12.001);await seed('b',-12.002);await db.doc('emergencias/second').set(emergency);
  await Promise.all([dispatch(),backend.asignarUnidadCercana.run({params:{emergenciaId:'second'},data:{data:()=>({...emergency})}})]);
  const second=(await db.doc('emergencias/second').get()).data();assert.notEqual((await result()).patrullaAsignadaId,second.patrullaAsignadaId);assert.equal(second.estado,'DESPACHADA');
});
test('rechaza GPS impreciso, futuro y cero',async()=>{
  await seed('poor',-12.001,{}, {precision:100});await seed('future',-12.002,{}, {capturadaEnMs:Date.now()+60000});await seed('zero',0,{}, {longitud:0});
  await dispatch();assert.equal((await result()).estado,'PENDIENTE_SIN_UNIDAD');
});
test('GPS recuperado reactiva la cola sin cambiar disponibilidad',async()=>{
  await db.doc('emergencias/test-case').update({estado:'PENDIENTE_SIN_UNIDAD'});
  await seed('ready',-12.001);
  const position=await rt.ref('tracking/patrulleros/ready').get();
  const original=globalThis.fetch;
  globalThis.fetch=async()=>({ok:true,json:async()=>({status:'ZERO_RESULTS',routes:[]})});
  try {
    await backend.sincronizarRutaDespachoPorUnidad.run({params:{unidadId:'ready'},data:{after:position}});
  } finally {globalThis.fetch=original;}
  assert.equal((await result()).estado,'DESPACHADA');
});
test('disponibilidad exige GPS reciente pero salir de servicio no lo exige',async()=>{
  await seed('unit',-12.001,{estado:'FUERA_DE_SERVICIO'});
  await rt.ref('tracking/patrulleros/unit').remove();
  await assert.rejects(backend.actualizarDisponibilidadUnidad.run({auth:{uid:'unit'},data:{estado:'DISPONIBLE'}}), {code:'failed-precondition'});
  const off=await backend.actualizarDisponibilidadUnidad.run({auth:{uid:'unit'},data:{estado:'FUERA_DE_SERVICIO',motivo:'FINALIZACION_DE_PRUEBA'}});
  assert.equal(off.estado,'FUERA_DE_SERVICIO');
  await rt.ref('tracking/patrulleros/unit').set(gps(-12.001));
  const on=await backend.actualizarDisponibilidadUnidad.run({auth:{uid:'unit'},data:{estado:'DISPONIBLE'}});
  assert.equal(on.estado,'DISPONIBLE');
});
test('no libera como disponible una unidad en servicio aunque la consulta de casos esté vacía',async()=>{
  await seed('unit',-12.001,{estado:'EN_SERVICIO'});
  await assert.rejects(backend.actualizarDisponibilidadUnidad.run({auth:{uid:'unit'},data:{estado:'DISPONIBLE'}}), {code:'failed-precondition'});
});
