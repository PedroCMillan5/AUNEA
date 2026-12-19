// [AUNEA-FE-PROC-STEP-MODAL-805] START — Modal de edición del paso y controles de frecuencia de la fricción.
// FN-940201
function openStepModal(stepId=null,linkFromStepId=null,preset=null){
  if(typeof guardAsisMutation==='function'&&guardAsisMutation())return;
  const e=currentEng(),existing=stepId?e.processSteps.find(x=>x.id===stepId):null;
  const base={id:id('STEP'),status:'ACTIVE',occurrences_per_case:1,inputs:[],outputs:[],manual_actions:[],decision_criteria:[],communication_channels:[],evidence:[],active_time:0,wait_time:0,rework_time:0};
  const s=stepMeta(existing?structuredClone(existing):{...base,...(preset||{}),_ui:{...(preset?._ui||{})}});
  const stepTypes=fieldOptions('OS_STEP_TYPE'),artifacts=fieldOptions('OS_ARTIFACT_TYPE'),decisions=fieldOptions('OS_DECISION_CRITERIA'),manual=fieldOptions('OS_MANUAL_ACTION'),auto=fieldOptions('OS_AUTOMATION_STATE'),channels=fieldOptions('OS_COMM_CHANNEL'),evid=fieldOptions('OS_EVIDENCE_TYPE');
  const actorContext=processContextValues(e,'OS_ACTOR_ROLE',{linkFromStepId}),toolContext=processContextValues(e,'OS_TOOL_CATEGORY',{linkFromStepId}),artifactContext=processContextValues(e,'OS_ARTIFACT_TYPE',{linkFromStepId}),decisionContext=processContextValues(e,'OS_DECISION_CRITERIA',{linkFromStepId}),manualContext=processContextValues(e,'OS_MANUAL_ACTION',{linkFromStepId}),channelContext=processContextValues(e,'OS_COMM_CHANNEL',{linkFromStepId}),evidenceContext=processContextValues(e,'OS_EVIDENCE_TYPE',{linkFromStepId});
  const stepSuggestions=typeof processStepSuggestions==='function'?processStepSuggestions(e,s,{existing,linkFromStepId}):{};
  const suggestionHtml=(field,items)=>typeof processSuggestionHtml==='function'?processSuggestionHtml(field,items):'';
  const decisionOther=catalogOtherOption(decisions),decisionOtherOpen=!!decisionOther&&normalizeArray(s.decision_criteria).map(String).includes(String(decisionOther.value));
  const existingDecision=processDecisionStep(s);
  const decisionBlocked=(!existingDecision&&existing?.id&&processStepInsideBranch(e,existing.id))||(!existingDecision&&linkFromStepId&&processStepInsideBranch(e,linkFromStepId));
  const hasDecision=decisionBlocked?false:existingDecision;
  s._ui.has_decision=hasDecision;
  const decisionSelector=decisionBlocked
    ?'<div class="branch-decision-blocked"><b>No disponible en una rama</b><span>Este paso ya está dentro de una bifurcación. Para abrir otra, las rutas anteriores deben volver a unirse primero.</span></div>'
    :'<div class="segmented"><button type="button" class="segment '+(hasDecision?'active':'')+'" data-step-decision-flag="1" data-value="YES">Sí</button><button type="button" class="segment '+(!hasDecision?'active':'')+'" data-step-decision-flag="1" data-value="NO">No</button></div>';
  const stepTypeControl=auneaDropdownControl('step_type',[{value:'',label:'Selecciona…'},...stepTypes],s.step_type||'','Selecciona…');
  // Progressive disclosure over the same 20 canonical Process Step attributes — no schema change, just
  // grouped presentation. Group A (info básica) starts open; the rest collapse behind <summary> so the
  // editor reads as "3 essentials, then detail on demand" instead of one 20-field wall of inputs. The
  // step list row (processPage) already shows a readable per-step summary outside this modal.
  const body=`<div class="step-groups process-modal-form">
  <details class="step-group" open><summary>A. Información básica</summary><div class="form-grid">
    <div class="field full"><label>¿Qué se hace en este paso? ${requiredMark()}</label><input id="step_name" maxlength="80" value="${attr(s.step_name||'')}" placeholder="Verbo + objeto, ej. Validar requisitos"></div>
    <div class="field"><label>Tipo de paso ${requiredMark()}</label>${stepTypeControl}</div>
    <div class="field"><label>¿Quién lo realiza? ${requiredMark()}</label>${datalistControl('step_actor','OS_ACTOR_ROLE',s.actor||'','Rol existente o nuevo',actorContext)}${suggestionHtml('actor',stepSuggestions.actor)}</div>
  </div></details>
  <details class="step-group"><summary>B. Entradas y salidas</summary><div class="form-grid">
    <div class="field full"><label>¿A qué casos aplica?</label>${appliesControl(s)}${suggestionHtml('applies_to',stepSuggestions.applies_to)}</div>
    <div class="field"><label>Veces por caso</label><input id="step_occ" type="number" min="0" step="any" value="${attr(s.occurrences_per_case??1)}"></div>
    <div class="field full"><label>¿Qué necesita para empezar?</label>${selectedHtml('step_inputs',artifacts,s.inputs,{wrapped:true,detailId:'step_inputs_detail',detailValue:s._details.inputs||'',detailPlaceholder:'Especifica el input sólo al seleccionar Otro',preferredValues:artifactContext})}${suggestionHtml('inputs',stepSuggestions.inputs)}</div>
    <div class="field full"><label>¿Qué produce este paso?</label>${selectedHtml('step_outputs',artifacts,s.outputs,{wrapped:true,detailId:'step_outputs_detail',detailValue:s._details.outputs||'',detailPlaceholder:'Especifica el output sólo al seleccionar Otro',preferredValues:artifactContext})}${suggestionHtml('outputs',stepSuggestions.outputs)}</div>
  </div></details>
  <details class="step-group"><summary>C. Tiempo y rendimiento</summary><div class="form-grid">
    <div class="field"><label>¿Cuánto tiempo de trabajo requiere?</label>${timeControl('step_active',s.active_time,s._ui.active_unit||'min')}${suggestionHtml('active_time',stepSuggestions.active_time)}${processTimeShareHtml(e,'step_active',s.active_time)}</div>
    <div class="field"><label>¿Cuánto tiempo queda esperando?</label>${timeControl('step_wait',s.wait_time,s._ui.wait_unit||'min')}${suggestionHtml('wait_time',stepSuggestions.wait_time)}${processTimeShareHtml(e,'step_wait',s.wait_time)}<div class="field-help">Tiempo en el que el caso está parado o esperando antes de poder continuar. Se mantiene separado del trabajo activo y no se monetiza como trabajo.</div></div>
    <div class="field"><label>Tiempo de retrabajo</label>${timeControl('step_rework',s.rework_time,s._ui.rework_unit||'min')}${suggestionHtml('rework_time',stepSuggestions.rework_time)}${processTimeShareHtml(e,'step_rework',s.rework_time,{conditional:true})}</div>
    <div class="field"><label>Error / repetición</label><div class="compound-control"><input id="step_error" type="number" min="0" step="any" value="${attr(s.error_rate&&typeof s.error_rate==='object'?s.error_rate.value:(s.error_rate||''))}" placeholder="5">${auneaDropdownControl('step_error_mode',[{value:'percent',label:'%'},{value:'count',label:'casos'}],s.error_rate?.mode||'percent','Unidad')}<span data-step-error-period-wrap${(s.error_rate?.mode||'percent')==='count'?'':' style="display:none"'}>${auneaDropdownControl('step_error_period',[{value:'',label:'Selecciona periodo…'},{value:'day',label:'por día'},{value:'week',label:'por semana'},{value:'month',label:'por mes'},{value:'year',label:'por año'}],s.error_rate?.period||'','Periodo')}</span></div>${suggestionHtml('error_rate',stepSuggestions.error_rate)}<div class="field-help">Con % se interpreta como proporción de casos y no lleva periodo. Si eliges casos, indica también el periodo.</div></div>
  </div></details>
  <details class="step-group"><summary>D. Flujo y decisiones</summary><div class="form-grid">
    <div class="field full"><label>¿Este paso incluye una decisión o bifurcación?</label>${decisionSelector}</div>
    <div class="field full"><div class="decision-route-card route-yes"><div class="decision-route-head"><b data-step-next-label>${hasDecision?'Ruta SÍ / afirmativa':'Siguiente paso normal'}</b><span>${hasDecision?'Cuando se cumple la condición principal':'Continuación del flujo'}</span></div><label>Destino ${hasDecision?requiredMark():''}</label>${auneaDropdownControl('step_next',decisionDestinationOptions(e,s),s.normal_next_step||'','Selecciona destino…')}</div></div>
    <div class="field full" data-step-decision-area${hasDecision?'':' style="display:none"'}><label>Criterios de decisión</label>${selectedHtml('step_decisions',decisions,s.decision_criteria,{detailId:'step_decisions_other',detailValue:s._details.decision_criteria_other||'',detailPlaceholder:'Especifica el criterio de decisión',preferredValues:decisionContext})}${suggestionHtml('decision_criteria',stepSuggestions.decision_criteria)}<div class="detail-wrap"><label>Condición principal</label><input id="step_decisions_detail" value="${attr(s._details.decision_criteria||'')}" placeholder="Ej. Importe > 1.500 € o existe una discrepancia"><div class="field-help">Regla concreta que activa la ruta SÍ / afirmativa.</div></div></div>
    <div class="field full" data-step-decision-area${hasDecision?'':' style="display:none"'}>${exceptionControl(s,e)}</div>
  </div></details>
  <details class="step-group"><summary>E. Automatización y sistemas</summary><div class="form-grid">
    <div class="field full"><label>Herramienta / sistema</label>${datalistControl('step_tool','OS_TOOL_CATEGORY',s.tool||'','Herramienta principal',toolContext)}${suggestionHtml('tool',stepSuggestions.tool)}</div>
    <div class="field full"><label>Acciones manuales</label>${selectedHtml('step_manual',manual,s.manual_actions,{detailId:'step_manual_other',detailValue:s._details.manual_actions||'',detailPlaceholder:'Especifica la otra acción manual',preferredValues:manualContext})}${suggestionHtml('manual_actions',stepSuggestions.manual_actions)}</div>
    <div class="field full"><label>Automatización actual</label>${segmented('step_auto',auto,s.automation_state,'data-step-auto')}${suggestionHtml('automation_state',stepSuggestions.automation_state)}</div>
    <div class="field full"><label>Canal(es) de comunicación</label>${selectedHtml('step_channels',channels,s.communication_channels,{detailId:'step_channels_other',detailValue:s._details.communication_channels||'',detailPlaceholder:'Especifica el canal sólo al seleccionar Otro',preferredValues:channelContext})}${suggestionHtml('communication_channels',stepSuggestions.communication_channels)}</div>
  </div></details>
  <details class="step-group"><summary>F. Evidencia y notas</summary><div class="form-grid">
    <div class="field full"><label>Evidencia del paso</label>${selectedHtml('step_evidence',evid,s.evidence,{preferredValues:evidenceContext})}${suggestionHtml('evidence',stepSuggestions.evidence)}</div>
    <div class="field full"><label>Nota breve excepcional</label><input id="step_notes" maxlength="200" value="${attr(s.notes||'')}" placeholder="Sólo si los campos estructurados no bastan"></div>
  </div></details>
  </div>`;
  const invalidStep=(message,controlId)=>{
    const input=document.getElementById(controlId);
    const group=input?.closest('details.step-group');
    if(group)group.open=true;
    if(input?.focus)input.focus();
    toast(message);return false;
  };
  openModal(existing?'Editar paso':'Añadir paso',body,()=>{
    const occurrenceRaw=document.getElementById('step_occ').value,occurrence=occurrenceRaw===''?1:Number(occurrenceRaw);s.step_name=document.getElementById('step_name').value.trim();s.step_type=document.getElementById('step_type').value;s.actor=resolveCatalogInput(document.getElementById('step_actor'));s.tool=resolveCatalogInput(document.getElementById('step_tool'));s.occurrences_per_case=occurrence;
    const am=document.getElementById('step_applies_mode').value,av=document.getElementById('step_applies_value').value.trim();s.applies_to={mode:am,value:am==='PERCENT'?av:'',condition:am==='CONDITION'?av:''};
    if(decisionBlocked&&s._ui.has_decision===true&&!existingDecision)return toast('No se puede crear otra bifurcación dentro de una rama. Une primero las rutas anteriores.');
    const collect=k=>[...document.querySelectorAll(`[data-v1-multi="${k}"]:checked`)].map(x=>x.value);s.inputs=collect('step_inputs');s.outputs=collect('step_outputs');s.manual_actions=collect('step_manual');s.communication_channels=collect('step_channels');s.evidence=collect('step_evidence');const hasDecisionNow=s._ui.has_decision===true;s.decision_criteria=hasDecisionNow?collect('step_decisions'):[];
    s._details.inputs=document.getElementById('step_inputs_detail')?.value.trim()||'';s._details.outputs=document.getElementById('step_outputs_detail')?.value.trim()||'';s._details.decision_criteria=hasDecisionNow?(document.getElementById('step_decisions_detail')?.value.trim()||''):'';s._details.decision_criteria_other=hasDecisionNow&&s.decision_criteria.some(x=>String(x).toUpperCase()==='OTHER')?(document.getElementById('step_decisions_other')?.value.trim()||''):'';s._details.communication_channels=document.getElementById('step_channels_other')?.value.trim()||'';s._details.manual_actions=s.manual_actions.some(x=>String(x).toUpperCase()==='OTHER')?(document.getElementById('step_manual_other')?.value.trim()||''):'';
    s._ui.active_unit=document.getElementById('step_active_unit').value;s._ui.wait_unit=document.getElementById('step_wait_unit').value;s._ui.rework_unit=document.getElementById('step_rework_unit').value;s.active_time=minutesFrom(document.getElementById('step_active').value,s._ui.active_unit);s.wait_time=minutesFrom(document.getElementById('step_wait').value,s._ui.wait_unit);s.rework_time=minutesFrom(document.getElementById('step_rework').value,s._ui.rework_unit);
    const errorMode=document.getElementById('step_error_mode').value,errorPeriod=document.getElementById('step_error_period').value;
    s.error_rate={value:Number(document.getElementById('step_error').value||0),mode:errorMode,period:errorMode==='count'?errorPeriod:''};
    const nextVal=document.getElementById('step_next').value;
    const excNoCost=document.getElementById('step_exc_no_extra_cost')?.checked===true;
    const et=document.getElementById('step_exc_type').value,ec=document.getElementById('step_exc_condition').value.trim(),ed=document.getElementById('step_exc_dest').value,eo=resolveCatalogInput(document.getElementById('step_exc_owner'));
    if(!s.step_name||s.step_name.length<3||!s.step_type||!s.actor)return invalidStep('Nombre (mín. 3 caracteres), tipo y responsable son obligatorios.','step_name');
    if(!Number.isFinite(s.occurrences_per_case)||s.occurrences_per_case<0)return invalidStep('Veces por caso debe ser un número igual o mayor que 0.','step_occ');
    if([s.active_time,s.wait_time,s.rework_time].some(v=>!Number.isFinite(Number(v))||Number(v)<0))return invalidStep('Los tiempos del paso deben ser valores iguales o mayores que 0.','step_active');
    if(am==='PERCENT'&&(av===''||!Number.isFinite(Number(av))||Number(av)<0||Number(av)>100))return invalidStep('Indica un porcentaje válido entre 0 y 100.','step_applies_value');
    if(am==='CONDITION'&&!av)return invalidStep('Describe la condición observable cuando el paso no aplica a todos los casos.','step_applies_value');
    if(s.error_rate.mode==='percent'&&(s.error_rate.value<0||s.error_rate.value>100))return invalidStep('El porcentaje de error o repetición debe estar entre 0 y 100.','step_error');
    if(s.error_rate.mode==='count'&&s.error_rate.value>0&&!s.error_rate.period)return invalidStep('Si el error se registra en casos, indica también el periodo.','step_error_period');
    if(selectedOtherMissingDetail(artifacts,s.inputs,s._details.inputs)||selectedOtherMissingDetail(artifacts,s.outputs,s._details.outputs)||selectedOtherMissingDetail(decisions,s.decision_criteria,s._details.decision_criteria_other)||selectedOtherMissingDetail(manual,s.manual_actions,s._details.manual_actions)||selectedOtherMissingDetail(channels,s.communication_channels,s._details.communication_channels))return invalidStep('Completa el detalle de cada opción «Otro» seleccionada.','step_inputs_detail');
    if(hasDecisionNow&&(!nextVal||!ed))return invalidStep('Una decisión necesita destino para la ruta SÍ y para la ruta NO. También puedes elegir Fin del proceso.','step_next');
    // A real unchanged save must preserve all layer confirmations and derived evidence.
    // Compare the canonical fields, not UI unit formatting or modal disclosure state.
    s.normal_next_step=hasDecisionNow?nextVal:(nextVal==='__NEW__'?'':nextVal);
    s.exception_path=hasDecisionNow?{type:et,condition:ec,destination_step:ed,owner:eo,no_extra_cost:excNoCost}:null;
    s.notes=document.getElementById('step_notes').value.trim();
    if(existing&&nextVal!=='__NEW__'&&ed!=='__NEW__'
      &&stepOwnerEditSignature(existing)===stepOwnerEditSignature(s)){
      closeModal();toast('No hay cambios en este paso. Se mantienen las confirmaciones.');return;
    }
    const before=structuredClone(e),dirtyBefore=state.dirty,auditBefore=structuredClone(state.audit||[]);
    let yesDestination=nextVal,noDestination=ed;
    const createdDestinations=[];
    if(hasDecisionNow&&yesDestination==='__NEW__'){const draft=blankDecisionDestination();e.processSteps.push(draft);yesDestination=draft.id;createdDestinations.push(draft.id)}
    if(hasDecisionNow&&noDestination==='__NEW__'){const draft=blankDecisionDestination();e.processSteps.push(draft);noDestination=draft.id;createdDestinations.push(draft.id)}
    s.normal_next_step=hasDecisionNow?yesDestination:(nextVal==='__NEW__'?'':nextVal);
    s.exception_path=hasDecisionNow?{type:et,condition:ec,destination_step:noDestination,owner:eo,no_extra_cost:excNoCost}:null;s.notes=document.getElementById('step_notes').value.trim();
    if(existing){Object.assign(existing,s);audit(`Paso editado ${existing.id}`)}else{e.processSteps.push(s);audit(`Paso creado ${s.id}`);if(linkFromStepId){const origin=e.processSteps.find(x=>x.id===linkFromStepId);if(origin)origin.normal_next_step=s.id}}if(typeof advanceEngagementTo==='function')advanceEngagementTo(e,'Sesión 1','captura de proceso');invalidateProcessLayersSafe(e,'map');e.diagnosticOutput=null;e.updatedAt=now();markDirty('Paso guardado');
    const persisted=typeof persistRecoverySnapshot==='function'
      ?persistRecoverySnapshot('paso-guardado',{allowStepCommit:true}):true;
    if(persisted===false){
      restoreStepCommitFailure(e,before,dirtyBefore,auditBefore);
      toast('No se ha guardado el paso. El editor permanece abierto para revisar el conflicto y reintentar.');
      return false;
    }
    closeModal();
    if(createdDestinations.length)toast(`${createdDestinations.length} destino(s) vacío(s) creados. Edítalos para completar el flujo.`);
    if(!hasDecisionNow&&nextVal==='__NEW__'){render();openStepModal(null,s.id)}else{render()}
    toast(existing?'Cambios del paso guardados.':'Paso guardado.');
  },existing?'Guardar cambios':'Añadir paso');
  bindProcessAppliesControl();
  bindProcessTimeShares();
  if(typeof bindProcessStepSuggestions==='function')bindProcessStepSuggestions(s,stepSuggestions);
  const stepErrorMode=document.getElementById('step_error_mode');
  if(stepErrorMode)stepErrorMode.addEventListener('change',()=>{
    const wrap=document.querySelector('[data-step-error-period-wrap]');
    if(wrap)wrap.style.display=stepErrorMode.value==='count'?'':'none';
  });
  document.querySelectorAll('[data-step-auto]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-step-auto]').forEach(x=>x.classList.remove('active'));b.classList.add('active');s.automation_state=b.dataset.value});
  document.querySelectorAll('[data-step-decision-flag]').forEach(b=>b.onclick=()=>{s._ui.has_decision=b.dataset.value==='YES';document.querySelectorAll('[data-step-decision-flag]').forEach(x=>x.classList.toggle('active',x===b));document.querySelectorAll('[data-step-decision-area]').forEach(x=>x.style.display=s._ui.has_decision?'':'none');const label=document.querySelector('[data-step-next-label]');if(label)label.textContent=s._ui.has_decision?'Ruta SÍ / afirmativa':'Siguiente paso normal'});
  document.querySelectorAll('[data-catalog-reference]').forEach(el=>el.addEventListener('change',()=>{const otherValue=String(el.dataset.otherValue||'__OTHER__'),wrap=document.querySelector(`[data-catalog-other-wrap="${el.dataset.catalogReference}"]`);if(wrap)wrap.style.display=String(el.value)===otherValue?'':'none';if(String(el.value)!==otherValue){const other=document.getElementById(`${el.id}_other`);if(other)other.value=''}}));
  document.querySelectorAll('[data-v1-other-toggle]').forEach(el=>el.addEventListener('change',()=>{
    const key=el.dataset.v1OtherToggle,wrap=document.querySelector(`[data-v1-other-wrap="${key}"]`);
    if(!wrap)return;
    wrap.style.display=el.checked?'':'none';
    if(!el.checked){const input=wrap.querySelector('input,textarea');if(input)input.value=''}
  }));
}

// FN-940202
function frictionNumberControl(id,obj,kind='number'){
  const p=obj&&typeof obj==='object'?obj:{value:obj??'',unit:'',period:'',mode:''};
  if(kind==='time')return timeControl(id,p.value||0,p.unit||'min',true);
  const periods=[{value:'',label:'Selecciona periodo…'},{value:'day',label:'por día'},{value:'week',label:'por semana'},{value:'month',label:'por mes'},{value:'year',label:'por año'}];
  if(kind==='money')return `<div class="compound-control"><input id="${id}" type="number" min="0" step="any" value="${attr(p.value||'')}" placeholder="0"><span class="unit-label">€</span>${auneaDropdownControl(id+'_period',periods,p.period||'','Periodo')}${auneaDropdownControl(id+'_mode',[{value:'',label:'Dato disponible'},{value:'NONE',label:'No aplica'},{value:'UNKNOWN',label:'No disponible'}],p.mode||'','Estado')}</div>`;
  const hasValue=p.value!==undefined&&p.value!==null&&String(p.value)!=='';
  const mode=p.mode||(hasValue?'percent':'UNKNOWN'),period=p.period||'';
  return `<div class="compound-control friction-frequency-control" data-fr-frequency-control="${id}">
    <input id="${id}" type="number" min="0" step="any" value="${attr(hasValue?p.value:'')}" placeholder="Sin informar">
    ${auneaDropdownControl(id+'_mode',[{value:'percent',label:'%'},{value:'count',label:'casos'},{value:'UNKNOWN',label:'No se sabe'}],mode,'Unidad')}
    <span class="unit-label" data-fr-frequency-percent-suffix${mode==='percent'?'':' style="display:none"'}>de los casos</span>
    <span data-fr-frequency-period-wrap${mode==='count'?'':' style="display:none"'}>${auneaDropdownControl(id+'_period',periods,period,'Periodo')}</span>
  </div>`;
}
// FN-940203
function bindFrictionFrequencyControl(id='fr_frequency'){
  const mode=document.getElementById(id+'_mode'),input=document.getElementById(id);
  const box=typeof document.querySelector==='function'?document.querySelector('[data-fr-frequency-control="'+id+'"]'):null;
  const suffix=box?.querySelector('[data-fr-frequency-percent-suffix]'),periodWrap=box?.querySelector('[data-fr-frequency-period-wrap]');
  if(!mode||!box||typeof mode.addEventListener!=='function')return;
  const sync=()=>{
    const isPercent=mode.value==='percent',isCount=mode.value==='count',hasNumericMode=isPercent||isCount;
    if(suffix)suffix.style.display=isPercent?'':'none';
    if(periodWrap)periodWrap.style.display=isCount?'':'none';
    if(input){input.disabled=!hasNumericMode;if(!hasNumericMode)input.value='';}
  };
  mode.addEventListener('change',sync);sync();
}
// FN-940204
function syncFrictionTimeOwnerOptions(){
  const selected=new Set([...document.querySelectorAll('[data-v1-multi="fr_steps"]:checked')].map(x=>String(x.value)));
  const owner=document.getElementById('fr_time_owner'),box=owner?.closest?.('.canonical-aunea-select')?.querySelector?.('details.aunea-select');
  if(!owner||!box)return;
  box.querySelectorAll('[data-process-select-option="fr_time_owner"]').forEach(option=>{
    const value=String(option.dataset.value||''),allowed=!value||selected.has(value);
    option.hidden=!allowed;option.disabled=!allowed;
  });
  if(owner.value&&!selected.has(String(owner.value))){
    owner.value='';
    const summary=box.querySelector('summary span');if(summary)summary.textContent='Selecciona paso…';
  }
}
// [AUNEA-FE-PROC-STEP-MODAL-805] END
