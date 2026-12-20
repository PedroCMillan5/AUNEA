// [AUNEA-FE-STATE-ANSWERS-833] START — Respuestas, invalidación de derivados y cabecera de la sesión.
const REQUIRED_LEGEND_HTML='<div class="field-help required-legend">Los campos marcados con '+requiredMark()+' son obligatorios.</div>';
// FN-940440
function fmtDate(v){if(!v)return '—';try{return new Date(v).toLocaleString('es-ES',{dateStyle:'short',timeStyle:'short'})}catch{return v}}
// FN-940441
function formatDateEs(v){
  if(!v)return '—';
  try{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v);const d=m?new Date(Number(m[1]),Number(m[2])-1,Number(m[3])):new Date(v);return d.toLocaleDateString('es-ES',{day:'2-digit',month:'2-digit',year:'numeric'})}catch{return v}
}
// FN-940442
function currentEng(){
  return state.engagements.find(x=>x.id===state.activeEngagementId)||null}
// FN-940443
function companyById(id){
  return state.companies.find(x=>x.id===id)||null}
// FN-940444
function contactById(id){
  return state.contacts.find(x=>x.id===id)||null}
// FN-940445
function labelFrom(setId,value){
  const s=schema?.option_sets?.[setId];return s?.options?.find(o=>String(o.value)===String(value))?.label||value||'—'}
// FN-940446
function invalidateDerivedState(e,reason='Cambio en inputs del diagnóstico',sourceFieldId=null){
  if(!e)return false;
  const hadDerived=!!e.diagnosticOutput||(Array.isArray(e.scenarioResults)&&e.scenarioResults.length>0)||e.selectedScenario!=null;
  const fieldMap=schema?.engine_dependency_graph?.field_invalidation_map||{};
  const affected=sourceFieldId&&fieldMap[sourceFieldId]
    ? [...fieldMap[sourceFieldId]]
    : ['Pain','Economics','Risk','Recommendation','ProductPricing','ScenarioComparator','Deliverables'];
  // The official DiagnosticOutput is snapshot-bound, so it must not remain current after any upstream edit.
  // We nevertheless retain the exact dependency plan required by RULE_RECALC_INVALIDATION so backend
  // recomputation and internal review know what actually became stale instead of treating every engine equally.
  e.staleDerivedState={sourceFieldId:sourceFieldId||null,reason,affected,markedAt:now()};
  e.diagnosticOutput=null;e.scenarioResults=[];e.selectedScenario=null;e.selectedScenarioIndex=0;e.lastEngineRunAt=null;
  e.lastEngineSnapshotVersion=null;
  if(hadDerived)audit(`Resultados derivados invalidados: ${reason} · STALE: ${affected.join(' → ')}`);
  return hadDerived;
}
// FN-940447
function refreshPendingFieldVisual(fid,e=currentEng()){
  if(typeof document==='undefined'||!fid||!e)return;
  const base=(String(fid).match(/^(DF\d{3})/)||[])[1]||String(fid);
  const host=document.querySelector(`.field[data-field="${base}"]`);
  if(!host||!host.classList?.contains('field-pending'))return;
  const field=(schema?.fields||[]).find(f=>f.Field_ID===base);
  if(!field)return;
  const value=typeof effectiveValue==='function'?effectiveValue(field,e):e.answers?.[base];
  const present=typeof canonicalFieldValuePresent==='function'
    ?canonicalFieldValuePresent(field,value,e)
    :(typeof valuePresent==='function'?valuePresent(value):value!==undefined&&value!==null&&value!=='');
  const issue=typeof canonicalFieldValidationIssue==='function'?canonicalFieldValidationIssue(field,value,e):'';
  const integrity=typeof canonicalFieldIntegrityIssues==='function'
    ?canonicalFieldIntegrityIssues(e).some(x=>x.id===base||x.fieldId===base)
    :false;
  if(present&&!issue&&!integrity)host.classList.remove('field-pending');
}
// FN-940448
function setAnswer(fid,value){
  // Map confirmation validates ProcessStep topology and the client-reviewed flow. DF046–DF055
  // are process-level projections/findings reviewed afterwards in Console; their capture is
  // not a new edit of the ProcessStep owner (DEC-050/065). Final PG09 snapshots still go stale.
  function invalidateAsisForCanonicalAnswer(e,fid){
    if(!e||fid==='DF093')return;
    const f=(schema?.fields||[]).find(x=>x.Field_ID===fid);
    const stage=String(f?.Stage_ID||'');
    const hasLayer=Object.values(e.layerConfirmations||{}).some(v=>v===true);
    if(stage==='S09'){
      if(e.confirmedAsIs&&typeof invalidateAsIsClosure==='function')
        invalidateAsIsClosure(e,'dato del cierre '+fid+' modificado');
      return;
    }
    const complementary=stage==='S04'&&/^DF0(?:4[6-9]|5[0-5])$/.test(fid);
    if(complementary){
      // Explicitly invalidate any sealed handoff, never silently change a confirmed snapshot.
      // Unchanged ProcessSteps and client layer confirmations remain valid.
      if(e.confirmedAsIs&&typeof invalidateAsIsClosure==='function')
        invalidateAsIsClosure(e,'dato complementario '+fid+' modificado');
      return;
    }
    if((e.confirmedAsIs||hasLayer)&&typeof invalidateProcessLayers==='function')
      invalidateProcessLayers(e,'map');
  }
  const e=currentEng();if(!e)return;
  const detailMatch=String(fid||'').match(/^(DF\d{3})__(step|steps)$/);
  if(detailMatch){
    const parentFid=detailMatch[1],details=e.answerDetails||(e.answerDetails={});
    if(JSON.stringify(details[fid])===JSON.stringify(value))return;
    invalidateAsisForCanonicalAnswer(e,parentFid);
    details[fid]=value;e.updatedAt=now();
    if(typeof advanceEngagementTo==='function')advanceEngagementTo(e,'Sesión 1','captura vinculada a paso');
    invalidateDerivedState(e,`detalle ${fid} actualizado`,parentFid);markDirty(`Detalle ${fid} actualizado`);if(typeof refreshCaptureProgress==='function')refreshCaptureProgress();if(typeof refreshPendingFieldVisual==='function')refreshPendingFieldVisual(parentFid,e);
    return;
  }
  // A repeated render/change event is not a new capture version and must not reopen PG09.
  if(JSON.stringify(e.answers?.[fid])===JSON.stringify(value))return;
  // Invalidate the exact owner-dependent confirmation, not the client map when the
  // consultant is only classifying supplementary findings from that already-reviewed map.
  invalidateAsisForCanonicalAnswer(e,fid);
  __auneaPendingFieldId=fid;
  e.answers[fid]=value;e.updatedAt=now();
  // A reused value corrected here must reach its owner, not become a second copy (DEC-050). The
  // engagement still keeps the snapshot of the value it used. Guarded because the No-Reask module
  // that owns the mapping loads after this one.
  if(typeof writeThroughToOwner==='function')writeThroughToOwner(fid,value,e);
  // Capturing an answer is what starts Sesión 1 — an action, not a screen being open. The helper is a
  // no-op unless the engagement is exactly one step behind, so this never skips or rewrites a state.
  if(typeof advanceEngagementTo==='function')advanceEngagementTo(e,'Sesión 1','primera captura de la sesión');
  invalidateDerivedState(e,`respuesta ${fid} actualizada`,fid);markDirty(`Respuesta ${fid} actualizada`);if(typeof refreshCaptureProgress==='function')refreshCaptureProgress();if(typeof refreshPendingFieldVisual==='function')refreshPendingFieldVisual(fid,e);
  // [AUNEA-FE-DEMAND-SLA-REFRESH-144] START — Display-only refresh after changing the owner fields.
  if((fid==='DF025'||fid==='DF026')&&typeof refreshS03ServiceTimeComparison==='function')refreshS03ServiceTimeComparison(e);
  if(fid==='DF026'&&typeof demandTargetTimeBlock==='function'){
    const host=document.querySelector('[data-demand-target-cycle]');
    if(host){const template=document.createElement('div');template.innerHTML=demandTargetTimeBlock(e);host.replaceWith(template.firstElementChild);bindDemandTargetCycle();}
  }
  // [AUNEA-FE-DEMAND-SLA-REFRESH-144] END
}
// FN-940449
function normalizeArray(v){if(Array.isArray(v))return v;if(v===null||v===undefined||v==='')return [];return [v]}

// Pages that belong to the 90-minute session. On these the top bar shows the private-console marker
// and the step progress instead of the CRM chrome (IMG90-00-02 / IMG90-01).
const SESSION_SURFACE_PAGES=new Set(['diagnostico','proceso','pasos','fricciones','riesgos','impacto']);
const CRM_SURFACE_PAGES=new Set(['inicio','empresas','contactos','interacciones','oportunidades','estudios','proyectos']);

// FN-940450
function stageList(){return (schema&&schema.flow)||[]}
// FN-940451
function contextualNav(){
  if(SESSION_SURFACE_PAGES.has(state.activePage))return SESSION_CONTEXT_NAV;
  const internal=INTERNAL_WORK_NAV.some(x=>x.length>1&&x[0]===state.activePage&&x!==HOME_NAV);
  return [...(internal?INTERNAL_WORK_NAV:CRM_NAV),...SYSTEM_NAV];
}
// FN-940452
function currentStageIndex(){
  const e=currentEng(),f=stageList();if(!e||!f.length)return -1;return f.findIndex(s=>s.Stage_ID===(e.stageId||'S01'))}
// AS-IS progress projection (owner block AUNEA-FE-SHELL-CONTEXT-090): display context only.
// DEC-065: AS-IS owns visual session pages 5–8; the stored stage may still be S08 (PG04).
// The header reads the surface stage; capture navigation and returnTo keep their original owners.
// FN-940453
function visibleSessionStageIndex(){
  const surfaceStage={proceso:'S04',pasos:'S04',fricciones:'S05',riesgos:'S06',impacto:'S07'}[state.activePage];
  if(!surfaceStage)return currentStageIndex();
  const index=stageList().findIndex(s=>s.Stage_ID===surfaceStage);
  return index>=0?index:currentStageIndex();
}
// End AS-IS progress projection.
// The stage clock is the cumulative window of the canonical per-stage minutes — derived from the flow,
// never a hardcoded schedule. Stage 1 of the shipped flow yields 00:00 – 06:00, as the references show.
// FN-940454
function stageWindow(i){
  const f=stageList();if(i<0||!f.length)return '';
  // Minutes:seconds elapsed within the session, as the references show it: a 6-minute first stage
  // reads 00:00 – 06:00, not 00:06.
  const mins=n=>`${String(n).padStart(2,'0')}:00`;
  let start=0;for(let k=0;k<i;k++)start+=Number(f[k].Minutos_objetivo)||0;
  return `${mins(start)} – ${mins(start+(Number(f[i].Minutos_objetivo)||0))}`;
}

// FN-940455
function updateHeader(){
  const e=currentEng(),c=e?companyById(e.companyId):null;
  const inSession=SESSION_SURFACE_PAGES.has(state.activePage)&&!!e;
  document.body.classList.toggle('shell-session',inSession);
  const crumb=document.getElementById('breadcrumb');
  if(crumb){
    // CRM surfaces are titled by where you are (IMG90-00-01 "CRM · Empresas"); session surfaces by the
    // session itself, with the open study identified in the rail rather than repeated in the top bar.
    const navLabel=(contextualNav().find(x=>x.length>1&&x[0]===state.activePage)||[])[2];
    crumb.textContent=inSession
      ? ''
      : CRM_SURFACE_PAGES.has(state.activePage)
        ? `CRM · ${navLabel||'Inicio'}`
        : (e?`${c?.name||'Empresa'} · ${e.title||e.processName||'Estudio'}`:'Cockpit de consultoría');
  }
  // The console marker is not decoration: it is the standing reminder that this surface is private and
  // is not what the client is looking at (DEC-048/049).
  const ctx=document.getElementById('topbarContext');
  if(ctx)ctx.innerHTML='';
  const sp=document.getElementById('stepProgress');
  if(sp){
    const flow=stageList(),i=visibleSessionStageIndex();
    sp.innerHTML=(inSession&&flow.length&&i>=0)
      ? `<div class="step-progress"><small>Paso ${i+1} de ${flow.length}</small><div class="step-dots">${flow.map((_,k)=>`<i class="${k<i?'on':k===i?'now':''}"></i>`).join('')}</div></div>`
        +`<span class="stage-clock">◷ ${stageWindow(i)}</span>`
      : '';
  }
  const ss=document.getElementById('saveState');if(ss)ss.textContent=saveStateFailure?'Error al guardar':state.dirty?'Cambios sin guardar':(typeof studySync!=='undefined'&&studySync.summary(e?.id))||'Guardado local';
  if(typeof refreshFieldSaveIcons==='function')refreshFieldSaveIcons();
  const bb=document.getElementById('backendBadge');if(bb){bb.className=`backend-badge ${state.backendOnline?'online':'offline'}`;bb.innerHTML=`<span></span>${state.backendOnline?`Backend ${esc(state.backendVersion||'online')}`:'Backend no conectado'}`}
  renderRailHead();
}

// [AUNEA-FE-STATE-ANSWERS-833] END
