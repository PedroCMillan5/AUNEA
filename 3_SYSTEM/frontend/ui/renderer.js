// [AUNEA-FE-DIAG-RENDER-040] START — Canonical control renderer
// PURPOSE: Render Diagnostic Master controls without degrading structured semantics to generic text.
// SOURCE: Diagnostic Master v1.2 CANONICAL; REQ-DIAG-003/005/006; DEC-040/061/062.
// INPUTS: field contract, canonical option sets, engagement state.
// OUTPUTS: HTML controls bound to canonical Field_ID values and structured detail metadata.
// SIDE_EFFECTS: DOM listeners write engagement.answers / engagement.answerDetails only.
// CHANGE_RISK: HIGH.

// FN-940557
function answerDetails(e=currentEng()){
  if(!e)return {};
  e.answerDetails=e.answerDetails||{};
  return e.answerDetails;
}
// FN-940558
function getAnswerDetail(fid,e=currentEng()){return answerDetails(e)[fid]||''}
// FN-940559
function setAnswerDetail(fid,value){const e=currentEng();if(!e)return;answerDetails(e)[fid]=value;e.updatedAt=now();markDirty(`Detalle ${fid} actualizado`);if(typeof refreshCaptureProgress==='function')refreshCaptureProgress();if(typeof refreshPendingFieldVisual==='function')refreshPendingFieldVisual(fid,e)}
// FN-940560
function optionLabel(setId,value){return labelFrom(setId,value)}
// FN-940561
function selectedValues(v){return normalizeArray(v).map(String)}
// FN-940562
function isOtherAllowed(f){return /OTHER/i.test(String(f.Control_UI||''))||/Otro/i.test(String(f.Validation||''))}
// FN-940563
function dataListId(fid){return `list_${String(fid).replace(/[^a-zA-Z0-9_-]/g,'_')}`}
// FN-940564
function detailInput(fid,placeholder='Detalle breve'){
  return `<input class="detail-input" data-detail-answer="${fid}" value="${attr(getAnswerDetail(fid))}" placeholder="${attr(placeholder)}">`;
}
// FN-940565
function auneaSelectControl(id,opts,val,{extra='',placeholder='Selecciona…',searchable=true}={}){
  const normalized=(opts||[]).map(x=>({value:String(x.value??''),label:String(x.label??x.value??'')}));
  const selected=normalized.find(x=>x.value===String(val??'')),shown=selected?.label||placeholder;
  return `<div class="canonical-aunea-select"><input type="hidden" id="${attr(id)}" value="${attr(val??'')}" ${extra}><details class="aunea-select" data-aunea-select="${attr(id)}"><summary><span>${esc(shown)}</span><i aria-hidden="true"></i></summary><div class="aunea-select-menu" role="listbox">${searchable?`<div class="aunea-select-search"><input type="search" data-aunea-select-search="${attr(id)}" placeholder="Buscar…"></div>`:''}${normalized.map(o=>`<button type="button" role="option" class="${o.value===String(val??'')?'selected':''}" data-aunea-select-option="${attr(id)}" data-value="${attr(o.value)}" data-label="${attr(o.label)}">${esc(o.label)}</button>`).join('')}</div></details></div>`;
}
// FN-940566
function canonicalSelect(fid,opts,val,extra=''){
  return auneaSelectControl(fid,opts,val,{extra:`data-answer="${fid}" ${extra}`});
}
// FN-940567
function selectWithConditionalDetail(fid,opts,val,placeholder='Detalle si aplica'){
  const other=opts.find(x=>String(x.value).toUpperCase()==='OTHER'||['otro','otra'].includes(String(x.label||'').trim().toLowerCase()));
  if(!other)return canonicalSelect(fid,opts,val)+`<div class="detail-wrap">${detailInput(fid,placeholder)}</div>`;
  const open=String(val)===String(other.value);
  return canonicalSelect(fid,opts,val,`data-conditional-other-select="${fid}" data-other-value="${attr(other.value)}"`)+
    `<div class="detail-wrap" data-detail-wrap="${fid}"${open?'':' style="display:none"'}>${detailInput(fid,placeholder)}</div>`;
}
// FN-940568
function searchableSelect(f,val,opts){
  return auneaSelectControl(f.Field_ID,opts,val,{extra:`data-answer="${f.Field_ID}" data-option-set="${attr(f.Option_Set_ID||'')}" data-allow-other="${isOtherAllowed(f)?'1':'0'}"`,placeholder:'Buscar o seleccionar…',searchable:true});
}
// Ninguno/No-existe exclusivity is NOT derived by parsing Validation prose at runtime — it is a small,
// hand-curated table citing the exact canonical Validation text for each entry. Extend this table only
// after confirming the corresponding Field_ID's Validation in the Diagnostic Master v1.1; never generalize
// with a regex over Validation text.
const EXCLUSIVE_OPTION_BY_FIELD=Object.freeze({
  DF065:{value:'NO_WORKAROUND'}, // OS_WORKAROUND — Validation: "0..N; 'No existe' excluye el resto."
  DF073:{value:'NONE'} // OS_SENSITIVE_DATA — Validation: "'Ninguno' excluye otras opciones."
});
// FN-940569
function exclusiveValueFor(fid){return EXCLUSIVE_OPTION_BY_FIELD[fid]?.value}
// FN-940570
function hasCanonicalOtherOption(items){
  return (items||[]).some(x=>String(x.value).toUpperCase()==='OTHER'||['otro','otra'].includes(String(x.label||'').trim().toLowerCase()))}
// FN-940571
function multiChoices(fid,items,val,{detail=false,other=false,linkedSteps=null}={}){
  const arr=selectedValues(val);
  const exclusiveValue=exclusiveValueFor(fid);
  const catalogOther=other?items.find(x=>String(x.value).toUpperCase()==='OTHER'||String(x.label).trim().toLowerCase()==='otro'||String(x.label).trim().toLowerCase()==='otra'):null;
  const html=(linkedSteps&&catalogOther?items.filter(x=>x!==catalogOther):items).map(x=>{
    const isExclusive=exclusiveValue!==undefined&&String(x.value)===String(exclusiveValue);
    const isOther=!!catalogOther&&x===catalogOther;
    return `<div class="choice"><input type="checkbox" id="${fid}_${attr(x.value)}" value="${attr(x.value)}" data-multi="${fid}" ${isExclusive?'data-exclusive="1"':''} ${isOther?`data-other-toggle="${fid}"`:''} ${(arr.includes(String(x.value))||(isOther&&!!String(getAnswerDetail(fid)||'').trim()))?'checked':''} ${(isOther&&!!String(getAnswerDetail(fid)||'').trim())?'disabled':''}><label for="${fid}_${attr(x.value)}">${esc(x.label)}</label></div>`;
  }).join('');
  // DF088 joins the existing process-step checkboxes in the same flex flow, while preserving
  // their distinct data-multi key / answerDetails write target. Only the visual row is shared.
  const linkedHtml=linkedSteps?(linkedSteps.items||[]).map(x=>`<div class="choice"><input type="checkbox" id="${linkedSteps.fid}_${attr(x.value)}" value="${attr(x.value)}" data-multi="${linkedSteps.fid}" ${selectedValues(linkedSteps.val).includes(String(x.value))?'checked':''}><label for="${linkedSteps.fid}_${attr(x.value)}">${esc(x.label)}</label></div>`).join(''):'';
  const relocatedOther=linkedSteps&&catalogOther?`<div class="choice"><input type="checkbox" id="${fid}_${attr(catalogOther.value)}" value="${attr(catalogOther.value)}" data-multi="${fid}" data-other-toggle="${fid}" ${(arr.includes(String(catalogOther.value))||!!String(getAnswerDetail(fid)||'').trim())?'checked':''} ${String(getAnswerDetail(fid)||'').trim()?'disabled':''}><label for="${fid}_${attr(catalogOther.value)}">${esc(catalogOther.label)}</label></div>`:'';
  const syntheticOther=other&&!catalogOther;
  const hasOtherText=!!String(getAnswerDetail(fid)||'').trim();
  const otherOpen=other&&(hasOtherText||(catalogOther?arr.includes(String(catalogOther.value)):false));
  const otherToggle=syntheticOther?`<div class="choice"><input type="checkbox" id="${fid}__other_toggle" data-other-toggle="${fid}" ${otherOpen?'checked':''} ${hasOtherText?'disabled':''}><label for="${fid}__other_toggle">Otro</label></div>`:'';
  const detailBox=other
    ?`<div class="detail-wrap" data-detail-wrap="${fid}"${otherOpen?'':' style="display:none"'}>${detailInput(fid,'Especifica la opción')}</div>`
    :(detail?detailInput(fid,'Detalle / condición relevante'):'');
  return `<div class="choice-grid">${html}${linkedHtml}${relocatedOther}${otherToggle}</div>${detailBox}`;
}
// FN-940572
function prioritySelectionOrder(fid,val,e=currentEng()){
  const selected=selectedValues(val);
  const saved=selectedValues(answerDetails(e)[`${fid}_priority`]).filter(v=>selected.includes(v));
  return [...saved,...selected.filter(v=>!saved.includes(v))];
}
// FN-940573
function multiChoicesWithPriority(fid,items,val,e){
  const base=multiChoices(fid,items,val,{other:hasCanonicalOtherOption(items)});
  const selected=selectedValues(val);
  if(selected.length<2)return base;
  const ordered=prioritySelectionOrder(fid,val,e);
  const rows=ordered.map((value,index)=>{
    const item=items.find(x=>String(x.value)===String(value));
    const rank=index<3?`${index+1}ª prioridad`:'Sin prioridad';
    const up=index>0?`<button type="button" class="btn btn-small" data-priority-move="${fid}" data-priority-value="${attr(value)}" data-priority-direction="-1" aria-label="Subir ${attr(item?.label||value)}">↑</button>`:'';
    const down=index<ordered.length-1?`<button type="button" class="btn btn-small" data-priority-move="${fid}" data-priority-value="${attr(value)}" data-priority-direction="1" aria-label="Bajar ${attr(item?.label||value)}">↓</button>`:'';
    return `<div class="priority-row"><span class="priority-rank">${esc(rank)}</span><strong>${esc(item?.label||value)}</strong><span class="row-actions">${up}${down}</span></div>`;
  }).join('');
  return base+`<div class="priority-order" data-priority-order="${fid}"><div class="field-help"><strong>Ordena las 3 prioridades principales</strong></div>${rows}</div>`;
}

// attrName lets a caller reuse this markup outside the generic answers-writing [data-segment] binder
// (app-core.js) — e.g. the Process Step modal's automation_state, which must write to the step object,
// not e.answers, and keeps its own [data-step-auto] binder. Sharing this one render function is what
// consolidates the two segmented-control implementations; the different write targets stay separate.
// FN-940574
function segmented(fid,opts,val,attrName='data-segment'){
  const items=opts.length?opts:[{value:'YES',label:'Sí'},{value:'NO',label:'No'},{value:'UNKNOWN',label:'No sabe'}];
  return `<div class="segmented">${items.map(x=>`<button type="button" class="segment ${String(val)===String(x.value)?'active':''}" ${attrName}="${fid}" data-value="${attr(x.value)}">${esc(x.label)}</button>`).join('')}</div>`;
}
// FN-940575
function numberParts(val){return (val&&typeof val==='object')?val:{value:val??'',unit:'',period:'',mode:''}}
// FN-940576
function numberCompound(f,val){
  const c=String(f.Control_UI||'').toUpperCase(),p=numberParts(val),fid=f.Field_ID,isBacklog=fid==='DF027';
  let units=[];
  if(c.includes('TIME_UNIT'))units=[['min','min'],['h','h'],['day','días'],['week','semanas']];
  else if(c.includes('EUR'))units=[['EUR','€']];
  else if(c.includes('PERCENT'))units=[['percent','%'],['count','casos']];
  else if(c.includes('UNIT'))units=[['case','casos'],['item','elementos'],['request','solicitudes'],['person','personas']];
  const periodNeeded=c.includes('PERIOD')||c.includes('COUNT');
  const special=[];
  if(isBacklog)special.push(['UNKNOWN','No se mide']);
  else{if(c.includes('UNKNOWN'))special.push(['UNKNOWN','No disponible']);if(c.includes('NONE'))special.push(['NONE','No aplica']);if(c.includes('ZERO'))special.push(['ZERO','0']);}
  const unitOpts=units.map(([value,label])=>({value,label}));
  const periodOpts=[{value:'day',label:'por día'},{value:'week',label:'por semana'},{value:'month',label:'por mes'},{value:'year',label:'por año'}];
  const modeOpts=[{value:'',label:'Dato disponible'},...special.map(([value,label])=>({value,label}))];
  const percentOrCount=c==='NUMBER_PERCENT_OR_COUNT';
  const unitExtra=`data-number-unit="${fid}"${percentOrCount?` data-percent-count-unit="${fid}"`:''}`;
  const periodControl=periodNeeded?auneaSelectControl(`${fid}__period`,periodOpts,p.period,{extra:`data-number-period="${fid}"`,placeholder:'Periodo…'}):'';
  const periodHtml=percentOrCount?`<div class="number-count-period" data-count-period-wrap="${fid}"${p.unit==='count'?'':' hidden'}>${periodControl}</div>`:periodControl;
  const fixedUnit=isBacklog?'<span class="unit-label">casos</span>':'';
  return `<div class="compound-control${percentOrCount?' percent-count-control':''}"><input type="number" step="${isBacklog?'1':'any'}" min="0" data-number-value="${fid}" value="${attr(p.value)}" placeholder="Valor">${fixedUnit}${units.length?auneaSelectControl(`${fid}__unit`,unitOpts,p.unit,{extra:unitExtra,placeholder:'Unidad…'}):''}${periodHtml}${special.length?auneaSelectControl(`${fid}__mode`,modeOpts,p.mode,{extra:`data-number-mode="${fid}"`,placeholder:'Dato disponible'}):''}</div>`;
}
// Excludes contacts marked 'Perdido' from reference pickers (DF007/DF016), reusing the same criterion
// as the CRM's own "ocultar perdidos" filter — not a new archived flag, just consistent status reuse.
// FN-940577
function referenceableContacts(e){
  return state.contacts.filter(x=>x.companyId===e.companyId&&x.status!=='Inactivo')}
// FN-940578
function referenceContactLabel(x){return typeof contactFullName==='function'?contactFullName(x):(x?.name||x?.email||x?.id||'Contacto')}
// FN-940579
function stepOptions(e,exclude=''){
  return e.processSteps.filter(x=>x.status!=='SUPERSEDED'&&x.id!==exclude).map(x=>({value:x.id,label:x.step_name||x.id}))}
// FN-940580
function stepMulti(fid,e,val){return multiChoices(fid,stepOptions(e),val)}
// FN-940581
function stepSingle(fid,e,val){return canonicalSelect(fid,stepOptions(e),val)}
// FN-940582
function linkedStepSingle(fid,e,val){
  return auneaSelectControl(fid,stepOptions(e),val,{extra:`data-linked-step-single="${fid}"`,placeholder:'Selecciona un paso…'});
}
// FN-940583
function linkedStepMulti(fid,e,val){
  const arr=selectedValues(val);
  return `<div class="choice-grid">${stepOptions(e).map(x=>`<div class="choice"><input type="checkbox" id="${fid}_${attr(x.value)}" value="${attr(x.value)}" data-linked-step-multi="${fid}" ${arr.includes(String(x.value))?'checked':''}><label for="${fid}_${attr(x.value)}">${esc(x.label)}</label></div>`).join('')}</div>`;
}
// FN-940584
function stepPair(fid,e,val){
  const p=(val&&typeof val==='object')?val:{};const opts=stepOptions(e);
  return `<div class="compound-control">${canonicalSelect(`${fid}__from`,opts,p.from||'','data-pair-part="from" data-pair-field="'+fid+'"')}${canonicalSelect(`${fid}__to`,opts,p.to||'','data-pair-part="to" data-pair-field="'+fid+'"')}</div>`;
}
// [AUNEA-FE-DIAG-RENDER-040] END
