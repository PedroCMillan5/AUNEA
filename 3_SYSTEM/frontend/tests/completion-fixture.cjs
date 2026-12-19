// [AUNEA-UAT-COMPLETION-FIXTURE-790] START — Preparar estados de completitud y edición de sesión
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..');
const noReaskCode=fs.readFileSync(path.join(root,'domain/no-reask.js'),'utf8');
const engineAdapterCode=require('./contract-source.cjs')('services/engine-adapter.js');
const completionCode=fs.readFileSync(path.join(root,'domain/completion.js'),'utf8');
const i18nCode=fs.readFileSync(path.join(root,'core/i18n.js'),'utf8');
const diagFieldsCode=fs.readFileSync(path.join(root,'pages/diagnostic-stages.js'),'utf8');

const schema={
  flow:[
    {Stage_ID:'S01',Stage_ES:'Contexto'},
    {Stage_ID:'S02',Stage_ES:'Alcance IA'},
    {Stage_ID:'S03',Stage_ES:'Cierre (sin campos directos)'}
  ],
  fields:[
    {Field_ID:'DF900',Stage_ID:'S01',Requiredness:'REQUIRED_90M',Ask_Mode:'FREE_TEXT',Branch_Rule_ID:'BR-BASE',Pregunta_o_etiqueta_ES:'Empresa'},
    {Field_ID:'DF010',Stage_ID:'S01',Requiredness:'REQUIRED_90M',Ask_Mode:'FREE_TEXT',Branch_Rule_ID:'BR-BASE',Pregunta_o_etiqueta_ES:'Objetivo del estudio'},
    {Field_ID:'DF088',Stage_ID:'S02',Requiredness:'CONDITIONAL_90M',Ask_Mode:'FREE_TEXT',Branch_Rule_ID:'BR-BASE',Pregunta_o_etiqueta_ES:'Detalle IA'},
    {Field_ID:'DF200',Stage_ID:'S02',Requiredness:'REQUIRED_90M',Ask_Mode:'FREE_TEXT',Branch_Rule_ID:'BR-AI',Pregunta_o_etiqueta_ES:'Alcance de asistencia IA'}
  ]
};

function confirmTechnicalReview(e){
  const keys=['process_design_first','existing_tool_can_close','unstructured_interpretation_need','bounded_action_space','management_visibility_need'];
  e.engineGates=Object.fromEntries(keys.map(k=>[k,e.engineGates?.[k]||'NO']));
  e.engineGateReview={snapshotVersion:1,decisions:Object.fromEntries(keys.map(k=>[k,{answer:e.engineGates[k],basis:'REVIEW'}]))};
  return e;
}
function makeEngagement(){
  return {companyId:'c1',contactIds:[],answers:{},processSteps:[],frictions:[],risks:[],economicInputs:[],confirmedAsIs:false,engineGates:{}};
}

function makeCtx(){
  const ctx={
    console,schema,
    companyById:()=>({id:'c1',name:'ACME'}),
    fieldOptions:()=>[],
    labelFrom:(setId,v)=>v,
    normalizeArray:v=>Array.isArray(v)?v:(v==null||v===''?[]:[v]),
    setAnswer:()=>{},bindForms:()=>{},markDirty:()=>{},render:()=>{},setPage:()=>{},
    openModal:()=>{},closeModal:()=>{},toast:()=>{},now:()=>'',runDiagnosis:()=>{},processPage:()=>'<PROCESS>',consultantFrictionsPage:()=>'<FRICTIONS>',consultantRisksPage:()=>'<RISKS>',consultantImpactPage:()=>'<IMPACT>',
    answerDetails:e=>{e.answerDetails=e.answerDetails||{};return e.answerDetails},audit:()=>{},
    // This isolated VM does not load engagement.js. Simulate a sealed record only
    // for fixtures that explicitly set confirmedAsIs, never for an open session.
    confirmedSnapshot:e=>e?.confirmedAsIs?{version:1,finalClosure:true}:null,
    processBoundaryValue:(e,fid)=>e?.answers?.[fid]||'',
    processGraphHtml:()=>'<div class="process-graph-test-stub">Mapa confirmado para revisión</div>',
    formatDateEs:v=>v,
    numberParts:v=>(v&&typeof v==='object'?v:{value:v??'',unit:'',period:'',mode:''}),
    renderQuestion:()=>'<QUESTION>',
    esc:v=>String(v??''),attr:v=>String(v??''),
    section:(title,sub,body)=>body,pageTop:(title,sub,actions)=>actions||'',
    renderControl:()=>'<input class="stub">',
    auneaSelectControl:(id,opts,val,{extra='',placeholder='Selecciona…'}={})=>`<div class="canonical-aunea-select"><input type="hidden" id="${id}" value="${val||''}" ${extra}><details class="aunea-select" data-aunea-select="${id}"><summary><span>${placeholder}</span><i></i></summary><div class="aunea-select-menu">${(opts||[]).map(o=>`<button data-aunea-select-option="${id}" data-value="${o.value}">${o.label}</button>`).join('')}</div></details></div>`,
    requiredMark:()=>'<span class="required-mark" title="Campo obligatorio">*</span>',
    REQUIRED_LEGEND_HTML:'<div class="field-help required-legend">Los campos marcados con <span class="required-mark" title="Campo obligatorio">*</span> son obligatorios.</div>',
    state:{backendOnline:true,returnTo:null},
    document:{querySelectorAll:()=>[],getElementById:()=>null}
  };
  ctx.currentEng=()=>ctx.__eng;
    // Shared page primitives the stage page composes with (defined in core/state.js at runtime).
  ctx.insCard=(title,body,opts)=>'<div class="ins-card">'+(title?'<h3>'+title+'</h3>':'')+body+'</div>';
  ctx.workspace=(main,inspector)=>'<div class="workspace"><div>'+main+'</div><aside class="inspector">'+inspector+'</aside></div>';
  ctx.kvRows=rows=>'<dl class="kv">'+rows.map(r=>'<dt>'+r[0]+'</dt><dd>'+r[1]+'</dd>').join('')+'</dl>';
  ctx.actionBar=(l,r)=>'<div class="action-bar">'+(l||'')+'<div class="ab-right">'+(r||'')+'</div></div>';
  ctx.prefillChip=s=>s?'<span class="prefill-chip">Prerrellenado desde '+s+'</span>':'';
vm.createContext(ctx);
  vm.runInContext(noReaskCode,ctx);
  vm.runInContext(engineAdapterCode,ctx);
  vm.runInContext(completionCode,ctx);
  vm.runInContext(i18nCode,ctx);
  vm.runInContext(diagFieldsCode,ctx);
  return ctx;
}


module.exports={fs,vm,path,root,noReaskCode,engineAdapterCode,completionCode,i18nCode,diagFieldsCode,schema,confirmTechnicalReview,makeEngagement,makeCtx};
// [AUNEA-UAT-COMPLETION-FIXTURE-790] END
