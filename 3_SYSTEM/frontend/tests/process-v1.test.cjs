// [AUNEA-UAT-PROC-010] START — Process/friction regression
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');const path=require('node:path');const code=require('./contract-source.cjs')('domain/process.js');
const eng={processSteps:[],frictions:[],answers:{}};
const domFields={};
const ctx={console,schema:{friction_pain_map:[{Friction_Type_ID:'P07',Pain_ID:'P07'}]},state:{returnTo:null},fieldOptions:()=>[],normalizeArray:v=>Array.isArray(v)?v:(v==null||v===''?[]:[v]),currentEng:()=>eng,activeSteps:e=>(e.processSteps||[]).filter(x=>x.status!=='SUPERSEDED'),activeFrictions:e=>(e.frictions||[]).filter(x=>x.status!=='SUPERSEDED'),bindForms:()=>{},markDirty:()=>{},render:()=>{},attr:v=>String(v??''),esc:v=>String(v??''),labelFrom:(s,v)=>v,num:v=>String(v||0),pageTop:()=>'',section:(t,s,body)=>body,fmtDate:()=>'',requiredMark:()=>'<span class="required-mark">*</span>',audit:()=>{},riskBuilder:()=>'',economicBuilder:()=>'',id:p=>`${p}-${Math.random().toString(36).slice(2,7)}`,now:()=>'',toast:()=>{},closeModal:()=>{},auneaSelectControl:(id,opts,val,{extra='',placeholder='Selecciona…'}={})=>`<div class="canonical-aunea-select"><input type="hidden" id="${id}" value="${val||''}" ${extra}><details class="aunea-select" data-aunea-select="${id}"><summary><span>${placeholder}</span><i></i></summary><div class="aunea-select-menu">${(opts||[]).map(o=>`<button data-aunea-select-option="${id}" data-value="${o.value}">${o.label}</button>`).join('')}</div></details></div>`,openModal:(title,body,onSave)=>{ctx.__lastBody=body;ctx.__lastOnSave=onSave},document:{addEventListener(){},querySelectorAll:()=>[],getElementById:(elId)=>{if(!domFields[elId])domFields[elId]={};return domFields[elId]}}};vm.createContext(ctx);vm.runInContext(code,ctx);test('duration normalization keeps active/wait/rework comparable',()=>{assert.equal(ctx.minutesFrom(2,'h'),120);assert.equal(ctx.minutesFrom(1,'day'),1440)});test('friction pain is derived, not selected',()=>{assert.equal(ctx.painForFriction('P07'),'P07');assert.doesNotMatch(code,/id="fr_pain"/)});test('v1.1 editor includes communication channels',()=>{assert.match(code,/OS_COMM_CHANNEL/);assert.match(code,/communication_channels/)});test('friction UI enforces affected step selection before save',()=>{assert.match(code,/!f\.affected_steps\.length/)});

test('moveStep changes the visible order and relinks the normal route to the new sequence while preserving friction anchors',()=>{
  eng.processSteps=[
    {id:'S1',status:'ACTIVE',normal_next_step:'S3'},
    {id:'S2',status:'SUPERSEDED',normal_next_step:'S3'},
    {id:'S3',status:'ACTIVE',normal_next_step:''}
  ];
  eng.frictions=[{id:'F1',status:'ACTIVE',affected_steps:['S1','S3']}];
  ctx.moveStep('S1',1);
  assert.deepEqual(eng.processSteps.map(x=>x.id),['S3','S2','S1']);
  assert.equal(eng.processSteps.find(x=>x.id==='S3').normal_next_step,'S1','normal route follows the new visual order');
  assert.equal(eng.processSteps.find(x=>x.id==='S1').normal_next_step,'','last active step ends the normal route');
  assert.deepEqual(eng.frictions[0].affected_steps,['S1','S3'],'friction anchors survive reordering');
});

test('client-first editor remains a separate editable workspace with the four diagnostic layers',()=>{
  eng.processSteps=[{id:'s1',status:'ACTIVE',step_name:'Alta'}];
  eng.frictions=[];eng.risks=[];eng.economicInputs=[];
  eng.processTab='cliente';eng.confirmedAsIs=false;eng.answers={DF014:'Inicio acordado',DF015:'Fin acordado'};
  const html=ctx.clientProcessView(eng,eng.processSteps,eng.frictions,'cliente');
  assert.match(html,/client-process-workspace/);
  assert.match(html,/data-process-tab="cliente"/);
  assert.match(html,/Inicio acordado/);assert.match(html,/Fin acordado/);
  assert.match(html,/Fricciones y evidencia/);assert.match(html,/Riesgos y controles/);assert.match(html,/Impacto económico/);
  assert.match(html,/id="addStepFromClient"/);assert.match(html,/id="addDecisionFromClient"/);
});

test('addMultipleSteps creates exactly N steps carrying only technical id/status/empty-collection defaults — never an invented name/actor/type/tool/time/routing — each individually editable afterward',()=>{
  eng.processSteps=[];
  ctx.addMultipleSteps();
  domFields.bulk_step_count={value:'4'};
  ctx.__lastOnSave();
  assert.equal(eng.processSteps.length,4);
  eng.processSteps.forEach((s,i)=>{
    assert.ok(s.id);
    assert.equal(s.status,'ACTIVE');
    assert.equal(s.step_name,undefined,`step ${i} must not have an invented name`);
    assert.equal(s.actor,undefined,`step ${i} must not have an invented actor`);
    assert.equal(s.step_type,undefined,`step ${i} must not have an invented type`);
    assert.equal(s.tool,undefined,`step ${i} must not have an invented tool`);
    assert.equal(s.active_time,0);assert.equal(s.wait_time,0);assert.equal(s.rework_time,0);
    assert.equal(s.normal_next_step,undefined,'no invented routing');
    assert.equal(s.evidence.length,0);
  });
  // Visual numbering is just array position — the list row already falls back to a visible
  // "Sin nombre — editar" label, so a bulk-created step is never silently unreachable.
  assert.match(code,/Sin nombre — editar/);
  eng.processSteps=[];
});

test('actor/tool reference controls retain canonical dropdowns and explicit Other',()=>{
  const html=ctx.datalistControl('step_actor','OS_ACTOR_ROLE','','Rol existente o nuevo');
  assert.match(html,/catalog-reference-control/);
  assert.match(html,/class="aunea-select"/);
  assert.match(html,/id="step_actor"/);
  assert.match(html,/data-aunea-select-option="step_actor"/);
  assert.match(html,/data-catalog-other-wrap="step_actor"/);
  assert.doesNotMatch(html,/<datalist/);
});

test('process multiselect details use one generic conditional Otro contract',()=>{
  const opts=[{value:'DOC',label:'Documento'},{value:'OTHER',label:'Otro'}];
  let html=ctx.selectedHtml('step_inputs',opts,['DOC'],{detailId:'step_inputs_detail',detailValue:''});
  assert.match(html,/data-v1-other-toggle="step_inputs"/);
  assert.match(html,/data-v1-other-wrap="step_inputs" style="display:none"/);
  const restored=ctx.selectedHtml('step_inputs',opts,['DOC'],{detailId:'step_inputs_detail',detailValue:'detalle'});
  assert.doesNotMatch(restored,/data-v1-other-wrap="step_inputs" style="display:none"/,'an existing Otro detail must never be hidden or discarded');
  html=ctx.selectedHtml('step_inputs',opts,['OTHER'],{detailId:'step_inputs_detail',detailValue:'detalle'});
  assert.doesNotMatch(html,/data-v1-other-wrap="step_inputs" style="display:none"/);
  assert.match(code,/data-v1-other-toggle/);
  assert.match(code,/step_inputs_detail'\)\?\.value/);
  assert.match(code,/step_outputs_detail'\)\?\.value/);
  assert.match(code,/step_channels_other'\)\?\.value/);
});

test('step save persists the saved step and selected Inputs/Outputs immediately',()=>{
  const oldQuery=ctx.document.querySelectorAll,oldPersist=ctx.persistRecoverySnapshot,oldToast=ctx.toast,oldSegmented=ctx.segmented,oldClone=ctx.structuredClone,oldFieldOptions=ctx.fieldOptions;
  const values={
    step_name:'Recibir solicitud',step_type:'ST01',step_actor:'A1',step_tool:'',
    step_occ:'1',step_applies_mode:'ALL',step_applies_value:'',
    step_inputs_detail:'',step_outputs_detail:'',step_decisions_detail:'',step_channels_other:'',
    step_active_unit:'min',step_wait_unit:'min',step_rework_unit:'min',
    step_active:'12',step_wait:'30',step_rework:'0',step_error:'0',
    step_error_mode:'percent',step_error_period:'case',step_next:'',
    step_exc_type:'',step_exc_condition:'',step_exc_dest:'',step_exc_owner:'',step_notes:''
  };
  const saved=[],messages=[];eng.processSteps=[];eng.answers={};
  for(const [key,value] of Object.entries(values))domFields[key]={value,dataset:{},addEventListener(){}};
  ctx.document.querySelectorAll=selector=>{
    const key=selector.match(/data-v1-multi="([^"]+)"/)?.[1];
    return ({step_inputs:['DOC'],step_outputs:['DATA']}[key]||[]).map(value=>({value}));
  };
  ctx.persistRecoverySnapshot=reason=>{saved.push({reason,steps:JSON.parse(JSON.stringify(eng.processSteps))});return true};
  ctx.toast=msg=>messages.push(msg);
  ctx.segmented=()=>'<div class="segmented"></div>';
  ctx.structuredClone=structuredClone;
  ctx.fieldOptions=set=>set==='OS_ARTIFACT_TYPE'?[{value:'DOC',label:'Documento'},{value:'DATA',label:'Datos'}]:[];
  try{
    ctx.openStepModal();
    ctx.__lastOnSave();
    assert.equal(eng.processSteps.length,1);
    assert.deepEqual(Array.from(eng.processSteps[0].inputs),['DOC']);
    assert.deepEqual(Array.from(eng.processSteps[0].outputs),['DATA']);
    assert.equal(eng.processSteps[0].active_time,12);
    assert.equal(saved[0].reason,'paso-guardado');
    assert.equal(saved[0].steps[0].step_name,'Recibir solicitud');
    assert.ok(messages.includes('Paso guardado.'));
    ctx.openStepModal(eng.processSteps[0].id);
    assert.match(ctx.__lastBody,/data-v1-multi="step_inputs"[^>]+checked/);
    assert.match(ctx.__lastBody,/data-v1-multi="step_outputs"[^>]+checked/);
  }finally{
    ctx.document.querySelectorAll=oldQuery;ctx.persistRecoverySnapshot=oldPersist;ctx.toast=oldToast;ctx.segmented=oldSegmented;ctx.structuredClone=oldClone;ctx.fieldOptions=oldFieldOptions;eng.processSteps=[];
  }
});

// [AUNEA-UAT-PROC-010] END

test('private Pasos page renders a single map-layer confirmation control',()=>{
  eng.processSteps=[];eng.frictions=[];eng.answers={};
  const html=ctx.consultantStepsPage();
  assert.equal((html.match(/data-confirm-process-layer="map"/g)||[]).length,1);
});

test('AS-IS construction reuses prior context before exposing the full catalog',()=>{
  const oldFieldOptions=ctx.fieldOptions;
  ctx.fieldOptions=set=>({
    OS_ACTOR_ROLE:[{value:'OPS',label:'Operaciones'},{value:'FIN',label:'Finanzas'},{value:'IT',label:'IT'},{value:'OTHER',label:'Otro'}],
    OS_TOOL_CATEGORY:[{value:'ERP',label:'ERP'},{value:'CRM',label:'CRM'},{value:'OTHER',label:'Otro'}]
  }[set]||[]);
  eng.answers={DF017:['OPS','FIN']};eng.processSteps=[{id:'S1',status:'ACTIVE',actor:'OPS',tool:'ERP'}];
  try{
    assert.deepEqual(Array.from(ctx.processContextValues(eng,'OS_ACTOR_ROLE')),['OPS','FIN']);
    const html=ctx.datalistControl('step_actor','OS_ACTOR_ROLE','','Rol',ctx.processContextValues(eng,'OS_ACTOR_ROLE'));
    assert.match(html,/data-value="OPS"/);
    assert.match(html,/data-value="FIN"/);
    assert.match(html,/data-value="IT"/);
    assert.match(html,/data-context-catalog-extra="step_actor"/);
    assert.match(html,/Mostrar más/);
  }finally{ctx.fieldOptions=oldFieldOptions;eng.answers={};eng.processSteps=[]}
});

test('DF020 recommendation opens the existing decision-step popup as a suggestion, never auto-creates a branch',()=>{
  assert.match(code,/data-add-recommended-decision="DF020"/);
  assert.match(code,/data-add-recommended-decision="DF020"[^\n]*addDecisionStep/);
  assert.match(code,/function addDecisionStep\(\)[\s\S]*openStepModal\(null,null,\{step_name:'Decisión',step_type:'ST04',decision_criteria:criteria,_ui:\{has_decision:true\}\}\)/);
  const fn=code.slice(code.indexOf('function asisVariantCandidates'),code.indexOf('function asisMapPage'));
  assert.doesNotMatch(fn,/processSteps\.push/);
});

