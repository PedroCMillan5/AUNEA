// [AUNEA-FE-STATE-UI-835] START — Primitivas semánticas de interfaz y enlace común de formularios.
// [AUNEA-FE-UI-SEMANTIC-475] START — Opt-in semantic structure shared by non-FROZEN views.
// PURPOSE: Distinguish section/subsection/block/group containers from their visual treatment.
// SOURCE: AUNEA_INTERNAL_UI_UX_MASTER_CONTRACT_20261117.md (L1); DEC-050/056.
// INPUTS: level, current page-owned classes and optional safe ARIA attributes.
// OUTPUTS: semantic HTML with a stable data-aunea-ui-level marker; read-only datum rows.
// SIDE_EFFECTS: none. Existing section() and all FROZEN markup remain unchanged.
// CHANGE_RISK: MEDIUM. Do not add default styles to these data attributes.
// FN-940475
function auneaUiStructureStart(level,options={}){
  const tags={section:'section',subsection:'section',block:'div',group:'div',field:'div'};
  if(!Object.prototype.hasOwnProperty.call(tags,level))
    throw new Error('Unsupported AUNEA UI hierarchy level: '+level);
  const visual=options.visual||'inherit';
  if(!['inherit','flow','surface'].includes(visual))
    throw new Error('Unsupported AUNEA UI visual variant: '+visual);
  const extra=String(options.className||'').trim();
  const classes=['aunea-ui-structure','aunea-ui-structure--'+level,
    visual==='inherit'?'':'aunea-ui-structure--'+visual,extra].filter(Boolean).join(' ');
  return '<'+tags[level]+' class="'+attr(classes)+'" data-aunea-ui-level="'+level+'"'+
    (options.id?' id="'+attr(options.id)+'"':'')+
    (options.ariaLabel?' aria-label="'+attr(options.ariaLabel)+'"':'')+
    (options.ariaLive?' aria-live="'+attr(options.ariaLive)+'"':'')+'>';
}
// FN-940476
function auneaUiStructureEnd(level){
  const tags={section:'section',subsection:'section',block:'div',group:'div',field:'div'};
  if(!Object.prototype.hasOwnProperty.call(tags,level))
    throw new Error('Unsupported AUNEA UI hierarchy level: '+level);
  return '</'+tags[level]+'>';
}
// Intended only inside an existing <dl>: one read-only fact; never creates an input.
// FN-940477
function auneaUiDatum(label,value){
  return '<div class="aunea-ui-datum" data-aunea-ui-level="datum"><dt>'+
    esc(label)+'</dt><dd>'+esc(value)+'</dd></div>';
}
// Compatibility adapter for page-owned section() on UNFROZEN screens.
// Preserves the exact legacy DOM, styles, headings and actions, adding only the level marker.
// It must NOT replace section() itself because FROZEN screens still call that function.
// FN-940478
function auneaUiLegacySection(title,subtitle,body,actions=''){
  const html=section(title,subtitle,body,actions);
  const prefix='<div class="card card-pad section">';
  // Preserve an alternate legacy renderer (including isolated UAT hosts) verbatim.
  if(!html.startsWith(prefix))return html;
  return '<div class="card card-pad section" data-aunea-ui-level="section">'+
    html.slice(prefix.length);
}
// [AUNEA-FE-UI-REGION-L3-482] START — Shared read-only diagram / selected inspector region.
// PURPOSE: Own consistent region semantics while legacy DOM classes and business events stay unchanged.
// SOURCE: UI/UX master contract L3; DEC-050/055/056/075 and existing AS-IS / TO-BE graph owners.
// INPUTS: region kind, current page-owned class, accessible name, optional ID.
// OUTPUT: the same section/div node plus stable nonvisual data-aunea-ui-region marker.
// SIDE_EFFECTS: none; no new map layout, steps, risk or time computation. CHANGE_RISK: LOW.
// FN-940479
function auneaUiRegionStart(kind,{id='',className='',ariaLabel='',ariaLive=''}={}){
  const tags={inspector:'section',diagram:'div'};
  if(!Object.prototype.hasOwnProperty.call(tags,kind))throw Error('Unsupported AUNEA data region');
  if(!String(ariaLabel).trim())throw Error('AUNEA region requires an accessible label');
  return '<'+tags[kind]+(id?' id="'+attr(id)+'"':'')+
    ' class="'+attr(className)+'"'+(kind==='diagram'?' role="group"':'')+
    ' aria-label="'+attr(ariaLabel)+'"'+
    (ariaLive?' aria-live="'+attr(ariaLive)+'"':'')+
    ' data-aunea-ui-region="'+kind+'">';
}
// FN-940480
function auneaUiRegionEnd(kind){
  if(kind==='inspector')return '</section>';
  if(kind==='diagram')return '</div>';
  throw Error('Unsupported AUNEA data region');
}
// [AUNEA-FE-UI-REGION-L3-482] END
// [AUNEA-FE-UI-SEMANTIC-475] END

// FN-940481
function statusClass(s=''){const z=s.toLowerCase();if(z.includes('cerrado')||z.includes('confirm')||z.includes('listo')||z.includes('ganado'))return'green';if(z.includes('sesión')||z.includes('sesion')||z.includes('diagn')||z.includes('reun'))return'amber';if(z.includes('trabajo interno')||z.includes('propuesta')||z.includes('resultado'))return'blue';if(z.includes('perdido')||z.includes('bloq'))return'red';return''}
// FN-940482
function statusBadge(s){return `<span class="status ${statusClass(s)}">${esc(s||'Borrador')}</span>`}
// FN-940483
function toast(msg){
  const t=document.getElementById('toast');t.textContent=msg;t.classList.add('show');clearTimeout(window.__toast);window.__toast=setTimeout(()=>t.classList.remove('show'),2600)}

// FN-940484
function bindCommon(){
  // A confirmed AS-IS layer shows its values, never editable controls.
  // Undo triggers a fresh render and restores the original controls.
  document.querySelectorAll('.asis-layer-confirmed').forEach(root=>{
    root.querySelectorAll('input,select,textarea').forEach(control=>{
      control.disabled=true;
      control.setAttribute('aria-disabled','true');
    });
  });
  document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>setPage(b.dataset.page));
  document.querySelectorAll('[data-stage-nav]').forEach(b=>b.onclick=()=>{
    const e=currentEng();
    if(!e){toast('Abre o crea un estudio antes.');setPage('estudios');return}
    const blocker=firstForwardSessionBlocker(e,b.dataset.stageNav);
    if(blocker){toast(blocker.message);return}
    e.stageId=b.dataset.stageNav;setPage('diagnostico');
  });
  document.getElementById('saveBtn').onclick=()=>saveState();
  const mm=document.getElementById('mobileMenu');if(mm)mm.onclick=()=>document.querySelector('.sidebar').classList.toggle('open');
  document.querySelectorAll('[data-open-eng]').forEach(b=>b.onclick=()=>{state.activeEngagementId=b.dataset.openEng;setPage(b.dataset.openEngPage==='resultados'?'resultados':'diagnostico')});
  document.querySelectorAll('[data-open-context]').forEach(b=>b.onclick=()=>{const e=state.engagements.find(x=>x.id===b.dataset.openContext)||currentEng(); if(!e)return; state.activeEngagementId=e.id; state.activePage='diagnostico'; render();});
  document.querySelectorAll('[data-change-context]').forEach(b=>b.onclick=()=>{state.activeEngagementId=null; state.activePage='estudios'; render();});
  document.querySelectorAll('[data-clear-context]').forEach(b=>b.onclick=()=>{state.activeEngagementId=null; state.activePage='inicio'; render();});
  // P05 is where the Engagement lifecycle is driven by hand. The button only ever offers the one
  // state that legitimately follows, so the UI cannot produce a status the contract does not define.
  document.querySelectorAll('[data-advance-eng]').forEach(b=>b.onclick=()=>{
    const e=state.engagements.find(x=>x.id===b.dataset.advanceEng);
    if(!setEngagementStatus(e,nextEngagementStatus(e),'avance manual desde Estudios'))return toast('Ese estado no es el siguiente del ciclo de vida.');
    render();
  });
  document.querySelectorAll('[data-stage]').forEach(b=>b.onclick=()=>{
    const e=currentEng();if(!e)return;
    const blocker=firstForwardSessionBlocker(e,b.dataset.stage);
    if(blocker){toast(blocker.message);return}
    e.stageId=b.dataset.stage;markDirty();render();
  });
  bindForms();
}

// FN-940485
function bindDemandTargetCycle(){
  const valueEl=document.querySelector('[data-demand-target-value]'),unitEl=document.querySelector('[data-demand-target-unit]');
  if(!valueEl||!unitEl)return;
  const update=()=>{
    const e=currentEng();if(!e)return;
    const raw=valueEl.value.trim(),value=raw===''?'':Number(raw),unit=unitEl.value;
    if((raw!==''&&(!Number.isFinite(value)||value<=0))||!['min','h','day','week'].includes(unit))return;
    const next={value,unit};
    const details=e.answerDetails||(e.answerDetails={});
    if(JSON.stringify(details.demand_target_end_to_end)!==JSON.stringify(next)){
      details.demand_target_end_to_end=next;
      e.updatedAt=now();
      if(typeof invalidateDerivedState==='function')invalidateDerivedState(e,'objetivo temporal actualizado','DF026');
      markDirty('Objetivo end-to-end actualizado');
    }
    const current=typeof numberParts==='function'?numberParts(e.answers?.DF026):e.answers?.DF026||{};
    const factors={min:1,h:60,day:1440,week:10080},actual=Number(current.value)*factors[current.unit],target=Number(value)*factors[unit];
    const valid=current.value!==''&&current.value!=null&&Number.isFinite(actual)&&actual>0&&value!==''&&Number.isFinite(target)&&target>0;
    const output=document.querySelector('[data-demand-target-comparison]');
    if(output)output.textContent=valid?'Reducción deseada respecto al tiempo actual: '+((1-target/actual)*100).toLocaleString('es-ES',{maximumFractionDigits:2})+' %.':'Indica un objetivo y un tiempo actual comparable para calcular la reducción deseada.';
  };
  valueEl.addEventListener('input',update);
  unitEl.addEventListener('change',update);
}
// FN-940486
function bindForms(){
  bindDemandTargetCycle();
  document.querySelectorAll('[data-answer]').forEach(el=>{const event=el.type==='text'||el.tagName==='TEXTAREA'?'input':'change';el.addEventListener(event,()=>setAnswer(el.dataset.answer,el.value))});
  document.querySelectorAll('[data-multi]').forEach(el=>el.addEventListener('change',()=>{
    const fid=el.dataset.multi;
    const chosen=()=>[...document.querySelectorAll(`[data-multi="${fid}"]:checked`)].map(x=>x.value);
    const max=typeof canonicalMultiSelectMaximum==='function'?canonicalMultiSelectMaximum(fid):null;
    if(max&&new Set(chosen()).size>max){
      el.checked=false;
      if(typeof toast==='function')toast(`Selecciona como máximo ${max} opciones.`);
      return;
    }
    setAnswer(fid,chosen());
    if((fid==='DF008'||fid==='DF009')&&typeof refreshPg01DisclosureValidation==='function')refreshPg01DisclosureValidation();
  }));
  document.querySelectorAll('[data-segment]').forEach(b=>b.onclick=()=>{
    const x=typeof window!=='undefined'?window.scrollX:0,y=typeof window!=='undefined'?window.scrollY:0;
    setAnswer(b.dataset.segment,b.dataset.value);render();
    const restore=()=>{if(typeof window!=='undefined'&&typeof window.scrollTo==='function')window.scrollTo(x,y)};
    if(typeof requestAnimationFrame==='function')requestAnimationFrame(restore);else restore();
  });
  document.querySelectorAll('[data-remove-company]').forEach(b=>b.onclick=()=>removeCompany(b.dataset.removeCompany));
  document.querySelectorAll('[data-contact-study]').forEach(b=>b.onclick=()=>createStudyFromContact(b.dataset.contactStudy));
  document.querySelectorAll('[data-crm-tab]').forEach(b=>b.onclick=()=>{state.crmTab=b.dataset.crmTab;render()});
  document.querySelectorAll('[data-crm-status-filter]').forEach(el=>el.addEventListener('change',()=>{state.contactFilters.status=el.value;render()}));
  document.querySelectorAll('[data-crm-hide-lost]').forEach(el=>el.addEventListener('change',()=>{state.contactFilters.hideLost=el.checked;render()}));
  document.querySelectorAll('[data-edit-step]').forEach(b=>b.onclick=()=>openStepModal(b.dataset.editStep));
  document.querySelectorAll('[data-delete-step]').forEach(b=>b.onclick=()=>supersedeStep(b.dataset.deleteStep));
  document.querySelectorAll('[data-edit-friction]').forEach(b=>b.onclick=()=>openFrictionModal(b.dataset.editFriction));
  document.querySelectorAll('[data-delete-friction]').forEach(b=>b.onclick=()=>supersedeFriction(b.dataset.deleteFriction));
  document.querySelectorAll('[data-process-tab]').forEach(b=>b.onclick=()=>{currentEng().processTab=b.dataset.processTab;render()});
  document.querySelectorAll('[data-goto-process]').forEach(b=>b.onclick=()=>goToProcessFromStage());
  document.querySelectorAll('[data-open-process-editor]').forEach(b=>b.onclick=()=>openProcessEditorWindow());
}

// addCompany lives in app-no-reask-v1.js: the canonical version drives Sector/País from
// REF_DOMAIN / REF_COUNTRY_ISO3166 instead of free text (PROJECT_RULES: prefer structured controls).
// [AUNEA-FE-STATE-UI-835] END
