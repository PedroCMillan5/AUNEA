// [AUNEA-UAT-PROC-LAYERS-045] START — four-layer increment, restored dropdowns, horizontal routed graph
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..');
const process=require('./contract-source.cjs')('domain/process.js');
const risk=fs.readFileSync(path.join(root,'domain/risk.js'),'utf8');
const econ=require('./contract-source.cjs')('domain/economics.js');
const css=require('./contract-source.cjs')('ui-system.css');
function setup(){
  const e={processSteps:[],frictions:[],risks:[],economicInputs:[],answers:{DF014:'Inicio',DF015:'Fin'},processTab:'cliente'};
  const fields={},events={},label={textContent:''},help={textContent:''};
  const document={
    addEventListener(){},
    getElementById:id=>fields[id]||null,
    querySelector:selector=>selector==='[data-process-applies-label]'?label:selector==='[data-process-applies-help]'?help:null,
    querySelectorAll:()=>[]
  };
  const ctx={
    console,document,state:{returnTo:null},schema:{friction_pain_map:[],flow:[]},
    bindForms:()=>{},normalizeArray:v=>Array.isArray(v)?v:v==null||v===''?[]:[v],
    activeSteps:x=>x.processSteps.filter(s=>s.status!=='SUPERSEDED'),
    activeFrictions:x=>x.frictions.filter(f=>f.status!=='SUPERSEDED'),
    currentEng:()=>e,fieldOptions:()=>[],labelFrom:(set,v)=>v||'—',formatContextValue:(f,v)=>Array.isArray(v)?v.join(', '):String(v??''),
    section:(title,description,body)=>body,attr:v=>String(v??'').replaceAll('"','&quot;'),esc:v=>String(v??''),
    num:v=>Number(v||0),pageTop:()=>'',requiredMark:()=>'*',
    auneaSelectControl:(id,opts,val)=>'<input id="'+id+'" value="'+(val||'')+'">',
    audit:()=>{},id:p=>p+'-TEST',now:()=>'',markDirty:()=>{},render:()=>{},toast:()=>{},
    closeModal:()=>{},openModal:()=>{},segmented:()=>'',riskBuilder:()=>'<div>Riesgos</div>',economicBuilder:()=>'<div>Impacto</div>',structuredClone
  };
  vm.createContext(ctx);vm.runInContext(process,ctx);
  return {ctx,e,fields,events,label,help};
}

test('scope roles and material variants remain visible as inherited context in the AS-IS map',()=>{
  const {ctx,e}=setup();
  e.answers.DF017=['CUSTOMER','OPERATIONS','MANAGER'];
  e.answers.DF020=['CASE_TYPE','URGENCY'];
  e.processSteps=[{id:'A',status:'ACTIVE',step_name:'Recibir'}];
  const html=ctx.clientProcessView(e,e.processSteps,[],'cliente');
  assert.match(html,/data-asis-participants="DF017"/);
  assert.match(html,/CUSTOMER · OPERATIONS · MANAGER/);
  assert.match(html,/data-asis-variant-candidates="DF020"/);
  assert.match(html,/CASE_TYPE · URGENCY/);
  assert.match(html,/Aún no hay una decisión en el mapa que represente una ruta alternativa/);
  const consoleMap=ctx.asisMapPage(e,e.processSteps,[]);
  assert.match(consoleMap,/data-asis-participants="DF017"/);
  assert.match(consoleMap,/data-asis-variant-candidates="DF020"/);
});

test('client layer exposes only the matching per-step add action and linked badges open the owning editor',()=>{
  const {ctx,e}=setup();
  e.processSteps=[{id:'A',status:'ACTIVE',step_name:'Recibir'}];
  e.frictions=[{id:'F',status:'ACTIVE',affected_steps:['A'],friction_type:'P01'}];
  e.risks=[{step_ids:['A'],description:'Riesgo'}];
  e.economicInputs=[{step_ids:['A'],driver_id:'ED01'}];
  const fr=ctx.clientProcessView(e,e.processSteps,e.frictions,'fricciones');
  assert.match(fr,/data-add-friction-step="A"/);assert.doesNotMatch(fr,/data-add-risk-step="A"/);assert.doesNotMatch(fr,/data-add-economic-step="A"/);
  const ri=ctx.clientProcessView(e,e.processSteps,e.frictions,'riesgos');
  assert.match(ri,/data-add-risk-step="A"/);
  const im=ctx.clientProcessView(e,e.processSteps,e.frictions,'impacto');
  assert.match(im,/data-add-economic-step="A"/);
  assert.match(fr,/data-edit-friction="F"/);
  assert.match(fr,/data-edit-risk-index="0"/);
  assert.match(fr,/data-edit-economic-index="0"/);
  assert.match(process,/currentEng\(\)\.processTab='fricciones'/);
  assert.match(process,/currentEng\(\)\.processTab='riesgos'/);
  assert.match(process,/currentEng\(\)\.processTab='impacto'/);
});

test('render retains actual horizontal and vertical map scroll across an in-place layer redraw',()=>{
  const code=require('./contract-source.cjs')('core/state.js');
  const snippet=code.slice(code.indexOf('// ['+'AUNEA-FE-PROC-VIEWPORT-052'+'] START'),code.indexOf('function goToProcessFromStage()'));
  const study={id:'ENG-1',processTab:'fricciones'};
  let canvas={scrollLeft:640,scrollTop:70},processMain={scrollTop:480},workspace={dataset:{processEngagement:'ENG-1'}};
  const content={set innerHTML(v){canvas={scrollLeft:0,scrollTop:0};processMain={scrollTop:0};workspace={dataset:{processEngagement:'ENG-1'}};this.value=v},get innerHTML(){return this.value}};
  const document={querySelector:q=>q==='.flow-canvas'?canvas:q==='.client-process-main'?processMain:q==='[data-process-engagement]'?workspace:null,
    getElementById:q=>q==='content'?content:null,documentElement:{classList:{toggle(){}}},body:{classList:{toggle(){}}}};
  const frames=[];
  const window={scrollX:0,scrollY:480,scrollTo(x,y){this.scrollX=x;this.scrollY=y}};
  const ctx={document,window,state:{activePage:'proceso'},pages:{proceso:()=>'<div>Mapa AS-IS</div>'},
    currentEng:()=>study,renderNav(){},updateHeader(){},bindCommon(){},postBind(){},
    requestAnimationFrame:fn=>{frames.push(fn)},publishSessionSnapshot(){},toast(){},advanceEngagementTo(){},isProcessEditorWindow(){return false}};
  vm.createContext(ctx);vm.runInContext(snippet,ctx);
  // Changing from Risks to Impact must retain the same flow position after graph layout.
  study.processTab='impacto';ctx.render();
  assert.equal(canvas.scrollLeft,0,'Impact may create a new canvas before it is measured');
  assert.equal(frames.length,1);
  frames.shift()();assert.equal(frames.length,1);
  frames.shift()();
  assert.equal(canvas.scrollLeft,640);assert.equal(canvas.scrollTop,70);
  assert.equal(processMain.scrollTop,480,'the actual client-process vertical scroller must not jump to the top during map redraw');
  assert.equal(study.processTab,'impacto');
  ctx.state.activePage='diagnostico';ctx.pages.diagnostico=()=>'<div>Diagnóstico</div>';
  ctx.setPage('proceso');
  assert.equal(study.processTab,'impacto','reentering the editor cannot force the Pasos layer');
});
// [AUNEA-UAT-PROC-LAYERS-045] END
