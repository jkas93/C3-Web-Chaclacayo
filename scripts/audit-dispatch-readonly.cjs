// Solo lectura. No imprime identidades, posiciones ni tokens.
const fs = require('node:fs');
const admin = require('../functions/node_modules/firebase-admin');
const credentials = JSON.parse(fs.readFileSync('scripts/serviceAccountKey.json'));
if (credentials.project_id !== 'c3-chaclacayo') throw new Error('Proyecto incorrecto');
admin.initializeApp({credential:admin.credential.cert(credentials),projectId:'c3-chaclacayo',databaseURL:'https://c3-chaclacayo-default-rtdb.firebaseio.com'});
const valid = p => Number.isFinite(p?.latitud) && Number.isFinite(p?.longitud);
const distance = (a,b) => { const r=Math.PI/180,dlat=(b.latitud-a.latitud)*r,dlon=(b.longitud-a.longitud)*r; const h=Math.sin(dlat/2)**2+Math.cos(a.latitud*r)*Math.cos(b.latitud*r)*Math.sin(dlon/2)**2; return Math.round(6371000*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h))); };
(async()=>{
  const now=Date.now();
  const units=await admin.firestore().collection('patrulleros').select('estado','tipoServicio','latitud','longitud','ultimaActualizacion','activo','tokenFCM').get();
  const rows=[];
  for(const doc of units.docs){
    const u=doc.data();
    const rt=(await admin.database().ref(`tracking/patrulleros/${doc.id}`).get()).val();
    const stamp=u.ultimaActualizacion?.toMillis?.() ?? Number(u.ultimaActualizacion);
    let enabled=null,role=null;
    try{const user=await admin.auth().getUser(doc.id);enabled=!user.disabled;role=user.customClaims?.role || null;}catch{}
    rows.push({alias:`Unidad ${rows.length+1}`,service:u.tipoServicio,state:u.estado,active:u.activo ?? null,authEnabled:enabled,role,hasFCM:!!u.tokenFCM,
      eligibleByCurrentFilter:u.estado==='DISPONIBLE' && valid(u),firestoreCoords:valid(u),firestoreAgeSec:Number.isFinite(stamp)?Math.round((now-stamp)/1000):null,
      realtimeCoords:valid(rt),realtimeAgeSec:rt?.ultimaActualizacion?Math.round((now-Number(rt.ultimaActualizacion))/1000):null,
      coordinateDifferenceMeters:valid(u)&&valid(rt)?distance(u,rt):null});
  }
  const active=await admin.firestore().collection('emergencias').where('estado','in',['PENDIENTE','COACCION','PENDIENTE_SIN_UNIDAD','DESPACHADA','EN_SITIO','ESCALADA']).select('estado','tipo','patrullaAsignadaId','motivoPendiente').get();
  const counts={}; for(const d of active.docs){const e=d.data();const k=`${e.tipo}/${e.estado}/${e.motivoPendiente||'-'}`;counts[k]=(counts[k]||0)+1;}
  console.log(JSON.stringify({observedAt:new Date(now).toISOString(),project:'c3-chaclacayo',units:rows,activeCounts:counts},null,2));
})().catch(e=>{console.error({code:e.code,name:e.name});process.exitCode=1;}).finally(()=>admin.app().delete());
