// [AUNEA-UAT-PG11-GLOBAL-OVERVIEW-288] START — global IA is not a TO-BE field writer.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const src=require('./pg11-source.cjs')();
const productionAttr=require('./contract-source.cjs')('core/state.js')
  .split('\n').find(line=>line.startsWith('function attr(v)'));
const rendererSource=require('./contract-source.cjs')('ui/renderer.js');
const productionBlock=id=>rendererSource.match(new RegExp('// \\['+id+'\\] START[\\s\\S]*?// \\['+id+'\\] END'))?.[0];
const sharedUi=productionAttr+'\n'+productionBlock('AUNEA-FE-GLOBAL-DISCLOSURE-450')+
  '\n'+productionBlock('AUNEA-FE-UI-DATA-L3-481');
if(!sharedUi)throw Error('Missing production shared disclosure renderer');
const ai=require('./contract-source.cjs')('domain/internal-ai-pilot.js');
const css=require('./contract-source.cjs')('ui-system.css');
const baseCss=require('./contract-source.cjs')('styles.css');
// Test-only stubs for the shared PG11 IA execution controller.
// The production controller is exercised separately; this harness isolates global orchestration.
const aiHarnessPrelude=[
  'const __auneaAiRuns=new Map();',
  'function internalAiStart(key,mode){__auneaAiWorking.add(key);__auneaAiRuns.set(key,{mode,cancelled:false,total:0,detail:""});}',
  'function internalAiStop(key){__auneaAiWorking.delete(key);__auneaAiRuns.delete(key);}',
  'function internalAiAssertActive(key){}',
  'function internalAiCancelled(key,error){return false;}',
  'function internalAiFetch(key,url,options){return fetch(url,options);}',
  'function internalAiUpdateProgress(e){}',
  'function internalAiSyncButtons(e){}'
].join('\n')+'\n';

const block=src.match(/\/\/ \[AUNEA-FE-PG11-GLOBAL-OVERVIEW-284\] START[\s\S]*?\/\/ \[AUNEA-FE-TOBE-GLOBAL-OVERVIEW-845\] END/)?.[0];
const contextBlock=src.match(/\/\/ \[AUNEA-FE-PG11-CONTEXT-289\] START[\s\S]*?\/\/ \[AUNEA-FE-PG11-CONTEXT-289\] END/)?.[0];

function harness(result){
  if(!block)throw Error('Falta sección global IA en PG11');
  const model={
    status:'DRAFT',version:2,sourceSnapshotVersion:3,
    aiGlobal:result?{tobeVersion:2,sourceSnapshotVersion:3,diagnosticInputHash:'HASH',
      result:{status:'DRAFT',engagement_id:'E1',snapshot_version:3,summary:'Mejorar la captura sin aumentar carga.',
      opportunities:result}}:undefined,
  };
  const env={e:{id:'E1',frictions:[{id:'F1',client_label:'Datos vivos no confirmados'}],
    confirmedSnapshots:[{version:3,frictions:[{id:'F1',status:'ACTIVE',
      client_label:'Captura duplicada',frequency:{value:100,mode:'percent',period:'case'},
      active_time_loss:{value:5,unit:'min'},time_attribution:{mode:'INCLUDED',step_id:'S1'},
      evidence_type:'EV02'}],risks:[]}]},p:model};
  const sandbox={
    currentDiagnosticOutput:()=>({input_snapshot_hash:'HASH'}),
    tobeEditable:p=>p.status==='DRAFT',
    tobeProposalSourceSteps:()=>[{id:'S1',step_name:'Recepción'}],
    tobeProposalSnapshot:e=>e.confirmedSnapshots[0],
    engagementOfRecord:e=>e,esc:x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;'),
    attr:x=>String(x??'').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;'),
    tobeHumanReviewRecord:(_,p)=>p.aiDraft?.humanReview||null,
    internalAiGlobalWorking:()=>false,internalAiGlobalMessage:()=>null,
  };
  vm.createContext(sandbox);vm.runInContext(sharedUi+'\n'+block,sandbox);
  return {html:()=>sandbox.tobeGlobalOverviewHtml(env.e,env.p),env};
}

test('global IA without a current result never reports zero verified coherence alerts',()=>{
 const none=harness(null);
 const html=none.html();
 assert.match(html,/Análisis pendiente/);
 assert.match(html,/Coherencia sin evaluar/);
 assert.doesNotMatch(html,/0 alertas de reglas/);
 assert.doesNotMatch(html,/Ninguna recomendación está aprobada/);
 assert.equal(none.env.p.aiGlobal,undefined,'reading the section must not create a new analysis');
});

test('section 01 renders missing client constraints as missing, never as fabricated declarations',()=>{
  const sandbox={schema:{fields:[]},
    tobeProposalSnapshot:()=>({version:2,processName:'Proceso',
      processSteps:[],answers:{DF012:'Inicio',DF013:'Fin'}}),
    diagnosticOutputFreshness:()=>({label:'Diagnóstico vigente'}),
    formatContextValue:(_,v)=>String(v),
    esc:x=>String(x??''),
  };
  vm.createContext(sandbox);vm.runInContext(sharedUi+'\n'+contextBlock,sandbox);
  const html=sandbox.tobeContextOverviewHtml({id:'E1'}, {status:'DRAFT',sourceSnapshotVersion:2});
  assert.match(html,/No consta/);
  assert.doesNotMatch(html,/Cliente autorizó|Sin restricciones declaradas/);
});

test('section 01 resolves DF016 from the sealed Contact snapshot without exposing its id',()=>{
  const snap={version:1,company:{id:'COMP-1',name:'Empresa UAT'},
    processName:'Recepción de facturas',processSteps:[],
    contacts:[{id:'UAT-LEVANTE-QA-CONT-002',name:'Laura Martínez',role:'Responsable de Operaciones'}],
    answers:{DF016:'UAT-LEVANTE-QA-CONT-002'}};
  const sandbox={schema:{fields:[]},tobeProposalSnapshot:()=>snap,
    diagnosticOutputFreshness:()=>({label:'Vigente'}),
    formatContextValue:(_,v)=>String(v),
    contactById:()=>({id:'UAT-LEVANTE-QA-CONT-002',companyId:'COMP-1',
      firstName:'Nombre modificado',lastName:'Después del cierre'}),
    contactFullName:ct=>[ct.firstName,ct.lastName].filter(Boolean).join(' ')||ct.name||'',
    esc:x=>String(x??'')};
  vm.createContext(sandbox);vm.runInContext(sharedUi+'\n'+contextBlock,sandbox);
  const original=JSON.stringify(snap);
  const html=sandbox.tobeContextOverviewHtml({companyId:'COMP-1'}, {status:'DRAFT',sourceSnapshotVersion:1});
  assert.match(html,/Laura Martínez · Responsable de Operaciones/);
  assert.doesNotMatch(html,/UAT-LEVANTE-QA-CONT-002|Nombre modificado/);
  assert.equal(JSON.stringify(snap),original,'PG11 must not mutate the sealed AS-IS');
});

test('complete global summaries and recommendations are shown in full beyond 240 characters',()=>{
 const longSummary=('Se identifican mejoras en la coordinación del proceso. ').repeat(7).trim();
 const how=('Reutilizar registros existentes con validación del responsable, '+
   'sin interrumpir los trabajos ni suprimir la aprobación humana. ').repeat(5).trim();
 const h=harness([{objective:'Mejorar visibilidad y trazabilidad',
   how,why:'El proceso presenta reintroducción de datos documentada.',
   constraints:'Mantener autorización humana.',source_refs:['S1']}]);
 h.env.p.aiGlobal.result.summary=longSummary;
 assert.ok(how.length>240&&longSummary.length>240);
 const html=h.html();
 assert.ok(html.includes(longSummary));
 assert.ok(html.includes(how));
 assert.doesNotMatch(html,/Análisis anterior incompleto/);
});

test('PG11 can display five independent recommendations and an incompatible alternative',()=>{
 const recs=Array.from({length:5},(_,i)=>({
   objective:'Intervención '+(i+1)+' sobre fricción independiente',
   how:'Mejorar el registro y control del problema '+(i+1)+'.',
   why:'Existe una fricción diferente confirmada por el estudio.',
   constraints:'Conservar permisos existentes.',source_refs:['F1'],
   review:{status:'CONDITIONED',reason:'Revisar compatibilidad técnica.',conflicts:[]}
 }));
 recs[0].review={status:'INCOMPATIBLE',
   reason:'Sustituye una decisión humana obligatoria.',
   conflicts:[{source:'DF087',reason:'Conservar aprobación humana.'}]};
 recs[0].alternative={how:'Emitir avisos sin sustituir la aprobación humana.',
   why:'Seguimiento de pendientes.',review:{
     status:'CONDITIONED',reason:'Comprobar herramientas existentes.',conflicts:[]}};
 const h=harness(recs);
 h.env.p.aiGlobal.result.complete=true;
 h.env.p.aiGlobal.result.progress={completed:5,total:5,failed:0};
 const html=h.html();
 assert.equal((html.match(/class="tobe-global-opportunity"/g)||[]).length,5);
 assert.match(html,/Fuentes revisadas: 5 de 5/);
 assert.match(html,/Incompatible · revisar alternativa/);
 assert.match(html,/Alternativa propuesta/);
 assert.match(html,/Emitir avisos sin sustituir la aprobación humana/);
 assert.match(html,/Conservar aprobación humana/);
 assert.doesNotMatch(html,/DF087: Conservar aprobación humana/);
});

test('global IA uses the existing local endpoint and durably saves only DRAFT suggestions',async()=>{
  const aiBlock=ai.match(/\/\/ \[AUNEA-FE-PG11-GLOBAL-AI-285\] START[\s\S]*?\/\/ \[AUNEA-FE-INTERNAL-AI-PILOT-GLOBAL-815\] END/)?.[0];
  assert.ok(aiBlock,'Missing existing global IA engine');
  const p={status:'DRAFT',version:2,sourceSnapshotVersion:3,items:[{sourceStepId:'S1',futureActor:'Consultor'}]};
  const e={id:'E1',confirmedAsIs:true,tobeProposals:[p]};
  const calls=[],saved=[],messages=[];
  let persisted='';
  const sandbox={
    __auneaAiWorking:new Set(),
    __auneaPg11ReviewProtocol:'PG11_REVIEW_20261103_3',
    internalAiPilotKey:()=> 'E1|3|HASH|TOBE:2',
    currentEng:()=>e,
    latestTobe:()=>p,
    confirmedSnapshot:()=>({version:3}),
    currentDiagnosticOutput:()=>({input_snapshot_hash:'HASH'}),
    tobeEditable:owner=>owner.status==='DRAFT',
    isClientDisplay:()=>false,
    saveTobeFromDom:()=>true,
    saveState:label=>{saved.push(label);persisted=JSON.stringify({engagements:[e]});return true;},
    markDirty:label=>messages.push(label),
    toast:label=>messages.push(label),
    now:()=> '2026-11-05T18:00:00Z',
    STORAGE_KEY:'UAT_STORE',
    localStorage:{getItem:key=>key==='UAT_STORE'?persisted:null},
    document:{getElementById:()=>null},
    state:{backendOnline:true,backendUrl:'http://127.0.0.1:8010'},
    checkBackend:async()=>true,
    buildBackendPayload:()=>({engagement_id:'E1'}),
    console:{error:()=>{}},
    fetch:async(url,options={})=>{
      calls.push({url,options});
      if(url.endsWith('/status'))return {ok:true,json:async()=>({
        status:'AVAILABLE',provider:'ollama',pg11_review_protocol:'PG11_REVIEW_20261103_3',pg11_global_strategy:'SCOPED_V2',pg11_global_recovery:'COMPACT_2_ATTEMPTS_20261107'})};
      if(url.endsWith('/tobe-global-plan'))return {ok:true,json:async()=>({
        engagement_id:'E1',snapshot_version:3,input_hash:'HASH_BACKEND',
        focus:[{source_id:'S1',label:'Recepción',type:'STEP'}]})};
      if(url.endsWith('/tobe-global'))return {ok:true,json:async()=>({
        status:'DRAFT',engagement_id:'E1',snapshot_version:3,input_hash:'HASH_BACKEND',
        model:'local-pilot',summary:'Reducir duplicidades manteniendo los controles.',
        focus_source_id:'S1',has_more:false,
        opportunities:[{objective:'Evitar dobles entradas',how:'Reusar datos confirmados.',
          why:'Existe una duplicidad documentada.',constraints:'Mantener aprobación humana.',
          source_refs:['S1'],review:{status:'CONDITIONED',reason:'Comprobar viabilidad.',conflicts:[]}}],
      })};
      throw Error('Unexpected endpoint: '+url);
    },
  };
  vm.createContext(sandbox);vm.runInContext(aiHarnessPrelude+aiBlock,sandbox);
  await sandbox.generateTobeGlobal(e);
  assert.equal(calls.filter(x=>x.url.endsWith('/tobe-global')).length,1);
  const request=JSON.parse(calls.find(x=>x.url.endsWith('/tobe-global')).options.body);
  assert.equal(request.snapshot_version,3);
  assert.equal(request.confirmed_as_is,true);
  assert.equal(request.diagnostic.input_snapshot_hash,'HASH');
  assert.equal(p.aiGlobal.result.status,'DRAFT');
  assert.equal(p.aiGlobal.result.opportunities[0].source_refs[0],'S1');
  assert.equal(p.aiGlobal.result.complete,true);
  assert.equal(p.aiGlobal.result.progress.total,1);
  assert.equal(p.items[0].futureActor,'Consultor');
  assert.equal(JSON.parse(persisted).engagements[0].tobeProposals[0].aiGlobal.result.summary,
    'El análisis de las fuentes confirmadas identifica 1 intervención para revisión del consultor.');
  assert.ok(saved.length>=5,'the reset, initial progress, each unit and consolidated result must be saved');
  assert.equal(sandbox.internalAiGlobalMessage(e).working,false);
  assert.match(sandbox.internalAiGlobalMessage(e).message,/guardada/);
});

test('global orchestration persists five sources, reasons for discard and a validated alternative',async()=>{
 const aiBlock=ai.match(/\/\/ \[AUNEA-FE-PG11-GLOBAL-AI-285\] START[\s\S]*?\/\/ \[AUNEA-FE-INTERNAL-AI-PILOT-GLOBAL-815\] END/)?.[0];
 assert.ok(aiBlock);
 const p={status:'DRAFT',version:2,sourceSnapshotVersion:3,items:[]},
   e={id:'E1',confirmedAsIs:true,tobeProposals:[p]};
 const ids=['F1','F2','F3','F4','F5'];
 let persisted='',count=0,alternatives=0,blockedConstraints=[];
 const env={
   __auneaAiWorking:new Set(),__auneaPg11ReviewProtocol:'PG11_REVIEW_20261103_3',
   internalAiPilotKey:()=> 'E1|3|HASH|TOBE:2',currentEng:()=>e,latestTobe:()=>p,
   confirmedSnapshot:()=>({version:3}),
   currentDiagnosticOutput:()=>({input_snapshot_hash:'HASH'}),
   tobeEditable:()=>true,isClientDisplay:()=>false,saveTobeFromDom:()=>true,
   saveState:()=>{persisted=JSON.stringify({engagements:[e]});return true},
   markDirty:()=>{},toast:()=>{},now:()=> '2026-11-06T12:00:00Z',
   STORAGE_KEY:'STORE',localStorage:{getItem:()=>persisted},
   document:{getElementById:()=>null},
   state:{backendOnline:true,backendUrl:'http://127.0.0.1:8010'},
   checkBackend:async()=>true,buildBackendPayload:()=>({engagement_id:'E1'}),
   console:{error:()=>{}},
   fetch:async(url,opts={})=>{
     if(url.endsWith('/status'))return {ok:true,json:async()=>({
       status:'AVAILABLE',provider:'ollama',model:'aunea-qwen3-4b:latest',
       pg11_review_protocol:'PG11_REVIEW_20261103_3',pg11_global_strategy:'SCOPED_V2',pg11_global_recovery:'COMPACT_2_ATTEMPTS_20261107'})};
     if(url.endsWith('/tobe-global-plan'))return {ok:true,json:async()=>({
       engagement_id:'E1',snapshot_version:3,input_hash:'BACKEND_HASH',
       focus:ids.map(id=>({source_id:id,type:'FRICTION',label:'Problema '+id}))})};
     if(url.endsWith('/tobe-global')){
       const body=JSON.parse(opts.body);
       assert.ok(ids.includes(body.focus_source_id));
       if(body.blocked_action){alternatives++;blockedConstraints.push(body.blocked_constraints);}
       else count++;
       const alt=!!body.blocked_action,id=body.focus_source_id;
       return {ok:true,json:async()=>({
         status:'DRAFT',engagement_id:'E1',snapshot_version:3,
         input_hash:'BACKEND_HASH',focus_source_id:id,has_more:false,
         opportunities:[{objective:'Reducir problema '+id,
           how:alt?'Mantener aprobación humana y usar avisos de seguimiento.':
              id==='F1'?'Aprobar automáticamente sin intervención humana.':
              'Controlar incidencia '+id+' mediante reglas verificadas.',
           why:'La fricción '+id+' está confirmada en el estudio.',
           constraints:'Conservar políticas actuales.',source_refs:[id],
           review:alt||id!=='F1'?
             {status:'CONDITIONED',reason:'Requiere comprobación de herramientas.',conflicts:[]}:
             {status:'INCOMPATIBLE',reason:'Prohíbe retirar aprobación humana.',
              conflicts:[{source:'DF087',reason:'Decisión humana obligatoria.'}]}
         }]
       })};
     }
     throw Error('Unexpected URL '+url);
   }
 };
 vm.createContext(env);vm.runInContext(aiHarnessPrelude+aiBlock,env);
 await env.generateTobeGlobal(e);
 assert.equal(count,5);
 assert.equal(alternatives,1);
 assert.equal(blockedConstraints[0],'Conservar políticas actuales.');
 assert.equal(p.aiGlobal.result.opportunities.length,5);
 assert.equal(p.aiGlobal.result.complete,true);
 assert.equal(p.aiGlobal.result.progress.completed,5);
 assert.equal(p.aiGlobal.result.progress.failed,0);
 assert.equal(p.aiGlobal.result.opportunities[0].review.status,'INCOMPATIBLE');
 assert.match(p.aiGlobal.result.opportunities[0].alternative.how,/aprobación humana/);
 assert.equal(JSON.parse(persisted).engagements[0].tobeProposals[0].aiGlobal.result.opportunities.length,5);
 assert.equal(env.internalAiGlobalWorking(e),false);
});

test('API preflight hides old cards without deleting saved work when the backend rejects the plan',async()=>{
 const aiBlock=ai.match(/\/\/ \[AUNEA-FE-PG11-GLOBAL-AI-285\] START[\s\S]*?\/\/ \[AUNEA-FE-INTERNAL-AI-PILOT-GLOBAL-815\] END/)?.[0];
 assert.ok(aiBlock);
 const oldBrief={tobeVersion:2,sourceSnapshotVersion:3,diagnosticInputHash:'HASH',
   result:{status:'DRAFT',engagement_id:'E1',snapshot_version:3,
     summary:'TEXTO ANTIGUO QUE NO DEBE MOSTRARSE',
     opportunities:[{objective:'Antigua recomendación',how:'Antigua acción.',
       why:'Antigua justificación.',constraints:'',source_refs:['S1']}]}};
 const p={status:'DRAFT',version:2,sourceSnapshotVersion:3,items:[],aiGlobal:oldBrief},
   e={id:'E1',confirmedAsIs:true,tobeProposals:[p]};
 let disk='',finishStatus;
 const statusPending=new Promise(resolve=>{finishStatus=resolve});
 const ctx={
   __auneaAiWorking:new Set(),
   __auneaPg11ReviewProtocol:'PG11_REVIEW_20261103_3',
   internalAiPilotKey:()=> 'E1|3|HASH|TOBE:2',
   currentEng:()=>e,latestTobe:()=>p,confirmedSnapshot:()=>({version:3}),
   currentDiagnosticOutput:()=>({input_snapshot_hash:'HASH'}),
   tobeEditable:()=>true,isClientDisplay:()=>false,saveTobeFromDom:()=>true,
   saveState:()=>{disk=JSON.stringify({engagements:[e]});return true},
   markDirty:()=>{},toast:()=>{},now:()=> '2026-11-06T09:00:00Z',
   STORAGE_KEY:'STORE',localStorage:{getItem:()=>disk},
   document:{getElementById:()=>null},state:{backendOnline:true,backendUrl:'http://127.0.0.1:8010'},
   checkBackend:async()=>true,buildBackendPayload:()=>({engagement_id:'E1'}),
   console:{error:()=>{}},
   fetch:async(url)=>url.endsWith('/status')?statusPending:
     {ok:false,status:409,json:async()=>({detail:'El motor local no terminó'})}
 };
 vm.createContext(ctx);vm.runInContext(aiHarnessPrelude+aiBlock,ctx);
 const pending=ctx.generateTobeGlobal(e);
 assert.equal(p.aiGlobal,oldBrief,
   'preflight has not changed or discarded the saved result yet');
 assert.match(JSON.parse(disk).engagements[0].tobeProposals[0].aiGlobal.result.summary,
   /TEXTO ANTIGUO/,'backend compatibility check cannot destroy saved work');
 assert.equal(ctx.internalAiGlobalWorking(e),true);
 // Render with the normal page component while Ollama is unresolved.
 const view={currentDiagnosticOutput:()=>({input_snapshot_hash:'HASH'}),
   tobeProposalSourceSteps:()=>[],tobeProposalSnapshot:()=>({frictions:[],risks:[]}),
   tobeEditable:()=>true,internalAiGlobalWorking:()=>ctx.internalAiGlobalWorking(e),
   internalAiGlobalMessage:()=>ctx.internalAiGlobalMessage(e),esc:String};
 vm.createContext(view);vm.runInContext(sharedUi+'\n'+block,view);
 const during=view.tobeGlobalOverviewHtml(e,p);
 assert.match(during,/Comprobando que el backend admite el análisis por bloques/);
 assert.doesNotMatch(during,/TEXTO ANTIGUO|Antigua recomendación|Antigua acción/);
 finishStatus({ok:true,json:async()=>({
   status:'AVAILABLE',provider:'ollama',pg11_review_protocol:'PG11_REVIEW_20261103_3',pg11_global_strategy:'SCOPED_V2',pg11_global_recovery:'COMPACT_2_ATTEMPTS_20261107'})});
 await pending;
 const after=view.tobeGlobalOverviewHtml(e,p);
 assert.match(after,/TEXTO ANTIGUO/);
 assert.match(after,/No se completó el análisis global/);
 assert.match(JSON.parse(disk).engagements[0].tobeProposals[0].aiGlobal.result.summary,
   /TEXTO ANTIGUO/,'no destructive reset occurs on preflight HTTP 409');
});

test('PG11 compact cards retain all original details and direct activity navigation',()=>{
 const quality=fs.readFileSync(path.join(__dirname,'../domain/internal-ai-global-quality.js'),'utf8');
 const item={objective:'Evitar trabajo duplicado.',how:'Reutilizar información existente.',
   why:'Fricción registrada de origen.',source_refs:['F1'],
   quality:{status:'REVIEW',issues:[{message:'Comprobar impacto de la intervención.'}]},
   review:{status:'CONDITIONED',reason:'Viabilidad por comprobar.',conflicts:[],
     verifications:[{source:'CAPACIDAD_TECNICA',question:'Validar permisos.'}],
     operational_checks:[{source:'IMPACTO_OPERATIVO_PENDIENTE',
       question:'Comprobar si aumenta el trabajo manual.'}]}};
 const snapshot={version:3,frictions:[{id:'F1',client_label:'Duplicación',
   status:'ACTIVE',affected_steps:['S1']}],risks:[]};
 const e={id:'E1'},p={status:'DRAFT',version:2,sourceSnapshotVersion:3,
   items:[{sourceStepId:'S1',sourceStepName:'Actividad de origen'}],
   aiGlobal:{tobeVersion:2,sourceSnapshotVersion:3,diagnosticInputHash:'HASH',
     result:{status:'DRAFT',engagement_id:'E1',snapshot_version:3,
       summary:'Hay una mejora condicionada.',complete:true,
       opportunities:[item],progress:{completed:1,total:1,focus_done:['F1']}}}};
 const ctx={currentDiagnosticOutput:()=>({input_snapshot_hash:'HASH'}),
   tobeEditable:()=>true,tobeProposalSourceSteps:()=>[{id:'S1',step_name:'Actividad de origen'}],
   tobeProposalSnapshot:()=>snapshot,
   esc:x=>String(x??''),attr:x=>String(x??''),
   internalAiGlobalWorking:()=>false,internalAiGlobalMessage:()=>null};
 vm.createContext(ctx);vm.runInContext(quality+'\n'+sharedUi+'\n'+block,ctx);
 const before=JSON.stringify(p.aiGlobal),html=ctx.tobeGlobalOverviewHtml(e,p);
 assert.match(html,/PROPUESTA DE LA IA/);
 assert.match(html,/Qué debe comprobarse para esta intervención/);
 assert.match(html,/class="tobe-global-card-details"/);
 assert.match(html,/data-tobe-select="S1"/);
 assert.ok(html.indexOf('Revisar en actividades:')<
   html.indexOf('class="tobe-global-card-details"'));
 assert.match(html,/Qué debe comprobarse para esta intervención/);
 assert.match(html,/Comprobar si aumenta el trabajo manual/);
 assert.doesNotMatch(html,/CAPACIDAD_TECNICA|IMPACTO_OPERATIVO_PENDIENTE|Ver texto y referencias técnicas originales/);
 assert.equal(JSON.stringify(p.aiGlobal),before);
});

test('PG11 shared checks are displayed only once for related interventions',()=>{
 const ctx={};vm.createContext(ctx);vm.runInContext(sharedUi+'\n'+block,ctx);
 const common='Comprobar que se mantienen los permisos declarados.';
 const distinct='Validar si el paso añade tiempo manual adicional.';
 const group={entries:[
   {item:{review:{verifications:[{question:common},{question:distinct}]}}},
   {item:{review:{verifications:[{question:common}]}}}
 ]};
 assert.deepEqual([...ctx.tobeGlobalSharedQuestions(group)],[common]);
 assert.deepEqual([...ctx.tobeGlobalSpecificQuestions(group,group.entries[0].item)],[distinct]);
 assert.deepEqual([...ctx.tobeGlobalSpecificQuestions(group,group.entries[1].item)],[]);
 assert.equal(ctx.tobeGlobalImplementationQuestions(group.entries[0].item).length,2);
});

test('UAT-02-02 hierarchy: two options are never presented as one already chosen',()=>{
  const quality=fs.readFileSync(path.join(__dirname,'../domain/internal-ai-global-quality.js'),'utf8');
  const records=[
    {objective:'Reducir doble captura.',how:'Reutilizar los datos registrados en sistema.',
      why:'Se realiza doble introducción.',source_refs:['F1'],
      review:{status:'CONDITIONED',verifications:[{question:'Verificar permisos declarados.'}]}},
    {objective:'Evitar entradas repetidas.',how:'Validar los datos del sistema ya registrados.',
      why:'El sistema requiere validación.',source_refs:['F1'],
      review:{status:'CONDITIONED',verifications:[{question:'Verificar permisos declarados.'}]}}
  ];
  const h=harness(records);
  const ctx={
    currentDiagnosticOutput:()=>({input_snapshot_hash:'HASH'}),
    tobeEditable:()=>true,
    tobeProposalSnapshot:()=>h.env.e.confirmedSnapshots[0],
    tobeProposalSourceSteps:()=>[{id:'S1',step_name:'Recepción'}],
    esc:x=>String(x??''),attr:x=>String(x??''),
    tobeHumanReviewRecord:()=>null
  };
  vm.createContext(ctx);vm.runInContext(quality+'\n'+sharedUi+'\n'+block,ctx);
  const before=JSON.stringify(records),html=ctx.tobeGlobalOverviewHtml(h.env.e,h.env.p);
  assert.equal((html.match(/class="tobe-global-intervention"/g)||[]).length,2);
  assert.equal((html.match(/class="tobe-global-opportunity"/g)||[]).length,1);
  assert.match(html,/2 propuestas IA por comparar, sin seleccionar/);
  assert.doesNotMatch(html,/class="tobe-global-single-proposal"/);
  assert.match(html,/RESULTADO QUE SE BUSCA/);
  assert.match(html,/VIABILIDAD/);
  assert.match(html,/Propuesta 1 de 2/);
  assert.match(html,/Propuesta 2 de 2/);
  assert.match(html,/POR QUÉ SE PROPONE/);
  assert.match(html,/EVIDENCIA DEL AS-IS/);
  assert.ok(html.indexOf('Comparar propuestas y consultar evidencias')<
    html.indexOf('Propuesta 1 de 2'));
  assert.equal(JSON.stringify(records),before);
});

test('UAT-02-02 hierarchy: universal checks appear once, not under each proposal',()=>{
  const quality=fs.readFileSync(path.join(__dirname,'../domain/internal-ai-global-quality.js'),'utf8');
  const records=[
    {objective:'Reducir espera de revisión.',how:'Enviar avisos para revisión.',
      why:'Se detectan esperas.',source_refs:['F1'],
      review:{status:'CONDITIONED',verifications:[
        {question:'Comprobar permisos reales del responsable.'},
        {question:'Verificar capacidad de notificación.'}]}},
    {objective:'Evitar recapturar datos.',how:'Reutilizar información existente.',
      why:'Se detecta captura repetida.',source_refs:['F2'],
      review:{status:'CONDITIONED',verifications:[
        {question:'Comprobar permisos reales del responsable.'},
        {question:'Verificar campos de entrada.'}]}}
  ];
  const h=harness(records),ctx={
    currentDiagnosticOutput:()=>({input_snapshot_hash:'HASH'}),tobeEditable:()=>true,
    tobeProposalSnapshot:()=>h.env.e.confirmedSnapshots[0],
    tobeProposalSourceSteps:()=>[{id:'S1',step_name:'Recepción'}],
    esc:x=>String(x??''),attr:x=>String(x??'')};
  vm.createContext(ctx);vm.runInContext(quality+'\n'+sharedUi+'\n'+block,ctx);
  const html=ctx.tobeGlobalOverviewHtml(h.env.e,h.env.p);
  assert.match(html,/Requisitos de implantación compartidos por todas las propuestas \(1\)/);
  assert.equal((html.match(/Comprobar permisos reales del responsable\./g)||[]).length,1);
  assert.equal((html.match(/Verificar capacidad de notificación\./g)||[]).length,1);
  assert.equal((html.match(/Verificar campos de entrada\./g)||[]).length,1);
});

test('linking global analysis never changes source activities or TO-BE fields',()=>{
  assert.match(src,/id="tobeOpportunityWorkbench"/);
  assert.match(src,/tobeAlternativesHtml\(e,p,item\)/);
  assert.match(ai,/opportunities.outerHTML=html/);
  assert.match(ai,/const opportunities=document.getElementById\('tobeOpportunityWorkbench'\)/);
  const refresh=ai.slice(ai.indexOf('function internalAiGlobalRefresh(e){'),
    ai.indexOf('function tobeGlobalMerge',ai.indexOf('function internalAiGlobalRefresh(e){')));
  assert.doesNotMatch(refresh,/saveTobeFromDom|saveState\(|\.items\[|\.flow\.routes\[/,
    'refreshing global recommendations must not overwrite consultant-owned TO-BE fields or routes');
  assert.doesNotMatch(block,/saveState\(|markDirty\(|data-tobe-ai-use-field/);
});

test('PG11 refuses stale backend recovery contract before changing stored global analysis',()=>{
  assert.match(ai,/status\.pg11_global_recovery!=='COMPACT_2_ATTEMPTS_20261107'/);
  assert.match(ai,/Las fuentes y propuestas guardadas se conservan/);
  assert.match(ai,/Se interrumpió la conexión con el backend 8010/);
  assert.match(ai,/failed\.network=true/);
});

// [AUNEA-UAT-PG11-GLOBAL-OVERVIEW-288] END
