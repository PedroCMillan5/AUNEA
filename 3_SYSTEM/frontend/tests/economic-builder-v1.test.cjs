// [AUNEA-UAT-ECON-010] START — Economics builder copy/label regression
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..');
const code=require('./contract-source.cjs')('domain/economics.js');
const i18nCode=fs.readFileSync(path.join(root,'core/i18n.js'),'utf8');

function makeCtx(){
  const domFields={};
  const schema={tables:{REF_ECON_DRIVER:[{Economic_Driver_ID:'ED01',Name:'Manual execution time'},{Economic_Driver_ID:'ED02',Name:'Duplicate entry time'}]}};
  const eng={economicInputs:[],risks:[],processSteps:[],__contributors:[],__waitContributors:[]};
  const ctx={
    console,schema,state:{backendOnline:true,backendUrl:'http://backend.test'},
    checkBackend:async()=>true,normalizeArray:v=>Array.isArray(v)?v:v==null?[]:[v],
    fetch:async()=>({ok:true,json:async()=>({status:'INCOMPLETE',gaps:['DF021: volumen habitual pendiente'],annual_cases:null})}),
    currentEng:()=>eng,
    activeTimeContributors:e=>e.__contributors||[],
    waitTimeContributors:e=>e.__waitContributors||[],
    esc:v=>String(v??''),attr:v=>String(v??''),labelFrom:(set,v)=>v||'—',
    auneaSelectControl:(id,opts,val,{extra='',placeholder='Selecciona…'}={})=>`<div class="canonical-aunea-select"><input type="hidden" id="${id}" value="${val||''}" ${extra}><details class="aunea-select"><summary><span>${placeholder}</span><i></i></summary><div class="aunea-select-menu">${(opts||[]).map(o=>`<button data-aunea-select-option="${id}" data-value="${o.value}">${o.label}</button>`).join('')}</div></details></div>`,
    section:(title,sub,body,actions)=>`${body}${actions||''}`,
    openModal:(title,body,onSave)=>{ctx.__lastBody=body;ctx.__lastOnSave=onSave},
    closeModal:()=>{},markDirty:()=>{},render:()=>{},toast:()=>{},now:()=>'',id:p=>`${p}-1`,
    document:{getElementById:(elId)=>{if(!domFields[elId])domFields[elId]={style:{},dataset:{},value:'',disabled:false,textContent:'',innerHTML:'',isConnected:true,addEventListener(){},removeAttribute(){},setAttribute(){}};return domFields[elId]}},
    confirm:()=>true
  };
  ctx.__eng=eng;ctx.__domFields=domFields;
  vm.createContext(ctx);
  vm.runInContext(i18nCode,ctx);
  vm.runInContext('globalThis.I18N_LABELS_ES=I18N_LABELS_ES;',ctx);
  vm.runInContext(code,ctx);
  return ctx;
}

test('economicBuilder keeps canonical driver ids internally but all visible driver labels are Spanish',()=>{
  const ctx=makeCtx();
  ctx.__eng.economicInputs=[{driver_id:'ED01',evidence_type:'MEASURED',annual_active_hours:10}];
  const html=ctx.economicBuilder(ctx.__eng);
  assert.match(html,/Tiempo de ejecución manual/);
  assert.match(html,/Evidencia: Medido/);
  assert.doesNotMatch(html,/Manual execution time/);
  assert.doesNotMatch(html,/>ED01</);
});

test('the economics builder never infers a direct-loss figure or an hours-per-year formula that is not governed — server-owned Economics remains the only source of derived totals',()=>{
  assert.doesNotMatch(code,/annual_wait_hours\s*=.*(occurrences|active_time)/);
  assert.doesNotMatch(code,/direct_loss.*=.*active_time.*error_rate/);
});

test('economic preview always uses server output, never browser annualization',async()=>{
  const ctx=makeCtx(),e=ctx.__eng;
  e.answers={DF021:100,DF022:'MONTH'};
  e.processSteps=[{id:'S1',status:'ACTIVE',step_name:'Validar',active_time:10,wait_time:20,rework_time:5,occurrences_per_case:1,applies_to:{mode:'ALL'},error_rate:{mode:'percent',value:10}}];
  e.frictions=[{id:'F1',status:'ACTIVE',affected_steps:['S1'],frequency:{mode:'percent',value:20},active_time_loss:{value:2}}];
  let request=null;ctx.fetch=async(url,options)=>{
    request={url,body:JSON.parse(options.body)};
    return {ok:true,json:async()=>({status:'CALCULATED',annual_cases:1200,annual_active_hours:200,annual_wait_exposure_hours:400,annual_rework_hours:10,gaps:[],frictions_pending_overlap_review:[]})};
  };
  const p=await ctx.economicTimeProjection(e);
  assert.equal(p.annualCases,1200);
  assert.equal(p.active,200);
  assert.equal(p.wait,400);
  assert.equal(p.rework,10);
  assert.ok(request.url.endsWith('/v1/diagnostic/time-projection'));
  assert.equal(request.body.volume,100);
  assert.equal(request.body.period,'MONTH');
  assert.equal(request.body.steps.length,1);
  assert.equal(request.body.frictions.length,1);
  assert.equal(ctx.economicProjectionForDriver(p,'ED01').active,200);
  assert.equal(ctx.economicProjectionForDriver(p,'ED05').active,10);
  assert.equal(ctx.economicProjectionForDriver(p,'ED13').wait,400);
  assert.equal(ctx.economicProjectionForDriver(p,'ED02'),null);
});
test('when the backend is offline, economic preview is explicitly unavailable',async()=>{
  const ctx=makeCtx();ctx.state.backendOnline=false;ctx.checkBackend=async()=>false;
  const p=await ctx.economicTimeProjection(ctx.__eng);
  assert.equal(p.available,false);
  assert.match(p.reason,/Backend no conectado/);
});

test('B03: overlapping economics input does not mutate engagement and manual capture demands selected evidence',()=>{
  const ctx=makeCtx(),e=ctx.__eng;
  e.economicInputs=[{driver_id:'ED01',annual_active_hours:100,step_ids:['S1']}];
  e.processSteps=[{id:'S1',step_name:'Inicio',status:'ACTIVE'}];ctx.activeSteps=a=>a.processSteps;
  let msg='';ctx.toast=x=>{msg=x};
  ctx.addEconomic(['S1']);
  Object.assign(ctx.__domFields,{econDriver:{value:'ED05'},econActive:{value:20},econActive_unit:{value:'h'},econWait:{value:0},econWait_unit:{value:'h'},econEvidence:{value:'CLIENT_DECLARED'}});
  ctx.__lastOnSave();
  assert.equal(e.economicInputs.length,1);
  assert.match(msg,/EAR-001\/004/);
  const ctx2=makeCtx();ctx2.addEconomic();
  Object.assign(ctx2.__domFields,{econDriver:{value:'ED02'},econActive:{value:20},econActive_unit:{value:'h'},econWait:{value:0},econWait_unit:{value:'h'},econEvidence:{value:''}});
  let warning='';ctx2.toast=x=>{warning=x};ctx2.__lastOnSave();
  assert.equal(ctx2.__eng.economicInputs.length,0);
  assert.match(warning,/Selecciona la evidencia/);
});

test('No-Reask: changing a step while the HTTP projection is in flight cannot cache or display the old result as current',async()=>{
  const ctx=makeCtx(),e=ctx.__eng;
  e.answers={DF021:100,DF022:'MONTH'};
  e.processSteps=[{id:'S1',status:'ACTIVE',active_time:10,wait_time:0,rework_time:0}];
  ctx.activeSteps=x=>x.processSteps;
  let sent,release;
  ctx.fetch=(_url,options)=>{
    sent=JSON.parse(options.body);
    return new Promise(resolve=>{release=()=>resolve({ok:true,json:async()=>({
      status:'CALCULATED',annual_active_hours:200,active_minutes_per_case:10,rework_minutes_per_case:0,gaps:[]
    })})});
  };
  const pending=ctx.economicTimeProjection(e);
  assert.equal(sent.steps[0].active_time,10);
  e.processSteps[0].active_time=20;
  release();
  const result=await pending;
  assert.equal(result.available,false);
  assert.equal(result.status,'STALE');
  assert.match(result.reason,/cambiaron durante el cálculo/);
  assert.equal(e._sessionTimeProjection,undefined,'an old response must not populate the full-process cache');
  assert.equal(sent.steps[0].active_time,10,'the HTTP request must preserve the original input snapshot');
  let lastBody;
  ctx.fetch=async(_url,options)=>{
    lastBody=JSON.parse(options.body);
    return {ok:true,json:async()=>({status:'CALCULATED',annual_active_hours:400,active_minutes_per_case:20,rework_minutes_per_case:0,gaps:[]})};
  };
  const current=await ctx.economicTimeProjection(e);
  assert.equal(current.available,true);
  assert.equal(lastBody.steps[0].active_time,20);
  assert.equal(e._sessionTimeProjection.output.active_minutes_per_case,20);
});

// [AUNEA-UAT-ECON-010] END

test('ED15 is never offered as a new or editable EconomicInput because volume belongs to Demand',()=>{
  const ctx=makeCtx();
  ctx.schema.tables.REF_ECON_DRIVER.push({Economic_Driver_ID:'ED15',Name:'Case volume'});
  ctx.addEconomic();
  assert.doesNotMatch(ctx.__lastBody,/data-value="ED15"/);
  assert.match(ctx.__lastBody,/Selecciona…/);
  ctx.__eng.economicInputs=[{driver_id:'ED15',step_ids:[],evidence_type:'CLIENT_DECLARED'}];
  let msg='';ctx.toast=x=>msg=x;
  ctx.addEconomic([],0);
  assert.match(msg,/Demanda \(DF021\/DF022\)/);
});

test('DF077 practical capacity is captured on ED14 with role, hours, period and evidence',()=>{
  const ctx=makeCtx();
  ctx.schema.tables.REF_ECON_DRIVER.push({Economic_Driver_ID:'ED14',Name:'Capacity rate'});
  ctx.fieldOptions=id=>id==='OS_PERIOD'?[{value:'MONTH',label:'Mes'},{value:'YEAR',label:'Año'}]:[];
  ctx.__eng.processSteps=[{id:'S1',status:'ACTIVE',actor:'OPERATIONS',step_name:'Operación'}];
  ctx.addEconomic(['S1']);
  assert.match(ctx.__lastBody,/Capacidad práctica\/productiva del rol/);
  assert.match(ctx.__lastBody,/id="econCapacityValue"/);
  assert.match(ctx.__lastBody,/id="econCapacityPeriod"/);
  assert.match(ctx.__lastBody,/id="econRole"/);
  Object.assign(ctx.__domFields,{
    econDriver:{value:'ED14'},econActive:{value:'0'},econActive_unit:{value:'h'},econWait:{value:'0'},econWait_unit:{value:'h'},
    econRate:{value:'32'},econRole:{value:'OPERATIONS'},econCapacityValue:{value:'125'},econCapacityPeriod:{value:'MONTH'},
    econDirect:{value:''},econTool:{value:''},econCash:{value:''},econEvidence:{value:'CLIENT_DECLARED'}
  });
  ctx.__lastOnSave();
  assert.equal(ctx.__eng.economicInputs.length,1);
  const row=ctx.__eng.economicInputs[0];
  assert.equal(row.driver_id,'ED14');
  assert.equal(row.role_or_resource,'OPERATIONS');
  assert.equal(row.value,125);
  assert.equal(row.unit,'h');
  assert.equal(row.period,'MONTH');
  assert.equal(row.capacity_cost_rate_eur_hour,32);
});

