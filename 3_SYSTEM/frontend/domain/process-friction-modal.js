// [AUNEA-FE-PROC-FRICTION-MODAL-806] START — Modal de fricción, revisión de candidatas y operaciones sobre el flujo.
let __auneaPainCandidates=[];
// FN-940205
async function reviewPainCandidates(){
  const e=currentEng();if(!e||typeof fetchPainCandidates!=='function')return toast('La revisión de señales no está disponible.');
  try{
    const r=await fetchPainCandidates(e),steps=activeSteps(e);
    const grouped=new Map();
    normalizeArray(r?.candidates).forEach(x=>{
      const key=String(x.pain_id||'');
      if(!key)return;
      const current=grouped.get(key)||{...x,step_ids:[],review_questions:[],source_signals:[],_candidate_ids:[]};
      mergeReviewCandidateEvidence(current,x);
      if(!current.rationale)current.rationale=x.rationale||'';
      grouped.set(key,current);
    });
    // [AUNEA-FE-PAIN-CANDIDATE-RECONCILE-114] START — Conservative, explainable review; never auto-confirm.
    const existing=activeFrictions(e);
    __auneaPainCandidates=[...grouped.values()].map(candidate=>{
      const ids=normalizeArray(candidate.step_ids).map(String),matches=existing.map(fr=>{
        const actual=normalizeArray(fr.affected_steps).map(String),shared=ids.filter(id=>actual.includes(id));
        const pain=String(fr.derived_pain_id||painForFriction(fr.friction_type)||'');
        const sameType=pain!==''&&pain===String(candidate.pain_id);
        return {fr,shared,sameType,exactSteps:ids.length>0&&ids.length===actual.length&&ids.every(id=>actual.includes(id))};
      }).filter(x=>x.shared.length);
      const exact=matches.filter(x=>x.sameType&&x.exactSteps),partial=matches.filter(x=>x.sameType&&!x.exactSteps);
      const status=exact.length?'Mismo tipo y pasos; verificar si es el mismo problema':partial.length?'Mismo tipo, pero solo parte de los pasos coincide':matches.length?'No se ha encontrado el mismo tipo de fricción':'No hay una fricción equivalente identificada';
      const related=(exact.length?exact:partial.length?partial:[]).map(x=>String(x.fr.client_label||x.fr.id));
      return {...candidate,_review_status:status,_related_frictions:related};
    });
    // [AUNEA-FE-PAIN-CANDIDATE-RECONCILE-114] END
    const body=__auneaPainCandidates.length
      ?'<div class="notice info pain-review-intro"><b>Antes de registrar otra fricción</b><p>Estas señales proceden del proceso. Comprueba si el problema ya existe; ninguna sugerencia se registra automáticamente.</p></div><div class="result-list">'
        +__auneaPainCandidates.map((x,i)=>{
          const stepNames=normalizeArray(x.step_ids).map(id=>steps.find(s=>s.id===id)?.step_name||'').filter(Boolean);
          const questions=normalizeArray(x.review_questions).filter(Boolean);
          const overlaps=normalizeArray(x._related_frictions);
          const status=String(x._review_status||'Pendiente de revisar');
          return '<div class="result-item pain-review-card"><div class="result-item-head"><div><b>'+esc(labelFrom('OS_FRICTION_TYPE',x.pain_id)||'Posible fricción')+'</b>'
            +'<p class="candidate-card-subtitle">'+esc(x.rationale||'Posible problema detectado en el proceso.')+'</p>'
            +'<div class="candidate-review-summary"><b>Lo que sabemos</b><p>'+esc(status)+'.'+(overlaps.length?' Fricciones que conviene revisar: '+overlaps.map(esc).join(' · ')+'.':'')+'</p><b>Qué falta comprobar</b><p>Si se trata del mismo problema ya registrado o de uno distinto. No se añadirá ninguna fricción sin confirmación.</p></div>'
            +(stepNames.length?'<p><b>Pasos relacionados:</b> '+stepNames.map(esc).join(' · ')+'</p>':'')
            +(questions.length?'<p class="candidate-key-question"><b>Pregunta clave:</b> '+esc(questions[0])+'</p>':'')
            +'</div><div class="result-actions"><button type="button" class="btn btn-small btn-primary" data-review-pain-candidate="'+i+'">Revisar con el cliente</button></div></div></div>';
        }).join('')+'</div>'
      :'<div class="empty"><h2>No hay nuevas señales que revisar</h2><p>Con la información disponible no se ha detectado ninguna posible fricción adicional.</p></div>';
    openModal('Fricciones que conviene revisar',body,closeModal,'Cerrar');
    document.querySelectorAll('[data-review-pain-candidate]').forEach(b=>b.onclick=()=>{const x=__auneaPainCandidates[Number(b.dataset.reviewPainCandidate)];if(x){closeModal();openFrictionModal(null,x.step_ids,x)}});
  }catch(err){toast('No se pudieron revisar las señales del mapa: '+String(err?.message||err))}
}
// FN-940206
function openFrictionModal(frId=null,preselectedSteps=[],candidate=null){
  if(typeof guardAsisMutation==='function'&&guardAsisMutation())return;
  const e=currentEng();if(!activeSteps(e).length)return toast('Añade al menos un paso antes de registrar una fricción.');const existing=frId?e.frictions.find(x=>x.id===frId):null;const candidateSteps=normalizeArray(candidate?.step_ids||preselectedSteps).filter(Boolean),candidateType=String(candidate?.pain_id||'');const f=frictionMeta(existing?structuredClone(existing):{id:id('FRI'),status:'ACTIVE',affected_steps:candidateSteps,friction_type:candidateType,cause:[],non_time_impact:[],workaround:[],evidence_ids:[],evidence_type:'',frequency:{},active_time_loss:{},wait_time_loss:{},direct_loss:{}});
  const types=fieldOptions('OS_FRICTION_TYPE'),causes=fieldOptions('OS_FRICTION_CAUSE'),impacts=fieldOptions('OS_SCALE_1_5'),nonTime=fieldOptions('OS_NON_TIME_IMPACT'),work=fieldOptions('OS_WORKAROUND'),evid=fieldOptions('OS_EVIDENCE_TYPE');
  // Layer 1/2 progressive disclosure: tipo/pasos/señal/contexto-impacto are what a consultant needs to
  // register a friction on the spot; causa/workaround/evidencia/resto stay available but collapsed.
  // Same field ids, same save logic — presentation-only, never a Friction Model change.
  const candidateNotice=!existing&&candidate?'<div class="notice info pain-candidate-prefill"><b>Señal detectada en el mapa — pendiente de confirmar</b><p>'+esc(candidate.rationale||'')+'</p>'+(normalizeArray(candidate.review_questions).length?'<div class="field-help"><b>Comprueba antes de guardar:</b><br>'+normalizeArray(candidate.review_questions).map(q=>'• '+esc(q)).join('<br>')+'</div>':'')+'<p class="field-help">AUNEA sólo ha preseleccionado el tipo y los pasos. Confirma la señal observable y completa causa/evidencia cuando estén disponibles; guardar esta ficha es la confirmación humana de la fricción.</p></div>':'';
  const body=`<div class="step-groups process-modal-form friction-modal-form">${candidateNotice}
  <details class="step-group" open><summary>Fricción</summary><div class="form-grid">
  <div class="field full"><label>Tipo de fricción ${requiredMark()}</label>${auneaDropdownControl('fr_type',[{value:'',label:'Selecciona…'},...types],f.friction_type||'','Selecciona…')}<div class="field-help">Pain_ID se deriva internamente; el cliente no lo selecciona.</div></div>
  <div class="field full"><label>Pasos afectados ${requiredMark()}</label>${selectedHtml('fr_steps',activeSteps(e).map((s,i)=>({value:s.id,label:'Paso '+(i+1)+' — '+(s.step_name||s.id)})),f.affected_steps)}</div>
  <div class="field full"><label>¿Qué problema ocurre aquí? ${requiredMark()}</label><input id="fr_signal" value="${attr(f.observable_signal||'')}" placeholder="Hecho verificable, ej. casos >48h esperando aprobación"></div>
  <div class="field"><label>Frecuencia</label>${frictionNumberControl('fr_frequency',f.frequency)}</div>
  <div class="field"><label>Impacto percibido</label>${auneaDropdownControl('fr_impact',[{value:'',label:'—'},...impacts],f.impact||'','—')}</div>
  </div></details>
  <details class="step-group"><summary>Causa, solución provisional y evidencia</summary><div class="form-grid">
  <div class="field full"><label>Causa / condición</label>${selectedHtml('fr_causes',causes,f.cause,{detailId:'fr_cause_other',detailValue:f._details.cause||'',detailPlaceholder:'Especifica otra causa sólo al seleccionar Otro'})}<div class="field-help">Opcional: complétala sólo cuando exista evidencia suficiente. La fricción puede confirmarse antes que su causa.</div></div>
  <div class="field full"><label>Cómo se compensa hoy</label>${selectedHtml('fr_workaround',work,f.workaround,{detailId:'fr_workaround_other',detailValue:f._details.workaround||'',detailPlaceholder:'Especifica otro workaround sólo al seleccionar Otro'})}</div>
  <div class="field"><label>Tipo de evidencia principal <span class="internal-tag">interno</span></label>${auneaDropdownControl('fr_evidence_type',[{value:'',label:'Selecciona…'},...evid],f.evidence_type||'','Selecciona…')}</div>
  <div class="field"><label>Tiempo asociado a la fricción</label>${frictionNumberControl('fr_active',f.active_time_loss,'time')}</div>
  <div class="field full"><label>Relación con el tiempo del paso</label>${auneaDropdownControl('fr_time_mode',[{value:'',label:'Pendiente de clasificar'},{value:'INCLUDED',label:'Incluido: ya está contabilizado en el paso'},{value:'BREAKDOWN',label:'Desglose: explica una parte del retrabajo'},{value:'ADDITIONAL',label:'Adicional: trabajo no registrado en el paso'}],f.time_attribution?.mode||'','Selecciona relación…')}<div class="field-help">Sólo Adicional podrá incrementar el esfuerzo total tras validar frecuencia y evidencia. Incluido y Desglose no se suman.</div></div>
  <div class="field full"><label>Paso responsable del tiempo</label>${auneaDropdownControl('fr_time_owner',[{value:'',label:'Selecciona un paso afectado…'},...activeSteps(e).map((s,i)=>({value:s.id,label:'Paso '+(i+1)+' — '+(s.step_name||s.id)}))],f.time_attribution?.step_id||'','Selecciona paso…')}<div class="field-help">Sólo se muestran como elegibles los pasos marcados arriba como afectados. Una fricción puede afectar a varios pasos, pero su tiempo sólo tiene un propietario para evitar multiplicarlo.</div></div>
  <div class="field"><label>Espera / retraso atribuible</label>${frictionNumberControl('fr_wait',f.wait_time_loss,'time')}</div>
  <div class="field"><label>Pérdida monetaria directa</label>${frictionNumberControl('fr_direct',f.direct_loss,'money')}</div>
  <div class="field full"><label>Otros impactos</label>${selectedHtml('fr_non_time',nonTime,f.non_time_impact,{detailId:'fr_non_time_other',detailValue:f._details.non_time||'',detailPlaceholder:'Especifica el otro impacto'})}</div>
  <div class="field"><label>Prioridad cliente (cierre)</label>${auneaDropdownControl('fr_priority',[{value:'',label:'Sin priorizar'},{value:'1',label:'1 — Prioridad principal'},{value:'2',label:'2 — Segunda prioridad'},{value:'3',label:'3 — Tercera prioridad'}],f.priority_client?String(f.priority_client):'','Sin priorizar')}<div class="field-help">Ranking de cierre; top 3 recomendado por el modelo canónico.</div></div>
  <div class="field full"><label>Cómo lo describe el cliente</label><input id="fr_label" maxlength="160" value="${attr(f.client_label||'')}" placeholder="Opcional"></div>
  <div class="field full"><label>Nota excepcional</label><input id="fr_notes" maxlength="200" value="${attr(f.notes||'')}" placeholder="Sólo si los campos estructurados no bastan"></div>
  </div></details>
  </div>`;
  openModal(existing?'Editar fricción':'Añadir fricción',body,()=>{const collect=k=>[...document.querySelectorAll(`[data-v1-multi="${k}"]:checked`)].map(x=>x.value);f.friction_type=document.getElementById('fr_type').value;f.affected_steps=collect('fr_steps');f.cause=collect('fr_causes');f._details.cause=document.getElementById('fr_cause_other').value.trim();f.observable_signal=document.getElementById('fr_signal').value.trim();const frequencyMode=document.getElementById('fr_frequency_mode').value,frequencyPeriod=document.getElementById('fr_frequency_period').value,frequencyRaw=String(document.getElementById('fr_frequency').value||'').trim();f.frequency={value:(frequencyMode==='UNKNOWN'||frequencyRaw==='')?null:Number(frequencyRaw),mode:frequencyMode,period:frequencyMode==='count'&&frequencyRaw!==''?frequencyPeriod:''};f.impact=document.getElementById('fr_impact').value;
    const atUnit=document.getElementById('fr_active_unit').value,wtUnit=document.getElementById('fr_wait_unit').value,activeMode=document.getElementById('fr_active_mode').value,waitMode=document.getElementById('fr_wait_mode').value,directMode=document.getElementById('fr_direct_mode').value;f.active_time_loss={value:['UNKNOWN','ZERO'].includes(activeMode)?0:minutesFrom(document.getElementById('fr_active').value,atUnit),unit:'min',source_unit:atUnit,mode:activeMode};f.time_attribution={mode:document.getElementById('fr_time_mode').value,step_id:document.getElementById('fr_time_owner').value};f.wait_time_loss={value:['UNKNOWN','ZERO'].includes(waitMode)?0:minutesFrom(document.getElementById('fr_wait').value,wtUnit),unit:'min',source_unit:wtUnit,mode:waitMode};f.direct_loss={value:['UNKNOWN','NONE'].includes(directMode)?0:Number(document.getElementById('fr_direct').value||0),unit:'EUR',period:['UNKNOWN','NONE'].includes(directMode)?'':document.getElementById('fr_direct_period').value,mode:directMode};f.non_time_impact=collect('fr_non_time');f._details.non_time=document.getElementById('fr_non_time_other').value.trim();f.workaround=collect('fr_workaround');f._details.workaround=document.getElementById('fr_workaround_other').value.trim();f.evidence_type=document.getElementById('fr_evidence_type').value;f.priority_client=Number(document.getElementById('fr_priority').value||0)||null;f.client_label=document.getElementById('fr_label').value.trim();f.notes=document.getElementById('fr_notes').value.trim();f.derived_pain_id=painForFriction(f.friction_type);
    if(!f.friction_type||!f.affected_steps.length||!f.observable_signal)return toast('Tipo, al menos un paso y señal observable son obligatorios.');
    if(f.frequency.value!==null&&(!Number.isFinite(f.frequency.value)||f.frequency.value<0))return toast('La frecuencia debe ser un número igual o mayor que 0.');
    if([f.active_time_loss?.value,f.wait_time_loss?.value,f.direct_loss?.value].some(v=>!Number.isFinite(Number(v))||Number(v)<0))return toast('Los tiempos y pérdidas de la fricción deben ser valores iguales o mayores que 0.');
    if(f.frequency.mode==='percent'&&f.frequency.value!==null&&(f.frequency.value<0||f.frequency.value>100))return toast('La frecuencia porcentual debe estar entre 0 y 100.');
    if(f.frequency.mode==='count'&&f.frequency.value!==null&&f.frequency.value>0&&!f.frequency.period)return toast('Si la frecuencia se registra en casos, indica también el periodo.');
    if(f.direct_loss.value>0&&!f.direct_loss.period)return toast('Si registras una pérdida monetaria directa, indica también el periodo.');
    if(selectedOtherMissingDetail(causes,f.cause,f._details.cause)||selectedOtherMissingDetail(nonTime,f.non_time_impact,f._details.non_time)||selectedOtherMissingDetail(work,f.workaround,f._details.workaround))return toast('Completa el detalle de cada opción «Otro» seleccionada.');
    if(f.active_time_loss.value>0&&(!['INCLUDED','BREAKDOWN','ADDITIONAL'].includes(f.time_attribution.mode)||!processRefIncludes(f.affected_steps,f.time_attribution.step_id)))return toast('Para atribuir el tiempo, selecciona Incluido, Desglose o Adicional y un paso afectado responsable.');if(f.active_time_loss.value===0)f.time_attribution={mode:'',step_id:''};if(!existing&&activeFrictions(e).some(prior=>String(prior.friction_type)===String(f.friction_type)&&String(prior.observable_signal||'').trim().toLocaleLowerCase('es')===String(f.observable_signal).trim().toLocaleLowerCase('es')&&normalizeArray(prior.affected_steps).length===f.affected_steps.length&&f.affected_steps.every(x=>normalizeArray(prior.affected_steps).includes(x))))return toast('Esta fricción ya está registrada con el mismo tipo, señal y pasos. Revisa la ficha existente antes de crear otra.');if(existing){Object.assign(existing,f);audit(`Fricción editada ${existing.id}`)}else{e.frictions.push(f);audit(`Fricción creada ${f.id}`)}if(typeof advanceEngagementTo==='function')advanceEngagementTo(e,'Sesión 1','captura de proceso');invalidateProcessLayersSafe(e,'frictions');e.diagnosticOutput=null;e.updatedAt=now();markDirty('Fricción guardada');const persisted=typeof persistRecoverySnapshot==='function'?persistRecoverySnapshot('friccion-guardada'):true;closeModal();render();if(persisted===false)toast('No se ha podido persistir la fricción; revisa si hay otra ventana editando el mismo estudio.');},existing?'Guardar cambios':'Añadir fricción');
  bindFrictionFrequencyControl('fr_frequency');
  document.querySelectorAll('[data-v1-multi="fr_steps"]').forEach(el=>el.addEventListener('change',syncFrictionTimeOwnerOptions));
  syncFrictionTimeOwnerOptions();
  document.querySelectorAll('[data-v1-other-toggle]').forEach(el=>el.addEventListener('change',()=>{const key=el.dataset.v1OtherToggle,wrap=document.querySelector(`[data-v1-other-wrap="${key}"]`);if(!wrap)return;wrap.style.display=el.checked?'':'none';if(!el.checked){const input=wrap.querySelector('input,textarea');if(input)input.value=''}}));
}

// "Añadir varios pasos" is a normal-use convenience over the SAME model openStepModal uses for a new
// step (id/status/empty collections) — it never invents step_name/actor/step_type/tool/times/routing/
// frictions/evidence. Each created step is exactly as empty as one added individually, only technical
// id + array position (= visual numbering in the list) exist until the consultant edits it. Distinct
// from the Internal/QA stress-test tool (app-uat-fixtures-v1.js), which is not normal use.
// FN-940207
function addMultipleSteps(){
  if(typeof guardAsisMutation==='function'&&guardAsisMutation())return;
  openModal('Añadir varios pasos',`<div class="form-grid"><div class="field full"><label>Número de pasos ${requiredMark()}</label><input id="bulk_step_count" type="number" min="1" max="50" value="5"><div class="field-help">Crea pasos vacíos, sólo con id técnico y posición. Edítalos individualmente después para darles nombre, tipo, responsable, etc.</div></div></div>`,()=>{
    const e=currentEng(),n=Math.max(1,Math.min(50,Number(document.getElementById('bulk_step_count').value||0)));
    if(!n)return toast('Indica un número de pasos válido (1-50).');
    for(let i=0;i<n;i++)e.processSteps.push({id:id('STEP'),status:'ACTIVE',occurrences_per_case:1,inputs:[],outputs:[],manual_actions:[],decision_criteria:[],communication_channels:[],evidence:[],active_time:0,wait_time:0,rework_time:0});
    audit(`${n} paso(s) vacío(s) añadidos en bloque`);if(typeof advanceEngagementTo==='function')advanceEngagementTo(e,'Sesión 1','captura de proceso');invalidateProcessLayersSafe(e,'map');e.diagnosticOutput=null;e.updatedAt=now();markDirty();closeModal();render();
    toast(`${n} paso(s) añadidos. Edita cada uno para completarlo.`);
  },'Crear pasos');
}

// FN-940208
function removeStepFromFlow(stepId){
  if(typeof guardAsisMutation==='function'&&guardAsisMutation())return;
  const e=currentEng(),step=e?.processSteps?.find(x=>x.id===stepId&&x.status!=='SUPERSEDED');if(!step)return;
  const linkedFrictions=activeFrictions(e).filter(f=>processRefIncludes(f.affected_steps,stepId));
  const body=`<div class="notice warn"><b>¿Eliminar “${esc(step.step_name||'este paso')}” del flujo?</b><p>Dejará de aparecer en el mapa. La trazabilidad histórica se conservará internamente. Las rutas que apunten a este paso quedarán pendientes de redefinir${linkedFrictions.length?` y ${linkedFrictions.length} fricción(es) perderán este vínculo`:''}.</p></div>`;
  openModal('Eliminar paso del flujo',body,()=>{
    step.status='SUPERSEDED';
    e.processSteps.filter(x=>x.status!=='SUPERSEDED').forEach(x=>{if(x.normal_next_step===stepId)x.normal_next_step='';if(x.exception_path?.destination_step===stepId)x.exception_path={...x.exception_path,destination_step:''}});
    linkedFrictions.forEach(f=>{f.affected_steps=processRefWithout(f.affected_steps,stepId);if(!f.affected_steps.length)f.status='SUPERSEDED'});
    invalidateProcessLayersSafe(e,'map');e.diagnosticOutput=null;e.updatedAt=now();
    audit(`Paso eliminado del flujo ${stepId}`);markDirty('Paso eliminado del flujo');
    if(typeof persistRecoverySnapshot==='function')persistRecoverySnapshot('eliminar-paso');
    closeModal();render();
  },'Eliminar del flujo');
}

// FN-940209
function relinkNormalFlow(e){
  const steps=activeSteps(e);
  // Reordering a branching map must not overwrite SÍ/NO routes or its reconvergences.
  if(steps.some(processDecisionStep))return;
  steps.forEach((s,i)=>{s.normal_next_step=steps[i+1]?.id||''});
}
// FN-940210
function moveStep(stepId,direction){
  if(typeof guardAsisMutation==='function'&&guardAsisMutation())return;
  const e=currentEng(),active=activeSteps(e),i=active.findIndex(x=>x.id===stepId),j=i+direction;
  if(i<0||j<0||j>=active.length)return;
  const ai=e.processSteps.indexOf(active[i]),aj=e.processSteps.indexOf(active[j]);
  [e.processSteps[ai],e.processSteps[aj]]=[e.processSteps[aj],e.processSteps[ai]];
  relinkNormalFlow(e);invalidateProcessLayersSafe(e,'map');markDirty(`Paso ${stepId} reordenado`);render();
}
// FN-940211
function reorderStepBefore(stepId,targetId){
  if(typeof guardAsisMutation==='function'&&guardAsisMutation())return;
  const e=currentEng(),step=e.processSteps.find(x=>x.id===stepId),target=e.processSteps.find(x=>x.id===targetId);
  if(!step||!target||step===target||step.status==='SUPERSEDED'||target.status==='SUPERSEDED')return;
  const from=e.processSteps.indexOf(step),to=e.processSteps.indexOf(target);
  e.processSteps.splice(from,1);e.processSteps.splice(from<to?to-1:to,0,step);
  relinkNormalFlow(e);invalidateProcessLayersSafe(e,'map');markDirty(`Paso ${stepId} reordenado por arrastre`);render();
}
// FN-940212
function decisionCriteriaPresetFromScope(e){
  const map={AMOUNT:'THRESHOLD',CASE_TYPE:'CATEGORY',CUSTOMER:'CUSTOMER',REGULATION:'RISK',OTHER:'OTHER'};
  return [...new Set(normalizeArray(e?.answers?.DF020).map(v=>map[String(v)]).filter(Boolean))];
}
// FN-940213
function addDecisionStep(){
  if(typeof guardAsisMutation==='function'&&guardAsisMutation())return;
  const e=currentEng(),criteria=decisionCriteriaPresetFromScope(e);
  openStepModal(null,null,{step_name:'Decisión',step_type:'ST04',decision_criteria:criteria,_ui:{has_decision:true}});
}
// FN-940214
function stepOrderDiscrepancies(){return []}

const VALIDATED_CASE_TEMPLATES=Object.freeze([]);
// FN-940215
function processBoundaryValue(e,fid,fallback,secondaryFid=''){
  const valueFor=id=>{const f=schema?.fields?.find(x=>x.Field_ID===id);return f&&typeof effectiveValue==='function'?effectiveValue(f,e):e.answers?.[id]};
  const primary=valueFor(fid);if(primary!==undefined&&primary!==null&&String(primary).trim()!=='')return String(primary);
  if(secondaryFid){const secondary=valueFor(secondaryFid);if(secondary!==undefined&&secondary!==null&&String(secondary).trim()!=='')return String(secondary)}
  return fallback;
}
// FN-940216
function processDraftStep(data={},templateMeta=null){
  return stepMeta({id:id('STEP'),status:'ACTIVE',occurrences_per_case:1,inputs:[],outputs:[],manual_actions:[],decision_criteria:[],communication_channels:[],evidence:[],active_time:0,wait_time:0,rework_time:0,...data,template_provenance:templateMeta?{template_id:templateMeta.id,template_version:templateMeta.version,source_case_id:templateMeta.source_case_id,instantiated_at:now(),state:'DRAFT'}:null});
}
// FN-940217
function instantiateValidatedCase(templateId){
  const e=currentEng(),tpl=VALIDATED_CASE_TEMPLATES.find(x=>x.id===templateId);if(!e||!tpl)return;
  const active=activeSteps(e);
  if(active.length&&!confirm('Ya existen pasos intermedios. ¿Sustituirlos por este caso de referencia validado?'))return;
  active.forEach(x=>x.status='SUPERSEDED');
  const created=tpl.steps.map(x=>processDraftStep(x,tpl));e.processSteps.push(...created);relinkNormalFlow(e);
  e.confirmedAsIs=false;e.answers.DF093='';e.processTab='cliente';audit(`Caso validado ${tpl.id} instanciado como borrador`);markDirty('Caso de referencia instanciado como borrador');closeModal();render();
}
// FN-940218
function openProcessTemplatePicker(){
  if(!VALIDATED_CASE_TEMPLATES.length){
    return openModal('Casos de referencia',`<div class="empty"><h2>Aún no hay casos reales validados disponibles</h2><p>El inventario interno de procesos y las demos no se usan como casos reales. Cuando exista un engagement validado y autorizado para reutilización, podrá aparecer aquí anonimizado para precompletar el borrador y revisarlo con el cliente.</p></div>`,()=>closeModal(),'Cerrar');
  }
  const body=`<div class="template-catalog">${VALIDATED_CASE_TEMPLATES.map(x=>`<button type="button" class="client-layer-card" data-validated-case="${attr(x.id)}"><b>${esc(x.name)}</b><span>${esc(x.description||'Caso real validado')}</span></button>`).join('')}</div>`;
  openModal('Casos de referencia',body,null,'Cerrar');
}
// FN-940219
function openStepTemplatePicker(){openProcessTemplatePicker()}

// FN-940220
function flowBoundaryNode(kind,label){
  const icon=processNodeIconSvg(kind==='start'?'start':'end');
  return `<div class="flow-step flow-boundary ${kind}"><div class="process-node-heading">${icon}<div class="process-node-title"><span class="boundary-kicker">${kind==='start'?'Inicio':'Fin'}</span><h4 title="${attr(label)}">${esc(label)}</h4></div></div><p>Límite definido en Alcance del proceso</p></div>`;
}
// FN-940221
function flowIntermediateNodes(e,steps,fr,tab='cliente'){
  const risks=e.risks||[],economics=e.economicInputs||[];
  return steps.map((s,i)=>{
    const decision=s._ui?.has_decision===true||['ST04','ST05'].includes(String(s.step_type||''))||normalizeArray(s.decision_criteria).length>0;
    const stepFr=fr.filter(x=>processRefIncludes(x.affected_steps,s.id));
    const stepRisks=risks.filter(x=>processRefIncludes(x.step_ids,s.id));
    const stepEcon=economics.filter(x=>processRefIncludes(x.step_ids,s.id));
    const layerAction=tab==='fricciones'?'<button type="button" data-add-friction-step="'+attr(s.id)+'">+ Añadir fricción</button>':
      tab==='riesgos'?'<button type="button" data-add-risk-step="'+attr(s.id)+'">+ Añadir riesgo</button>':
      tab==='impacto'?'<button type="button" data-add-economic-step="'+attr(s.id)+'">+ Añadir impacto</button>':'';
    return `<div class="flow-connector"><button type="button" class="flow-insert" data-add-after="${i?steps[i-1]?.id||'':''}" aria-label="Añadir paso aquí">+</button></div><div class="flow-step ${decision?'is-decision':''} ${processLayerState(e).map?'confirmed':''}" draggable="true" data-drag-step="${s.id}">
      <div class="flow-step-tools"><button type="button" data-move-step-up="${s.id}" ${i===0?'disabled':''}>←</button><button type="button" data-move-step-down="${s.id}" ${i===steps.length-1?'disabled':''}>→</button><button type="button" data-edit-step="${s.id}">Editar</button><button type="button" class="danger-text" data-delete-step="${s.id}">Eliminar</button></div>
      <span class="boundary-kicker">${decision?'Decisión':`Paso ${i+1}`}</span><h4>${esc(s.step_name||'Paso sin nombre')}</h4>
      <p>${esc(labelFrom('OS_ACTOR_ROLE',s.actor)||'—')} · ${esc(labelFrom('OS_TOOL_CATEGORY',s.tool)||'—')}</p>
      <p>${num(s.active_time)?`${num(s.active_time)} min trabajo`:''}${num(s.wait_time)?` · ${num(s.wait_time)} min espera`:''}</p>
      ${decision?'<p class="decision-route-label">Este paso decide entre dos continuaciones del flujo.</p>':''}
      <div class="process-node-links">
        ${stepFr.map(x=>`<button type="button" class="friction-badge" data-edit-friction="${attr(x.id)}">Fricción · ${esc(labelFrom('OS_FRICTION_TYPE',x.friction_type))}</button>`).join('')}
        ${stepRisks.map(x=>`<button type="button" class="risk-badge" data-edit-risk-index="${risks.indexOf(x)}">Riesgo · ${esc(x.description||x.category)}</button>`).join('')}
        ${stepEcon.map(x=>`<button type="button" class="economic-badge" data-edit-economic-index="${economics.indexOf(x)}">Impacto · ${esc(typeof econDriverLabel==='function'?econDriverLabel(x.driver_id):x.driver_id)}</button>`).join('')}
      </div>
      ${layerAction?'<div class="process-node-actions">'+layerAction+'</div>':''}
    </div>`;
  }).join('');
}

// [AUNEA-FE-PROC-FRICTION-MODAL-806] END
