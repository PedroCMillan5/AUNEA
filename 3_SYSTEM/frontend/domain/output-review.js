// [AUNEA-FE-OUTPUT-REVIEW-010] START — Versioned human review
// PURPOSE: Bind human approval to the exact engine output, scenario and confirmed AS-IS/TO-BE versions.
// SOURCE: DEC-041/053/054/055; Architecture Contract v1.3 publication gate.
// INPUTS: confirmed snapshot, backend output, selected scenario and approved TO-BE.
// OUTPUTS: append-only review versions; immutable approved source records.
// SIDE_EFFECTS: Engagement history and audit; never runs an engine.
// CHANGE_RISK: HIGH.
function reviewSources(e) {
  const snap=confirmedSnapshot(e),tobe=approvedTobeForClient(e),output=currentDiagnosticOutput(e);
  const scenario=[output?.optimal_scenario,...(e?.scenarioResults||[])][e?.selectedScenarioIndex??0];
  if(!snap||!tobe||tobe.sourceSnapshotVersion!==snap.version||!output||!scenario) return null;
  if(output.engagement_id && output.engagement_id!==e.id)return null;
  const estimate=scenario.implementation?.source;
  if(estimate&&(estimate.input_snapshot_hash!==output.input_snapshot_hash||
      estimate.tobe_version!==tobe.version||estimate.source_snapshot_version!==snap.version))return null;
  // El caso de negocio de la opción elegida (horas, trabajo liberado, amortización) se congela con la
  // revisión. Sólo se añade si existe, para no cambiar la huella de las revisiones anteriores.
  const option=(typeof currentBusinessCase==='function'?currentBusinessCase(e)?.options:null||[])?.find(x=>
    x.action_id===scenario.action_id&&(x.ai_level_id||'I0')===(scenario.ai_level_id||'I0'));
  // Same version numbers alone cannot detect an in-place edit after recovery.
  return {snapshotVersion:snap.version,tobeVersion:tobe.version,output,scenario,...(option?{option}:{}),
    snapshot:snap,design:tobe,process:snap.answers?.DF011||e.title||'',
    company:snap.company?.name||(typeof companyById==='function'&&companyById(e.companyId)?.name)||''};
}
function reviewFingerprint(sources){return JSON.stringify(sources)}
function currentOutputReview(e){
  const sources=reviewSources(e);if(!sources)return null;
  const r=e.outputReviews?.at(-1);
  return r&&r.fingerprint===reviewFingerprint(sources)&&reviewFingerprint(r.sources)===r.fingerprint?r:null;
}
function approvedOutputReview(e){
  const r=currentOutputReview(e);
  if(!r||!['APPROVED_FOR_CLIENT','PUBLISHED'].includes(r.status))return null;
  if(r.approval && (r.approval.review_id!==r.id||r.approval.review_version!==r.version||
      r.approval.include_price!==r.includePrice||reviewPriceAuthorized(r)!==r.includePrice))return null;
  if(r.sources.output.input_snapshot_hash&&!r.approval)return null;
  return r;
}
function reviewPriceAuthorized(r){
  return r?.includePrice===true && r.sources.scenario.status!=='BLOCKED' && r.sources.scenario.quote?.status==='READY';
}
function createOutputReview(e,renew=false){
  const sources=reviewSources(e);if(!sources)return null;
  const existing=currentOutputReview(e);if(existing&&(!renew||!['APPROVED_FOR_CLIENT','PUBLISHED'].includes(existing.status)))return existing;
  const history=e.outputReviews||(e.outputReviews=[]);
  const r={id:id('REV'),version:history.length+1,status:'DRAFT',createdAt:now(),fingerprint:reviewFingerprint(sources),sources:frozenCopy(sources),includePrice:false};
  history.push(r);markDirty('Revisión de resultados creada como borrador');return r;
}
function advanceOutputReview(e,includePrice=false,approval=null){
  const r=currentOutputReview(e);if(!r)return false;
  const next={DRAFT:'REVIEWED',REVIEWED:'APPROVED_FOR_CLIENT'}[r.status];if(!next)return false;
  if(next==='APPROVED_FOR_CLIENT'&&r.sources.output.input_snapshot_hash&&!approval)return false;
  r.status=next;
  if(next==='REVIEWED')r.reviewedAt=now();
  if(next==='APPROVED_FOR_CLIENT'){
    r.approvedAt=now();r.includePrice=reviewPriceAuthorized({...r,includePrice});
    if(approval)r.approval=frozenCopy(approval);
    advanceEngagementTo(e,'Listo para resultados','resultados revisados y aprobados por el consultor');
  }
  markDirty('Revisión humana de resultados: '+next);return true;
}
// [AUNEA-FE-OUTPUT-REVIEW-010] END

// [AUNEA-FE-REVIEW-SYNC-606] START — One approval contract for Session 2 and exports
// PURPOSE: only a consultant action registers an approval. Presentation verifies it.
// SOURCE: DEC-041/053/055. INPUTS: frozen review, client projection, price permission.
// OUTPUTS: immutable approval receipt. SIDE_EFFECTS: HTTP to internal backend.
// CHANGE_RISK: HIGH.
async function reviewDigest(value){
  if(!globalThis.crypto?.subtle)throw Error('Abre la consola mediante HTTPS o localhost para validar la revisión.');
  const bytes=new TextEncoder().encode(JSON.stringify(value));
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}
function reviewRequest(review){
  const source=review.sources;
  return {selected_scenario:source.scenario,review_id:review.id,review_version:review.version,
    snapshot_version:source.snapshotVersion,tobe_version:source.tobeVersion,
    source_digest:review.approval.source_digest,projection_digest:review.approval.projection_digest,
    include_price:reviewPriceAuthorized(review),include_internal_appendix:false,
    client_name:source.company,process_name:source.process,next_step:source.snapshot.answers?.DF098||''};
}
async function reviewOperation(operation,review){
  const url=state.backendUrl,request=reviewRequest(review);
  if(!state.backendOnline)throw Error('Conecta el servidor para comprobar la revisión.');
  const response=await fetch(url+'/v1/output-reviews/'+operation,{method:'POST',
    headers:{'Content-Type':'application/json',...(typeof studySync!=='undefined'?studySync.writerHeaders(review.sources.output.engagement_id):{})},redirect:'error',body:JSON.stringify({
      diagnostic:review.sources.output,request,design:await reviewedDesignReference(currentEng(),review)})});
  const result=await response.json();
  if(!response.ok)throw Error(typeof result.detail==='string'?result.detail:'El servidor no pudo comprobar la revisión.');
  if(url!==state.backendUrl||result.review_id!==request.review_id||result.review_version!==request.review_version||
     result.include_price!==request.include_price||result.projection_digest!==request.projection_digest)
    throw Error('La respuesta no corresponde a esta revisión. Vuelve a abrir el estudio.');
}
async function approveReviewedOutput(e,includePrice){
  const r=currentOutputReview(e);
  if(r?.status!=='REVIEWED')throw Error('Revisa primero el resultado vigente.');
  const candidate={...r,includePrice};
  if(includePrice&&!reviewPriceAuthorized(candidate))throw Error('La cotización todavía no permite autorizar el precio.');
  const view=reviewClientContent(e,candidate);
  const approval={review_id:r.id,review_version:r.version,include_price:includePrice,
    source_digest:await reviewDigest(r.sources),projection_digest:await reviewDigest(view)};
  const live=()=>currentEng()?.id===e.id&&currentOutputReview(currentEng())?.id===r.id&&
    currentOutputReview(currentEng()).status==='REVIEWED'&&
    JSON.stringify(view)===JSON.stringify(reviewClientContent(currentEng(),candidate));
  if(!live())throw Error('Las fuentes cambiaron. Revisa de nuevo el resultado.');
  await reviewOperation('approve',{...candidate,approval});
  if(!live())throw Error('El estudio cambió durante la aprobación. No se ha compartido ninguna vista.');
  const owner=currentEng();
  if(!advanceOutputReview(owner,includePrice,approval))throw Error('No se pudo confirmar la revisión.');
  approvedOutputReview(owner).authorizedView=frozenCopy(view);
  if(!saveState('Aprobación de resultados registrada'))throw Error('No se pudo guardar la revisión local. Comprueba el espacio disponible.');
}
async function checkReviewIntegrity(review){
  const [source,view]=await Promise.all([reviewDigest(review.sources),reviewDigest(review.authorizedView)]);
  if(source!==review.approval.source_digest||view!==review.approval.projection_digest)
    throw Error('La vista ha cambiado. Se conserva la revisión anterior.');
}
async function verifyReviewedOutput(e){
  const review=approvedOutputReview(e),view=buildResultsProjection(e);
  if(!view||!review?.approval)throw Error('Se necesita una aprobación vigente del consultor.');
  await checkReviewIntegrity(review);
  await reviewOperation('verify',review);
  const live=currentEng();
  if(live?.id!==e.id||approvedOutputReview(live)?.id!==review.id||
      JSON.stringify(buildResultsProjection(live))!==JSON.stringify(view))
    throw Error('El estudio cambió durante la comprobación. Vuelve a abrir los resultados.');
  return live;
}
// [AUNEA-FE-REVIEW-SYNC-606] END
