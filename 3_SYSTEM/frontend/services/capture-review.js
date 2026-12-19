// [AUNEA-FE-CAPTURE-REVIEW-754] START — Cierre confirmado y revisión independiente
// PURPOSE: Vincular PG09 al backend antes de usar el motor. No aceptar una respuesta de otra revisión.
// SOURCE: DEC-041/052/055, ENGINE_GATE_CONTRACT. INPUTS: cierre, revisión del consultor y proyección.
// OUTPUTS: huella de entrada. SIDE_EFFECTS: registro técnico y versión local. CHANGE_RISK: CRITICAL.
const pendingCaptures=new Map();

// FN-940013
async function syncConfirmedCapture(e){
  try{
    const pending=registerCaptureReview(e,buildBackendPayload(e),true);
    pendingCaptures.set(e.id,pending);
    await pending;
    if(pendingCaptures.get(e.id)===pending)pendingCaptures.delete(e.id);
  }catch(error){
    pendingCaptures.delete(e.id);
    toast('Cierre guardado localmente. Se volverá a verificar antes del diagnóstico. '+error.message);
  }
}

// FN-940011
async function registerCaptureReview(e,source,analysis=false){
  if(!analysis&&pendingCaptures.has(e.id)){
    await pendingCaptures.get(e.id);
    if(currentEng()?.id!==e.id)throw Error('El estudio activo ha cambiado.');
    e=currentEng();
  }
  const snapshot=confirmedSnapshot(e),review=e.engineGateReview;
  if(!snapshot||snapshot.engagementId!==e.id||source.engagement_id!==e.id)
    throw Error('El cierre no corresponde al estudio actual.');
  const body={source,version:snapshot.version,previous:e.captureRevision??null};
  if(!analysis){
    if(unresolvedEngineGates(e).length)throw Error('Revisa las cinco decisiones de PG10.');
    body.review_version=review.snapshotVersion;
    body.decisions={};
    for(const gate of ENGINE_GATE_CONTRACT)body.decisions[gate.id]=review.decisions[gate.key].answer;
  }
  const response=await fetch(state.backendUrl+'/v1/diagnostic/closures',{
    method:'POST',redirect:'error',headers:{'Content-Type':'application/json',...studySync.writerHeaders(e.id)},
    body:JSON.stringify(body)
  });
  const result=await response.json();
  if(!response.ok)throw Error(typeof result.detail==='string'?result.detail:'No se pudo verificar el cierre.');
  const live=currentEng();
  if(result.version!==snapshot.version||!Number.isSafeInteger(result.revision)||result.revision<1||
    (!analysis&&!result.input_snapshot_hash)||live?.id!==e.id||confirmedSnapshot(live)?.version!==snapshot.version||
    (!analysis&&unresolvedEngineGates(live).length)||
    (!analysis&&JSON.stringify(buildBackendPayload(live))!==JSON.stringify(source)))
    throw Error('La revisión o el cierre han cambiado. Vuelve a abrir el estudio.');
  if(live.captureRevision!==result.revision){
    if((live.captureRevision??null)!==body.previous)throw Error('Otra sesión ha actualizado la revisión.');
    live.captureRevision=result.revision;
    if(!persistRecoverySnapshot('Registro del cierre de PG09'))throw Error('No se pudo guardar la revisión del cierre.');
  }
  return result.input_snapshot_hash;
}
// [AUNEA-FE-CAPTURE-REVIEW-754] END
