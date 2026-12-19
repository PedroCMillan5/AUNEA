// [AUNEA-FE-PROC-CONTROLS-804] START — Controles de captura del paso: desplegables, tiempos, aplicabilidad y excepción.

// FN-940181
function auneaDropdownControl(id,opts,value='',placeholder='Selecciona…',extra=''){
  // All previously single-select/combobox controls remain canonical dropdowns.
  // Horizontal wrapping belongs exclusively to pre-existing multi-choice controls.
  return auneaSelectControl(id,opts,value,{extra,placeholder});
}
// FN-940182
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
// FN-940183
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
// FN-940184
function resolveCatalogInput(el){
  if(!el)return '';const opts=fieldOptions(el.dataset.modelSet),raw=String(el.value||''),otherValue=String(el.dataset.otherValue||'__OTHER__');if(raw===otherValue)return document.getElementById(`${el.id}_other`)?.value.trim()||raw;const m=opts.find(o=>String(o.value)===raw);return m?.value||raw}
// FN-940185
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
// FN-940186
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
// FN-940187
function processDurationContext(raw){
  const parsed=processTimeAnswerContext(raw);if(!parsed)return null;
  const factors={min:1,h:60,day:1440,week:10080},labels={min:'min',h:'h',day:'días',week:'semanas'},factor=factors[parsed.unit];
  if(!factor)return null;
  return {minutes:parsed.value*factor,label:`${String(parsed.value).replace('.',',')} ${labels[parsed.unit]||parsed.unit}`};
}
// FN-940188
function processDeclaredCycleContext(e){return processDurationContext(e?.answers?.DF026)}
// FN-940189
function processDeclaredSlaContext(e){return processDurationContext(e?.answers?.DF025)}
// FN-940190
function processTimeShareHtml(e,id,minutes,{conditional=false}={}){
  const cycle=processDeclaredCycleContext(e),sla=processDeclaredSlaContext(e),reference=cycle||sla;if(!reference)return '';
  const referenceType=cycle?'Tiempo end-to-end declarado':'SLA objetivo declarado';
  const pct=Number(minutes)>0?Number(minutes)/reference.minutes*100:null;
  const pctText=pct===null?'Introduce el tiempo del paso para calcular su peso.':`${conditional?'Cuando ocurre retrabajo, este tiempo':'Este tiempo'} representa ${pct<0.1?'<0,1':pct.toLocaleString('es-ES',{minimumFractionDigits:1,maximumFractionDigits:1})} % del ${cycle?'tiempo end-to-end declarado':'SLA objetivo'}.`;
  const note=cycle?'':' No hay tiempo end-to-end declarado disponible; el porcentaje se muestra contra el SLA y se identifica expresamente como tal.';
  return `<div class="step-time-context" data-step-time-context="${attr(id)}" data-process-cycle-minutes="${attr(reference.minutes)}" data-process-cycle-label="${attr(reference.label)}" data-process-reference-type="${cycle?'cycle':'sla'}" data-step-time-conditional="${conditional?'1':'0'}"><b>${esc(referenceType)}:</b> ${esc(reference.label)}. <span data-step-time-share-text>${pctText}</span>${note?`<span class="field-help">${esc(note)}</span>`:''}</div>`;
}
// FN-940191
function refreshProcessTimeShare(id){
  const box=document.querySelector?.(`[data-step-time-context="${id}"]`),input=document.getElementById(id),unit=document.getElementById(id+'_unit');if(!box||!input||!unit)return;
  const total=Number(box.dataset.processCycleMinutes||0),minutes=minutesFrom(input.value,unit.value),span=box.querySelector?.('[data-step-time-share-text]');if(!span||!total)return;
  if(!input.value||!Number.isFinite(minutes)){span.textContent='Introduce el tiempo del paso para calcular su peso.';return}
  const pct=minutes/total*100,pctLabel=pct<0.1?'<0,1':pct.toLocaleString('es-ES',{minimumFractionDigits:1,maximumFractionDigits:1}),ref=box.dataset.processReferenceType==='cycle'?'tiempo end-to-end declarado':'SLA objetivo';
  span.textContent=(box.dataset.stepTimeConditional==='1'?'Cuando ocurre retrabajo, este tiempo':'Este tiempo')+` representa ${pctLabel} % del ${ref}.`;
}
// FN-940192
function bindProcessTimeShares(){
  document.querySelectorAll?.('[data-step-time-context]').forEach(box=>{
    const id=box.dataset.stepTimeContext,input=document.getElementById(id),unit=document.getElementById(id+'_unit'),refresh=()=>refreshProcessTimeShare(id);
    input?.addEventListener?.('input',refresh);unit?.addEventListener?.('change',refresh);refresh();
  });
}
// FN-940193
function timeControl(id,minutes,unit='min',allowSpecial=false){
  const units=[{value:'min',label:'min'},{value:'h',label:'h'},{value:'day',label:'días'},{value:'week',label:'semanas'}],modes=[{value:'',label:'Dato disponible'},{value:'UNKNOWN',label:'No disponible'},{value:'ZERO',label:'Cero'}];
  return `<div class="compound-control"><input id="${id}" type="number" min="0" step="any" value="${attr(displayDuration(minutes,unit))}" placeholder="0">${auneaDropdownControl(id+'_unit',units,unit,'Unidad')}${allowSpecial?auneaDropdownControl(id+'_mode',modes,'','Estado'):''}</div>`;
}
// FN-940194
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
// FN-940195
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
// FN-940196
function decisionDestinationOptions(e,s){
  return [{value:'',label:'Selecciona destino…'},{value:'__END__',label:'Fin del proceso'},{value:'__NEW__',label:'+ Crear nuevo paso como destino'},...activeSteps(e).filter(z=>z.id!==s.id).map(z=>({value:z.id,label:z.step_name||'Paso sin nombre'}))]}
// FN-940197
function blankDecisionDestination(){return stepMeta({id:id('STEP'),status:'ACTIVE',occurrences_per_case:1,inputs:[],outputs:[],manual_actions:[],decision_criteria:[],communication_channels:[],evidence:[],active_time:0,wait_time:0,rework_time:0})}
// FN-940198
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
// FN-940199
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
// FN-940200
function restoreStepCommitFailure(e,before,dirtyBefore,auditBefore){
  for(const k of Object.keys(e))if(!Object.prototype.hasOwnProperty.call(before,k))delete e[k];
  Object.assign(e,before);
  state.dirty=dirtyBefore;
  state.audit=auditBefore;
}
// [AUNEA-FE-PG05-STEP-EDIT-083] END
// [AUNEA-FE-PROC-CONTROLS-804] END
