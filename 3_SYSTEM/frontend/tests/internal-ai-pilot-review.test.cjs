// [AUNEA-UAT-PG11-AUDIT-200] START — Transient audit, selective recovery and client exclusion.
// SOURCE: DEC-052/055; PG11 REVIEW. INPUTS: synthetic backend; OUTPUTS: assertions.
// SIDE_EFFECTS: none external. CHANGE_RISK: LOW.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const src=require('./contract-source.cjs')('domain/internal-ai-pilot.js');
const index=fs.readFileSync(path.join(root,'index.html'),'utf8');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'module-manifest.json'),'utf8'));

// Behavioral regression: the button must respond to a real delegated click,
// show backend failures permanently, and keep the active consultant inputs intact.
const vm=require('node:vm');
function aiPilotHarness({fail=false,steps=['S1'],failReview=false,blockingSteps=[],protocol='PG11_REVIEW_20261111_5'}={}){
  const listeners=new Map(), nodes=new Map(), requests=[];
  let provider=null,renderCount=0,registrationCount=0,notice=null;
  let shouldFailReview=failReview;
  const snapshot={version:2};
  const diagnostic={input_snapshot_hash:'hash'};
  const tobe={version:1,sourceSnapshotVersion:2,status:'DRAFT',items:steps.map(sourceStepId=>({sourceStepId}))};
  const engagement={id:'SYNTHETIC',confirmedAsIs:true,tobeProposals:[tobe]};
  const proposal={status:'DRAFT',engagement_id:'SYNTHETIC',snapshot_version:2,
    item:{source_step_id:'S1',transformation:'Se modifica',problem_resolved:'Registro disperso',rationale:'Acción propuesta: registrar entradas. Resultado esperado: mayor trazabilidad. Justificación: el paso registra solicitudes',
      source_refs:['S1'],limitations:'Pendiente de revisión'},input_hash:'ENGAGEMENT_HASH_DIFFERENT_FROM_DIAGNOSTIC',model:'aunea-qwen3-4b:latest'};
  const button={disabled:false,dataset:{},textContent:'Analizar pasos pendientes con IA',removeAttribute:()=>{}};
  const disk=new Map();
  const localStorage={getItem:key=>disk.get(key)||null,setItem:(key,value)=>disk.set(key,String(value))};
  notice={textContent:'',className:'notice info',outerHTML:'',insertAdjacentElement:()=>{}};
  nodes.set('generateTobeAiPilot',button);nodes.set('tobeAiPilotStatus',notice);
  const document={
    addEventListener:(type,fn)=>listeners.set(type,fn),
    getElementById:id=>nodes.get(id)||null,
    querySelector:()=>null,
    querySelectorAll:selector=>String(selector).includes('#generateTobeAiPilot')?[button]:[],
    createElement:()=>({type:'button',className:'',setAttribute:()=>{},textContent:'',disabled:false})
  };
  const ai={
    available:()=>!!provider, register:p=>{provider=p},
    clear:()=>{provider=null},
    propose:async(kind,e)=>({proposal:await provider.propose({kind,engagement:e})})
  };
  const sandbox={
    document,console,Map,Set,Error,String,JSON,Promise,
    AbortController:globalThis.AbortController,setInterval:()=>1,clearInterval:()=>{},
    state:{backendOnline:true,backendUrl:'http://localhost:8010',engagements:[engagement]},
    STORAGE_KEY:'aunea_internal_v1',localStorage,
    markDirty:()=>{},
    saveState:()=>{localStorage.setItem('aunea_internal_v1',JSON.stringify({engagements:[engagement]}));return true},
    confirmedSnapshot:()=>snapshot,currentDiagnosticOutput:()=>diagnostic,
    currentEng:()=>engagement,latestTobe:()=>engagement.tobeProposals.at(-1),
    tobeEditable:p=>p?.status==='DRAFT',AiAgentService:ai,
    buildBackendPayload:()=>({engagement_id:'SYNTHETIC'}),
    saveTobeFromDom:e=>sandbox.persistTobeAiDraft(e),
    checkBackend:async()=>true,render:()=>{renderCount++},toast:()=>{},
    now:()=> '2026-11-03T17:00:00Z',
    esc:x=>String(x),tobePage:()=>'<button class="btn" id="saveTobe">Guardar</button><div class="card card-pad section"></div>',
    registerInternalWorkPages:()=>{registrationCount++},postBind:()=>{},
    fetch:async(url,opts)=>{
      requests.push({url,opts});
      if(url.endsWith('/status'))return {ok:true,json:async()=>({status:'AVAILABLE',provider:'ollama',model:'aunea-qwen3-4b:latest',pg11_review_protocol:protocol})};
      if(url.endsWith('/tobe-review-basic')&&shouldFailReview)return {ok:false,status:503,json:async()=>({detail:'Fallo de prueba de reglas.'})};
      if(url.endsWith('/tobe-review-basic'))return {ok:true,json:async()=>({
        status:'CHECKED_WITH_NOTES',summary:'Comprobación básica por reglas, sin Ollama.',
        review_mode:'RULES_ONLY',issues:[{step_id:'S1',category:'BLOCKING',
          issue:'Transformación incoherente',evidence:'Intervención modificada',
          action:'Revisión humana'}],
        protocol_revision:protocol,blocking_step_ids:['S1'],
        requires_human_review:true
      })};
      if(url.endsWith('/tobe-review')&&shouldFailReview)return {ok:false,status:503,json:async()=>({detail:'Sin respuesta de Ollama.'})};
      if(url.endsWith('/tobe-review'))return {ok:true,json:async()=>({
        status:blockingSteps.length?'CHECKED_WITH_NOTES':'CHECKED',
        summary:'Coherencia global revisada',issues:[],
        protocol_revision:protocol,
        blocking_step_ids:blockingSteps,requires_human_review:true})};
      if(fail)return {ok:false,status:409,json:async()=>({detail:'El diagnóstico no corresponde al AS-IS vigente.'})};
      return {ok:true,json:async()=>({...proposal,
        item:{...proposal.item,source_step_id:JSON.parse(opts.body).source_step_id,source_refs:[JSON.parse(opts.body).source_step_id]},
        context_trace:{source_step_id:JSON.parse(opts.body).source_step_id,
          friction_ids:['F1'],risk_ids:[],evidence_ids:['EV-F1'],
          explicit_routes:[],unresolved_routes:[],
          diagnostic_mode:'REFERENCIA_HASH_SIN_DIAGNOSTICO_COMPLETO',
          context_scope:'SOLO_ESTUDIO_ACTIVO_CONFIRMADO'}})};
    }
  };
  vm.createContext(sandbox);
  vm.runInContext(src,sandbox);
  vm.runInContext('registerInternalWorkPages();registerInternalWorkPages()',sandbox);
  document.__auneaAiPilotClickHandler=listeners.get('click');
  const click=()=>listeners.get('click')({
    target:{closest:selector=>selector==='#generateTobeAiPilot'?button:null},
    preventDefault:()=>{}
  });
  const clickFresh=()=>listeners.get('click')({
    target:{closest:selector=>selector==='#regenerateTobeAiPilot'?{disabled:false}:null},
    preventDefault:()=>{}
  });
  const settle=async()=>{for(let i=0;i<8;i++)await new Promise(resolve=>setImmediate(resolve))};
  return {sandbox,click,clickFresh,settle,requests,button,notice,tobe,engagement,snapshot,diagnostic,setReviewFailure:v=>{shouldFailReview=v},
    get renderCount(){return renderCount},get registrationCount(){return registrationCount}};
}
test('failed AI request displays durable HTTP detail, re-enables the button, no silent reset',async()=>{
  const app=aiPilotHarness({fail:true});
  app.click();
  await app.settle();
  assert.equal(app.requests.length,2);
  assert.match(app.notice.textContent,/HTTP 409/);
  assert.match(app.notice.textContent,/diagnóstico no corresponde/);
  assert.equal(app.notice.className,'notice warn');
  assert.equal(app.button.disabled,false);
  assert.equal(app.renderCount,0);
});

// [AUNEA-UAT-PG11-REVIEW-ONLY-217] START — retry button must have a real, visible,
// [AUNEA-UAT-PG11-REVIEW-ONLY-217] END
test('fresh regeneration never reuses prior activities after a review failure',async()=>{
  const app=aiPilotHarness({steps:['S1','S2'],failReview:true});
  app.click();await app.settle();
  assert.equal(app.requests.length,4); // status, S1, S2, failed review
  app.setReviewFailure(false);
  app.clickFresh();await app.settle();
  assert.equal(app.requests.length,8); // status, NEW S1, NEW S2, review
  assert.deepEqual(app.requests.slice(5,7).map(x=>JSON.parse(x.opts.body).source_step_id),['S1','S2']);
  assert.match(app.notice.outerHTML,/Generar propuestas nuevas/);
  assert.equal(app.renderCount,0,'unsaved consultant form edits remain untouched');
});

test('audit displays transmitted values and blocks rendering or generation in client surface',async()=>{
  const app=aiPilotHarness();
  const context={current_activity:{id:'S1',step_name:'Registrar'},explicit_linked_frictions:[{id:'F1',observable_signal:'Entrada duplicada'}],official_diagnostic_findings:{linked_pain_results:[{pain_id:'P1',state:'INDICATED'}]}};
  app.sandbox.trace={S1:{attempts:[{sent:true,request_bytes:1234,budget_bytes:11000,prompt_eval_count:500,
    input_token_limit:4000,request:{messages:[{content:'Instrucciones reales'},{content:'DATOS\n'+JSON.stringify(context)}],options:{num_ctx:8192}},
    original_response:{items:[{source_step_id:'S1'}]},validation_status:'CONTRATO_VALIDO_PENDIENTE_REVISION'}]}};
  const html=vm.runInContext('internalAiPilotTracePanel(trace)',app.sandbox);
  assert.match(html,/Auditoría técnica IA/);
  assert.doesNotMatch(html,/data-ai-review-audit/,
    'a rules check has no Ollama reviewer trace');
  assert.doesNotMatch(html,/Entrada duplicada|Instrucciones reales/,'raw payload must be rendered on demand');
  const details=vm.runInContext('internalAiAuditContext(trace.S1,0)',app.sandbox);
  assert.match(details,/Entrada duplicada/);assert.match(details,/INDICATED/);assert.match(details,/1234/);
  assert.match(details,/Instrucciones reales/);assert.match(details,/data-ai-copy/);
  app.sandbox.isClientDisplay=()=>true;
  assert.equal(vm.runInContext('internalAiPilotPanel(currentEng())',app.sandbox),'');
  app.click();await app.settle();assert.equal(app.requests.length,0);
});

test('PG11 retrieves saved but stale historical AI proposal as read-only instead of hiding it',()=>{
  const app=aiPilotHarness({steps:['S1']});
  app.tobe.aiDraft={
    sourceSnapshotVersion:2,diagnosticInputHash:'previous-diagnostic',savedAt:'2026-11-03T18:00:00Z',
    proposal:{status:'DRAFT',engagement_id:'SYNTHETIC',snapshot_version:2,input_hash:'PREVIOUS_HASH',
      model:'aunea-qwen3-4b:latest',items:[{source_step_id:'S1',
        transformation:'Se modifica',problem_resolved:'Fricción con trazabilidad',
        rationale:'Acción propuesta: validar antes del registro. Resultado esperado: menos errores. Justificación: evidencia previa.',
        source_refs:['S1'],limitations:'Revisión humana'}],
      review:{status:'CHECKED',summary:'Versión anterior',blocking_step_ids:[],issues:[]}}
  };
  assert.equal(vm.runInContext('internalAiSavedDraft(currentEng())',app.sandbox),null,
    'out-of-date snapshot must not be treated as applicable');
  const recovered=vm.runInContext('internalAiHistoricalDraft(currentEng())',app.sandbox);
  assert.equal(recovered.version,1);
  const html=vm.runInContext('internalAiPilotPanel(currentEng())',app.sandbox);
  assert.match(html,/Propuesta IA anterior recuperada/);
  assert.match(html,/validar antes del registro/);
  assert.doesNotMatch(html,/id="applyTobeAiPilot"/);
  assert.doesNotMatch(html,/id="saveTobeAiPilot"/);
});

test('Guardar borrador retains unapproved AI narrative and reviewer findings without HTTP trace',async()=>{
  const app=aiPilotHarness({blockingSteps:['S1'],steps:['S1','S2']});
  app.click();await app.settle();
  assert.equal(vm.runInContext('persistTobeAiDraft(currentEng())',app.sandbox),true);
  assert.equal(app.tobe.status,'DRAFT');
  assert.equal(app.tobe.aiDraft.sourceSnapshotVersion,2);
  assert.equal(app.tobe.aiDraft.diagnosticInputHash,'hash');
  assert.equal(app.tobe.aiDraft.proposal.input_hash,'ENGAGEMENT_HASH_DIFFERENT_FROM_DIAGNOSTIC');
  assert.equal(app.tobe.aiDraft.proposal.items.length,2);
  const beforeSave=vm.runInContext('internalAiPilotPanel(currentEng())',app.sandbox);
  assert.match(beforeSave,/Propuesta IA guardada en el borrador/,
    'a completed AI proposal must be durable even before the redundant manual-save click');
  assert.equal(vm.runInContext("saveState('Guardar borrador TO-BE')",app.sandbox),true);
  const inSession=vm.runInContext('internalAiPilotPanel(currentEng())',app.sandbox);
  assert.match(inSession,/Propuesta IA guardada en el borrador/);
  app.engagement.tobeProposals=JSON.parse(JSON.stringify(app.engagement.tobeProposals));
  assert.match(app.tobe.aiDraft.proposal.items[0].rationale,/Resultado esperado/);
  assert.deepEqual(JSON.parse(JSON.stringify(app.tobe.aiDraft.proposal.review.blocking_step_ids)),['S1']);
  assert.doesNotMatch(JSON.stringify(app.tobe.aiDraft),/context_traces|prompt_eval_count|\"request\"|original_response/);
  vm.runInContext('__auneaAiPreview.clear()',app.sandbox);
  const saved=vm.runInContext('internalAiSavedDraft(currentEng())',app.sandbox);
  assert.equal(saved.items.length,2);
  const html=vm.runInContext('internalAiPilotPanel(currentEng())',app.sandbox);
  assert.match(html,/Propuesta IA recuperada del borrador guardado/);
  assert.match(html,/Resultado esperado/);
  assert.match(html,/No apta para aplicar/);
  assert.doesNotMatch(html,/id="applyTobeAiPilot"/);
});

test('a new TO-BE version never inherits the previous version AI suggestion',async()=>{
  const app=aiPilotHarness();
  app.click();await app.settle();
  assert.equal(vm.runInContext('persistTobeAiDraft(currentEng())',app.sandbox),true);
  const next={version:2,sourceSnapshotVersion:2,status:'DRAFT',items:[{sourceStepId:'S1'}]};
  app.engagement.tobeProposals.push(next);
  assert.equal(vm.runInContext('internalAiSavedDraft(currentEng())',app.sandbox),null);
  assert.equal(vm.runInContext('persistTobeAiDraft(currentEng())',app.sandbox),true);
  assert.equal(next.aiDraft,undefined,'the cached suggestion belongs to the previous version');
});

// [AUNEA-UAT-PG11-AUDIT-200] END
