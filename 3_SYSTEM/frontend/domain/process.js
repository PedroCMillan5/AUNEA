// [AUNEA-FE-PROC-EDITOR-020] START — Process Step + Friction canonical editor v1.1
// PURPOSE: Build/review the AS-IS with the 20 canonical Process Step attributes and anchored Friction records.
// SOURCE: Diagnostic Master v1.2 CANONICAL (v1.3 B02 REVIEW candidate), Process/Friction/Pain models; REQ-PROC-001/002; REQ-FRIC-001/002; DEC-040/050/063/068/070/071.
// INPUTS: canonical schema option sets, engagement Process Steps/Frictions and user edits.
// OUTPUTS: RT_PROCESS_STEP-compatible local records and RT_FRICTION-compatible local records; Pain_ID remains derived.
// SIDE_EFFECTS: engagement state, AS-IS confirmation invalidation, audit trail.
// CHANGE_RISK: HIGH.

// FN-940251
function minutesFrom(value,unit='min'){
  const n=Number(value||0);if(!Number.isFinite(n)||n<0)return 0;
  return n*({min:1,h:60,day:1440,week:10080}[unit]||1);
}
// FN-940252
function displayDuration(minutes,unit='min'){
  const n=Number(minutes||0),d={min:1,h:60,day:1440,week:10080}[unit]||1;return d?+(n/d).toFixed(2):n;
}
// FN-940253
function stepMeta(s){s._ui=s._ui||{};s._details=s._details||{};return s}
// FN-940254
function frictionMeta(f){f._ui=f._ui||{};f._details=f._details||{};return f}
// FN-940255
function migrateProcessCaptureIntegrity(engagements=[]){
  let changed=0;
  (engagements||[]).forEach(e=>{
    let engagementChanged=false;
    (e.frictions||[]).forEach(f=>{
      const zeroWhen=(obj,modes)=>{if(obj&&modes.includes(String(obj.mode||''))&&Number(obj.value||0)!==0){obj.value=0;engagementChanged=true}};
      zeroWhen(f.active_time_loss,['UNKNOWN','ZERO']);
      zeroWhen(f.wait_time_loss,['UNKNOWN','ZERO']);
      zeroWhen(f.direct_loss,['UNKNOWN','NONE']);
      if(f.frequency?.mode==='percent'&&f.frequency.period){f.frequency.period='';engagementChanged=true}
    });
    if(engagementChanged){
      changed++;
      if(typeof invalidateProcessLayers==='function')invalidateProcessLayers(e,'frictions');
      else{e.confirmedAsIs=false;if(e.layerConfirmations){e.layerConfirmations.frictions=false;e.layerConfirmations.risks=false;e.layerConfirmations.impact=false}}
      if(typeof invalidateDerivedState==='function')invalidateDerivedState(e,'normalización de fricciones heredadas');
    }
  });
  return changed;
}
// FN-940256
function painForFriction(type){
  return schema.friction_pain_map.find(x=>String(x.Friction_Type_ID)===String(type))?.Pain_ID||null}
// FN-940257
function processLayerState(e){return typeof processLayerConfirmations==='function'?processLayerConfirmations(e):(e.layerConfirmations||(e.layerConfirmations={map:false,frictions:false,risks:false,impact:false}))}
// FN-940258
function processLayerKeySafe(tab){return typeof processLayerKey==='function'?processLayerKey(tab):(tab==='fricciones'?'frictions':tab==='riesgos'?'risks':tab==='impacto'?'impact':'map')}
// FN-940259
function invalidateProcessLayersSafe(e,from='map'){if(typeof invalidateProcessLayers==='function')return invalidateProcessLayers(e,from);e.confirmedAsIs=false;e.answers.DF093=''}
// FN-940260
function selectedHtml(id,opts,selected,{detailId='',detailValue='',detailPlaceholder='Especifica la opción',wrapped=false,preferredValues=[],choiceOrigin=null}={}){
  const arr=normalizeArray(selected).map(String),other=catalogOtherOption(opts),otherValue=other?String(other.value):'',hasOtherText=!!String(detailValue||'').trim(),otherOpen=!!other&&(arr.includes(otherValue)||hasOtherText);
  const preferred=new Set(normalizeArray(preferredValues).map(String)),useContext=preferred.size>0;
  const hasHidden=useContext&&opts.some(o=>{const v=String(o.value);return !preferred.has(v)&&!arr.includes(v)&&(!other||v!==otherValue)});
  const choices=`<div class="choice-grid${wrapped?' choice-grid-wrapped':''}">${opts.map(o=>{const v=String(o.value),isOther=!!other&&v===otherValue,visible=!useContext||preferred.has(v)||arr.includes(v)||isOther,origin=typeof choiceOrigin==='function'?choiceOrigin(v):'';return `<div class="choice"${origin==='asis'||origin==='improvement'?` data-artifact-provenance="${origin}"`:''}${visible?'':` data-context-choice-extra="${attr(id)}" hidden`}><input type="checkbox" id="${id}_${attr(o.value)}" value="${attr(o.value)}" data-v1-multi="${id}" ${isOther?`data-v1-other-toggle="${id}"`:''} ${(arr.includes(v)||(isOther&&hasOtherText))?'checked':''} ${(isOther&&hasOtherText)?'disabled':''}><label for="${id}_${attr(o.value)}">${esc(o.label)}</label></div>`}).join('')}</div>`+(hasHidden?`<button type="button" class="btn btn-small btn-outline contextual-show-all" data-show-all-context="${attr(id)}" data-more-label="Mostrar todas las opciones" data-less-label="Mostrar menos">Mostrar todas las opciones</button>`:'');
  if(!detailId||!other)return choices;
  return choices+`<div class="detail-wrap" data-v1-other-wrap="${id}"${otherOpen?'':' style="display:none"'}><input id="${detailId}" value="${attr(otherOpen?detailValue:'')}" placeholder="${attr(detailPlaceholder)}"></div>`;
}
// FN-940261
function catalogOtherOption(opts){
  return (opts||[]).find(o=>String(o.value).toUpperCase()==='OTHER'||['otro','otra'].includes(String(o.label||'').trim().toLowerCase()))||null}
// FN-940262
function selectedOtherMissingDetail(opts,selected,detail){const other=catalogOtherOption(opts);return !!other&&normalizeArray(selected).map(String).includes(String(other.value))&&!String(detail||'').trim()}

/* [AUNEA-FE-PROC-CHOICES-025] START — Preserve canonical dropdowns.
   Existing MULTICHECK and MULTISELECT options wrap horizontally; applies-to uses its original dropdown. */
/* [AUNEA-FE-PROC-CHOICES-025] END */
// FN-940263
function processRefIncludes(values,id){
  const target=String(id??'');
  return target!==''&&normalizeArray(values).some(v=>String(v)===target);
}
// FN-940264
function processRefWithout(values,id){
  const target=String(id??'');
  return normalizeArray(values).filter(v=>String(v)!==target);
}

// FN-940265
function processDecisionStep(s){
  return s?(typeof s._ui?.has_decision==='boolean'?s._ui.has_decision:!!(['ST04','ST05'].includes(String(s.step_type||''))||normalizeArray(s.decision_criteria).length||s.exception_path)):false;
}

// [AUNEA-FE-PROC-BRANCH-075] START — One-level decision branches.
// PURPOSE: keep a decision as one main lane plus one temporary alternative lane; nested decisions are
//          not offered inside either branch until both routes reconverge.
// SOURCE: explicit owner UAT decision 2026-10-01; DEC-050/063 ownership and ProcessStep routing model.
// INPUTS: active ProcessSteps and their normal_next_step / exception_path.destination_step.
// OUTPUTS: branch membership used only by editor constraints and graph layout; no duplicate routing data.
// SIDE_EFFECTS: none.
// CHANGE_RISK: HIGH.
// FN-940266
function processBranchStructure(e,steps=activeSteps(e)){
  const byId=new Map(steps.map(x=>[x.id,x])),order=new Map(steps.map((x,i)=>[x.id,i]));
  const nextOf=step=>{
    if(!step)return '__END__';
    if(step.normal_next_step==='__END__')return '__END__';
    if(byId.has(step.normal_next_step))return step.normal_next_step;
    if(processDecisionStep(step))return '';
    const i=order.get(step.id);return steps[i+1]?.id||'__END__';
  };
  const trace=start=>{
    const out=[],seen=new Set();let id=start,guard=0;
    while(id&&id!=='__END__'&&byId.has(id)&&!seen.has(id)&&guard++<steps.length+2){
      out.push(id);seen.add(id);id=nextOf(byId.get(id));
    }
    if(id==='__END__')out.push('__END__');
    return out;
  };
  const branches=[],branchStepIds=new Set();
  steps.filter(processDecisionStep).forEach(decision=>{
    const yesStart=decision.normal_next_step==='__END__'?'__END__':(byId.has(decision.normal_next_step)?decision.normal_next_step:'');
    const rawNo=decision.exception_path?.destination_step;
    const noStart=rawNo==='__END__'?'__END__':(byId.has(rawNo)?rawNo:'');
    if(!yesStart||!noStart)return;
    const yesTrace=trace(yesStart),noTrace=trace(noStart),noSet=new Set(noTrace);
    const merge=yesTrace.find(id=>noSet.has(id))||'__END__';
    const beforeMerge=arr=>{const i=arr.indexOf(merge);return (i<0?arr:arr.slice(0,i)).filter(id=>id!=='__END__')};
    const yesSteps=beforeMerge(yesTrace),noSteps=beforeMerge(noTrace);
    yesSteps.forEach(id=>branchStepIds.add(id));noSteps.forEach(id=>branchStepIds.add(id));
    branches.push({decisionId:decision.id,yesSteps,noSteps,merge});
  });
  return {branches,branchStepIds,nextOf};
}
// FN-940267
function processStepInsideBranch(e,stepId){
  return !!stepId&&processBranchStructure(e).branchStepIds.has(stepId);
}
// [AUNEA-FE-PROC-BRANCH-075] END
// FN-940268
function clientLayerBody(e,steps,fr,tab){
  const start=processBoundaryValue(e,'DF014','Límite inicial pendiente','DF012'),finish=processBoundaryValue(e,'DF015','Límite final pendiente','DF013');
  const flow=steps.some(processDecisionStep)?processGraphHtml(e,steps,fr,start,finish,tab):`<div class="flow-canvas client-process-canvas"><div class="flow-track">${flowBoundaryNode('start',start)}${flowIntermediateNodes(e,steps,fr,tab)}<div class="flow-connector"><button type="button" class="flow-insert" data-add-after="${steps.at(-1)?.id||''}">+</button></div>${flowBoundaryNode('end',finish)}</div></div>`;
  if(tab==='fricciones')return flow+frictionsEditor(e,steps,fr);
  if(tab==='riesgos')return flow+riskBuilder(e);
  if(tab==='impacto')return flow+economicBuilder(e);
  return flow+`<div class="client-map-actions"><button class="btn btn-primary" id="addStepFromClient">Añadir paso</button><button class="btn btn-outline" id="addDecisionFromClient">Añadir decisión</button><button class="btn btn-outline" id="useProcessTemplate">Casos de referencia</button></div>`;
}
// FN-940269
function clientProcessView(e,steps,fr,tab='cliente'){
  const riskCount=(e.risks||[]).length,econCount=(e.economicInputs||[]).length,company=(typeof companyById==='function'?companyById(e.companyId)?.name:'')||e.answers?.DF001||'Empresa',processName=e.answers?.DF011||e.processName||'Proceso sin nombre';
  const clientBar=`<div class="client-process-topbar"><img src="./assets/brand/Logo.png" alt="AUNEA"><div class="client-process-context"><span>${esc(company)}</span><b>${esc(processName)}</b></div><div class="client-process-state"><span>Sesión de diagnóstico</span><b>Editor compartido</b></div></div>`;
  
  // [AUNEA-FE-PROC-LAYERS-045] START — Continuous client journey on one AS-IS
  const stages=[
    {tab:'cliente',title:'Pasos',hint:steps.length+' registrados',done:!!processLayerState(e).map},
    {tab:'fricciones',title:'Fricciones',hint:fr.length+' vinculadas',done:!!processLayerState(e).frictions},
    {tab:'riesgos',title:'Riesgos',hint:riskCount+' registrados',done:!!processLayerState(e).risks},
    {tab:'impacto',title:'Impacto',hint:econCount+' medidos',done:!!processLayerState(e).impact}
  ];
  const sequence='<nav class="client-process-sequence" aria-label="Secuencia incremental del diagnóstico">'
    +stages.map((x,i)=>'<button type="button" class="client-sequence-stage '+(tab===x.tab?'active ':'')+(x.done?'complete':'')+'" data-process-tab="'+x.tab+'" aria-current="'+(tab===x.tab?'step':'false')+'"><span class="sequence-number">'+(i+1)+'</span><span class="sequence-copy"><b>'+x.title+'</b><small>'+x.hint+'</small></span></button>').join('')+'</nav>';
  const upstream=tab==='fricciones'?steps.length+' pasos disponibles para vincular fricciones':
    tab==='riesgos'?fr.length+' fricciones registradas · los riesgos se asocian a sus pasos afectados':
    tab==='impacto'?fr.length+' fricciones y '+riskCount+' riesgos en el mismo mapa; sólo cuantifica importes acreditados':
    'Construye la secuencia y configura las bifurcaciones reales del proceso';
  const lineage='<div class="client-process-lineage"><b>Contexto heredado</b><span>'+esc(upstream)+'</span></div>';
  const nextIndex=stages.findIndex(x=>x.tab===tab)+1,next=stages[nextIndex];
  const nextAction=next?'<button class="btn btn-outline client-process-next" type="button" data-process-tab="'+next.tab+'">Continuar a '+next.title+' →</button>':'';
// [AUNEA-FE-PROC-LAYERS-045] END
  const layerRail=`<aside class="client-process-layer-rail" aria-label="Capas del diagnóstico"><div class="client-rail-title">Capas del diagnóstico</div><button class="btn btn-outline" type="button" id="closeClientProcessEditor">← Volver a la consola</button>
    <button class="client-rail-item ${tab==='cliente'?'active':''}" data-process-tab="cliente"><b>Mapa del proceso</b><span>${steps.length} paso(s)</span></button>
    <button class="client-rail-item ${tab==='fricciones'?'active':''}" data-process-tab="fricciones"><b>Fricciones y evidencia</b><span>${fr.length}</span></button>
    <button class="client-rail-item ${tab==='riesgos'?'active':''}" data-process-tab="riesgos"><b>Riesgos y controles</b><span>${riskCount}</span></button>
    <button class="client-rail-item ${tab==='impacto'?'active':''}" data-process-tab="impacto"><b>Impacto económico</b><span>${econCount}</span></button></aside>`;
  // La vista compartida es captura y navegación; nunca confirma capas.
  // Las advertencias de integridad se resuelven en la consola antes de su confirmación formal.
  const clientNavigation='<div class="client-process-navigation">'+(nextAction||'<button class="btn btn-primary client-process-next" type="button" id="saveAndCloseClientProcessEditor">Guardar y salir</button>')+'</div>';
  return section('Editor con cliente','Mapa, fricciones, riesgos e impacto se editan sobre el mismo contexto.',clientBar+`<div class="client-process-workspace" data-process-engagement="${attr(e.id)}">${layerRail}<div class="client-process-main">${sequence}${lineage}${asisDemandBaseline(e)}${asisTemporalBar(e)}${asisParticipantContext(e)}${asisVariantCandidates(e)}${clientLayerBody(e,steps,fr,tab)}${clientNavigation}</div></div>`);
}
// FN-940270
function stepsEditor(e,steps,fr){
  const discrepancies=stepOrderDiscrepancies(steps);
  const discNotice=discrepancies.length?`<div class="notice warn"><strong>Orden visual distinto del flujo real:</strong> ${discrepancies.map(d=>`"${esc(d.from.step_name)}" enruta a "${esc(d.to?d.to.step_name:'Fin')}"`).join('; ')}.</div>`:'';
  const start=processBoundaryValue(e,'DF014','Límite inicial pendiente','DF012'),finish=processBoundaryValue(e,'DF015','Límite final pendiente','DF013');
  const rows=steps.length?`<div class="process-list">${steps.map((s,i)=>`<div class="process-row">
    <div class="process-index">${i+1}</div><div><b>${esc(s.step_name)||'<span class="internal-tag">Sin nombre — editar</span>'}</b>
    <p>${esc(labelFrom('OS_STEP_TYPE',s.step_type))||'Sin tipo'} · ${esc(labelFrom('OS_ACTOR_ROLE',s.actor))} · ${esc(labelFrom('OS_TOOL_CATEGORY',s.tool)||'Sin herramienta')}</p>
    <p><b>Activo:</b> ${num(s.active_time)} min · <b>Espera:</b> ${num(s.wait_time)} min · <b>Retrabajo:</b> ${num(s.rework_time)} min</p></div>
    <div class="row-actions"><button class="btn btn-small" data-move-step-up="${s.id}" ${i===0?'disabled':''}>↑</button><button class="btn btn-small" data-move-step-down="${s.id}" ${i===steps.length-1?'disabled':''}>↓</button><button class="btn btn-small" data-add-friction-step="${s.id}">+ Fricción</button><button class="btn btn-small" data-edit-step="${s.id}">Editar</button><button class="btn btn-small btn-danger" data-delete-step="${s.id}">Eliminar</button></div>
  </div>`).join('')}</div>`:'<div class="empty"><h2>Sin pasos intermedios</h2><p>Los límites inicial y final ya forman el marco del flujo. Añade sólo las actividades que ocurren entre ambos.</p></div>';
  return section('Pasos intermedios',`${start} → … → ${finish}`,discNotice+rows,
    '<button class="btn btn-primary" id="addStep">Añadir paso</button><button class="btn btn-outline" id="addMultipleSteps">+ Añadir varios pasos</button><button class="btn btn-outline" id="addStepTemplate">Plantilla de paso</button><button class="btn btn-outline" id="useProcessTemplate">Plantilla de flujo</button>');
}
// FN-940271
function frictionsEditor(e,steps,fr){
  return section('Fricciones y evidencia','El cliente describe el problema observable; AUNEA registra causa, evidencia e impacto sin mostrar Pain_ID.',
    fr.length?`<div class="process-list">${fr.map(x=>`<div class="process-row"><div class="process-index">!</div><div><b>${esc(x.client_label||labelFrom('OS_FRICTION_TYPE',x.friction_type))}</b><p>${esc(x.observable_signal)} · Pasos: ${normalizeArray(x.affected_steps).map(id=>steps.find(s=>s.id===id)?.step_name).filter(Boolean).map(esc).join(', ')}</p><p>Evidencia: ${esc(labelFrom('OS_EVIDENCE_TYPE',x.evidence_type))}</p></div><div class="row-actions"><button class="btn btn-small" data-edit-friction="${x.id}">Editar</button><button class="btn btn-small btn-danger" data-delete-friction="${x.id}">Eliminar</button></div></div>`).join('')}</div>`:'<div class="empty"><h2>Sin fricciones registradas</h2><p>Añade problemas observables sobre los pasos del flujo.</p></div>',
    '<button class="btn btn-outline" id="reviewPainCandidates">Revisar posibles fricciones</button><button class="btn btn-primary" id="addFriction">Añadir fricción</button>');
}
// [AUNEA-FE-PROC-EDITOR-020] END
