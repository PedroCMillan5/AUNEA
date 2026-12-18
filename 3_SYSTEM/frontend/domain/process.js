// [AUNEA-FE-PROC-EDITOR-020] START — Process Step + Friction canonical editor v1.1
// PURPOSE: Build/review the AS-IS with the 20 canonical Process Step attributes and anchored Friction records.
// SOURCE: Diagnostic Master v1.2 CANONICAL (v1.3 B02 REVIEW candidate), Process/Friction/Pain models; REQ-PROC-001/002; REQ-FRIC-001/002; DEC-040/050/063/068/070/071.
// INPUTS: canonical schema option sets, engagement Process Steps/Frictions and user edits.
// OUTPUTS: RT_PROCESS_STEP-compatible local records and RT_FRICTION-compatible local records; Pain_ID remains derived.
// SIDE_EFFECTS: engagement state, AS-IS confirmation invalidation, audit trail.
// CHANGE_RISK: HIGH.

function minutesFrom(value,unit='min'){
  const n=Number(value||0);if(!Number.isFinite(n)||n<0)return 0;
  return n*({min:1,h:60,day:1440,week:10080}[unit]||1);
}
function displayDuration(minutes,unit='min'){
  const n=Number(minutes||0),d={min:1,h:60,day:1440,week:10080}[unit]||1;return d?+(n/d).toFixed(2):n;
}
function stepMeta(s){s._ui=s._ui||{};s._details=s._details||{};return s}
function frictionMeta(f){f._ui=f._ui||{};f._details=f._details||{};return f}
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
function painForFriction(type){return schema.friction_pain_map.find(x=>String(x.Friction_Type_ID)===String(type))?.Pain_ID||null}
function processLayerState(e){return typeof processLayerConfirmations==='function'?processLayerConfirmations(e):(e.layerConfirmations||(e.layerConfirmations={map:false,frictions:false,risks:false,impact:false}))}
function processLayerKeySafe(tab){return typeof processLayerKey==='function'?processLayerKey(tab):(tab==='fricciones'?'frictions':tab==='riesgos'?'risks':tab==='impacto'?'impact':'map')}
function invalidateProcessLayersSafe(e,from='map'){if(typeof invalidateProcessLayers==='function')return invalidateProcessLayers(e,from);e.confirmedAsIs=false;e.answers.DF093=''}
function selectedHtml(id,opts,selected,{detailId='',detailValue='',detailPlaceholder='Especifica la opción',wrapped=false,preferredValues=[],choiceOrigin=null}={}){
  const arr=normalizeArray(selected).map(String),other=catalogOtherOption(opts),otherValue=other?String(other.value):'',hasOtherText=!!String(detailValue||'').trim(),otherOpen=!!other&&(arr.includes(otherValue)||hasOtherText);
  const preferred=new Set(normalizeArray(preferredValues).map(String)),useContext=preferred.size>0;
  const hasHidden=useContext&&opts.some(o=>{const v=String(o.value);return !preferred.has(v)&&!arr.includes(v)&&(!other||v!==otherValue)});
  const choices=`<div class="choice-grid${wrapped?' choice-grid-wrapped':''}">${opts.map(o=>{const v=String(o.value),isOther=!!other&&v===otherValue,visible=!useContext||preferred.has(v)||arr.includes(v)||isOther,origin=typeof choiceOrigin==='function'?choiceOrigin(v):'';return `<div class="choice"${origin==='asis'||origin==='improvement'?` data-artifact-provenance="${origin}"`:''}${visible?'':` data-context-choice-extra="${attr(id)}" hidden`}><input type="checkbox" id="${id}_${attr(o.value)}" value="${attr(o.value)}" data-v1-multi="${id}" ${isOther?`data-v1-other-toggle="${id}"`:''} ${(arr.includes(v)||(isOther&&hasOtherText))?'checked':''} ${(isOther&&hasOtherText)?'disabled':''}><label for="${id}_${attr(o.value)}">${esc(o.label)}</label></div>`}).join('')}</div>`+(hasHidden?`<button type="button" class="btn btn-small btn-outline contextual-show-all" data-show-all-context="${attr(id)}" data-more-label="Mostrar todas las opciones" data-less-label="Mostrar menos">Mostrar todas las opciones</button>`:'');
  if(!detailId||!other)return choices;
  return choices+`<div class="detail-wrap" data-v1-other-wrap="${id}"${otherOpen?'':' style="display:none"'}><input id="${detailId}" value="${attr(otherOpen?detailValue:'')}" placeholder="${attr(detailPlaceholder)}"></div>`;
}
function catalogOtherOption(opts){return (opts||[]).find(o=>String(o.value).toUpperCase()==='OTHER'||['otro','otra'].includes(String(o.label||'').trim().toLowerCase()))||null}
function selectedOtherMissingDetail(opts,selected,detail){const other=catalogOtherOption(opts);return !!other&&normalizeArray(selected).map(String).includes(String(other.value))&&!String(detail||'').trim()}

/* [AUNEA-FE-PROC-CHOICES-025] START — Preserve canonical dropdowns.
   Existing MULTICHECK and MULTISELECT options wrap horizontally; applies-to uses its original dropdown. */
/* [AUNEA-FE-PROC-CHOICES-025] END */
function processRefIncludes(values,id){
  const target=String(id??'');
  return target!==''&&normalizeArray(values).some(v=>String(v)===target);
}
function processRefWithout(values,id){
  const target=String(id??'');
  return normalizeArray(values).filter(v=>String(v)!==target);
}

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
function processStepInsideBranch(e,stepId){
  return !!stepId&&processBranchStructure(e).branchStepIds.has(stepId);
}
// [AUNEA-FE-PROC-BRANCH-075] END

function auneaDropdownControl(id,opts,value='',placeholder='Selecciona…',extra=''){
  // All previously single-select/combobox controls remain canonical dropdowns.
  // Horizontal wrapping belongs exclusively to pre-existing multi-choice controls.
  return auneaSelectControl(id,opts,value,{extra,placeholder});
}
function processContextValues(e,setId,{linkFromStepId=null}={}){
  const steps=activeSteps(e),values=[];
  if(setId==='OS_ACTOR_ROLE') values.push(...normalizeArray(e?.answers?.DF017),e?.answers?.DF016,...steps.map(s=>s.actor),...steps.map(s=>s.exception_path?.owner));
  else if(setId==='OS_TOOL_CATEGORY') values.push(...steps.map(s=>s.tool));
  else if(setId==='OS_ARTIFACT_TYPE'){const origin=linkFromStepId?steps.find(s=>s.id===linkFromStepId):null;if(origin)values.push(...normalizeArray(origin.outputs));values.push(...steps.flatMap(s=>[...normalizeArray(s.inputs),...normalizeArray(s.outputs)]))}
  else if(setId==='OS_DECISION_CRITERIA'){if(typeof decisionCriteriaPresetFromScope==='function')values.push(...decisionCriteriaPresetFromScope(e));values.push(...steps.flatMap(s=>normalizeArray(s.decision_criteria)))}
  else if(setId==='OS_MANUAL_ACTION') values.push(...steps.flatMap(s=>normalizeArray(s.manual_actions)));
  else if(setId==='OS_COMM_CHANNEL') values.push(...steps.flatMap(s=>normalizeArray(s.communication_channels)));
  else if(setId==='OS_EVIDENCE_TYPE') values.push(...steps.flatMap(s=>normalizeArray(s.evidence)));
  const allowed=new Set(fieldOptions(setId).map(o=>String(o.value)));
  return [...new Set(values.filter(v=>v!==undefined&&v!==null&&v!=='').map(String).filter(v=>allowed.has(v)))];
}
function datalistControl(id,setId,value,placeholder,preferredValues=[]){
  const opts=fieldOptions(setId),match=opts.find(o=>String(o.value)===String(value)),other=catalogOtherOption(opts),isCustom=!!value&&!match,isOther=!!other&&(String(value)===String(other.value)||isCustom),selectedValue=isCustom&&other?other.value:value,otherValue=other?.value||'__OTHER__',all=other?opts:[...opts,{value:'__OTHER__',label:'Otro / nuevo…'}];
  const preferred=new Set(normalizeArray(preferredValues).map(String)),useContext=preferred.size>0,current=String(selectedValue??'');
  const visible=all.filter(o=>!useContext||preferred.has(String(o.value))||String(o.value)===current||String(o.value)===String(otherValue)),hidden=useContext?all.filter(o=>!visible.includes(o)):[];
  let dropdown=auneaDropdownControl(id,[...visible,...hidden],selectedValue,placeholder,`data-model-set="${attr(setId||'')}" data-other-value="${attr(otherValue)}" data-catalog-reference="${attr(id)}"`);
  hidden.forEach(o=>{
    const needle=`data-aunea-select-option="${attr(id)}" data-value="${attr(o.value)}"`;
    dropdown=dropdown.replace(needle,`style="display:none" data-context-catalog-extra="${attr(id)}" ${needle}`);
  });
  if(hidden.length){
    const more=`<button type="button" class="aunea-select-show-more" data-show-all-context="${attr(id)}" data-more-label="Mostrar más" data-less-label="Mostrar menos">Mostrar más</button>`;
    dropdown=dropdown.replace('</div></details></div>',more+'</div></details></div>');
  }
  return `<div class="catalog-reference-control contextual-catalog-control">${dropdown}<div class="detail-wrap" data-catalog-other-wrap="${id}"${isOther?'':' style="display:none"'}><input id="${id}_other" value="${attr(isCustom?value:'')}" placeholder="Especifica el valor"></div></div>`;
}
function resolveCatalogInput(el){if(!el)return '';const opts=fieldOptions(el.dataset.modelSet),raw=String(el.value||''),otherValue=String(el.dataset.otherValue||'__OTHER__');if(raw===otherValue)return document.getElementById(`${el.id}_other`)?.value.trim()||raw;const m=opts.find(o=>String(o.value)===raw);return m?.value||raw}
function bindProcessDropdownDelegation(){
  if(typeof document==='undefined'||typeof document.addEventListener!=='function'||document.__auneaProcessDropdownBound)return;
  document.__auneaProcessDropdownBound=true;
  document.addEventListener('click',ev=>{
    const expand=ev.target.closest?.('[data-show-all-context]');
    if(expand){
      ev.preventDefault();ev.stopPropagation();
      const key=expand.dataset.showAllContext,box=expand.closest('details.aunea-select'),expanded=(box?.dataset.contextExpanded==='1'||expand.dataset.contextExpanded==='1');
      if(expanded){
        if(box)box.dataset.contextExpanded='0';else expand.dataset.contextExpanded='0';
        document.querySelectorAll(`[data-context-catalog-extra="${key}"]`).forEach(x=>{x.style.display='none'});
        document.querySelectorAll(`[data-context-choice-extra="${key}"]`).forEach(x=>{const checked=!!x.querySelector?.('input[type="checkbox"]:checked');x.hidden=!checked;x.style.display=checked?'':'none'});
        expand.textContent=expand.dataset.moreLabel||'Mostrar más';
      }else{
        if(box)box.dataset.contextExpanded='1';else expand.dataset.contextExpanded='1';
        document.querySelectorAll(`[data-context-catalog-extra="${key}"],[data-context-choice-extra="${key}"]`).forEach(x=>{x.hidden=false;x.style.display=''});
        expand.textContent=expand.dataset.lessLabel||'Mostrar menos';
      }
      return;
    }
    const chip=ev.target.closest?.('[data-process-chip]');
    if(chip){
      ev.preventDefault();ev.stopPropagation();
      const input=document.getElementById(chip.dataset.processChip);if(!input)return;
      input.value=chip.dataset.value??'';
      chip.closest('.process-chip-control')?.querySelectorAll('[data-process-chip]').forEach(x=>{
        const active=x===chip;x.classList.toggle('active',active);x.setAttribute('aria-pressed',String(active));
      });
      input.dispatchEvent(new Event('change',{bubbles:true}));return;
    }
    const option=ev.target.closest?.('[data-process-select-option]');if(!option)return;
    ev.preventDefault();ev.stopPropagation();
    const id=option.dataset.processSelectOption,input=document.getElementById(id),box=option.closest('details.aunea-select');
    if(!input)return;
    input.value=option.dataset.value||'';
    box?.querySelectorAll('[data-process-select-option]').forEach(x=>x.classList.toggle('selected',x===option));
    const label=box?.querySelector('summary span');if(label)label.textContent=option.dataset.label||option.textContent||'';
    if(box)box.open=false;
    input.dispatchEvent(new Event('change',{bubbles:true}));
  });
}
bindProcessDropdownDelegation();
function processTimeAnswerContext(raw){
  if(raw===undefined||raw===null||raw==='')return null;
  if(typeof raw==='number'&&Number.isFinite(raw)&&raw>0)return {value:raw,unit:'min'};
  if(typeof raw==='string'){
    const m=raw.trim().match(/^([0-9]+(?:[.,][0-9]+)?)\s*(min|m|minuto|minutos|h|hora|horas|d|dia|día|dias|días|week|semana|semanas)?$/i);
    if(!m)return null;
    const value=Number(m[1].replace(',','.')),token=String(m[2]||'min').toLowerCase();
    const unit=/^h|hora/.test(token)?'h':/^d|día|dia/.test(token)?'day':/^week|semana/.test(token)?'week':'min';
    return Number.isFinite(value)&&value>0?{value,unit}:null;
  }
  if(typeof raw==='object'){
    if(['UNKNOWN','NONE'].includes(String(raw.mode||'')))return null;
    const value=Number(raw.value),unitRaw=String(raw.unit||'').toLowerCase();
    const unit=({min:'min',minute:'min',minutes:'min',m:'min',h:'h',hour:'h',hours:'h',day:'day',days:'day',d:'day',week:'week',weeks:'week'})[unitRaw]||unitRaw;
    return Number.isFinite(value)&&value>0&&unit?{value,unit}:null;
  }
  return null;
}
function processDurationContext(raw){
  const parsed=processTimeAnswerContext(raw);if(!parsed)return null;
  const factors={min:1,h:60,day:1440,week:10080},labels={min:'min',h:'h',day:'días',week:'semanas'},factor=factors[parsed.unit];
  if(!factor)return null;
  return {minutes:parsed.value*factor,label:`${String(parsed.value).replace('.',',')} ${labels[parsed.unit]||parsed.unit}`};
}
function processDeclaredCycleContext(e){return processDurationContext(e?.answers?.DF026)}
function processDeclaredSlaContext(e){return processDurationContext(e?.answers?.DF025)}
function processTimeShareHtml(e,id,minutes,{conditional=false}={}){
  const cycle=processDeclaredCycleContext(e),sla=processDeclaredSlaContext(e),reference=cycle||sla;if(!reference)return '';
  const referenceType=cycle?'Tiempo end-to-end declarado':'SLA objetivo declarado';
  const pct=Number(minutes)>0?Number(minutes)/reference.minutes*100:null;
  const pctText=pct===null?'Introduce el tiempo del paso para calcular su peso.':`${conditional?'Cuando ocurre retrabajo, este tiempo':'Este tiempo'} representa ${pct<0.1?'<0,1':pct.toLocaleString('es-ES',{minimumFractionDigits:1,maximumFractionDigits:1})} % del ${cycle?'tiempo end-to-end declarado':'SLA objetivo'}.`;
  const note=cycle?'':' No hay tiempo end-to-end declarado disponible; el porcentaje se muestra contra el SLA y se identifica expresamente como tal.';
  return `<div class="step-time-context" data-step-time-context="${attr(id)}" data-process-cycle-minutes="${attr(reference.minutes)}" data-process-cycle-label="${attr(reference.label)}" data-process-reference-type="${cycle?'cycle':'sla'}" data-step-time-conditional="${conditional?'1':'0'}"><b>${esc(referenceType)}:</b> ${esc(reference.label)}. <span data-step-time-share-text>${pctText}</span>${note?`<span class="field-help">${esc(note)}</span>`:''}</div>`;
}
function refreshProcessTimeShare(id){
  const box=document.querySelector?.(`[data-step-time-context="${id}"]`),input=document.getElementById(id),unit=document.getElementById(id+'_unit');if(!box||!input||!unit)return;
  const total=Number(box.dataset.processCycleMinutes||0),minutes=minutesFrom(input.value,unit.value),span=box.querySelector?.('[data-step-time-share-text]');if(!span||!total)return;
  if(!input.value||!Number.isFinite(minutes)){span.textContent='Introduce el tiempo del paso para calcular su peso.';return}
  const pct=minutes/total*100,pctLabel=pct<0.1?'<0,1':pct.toLocaleString('es-ES',{minimumFractionDigits:1,maximumFractionDigits:1}),ref=box.dataset.processReferenceType==='cycle'?'tiempo end-to-end declarado':'SLA objetivo';
  span.textContent=(box.dataset.stepTimeConditional==='1'?'Cuando ocurre retrabajo, este tiempo':'Este tiempo')+` representa ${pctLabel} % del ${ref}.`;
}
function bindProcessTimeShares(){
  document.querySelectorAll?.('[data-step-time-context]').forEach(box=>{
    const id=box.dataset.stepTimeContext,input=document.getElementById(id),unit=document.getElementById(id+'_unit'),refresh=()=>refreshProcessTimeShare(id);
    input?.addEventListener?.('input',refresh);unit?.addEventListener?.('change',refresh);refresh();
  });
}
function timeControl(id,minutes,unit='min',allowSpecial=false){
  const units=[{value:'min',label:'min'},{value:'h',label:'h'},{value:'day',label:'días'},{value:'week',label:'semanas'}],modes=[{value:'',label:'Dato disponible'},{value:'UNKNOWN',label:'No disponible'},{value:'ZERO',label:'Cero'}];
  return `<div class="compound-control"><input id="${id}" type="number" min="0" step="any" value="${attr(displayDuration(minutes,unit))}" placeholder="0">${auneaDropdownControl(id+'_unit',units,unit,'Unidad')}${allowSpecial?auneaDropdownControl(id+'_mode',modes,'','Estado'):''}</div>`;
}
function appliesControl(s){
  const a=s.applies_to&&typeof s.applies_to==='object'?s.applies_to:{mode:s.applies_to||'ALL',value:'',condition:''};
  const mode=a.mode||'ALL',opts=[{value:'ALL',label:'Todos los casos'},{value:'PERCENT',label:'Porcentaje de casos'},{value:'CONDITION',label:'Sólo si se cumple una condición'}];
  const val=mode==='ALL'?'100':(mode==='CONDITION'?(a.condition||''):(a.value||''));
  return `<div class="process-applies-control">${auneaDropdownControl('step_applies_mode',opts,mode,'Aplicación')}
    <div class="field process-applies-detail" data-process-applies-detail><label data-process-applies-label>${mode==='CONDITION'?'Condición':'Porcentaje de casos'}</label>
      <input id="step_applies_value" ${mode==='CONDITION'?'type="text"':'type="number" min="0" max="100" step="any"'} value="${attr(val)}" ${mode==='ALL'?'disabled':''} placeholder="${mode==='CONDITION'?'Describe cuándo aplica':'0–100'}">
      <span class="field-help" data-process-applies-help>${mode==='ALL'?'Se aplica al 100 % de los casos; el porcentaje está bloqueado.':mode==='PERCENT'?'Indica el porcentaje de casos al que aplica.':'Describe la condición observable.'}</span>
    </div></div>`;
}
function bindProcessAppliesControl(){
  const mode=document.getElementById('step_applies_mode'),input=document.getElementById('step_applies_value');
  const label=typeof document.querySelector==='function'?document.querySelector('[data-process-applies-label]'):null,help=typeof document.querySelector==='function'?document.querySelector('[data-process-applies-help]'):null;
  if(!mode||!input||typeof mode.addEventListener!=='function')return;
  mode.addEventListener('change',()=>{
    const m=mode.value;input.disabled=m==='ALL';input.type=m==='CONDITION'?'text':'number';
    if(m==='CONDITION'){input.removeAttribute('min');input.removeAttribute('max');input.placeholder='Describe cuándo aplica';}
    else{input.min='0';input.max='100';input.placeholder='0–100';}
    input.value=m==='ALL'?'100':'';
    if(label)label.textContent=m==='CONDITION'?'Condición':'Porcentaje de casos';
    if(help)help.textContent=m==='ALL'?'Se aplica al 100 % de los casos; el porcentaje está bloqueado.':m==='PERCENT'?'Indica el porcentaje de casos al que aplica.':'Describe la condición observable.';
  });
}
function decisionDestinationOptions(e,s){return [{value:'',label:'Selecciona destino…'},{value:'__END__',label:'Fin del proceso'},{value:'__NEW__',label:'+ Crear nuevo paso como destino'},...activeSteps(e).filter(z=>z.id!==s.id).map(z=>({value:z.id,label:z.step_name||'Paso sin nombre'}))]}
function blankDecisionDestination(){return stepMeta({id:id('STEP'),status:'ACTIVE',occurrences_per_case:1,inputs:[],outputs:[],manual_actions:[],decision_criteria:[],communication_channels:[],evidence:[],active_time:0,wait_time:0,rework_time:0})}
function exceptionControl(s,e){
  const x=s.exception_path&&typeof s.exception_path==='object'?s.exception_path:{},types=[{value:'',label:'Sin clasificación adicional'},...fieldOptions('OS_EXCEPTION_TYPE')],dest=decisionDestinationOptions(e,s);
  return `<div class="decision-route-card route-no"><div class="decision-route-head"><b>Ruta NO / alternativa</b><span>Cuando no se cumple la condición principal</span></div><div class="form-grid nested">
    <div class="field full"><label>Destino de la ruta NO ${requiredMark()}</label>${auneaDropdownControl('step_exc_dest',dest,x.destination_step||'','Selecciona destino…')}</div>
    <div class="field"><label>Condición / criterio de salida</label><input id="step_exc_condition" value="${attr(x.condition||'')}" placeholder="Ej. No cumple requisitos"></div>
    <div class="field"><label>Tipo de excepción</label>${auneaDropdownControl('step_exc_type',types,x.type||'','Sin clasificación adicional')}</div>
    <div class="field full"><label>Responsable de la excepción</label>${datalistControl('step_exc_owner','OS_ACTOR_ROLE',x.owner||'','Rol responsable',processContextValues(e,'OS_ACTOR_ROLE'))}</div>
    <div class="field full" data-exception-cost="1"><label class="choice"><input type="checkbox" id="step_exc_no_extra_cost"${x.no_extra_cost===true?' checked':''}> Esta ruta no añade tiempo ni se repite</label>
      <div class="field-help">Márcalo sólo si lo has comprobado con el cliente. Si no, declara arriba el <b>tiempo de retrabajo</b> y la <b>frecuencia de error/repetición</b> del paso: sin una cosa o la otra, el AS-IS no se confirma.</div></div>
  </div></div>`;
}

// [AUNEA-FE-PG05-STEP-EDIT-083] START — Semantic no-op and durable owner commit.
function stepOwnerEditSignature(raw){
  const s=raw||{},details=s._details||{},ap=s.applies_to||{};
  const v=x=>String(x??''),many=x=>normalizeArray(x).map(v);
  const applies=typeof ap==='object'?ap:{mode:ap};
  const mode=v(applies.mode||'ALL');
  const decide=typeof processDecisionStep==='function'&&processDecisionStep(s);
  const er=s.error_rate||{},error=typeof er==='object'?er:{value:er};
  return JSON.stringify({
    name:v(s.step_name).trim(),type:v(s.step_type),actor:v(s.actor),tool:v(s.tool),
    applies:[mode,mode==='PERCENT'?v(applies.value):'',mode==='CONDITION'?v(applies.condition):''],
    occurrences:Number(s.occurrences_per_case??1),
    inputs:many(s.inputs),outputs:many(s.outputs),manual:many(s.manual_actions),
    channels:many(s.communication_channels),evidence:many(s.evidence),
    active:Number(s.active_time||0),wait:Number(s.wait_time||0),rework:Number(s.rework_time||0),
    error:[Number(error.value||0),v(error.mode||'percent'),Number(error.value||0)>0&&error.mode==='count'?v(error.period):''],
    decision:!!decide,criteria:decide?many(s.decision_criteria):[],
    next:v(s.normal_next_step),exception:decide&&s.exception_path?[
      v(s.exception_path.type),v(s.exception_path.condition),v(s.exception_path.destination_step),v(s.exception_path.owner),
      // 2026-12-18: sin esto, marcar o desmarcar «esta ruta no anade tiempo» no cambiaba la firma
      // y el guardado se trataba como un no-op: la declaracion se perdia en silencio.
      v(s.exception_path.no_extra_cost===true)
    ]:[],
    notes:v(s.notes).trim(),
    detail:[v(details.inputs),v(details.outputs),decide?v(details.decision_criteria):'',
      decide?v(details.decision_criteria_other):'',v(details.manual_actions),v(details.communication_channels)]
  });
}
function restoreStepCommitFailure(e,before,dirtyBefore,auditBefore){
  for(const k of Object.keys(e))if(!Object.prototype.hasOwnProperty.call(before,k))delete e[k];
  Object.assign(e,before);
  state.dirty=dirtyBefore;
  state.audit=auditBefore;
}
// [AUNEA-FE-PG05-STEP-EDIT-083] END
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
let __auneaPainCandidates=[];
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

function relinkNormalFlow(e){
  const steps=activeSteps(e);
  // Reordering a branching map must not overwrite SÍ/NO routes or its reconvergences.
  if(steps.some(processDecisionStep))return;
  steps.forEach((s,i)=>{s.normal_next_step=steps[i+1]?.id||''});
}
function moveStep(stepId,direction){
  if(typeof guardAsisMutation==='function'&&guardAsisMutation())return;
  const e=currentEng(),active=activeSteps(e),i=active.findIndex(x=>x.id===stepId),j=i+direction;
  if(i<0||j<0||j>=active.length)return;
  const ai=e.processSteps.indexOf(active[i]),aj=e.processSteps.indexOf(active[j]);
  [e.processSteps[ai],e.processSteps[aj]]=[e.processSteps[aj],e.processSteps[ai]];
  relinkNormalFlow(e);invalidateProcessLayersSafe(e,'map');markDirty(`Paso ${stepId} reordenado`);render();
}
function reorderStepBefore(stepId,targetId){
  if(typeof guardAsisMutation==='function'&&guardAsisMutation())return;
  const e=currentEng(),step=e.processSteps.find(x=>x.id===stepId),target=e.processSteps.find(x=>x.id===targetId);
  if(!step||!target||step===target||step.status==='SUPERSEDED'||target.status==='SUPERSEDED')return;
  const from=e.processSteps.indexOf(step),to=e.processSteps.indexOf(target);
  e.processSteps.splice(from,1);e.processSteps.splice(from<to?to-1:to,0,step);
  relinkNormalFlow(e);invalidateProcessLayersSafe(e,'map');markDirty(`Paso ${stepId} reordenado por arrastre`);render();
}
function decisionCriteriaPresetFromScope(e){
  const map={AMOUNT:'THRESHOLD',CASE_TYPE:'CATEGORY',CUSTOMER:'CUSTOMER',REGULATION:'RISK',OTHER:'OTHER'};
  return [...new Set(normalizeArray(e?.answers?.DF020).map(v=>map[String(v)]).filter(Boolean))];
}
function addDecisionStep(){
  if(typeof guardAsisMutation==='function'&&guardAsisMutation())return;
  const e=currentEng(),criteria=decisionCriteriaPresetFromScope(e);
  openStepModal(null,null,{step_name:'Decisión',step_type:'ST04',decision_criteria:criteria,_ui:{has_decision:true}});
}
function stepOrderDiscrepancies(){return []}

const VALIDATED_CASE_TEMPLATES=Object.freeze([]);
function processBoundaryValue(e,fid,fallback,secondaryFid=''){
  const valueFor=id=>{const f=schema?.fields?.find(x=>x.Field_ID===id);return f&&typeof effectiveValue==='function'?effectiveValue(f,e):e.answers?.[id]};
  const primary=valueFor(fid);if(primary!==undefined&&primary!==null&&String(primary).trim()!=='')return String(primary);
  if(secondaryFid){const secondary=valueFor(secondaryFid);if(secondary!==undefined&&secondary!==null&&String(secondary).trim()!=='')return String(secondary)}
  return fallback;
}
function processDraftStep(data={},templateMeta=null){
  return stepMeta({id:id('STEP'),status:'ACTIVE',occurrences_per_case:1,inputs:[],outputs:[],manual_actions:[],decision_criteria:[],communication_channels:[],evidence:[],active_time:0,wait_time:0,rework_time:0,...data,template_provenance:templateMeta?{template_id:templateMeta.id,template_version:templateMeta.version,source_case_id:templateMeta.source_case_id,instantiated_at:now(),state:'DRAFT'}:null});
}
function instantiateValidatedCase(templateId){
  const e=currentEng(),tpl=VALIDATED_CASE_TEMPLATES.find(x=>x.id===templateId);if(!e||!tpl)return;
  const active=activeSteps(e);
  if(active.length&&!confirm('Ya existen pasos intermedios. ¿Sustituirlos por este caso de referencia validado?'))return;
  active.forEach(x=>x.status='SUPERSEDED');
  const created=tpl.steps.map(x=>processDraftStep(x,tpl));e.processSteps.push(...created);relinkNormalFlow(e);
  e.confirmedAsIs=false;e.answers.DF093='';e.processTab='cliente';audit(`Caso validado ${tpl.id} instanciado como borrador`);markDirty('Caso de referencia instanciado como borrador');closeModal();render();
}
function openProcessTemplatePicker(){
  if(!VALIDATED_CASE_TEMPLATES.length){
    return openModal('Casos de referencia',`<div class="empty"><h2>Aún no hay casos reales validados disponibles</h2><p>El inventario interno de procesos y las demos no se usan como casos reales. Cuando exista un engagement validado y autorizado para reutilización, podrá aparecer aquí anonimizado para precompletar el borrador y revisarlo con el cliente.</p></div>`,()=>closeModal(),'Cerrar');
  }
  const body=`<div class="template-catalog">${VALIDATED_CASE_TEMPLATES.map(x=>`<button type="button" class="client-layer-card" data-validated-case="${attr(x.id)}"><b>${esc(x.name)}</b><span>${esc(x.description||'Caso real validado')}</span></button>`).join('')}</div>`;
  openModal('Casos de referencia',body,null,'Cerrar');
}
function openStepTemplatePicker(){openProcessTemplatePicker()}

function flowBoundaryNode(kind,label){
  const icon=processNodeIconSvg(kind==='start'?'start':'end');
  return `<div class="flow-step flow-boundary ${kind}"><div class="process-node-heading">${icon}<div class="process-node-title"><span class="boundary-kicker">${kind==='start'?'Inicio':'Fin'}</span><h4 title="${attr(label)}">${esc(label)}</h4></div></div><p>Límite definido en Alcance del proceso</p></div>`;
}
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

/* [AUNEA-FE-PROC-GRAPH-035] START — Owner-safe graph projection with explicit decision convergence.
   Reads DF042 normal_next_step and DF043 exception_path.destination_step; the gateway, SÍ/NO lanes
   and solid merge point are presentation-only and never introduce a second routing owner. */
function processGraphData(e,steps){
  const byId=new Map(steps.map(s=>[s.id,s])),nodes=[{id:'__START__',kind:'start'}],edges=[];
  // DF042 permits an implicit next step only for a fully linear, ordered map.
  // Once any gateway exists, never manufacture an edge absent from ProcessStep.
  const allowPositionalNext=!steps.some(processDecisionStep);
  const addNode=(id,kind='step',parent='',route='')=>{
    if(!nodes.some(n=>n.id===id))nodes.push({id,kind,parent,route});return id;
  };
  const valid=id=>!!id&&byId.has(id),edge=(from,to,label='')=>edges.push({from,to,label});
  steps.forEach(s=>addNode(s.id));
  if(!steps.length)edge('__START__',addNode('__END__','end'));
  else edge('__START__',steps[0].id);
  steps.forEach((step,i)=>{
    if(processDecisionStep(step)){
      const yes=step.normal_next_step==='__END__'?addNode('__END__','end'):(valid(step.normal_next_step)?step.normal_next_step:addNode('__YES__'+step.id,'pending',step.id,'SÍ'));
      const no=step.exception_path?.destination_step==='__END__'?addNode('__END__','end'):(valid(step.exception_path?.destination_step)?step.exception_path.destination_step:addNode('__NO__'+step.id,'pending',step.id,'NO'));
      edge(step.id,yes,'SÍ');edge(step.id,no,'NO');
    }else{
      const next=step.normal_next_step==='__END__'?addNode('__END__','end'):valid(step.normal_next_step)?step.normal_next_step:
        (step.normal_next_step?addNode('__NEXT__'+step.id,'pending',step.id,'SIGUIENTE'):(allowPositionalNext?(steps[i+1]?.id||addNode('__END__','end')):addNode('__NEXT__'+step.id,'pending',step.id,'SIGUIENTE')));
      edge(step.id,next);
    }
  });

  // The SÍ/normal route is the permanent horizontal lane. A NO route temporarily occupies
  // one lower lane and must reconverge before another decision can be created.
  const main=['__START__'],seenMain=new Set(main);let cur='__START__',guard=0;
  while(guard++<nodes.length+4){
    const outgoing=edges.filter(x=>x.from===cur);
    const chosen=outgoing.find(x=>x.label==='SÍ')||outgoing.find(x=>!x.label)||outgoing[0];
    if(!chosen||seenMain.has(chosen.to))break;
    main.push(chosen.to);seenMain.add(chosen.to);
    if(chosen.to==='__END__'||String(chosen.to).startsWith('__YES__')||String(chosen.to).startsWith('__NEXT__'))break;
    cur=chosen.to;
  }
  const mainIndex=new Map(main.map((id,i)=>[id,i])),branchLayouts=[];
  main.forEach((id,i)=>{
    const step=byId.get(id);if(!step||!processDecisionStep(step))return;
    const yesEdge=edges.find(x=>x.from===id&&x.label==='SÍ');
    const noEdge=edges.find(x=>x.from===id&&x.label==='NO');if(!noEdge)return;
    const yesStart=yesEdge?.to||'';
    const noStart=noEdge.to||'';
    const alt=[],seen=new Set([id]);let target=noStart,branchGuard=0;
    while(target&&target!=='__END__'&&!mainIndex.has(target)&&!seen.has(target)&&branchGuard++<nodes.length+2){
      alt.push(target);seen.add(target);
      if(String(target).startsWith('__NO__')||String(target).startsWith('__NEXT__'))break;
      const outgoing=edges.filter(x=>x.from===target);
      const chosen=outgoing.find(x=>x.label==='SÍ')||outgoing.find(x=>!x.label)||outgoing[0];
      if(!chosen)break;target=chosen.to;
    }
    const merge=mainIndex.has(target)?target:(target==='__END__'?'__END__':null);
    branchLayouts.push({decisionId:id,decisionIndex:i,yesStart,noStart,alt,merge});
  });

  // Projection-only branch metadata: preserve DF042/DF043 as the owners while making
  // the NO lane visually continuous and giving each real reconvergence one solid join point.
  branchLayouts.forEach(b=>{
    const mergeIndex=b.merge!=null?mainIndex.get(b.merge):null;
    b.yesSteps=mergeIndex!=null&&mergeIndex>b.decisionIndex?main.slice(b.decisionIndex+1,mergeIndex):[];
    b.yesPred=b.yesSteps.length?b.yesSteps[b.yesSteps.length-1]:b.decisionId;
    b.noPred=b.alt.length?b.alt[b.alt.length-1]:b.decisionId;
    const noChain=[b.decisionId,...b.alt,b.merge].filter(Boolean);
    for(let i=0;i<noChain.length-1;i++){
      const routeEdge=edges.find(x=>x.from===noChain[i]&&x.to===noChain[i+1]);
      if(routeEdge)routeEdge.route='NO';
    }
  });

  const gaps=Array(Math.max(0,main.length-1)).fill(1);
  branchLayouts.forEach(b=>{
    const mi=b.merge!=null?mainIndex.get(b.merge):null;
    if(mi==null||mi<=b.decisionIndex)return;
    const available=Math.max(0,mi-b.decisionIndex-1),extra=Math.max(0,b.alt.length-available);
    gaps[b.decisionIndex]=(gaps[b.decisionIndex]||1)+extra;
  });
  const positions=new Map();let col=1;
  main.forEach((id,i)=>{positions.set(id,{row:1,col});if(i<gaps.length)col+=gaps[i]});
  branchLayouts.forEach(b=>{
    const origin=positions.get(b.decisionId);if(!origin)return;
    b.alt.forEach((id,i)=>positions.set(id,{row:2,col:origin.col+i+1}));
  });

  let maxCol=Math.max(1,...Array.from(positions.values(),p=>p.col)),unplaced=0;
  nodes.forEach(n=>{
    if(positions.has(n.id))return;
    if(n.id==='__END__'){positions.set(n.id,{row:1,col:++maxCol});return}
    positions.set(n.id,{row:3,col:++maxCol});unplaced++;
  });
  const rows=unplaced?3:(branchLayouts.some(b=>b.alt.length)?2:1);
  const maxCols=Math.max(1,...Array.from(positions.values(),p=>p.col));
  return {nodes,edges,cols:maxCols,rows,positions,branchLayouts};
}
function processNodeIconName(s){
  const type=String(s?.step_type||''),manual=normalizeArray(s?.manual_actions).map(String),inputs=normalizeArray(s?.inputs).map(String),outputs=normalizeArray(s?.outputs).map(String),tool=String(s?.tool||'');
  if(type==='ST04')return 'decision';
  if(type==='ST05')return 'approval';
  if(type==='ST03')return 'system';
  if(type==='ST06')return 'wait';
  if(type==='ST07')return 'handoff';
  if(type==='ST08')return 'subprocess';
  if(type==='ST01')return 'start';
  if(type==='ST09')return 'end';
  if(manual.includes('REKEY')||manual.includes('UPLOAD')||manual.includes('UPDATE_STATUS')||outputs.includes('RECORD')&&tool==='ERP')return 'record';
  if(manual.includes('COMPARE'))return 'compare';
  if(manual.includes('CHECK'))return 'check';
  if(inputs.includes('EMAIL')||inputs.includes('PDF')||tool==='EMAIL')return 'document';
  return 'task';
}
function processNodeIconSvg(name){
  const icons={
    start:'<path d="M8 5v14l11-7z"/>',
    end:'<path d="M6 4v16M7 5h10l-2.5 4L17 13H7"/>',
    document:'<path d="M7 3h7l4 4v14H7zM14 3v5h5M9.5 12h6M9.5 16h6"/>',
    check:'<path d="M6 4h12v16H6zM9 9h6M9 13l2 2 4-5"/>',
    compare:'<path d="M5 7h11M13 4l3 3-3 3M19 17H8M11 14l-3 3 3 3"/>',
    decision:'<path d="M12 3l8 9-8 9-8-9zM8.5 12h7M12 8.5V15.5"/>',
    approval:'<path d="M12 3l7 3v5c0 4.5-2.7 8-7 10-4.3-2-7-5.5-7-10V6zM8.5 12l2.2 2.2 4.8-5"/>',
    system:'<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>',
    record:'<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',
    wait:'<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
    handoff:'<path d="M4 8h13M14 5l3 3-3 3M20 16H7M10 13l-3 3 3 3"/>',
    subprocess:'<rect x="4" y="6" width="16" height="12" rx="2"/><path d="M8 10h8M8 14h8"/>',
    task:'<path d="M6 5h12v14H6zM9 9h6M9 13h6"/>'
  };
  return '<span class="process-node-icon process-node-icon-'+attr(name)+'" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false">'+(icons[name]||icons.task)+'</svg></span>';
}
function graphNodeCard(e,s,i,fr,tab='cliente',readonly=false){
  const decision=processDecisionStep(s),steps=activeSteps(e),iconName=processNodeIconName(s),typeClass='step-type-'+String(s.step_type||'generic').toLowerCase();
  const frOn=fr.filter(f=>processRefIncludes(f.affected_steps,s.id));
  const risks=(e.risks||[]),riskOn=risks.filter(r=>processRefIncludes(r.step_ids,s.id));
  const economics=e.economicInputs||[],money=economics.filter(x=>processRefIncludes(x.step_ids,s.id));
  const dest=id=>id==='__END__'?'Fin del proceso':(steps.find(x=>x.id===id)?.step_name||'Destino pendiente');
  const actions=readonly?'':'<div class="flow-step-tools">'
    +'<button type="button" data-move-step-up="'+attr(s.id)+'" '+(i===0?'disabled':'')+'>←</button>'
    +'<button type="button" data-move-step-down="'+attr(s.id)+'" '+(i===steps.length-1?'disabled':'')+'>→</button>'
    +'<button type="button" data-edit-step="'+attr(s.id)+'">Editar</button>'
    +'<button type="button" class="danger-text" data-delete-step="'+attr(s.id)+'">Eliminar</button></div>';
  const route=decision?'<div class="graph-route-controls">'
    +'<button type="button" class="route-yes" data-graph-edit-route="'+attr(s.id)+'" data-graph-route-kind="yes"><b>SÍ</b><span>→ '+esc(dest(s.normal_next_step))+'</span></button>'
    +'<button type="button" class="route-no" data-graph-edit-route="'+attr(s.id)+'" data-graph-route-kind="no"><b>NO</b><span>→ '+esc(dest(s.exception_path?.destination_step))+'</span></button></div>':'';
  const layerAction=readonly?'':tab==='fricciones'?'<button type="button" data-add-friction-step="'+attr(s.id)+'">+ Añadir fricción</button>':
    tab==='riesgos'?'<button type="button" data-add-risk-step="'+attr(s.id)+'">+ Añadir riesgo</button>':
    tab==='impacto'?'<button type="button" data-add-economic-step="'+attr(s.id)+'">+ Añadir impacto</button>':'';
  const badge=(kind,label,editAttr)=>readonly
    ?'<span class="'+kind+'-badge" title="'+attr(label)+'"><span class="process-node-link-text">'+esc(label)+'</span></span>'
    :'<button type="button" class="'+kind+'-badge" '+editAttr+' title="'+attr(label)+'"><span class="process-node-link-text">'+esc(label)+'</span></button>';
  const linkItems=
    frOn.map(x=>{const label='Fricción · '+labelFrom('OS_FRICTION_TYPE',x.friction_type);return badge('friction',label,'data-edit-friction="'+attr(x.id)+'"')}).join('')
    +riskOn.map(x=>{const label='Riesgo · '+(x.description||x.category);return badge('risk',label,'data-edit-risk-index="'+risks.indexOf(x)+'"')}).join('')
    +money.map(x=>{const label='Impacto · '+(typeof econDriverLabel==='function'?econDriverLabel(x.driver_id):x.driver_id);return badge('economic',label,'data-edit-economic-index="'+economics.indexOf(x)+'"')}).join('');
  const compactBadge=(kind,shortLabel,fullLabel,editAttr)=>readonly
    ?'<span class="'+kind+'-badge decision-link-chip" title="'+attr(fullLabel)+'"><span>'+esc(shortLabel)+'</span></span>'
    :'<button type="button" class="'+kind+'-badge decision-link-chip" '+editAttr+' title="'+attr(fullLabel)+'" aria-label="'+attr(fullLabel)+'"><span>'+esc(shortLabel)+'</span></button>';
  const decisionLinkItems=
    frOn.map(x=>{const n=fr.indexOf(x)+1,full='Fricción '+n+' · '+labelFrom('OS_FRICTION_TYPE',x.friction_type);return compactBadge('friction','F'+n,full,'data-edit-friction="'+attr(x.id)+'"')}).join('')
    +riskOn.map(x=>{const n=risks.indexOf(x)+1,full='Riesgo '+n+' · '+(x.description||x.category);return compactBadge('risk','R'+n,full,'data-edit-risk-index="'+risks.indexOf(x)+'"')}).join('')
    +money.map(x=>{const n=economics.indexOf(x)+1,full='Impacto '+n+' · '+(typeof econDriverLabel==='function'?econDriverLabel(x.driver_id):x.driver_id);return compactBadge('economic','I'+n,full,'data-edit-economic-index="'+economics.indexOf(x)+'"')}).join('');
  const linkCount=frOn.length+riskOn.length+money.length;
  const links=linkCount?'<div class="process-node-links">'+(decision?decisionLinkItems:linkItems)+'</div>':'';
  const layerActionHtml=layerAction?'<div class="process-node-actions">'+layerAction+'</div>':'';
  const stack=links||layerActionHtml?'<div class="process-node-stack">'+links+layerActionHtml+'</div>':'';
  if(decision){
    return '<div class="graph-decision-inline '+(linkCount?'has-node-links ':'')+(layerAction?'has-layer-action ':'')+(processLayerState(e).map?'confirmed':'')+'" '+(readonly?'':'data-drag-step="'+attr(s.id)+'"')+'>'
      +actions+layerActionHtml+links
      +'<div class="graph-decision-gateway" aria-hidden="true"><div class="graph-decision-gateway-icon">'+processNodeIconSvg('decision')+'</div></div>'
      +'<div class="graph-decision-copy"><span class="boundary-kicker">Paso '+(i+1)+' · Decisión</span><h4 title="'+attr(s.step_name||'Decisión sin nombre')+'">'+esc(s.step_name||'Decisión sin nombre')+'</h4>'
      +'<p class="process-node-meta" title="'+attr((labelFrom('OS_ACTOR_ROLE',s.actor)||'—')+' · '+(labelFrom('OS_TOOL_CATEGORY',s.tool)||'—'))+'">'+esc(labelFrom('OS_ACTOR_ROLE',s.actor)||'—')+' · '+esc(labelFrom('OS_TOOL_CATEGORY',s.tool)||'—')+'</p>'
      +(num(s.active_time)?'<p>'+num(s.active_time)+' min trabajo</p>':'')+'</div></div>';
  }
  return '<div class="flow-step graph-flow-step '+typeClass+' '+(processLayerState(e).map?'confirmed':'')+'" '+(readonly?'':'data-drag-step="'+attr(s.id)+'"')+'>'
    +actions+'<div class="process-node-heading">'+processNodeIconSvg(iconName)+'<div class="process-node-title"><span class="boundary-kicker">Paso '+(i+1)+'</span><h4 title="'+attr(s.step_name||'Paso sin nombre')+'">'+esc(s.step_name||'Paso sin nombre')+'</h4></div></div>'
    +'<p class="process-node-meta" title="'+attr((labelFrom('OS_ACTOR_ROLE',s.actor)||'—')+' · '+(labelFrom('OS_TOOL_CATEGORY',s.tool)||'—'))+'">'+esc(labelFrom('OS_ACTOR_ROLE',s.actor)||'—')+' · '+esc(labelFrom('OS_TOOL_CATEGORY',s.tool)||'—')+'</p>'
    +(num(s.active_time)?'<p>'+num(s.active_time)+' min trabajo</p>':'')
    +stack+'</div>';
}
function processGraphHtml(e,steps,fr,start,finish,tab='cliente',readonly=false){
  const model=processGraphData(e,steps),risks=e.risks||[],economics=e.economicInputs||[];
  const linkCountForStep=s=>processDecisionStep(s)?0:fr.filter(f=>processRefIncludes(f.affected_steps,s.id)).length
    +risks.filter(r=>processRefIncludes(r.step_ids,s.id)).length
    +economics.filter(x=>processRefIncludes(x.step_ids,s.id)).length;
  const maxLinkCount=steps.reduce((max,s)=>Math.max(max,linkCountForStep(s)),0);
  const hasLayerAction=['fricciones','riesgos','impacto'].includes(tab);
  const graphCardHeight=286+Math.max(0,maxLinkCount-1)*42+(hasLayerAction?34:0);
  const yesBranchIds=new Set(model.branchLayouts.flatMap(b=>b.yesSteps||[])),cell=n=>{
    const p=model.positions.get(n.id),step=n.kind==='step'?steps.find(x=>x.id===n.id):null,isDecision=!!step&&processDecisionStep(step),isYesBranch=yesBranchIds.has(n.id);
    const style='style="grid-row:'+p.row+';grid-column:'+p.col+'"',id='data-graph-node="'+attr(n.id)+'"';
    let html='';
    if(n.kind==='start')html=flowBoundaryNode('start',start);
    else if(n.kind==='end')html=flowBoundaryNode('end',finish);
    else if(n.kind==='pending')html=readonly?'<div class="graph-route-pending"><b>'+esc(n.route)+'</b><span>→ Destino pendiente</span></div>':'<button type="button" class="graph-route-pending" data-graph-edit-route="'+attr(n.parent)+'" data-graph-route-kind="'+(n.route==='NO'?'no':'yes')+'"><b>'+esc(n.route)+'</b><span>→ Definir destino</span></button>';
    else html=graphNodeCard(e,step,steps.indexOf(step),fr,tab,readonly);
    return '<div class="process-graph-cell '+(isDecision?'process-graph-decision-cell ':'')+(isYesBranch?'process-graph-yes-branch-cell':'')+'" '+style+' '+id+'>'+html+'</div>';
  };
  const hasBranch=model.edges.some(x=>x.label==='NO');
  const legend=hasBranch?'<div class="process-graph-legend" aria-label="Leyenda de rutas"><span class="legend-main"><i></i>Ruta SÍ / principal</span><span class="legend-alt"><i></i>Ruta NO / alternativa</span></div>':'';
  return '<div class="flow-canvas client-process-canvas process-graph-canvas '+(readonly?'process-graph-readonly':'')+'">'+legend+'<div class="process-graph-board" style="--graph-cols:'+model.cols+';--graph-rows:'+model.rows+';--graph-card-height:'+graphCardHeight+'px" data-graph-edges="'+attr(JSON.stringify(model.edges))+'" data-graph-branches="'+attr(JSON.stringify(model.branchLayouts))+'">'
    +'<svg class="process-graph-lines" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"></svg>'
    +model.nodes.map(cell).join('')+'</div></div>';
}
function drawProcessGraph(boardOverride=null){
  if(typeof document==='undefined'||typeof document.querySelector!=='function')return;
  // requestAnimationFrame supplies a numeric timestamp: treat only an actual DOM board as an override.
  const board=boardOverride?.nodeType===1?boardOverride:document.querySelector('.process-graph-board');if(!board)return;
  const svg=board.querySelector('.process-graph-lines');if(!svg)return;
  const ns='http://www.w3.org/2000/svg',rect=board.getBoundingClientRect(),els=new Map();
  board.querySelectorAll('[data-graph-node]').forEach(el=>els.set(el.dataset.graphNode,el));
  const nodeRect=id=>{
    const cell=els.get(id);if(!cell)return null;
    const node=cell.querySelector?.('.graph-decision-gateway,.graph-flow-step,.flow-boundary,.graph-route-pending');
    return (node||cell).getBoundingClientRect();
  };
  const edges=JSON.parse(board.dataset.graphEdges||'[]'),branches=JSON.parse(board.dataset.graphBranches||'[]');
  svg.setAttribute('viewBox','0 0 '+board.scrollWidth+' '+board.scrollHeight);
  svg.innerHTML='<defs><marker id="auneaGraphArrowMain" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#4f7563"/></marker><marker id="auneaGraphArrowAlt" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#b9783c"/></marker></defs>';

  const edgeKey=(from,to)=>String(from)+'>'+String(to);
  const branchOriginEdges=new Set(),mergeIncoming=new Set();
  branches.forEach(b=>{
    if(b.yesStart)branchOriginEdges.add(edgeKey(b.decisionId,b.yesStart));
    if(b.noStart)branchOriginEdges.add(edgeKey(b.decisionId,b.noStart));
    if(b.merge&&b.yesPred)mergeIncoming.add(edgeKey(b.yesPred,b.merge));
    if(b.merge&&b.noPred)mergeIncoming.add(edgeKey(b.noPred,b.merge));
  });

  const appendPath=(d,alternative=false,arrow=true)=>{
    const path=document.createElementNS(ns,'path');
    path.setAttribute('d',d);
    path.setAttribute('class','graph-path '+(alternative?'graph-path-alternative':'graph-path-main'));
    if(arrow)path.setAttribute('marker-end',alternative?'url(#auneaGraphArrowAlt)':'url(#auneaGraphArrowMain)');
    svg.appendChild(path);
    return path;
  };
  const appendLabel=(label,x,y,alternative=false)=>{
    const textEl=document.createElementNS(ns,'text');
    textEl.setAttribute('x',String(x));textEl.setAttribute('y',String(y));
    textEl.setAttribute('class','graph-path-label '+(alternative?'graph-path-label-alt':'graph-path-label-main'));
    textEl.textContent=label;svg.appendChild(textEl);
  };
  const orthogonal=(ar,br,alternative=false)=>{
    const x1=ar.right-rect.left,y1=ar.top+ar.height/2-rect.top;
    const x2=br.left-rect.left,y2=br.top+br.height/2-rect.top;
    if(Math.abs(y2-y1)<3)return 'M'+x1+' '+y1+'H'+(x2-5);
    const xm=x1+Math.max(22,(x2-x1)/2);
    return 'M'+x1+' '+y1+'H'+xm+'V'+y2+'H'+(x2-5);
  };

  // Draw every normal connector except the two exits of a decision and the two
  // segments that converge into its independent merge point.
  edges.forEach(edge=>{
    const key=edgeKey(edge.from,edge.to);
    if(branchOriginEdges.has(key)||mergeIncoming.has(key))return;
    const ar=nodeRect(edge.from),br=nodeRect(edge.to);if(!ar||!br)return;
    appendPath(orthogonal(ar,br,edge.route==='NO'),edge.route==='NO',true);
  });

  branches.forEach(b=>{
    const dr=nodeRect(b.decisionId);if(!dr||!b.merge)return;
    const tr=nodeRect(b.merge);if(!tr)return;

    const rightX=dr.right-rect.left;
    const centerY=dr.top+dr.height/2-rect.top;
    // Give each decision route its own physical exit from the gateway.
    // SÍ leaves through the right/centre anchor. NO leaves through the bottom centre,
    // descends first and only then turns horizontally into the alternative lane.
    // The two routes therefore never share or cross the same segment at the gateway.
    const noStartX=dr.left+dr.width/2-rect.left;
    const noStartY=dr.bottom-rect.top;
    // The NO line is projected beneath the decision's complete label/metadata,
    // on the original straight vertical → horizontal → merge path.
    // Only its visible START is shifted; this is a drawing choice, not a route edit.
    const decisionCaption=els.get(b.decisionId)?.querySelector('.graph-decision-copy');
    const captionBottom=decisionCaption?.getBoundingClientRect().bottom;
    const noLineStartY=Math.max(noStartY+10,(captionBottom??dr.bottom)-rect.top+10);
    const mainY=tr.top+tr.height/2-rect.top;
    const mergeX=tr.left-rect.left-32;
    const yesRect=b.yesStart&&b.yesStart!==b.merge?nodeRect(b.yesStart):null;
    const yesBottom=yesRect?yesRect.bottom-rect.top:mainY;
    const lowerY=Math.max(mainY+94,noStartY+64,yesBottom+34,noLineStartY+40);

    // SÍ: leaves the gateway to the right, rises to the affirmative card,
    // then returns vertically to the convergence point.
    if(b.yesStart&&b.yesStart!==b.merge){
      const yr=nodeRect(b.yesStart);
      if(yr){
        const targetX=yr.left-rect.left,targetY=yr.top+yr.height/2-rect.top;
        if(Math.abs(targetY-centerY)<4)appendPath('M'+rightX+' '+centerY+'H'+(targetX-5),false,true);
        else appendPath('M'+rightX+' '+centerY+'H'+(rightX+20)+'V'+targetY+'H'+(targetX-5),false,true);
        appendLabel('SÍ',rightX+28,centerY-12,false);
      }
    }else{
      appendPath('M'+rightX+' '+centerY+'H'+mergeX,false,false);
      appendLabel('SÍ',rightX+34,centerY-12,false);
    }

    if(b.yesPred&&b.yesPred!==b.decisionId){
      const yr=nodeRect(b.yesPred);
      if(yr){
        const x1=yr.right-rect.left,y1=yr.top+yr.height/2-rect.top;
        appendPath('M'+x1+' '+y1+'H'+mergeX+'V'+mainY,false,false);
      }
    }

    // NO: old centred vertical-down, lower horizontal, merge-up shape.
    // The first painted pixel starts just below the entire decision copy.
    if(b.noStart&&b.noStart!==b.merge){
      const nr=nodeRect(b.noStart);
      if(nr){
        const targetX=nr.left-rect.left,targetY=nr.top+nr.height/2-rect.top;
        appendPath('M'+noStartX+' '+noLineStartY+'V'+lowerY+'H'+(targetX-18)+'V'+targetY+'H'+(targetX-5),true,true);
        appendLabel('NO',rightX+80,lowerY-12,true);
      }
    }else{
      appendPath('M'+noStartX+' '+noLineStartY+'V'+lowerY+'H'+mergeX+'V'+mainY,true,false);
      appendLabel('NO',rightX+80,lowerY-12,true);
    }

    if(b.noPred&&b.noPred!==b.decisionId){
      const nr=nodeRect(b.noPred);
      if(nr){
        const x1=nr.right-rect.left,y1=nr.top+nr.height/2-rect.top;
        appendPath('M'+x1+' '+y1+'H'+(x1+18)+'V'+lowerY+'H'+mergeX+'V'+mainY,true,false);
      }
    }

    const dot=document.createElementNS(ns,'circle');
    dot.setAttribute('cx',String(mergeX));
    dot.setAttribute('cy',String(mainY));
    dot.setAttribute('r','10');
    dot.setAttribute('class','graph-merge-dot');
    svg.appendChild(dot);
    appendPath('M'+(mergeX+11)+' '+mainY+'H'+(tr.left-rect.left-5),false,true);
  });
}
if(typeof window!=='undefined'&&!window.__auneaProcessGraphResize){
  window.__auneaProcessGraphResize=true;window.addEventListener('resize',()=>{
    const pair=document.querySelectorAll('.pg12-map .process-graph-board');
    if(pair.length)pair.forEach(board=>drawProcessGraph(board));
    else drawProcessGraph();
  });
}

/* [AUNEA-FE-PROC-GRAPH-035] END */
function clientLayerBody(e,steps,fr,tab){
  const start=processBoundaryValue(e,'DF014','Límite inicial pendiente','DF012'),finish=processBoundaryValue(e,'DF015','Límite final pendiente','DF013');
  const flow=steps.some(processDecisionStep)?processGraphHtml(e,steps,fr,start,finish,tab):`<div class="flow-canvas client-process-canvas"><div class="flow-track">${flowBoundaryNode('start',start)}${flowIntermediateNodes(e,steps,fr,tab)}<div class="flow-connector"><button type="button" class="flow-insert" data-add-after="${steps.at(-1)?.id||''}">+</button></div>${flowBoundaryNode('end',finish)}</div></div>`;
  if(tab==='fricciones')return flow+frictionsEditor(e,steps,fr);
  if(tab==='riesgos')return flow+riskBuilder(e);
  if(tab==='impacto')return flow+economicBuilder(e);
  return flow+`<div class="client-map-actions"><button class="btn btn-primary" id="addStepFromClient">Añadir paso</button><button class="btn btn-outline" id="addDecisionFromClient">Añadir decisión</button><button class="btn btn-outline" id="useProcessTemplate">Casos de referencia</button></div>`;
}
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
function frictionsEditor(e,steps,fr){
  return section('Fricciones y evidencia','El cliente describe el problema observable; AUNEA registra causa, evidencia e impacto sin mostrar Pain_ID.',
    fr.length?`<div class="process-list">${fr.map(x=>`<div class="process-row"><div class="process-index">!</div><div><b>${esc(x.client_label||labelFrom('OS_FRICTION_TYPE',x.friction_type))}</b><p>${esc(x.observable_signal)} · Pasos: ${normalizeArray(x.affected_steps).map(id=>steps.find(s=>s.id===id)?.step_name).filter(Boolean).map(esc).join(', ')}</p><p>Evidencia: ${esc(labelFrom('OS_EVIDENCE_TYPE',x.evidence_type))}</p></div><div class="row-actions"><button class="btn btn-small" data-edit-friction="${x.id}">Editar</button><button class="btn btn-small btn-danger" data-delete-friction="${x.id}">Eliminar</button></div></div>`).join('')}</div>`:'<div class="empty"><h2>Sin fricciones registradas</h2><p>Añade problemas observables sobre los pasos del flujo.</p></div>',
    '<button class="btn btn-outline" id="reviewPainCandidates">Revisar posibles fricciones</button><button class="btn btn-primary" id="addFriction">Añadir fricción</button>');
}
// [AUNEA-FE-ASIS-UX-072] START — One map and four private consultant lists.
// This is presentation-only over the same Engagement, Step, Friction, Risk and EconomicInput records.
// Source: DEC-050/063/064/065/068 and UX simplification 2026-09-30 (REVIEW).
function asisOverview(e,steps,fr){
  const field=id=>(schema?.fields||[]).find(f=>f.Field_ID===id);
  const raw=id=>{
    const f=field(id);
    if(!f)return e.answers?.[id];
    if(typeof questionVisible==='function'&&!questionVisible(f,e))return {__asisState:'NA'};
    return typeof effectiveValue==='function'?effectiveValue(f,e):e.answers?.[id];
  };
  const display=id=>{
    const f=field(id),v=raw(id);
    if(v&&v.__asisState==='NA')return 'No aplica';
    if(typeof valuePresent==='function'&&!valuePresent(v))return 'Pendiente';
    if(v===undefined||v===null||v==='')return 'Pendiente';
    return esc(formatContextValue(f||{},v));
  };
  return '<div class="asis-facts">'
    +'<div><small>Proceso</small><b>'+display('DF011')+'</b></div>'
    +'<div><small>Empieza cuando</small><b>'+display('DF014')+'</b></div>'
    +'<div><small>Termina cuando</small><b>'+display('DF015')+'</b></div>'
    +'<div><small>Registrados</small><b>'+steps.length+' pasos · '+fr.length+' problemas · '+(e.risks||[]).length+' riesgos · '+(e.economicInputs||[]).length+' impactos</b></div>'
    +'</div>';
}

/* DEC-074 — Server-owned, display-only AS-IS time bar.
   Owns no ProcessStep/Friction values and does not recalculate economics or elapsed.
   Read-only in both consultant and independent client editor; refreshes DOM in place. */
const __asisTemporalCache=new Map(),__asisTemporalPending=new Map();
function asisTemporalRequest(e){
  return {...economicTimeRequest(e),declared_cycle_minutes:processDeclaredCycleContext(e)?.minutes||null};
}
function asisTemporalMinutes(v){
  return v===null||v===undefined?'Pendiente':Number(v).toLocaleString('es-ES',{maximumFractionDigits:1})+' min';
}
function asisTemporalBarContent(output){
  const segments=output.segments||[],tones={active:'active',wait:'wait',rework:'rework',additional:'additional'};
  const colors=segments.map(s=>'<span class="asis-temporal-fill asis-temporal-'+(tones[s.key]||'additional')+'" style="width:'+Math.max(0,Math.min(100,Number(s.width_percent)||0))+'%" title="'+esc(s.label)+': '+esc(asisTemporalMinutes(s.minutes))+'"></span>').join('');
  const unresolved=Number(output.unreconciled_percent)||0;
  const declared=Number(output.declared_minutes),identified=Number(output.identified_minutes);
  const hasDeclared=output.declared_minutes!=null&&Number.isFinite(declared)&&declared>0;
  const hasIdentified=output.identified_minutes!=null&&Number.isFinite(identified);
  const overrun=!!output.exceeds_declared_reference&&hasDeclared&&hasIdentified&&identified>declared;
  const overrunMinutes=overrun?identified-declared:0;
  const overrunPercent=overrun?overrunMinutes/declared*100:0;
  // Review trigger only: the backend remains owner of the reconstructed components.
  // Do not interpret a close match as evidence that the AS-IS is complete.
  const deviationPercent=hasDeclared&&hasIdentified?(identified-declared)/declared*100:null;
  const reviewDeclared=deviationPercent!==null&&Math.abs(deviationPercent)>25;
  const deviationText=deviationPercent===null?'No calculable':(deviationPercent>0?'+':'')+deviationPercent.toLocaleString('es-ES',{maximumFractionDigits:2})+' %';
  const legend=segments.map(s=>'<span class="asis-temporal-label"><i class="asis-temporal-'+(tones[s.key]||'additional')+'"></i>'+esc(s.label)+': <b>'+esc(asisTemporalMinutes(s.minutes))+'</b></span>').join('');
  const issues=normalizeArray(output.unresolved).filter(Boolean);
  const leading=issues.filter(x=>!/equivalencia entre tiempo habitual declarado/.test(x)).slice(0,2);
  const message=reviewDeclared
    ?'Revisar el tiempo end-to-end declarado y los componentes del proceso: la desviación supera el umbral del ±25 %. Comprueba alcance, esperas, retrabajos, frecuencia y posibles solapamientos; no se modifica el dato automáticamente.'
    :'Comparación orientativa dentro del umbral de revisión del ±25 %. Esto no confirma que los componentes estén completos ni conciliados.';
  return '<div class="asis-temporal-metrics"><div><small>End-to-end declarado</small><strong>'+esc(asisTemporalMinutes(output.declared_minutes))+'</strong></div>'
    +'<div><small>Componentes identificados (no elapsed)</small><strong>'+esc(asisTemporalMinutes(output.identified_minutes))+'</strong></div>'
    +'<div><small>Desviación frente al declarado</small><strong>'+esc(deviationText)+'</strong><small>Umbral ±25 % · '+(deviationPercent===null?'Sin comparación':reviewDeclared?'Revisar':'Dentro del umbral')+'</small></div></div>'
    +'<div class="asis-temporal-track'+(overrun?' asis-temporal-track-overrun':'')+'" role="img" aria-label="'+(overrun?'Componentes identificados superiores al tiempo declarado; exceso indicado sin ampliar el ancho de la barra':'Tiempo declarado frente a componentes parciales identificados, sin conciliación end-to-end')+'">'+colors
    +'<span class="asis-temporal-unreconciled" style="width:'+Math.max(0,Math.min(100,unresolved))+'%" title="No conciliado; no es ahorro ni espera inferida"></span>'
    +(overrun?'<span class="asis-temporal-overrun-edge" aria-hidden="true"></span>':'')+'</div>'
    +(overrun?'<p class="asis-temporal-overrun-summary">Los componentes identificados superan el tiempo declarado en '+esc(asisTemporalMinutes(overrunMinutes))+'; marca visual del exceso. '+(reviewDeclared?'Revisa la diferencia.':'La diferencia por sí sola no activa revisión.')+'</p>':'')
    +'<div class="asis-temporal-legend">'+legend+'<span class="asis-temporal-label"><i class="asis-temporal-unreconciled"></i>No conciliado</span></div>'
    +'<p class="asis-temporal-notice"><b>'+(reviewDeclared?'Revisión necesaria.':'Comparación temporal.')+'</b> '+esc(message)+'</p>'
    +(leading.length?'<p class="asis-temporal-issues">'+leading.map(esc).join(' · ')+'</p>':'');
}
function asisTemporalBar(e){
  // The empty/unavailable state must still be a visible progress bar, not text only.
  // All unexplained width is neutral: it is not a calculated absence or an inferred wait.
  return '<section class="asis-temporal-card" data-asis-temporal="'+attr(e.id)+'" aria-label="Reconstrucción del tiempo actual">'
    +'<div class="asis-temporal-title"><b>Reconstrucción del tiempo actual</b><small>Tiempo end-to-end declarado: '+esc(processDeclaredCycleContext(e)?.label||'Pendiente')+' · Valores compartidos con fricciones, riesgos e impacto</small></div>'
    +'<div class="asis-temporal-content" aria-live="polite"><div class="asis-temporal-track asis-temporal-track-pending" role="img" aria-label="Tiempo aún no conciliado"><span class="asis-temporal-unreconciled" style="width:100%"></span></div>'
    +'<div class="asis-temporal-legend"><span class="asis-temporal-label"><i class="asis-temporal-active"></i>Trabajo activo: pendiente</span><span class="asis-temporal-label"><i class="asis-temporal-wait"></i>Espera: pendiente</span><span class="asis-temporal-label"><i class="asis-temporal-rework"></i>Retrabajo: pendiente</span><span class="asis-temporal-label"><i class="asis-temporal-additional"></i>Adicional: pendiente</span></div>'
    +'<p class="asis-temporal-notice" data-asis-temporal-state>Calculando componentes del mapa…</p></div></section>';
}
function bindAsisTemporalBars(){
  const nodes=[...document.querySelectorAll('[data-asis-temporal]')];if(!nodes.length)return;
  const e=currentEng();if(!e)return;
  const payload=asisTemporalRequest(e),key=JSON.stringify(payload),cacheKey=e.id+'|'+key;
  const currentNodes=()=>typeof document!=='undefined'&&document?.querySelectorAll?[...document.querySelectorAll('[data-asis-temporal]')]:[];
  const display=output=>{
    currentNodes().forEach(node=>{
      if(!node.isConnected||node.dataset.asisTemporal!==e.id||node.__temporalKey!==key)return;
      const host=node.querySelector('.asis-temporal-content');
      if(host)host.innerHTML=asisTemporalBarContent(output);
    });
  };
  const reportError=err=>currentNodes().forEach(node=>{
    if(!node.isConnected||node.dataset.asisTemporal!==e.id||node.__temporalKey!==key)return;
    const host=node.querySelector('.asis-temporal-content');
    if(host){const status=host.querySelector('[data-asis-temporal-state]');if(status)status.textContent='Sin cálculo temporal: '+(err?.message||'servidor no disponible')+'. Los componentes siguen pendientes y se conservan los datos originales.';}
  });
  nodes.forEach(node=>node.__temporalKey=key);
  if(__asisTemporalCache.has(cacheKey)){display(__asisTemporalCache.get(cacheKey));return}
  if(!__asisTemporalPending.has(cacheKey)){
    const task=(async()=>{
      if(!state.backendOnline&&!(await checkBackend()))throw Error('Backend no conectado');
      const response=await fetch(state.backendUrl+'/v1/diagnostic/time-reconciliation',{
        method:'POST',headers:{'Content-Type':'application/json'},body:key
      });
      if(!response.ok)throw Error('No se pudo calcular la reconstrucción temporal');
      return response.json();
    })();
    __asisTemporalPending.set(cacheKey,task);
    task.then(output=>{
      __asisTemporalCache.set(cacheKey,output);
      if(__asisTemporalCache.size>30)__asisTemporalCache.delete(__asisTemporalCache.keys().next().value);
      display(output);
    }).catch(reportError).finally(()=>__asisTemporalPending.delete(cacheKey));
  }else __asisTemporalPending.get(cacheKey).then(display,reportError);
}

function asisDemandBaseline(e){
  const field=id=>(schema?.fields||[]).find(f=>f.Field_ID===id);
  const raw=id=>{
    const f=field(id);
    if(!f)return e.answers?.[id];
    if(typeof questionVisible==='function'&&!questionVisible(f,e))return {__asisState:'NA'};
    return typeof effectiveValue==='function'?effectiveValue(f,e):e.answers?.[id];
  };
  const text=id=>{
    const f=field(id),v=raw(id);
    if(v&&v.__asisState==='NA')return 'No aplica';
    if(typeof valuePresent==='function'&&!valuePresent(v))return 'Pendiente';
    if(v===undefined||v===null||v==='')return 'Pendiente';
    return esc(formatContextValue(f||{},v));
  };
  const num=(id,{defaultUnit='',periodField=''}={})=>{
    const v=raw(id);
    if(v&&v.__asisState==='NA')return 'No aplica';
    if(v===undefined||v===null||v==='')return 'Pendiente';
    if(typeof v==='object'){
      if(v.mode==='UNKNOWN')return id==='DF027'?'No se mide':'No disponible';
      if(v.mode==='NONE')return 'No aplica';
      if(v.value===undefined||v.value===null||v.value==='')return 'Pendiente';
      const unit=({case:'casos',item:'elementos',request:'solicitudes',person:'personas',percent:'%',count:'casos',min:'min',h:'horas',day:'días',week:'semanas'})[v.unit]||v.unit||defaultUnit;
      const period=v.period?' · '+(labelFrom('OS_PERIOD',String(v.period).toUpperCase())||v.period):'';
      return esc(v.value)+(unit?' '+esc(unit):'')+period;
    }
    const period=periodField?raw(periodField):'';
    return esc(v)+(defaultUnit?' '+esc(defaultUnit):'')+(period&&!(period.__asisState)?' · '+esc(labelFrom('OS_PERIOD',String(period).toUpperCase())||period):'');
  };
  // DF028 percent is a proportion of cases, not a rate of change per month.
  const failureRatePresentation=()=>{
    const v=raw('DF028');
    if(!v||typeof v!=='object'||!(v.unit==='percent'||v.mode==='percent')
       ||v.value===undefined||v.value===null||v.value===''||!Number.isFinite(Number(v.value)))
      return '<b>'+num('DF028')+'</b>';
    const period=v.period?(labelFrom('OS_PERIOD',String(v.period).toUpperCase())||String(v.period)):'';
    const suffix=period?'<small class="asis-fact-reference">Periodo de referencia: '+esc(String(period).toLocaleLowerCase('es'))+'</small>':'';
    return '<b>'+esc(v.value)+' % de los casos</b>'+suffix;
  };
  const seasonality=()=>{
    const v=raw('DF024');if(v&&v.__asisState==='NA')return 'No aplica';
    if(typeof valuePresent==='function'&&!valuePresent(v))return 'Pendiente';
    const base=labelFrom('OS_SEASONALITY',v)||v,detail=(typeof answerDetails==='function'?answerDetails(e):(e.answerDetails||{})).DF024;
    return esc(base)+(detail?' · '+esc(detail):'');
  };
  return '<div class="asis-map-hint"><b>Baseline de demanda y servicio heredada de la página 3</b> · sólo contexto; no se vuelve a preguntar en el mapa.</div>'
    +'<div class="asis-facts asis-demand-facts">'
    +'<div><small>Volumen habitual</small><b>'+num('DF021',{defaultUnit:'casos',periodField:'DF022'})+'</b></div>'
    +'<div><small>Volumen de pico</small><b>'+num('DF023',{defaultUnit:'casos'})+'</b></div>'
    +'<div><small>Demanda / estacionalidad</small><b>'+seasonality()+'</b></div>'
    +'<div><small>Tiempo objetivo</small><b>'+num('DF025')+'</b></div>'
    +'<div><small>Duración habitual</small><b>'+num('DF026')+'</b></div>'
    +'<div><small>Backlog actual</small><b>'+num('DF027',{defaultUnit:'casos'})+'</b></div>'
    +'<div><small>Error / retrabajo global</small>'+failureRatePresentation()+'</div>'
    +'<div><small>Clases que cambian tratamiento</small><b>'+text('DF029')+'</b></div>'
    +'<div><small>Tendencia 12–18 meses</small><b>'+text('DF030')+'</b></div>'
    +'</div>';
}
function asisParticipantContext(e){
  const participants=normalizeArray(e.answers?.DF017).filter(Boolean);
  if(!participants.length)return '';
  const labels=participants.map(v=>labelFrom('OS_ACTOR_ROLE',v)||v);
  return '<div class="asis-variant-hint asis-scope-hint" data-asis-participants="DF017"><b>Roles declarados en alcance</b><span>'+labels.map(esc).join(' · ')+' · Se muestran como contexto; el responsable de cada paso se confirma en el propio AS-IS.</span></div>';
}
function asisVariantCandidates(e){
  const variants=normalizeArray(e.answers?.DF020).filter(Boolean);
  if(!variants.length)return '';
  const detail=(typeof answerDetails==='function'?answerDetails(e):(e.answerDetails||{})).DF020;
  const labels=variants.map(v=>{
    const label=labelFrom('OS_VARIANT_DIMENSION',v)||v;
    return String(v).toUpperCase()==='OTHER'&&detail?label+' — '+detail:label;
  });
  const decisions=activeSteps(e).filter(processDecisionStep).length;
  const message=decisions
    ?'Declaradas en Alcance: '+labels.map(esc).join(' · ')+'. El mapa contiene '+decisions+' decisión(es); comprueba que cubren las variantes materiales antes de confirmar.'
    :'Declaradas en Alcance: '+labels.map(esc).join(' · ')+'. Aún no hay una decisión en el mapa que represente una ruta alternativa.';
  return '<div class="asis-variant-hint" data-asis-variant-candidates="DF020"><b>Variantes del alcance</b><span>'+message+'</span>'+(!decisions&&typeof isProcessEditorWindow==='function'&&isProcessEditorWindow()?'<button type="button" class="btn btn-small btn-outline" data-add-recommended-decision="DF020">Añadir decisión sugerida</button>':'')+'</div>';
}
function asisMapPage(e,steps,fr){
  const start=processBoundaryValue(e,'DF014','Límite inicial pendiente','DF012'),finish=processBoundaryValue(e,'DF015','Límite final pendiente','DF013');
  const flow=processGraphHtml(e,steps,fr,start,finish,'impacto',true);
  return '<div data-process-engagement="'+attr(e.id)+'">'+asisOverview(e,steps,fr)
    +asisDemandBaseline(e)
    +asisTemporalBar(e)
    +asisParticipantContext(e)
    +asisVariantCandidates(e)
    +'<div class="asis-map-hint">Este es el mismo mapa AS-IS trabajado con el cliente. Para modificarlo, utiliza Pasos, Fricciones, Riesgos o Impacto en el menú de la izquierda.</div>'
    +flow+'</div>';
}
// S04 contextual evidence is a read-only projection of ProcessStep/Friction owners.
// Conditional findings still require explicit human confirmation in their canonical controls.
function asIsComplementarySignals(e){
  const steps=activeSteps(e),frictions=activeFrictions(e),out=[];
  const stepName=s=>String(s?.step_name||s?.id||'Paso');
  const masterSteps=steps.filter(s=>normalizeArray(s.inputs).concat(normalizeArray(s.outputs)).includes('MASTER_DATA'));
  if(masterSteps.length)out.push({field:'DF048',message:'Datos maestros detectados en: '+masterSteps.map(stepName).join(' · ')+'. Identifica las referencias concretas sólo si se conocen; la categoría Dato maestro no especifica por sí sola cuáles son.'});
  const documents=processDocumentArtifacts(steps);
  if(documents.length)out.push({field:'DF049',message:'Artefactos documentales procedentes de los pasos: '+documents.map(v=>labelFrom('OS_ARTIFACT_TYPE',v)||v).join(' · ')+'. La confirmación se realiza en el campo derivado, sin una segunda captura.'});
  const confirmedReentries=typeof duplicateEntryRows==='function'?duplicateEntryRows(e.answers?.DF051):[];
  const confirmedDestinations=new Set(confirmedReentries.map(x=>String(x.to)));
  const dismissedReentry=new Set(normalizeArray(e.answerDetails?.DF051__dismissed).map(String));
  const incompleteReentry=(typeof duplicateEntryIncompleteSignals==='function'?duplicateEntryIncompleteSignals(e):[])
    .filter(x=>!confirmedDestinations.has(String(x.to))&&!dismissedReentry.has(String(x.id)));
  const actualReintroductions=(typeof duplicateEntryCandidates==='function'?duplicateEntryCandidates(e):[])
    .filter(x=>!confirmedReentries.some(y=>String(y.to)===String(x.to)&&String(y.from)===String(x.from))&&!dismissedReentry.has(String(x.id)));
  if(actualReintroductions.length)out.push({field:'DF051',message:'Reintroducciones identificadas en el flujo: '+actualReintroductions.map(x=>stepName(steps.find(s=>String(s.id)===String(x.from)))+' → '+stepName(steps.find(s=>String(s.id)===String(x.to)))+' ('+x.data+')').join(' · ')+'. Revisa y confirma únicamente estas relaciones registradas.'});
  if(incompleteReentry.length)out.push({field:'DF051',message:'Posible reintroducción pendiente de verificar en: '+incompleteReentry.map(x=>x.step+(x.frictions.length?' · '+x.frictions.join(', '):'')).join(' · ')+'. El origen y los datos reintroducidos no se infieren automáticamente.'});
  const qualityFrictions=frictions.filter(f=>['P02','P11','P13'].includes(String(f.friction_type))||/faltan?|ausente|incomplet|duplicad|incorrect|err[oó]ne/i.test(String(f.observable_signal||f.client_label||'')));
  if(qualityFrictions.length)out.push({field:'DF055',message:'Señales de calidad de datos en las fricciones: '+qualityFrictions.map(f=>String(f.observable_signal||f.client_label||f.id)).join(' · ')+'. Selecciona sólo problemas respaldados por estas señales; no se presuponen otras categorías.'});
  return out;
}
function layerCanonicalQuestions(e,stageId){
  if(typeof renderStageFields!=='function')return '';
  const structuredOwners=new Set(['RT_PROCESS_STEP','RT_PAIN','RT_RISK','RT_ECONOMIC_INPUT']);
  const fields=(schema?.fields||[]).filter(f=>{
    if(f.Stage_ID!==stageId||typeof questionVisible!=='function'||!questionVisible(f,e))return false;
    const target=String(f.Write_Target||'').split('.')[0],mode=String(f.Ask_Mode||'');
    if(structuredOwners.has(target))return false;
    if(['CAPTURE_IN_PROCESS_STEP','CONDITIONAL_IN_STEP','CAPTURE_IN_FRICTION','CONDITIONAL_IN_FRICTION','CAPTURE_IN_RISK'].includes(mode))return false;
    if(stageId==='S06'&&f.Field_ID==='DF074'&&mode==='DERIVED')return false;
    return true;
  });
  if(!fields.length)return '';
  if(stageId==='S07'&&fields.length===1&&fields[0].Field_ID==='DF085'){
    const evidence=normalizeArray(typeof effectiveValue==='function'?effectiveValue(fields[0],e):[]).filter(Boolean);
    const labels=evidence.map(x=>typeof economicEvidenceLabel==='function'?economicEvidenceLabel(x):String(x));
    const counts=new Map();
    (e.economicInputs||[]).filter(x=>x.status!=='SUPERSEDED').forEach(x=>{
      const label=typeof economicEvidenceLabel==='function'?economicEvidenceLabel(x.evidence_type||''):String(x.evidence_type||'');
      counts.set(label||'Sin tipo indicado',(counts.get(label||'Sin tipo indicado')||0)+1);
    });
    const summary=[...counts].map(([label,count])=>count+' '+(count===1?'registro':'registros')+' · '+label).join(' | ');
    const onlyHypothesis=counts.size>0&&[...counts.keys()].every(label=>/hip[oó]tesis|supuesto/i.test(label));
    const explanation=onlyHypothesis
      ?'Los valores son supuestos. Aunque AUNEA pueda calcular resultados con ellos, no son costes comprobados del cliente.'
      :'El tipo de evidencia indica cómo se respalda cada dato, no si el cálculo es correcto ni si existe un ahorro. Comprueba los registros de origen antes de presentar los resultados como acreditados.';
    return section('Fiabilidad de los datos económicos','Qué respaldo tienen los costes y valores utilizados en los impactos.','<div class="impact-evidence-compact"><b>Procedencia de los datos</b><span>'+esc(summary||'Sin datos económicos registrados')+'</span><p>'+esc(explanation)+'</p><small>Se obtiene de los impactos registrados. No necesitas rellenarlo de nuevo.</small></div>');
  }
  const signals=stageId==='S04'?asIsComplementarySignals(e).filter(x=>fields.some(f=>f.Field_ID===x.field)):[];
  const master=signals.some(x=>x.field==='DF048')&&!normalizeArray(e.answers?.DF048).includes('MASTER_DATA');
  const quality=signals.some(x=>x.field==='DF055'&&/faltan?|ausente|incomplet|sin informaci[oó]n/i.test(x.message))&&!normalizeArray(e.answers?.DF055).includes('MISSING');
  const suggestions={};
  if(master)suggestions.DF048='<div class="field-help"><b>Dato maestro detectado en los pasos (sin confirmar).</b> <button type="button" class="btn btn-small btn-outline" data-confirm-as-is-suggestion="DF048" data-suggest-value="MASTER_DATA">Confirmar «Dato maestro»</button></div>';
  if(quality)suggestions.DF055='<div class="field-help"><b>Las fricciones describen información ausente o incompleta (sin confirmar).</b> <button type="button" class="btn btn-small btn-outline" data-confirm-as-is-suggestion="DF055" data-suggest-value="MISSING">Confirmar «Campos ausentes»</button></div>';
  const rendered=renderStageFields(fields,e);
  const withSuggestions=Object.entries(suggestions).reduce((html,[fid,hint])=>{
    const start=html.indexOf('data-field="'+fid+'"');
    if(start<0)return html;
    const end=html.indexOf('>',start);
    return end<0?html:html.slice(0,end+1)+hint+html.slice(end+1);
  },rendered);
  const block=section('Datos complementarios de la etapa','Valores derivados y confirmados se reutilizan; solo los hallazgos nuevos requieren confirmación.',`<div class="form-grid">${withSuggestions}</div>`);
  return stageId==='S06'?'<div class="risk-stage-complementary">'+block+'</div>':block;
}
function processPage(){
  const e=currentEng();if(!e)return pageTop('Mapa AS-IS','Abre un estudio para ver su proceso.');
  const steps=activeSteps(e),fr=activeFrictions(e);
  // The client-first editor is the existing consultant-owned surface, not the read-only #session projection.
  if(typeof isProcessEditorWindow==='function'&&isProcessEditorWindow())return clientProcessView(e,steps,fr,e.processTab||'cliente');
  const locked=typeof isAsisConsoleLocked==='function'&&isAsisConsoleLocked(e);
  const top=(typeof canReturnToPg10FromAsis==='function'&&canReturnToPg10FromAsis(e)
    ?'<button class="btn btn-outline" id="returnFromAsisToPg10">Volver a revisión del diagnóstico</button>':'')+
    '<button class="btn btn-primary" id="openSessionDisplayFromProcess">'+(locked?'Vista con cliente abierta ↗':'Vista con cliente ↗')+'</button>';
  return pageTop('Mapa AS-IS','Lo que sabemos del proceso actual, todo en un mismo mapa.',top)
    +(typeof asisConsoleLockNotice==='function'?asisConsoleLockNotice():'')+asisMapPage(e,steps,fr);
}
function impactLayerReviewSummary(e,integrity=[]){
  const rows=e?.economicInputs||[];
  const withEvidence=rows.filter(x=>!!x.evidence_type).length;
  const incomplete=rows.filter((x,i)=>typeof economicRecordCompletenessIssues==='function'&&economicRecordCompletenessIssues(x,i).length).length;
  const issueCount=integrity.length;
  return '<div class="impact-layer-review-summary grid g3">'
    +'<div class="notice '+(rows.length?'good':'info')+'"><b>Impactos registrados</b><br>'+rows.length+'</div>'
    +'<div class="notice '+(withEvidence===rows.length&&rows.length?'good':'info')+'"><b>Con evidencia</b><br>'+withEvidence+' de '+rows.length+'</div>'
    +'<div class="notice '+(issueCount?'warn':'good')+'"><b>Comprobación</b><br>'+(issueCount?issueCount+' pendiente(s)':'Sin inconsistencias pendientes')+'</div>'
    +(incomplete?'<div class="notice warn"><b>Registros incompletos</b><br>'+incomplete+' impacto(s) necesitan completar los campos aplicables a su concepto.</div>':'')
    +'</div>';
}

function asisLayerConfirmBar(layer,done,integrity=[]){
  const labels={map:'Pasos',frictions:'Fricciones',risks:'Riesgos',impact:'Impacto'};
  const next={map:['fricciones','Continuar a Fricciones →'],frictions:['riesgos','Continuar a Riesgos →'],risks:['impacto','Continuar a Impacto →'],impact:['S09','Continuar a Validación y cierre →']}[layer];
  const issues=integrity.length>0;
  const explanation=issues?'<div class="flow-confirm-issues">'+integrity.map(x=>'<span>'+esc(x.message||x.label||String(x))+'</span>').join('')+'</div>'
    :'<div class="field-help">'+(done?'La revisión está confirmada. Puedes avanzar.':'Confirma esta capa para poder continuar.')+'</div>';
  return '<div class="flow-confirm'+(issues?' flow-confirm-needs-review':'')+'"><div><b>'+(done?'Revisión confirmada':issues?'Revisión necesaria':'Revisión pendiente')+'</b>'+explanation+'</div><div class="row-actions">'
    +'<button type="button" class="btn '+(done?'btn-outline':'btn-primary')+'" data-confirm-process-layer="'+layer+'"'+(done?' data-undo-confirmed-layer="1"':'')+(issues?' disabled aria-disabled="true"':'')+'>'+(done?'Deshacer confirmación':layer==='map'?'Confirmar mapa revisado':'Confirmar '+labels[layer])+'</button>'
    +(next?'<button type="button" class="btn btn-primary" '+(layer==='impact'?'data-stage-nav':'data-page')+'="'+next[0]+'"'+(!done?' disabled aria-disabled="true" title="Confirma '+labels[layer]+' antes de avanzar"':'')+'>'+next[1]+'</button>':'')
    +'</div></div>';
}
function consultantLayerPage(title,intro,body,layer,stageId,{questionsFirst=false}={}){
  const e=currentEng();if(!e)return pageTop(title,'Abre primero un estudio.');
  const integrity=typeof processLayerIntegrityIssues==='function'?processLayerIntegrityIssues(e,layer):[],done=!!processLayerState(e)[layer]&&!integrity.length,tabs={map:'Mapa AS-IS',frictions:'Fricciones',risks:'Riesgos',impact:'Impacto'};
  // [AUNEA-FE-RISKS-RECONCILE-111] START — Check completion from risk owner.
  const incompleteRisks=layer==='risks'?(e.risks||[]).filter(r=>typeof riskIncompleteFields==='function'&&riskIncompleteFields(r).length).length:0;
  const reviewCopy=integrity.length?(layer==='risks'
    ?'<div class="field-help">'+(incompleteRisks?('Quedan '+incompleteRisks+' riesgo'+(incompleteRisks===1?'':'s')+' por completar. Revisa los campos pendientes en '+(incompleteRisks===1?'su ficha':'sus fichas')+' antes de confirmar.'):'Quedan datos complementarios de la etapa por revisar antes de confirmar.')+'</div>'
    :'<div class="flow-confirm-issues">'+integrity.map(x=>'<span>'+esc(x.message)+'</span>').join('')+'</div>')
    :'<div class="field-help">'+(done?'La capa está validada.':'Puedes guardar y continuar sin confirmar todavía.')+'</div>';
  // [AUNEA-FE-RISKS-RECONCILE-111] END
  const disabled=integrity.length?' disabled aria-disabled="true" title="Completa los elementos pendientes antes de confirmar"':'';
  // [AUNEA-FE-ASIS-LAYER-PROGRESSION-108] START — Next layer requires current confirmation.
  const next={frictions:{page:'riesgos',label:'Continuar a Riesgos →'},risks:{page:'impacto',label:'Continuar a Impacto →'}}[layer];
  const nextButton=next?'<button type="button" class="btn btn-primary" data-page="'+next.page+'"'+(done?'':' disabled aria-disabled="true" title="Confirma '+tabs[layer]+' antes de avanzar"')+'>'+next.label+'</button>':'';
  // [AUNEA-FE-ASIS-LAYER-PROGRESSION-108] END
  const confirm=asisLayerConfirmBar(layer,done,integrity);
  // [AUNEA-FE-RISKS-SOURCE-110] START — Derived approval and decision context only.
  const riskSources=layer==='risks'?activeSteps(e):[];
  const approvalSources=riskSources.filter(step=>step.step_type==='ST05'||normalizeArray(step.decision_criteria).length);
  // Context is already shown in the relevant derivative fields and risk cards.
  // Avoid a second, contradictory summary of the same AS-IS approvals.
  const riskSuggestions='';
  // [AUNEA-FE-RISKS-SOURCE-110] END
  // [AUNEA-FE-RISKS-RECONCILE-112] START — Incomplete derived sources trigger a notice.
  const sourceGaps=layer==='risks'&&typeof riskDerivedSourceGaps==='function'
    ?[...riskDerivedSourceGaps('DF066',e),...riskDerivedSourceGaps('DF067',e)]:[];
  const sensitivePending=layer==='risks'&&!done&&!normalizeArray(e.answers?.DF073).length;
  const gapsNotice=(sourceGaps.length?'<div class="notice warn"><b>Información incompleta en el mapa</b><p>'+sourceGaps.map(esc).join(' · ')+'</p><small>Completa esos datos en el paso original. Esta página no crea una segunda captura.</small></div>':'')
    +(sensitivePending?'<div class="field-help">Datos sensibles: no hay declaración registrada. Selecciona los tipos acreditados o confirma «Ninguno» cuando corresponda; no se deduce del formato de los documentos.</div>':'');
  // [AUNEA-FE-RISKS-RECONCILE-112] END
  const questions=stageId?((layer==='risks'&&done)
    ?section('Datos complementarios de la etapa','Valores reutilizados de la versión confirmada. Deshaz la confirmación para editar.',
      '<div class="pg05-locked-risk-data">'+(schema?.fields||[]).filter(f=>f.Stage_ID==='S06'&&typeof questionVisible==='function'&&questionVisible(f,e)&&!['RT_RISK','RT_PROCESS_STEP'].includes(String(f.Write_Target||'').split('.')[0])&&!['CAPTURE_IN_RISK','DERIVED'].includes(String(f.Ask_Mode||''))).map(f=>{
        const value=f.Field_ID==='DF074'&&typeof derivedRiskIrreversibility==='function'?derivedRiskIrreversibility(e):(typeof effectiveValue==='function'?effectiveValue(f,e):e.answers?.[f.Field_ID]);
        const shown=typeof formatContextValue==='function'?formatContextValue(f,value):normalizeArray(value).join(' · ');
        return '<div class="pg05-step-io"><b>'+esc(f.Pregunta_o_etiqueta_ES||f.Field_ID)+'</b><span>'+esc(shown||'No consta')+'</span></div>';
      }).join('')+'</div>')
    :layerCanonicalQuestions(e,stageId)+riskSuggestions):'';
  const content=layer==='risks'?(questionsFirst?questions+body+gapsNotice:body+gapsNotice+questions):(questionsFirst?questions+body:body+questions);
  const layerSummary=layer==='impact'?impactLayerReviewSummary(e,integrity):'';
  return pageTop(title,intro,done?'':'<button class="btn btn-outline" data-page="proceso">← Ver mapa AS-IS</button>')+(typeof asisConsoleLockNotice==='function'?asisConsoleLockNotice():'')+asisTemporalBar(e)+'<div class="asis-layer-content'+(done?' asis-layer-confirmed':'')+'">'+content+layerSummary+'</div>'+confirm;
}
// PG05 visual / S04 internal: after client confirmation this is a sufficiency review, not a
// second ProcessStep editor or a second confirmation of the same four-layer client map.
// DEC-050/065: render live owner values; changing facts must go back to the owner.
// [AUNEA-FE-PG05-CONSULTANT-REVIEW-081] START — One ProcessStep owner, one review surface.
let __auneaPg05ExpandedStepId='';
// [AUNEA-FE-PG05-REVIEW-PERSIST-099] START — Retain UI expansion state across renders.
let __auneaPg05OpenFinding=''; // UI only: retain the expanded owner while capture triggers rerender.
// [AUNEA-FE-PG05-REVIEW-PERSIST-099] END
// PG05 review gate: confirmation of the map cannot bypass unresolved visible findings.
function pg05PendingReviewIssues(e){
  if(!e)return ['No hay estudio activo'];
  const d=e.answerDetails||{},a=e.answers||{},issues=[];
  // Each derived block can be confirmed independently. Global sign-off waits for all
  // applicable partial confirmations; no prescribed confirmation order.
  for(const fid of ['DF046','DF047','DF049','DF050']){
    const field=(schema?.fields||[]).find(x=>x.Field_ID===fid);
    if(!field||typeof questionVisible==='function'&&!questionVisible(field,e))continue;
    const source=typeof reusedValue==='function'?reusedValue(fid,e):undefined;
    if(valuePresent(source)&&!(typeof isDerivedConfirmed==='function'&&isDerivedConfirmed(field,e,source)))
      issues.push('Confirma la información recuperada: '+String(field.Pregunta_o_etiqueta_ES||fid)+'.');
  }
  for(const fid of ['DF048','DF052','DF053','DF054','DF055']){
    const f=(schema?.fields||[]).find(x=>x.Field_ID===fid);
    if(!f||typeof questionVisible==='function'&&!questionVisible(f,e))continue;
    const values=a[fid],selected=normalizeArray(values);
    const optionalEmpty=!selected.length&&!valuePresent(values);
    if(optionalEmpty&&!d[fid+'__no_review_needed']){
      // Optional, unrecorded findings do not block the map.
      continue;
    }
    if(optionalEmpty)continue;
    const fingerprint=JSON.stringify(fid==='DF055'?{values,steps:normalizeArray(d.DF055__steps)}:values);
    if(d[fid+'__finding_confirmation']?.fingerprint!==fingerprint)
      issues.push('Confirma la selección de '+String(f.Pregunta_o_etiqueta_ES||fid)+'.');
    if(fid==='DF055'&&!normalizeArray(d.DF055__steps).length)
      issues.push('Asocia los problemas de calidad a uno o más pasos.');
  }
  const duplicates=typeof duplicateEntryRows==='function'?duplicateEntryRows(a.DF051):[];
  const drafts=typeof duplicateEntryDraftRows==='function'?duplicateEntryDraftRows(e,'DF051',a.DF051):[];
  if(drafts.length)issues.push('Resuelve los borradores de reintroducción pendientes.');
  if(duplicates.length){
    const steps=typeof activeSteps==='function'?activeSteps(e):[];
    const frictions=typeof activeFrictions==='function'?activeFrictions(e):[];
    const fingerprint=JSON.stringify({steps:steps.map(x=>[x.id,x.status,x.inputs,x.outputs,x.manual_actions]),frictions:frictions.map(x=>[x.id,x.status,x.friction_type,x.affected_steps,x.observable_signal]),confirmed:duplicates,drafts,dismissed:d.DF051__dismissed||[]});
    if(d.DF051__section_confirmation?.fingerprint!==fingerprint)issues.push('Valida el hallazgo de reintroducción.');
  }
  return issues;
}
function consultantStepsReviewPage(e){
  const confirmations=processLayerState(e),mapConfirmed=!!confirmations.map&&!pg05PendingReviewIssues(e).length;
  const steps=activeSteps(e),frictions=activeFrictions(e);
  const fields=(schema?.fields||[]).filter(f=>f.Stage_ID==='S04'&&Number(f.Field_ID.slice(2))>=46&&Number(f.Field_ID.slice(2))<=55);
  const byId=new Map(steps.map((s,i)=>[String(s.id),String(i+1)+'. '+String(s.step_name||'Paso sin nombre')]));
  const list=(values,set)=>normalizeArray(values).filter(v=>v!==null&&v!==undefined&&v!=='')
    .map(v=>labelFrom(set,v)||String(v)).join(', ')||'No consta';
  const time=v=>v===null||v===undefined||v===''?'No consta':String(v)+' min';
  const route=id=>id==='__END__'?'Fin del proceso':byId.get(String(id))||'Pendiente de identificar';
  const stepCards=steps.map((s,i)=>{
    const decision=typeof processDecisionStep==='function'&&processDecisionStep(s);
    const detail=[
      ['Entradas',list(s.inputs,'OS_ARTIFACT_TYPE')],
      ['Salidas',list(s.outputs,'OS_ARTIFACT_TYPE')],
      ['Acciones manuales',list(s.manual_actions,'OS_MANUAL_ACTION')],
      ['Automatización actual',labelFrom('OS_AUTOMATION_STATE',s.automation_state)||'No consta'],
      ['Canales de comunicación',list(s.communication_channels,'OS_COMM_CHANNEL')],
      ['Frecuencia de error',s.error_rate?.value==null?'No consta':String(s.error_rate.value)+(s.error_rate.mode==='percent'?' %':' casos'+(s.error_rate.period?' / '+s.error_rate.period:''))],
      ['Siguiente paso'+(decision?' (SÍ)':''),route(s.normal_next_step)]
    ];
    if(decision)detail.push(['Criterio de decisión',list(s.decision_criteria,'OS_DECISION_CRITERIA')+(s._details?.decision_criteria?' · '+s._details.decision_criteria:'')]);
    if(s.exception_path)detail.push(['Ruta alternativa'+(decision?' (NO)':''),route(s.exception_path.destination_step)+(s.exception_path.condition?' · '+s.exception_path.condition:'')]);
    if(s.notes)detail.push(['Nota',s.notes]);
    return '<article class="pg05-step-card" data-pg05-step="'+attr(s.id)+'">'
      +'<div class="pg05-step-top"><span class="pg05-step-number">'+(i+1)+'</span><div class="pg05-step-heading">'
      +'<b>'+esc(s.step_name||'Paso sin nombre')+'</b><span>'+esc(labelFrom('OS_STEP_TYPE',s.step_type)||'Tipo pendiente')
      +' · '+esc(labelFrom('OS_ACTOR_ROLE',s.actor)||'Responsable pendiente')+' · '+esc(labelFrom('OS_TOOL_CATEGORY',s.tool)||'Sin herramienta')+'</span>'
      +'</div><button type="button" class="btn btn-small btn-outline" data-edit-step="'+attr(s.id)+'">Editar</button></div>'
      +'<div class="pg05-step-metrics"><span><small>Activo</small>'+esc(time(s.active_time))+'</span>'
      +'<span><small>Espera</small>'+esc(time(s.wait_time))+'</span>'
      +'<span><small>Retrabajo</small>'+esc(time(s.rework_time))+'</span></div>'
      +'<div class="pg05-step-io"><span><b>Entradas:</b> '+esc(list(s.inputs,'OS_ARTIFACT_TYPE'))+'</span>'
      +'<span><b>Salidas:</b> '+esc(list(s.outputs,'OS_ARTIFACT_TYPE'))+'</span></div>'
      +'<details class="pg05-step-details" data-pg05-step-detail="'+attr(s.id)+'"'+(__auneaPg05ExpandedStepId===String(s.id)?' open':'')+'>'
      +'<summary>Ver detalle del paso</summary><dl class="pg05-step-facts">'
      +detail.map(([label,value])=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd></div>').join('')+'</dl>'
      +'<div class="pg05-step-tools"><button type="button" class="btn btn-small btn-outline" data-move-step-up="'+attr(s.id)+'"'+(i===0?' disabled':'')+'>Subir</button>'
      +'<button type="button" class="btn btn-small btn-outline" data-move-step-down="'+attr(s.id)+'"'+(i===steps.length-1?' disabled':'')+'>Bajar</button>'
      +'<button type="button" class="btn btn-small btn-outline" data-delete-step="'+attr(s.id)+'">Eliminar paso</button></div></details></article>';
  }).join('');
  const signals=asIsComplementarySignals(e),signalFor=fid=>signals.find(x=>x.field===fid);
  const sourceLabels={
    DF046:'Herramientas de los pasos',DF047:'Entradas y salidas del mapa',DF048:'Referencias registradas en los pasos',
    DF049:'Documentos de entrada y salida',DF050:'Canales registrados por paso',
    DF051:'Acciones manuales de copia o introducción de datos y problemas registrados',DF052:'Control documental declarado',
    DF053:'Búsqueda manual de información y problemas registrados',DF054:'Transferencias entre herramientas',DF055:'Evidencia de calidad en fricciones'
  };
  // [AUNEA-FE-PG05-DISCOVERY-084] START — Optional discovery on the same canonical DF054 answer.
  // Automatic candidates remain neutral; other pairs can be confirmed by the consultant,
  // so absence of an inference never makes a valid finding impossible to record.
  const manualHandoffControl=()=>{
    const detected=typeof stepSystemHandoffCandidates==='function'?stepSystemHandoffCandidates(e):[];
    const excluded=new Set((typeof duplicateEntryRows==='function'?duplicateEntryRows(e.answers?.DF051):[])
      .map(x=>String(x.from)+':'+String(x.to)));
    const confirmed=new Set(normalizeArray(e.answers?.DF054).map(String));
    const detectIds=new Set(detected.map(x=>String(x.value)));
    const possible=[];
    for(const from of steps)for(const to of steps){
      if(from.id===to.id||!from.tool||!to.tool||String(from.tool)===String(to.tool))continue;
      if(excluded.has(String(from.id)+':'+String(to.id)))continue;
      const value='pair:'+from.id+':'+to.id;
      if(detectIds.has(value))continue;
      possible.push({value,label:(byId.get(String(from.id))||from.step_name)+' ('+(labelFrom('OS_TOOL_CATEGORY',from.tool)||from.tool)+') → '
        +(byId.get(String(to.id))||to.step_name)+' ('+(labelFrom('OS_TOOL_CATEGORY',to.tool)||to.tool)+')'});
    }
    const manual=possible.filter(x=>confirmed.has(x.value));
    const rest=possible.filter(x=>!confirmed.has(x.value));
    const hints=detected.length?'<p class="pg05-discovery-hint">Revisa los intercambios identificados por el mapa y marca solo los que realmente son manuales.</p>':'';
    const suggested=detected.length?'<div class="pg05-handoff-options"><b>Candidatos del mapa</b>'+multiChoices('DF054',detected,e.answers?.DF054)+'</div>':'';
    const other=manual.length||rest.length?'<details class="pg05-manual-pairs"'+(manual.length?' open':'')+'>'
      +'<summary>'+(detected.length?'Otros pares de pasos entre sistemas':'Seleccionar pasos entre sistemas')+'</summary>'
      +'<div class="pg05-handoff-options">'+multiChoices('DF054',manual.concat(rest),e.answers?.DF054)+'</div></details>':'';
    return hints+suggested+other+(!detected.length&&!possible.length
      ?'<p class="pg05-discovery-hint">No hay pares de pasos con herramientas distintas. Comprueba las herramientas en el editor del mapa si el intercambio existe.</p>':'');
  };
  // [AUNEA-FE-PG05-DISCOVERY-084] END
  const current=e.answers||{},derivedCards=[],findingCards=[];
  for(const f of fields){
    const fid=f.Field_ID,mode=String(f.Ask_Mode||''),reuse=typeof reusedValue==='function'?reusedValue(fid,e):undefined;
    const derived=mode==='DERIVE_AND_CONFIRM',suggest=mode==='SYSTEM_SUGGEST_THEN_CONFIRM';
    const explicit=current[fid],hasExplicit=valuePresent(explicit),hasReuse=valuePresent(reuse);
    const visible=typeof questionVisible==='function'&&questionVisible(f,e);
    const signal=signalFor(fid);
    let status='',detail='',kind='unknown',requiresReview=false;
    if(derived){
      const confirmed=hasReuse&&typeof isDerivedConfirmed==='function'&&isDerivedConfirmed(f,e,reuse);
      status=confirmed?'Derivado y confirmado':hasReuse?'Derivado · pendiente de validar':'No hay valores que derivar';
      kind=confirmed?'confirmed':hasReuse?'derived':'unknown';
      detail=hasReuse?formatContextValue(f,reuse):'No consta en los pasos';
      requiresReview=!!(visible&&hasReuse&&!confirmed);
    }else if(suggest){
      const count=fid==='DF051'&&typeof duplicateEntryRows==='function'?duplicateEntryRows(explicit).length:normalizeArray(explicit).length;
      const candidate=fid==='DF051'?!!signal:fid==='DF053'?hasReuse:
        fid==='DF054'&&typeof stepSystemHandoffCandidates==='function'&&stepSystemHandoffCandidates(e).length>0;
      const acknowledged=!!(count&&e.answerDetails?.[fid+'__finding_confirmation']?.fingerprint===JSON.stringify(explicit));
      status=count?(fid==='DF051'||acknowledged?'Hallazgo confirmado':'Datos registrados · pendientes de validar'):candidate?'Posible hallazgo · por validar':'No consta hallazgo';
      kind=count?(fid==='DF051'||acknowledged?'confirmed':'review'):candidate?'review':'unknown';
      if(fid==='DF051')detail=[count?count+' reintroducción(es) confirmada(s): '+duplicateEntryRows(explicit).map(x=>String(x.data)+' ('+(byId.get(String(x.from))||x.from)+' → '+(byId.get(String(x.to))||x.to)+')').join(' · ')+'.':'',signal?.message||(!count?'No hay reintroducciones confirmadas. Puedes registrar una manualmente si existe.':'')].filter(Boolean).join(' ');
      else if(fid==='DF053'){
        // Keep the actual human-confirmed answer and new machine-derived evidence distinct.
        // A later SEARCH action or a friction may add candidates; neither silently overwrites
        // the saved answer nor disappears behind the "confirmed" state.
        const order=new Map(steps.map((s,i)=>[String(s.id),i]));
        const sortIds=ids=>ids.slice().sort((a,b)=>(order.get(String(a))??Infinity)-(order.get(String(b))??Infinity));
        const displayIds=ids=>sortIds(ids).map(id=>byId.get(String(id))||'Paso no disponible').join(' · ');
        const validated=normalizeArray(explicit);
        const validatedIds=new Set(validated.map(String));
        const discovered=normalizeArray(reuse).filter(id=>!validatedIds.has(String(id)));
        if(discovered.length){
          status=validated.length?'Datos registrados · nuevos candidatos por revisar':'Posible hallazgo · por validar';
          kind='review';
        }
        detail=[validated.length?'Seleccionados: '+displayIds(validated):'',
          discovered.length?(validated.length?'Nuevos candidatos: ':'Candidatos detectados: ')+displayIds(discovered):'']
          .filter(Boolean).join(' | ')||'Sin búsquedas identificadas';
      }
      else if(fid==='DF054'){
        const candidates=typeof stepSystemHandoffCandidates==='function'?stepSystemHandoffCandidates(e):[];
        detail=count?count+' intercambio(s) seleccionado(s).':candidates.length
          ?'Posibles traspasos de información entre pasos: '+candidates.map(x=>x.label).join(' · ')+'. Confirma sólo los que se realizan manualmente.'
          :'No se han identificado intercambios manuales; puedes revisar otros pares si conoces alguno.';
      }else detail=hasExplicit?formatContextValue(f,explicit):signal?.message||'No hay información confirmada';
      // Absence of a detected candidate must never prevent manual discovery.
      // Field ownership and the original canonical validation remain unchanged.
      requiresReview=true;
    }else{
      const confirmedSelection=hasExplicit&&!!(e.answerDetails?.[fid+'__finding_confirmation']?.fingerprint===JSON.stringify(explicit));
      status=hasExplicit?(fid==='DF055'&&!confirmedSelection?'Dato registrado · pendiente de validar':'Dato registrado'):signal?'Indicio · pendiente de validar':'No consta · condicional';
      kind=hasExplicit?(fid==='DF055'&&!confirmedSelection?'review':'confirmed'):signal?'review':'unknown';
      detail=hasExplicit?formatContextValue(f,explicit):signal?.message||'No hay información acreditada; no bloquea por sí solo';
      if(fid==='DF055'&&hasExplicit){const linked=normalizeArray(e.answerDetails?.DF055__steps).map(String);detail+=' · Pasos afectados: '+(linked.length?linked.map(id=>byId.get(id)||id).join(' · '):'pendientes de identificar');}
      // CONDITIONAL_ASK is optional, not inaccessible. A consultant can discover
      // master-data, document-version or quality issues without a prior Pain/Step signal.
      requiresReview=true;
    }
    // [AUNEA-FE-PG05-CONFIRM-UNDO-094] START — Visible, reversible confirmation actions.
    const quickValue=fid==='DF048'?'MASTER_DATA':fid==='DF055'?'MISSING':null;
    const quickEvidence=fid==='DF048'?!!signal:fid==='DF055'&&!!signal&&/faltan?|ausente|incomplet|sin informaci[oó]n/i.test(signal.message);
    const quickSelected=quickValue&&normalizeArray(explicit).includes(quickValue);
    const quickAction=quickValue&&quickEvidence?(quickSelected
      ?'<button type="button" class="btn btn-small btn-outline" data-undo-as-is-suggestion="'+fid+'" data-suggest-value="'+quickValue+'">'+(fid==='DF048'?'Deshacer confirmación':'Quitar sugerencia')+'</button>'
      :'<button type="button" class="btn btn-small btn-primary" data-confirm-as-is-suggestion="'+fid+'" data-suggest-value="'+quickValue+'">'+(fid==='DF048'?'Confirmar dato maestro':'Aplicar sugerencia de campos ausentes')+'</button>'):'';
    // Review is a live view of the ProcessStep owner. Editing opens the existing
    // step controls with their actual selections; it never edits a duplicate answer.
    // [AUNEA-FE-PG05-SOURCE-SELECTION-104] START — Canonical options, checked from live step owners.
    // Global review is a single selection, not four repetitive reviews per process step.
    const sourceSet=fid==='DF046'?'OS_TOOL_CATEGORY':fid==='DF047'||fid==='DF049'?'OS_ARTIFACT_TYPE':fid==='DF050'?'OS_COMM_CHANNEL':null;
    const sourceAllowed=fid==='DF049'?new Set(['FORM','EMAIL','TEXT','PDF','DOC','SHEET','IMAGE']):null;
    const initialSourceValues=normalizeArray(reuse).map(String);
    const selectionStored=e.answerDetails?.[fid+'__global_review'];
    const currentSourceValues=selectionStored&&JSON.stringify(selectionStored.base)===JSON.stringify(initialSourceValues)
      ?selectionStored.values:initialSourceValues;
    const selectedGlobal=new Set(normalizeArray(currentSourceValues).map(String));
    // [AUNEA-FE-PG05-CANONICAL-CHOICES-106] START — Same governed option set.
    const globalChoices=sourceSet?fieldOptions(sourceSet).filter(o=>!sourceAllowed||sourceAllowed.has(String(o.value))):[];
    // [AUNEA-FE-PG05-CANONICAL-CHOICES-106] END
    const sourceEditor=derived&&hasReuse&&kind!=='confirmed'&&sourceSet
      ?'<div class="pg05-source-review"><b>Opciones recuperadas del mapa</b><small>Las opciones de la última revisión aparecen marcadas; puedes modificar la selección global.</small>'
       +selectedHtml('pg05_review_'+fid,globalChoices,[...selectedGlobal],{wrapped:true,preferredValues:initialSourceValues,detailId:'pg05_other_'+fid,detailValue:selectionStored?.otherText||''})
       +'</div>':'';
    // [AUNEA-FE-PG05-SOURCE-SELECTION-104] END
    // [AUNEA-FE-PG05-GLOBAL-REVIEW-105] START — selected values from process owner.
    const derivedAction=derived&&hasReuse?sourceEditor+'<div class="pg05-field-action pg05-field-confirmation">'+(kind==='confirmed'
      ?'<button type="button" class="btn btn-small btn-outline" data-undo-derived="'+fid+'">Deshacer confirmación</button>'
      :'<button type="button" class="btn btn-small btn-primary" data-confirm-derived="'+fid+'">Confirmar valor</button>')+'</div>':'';
    // [AUNEA-FE-PG05-GLOBAL-REVIEW-105] END
    // A candidate is not an accepted fact. Open the canonical structured owner
    // explicitly instead of presenting a misleading one-click confirmation.
    // [AUNEA-FE-PG05-UNIFIED-CONFIRM-107] START — Shared confirm / undo semantics.
    const uniformFields=['DF048','DF052','DF053','DF054','DF055'];
    const uniform=fid!=='DF051'&&uniformFields.includes(fid);
    const uniformFingerprint=JSON.stringify(fid==='DF055'?{values:explicit,steps:normalizeArray(e.answerDetails?.DF055__steps)}:explicit);
    const uniformConfirmed=uniform&&!!e.answerDetails?.[fid+'__finding_confirmation']&&e.answerDetails[fid+'__finding_confirmation'].fingerprint===uniformFingerprint;
    const uniformNoReview=uniform&&!!e.answerDetails?.[fid+'__no_review_needed'];
    const uniformLocked=uniform&&(uniformConfirmed||uniformNoReview);
    // [AUNEA-FE-PG05-UNIFIED-CONFIRM-107] END
    if(uniform){
      if(uniformNoReview){status='Sin información que validar';kind='confirmed';}
      else if(uniformConfirmed){status='Confirmado';kind='confirmed';}
      else{status=hasExplicit?'Pendiente de confirmar':'Pendiente de validar';kind='review';}
      if(fid==='DF053'&&!uniformLocked&&normalizeArray(reuse).some(id=>!normalizeArray(explicit).map(String).includes(String(id)))){
        status=hasExplicit?'Datos registrados · nuevos candidatos por revisar':'Candidatos detectados · pendientes de validar';
        kind='review';
      }
    }
    const mapReviewValues=fid==='DF053'?normalizeArray(reuse).map(String)
      :fid==='DF054'&&typeof stepSystemHandoffCandidates==='function'
        ?stepSystemHandoffCandidates(e).map(x=>String(x.id||x.key||'')).filter(Boolean)
        :[];
    const chosenReviewValues=normalizeArray(explicit).map(x=>typeof x==='object'?String(x.id||x.key||''):String(x)).filter(Boolean);
    const omittedMapValues=mapReviewValues.filter(x=>!chosenReviewValues.includes(x));
    const extraReviewValues=chosenReviewValues.filter(x=>mapReviewValues.length&&!mapReviewValues.includes(x));
    const uniformWarning=uniform&&!uniformLocked&&['DF053','DF054'].includes(fid)
      ?(omittedMapValues.length?'<div class="pg05-review-notice">Advertencia: '+omittedMapValues.length+' opción(es) recuperada(s) del mapa no están seleccionadas. Comprueba que la exclusión es correcta.</div>':'')
       +(extraReviewValues.length?'<div class="pg05-review-notice">Nota: '+extraReviewValues.length+' opción(es) seleccionada(s) no proceden del mapa. Comprueba su evidencia antes de confirmar.</div>':'')
      :'';
    const uniformAction=uniform
      ?uniformLocked
        ?'<button type="button" class="btn btn-small btn-outline" data-pg05-unlock="'+fid+'">Deshacer confirmación</button>'
        :(fid==='DF054'&&!hasExplicit?'':'<button type="button" class="btn btn-small btn-primary" data-pg05-confirm-finding="'+fid+'"'+(!hasExplicit&&fid!=='DF053'?' disabled':'')+'>Confirmar selección</button>')
      :'';
    // [AUNEA-FE-PG05-CANDIDATE-096] START — Open canonical capture for a candidate.
    const findingOpenAction=fid!=='DF051'&&!uniform&&!quickAction&&kind==='review'&&!hasExplicit
      ?'<button type="button" class="btn btn-small btn-primary" data-open-pg05-finding="'+fid+'">Validar hallazgo</button>':'';
    // [AUNEA-FE-PG05-CANDIDATE-096] END
    const df051Fingerprint= fid==='DF051'?JSON.stringify({
      steps:steps.map(x=>[x.id,x.status,x.inputs,x.outputs,x.manual_actions]),
      frictions:frictions.map(x=>[x.id,x.status,x.friction_type,x.affected_steps,x.observable_signal]),
      confirmed:typeof duplicateEntryRows==='function'?duplicateEntryRows(e.answers?.DF051):[],
      drafts:typeof duplicateEntryDraftRows==='function'?duplicateEntryDraftRows(e,'DF051',e.answers?.DF051):[],
      dismissed:e.answerDetails?.DF051__dismissed||[]
    }):'';
    const df051Validated=fid==='DF051'&&e.answerDetails?.DF051__section_confirmation?.fingerprint===df051Fingerprint;
    if(fid==='DF051'){status=df051Validated?'Confirmado':'Pendiente de validar';kind=df051Validated?'confirmed':'review';}
    const df051HasDrafts=fid==='DF051'&&typeof duplicateEntryDraftRows==='function'&&duplicateEntryDraftRows(e,'DF051',e.answers?.DF051).length>0;
    const df051Action=fid==='DF051'?'<button type="button" class="btn btn-small '+(df051Validated?'btn-outline':'btn-primary')+'" data-pg05-validate-section="DF051"'+(!df051Validated&&df051HasDrafts?' disabled title="Revisa o descarta primero las reintroducciones pendientes"':'')+'>'+(df051Validated?'Deshacer validación':'Validar hallazgo')+'</button>':'';
    const noReviewKey=fid+'__no_review_needed';
    const noReviewNeeded=!!e.answerDetails?.[noReviewKey];
    const noReviewAvailable=!uniform&&!hasExplicit&&!signal&&!hasReuse&&['DF046','DF047','DF049','DF050','DF052','DF053','DF054','DF055'].includes(fid)&&!(fid==='DF051'&&typeof duplicateEntryDraftRows==='function'&&duplicateEntryDraftRows(e,'DF051',explicit).length);
    if(noReviewAvailable){status=noReviewNeeded?'Sin validación pendiente':'Sin información que validar';kind=noReviewNeeded?'confirmed':'unknown';}
    const noReviewAction=uniform?(uniformLocked||hasExplicit?'':'<button type="button" class="btn btn-small btn-outline" data-pg05-no-review="'+fid+'">No hay validación que hacer</button>'):noReviewAvailable?'<button type="button" class="btn btn-small btn-outline" data-pg05-no-review="'+fid+'">'+(noReviewNeeded?'Deshacer confirmación':'No hay validación que hacer')+'</button>':'';
    const reviewConfirmationAction=!uniform&&['DF053','DF054','DF055'].includes(fid)&&hasExplicit?'<button type="button" class="btn btn-small '+(e.answerDetails?.[fid+'__finding_confirmation']?.fingerprint===uniformFingerprint?'btn-outline':'btn-primary')+'" data-pg05-confirm-finding="'+fid+'">'+(e.answerDetails?.[fid+'__finding_confirmation']?.fingerprint===uniformFingerprint?'Deshacer confirmación':'Confirmar selección')+'</button>':'';
    const findingUndoAction=''; // DF051 reversibility lives on each confirmed row, not a second card action.
    const inlineDuplicate=fid==='DF051'&&requiresReview;
    const action=derived?(derivedAction+(noReviewAvailable?'<div class="pg05-field-action">'+noReviewAction+'</div>':''))
      :uniform?'<div class="pg05-field-action">'+quickAction+uniformAction+noReviewAction
        +(uniformLocked?'':uniformWarning+'<details class="pg05-discovery-control" open><summary>Revisar datos opcionales</summary><div class="pg05-inline-review" data-pg05-finding-editor="'+fid+'">'+(fid==='DF054'?manualHandoffControl():renderStageFields([f],e))+'</div></details>')+'</div>'
      :requiresReview?'<div class="pg05-field-action">'+quickAction+findingOpenAction+findingUndoAction+reviewConfirmationAction+df051Action+noReviewAction
        +(inlineDuplicate?'<details class="pg05-discovery-control" open><summary>Revisar reintroducción de datos</summary><div class="pg05-inline-duplicate" data-pg05-finding-editor="DF051">'+(df051Validated?'<div class="field-help">La sección está confirmada. Pulsa Deshacer validación para editar.</div>':renderStageFields([f],e))+'</div></details>':'')+'</div>':'';
    // [AUNEA-FE-PG05-CONFIRM-UNDO-094] END
    const conceptHelp=fid==='DF051'
      ?'<div class="pg05-concept-help"><p><b>¿Qué es una reintroducción?</b> Volver a introducir manualmente datos que ya estaban disponibles.</p><p><b>Ejemplo:</b> copiar al ERP los datos de una factura recibida anteriormente.</p><p>Solo se confirma si se identifican la información, el origen y el destino.</p></div>'
      :fid==='DF054'
      ?'<div class="pg05-concept-help"><p><b>¿Qué es un intercambio manual?</b> Transferir información entre pasos, personas o herramientas mediante una acción humana, sin que necesariamente se vuelvan a introducir los datos.</p><p><b>Ejemplo:</b> enviar por correo un PDF de factura para que otra persona lo apruebe.</p><p>Una transferencia manual no demuestra por sí sola una reintroducción.</p></div>'
      :'';
    const card='<article class="pg05-field pg05-field--'+kind+'" data-pg05-field="'+fid+'">'
      +'<div class="pg05-field-top"><b>'+esc(f.Pregunta_o_etiqueta_ES||fid)+'</b>'
      +'<span class="pg05-state-label">'+esc(status)+'</span></div>'
      +'<div class="pg05-field-value">'+esc(detail)+'</div>'
      +'<small>Fuente: '+esc(sourceLabels[fid]||'Información registrada')+'</small>'+conceptHelp+action+'</article>';
    (derived?derivedCards:findingCards).push(card);
  }
  const integrity=typeof processLayerIntegrityIssues==='function'?processLayerIntegrityIssues(e,'map'):[];
  for(const message of pg05PendingReviewIssues(e))integrity.push({message});
  const locked=typeof isAsisConsoleLocked==='function'&&isAsisConsoleLocked(e);
  const clientReturn=locked?'<button type="button" class="btn btn-outline" id="pg05GoToClientEditor">Ir a la vista con cliente</button>':'';
  const statusHtml=mapConfirmed
    ?'<div class="pg05-status pg05-status--ok"><b>Mapa confirmado con el cliente.</b> La revisión interna reutiliza los mismos pasos.</div>'
    :'<div class="pg05-status pg05-status--review"><b>Confirmación del mapa pendiente de revalidación.</b> '+(confirmations.map_at?'Hay una confirmación anterior registrada, pero no consta vigente.':'Esta versión todavía no consta confirmada.')+' Revisa la versión actual antes de confirmar.</div>';
  // Match the shared layer confirmation card used by Fricciones/Riesgos: status, action and next together.
  const mapConfirm=asisLayerConfirmBar('map',mapConfirmed,integrity);
  return pageTop('Pasos','Revisión interna del AS-IS; los datos del cliente se capturan una sola vez.',
      mapConfirmed?'':'<button type="button" class="btn btn-outline" data-page="proceso">Ver mapa AS-IS</button>')
    +asisTemporalBar(e)
    +'<div class="pg05-review'+(mapConfirmed?' asis-layer-confirmed':'')+'">'+(typeof asisConsoleLockNotice==='function'?asisConsoleLockNotice():'')
    +statusHtml
    +section('1. Proceso registrado','Consulta la secuencia. Despliega detalles y edita cualquier paso en su mismo registro.',
      '<div class="pg05-step-list">'+(stepCards||'<div class="pg05-empty">No hay pasos intermedios registrados.</div>')+'</div>'
      +'<details class="pg05-add-options"><summary>Gestionar pasos</summary><div class="pg05-step-tools">'
      +'<button type="button" class="btn btn-small btn-outline" id="addStep">Añadir paso</button>'
      +'<button type="button" class="btn btn-small btn-outline" id="addMultipleSteps">Añadir varios pasos</button>'
      +'<button type="button" class="btn btn-small btn-outline" id="addStepTemplate">Plantilla de paso</button>'
      +'</div></details>')
    +section('2. Información recuperada del mapa','Cuatro derivaciones calculadas a partir del ProcessStep actual; cada confirmación individual se conserva mientras la fuente no cambie.',
      '<div class="pg05-field-grid">'+derivedCards.join('')+'</div>')
    +section('3. Hallazgos y datos condicionales','Los datos detectados se reutilizan. Si identificas un problema que no aparece en el mapa, puedes registrarlo de forma opcional en su campo.',
      '<div class="pg05-field-list">'+findingCards.join('')+'</div>')
    +section('4. Continuidad del diagnóstico','La edición del mapa se hace aquí sobre el mismo registro. Los hallazgos condicionales sin dato no impiden por sí solos avanzar.',
      (integrity.length?'<div class="pg05-status pg05-status--review"><b>Integridad del mapa pendiente</b>'
        +integrity.map(x=>'<p>'+esc(x.message||x.label)+'</p>').join('')+'</div>':'')
      +mapConfirm
      +'<div class="pg05-footer"><span>'+(locked?'La vista con cliente mantiene la edición activa':'Las correcciones se guardan en el mapa propietario')+'</span>'
      +clientReturn+'</div>')+'</div>';
}
// [AUNEA-FE-PG05-CONSULTANT-REVIEW-081] END
function consultantStepsPage(){
  const e=currentEng();if(!e)return pageTop('Pasos','Abre primero un estudio.');
  // Before the client confirms the map, keep the existing editor and its confirmation contract.
  if(!activeSteps(e).length&&!processLayerState(e).map&&!processLayerState(e).map_at)return consultantLayerPage('Pasos','Añade, edita o elimina las actividades reales del proceso.',stepsEditor(e,activeSteps(e),activeFrictions(e)),'map','S04');
  return consultantStepsReviewPage(e);
}
function consultantFrictionsPage(){
  const e=currentEng();return consultantLayerPage('Fricciones','Registra los problemas de los pasos y su evidencia.',frictionsEditor(e,activeSteps(e),activeFrictions(e)),'frictions','S05');
}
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
function consultantImpactPage(){
  const e=currentEng();return consultantLayerPage('Impacto','Consulta los datos existentes y añade sólo los costes o tiempos que falten.',economicBuilder(e),'impact','S07');
}
// [AUNEA-FE-ASIS-UX-072] END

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

// [AUNEA-FE-PG05-FINDING-ACTIONS-098] START — Delegation survives redraws and binds even after data changes.
if(typeof document!=='undefined'&&!document.__auneaPg05FindingActionsBound){
  document.__auneaPg05FindingActionsBound=true;
  document.addEventListener('click',ev=>{
    const open=ev.target?.closest?.('[data-open-pg05-finding]');
    if(open){
      ev.preventDefault();
      const fid=open.getAttribute('data-open-pg05-finding');
      const card=open.closest('[data-pg05-field]');
      const editor=card?.querySelector('[data-pg05-finding-editor]');
      if(!editor||editor.getAttribute('data-pg05-finding-editor')!==fid)return;
      __auneaPg05OpenFinding=fid;
      editor.open=true;
      editor.scrollIntoView?.({block:'nearest'});
      const first=editor.querySelector('input:not([type="hidden"]),button,select,textarea');
      first?.focus?.({preventScroll:true});
      return;
    }
    const sourceOption=ev.target?.closest?.('[data-pg05-source-option]');
    if(sourceOption){
      // Checkbox updates are applied by the change handler below; avoid click-level rerenders.
      return;
    }
    const globalValidation=ev.target?.closest?.('[data-pg05-validate-section="DF051"]');
    if(globalValidation){
      ev.preventDefault();
      const e=currentEng();if(!e)return;
      const details=e.answerDetails||(e.answerDetails={}),key='DF051__section_confirmation';
      if(details[key])delete details[key];
      else {
        if(typeof duplicateEntryDraftRows==='function'&&duplicateEntryDraftRows(e,'DF051',e.answers?.DF051).length){
          if(typeof toast==='function')toast('Confirma o descarta las reintroducciones pendientes antes de validar el hallazgo.');
          return;
        }
        const steps=activeSteps(e),frictions=activeFrictions(e);
        const fingerprint=JSON.stringify({
          steps:steps.map(x=>[x.id,x.status,x.inputs,x.outputs,x.manual_actions]),
          frictions:frictions.map(x=>[x.id,x.status,x.friction_type,x.affected_steps,x.observable_signal]),
          confirmed:typeof duplicateEntryRows==='function'?duplicateEntryRows(e.answers?.DF051):[],
          drafts:typeof duplicateEntryDraftRows==='function'?duplicateEntryDraftRows(e,'DF051',e.answers?.DF051):[],
          dismissed:details.DF051__dismissed||[]
        });
        details[key]={fingerprint,confirmedAt:now()};
      }
      e.updatedAt=now();markDirty('Validación global de reintroducciones revisada');render();return;
    }
    const unlock=ev.target?.closest?.('[data-pg05-unlock]');
    if(unlock){
      ev.preventDefault();
      const e=currentEng(),fid=unlock.dataset.pg05Unlock;
      if(!e||!['DF048','DF052','DF053','DF054','DF055'].includes(fid))return;
      const d=e.answerDetails||(e.answerDetails={});
      delete d[fid+'__finding_confirmation'];delete d[fid+'__no_review_needed'];
      e.updatedAt=now();markDirty('Deshacer confirmación '+fid);render();return;
    }
    // [AUNEA-FE-PG05-REVIEW-ACTIONS-101] START — Versioned finding confirmation.
    const review=ev.target?.closest?.('[data-pg05-confirm-finding]');
    if(review){
      ev.preventDefault();
      const e=currentEng(),fid=review.getAttribute('data-pg05-confirm-finding');
      if(!e||!['DF048','DF052','DF053','DF054','DF055'].includes(fid))return;
      if(fid==='DF054'){
        const selected=[...document.querySelectorAll('[data-pg05-finding-editor="DF054"] [data-multi="DF054"]:checked')].map(x=>x.value);
        const unique=[...new Set(selected)];
        if(!unique.length){
          if(typeof toast==='function')toast('Selecciona al menos un intercambio o utiliza «No hay validación que hacer».');
          return;
        }
        if(JSON.stringify(normalizeArray(e.answers?.DF054))!==JSON.stringify(unique))setAnswer('DF054',unique);
      }
      if(fid==='DF053'&&!valuePresent(e.answers?.DF053)){
        const selected=[...document.querySelectorAll('[data-pg05-finding-editor="DF053"] [data-multi="DF053"]:checked')].map(x=>x.value);
        const candidates=selected.length?selected:(typeof reusedValue==='function'?normalizeArray(reusedValue('DF053',e)):[]);
        if(candidates.length)setAnswer('DF053',candidates);
      }
      if(fid==='DF055'&&normalizeArray(e.answers?.DF055).length&&!normalizeArray(e.answerDetails?.DF055__steps).length){
        if(typeof toast==='function')toast('Selecciona al menos un paso donde ocurre el problema de calidad.');
        return;
      }
      const details=e.answerDetails||(e.answerDetails={}),key=fid+'__finding_confirmation',fingerprint=JSON.stringify(fid==='DF055'?{values:e.answers?.[fid],steps:normalizeArray(e.answerDetails?.DF055__steps)}:e.answers?.[fid]);
      if(details[key]?.fingerprint===fingerprint)delete details[key];
      else {details[key]={fingerprint,confirmedAt:now()};delete details[fid+'__no_review_needed'];}
      e.updatedAt=now();markDirty('Confirmación revisada');render();return;
    }
    // [AUNEA-FE-PG05-REVIEW-ACTIONS-101] END
    const noReview=ev.target?.closest?.('[data-pg05-no-review]');
    if(noReview){
      ev.preventDefault();
      const e=currentEng(),fid=noReview.getAttribute('data-pg05-no-review');
      if(!e||!['DF046','DF047','DF048','DF049','DF050','DF051','DF052','DF053','DF054','DF055'].includes(fid))return;
      const detail=e.answerDetails||(e.answerDetails={}),key=fid+'__no_review_needed';
      if(detail[key])delete detail[key];
      else detail[key]={acknowledgedAt:now()};
      const pane=document.querySelector('#content'),previous=pane?.scrollTop||0,position=typeof window!=='undefined'?window.scrollY:0;
      e.updatedAt=now();markDirty('Revisión de '+fid);render();
      if(pane)pane.scrollTop=previous;
      if(typeof window!=='undefined')window.scrollTo(0,position);
      return;
    }
    const undo=ev.target?.closest?.('[data-undo-pg05-finding="DF051"]');
    if(undo){
      ev.preventDefault();
      const e=currentEng();if(!e)return;
      const rows=duplicateEntryRows(e.answers?.DF051);
      if(!rows.length)return;
      const drafts=duplicateEntryDraftRows(e,'DF051',e.answers?.DF051);
      setAnswer('DF051',[]);
      saveDuplicateEntryDraftRows(e,'DF051',[...drafts,...rows]);
      render();
    }
  });
}
// [AUNEA-FE-PG05-FINDING-ACTIONS-098] END
// Global layer actions live in content that is replaced on every process-tab render.
// Bind once at document level so "Añadir riesgo" / "Añadir impacto" never depend on
// the exact render/bindForms timing of the current layer.
if(typeof document!=='undefined'&&!document.__auneaGlobalLayerActionsBound){
  document.__auneaGlobalLayerActionsBound=true;
  document.addEventListener('click',ev=>{
    const riskButton=ev.target?.closest?.('#addRisk,[data-add-risk-global]');
    if(riskButton){
      ev.preventDefault();ev.stopPropagation();
      addRisk();
      return;
    }
    const economicButton=ev.target?.closest?.('#addEconomic,[data-add-economic-global]');
    if(economicButton){
      ev.preventDefault();ev.stopPropagation();
      addEconomic();
    }
  });
}
// [AUNEA-FE-PROC-EDITOR-020] END
