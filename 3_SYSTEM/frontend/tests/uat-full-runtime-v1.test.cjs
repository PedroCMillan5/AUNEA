// [AUNEA-UAT-RUNTIME-125] START — Executable single end-to-end UAT.
const test=require('node:test'),assert=require('node:assert/strict');
const {buildRuntime,read}=require('./runtime-fixture.cjs');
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

// [AUNEA-UAT-RUNTIME-125] END
