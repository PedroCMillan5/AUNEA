// [AUNEA-FE-ASIS-CONSULTANT-PAGES-812] START — Páginas de pasos, fricciones, riesgos e impacto, y enlace de formularios.
// FN-940246
function consultantStepsPage(){
  const e=currentEng();if(!e)return pageTop('Pasos','Abre primero un estudio.');
  // Before the client confirms the map, keep the existing editor and its confirmation contract.
  if(!activeSteps(e).length&&!processLayerState(e).map&&!processLayerState(e).map_at)return consultantLayerPage('Pasos','Añade, edita o elimina las actividades reales del proceso.',stepsEditor(e,activeSteps(e),activeFrictions(e)),'map','S04');
  return consultantStepsReviewPage(e);
}
// FN-940247
function consultantFrictionsPage(){
  const e=currentEng();return consultantLayerPage('Fricciones','Registra los problemas de los pasos y su evidencia.',frictionsEditor(e,activeSteps(e),activeFrictions(e)),'frictions','S05');
}
// FN-940248
function consultantRisksPage(){
  const e=currentEng();if(!e)return pageTop('Riesgos','Abre primero un estudio.');
  const risks=(e.risks||[]).map((r,i)=>({r,i})).filter(x=>x.r.status!=='SUPERSEDED');
  // [AUNEA-FE-RISKS-CONFIRM-109] START — Risk cards readonly only after integrity-confirmed signoff.
  const riskConfirmed=!!processLayerState(e).risks&&!(typeof processLayerIntegrityIssues==='function'&&processLayerIntegrityIssues(e,'risks').length);
  // [AUNEA-FE-RISKS-CONFIRM-109] END
  const steps=activeSteps(e),byStep=new Map(steps.map((step,i)=>[String(step.id),String(i+1)+'. '+String(step.step_name||'Paso')]));
  const frictions=activeFrictions(e);
  const approvalCount=steps.filter(x=>x.step_type==='ST05'||normalizeArray(x.decision_criteria).length).length;
  const summary='<div class="pg05-status pg05-status--review"><b>Contexto recuperado del AS-IS</b><div class="pg05-step-io"><span>'+steps.length+' pasos registrados</span><span>'+frictions.length+' fricciones registradas</span><span>'+approvalCount+' pasos de decisión o aprobación</span></div><small>Este resumen procede del mapa. Los riesgos individuales son los únicos registros editables de riesgo.</small></div>';
  const cards=risks.map(({r,i})=>{
    const missing=typeof riskIncompleteFields==='function'?riskIncompleteFields(r):[];
    const category=labelFrom('OS_RISK_CATEGORY',r.category)||r.category||'Pendiente';
    const fields=[
      ['Categoría',category],
      ['Pasos afectados',normalizeArray(r.step_ids).map(id=>byStep.get(String(id))||'Paso no disponible').join(' · ')||'Pendiente'],
      ['Probabilidad',r.likelihood_1_5?String(r.likelihood_1_5)+'/5':'Pendiente'],
      ['Consecuencia',r.impact_1_5?String(r.impact_1_5)+'/5':'Pendiente'],
      ['Reversibilidad',labelFrom('OS_REVERSIBILITY',r.reversibility)||r.reversibility||'Pendiente'],
      ['Controles actuales',typeof r.controls_present==='boolean'?(r.controls_present?'Sí':'No'):'Pendiente'],
      ['Sensibilidad',typeof r.sensitive_or_high_impact==='boolean'?(r.sensitive_or_high_impact?'Sí':'No'):'Pendiente'],
      ['Materialidad',typeof r.material_financial_or_compliance==='boolean'?(r.material_financial_or_compliance?'Sí':'No'):'Pendiente'],
      ['Criticidad',typeof r.critical_trigger==='boolean'?(r.critical_trigger?'Sí':'No'):'Pendiente']
    ];
    return '<article class="pg05-step-card risk-review-card"><div class="pg05-step-top"><span class="pg05-step-number">'+(i+1)+'</span><div class="pg05-step-heading"><b>'+esc(r.description||category)+'</b><span>'+esc(category)+' · '+esc(missing.length?'Pendiente de completar':'Completo')+'</span></div>'+(riskConfirmed?'':'<button type="button" class="btn btn-small btn-outline" data-edit-risk-index="'+i+'">Editar</button>')+'</div>'
      +'<div class="pg05-step-metrics"><span><small>Probabilidad</small>'+esc(r.likelihood_1_5?String(r.likelihood_1_5)+'/5':'Pendiente')+'</span><span><small>Consecuencia</small>'+esc(r.impact_1_5?String(r.impact_1_5)+'/5':'Pendiente')+'</span><span><small>Reversibilidad</small>'+esc(labelFrom('OS_REVERSIBILITY',r.reversibility)||r.reversibility||'Pendiente')+'</span></div>'
      +'<div class="pg05-step-io"><span><b>Pasos:</b> '+esc(normalizeArray(r.step_ids).map(id=>byStep.get(String(id))||'Paso no disponible').join(' · ')||'Pendiente')+'</span></div>'
      +'<details class="pg05-step-details"><summary>Ver detalle del riesgo</summary><dl class="pg05-step-facts">'+fields.map(([label,value])=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd></div>').join('')+'</dl>'
      +(missing.length?'<div class="field-help">Pendiente: '+esc(missing.join(' · '))+'</div>':'')
      +(riskConfirmed?'':'<div class="pg05-step-tools"><button type="button" class="btn btn-small btn-outline" data-edit-risk-index="'+i+'">Editar riesgo</button><button type="button" class="btn btn-small btn-danger" data-delete-risk-index="'+i+'">Eliminar riesgo</button></div>')+'</details></article>';
  }).join('');
  const content=section('1. Riesgos registrados','Revisa cada riesgo, despliega sus datos y edítalo en su ficha original.',
    summary+'<div class="pg05-step-list">'+(cards||'<div class="pg05-empty">No hay riesgos registrados.</div>')+'</div>',
    riskConfirmed?'': '<button type="button" class="btn btn-outline" id="reviewRiskCandidates">Revisar posibles riesgos</button><button type="button" class="btn btn-primary" id="addRisk" data-add-risk-global>Añadir riesgo</button>');
  return consultantLayerPage('Riesgos','Revisión de los riesgos vinculados al AS-IS.',content,'risks','S06',{questionsFirst:true});
}
// FN-940249
function consultantImpactPage(){
  const e=currentEng();return consultantLayerPage('Impacto','Consulta los datos existentes y añade sólo los costes o tiempos que falten.',economicBuilder(e),'impact','S07');
}

// FN-940250
function flowReview(e,steps,fr){return clientProcessView(e,steps,fr)}

const __auneaComplementaryBaseBindForms=bindForms;
bindForms=function(){
  __auneaComplementaryBaseBindForms();
  document.querySelectorAll('[data-confirm-as-is-suggestion]').forEach(button=>button.onclick=()=>{
    const e=currentEng(),fid=button.dataset.confirmAsIsSuggestion,value=button.dataset.suggestValue;
    if(!e||!['DF048','DF055'].includes(fid)||!value)return;
    const next=unique([...normalizeArray(e.answers?.[fid]),value]);
    setAnswer(fid,next);
    render();
  });
  document.querySelectorAll('[data-undo-as-is-suggestion]').forEach(button=>button.onclick=()=>{
    const e=currentEng(),fid=button.dataset.undoAsIsSuggestion,value=button.dataset.suggestValue;
    if(!e||!['DF048','DF055'].includes(fid)||!value)return;
    setAnswer(fid,normalizeArray(e.answers?.[fid]).filter(x=>String(x)!==String(value)));
    render();
  });
};
const __auneaPg05BindForms=bindForms;
bindForms=function(){
  __auneaPg05BindForms();
  // PG05 finding actions use the persistent delegated listener below.
  // Live selection changes write directly to the original ProcessStep.
  document.querySelectorAll('[data-v1-multi^="pg05_review_"]').forEach(input=>input.addEventListener('change',()=>{
    const e=currentEng(),fid=String(input.dataset.v1Multi).replace(/^pg05_review_/,'');if(!e)return;
    const source=normalizeArray(reusedValue(fid,e)).map(String);
    const selected=[...document.querySelectorAll('[data-v1-multi="pg05_review_'+fid+'"]:checked')].map(x=>x.value);
    const prevText=String(e.answerDetails?.[fid+'__global_review']?.otherText||'');
    const other=document.querySelector('[data-v1-other-toggle="pg05_review_'+fid+'"]');
    if(prevText.trim()&&other&&!selected.includes(other.value)){selected.push(other.value);other.checked=true;other.disabled=true;}
    const details=e.answerDetails||(e.answerDetails={});
    details[fid+'__global_review']={base:source,values:selected,otherText:details[fid+'__global_review']?.otherText||''};
    delete details[fid+'__derived_confirmation'];
    // Any revised PG05 map value requires explicit map reconfirmation before proceeding.
    if(typeof invalidateProcessLayersSafe==='function')invalidateProcessLayersSafe(e,'map');
    e.updatedAt=now();markDirty('Selección global revisada '+fid);
  }));
  document.querySelectorAll('[id^="pg05_other_DF"]').forEach(input=>input.addEventListener('input',()=>{
    const fid=input.id.replace(/^pg05_other_/,'');if(!['DF046','DF047','DF049','DF050'].includes(fid))return;
    const e=currentEng();if(!e)return;
    const key='pg05_review_'+fid,other=document.querySelector('[data-v1-other-toggle="'+key+'"]');
    if(other){other.checked=!!input.value.trim()||other.checked;other.disabled=!!input.value.trim();}
    const details=e.answerDetails||(e.answerDetails={});
    const source=normalizeArray(reusedValue(fid,e)).map(String);
    const selected=[...document.querySelectorAll('[data-v1-multi="'+key+'"]:checked')].map(x=>x.value);
    if(input.value.trim()&&other&&!selected.includes(other.value))selected.push(other.value);
    details[fid+'__global_review']={base:source,values:selected,otherText:input.value};
    delete details[fid+'__derived_confirmation'];
    if(typeof invalidateProcessLayersSafe==='function')invalidateProcessLayersSafe(e,'map');
    e.updatedAt=now();markDirty('Detalle Otro actualizado '+fid);
  }));
  document.querySelectorAll('[data-pg05-finding-editor]').forEach(el=>el.addEventListener('toggle',()=>{
    if(!el.isConnected)return; // Ignore deferred close events from DOM nodes replaced by render().
    const fid=el.getAttribute('data-pg05-finding-editor');
    if(el.open)__auneaPg05OpenFinding=fid;
    else if(__auneaPg05OpenFinding===fid)__auneaPg05OpenFinding='';
  }));
  const clientButton=document.getElementById('pg05GoToClientEditor');
  if(clientButton)clientButton.onclick=()=>openProcessEditorWindow();
  document.querySelectorAll('[data-pg05-step-detail]').forEach(panel=>panel.addEventListener('toggle',()=>{
    if(panel.open)__auneaPg05ExpandedStepId=panel.dataset.pg05StepDetail;
    else if(__auneaPg05ExpandedStepId===panel.dataset.pg05StepDetail)__auneaPg05ExpandedStepId='';
  }));
};
// Preserve selected step across an edit modal and rerender.
const __auneaNoReaskBindForms=bindForms;
bindForms=function(){
  __auneaNoReaskBindForms();
  document.querySelectorAll('[data-add-friction-step]').forEach(b=>b.onclick=ev=>{ev.preventDefault();ev.stopPropagation();openFrictionModal(null,[b.dataset.addFrictionStep])});
  document.querySelectorAll('[data-add-risk-step]').forEach(b=>b.onclick=ev=>{ev.preventDefault();ev.stopPropagation();addRisk([b.dataset.addRiskStep])});
  document.querySelectorAll('[data-add-economic-step]').forEach(b=>b.onclick=ev=>{ev.preventDefault();ev.stopPropagation();addEconomic([b.dataset.addEconomicStep])});
  document.querySelectorAll('[data-edit-step]').forEach(b=>b.onclick=ev=>{ev.preventDefault();ev.stopPropagation();__auneaPg05ExpandedStepId=b.dataset.editStep;openStepModal(b.dataset.editStep)});
  document.querySelectorAll('[data-delete-step]').forEach(b=>b.onclick=ev=>{ev.preventDefault();ev.stopPropagation();removeStepFromFlow(b.dataset.deleteStep)});
  document.querySelectorAll('[data-move-step-up]').forEach(b=>b.onclick=()=>moveStep(b.dataset.moveStepUp,-1));
  document.querySelectorAll('[data-move-step-down]').forEach(b=>b.onclick=()=>moveStep(b.dataset.moveStepDown,1));
  document.querySelectorAll('[data-fr-other-toggle]').forEach(el=>el.addEventListener('change',()=>{const targetId=el.dataset.frOtherToggle,wrap=document.querySelector(`[data-fr-other-wrap="${targetId}"]`);if(!wrap)return;wrap.style.display=el.checked?'':'none';if(!el.checked){const input=document.getElementById(targetId);if(input)input.value=''}}));
  document.querySelectorAll('[data-edit-friction]').forEach(b=>b.onclick=()=>{if(isProcessEditorWindow()){currentEng().processTab='fricciones';render()}openFrictionModal(b.dataset.editFriction)});
  const pTpl=document.getElementById('useProcessTemplate');if(pTpl)pTpl.onclick=openProcessTemplatePicker;
  const sTpl=document.getElementById('addStepTemplate');if(sTpl)sTpl.onclick=openStepTemplatePicker;
  const addClient=document.getElementById('addStepFromClient');if(addClient)addClient.onclick=()=>openStepModal();
  const addDecision=document.getElementById('addDecisionFromClient');if(addDecision)addDecision.onclick=addDecisionStep;
  document.querySelectorAll('[data-add-recommended-decision="DF020"]').forEach(b=>b.onclick=ev=>{ev.preventDefault();ev.stopPropagation();addDecisionStep()});
  const addMany=document.getElementById('addMultipleSteps');if(addMany)addMany.onclick=()=>addMultipleSteps();
  const reviewCandidates=document.getElementById('reviewPainCandidates');if(reviewCandidates)reviewCandidates.onclick=ev=>{ev.preventDefault();ev.stopPropagation();reviewPainCandidates()};
  const reviewRiskCandidatesBtn=document.getElementById('reviewRiskCandidates');if(reviewRiskCandidatesBtn)reviewRiskCandidatesBtn.onclick=ev=>{ev.preventDefault();ev.stopPropagation();reviewRiskCandidates()};
  const reviewEconomicCandidatesBtn=document.getElementById('reviewEconomicCandidates');if(reviewEconomicCandidatesBtn)reviewEconomicCandidatesBtn.onclick=ev=>{ev.preventDefault();ev.stopPropagation();reviewEconomicCandidates()};
  const addFriction=document.getElementById('addFriction');if(addFriction)addFriction.onclick=ev=>{ev.preventDefault();ev.stopPropagation();openFrictionModal()};
  // Global bottom actions are handled by delegated click binding below so they remain
  // functional after any client-layer re-render. Do not bind per-node onclick here.
  document.querySelectorAll('[data-edit-risk-index]').forEach(b=>b.onclick=()=>{if(isProcessEditorWindow()){currentEng().processTab='riesgos';render()}addRisk([],Number(b.dataset.editRiskIndex))});
  document.querySelectorAll('[data-delete-risk-index]').forEach(b=>b.onclick=()=>deleteRisk(Number(b.dataset.deleteRiskIndex)));
  document.querySelectorAll('[data-edit-economic-index]').forEach(b=>b.onclick=()=>{if(isProcessEditorWindow()){currentEng().processTab='impacto';render()}addEconomic([],Number(b.dataset.editEconomicIndex))});
  document.querySelectorAll('[data-fix-economic-scope]').forEach(b=>b.onclick=ev=>{ev.preventDefault();ev.stopPropagation();addEconomic([b.dataset.fixEconomicStep],Number(b.dataset.fixEconomicScope),true)});
  document.querySelectorAll('[data-delete-economic-index]').forEach(b=>b.onclick=()=>deleteEconomic(Number(b.dataset.deleteEconomicIndex)));
  const share=document.getElementById('openSessionDisplayFromProcess');if(share)share.onclick=()=>openProcessEditorWindow();
  const closeClient=document.getElementById('closeClientProcessEditor');if(closeClient)closeClient.onclick=()=>closeProcessEditorWindow();
  const finishClient=document.getElementById('saveAndCloseClientProcessEditor');if(finishClient)finishClient.onclick=()=>{if(typeof persistRecoverySnapshot==='function'&&!persistRecoverySnapshot('guardar y salir de vista con cliente'))return toast('No se pudo guardar la sesión. Revisa la persistencia antes de salir.');closeProcessEditorWindow();};
  document.querySelectorAll('[data-risk-approval-prefill]').forEach(b=>b.onclick=()=>{
    const e=currentEng();if(!e)return;
    const approvals=activeSteps(e).filter(s=>s.step_type==='ST05'||normalizeArray(s.decision_criteria).length);
    if(!approvals.length)return;
    const selected=normalizeArray(e.answers?.DF075);
    if(!selected.includes('FINAL_DECISION'))setAnswer('DF075',[...selected,'FINAL_DECISION']);
    if(typeof invalidateProcessLayers==='function')invalidateProcessLayers(e,'risks');
    render();
  });
  document.querySelectorAll('[data-confirm-process-layer]').forEach(b=>b.onclick=()=>{
    if(b.dataset.undoConfirmedLayer==='1'){
      const e=currentEng();if(!e)return;
      if(typeof invalidateProcessLayers==='function')invalidateProcessLayers(e,b.dataset.confirmProcessLayer);
      e.updatedAt=now();markDirty('Confirmación de '+b.dataset.confirmProcessLayer+' deshecha');render();return;
    }
    confirmProcessLayer(({map:'cliente',frictions:'fricciones',risks:'riesgos',impact:'impacto'})[b.dataset.confirmProcessLayer]);
  });
  document.querySelectorAll('[data-add-after]').forEach(b=>b.onclick=e=>{e.stopPropagation();openStepModal(null,b.dataset.addAfter||null)});
  document.querySelectorAll('[data-drag-step]').forEach(el=>{el.ondragstart=ev=>{ev.dataTransfer?.setData('text/plain',el.dataset.dragStep)};el.ondragover=ev=>ev.preventDefault();el.ondrop=ev=>{ev.preventDefault();const source=ev.dataTransfer?.getData('text/plain');if(source)reorderStepBefore(source,el.dataset.dragStep)}});
  document.querySelectorAll('[data-graph-edit-route]').forEach(b=>b.onclick=ev=>{
    ev.preventDefault();ev.stopPropagation();openStepModal(b.dataset.graphEditRoute);
    const details=[...document.querySelectorAll('.step-group')].find(x=>x.querySelector('summary')?.textContent?.includes('D. Flujo'));
    if(details){details.open=true;const dest=document.getElementById(b.dataset.graphRouteKind==='no'?'step_exc_dest':'step_next');const target=dest?.closest('.canonical-aunea-select')||details;target.scrollIntoView?.({block:'nearest',behavior:'smooth'});const dropdown=target.querySelector?.('details.aunea-select');if(dropdown)dropdown.open=true;}
  });
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(drawProcessGraph);
  bindAsisTemporalBars();
    document.querySelectorAll('[data-validated-case]').forEach(b=>b.onclick=()=>instantiateValidatedCase(b.dataset.validatedCase));
};

// [AUNEA-FE-ASIS-CONSULTANT-PAGES-812] END
