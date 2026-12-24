const auth = require('../node_modules/firebase-tools/lib/auth');
(async()=>{
  const account=auth.getGlobalDefaultAccount();
  const token=await auth.getAccessToken(account.tokens.refresh_token,['https://www.googleapis.com/auth/cloud-platform']);
  for(const name of ['asignarUnidadCercana','reintentarDespachoAlLiberarUnidad','sincronizarRutaDespachoPorUnidad','actualizarDisponibilidadUnidad']){
    const r=await fetch(`https://cloudfunctions.googleapis.com/v2/projects/c3-chaclacayo/locations/us-central1/functions/${name}`,{headers:{Authorization:`Bearer ${token.access_token}`}});
    if(!r.ok) throw new Error(`HTTP ${r.status}`);
    const f=await r.json();console.log(JSON.stringify({name,state:f.state,updated:f.updateTime,runtime:f.buildConfig?.runtime}));
  }
})().catch(e=>{console.error(e.message);process.exitCode=1;});
