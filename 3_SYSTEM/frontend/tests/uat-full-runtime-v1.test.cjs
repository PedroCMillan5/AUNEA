// [AUNEA-UAT-RUNTIME-125] START — Executable single end-to-end UAT.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {JSDOM,VirtualConsole}=require('jsdom');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const html=read('index.html'),manifest=JSON.parse(read('module-manifest.json')).modules;
function buildRuntime(storage){
 const errors=[],virtualConsole=new VirtualConsole();
 virtualConsole.on('jsdomError',e=>errors.push(String(e.message||e)));
 const dom=new JSDOM(html,{url:'http://localhost:5500/index.html',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole});
 const w=dom.window,context=dom.getInternalVMContext(),run=script=>vm.runInContext(script,context);
 // jsdom does not always expose the browser structuredClone API used by the canonical owner modal.
 w.structuredClone=globalThis.structuredClone;
 w.console={...console,error:(...args)=>errors.push(args.map(String).join(' '))};
 w.fetch=async url=>{
   const u=new URL(String(url),'http://localhost:5500/index.html');
   if(u.pathname.endsWith('/health'))return {ok:false,status:503,json:async()=>({})};
   if(u.pathname.endsWith('/data/diagnostic-master.min.json'))return {ok:true,json:async()=>JSON.parse(read('data/diagnostic-master.min.json'))};
   if(u.pathname.endsWith('/uat/cases/invoices.json'))return {ok:true,status:200,json:async()=>JSON.parse(read('uat/cases/invoices.json'))};
   throw Error('Unexpected UAT fetch '+u.href);
 };
 w.requestAnimationFrame=cb=>{cb();return 1};
 if(storage)w.localStorage.setItem('aunea_internal_v1',storage);
 for(const m of manifest.filter(m=>m.path!=='boot.js'))run(read(m.path)+'\n//# sourceURL='+m.path);
 run('schema=applyDiagnosticMasterV12('+JSON.stringify(JSON.parse(read('data/diagnostic-master.min.json')))+');');
 return {w,dom,errors,run};
}
test('full UAT classifies every DF001–DF100 and validates populated editable fields',()=>{
 const {run,dom}=buildRuntime();
 try{
  const fixture=JSON.parse(read('uat/cases/invoices.json'));
  const row=run('uat3Seed('+JSON.stringify(fixture)+')');
  run('state.companies.push('+JSON.stringify(row.company)+');state.contacts.push(...'+JSON.stringify(row.contacts)+');state.engagements.push('+JSON.stringify(row.engagement)+');state.activeEngagementId='+JSON.stringify(row.engagement.id));
  const fields=Array.from(run("schema.fields.map(f=>({id:f.Field_ID,stage:f.Stage_ID,mode:f.Ask_Mode,control:f.Control_UI,owner:typeof structuredCaptureOwner==='function'?structuredCaptureOwner(f):null,visible:questionVisible(f,currentEng()),value:effectiveValue(f,currentEng()),valid:canonicalFieldValuePresent(f,effectiveValue(f,currentEng()),currentEng()),issue:canonicalFieldValidationIssue(f,effectiveValue(f,currentEng()),currentEng())}))"));
  assert.equal(fields.length,100,'test must inspect the current 100-field Diagnostic Master');
  assert.equal(new Set(fields.map(f=>f.id)).size,100,'every canonical ID is accounted for exactly once');
  const derived=new Set(['DERIVED','SYSTEM_GENERATED','DERIVE_AND_CONFIRM','SYSTEM_SUGGEST_THEN_CONFIRM']);
  const confirmation=new Set(['CLIENT_CONFIRMATION']);
  const directlyEditable=fields.filter(f=>f.visible&&!f.owner&&!derived.has(f.mode)&&!confirmation.has(f.mode));
  const invalid=fields.filter(f=>f.visible&&!f.owner&&f.issue);
  const incomplete=directlyEditable.filter(f=>!f.valid);
  assert.deepEqual(invalid.map(f=>({id:f.id,issue:f.issue})),[],'no visible form field should contain an invalid imported value');
  assert.deepEqual(incomplete.map(f=>({id:f.id,stage:f.stage,mode:f.mode})),[],'full-case UAT must not silently leave ANY applicable editable question blank, even if OPTIONAL_90M');
  const structured=fields.filter(f=>f.owner),unowned=fields.filter(f=>!f.owner);
  assert.equal(structured.length+unowned.length,100);
  assert.ok(structured.some(f=>f.owner==='PROCESS_STEP')&&structured.some(f=>f.owner==='FRICTION')&&structured.some(f=>f.owner==='RISK')&&structured.some(f=>f.owner==='ECONOMIC'));
  assert.equal(row.engagement.confirmedAsIs,false,'test fixture must never forge client closure');
  assert.equal((row.engagement.confirmedSnapshots||[]).length,0);
  console.log('AUNEA_100_FIELD_COVERAGE '+JSON.stringify({canonical:fields.length,directlyEditable:directlyEditable.length,structured:structured.length,derived:fields.filter(f=>derived.has(f.mode)).length,clientConfirmations:fields.filter(f=>confirmation.has(f.mode)).length,hidden:fields.filter(f=>!f.visible).length}));
 } finally {dom.window.close()}
});
test('single UAT loads complete, traverses PG01-PG09 and hands off to internal work',async()=>{
 const {w,dom,errors,run}=buildRuntime();
 run("state.activePage='uat';render()");
 const button=w.document.getElementById('loadSingleUat');
 assert.ok(button,'single UAT loader must be visible');
 await button.onclick();
 const rows=run("state.engagements.filter(e=>e.id.startsWith('UAT3-CASE-'))");
 assert.equal(rows.length,1,'exactly one UAT study must exist');
 const e=rows[0];
 assert.equal(e.processSteps.length,6);assert.equal(e.frictions.length,3);assert.equal(e.risks.length,2);
 assert.equal(run('currentEng().confirmedAsIs'),false);
 assert.equal(run('hasConfirmedSnapshot(currentEng())'),false);
 assert.deepEqual(Array.from(run('canonicalMissingRequired(currentEng())')).filter(x=>x!=='DF093'&&x!=='Confirmación AS-IS'),[]);
 assert.equal(run('unresolvedEngineGates(currentEng()).length'),5,'technical review belongs after PG09, never to the pre-seal UAT');
 assert.equal(run('singleUatAudit(currentEng()).pass'),true,'five pending PG10 decisions must not block AS-IS capture');
 assert.match(w.document.getElementById('singleUatLoadStatus').textContent,/UAT completa y guardada: 1 estudio/);
 for(const stage of ['S01','S02','S03','S08','S04','S05','S06','S07','S09']){
   run("state.activePage='uat';render()");
   const link=w.document.querySelector('[data-single-uat-stage="'+stage+'"]');
   assert.ok(link,'missing UAT entrypoint '+stage);
   link.onclick();
   assert.equal(run('currentEng().stageId'),stage);
   const body=w.document.getElementById('content').textContent;
   assert.ok(body.length>40,'empty stage '+stage);
   assert.doesNotMatch(body,/No se ha podido iniciar AUNEA Internal/);
 }
 run("state.activePage='diagnostico';currentEng().stageId='S09';render()");
 // PG09 requires a human to confirm the actual final role list even when
 // the selected roles already match the map. Exercise that real UI action.
 const confirmRoles=w.document.querySelector('[data-confirm-df017-final]');
 assert.ok(confirmRoles,'human role reconciliation must be available before closing');
 confirmRoles.click();
 assert.equal(run('processParticipantsFinalConfirmation(currentEng())'),true,'the selected final list is version-bound');
 const close=w.document.getElementById('confirmClosingAsIs');
 assert.ok(close,'PG09 final closure CTA must be visible before handoff: '+JSON.stringify(run('({layers:processLayerConfirmations(currentEng()),issues:preCloseConsistencyReview(currentEng()).blockers.map(x=>({code:x.code,message:x.message,stage:x.stage})),df017:currentEng().answers.DF017})')));
 close.onclick();
 assert.equal(run('currentEng().confirmedAsIs'),true);
 assert.equal(run('hasConfirmedSnapshot(currentEng())'),true);
 run("state.activePage='uat';render()");
 w.document.getElementById('openSingleUatInternal').onclick();
 assert.equal(run('state.activePage'),'resultados');
 const saved=w.localStorage.getItem('aunea_internal_v1');
 assert.ok(saved,'single UAT must persist');
 const reloaded=buildRuntime(saved);
 // The fixture omits boot.js. Exercise its real migrations on both the current
 // shape and old UAT metadata while keeping PG09's sealed record untouched.
 const seal=reloaded.run('JSON.stringify(confirmedSnapshot(currentEng()))');
 reloaded.run('migrateLoadedState()');
 assert.ok(reloaded.run('hasConfirmedSnapshot(currentEng())'));
 reloaded.run("currentEng().answerDetails.DF074__step=currentEng().processSteps[4].id;currentEng().frictions[0].frequency.period='case';migrateLoadedState()");
 assert.equal(reloaded.run('JSON.stringify(confirmedSnapshot(currentEng()))'),seal);
 assert.ok(reloaded.run('allProcessLayersConfirmed(currentEng())'));
 assert.equal(reloaded.run('currentEng().economicInputs[0].annual_active_hours'),null);

 assert.equal(reloaded.run("state.engagements.filter(e=>e.id.startsWith('UAT3-CASE-')).length"),1);
 assert.equal(reloaded.run("state.engagements.find(e=>e.id.startsWith('UAT3-CASE-')).confirmedAsIs"),true);
 assert.deepEqual(errors.filter(x=>/TypeError|ReferenceError|SyntaxError/.test(x)),[],'runtime console errors: '+errors.join(' / '));
 dom.window.close();reloaded.dom.window.close();
});
test('PG10 recupera el rechazo ausente de un cierre UAT antiguo solo al confirmar y usa la nueva versión',async()=>{
 const {dom,w,run}=buildRuntime();
 try{
  await run('loadSingleUat()');
  run("state.activePage='diagnostico';currentEng().stageId='S09';render()");
  w.document.querySelector('[data-confirm-df017-final]').click();
  w.document.getElementById('confirmClosingAsIs').click();
  // El cierre antiguo omitía el rechazo. Al arrancar, solo el mapa editable se reparaba.
  const prior=run(`(()=>{
    const e=currentEng(),old=recoveryClone(confirmedSnapshot(e));
    for(const row of [old,e]){
      row.processSteps[4].exception_path=null;row.processSteps[4]._ui.has_decision=false;
    }
    e.confirmedSnapshots=[old];
    e.engineGates=Object.fromEntries(ENGINE_GATE_CONTRACT.map(c=>[c.key,c.key==='existing_tool_can_close'?'YES':'NO']));
    e.engineGateReview={snapshotVersion:old.version,decisions:Object.fromEntries(ENGINE_GATE_CONTRACT.map(c=>[c.key,{answer:e.engineGates[c.key]}]))};
    reconcileLoadedUat3InvoiceFlow();
    persistRecoverySnapshot('fixture UAT antigua');
    state.backendOnline=true;state.activePage='resultados';render();
    return JSON.stringify(old);
  })()`);
  assert.equal(run("invoiceUatReclosure({...currentEng(),uatProvenance:null})"),null);
  assert.match(run('captureIntegrityIssues(engagementOfRecord(currentEng()))[0].message'),/Aprobación y necesita destino en ambas rutas/);
  const payloads=[],closures=[];
  w.fetch=async (url,options)=>{
    if(String(url).endsWith('/v1/diagnostic/closures')){
      const closure=JSON.parse(options.body);
      closures.push(closure);
      return {ok:true,json:async()=>({version:2,revision:closures.length,input_snapshot_hash:closure.decisions?'test-hash':null})};
    }
    if(String(url).endsWith('/v1/diagnostic/coverage'))payloads.push(JSON.parse(options.body));
    return {ok:false,text:async()=>'Fin de la prueba de entrega al motor'};
  };
  const button=()=>w.document.getElementById('runDiag');
  assert.equal(button().textContent,'Calcular recomendación oficial');
  button().click();
  assert.match(w.document.getElementById('modalRoot').textContent,/vuelve a Finanzas/);
  w.document.getElementById('modalCancel').click();
  assert.equal(run('JSON.stringify(confirmedSnapshot(currentEng()))'),prior);
  assert.equal(payloads.length,0);
  button().click();
  w.document.getElementById('modalSave').click();
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(closures.map(c=>[c.version,c.review_version,c.previous]),[[2,undefined,null],[2,2,1]]);
  assert.deepEqual(closures[1].decisions,closures[1].source.questionnaire_answers._engine_gate_trace);
  assert.equal(payloads.length,1);
  const steps=payloads[0].questionnaire_answers._process_steps;
  assert.equal(steps[4].exception_path.destination_step,steps[1].id);
  assert.equal(steps[4].normal_next_step,steps[5].id);
  const saved=JSON.parse(w.localStorage.getItem('aunea_internal_v1')).engagements[0];
  assert.equal(saved.confirmedSnapshots.length,2);
  assert.equal(JSON.stringify(saved.confirmedSnapshots[0]),prior);
  assert.equal(saved.engineGateReview.snapshotVersion,saved.confirmedSnapshots[1].version);
  assert.equal(run('invoiceUatReclosure(currentEng())'),null);
 }finally{dom.window.close()}
});

test('PG09 blocks cross-layer source conflicts and stale time projections',async()=>{
 const {w,dom,run}=buildRuntime();
 run("state.activePage='uat';render()");
 await w.document.getElementById('loadSingleUat').onclick();
 run("currentEng().answers.DF046=['__CONFLICT__']");
 let review=run("preCloseConsistencyReview(currentEng())");
 assert.ok(Array.from(review.blockers).some(x=>x.code==='SOURCE_CONFLICT_DF046'),'derived/reused contradiction must block final closure');
 run("delete currentEng().answers.DF046; currentEng()._sessionTimeProjection={requestKey:'STALE'}");
 review=run("preCloseConsistencyReview(currentEng())");
 assert.ok(Array.from(review.blockers).some(x=>x.code==='STALE_TIME_PROJECTION'),'stale economic projection must block final closure');
 dom.window.close();
});

test('PG09 rolls back confirmation, snapshot and lifecycle when durable persistence conflicts',async()=>{
 const {w,dom,run}=buildRuntime();
 run("state.activePage='uat';render()");
 await w.document.getElementById('loadSingleUat').onclick();
 // Human-confirm roles before injecting the deliberately conflicting remote edit.
 run("state.activePage='diagnostico';currentEng().stageId='S09';render()");
 const confirmRoles=w.document.querySelector('[data-confirm-df017-final]');
 assert.ok(confirmRoles,'final role confirmation must exist for the conflict UAT');
 confirmRoles.click();
 assert.equal(run('processParticipantsFinalConfirmation(currentEng())'),true);
 const baseline=JSON.parse(w.localStorage.getItem('aunea_internal_v1'));
 const remote=JSON.parse(JSON.stringify(baseline));
 const re=remote.engagements.find(e=>e.id.startsWith('UAT3-CASE-'));
 re.contextSummary='Cambio remoto concurrente';
 w.localStorage.setItem('aunea_internal_v1',JSON.stringify(remote));
 run("currentEng().contextSummary='Cambio local concurrente'; state.dirty=true; state.activePage='diagnostico'; currentEng().stageId='S09'; render()");
 const close=w.document.getElementById('confirmClosingAsIs');
 assert.ok(close,'PG09 close action must exist: '+JSON.stringify(run('({layers:processLayerConfirmations(currentEng()),issues:preCloseConsistencyReview(currentEng()).blockers.map(x=>({code:x.code,message:x.message,stage:x.stage})),df017:currentEng().answers.DF017})')));
 close.onclick();
 assert.equal(run('currentEng().confirmedAsIs'),false,'failed persistence must leave AS-IS open');
 assert.equal(run('hasConfirmedSnapshot(currentEng())'),false,'failed persistence must not expose a handoff snapshot');
 assert.equal(run("engagementStatus(currentEng())"),'Sesión 1','failed persistence must not advance lifecycle');
 assert.equal(run("(currentEng().confirmedSnapshots||[]).some(s=>s.finalClosure===true)"),false,'failed persistence must not retain a final snapshot only in memory');
 dom.window.close();
});

test('single UAT risk payload is complete and never throws reversibility startup errors',()=>{
 const {run,dom}=buildRuntime();
 const fixture=JSON.parse(read('uat/cases/invoices.json'));
 const row=run('uat3Seed('+JSON.stringify(fixture)+')');
 run('state.companies.push('+JSON.stringify(row.company)+');state.contacts.push(...'+JSON.stringify(row.contacts)+');state.engagements.push('+JSON.stringify(row.engagement)+')');
 const risks=run('normalizeRiskInputs(state.engagements[0])');
 assert.equal(risks.length,2);
 assert.equal(Array.from(risks).every(r=>typeof r.reversible==='boolean'&&typeof r.controls_present==='boolean'),true);
 dom.window.close();
});

test('PG05 keeps source-linked map review pending when derived fields lack explicit confirmation',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("currentEng().layerConfirmations.map=false");
   const initial=run("consultantStepsPage()");
   assert.match(initial,/data-confirm-process-layer="map"/,'original editable flow must stay before client confirmation');
   const count=run("currentEng().processSteps.length");
   const baseAnswers=run("JSON.stringify(currentEng().answers)");
   run("currentEng().layerConfirmations.map=true");
   const reviewed=run("consultantStepsPage()");
   assert.match(reviewed,/Confirmación del mapa pendiente de revalidación/,'unconfirmed source-derived fields cannot produce a false reviewed status');
   assert.match(reviewed,/Información recuperada del mapa/);
   assert.match(reviewed,/Continuar a Fricciones/);
   assert.match(reviewed,/data-confirm-process-layer="map"/,'the owner retains a confirmation action');
   assert.doesNotMatch(reviewed,/data-undo-confirmed-layer="1"/,'outstanding source review must not be displayed as confirmed');
   assert.match(reviewed,/data-edit-step=/,'every saved step remains editable from the owner');
   assert.match(reviewed,/data-pg05-step-detail=/,'step details are progressive, not a second editor');
   assert.match(reviewed,/data-delete-step=/,'destructive action is available only inside the contextual detail');
   assert.match(reviewed,/pg05-add-options/,'management controls stay collapsed');
   assert.equal(run("currentEng().processSteps.length"),count);
   assert.equal(run("JSON.stringify(currentEng().answers)"),baseAnswers,'read-only review never manufactures answers');
   assert.equal(run("currentEng().layerConfirmations.map"),true);
   assert.equal(run("currentEng().confirmedAsIs"),false,'PG09 remains the separate final confirmation');
 }finally{dom.window.close();}
});

test('PG05: supplementary DF048/DF055 answers preserve client layer confirmations across reload',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   const before=run("JSON.stringify(currentEng().layerConfirmations)");
   assert.equal(run("currentEng().layerConfirmations.map"),true,'UAT fixture already confirmed the map');
   run("setAnswer('DF048',['MASTER_DATA']);setAnswer('DF055',['MISSING'])");
   assert.equal(run("currentEng().layerConfirmations.map"),true,'supporting records cannot reopen the client map');
   for(const layer of ['frictions','risks','impact'])assert.equal(run("currentEng().layerConfirmations."+layer),true);
   assert.equal(run("currentEng().confirmedAsIs"),false,'PG09 stays pending');
   assert.equal(run("persistRecoverySnapshot('PG05 supplementary test')"),true);
   const saved=w.localStorage.getItem('aunea_internal_v1');
   assert.ok(saved);
   const next=buildRuntime(saved);
   try{
     assert.equal(next.run("currentEng().layerConfirmations.map"),true,'map confirmation survives rehydration');
     assert.match(next.run("consultantStepsPage()"),/Información recuperada del mapa/);
     assert.match(next.run("consultantStepsPage()"),/Confirmación del mapa pendiente de revalidación/,'the pending source review survives reload');
   }finally{next.dom.window.close();}
   assert.notEqual(run("JSON.stringify(currentEng().answers.DF048)"),undefined);
 }finally{dom.window.close();}
});

test('PG05: true Process upstream edit still revokes old map and historical invalidation is honest',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("currentEng().layerConfirmations.map_at='2026-10-14T12:00:00Z'");
   run("setAnswer('DF020',['AMOUNT'])");
   assert.equal(run("currentEng().layerConfirmations.map"),false,'changing route dimensions invalidates the map');
   const html=run("consultantStepsPage()");
   assert.match(html,/Confirmación del mapa pendiente de revalidación/);
   assert.match(html,/no consta vigente/);
   assert.match(html,/data-confirm-process-layer="map"/,'consultant must explicitly revalidate');
   assert.match(html,/data-pg05-step-detail=/,'invalidated map remains reviewable');
 }finally{dom.window.close();}
});

test('PG05: layer confirmation is rolled back if cross-tab durable save conflicts',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("currentEng().layerConfirmations.map=false");
   const persisted=JSON.parse(w.localStorage.getItem('aunea_internal_v1'));
   const remote=JSON.parse(JSON.stringify(persisted));
   const active=remote.engagements.find(x=>x.id.startsWith('UAT3-CASE-'));
   active.contextSummary='Cambio remoto no conciliado';
   w.localStorage.setItem('aunea_internal_v1',JSON.stringify(remote));
   run("currentEng().contextSummary='Cambio local distinto'");
   const result=run("confirmProcessLayer('cliente')");
   assert.equal(result,false,'confirmation is rejected when the write is rejected');
   assert.equal(run("currentEng().layerConfirmations.map"),false,'UI cannot retain a false confirmation');
   assert.equal(run("currentEng().confirmedAsIs"),false);
 }finally{dom.window.close();}
});


test('PG05 review contains one canonical representation for all DF046–DF055 and editable source steps',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("state.activePage='pasos';render()");
   const section=w.document.querySelector('.pg05-review');
   assert.ok(section,'consultant review must be visible after client map validation');
   assert.equal(section.querySelectorAll('[data-pg05-step]').length,6,'six canonical ProcessSteps');
   assert.equal(section.querySelectorAll('[data-pg05-field]').length,10,'exactly ten DF046–DF055 fields');
   for(const id of ['DF046','DF047','DF048','DF049','DF050','DF051','DF052','DF053','DF054','DF055'])
     assert.equal(section.querySelectorAll('[data-pg05-field="'+id+'"]').length,1,'no duplicate card for '+id);
   for(const id of ['DF046','DF047','DF049','DF050']){
     const expected=run("formatContextValue(schema.fields.find(f=>f.Field_ID==='"+id+"'),reusedValue('"+id+"',currentEng()))");
     const shown=section.querySelector('[data-pg05-field="'+id+'"] .pg05-field-value').textContent;
     assert.equal(shown,expected,'the UI must show the exact current canonical projection for '+id);
   }
   for(const id of ['DF048','DF051','DF052','DF053','DF054','DF055'])
     assert.ok(section.querySelector('[data-pg05-field="'+id+'"] small').textContent.includes('Fuente:'),
       'every conditional candidate must declare its source for '+id);
   assert.equal(section.querySelectorAll('[data-edit-step]').length,6);
   assert.equal(section.querySelectorAll('.pg05-step-details').length,6);
   const initial=run("currentEng().layerConfirmations.map");
   const edit=section.querySelectorAll('[data-edit-step]')[1],expectedId=edit.dataset.editStep;
   assert.equal(edit.disabled,false,'edit is enabled in consultant-only view');
   assert.equal(typeof edit.onclick,'function','owner editor is bound');
   edit.click();
   assert.match(w.document.querySelector('#modalRoot .modal-head').textContent,/Editar paso/);
   assert.equal(run("currentEng().processSteps[1].id"),expectedId);
   assert.equal(w.document.getElementById('step_name').value,run("currentEng().processSteps[1].step_name"));
   w.document.getElementById('modalCancel').click();
   assert.equal(run("currentEng().layerConfirmations.map"),initial,'cancel never invalidates map');
 }finally{dom.window.close();}
});

test('PG05 step modal keeps data and confirmation on no-op; failed persistence rolls back and keeps editor open',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("state.activePage='pasos';render()");
   const original=run("JSON.stringify(currentEng().processSteps[1])");
   const edit=()=>w.document.querySelectorAll('.pg05-review [data-edit-step]')[1].click();
   edit();
   assert.ok(w.document.getElementById('modalSave'),'edit opens modal');
   w.document.getElementById('modalSave').click();
   assert.equal(run("currentEng().layerConfirmations.map"),true,'no-op must preserve client validation');
   assert.equal(run("JSON.stringify(currentEng().processSteps[1])"),original,'no-op must not mutate stored step');
   assert.equal(w.document.querySelector('#modalRoot .modal'),null,'no-op closes without changing anything');
   edit();
   w.document.getElementById('step_name').value='Validar nueva condición del proceso';
   const before=run("JSON.stringify(currentEng().processSteps[1])");
   const beforeLayers=run("JSON.stringify(currentEng().layerConfirmations)");
   run("persistRecoverySnapshot=function(){return false}");
   w.document.getElementById('modalSave').click();
   assert.ok(w.document.querySelector('#modalRoot .modal'),'failed save keeps modal and draft on screen');
   assert.equal(w.document.getElementById('step_name').value,'Validar nueva condición del proceso');
   assert.equal(run("JSON.stringify(currentEng().processSteps[1])"),before,'failed save restores owner');
   assert.equal(run("JSON.stringify(currentEng().layerConfirmations)"),beforeLayers,'failed save restores confirmations');
 }finally{dom.window.close();}
});


test('PG05 owner edit persists real modifications and restores the right step after reload',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("state.activePage='pasos';render()");
   w.document.querySelectorAll('.pg05-review [data-edit-step]')[1].click();
   const stepId=run("currentEng().processSteps[1].id"),original=run("currentEng().processSteps[1].step_name");
   const changed=original+' revisada';
   w.document.getElementById('step_name').value=changed;
   w.document.getElementById('modalSave').click();
   assert.equal(w.document.getElementById('modalSave'),null,'successful save closes modal');
   assert.equal(run("currentEng().processSteps.find(x=>x.id==='"+stepId+"').step_name"),changed);
   assert.equal(run("currentEng().layerConfirmations.map"),false,'material step edit invalidates dependent confirmations');
   const saved=w.localStorage.getItem('aunea_internal_v1');
   assert.ok(saved&&saved.includes(changed),'owner saved durably');
   const reopened=buildRuntime(saved);
   try{
     assert.equal(reopened.run("currentEng().processSteps.find(x=>x.id==='"+stepId+"').step_name"),changed);
     const html=reopened.run("consultantStepsPage()");
     assert.match(html,/pg05-step-card/);
     assert.match(html,/pendiente de revalidación|pendiente de confirmar/);
   }finally{reopened.dom.window.close();}
 }finally{dom.window.close();}
});

test('canonical ProcessStep can commit from active client tab while modal is open',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   w.location.hash='#process-editor';
   run("state.activePage='proceso';render()");
   const original=run("currentEng().processSteps[0].step_name");
   run("openStepModal(currentEng().processSteps[0].id)");
   assert.ok(w.document.getElementById('modalSave'));
   w.document.getElementById('step_name').value=original+' corregida';
   w.document.getElementById('modalSave').click();
   assert.equal(w.document.querySelector('#modalRoot .modal'),null,'client editor closes only after durable commit');
   assert.equal(run("currentEng().processSteps[0].step_name"),original+' corregida');
   assert.match(w.localStorage.getItem('aunea_internal_v1'),/corregida/);
 }finally{dom.window.close();}
});

test('PG05 invalid step keeps modal open and expands the affected group',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("state.activePage='pasos';render()");
   w.document.querySelector('[data-edit-step]').click();
   const input=w.document.getElementById('step_name');input.value='x';
   w.document.getElementById('modalSave').click();
   assert.ok(w.document.querySelector('#modalRoot .modal'));
   assert.equal(input.closest('details.step-group').open,true);
 }finally{dom.window.close();}
});


test('PG05 optional discovery controls exist with no prior findings',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("currentEng().frictions=[];currentEng().processSteps.forEach(s=>s.manual_actions=[]);['DF048','DF051','DF052','DF053','DF054','DF055'].forEach(id=>delete currentEng().answers[id])");
   run("state.activePage='pasos';render()");
   for(const id of ['DF048','DF051','DF052','DF053','DF054','DF055']){
     const card=w.document.querySelector('[data-pg05-field="'+id+'"]');
     assert.ok(card,'missing '+id);
     assert.ok(card.querySelector('.pg05-discovery-control summary'),'missing optional action '+id);
   }
   for(const id of ['DF048','DF052','DF055']){
     const input=w.document.querySelector('[data-pg05-field="'+id+'"] [data-multi="'+id+'"]');
     assert.ok(input,'missing editable canonical control '+id);
     input.checked=true;input.dispatchEvent(new w.Event('change',{bubbles:true}));
     assert.ok(Array.from(run("currentEng().answers."+id)||[]).includes(input.value));
   }
   assert.ok(w.document.querySelector('[data-pg05-field="DF051"] [data-duplicate-add]'));
   assert.ok(w.document.querySelector('[data-pg05-field="DF053"] [data-multi="DF053"]'));
   assert.equal(run("currentEng().layerConfirmations.map"),true);
 }finally{dom.window.close();}
});


test('PG05 can record manual cross-system exchanges not detected as adjacent handoffs',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("state.activePage='pasos';render()");
   const box=w.document.querySelector('[data-pg05-field="DF054"]');
   const input=box.querySelector('.pg05-manual-pairs [data-multi="DF054"]');
   assert.ok(input,'manual nonadjacent exchange options available');
   input.checked=true;input.dispatchEvent(new w.Event('change',{bubbles:true}));
   assert.ok(Array.from(run("currentEng().answers.DF054")||[]).includes(input.value));
   assert.equal(run("persistRecoverySnapshot('PG05 manual exchange')"),true);
   const saved=w.localStorage.getItem('aunea_internal_v1');
   const reopened=buildRuntime(saved);
   try{
     assert.ok(Array.from(reopened.run("currentEng().answers.DF054")||[]).includes(input.value));
     assert.match(reopened.run("consultantStepsPage()"),/Pendiente de confirmar/,'a persisted selection must still be confirmed by a human');
   }finally{reopened.dom.window.close();}
 }finally{dom.window.close();}
});


test('common shell keeps study actions in header and rail contains only logo/navigation',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("state.activePage='pasos';render()");
   assert.equal(w.document.querySelector('.sidebar-foot'),null,'bottom logo removed');
   assert.equal(w.document.getElementById('globalSearch'),null,'search removed');
   assert.equal(w.document.querySelectorAll('#railHead img.aunea-brand-logo').length,1,'one top logo');
   assert.equal(w.document.querySelector('.rail-context'),null,'context removed from rail');
   const header=w.document.getElementById('topbarActiveStudy');
   assert.ok(header.querySelector('.topbar-study-main'));
   assert.match(header.textContent,/Contexto activo/);
   assert.match(header.textContent,/Levante Instalaciones/i);
   assert.ok(header.querySelector('[data-open-context]'));
   assert.ok(header.querySelector('[data-change-context]'));
   assert.ok(header.querySelector('[data-clear-context]'));
   header.querySelector('[data-change-context]').click();
   assert.equal(run('state.activeEngagementId'),null,'changing study clears the active Engagement');
   assert.equal(run('state.activePage'),'estudios','existing navigation remains owner');
   assert.match(w.document.getElementById('topbarActiveStudy').textContent,/Sin estudio seleccionado/);
 }finally{dom.window.close();}
});


test('PG05 derives all four source-owned values, revokes stale confirmations, and orders search candidates by step',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("state.activePage='pasos';render()");
   const fields=['DF046','DF047','DF049','DF050'];
   const expected=(id)=>run("formatContextValue(schema.fields.find(f=>f.Field_ID==='"+id+"'),reusedValue('"+id+"',currentEng()))");
   for(const id of fields){
     const box=w.document.querySelector('[data-pg05-field="'+id+'"]');
     assert.equal(box.querySelector('.pg05-field-value').textContent,expected(id),'canonical derived '+id);
     assert.match(box.textContent,/Derivado · pendiente de validar|Derivado y confirmado/,'displays actual confirmation state '+id);
     run("confirmDerivedValue('"+id+"')");
     assert.match(w.document.querySelector('[data-pg05-field="'+id+'"]').textContent,/Derivado y confirmado/,'human confirmation is recorded '+id);
   }
   run("currentEng().processSteps.forEach(s=>{s.tool='ERP';s.inputs=['RECORD'];s.outputs=['RECORD'];s.communication_channels=[]})");
   run("state.activePage='pasos';render()");
   const element=id=>w.document.querySelector('[data-pg05-field="'+id+'"]');
   for(const id of fields){
     const current=element(id);
     const source=run("reusedValue('"+id+"',currentEng())");
     const projected=current.querySelector('.pg05-field-value').textContent;
     if(source.length){
       assert.equal(projected,expected(id),'updated source-projection '+id);
       if(id==='DF046'||id==='DF047')assert.doesNotMatch(current.textContent,/Derivado y confirmado/,'source change invalidates confirmation '+id);
     }else{
       assert.match(current.textContent,/No hay valores que derivar|Sin información que validar/,'missing source cannot be confirmed: '+id);
     }
   }
   assert.equal(run("currentEng().answers.DF049"),undefined,'derived artifacts are not copied to manual answers');
 }finally{dom.window.close();}
});

test('PG05 separates human-confirmed searches from unconfirmed detections in process order',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   const original=run("JSON.stringify(currentEng().answers.DF053)");
   const confirmed=JSON.parse(original||'null')||[];
   const suggested=Array.from(run("reusedValue('DF053',currentEng())")||[]);
   const added=suggested.filter(id=>!confirmed.includes(id));
   run("state.activePage='pasos';render()");
   const box=w.document.querySelector('[data-pg05-field="DF053"]');
   const shown=box.querySelector('.pg05-field-value').textContent;
   const order=Array.from(run("activeSteps(currentEng()).map(x=>x.id)"));
   const labels=Array.from(run("activeSteps(currentEng()).map(x=>x.step_name)"));
   for(const [label,ids] of [['Confirmados',confirmed],['Nuevos candidatos',added]]){
     if(!ids.length)continue;
     const segment=label==='Confirmados'?shown.split(' | ')[0]:shown.split(' | ').at(-1);
     if(label==='Confirmados')assert.match(segment,/Seleccionados:/,'persisted selections are not automatically confirmed');
     else assert.match(segment,/Nuevos candidatos:|Candidatos detectados:/);
     let last=-1;
     for(const id of ids.slice().sort((a,b)=>order.indexOf(a)-order.indexOf(b))){
       const pos=order.indexOf(id),at=segment.indexOf((pos+1)+'. '+labels[pos]);
       assert.ok(at>last,'step shown in proper source order: '+id+' in '+segment);
       last=at;
     }
   }
   if(confirmed.length&&added.length)assert.match(box.textContent,/nuevos candidatos por revisar/i);
   assert.equal(run("JSON.stringify(currentEng().answers.DF053)"),original,'new derived candidates must never overwrite confirmed selections');
 }finally{dom.window.close();}
});


test('PG05 derivative confirmation has visible Confirmar / Deshacer without modifying ProcessStep',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("state.activePage='pasos';render()");
   const owner=run("JSON.stringify(currentEng().processSteps)");
   for(const fid of ['DF046','DF047','DF049','DF050']){
     const card=()=>w.document.querySelector('[data-pg05-field="'+fid+'"]');
     const initial=card().querySelector('.pg05-field-value').textContent;
     const old=card().querySelector('[data-undo-derived]');
     if(old)old.click();
     assert.ok(card().querySelector('[data-confirm-derived]'),fid+' has confirm');
     card().querySelector('[data-confirm-derived]').click();
     assert.ok(card().querySelector('[data-undo-derived]'),fid+' has undo');
     card().querySelector('[data-undo-derived]').click();
     assert.ok(card().querySelector('[data-confirm-derived]'),fid+' returns to pending');
     assert.equal(card().querySelector('.pg05-field-value').textContent,initial,fid+' source unchanged');
   }
   assert.equal(run("JSON.stringify(currentEng().processSteps)"),owner);
   assert.equal(run("currentEng().layerConfirmations.map"),true);
 }finally{dom.window.close()}
});


test('PG05 quick suggestion is undoable and preserves unrelated manual selections',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("currentEng().answers.DF048=['PDF'];state.activePage='pasos';render()");
   const card=()=>w.document.querySelector('[data-pg05-field="DF048"]');
   assert.ok(card().querySelector('[data-confirm-as-is-suggestion]'));
   card().querySelector('[data-confirm-as-is-suggestion]').click();
   assert.ok(run("currentEng().answers.DF048.includes('MASTER_DATA')"));
   assert.ok(card().querySelector('[data-undo-as-is-suggestion]'));
   card().querySelector('[data-undo-as-is-suggestion]').click();
   assert.ok(!run("currentEng().answers.DF048.includes('MASTER_DATA')"));
   assert.ok(run("currentEng().answers.DF048.includes('PDF')"));
   assert.ok(card().querySelector('[data-confirm-as-is-suggestion]'));
 }finally{dom.window.close()}
});

test('PG10: confirmed 100-field AS-IS exposes critical points, gaps and three conditional routes before any solution gates',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("state.activePage='diagnostico';currentEng().stageId='S09';render()");
   const confirm=w.document.querySelector('[data-confirm-df017-final]');
   assert.ok(confirm,'final participant list is a real human confirmation');
   confirm.click();
   const seal=w.document.getElementById('confirmClosingAsIs');
   assert.ok(seal,'valid sources and final participant confirmation allow sealing');
   seal.click();
   assert.equal(run('hasConfirmedSnapshot(currentEng())'),true);
   const before=run('JSON.stringify(confirmedSnapshot(currentEng()))');
   assert.equal(run('unresolvedEngineGates(currentEng()).length'),5);
   run("state.activePage='resultados';render()");
   const text=w.document.getElementById('content').textContent;
   assert.match(text,/100 campos canónicos examinados/);
   assert.match(text,/puntos críticos|Puntos críticos/);
   assert.doesNotMatch(text,/Optimización sin IA|Optimización asistida por IA|Rediseño y tecnología existente/,
     'PG10 must not choose technologies before PG11');
   assert.ok(w.document.getElementById('analyzeAsisOnly'),'AS-IS analysis remains available without solution gates');
   assert.equal(w.document.querySelector('[data-draft-conditional-scenario="0"]'),null);
   assert.equal(run('currentEng().diagnosticOutput||null'),null,'read-only diagnosis cannot invent a recommendation');
   assert.equal(run('JSON.stringify(confirmedSnapshot(currentEng()))'),before,'the sealed AS-IS remains unchanged');
   run("registerInternalWorkPages();state.activePage='tobe';render()");
   const tobeText=w.document.getElementById('content').textContent;
   assert.match(tobeText,/Optimización sin IA/);
   assert.match(tobeText,/Optimización asistida por IA/);
   assert.match(tobeText,/Rediseño y tecnología existente/);
   assert.equal(w.document.querySelectorAll('[data-draft-conditional-scenario]').length,3);
   assert.equal(w.document.querySelectorAll('[data-draft-conditional-scenario]:disabled').length,3,
     'no option can launch without the official diagnostic');
 }finally{dom.window.close()}
});

test('PG11: create-draft button reacts to a real click and retains AS-IS confirmation',async()=>{
  const {w,dom,run,errors}=buildRuntime();
  try{
    run("registerInternalWorkPages();state.activePage='uat';render()");
    await w.document.getElementById('loadSingleUat').onclick();
    run("state.activePage='diagnostico';currentEng().stageId='S09';render()");
    w.document.querySelector('[data-confirm-df017-final]').click();
    w.document.getElementById('confirmClosingAsIs').click();
    assert.equal(run('hasConfirmedSnapshot(currentEng())'),true);
    const before=run('JSON.stringify(confirmedSnapshot(currentEng()))');
    // Avoid a new recommendation engine calculation; isolate the click/DOM binding.
    run('currentDiagnosticOutput=()=>({recommendation:{}})');
    run("state.activePage='tobe';render()");
    const button=w.document.getElementById('createTobeDraft');
    assert.ok(button,'the official output permits a new draft');
    assert.equal(button.onclick,null,'single delegated handler avoids duplicate handlers on each render');
    button.click();
    assert.equal(run('currentEng().tobeProposals?.length||0'),1,
      'clicking the button must instantiate exactly one DRAFT');
    assert.equal(run('latestTobe(currentEng()).status'),'DRAFT');
    // A stale DOM click must not instantiate another version of the same draft.
    button.click();
    assert.equal(run('currentEng().tobeProposals.length'),1,
      'a second click after the first repaint must not duplicate the proposal');

    assert.equal(run('JSON.stringify(confirmedSnapshot(currentEng()))'),before,
      'instantiating a proposal must not alter the confirmed AS-IS');
    assert.ok(!w.document.getElementById('createTobeDraft'),'after click the editable draft replaces the create button');
    assert.ok(w.document.getElementById('saveTobe'),'the newly created draft is editable');
    // A legacy malformed history should fail visibly without overwriting client data.
    run('currentEng().tobeProposals={legacy:true};state.activePage="tobe";render()');
    const malformed=w.document.getElementById('createTobeDraft');
    assert.ok(malformed);
    malformed.click();
    assert.equal(run('JSON.stringify(currentEng().tobeProposals)'),JSON.stringify({legacy:true}));
    assert.match(w.document.getElementById('toast').textContent,/formato no reconocido/);
    assert.equal(run('JSON.stringify(confirmedSnapshot(currentEng()))'),before);
    assert.deepEqual(errors,[]);
  }finally{dom.window.close()}
});

// [AUNEA-UAT-RUNTIME-125] END
