// [AUNEA-FE-PG11-AI-STEP-APPLY-230] START — source-linked,
 // field-selected manual application with explicit review and persistent audit.
 // No new route or automatic technical/client approval.
// SOURCE: DEC-050/052/055; PG11 CANONICAL; existing reviewer and human decisions.
// [AUNEA-FE-PG11-KEEP-FIELD-270] START — Explicit, versioned KEEP decision.
// It records intent without changing the canonical editable value.
// FN-940082
function tobeKeepAiReviewedField(e,sourceId,key){
  if(!e||state.activePage!=='tobe')return false;
  const p=latestTobe(e),item=p?.items?.find(x=>String(x.sourceStepId)===String(sourceId)),
    valid=TOBE_AI_REVIEW_FIELDS.some(x=>x[1]===key);
  if(!tobeEditable(p)||!item||!valid)
    return toast('No se puede conservar este campo en el borrador actual.'),false;
  // KEEP is a consultant-owned choice even if IA is historical or incomplete.
  // This never approves or imports a historical AI proposal.
  if(!saveTobeFromDom(e)||!saveState('Guardar valor manual antes de mantener'))
    return toast('El valor actual no pudo guardarse.'),false;
  const live=currentEng(),draft=latestTobe(live),
    prior=JSON.parse(JSON.stringify(draft.aiDraft?.applyHistory||[]));
  if(!draft.aiDraft)draft.aiDraft={};
  draft.aiDraft.applyHistory=[...prior,{
    sourceStepId:String(sourceId),fields:[key],action:'KEEP',
    decision:'KEEP_VALUE',proposalFingerprint:tobeCandidateFingerprint(draft),
    appliedAt:now()
  }].slice(-100);
  markDirty('PG11: mantener valor '+key);
  if(!saveState('Guardar elección de mantener valor')){
    draft.aiDraft.applyHistory=prior;
    return toast('No se guardó la elección. El valor anterior se conserva.'),false;
  }
  const last=(latestTobe(currentEng())?.aiDraft?.applyHistory||[]).slice(-1)[0];
  if(last?.action!=='KEEP'||last.sourceStepId!==String(sourceId)||last.fields?.[0]!==key)
    return toast('No se ha podido verificar la decisión guardada.'),false;
  render();
  toast('Se mantiene tu valor TO-BE. No se ha aplicado la IA.');
  return true;
}
// [AUNEA-FE-PG11-KEEP-FIELD-270] END
// FN-940081
function tobeApplyAiReviewedFields(e,sourceId,keys){
  if(!e||state.activePage!=='tobe')return false;
  const draft=latestTobe(e),first=tobeAiReviewDiff(e,draft,sourceId),
    wanted=new Set((keys||[]).map(String));
  if(first.issue)return toast(first.issue),false;
  if(!wanted.size)return toast('Selecciona primero los campos que quieres trasladar.'),false;
  if([...wanted].some(k=>!first.fields.some(x=>x.key===k)))
    return toast('La selección ya no coincide con la propuesta IA vigente.'),false;
  // Save all the consultant's pending edits before applying anything from the IA.
  if(!saveTobeFromDom(e)||!saveState('Guardar diseño antes de aplicar selección IA'))
    return toast('No se guardó el diseño manual; no se aplicó ningún cambio IA.'),false;
  const live=currentEng(),p=latestTobe(live),fresh=tobeAiReviewDiff(live,p,sourceId);
  if(fresh.issue||[...wanted].some(k=>!fresh.fields.some(x=>x.key===k)))
    return toast(fresh.issue||'El contenido ha cambiado. Revisa nuevamente los campos.'),false;
  const item=p.items.find(x=>String(x.sourceStepId)===String(sourceId)),
    previous=JSON.parse(JSON.stringify(item)),
    oldHistory=JSON.parse(JSON.stringify(p.aiDraft?.applyHistory||[])),
    chosen=fresh.fields.filter(x=>wanted.has(x.key));
  for(const field of chosen)item[field.key]=Array.isArray(field.value)?
    [...field.value]:field.value;
  // Audit metadata belongs to this versioned proposal, not to a second business owner.
  p.aiDraft.applyHistory=[...oldHistory,{
    sourceStepId:String(sourceId),fields:chosen.map(x=>x.key),action:'APPLY',
    decision:fresh.decision,proposalFingerprint:tobeCandidateFingerprint(p),
    previousValues:Object.fromEntries(chosen.map(field=>[field.key,previous[field.key]??null])),
    appliedValues:Object.fromEntries(chosen.map(field=>[field.key,JSON.parse(JSON.stringify(field.value))])),
    sourceRefs:[...(internalAiSavedDraft(live)?.items?.find(x=>String(x.source_step_id)===String(sourceId))?.source_refs||[])],
    appliedAt:now()
  }].slice(-100);
  p.updatedAt=now();markDirty('PG11: campos IA seleccionados por el consultor');
  if(!saveState('Guardar cambios IA autorizados en '+sourceId)){
    Object.assign(item,previous);p.aiDraft.applyHistory=oldHistory;
    markDirty('PG11: cambios IA pendientes de persistencia');
    return toast('No se guardaron los cambios. El diseño anterior se conserva en memoria.'),false;
  }
  const stored=latestTobe(currentEng())?.items.find(x=>String(x.sourceStepId)===String(sourceId));
  if(!stored||chosen.some(x=>JSON.stringify(stored[x.key])!==JSON.stringify(x.value))){
    toast('No se verificó la persistencia; no marques esta versión como revisada.');
    return false;
  }
  render();
  if(typeof requestAnimationFrame==='function')
    requestAnimationFrame(()=>document.getElementById('tobeStepDesign')?.
      scrollIntoView({behavior:'smooth',block:'start'}));
  toast('Aplicados '+chosen.length+' campos autorizados. Revisa el diseño y las rutas; el TO-BE no queda aprobado.');
  return true;
}
// [AUNEA-FE-PG11-AI-STEP-APPLY-230] END
