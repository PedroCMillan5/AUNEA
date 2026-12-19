// [AUNEA-FE-PROC-LIFECYCLE-030] START — Trazabilidad y confirmación AS-IS
// PURPOSE: Own lifecycle-only actions for Process Steps/Friction records and AS-IS confirmation, separate from editors and engine adapters.
// SOURCE: Process/Friction Models; DEC-033/040.
// INPUTS: current Engagement, step/friction ids and explicit consultant confirmation.
// OUTPUTS: SUPERSEDED lifecycle state and AS-IS confirmation state.
// SIDE_EFFECTS: engagement state mutation, audit/dirty state and DOM re-render.
// CHANGE_RISK: HIGH.
// FN-940111
function processLayerConfirmations(e){
  if(!e.layerConfirmations)e.layerConfirmations={map:false,frictions:false,risks:false,impact:false};
  return e.layerConfirmations;
}
// FN-940110
function processLayerKey(tab){return tab==='fricciones'?'frictions':tab==='riesgos'?'risks':tab==='impacto'?'impact':'map'}
// FN-940109
function allProcessLayersConfirmed(e){const x=processLayerConfirmations(e);return !!(x.map&&x.frictions&&x.risks&&x.impact)}
// FN-940132
function invalidateProcessLayers(e,from='map'){
  const x=processLayerConfirmations(e),order=['map','frictions','risks','impact'],i=Math.max(0,order.indexOf(from));
  order.slice(i).forEach(k=>x[k]=false);
  e.confirmedAsIs=false;e.answers.DF093='';e.asIsConfirmedAt=null;e.confirmedSnapshot=null;
  // Keep immutable snapshot history, but invalidate all outputs derived from the superseded confirmation.
  if(typeof invalidateDerivedState==='function')invalidateDerivedState(e,'cambio en capa AS-IS: '+from);
}
// FN-940131
function confirmProcessLayer(tab){
  // La ventana compartida nunca firma las capas: sólo captura y navega.
  if(typeof isProcessEditorWindow==='function'&&isProcessEditorWindow())return false;
  if(typeof guardAsisMutation==='function'&&guardAsisMutation())return;
  const e=currentEng();if(!e)return;
  const key=processLayerKey(tab);
  if(key==='map'){
    const start=e.answers?.DF014,finish=e.answers?.DF015,hasActive=(e.processSteps||[]).some(x=>x.status!=='SUPERSEDED');
    if((!start||!finish)&&!hasActive)return toast('Define los límites inicial y final o añade al menos un paso antes de confirmar el mapa.');
  }
  const integrity=processLayerIntegrityIssues(e,key);
  if(key==='map'&&typeof pg05PendingReviewIssues==='function')for(const message of pg05PendingReviewIssues(e))integrity.push({message});
  if(integrity.length)return toast('No se puede confirmar: '+integrity[0].message),false;
  // [AUNEA-FE-ASIS-SCOPE-079] Review before map sign-off, version-bound and auditable.
  const oldScopeReview=e.answerDetails?.DF011__scope_map_review;
  const oldScopeAudit=typeof state!=='undefined'&&Array.isArray(state.audit)?[...state.audit]:null;
  let scopeReviewWasChanged=false;
  if(key==='map'){
    const signals=processScopeReviewSignals(e);
    if(signals.length){
      const steps=activeSteps(e);
      const message=[
        'REVISIÓN DEL ALCANCE ANTES DE CONFIRMAR EL MAPA',
        'Proceso declarado: '+String(e.answers?.DF011||'—'),
        'Comienza: '+String(e.answers?.DF014||'—'),
        'Termina: '+String(e.answers?.DF015||'—'),
        'Primer paso: '+String(steps[0]?.step_name||'—'),
        'Último paso: '+String(steps[steps.length-1]?.step_name||'—'),
        '',...signals.map(x=>'ALERTA: '+x.message),
        '', '¿Has comprobado expresamente que el alcance y TODOS los pasos describen el mismo proceso?',
        'Cancelar: vuelve a Alcance o al Mapa y corrige la información.',
        'Aceptar: confirma la revisión humana y registra la versión exacta revisada.'
      ].join('\n');
      if(typeof confirm!=='function'||!confirm(message))return false;
      const details=e.answerDetails||(e.answerDetails={});
      details.DF011__scope_map_review={fingerprint:processScopeReviewFingerprint(e),
        at:typeof now==='function'?now():null,signals:signals.map(x=>x.code)};
      scopeReviewWasChanged=true;
      if(typeof audit==='function')audit('Revisión explícita de coherencia Alcance/Mapa: '+signals.map(x=>x.code).join(', '));
    }
  }
  const x=processLayerConfirmations(e);
  const before={
    layers:{...x},confirmedAsIs:e.confirmedAsIs,df093:e.answers?.DF093,
    asIsConfirmedAt:e.asIsConfirmedAt,confirmedSnapshot:e.confirmedSnapshot,dirty:state.dirty
  };
  x[key]=true;x[key+'_at']=now();
  const all=allProcessLayersConfirmed(e);
  if(all){
    // Layer validation only unlocks PG09; its final snapshot requires a separate action.
    e.confirmedAsIs=false;e.answers.DF093='';e.asIsConfirmedAt=null;e.confirmedSnapshot=null;
  }
  markDirty(all?'Capas AS-IS confirmadas · cierre final pendiente en PG09':`Capa ${key} confirmada`);
  // A client acknowledgement is a durable event. Never display success if this tab
  // could not persist the shared Engagement due to a second-editor conflict.
  if(typeof persistRecoverySnapshot==='function'&&!persistRecoverySnapshot('confirmación capa '+key)){
    Object.keys(x).forEach(k=>delete x[k]);Object.assign(x,before.layers);
    e.confirmedAsIs=before.confirmedAsIs;
    if(before.df093===undefined)delete e.answers.DF093;else e.answers.DF093=before.df093;
    e.asIsConfirmedAt=before.asIsConfirmedAt;e.confirmedSnapshot=before.confirmedSnapshot;
    if(scopeReviewWasChanged){
      if(oldScopeReview===undefined)delete e.answerDetails.DF011__scope_map_review;
      else e.answerDetails.DF011__scope_map_review=oldScopeReview;
      if(oldScopeAudit)state.audit=oldScopeAudit;
    }
    state.dirty=before.dirty;
    toast('La confirmación no se ha guardado. Revisa la sincronización de la otra pestaña antes de continuar.');
    render();return false;
  }
  toast(all
    ?'Mapa, fricciones, riesgos e impacto confirmados. Continúa a Validación y cierre para generar el snapshot.'
    :'Capa confirmada y guardada. Puedes continuar con la siguiente.');
  render();
  return true;
}
// FN-940130
function confirmAsIs(){confirmProcessLayer(currentEng()?.processTab||'cliente')}
// FN-940129
function invalidateAsIsClosure(e,reason='cambio en cierre de sesión'){
  if(!e||!e.confirmedAsIs)return false;
  e.confirmedAsIs=false;e.answers.DF093='';e.asIsConfirmedAt=null;e.confirmedSnapshot=null;
  if(typeof invalidateDerivedState==='function')invalidateDerivedState(e,reason);
  return true;
}
// FN-940128
function confirmClosingAsIs(){
  if(typeof guardAsisMutation==='function'&&guardAsisMutation())return;
  const e=currentEng();if(!e)return;
  if(e.confirmedAsIs&&typeof confirmedSnapshot==='function'&&confirmedSnapshot(e))return true;
  const pending=['map','frictions','risks','impact'].filter(k=>!processLayerConfirmations(e)[k]);
  if(pending.length)return toast('Completa la confirmación de las cuatro capas AS-IS antes del cierre.'),false;
  const integrity=captureIntegrityIssues(e);
  if(integrity.length)return toast('No se puede cerrar el AS-IS: '+integrity[0].message),false;
  const review=preCloseConsistencyReview(e);
  if(review.blockers.length)return toast('No se puede cerrar el AS-IS: '+review.blockers[0].message),false;
  // PG09 is a transactional boundary: if durable persistence fails, neither the final confirmation,
  // the sealed handoff snapshot nor the lifecycle transition may remain active only in memory.
  const before={
    confirmedAsIs:e.confirmedAsIs,
    df093:e.answers?.DF093,
    asIsConfirmedAt:e.asIsConfirmedAt??null,
    confirmedSnapshot:e.confirmedSnapshot??null,
    status:e.status,
    lifecycleLog:[...(e.lifecycleLog||[])],
    confirmedSnapshots:[...(e.confirmedSnapshots||[])],
    dirty:state.dirty,
    audit:[...(state.audit||[])]
  };
  const ts=now();e.confirmedAsIs=true;e.answers.DF093='YES';e.asIsConfirmedAt=ts;
  const sealed=typeof sealConfirmedSnapshot==='function'?sealConfirmedSnapshot(e,'confirmación final S09 del AS-IS enriquecido'):null;
  markDirty(sealed?`AS-IS confirmado en cierre · snapshot v${sealed.version}`:'AS-IS confirmado en cierre');
  // Do not rely only on the delayed autosave installed by persistence.js.
  if(typeof persistRecoverySnapshot==='function'&&!persistRecoverySnapshot('cierre S09 confirmado')){
    e.confirmedAsIs=before.confirmedAsIs;
    if(before.df093===undefined)delete e.answers.DF093;else e.answers.DF093=before.df093;
    e.asIsConfirmedAt=before.asIsConfirmedAt;
    e.confirmedSnapshot=before.confirmedSnapshot;
    e.status=before.status;
    e.lifecycleLog=before.lifecycleLog;
    e.confirmedSnapshots=before.confirmedSnapshots;
    state.dirty=before.dirty;
    state.audit=before.audit;
    toast('No se ha cerrado el AS-IS: el snapshot no ha podido persistirse por un conflicto de edición. Revisa la otra ventana antes de continuar.');
    render();
    return false;
  }
  if(sealed&&state.backendOnline)syncConfirmedCapture(currentEng());
  toast(review.reviews.length?'AS-IS confirmado. Quedan observaciones no bloqueantes registradas para Trabajo interno.':'AS-IS completo confirmado y snapshot sellado.');
  render();
  return true;
}

// [AUNEA-FE-PROC-LIFECYCLE-030] END
