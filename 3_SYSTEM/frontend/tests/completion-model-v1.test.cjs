// [AUNEA-UAT-COMPLETION-010] START — Completion model regression
const test=require('node:test'),assert=require('node:assert/strict');
const {fs,path,root,diagFieldsCode,schema,confirmTechnicalReview,makeEngagement,makeCtx}=require('./completion-fixture.cjs');
test('a field made inactive by its Branch_Rule_ID is excluded from overall.applicable (branch-aware, not a fixed 100 denominator)',()=>{
  const ctx=makeCtx();const e=makeEngagement();ctx.__eng=e;
  const c=ctx.engagementCompletion(e);
  assert.equal(c.overall.applicable,3);
  assert.ok(schema.fields.length>c.overall.applicable);
});

test('missing required fields and unresolved engine gates produce ASIS/FIELD/GATE blockers and readyToCalculate=false',()=>{
  const ctx=makeCtx();const e=makeEngagement();ctx.__eng=e;
  const c=ctx.engagementCompletion(e);
  assert.equal(c.readyToCalculate,false);
  assert.ok(c.blockers.some(b=>b.type==='ASIS'&&b.id==='Mapa AS-IS'));
  assert.ok(c.blockers.some(b=>b.type==='ASIS'&&b.id==='Confirmación AS-IS'));
  assert.ok(c.blockers.some(b=>b.type==='FIELD'&&b.id==='DF900'&&b.label==='Empresa'));
  assert.ok(c.blockers.some(b=>b.type==='GATE'));
  assert.equal(c.engineGates.totalCount,5);
  assert.equal(c.engineGates.resolvedCount,0);
});

test('a stage with no directly visible canonical fields falls back to confirmedAsIs for "reviewed" (never inventing a new signal)',()=>{
  const ctx=makeCtx();const e=makeEngagement();ctx.__eng=e;
  let c=ctx.engagementCompletion(e);
  assert.equal(c.stagesTotal,3);
  assert.equal(c.stagesReviewed,0);
  e.confirmedAsIs=true;
  c=ctx.engagementCompletion(e);
  assert.ok(c.stagesReviewed>=1,'S03 has zero fields so it must follow e.confirmedAsIs');
});

test('readyToCalculate mirrors runDiagnosis gating exactly: only missing===[] and engineGates.unresolved===[] flip it true',()=>{
  const ctx=makeCtx();const e=makeEngagement();ctx.__eng=e;
  e.answers.DF900='ACME';e.answers.DF010='Reducir tiempos de espera';
  e.processSteps=[{id:'s1',status:'ACTIVE'}];e.confirmedAsIs=true;
  confirmTechnicalReview(e);
  const c=ctx.engagementCompletion(e);
  assert.equal(c.missing.length,0);
  assert.equal(c.engineGates.unresolved.length,0);
  assert.equal(c.readyToCalculate,true);
  assert.equal(c.requiredApplicable,c.requiredComplete);
});

test('evidencePending surfaces frictions/economics without evidence_type without asserting a "reviewed"/"confirmed" state that does not exist in the model',()=>{
  const ctx=makeCtx();const e=makeEngagement();ctx.__eng=e;
  e.frictions=[{id:'f1',status:'ACTIVE',friction_type:'P07',evidence_type:''}];
  e.economicInputs=[{driver_id:'D1',evidence_type:''}];
  const c=ctx.engagementCompletion(e);
  assert.equal(c.evidencePending.length,2);
  assert.ok(c.evidencePending.some(x=>x.type==='FRICTION'&&x.id==='f1'));
  assert.ok(c.evidencePending.some(x=>x.type==='ECONOMIC'&&x.id==='D1'));
});

test('stagePage no longer renders the fixed answered/100 denominator or a global pct as the stage headline',()=>{
  const diagSrc=fs.readFileSync(path.join(root,'pages/diagnostic-stages.js'),'utf8');
  assert.doesNotMatch(diagSrc,/\/100 campos/);
  assert.doesNotMatch(diagSrc,/overall\.pct/);
  assert.match(diagSrc,/engagementCompletion\(e\)/);
  // Progress moved from an in-page headline to the stage inspector, but it is still derived from the
  // composite completion model rather than a field count.
  assert.match(diagSrc,/Progreso de la captura/);
  assert.match(diagSrc,/readyToCalculate/);
  assert.doesNotMatch(diagSrc,/stage-nav/,'the nine steps live in the rail; a second stage list in the page is the same navigation twice');
});

test('UAT-VIS-023/024: volume fields are one habitual interaction and peak volume explicitly captures cases per period without changing Field_IDs',()=>{
  assert.match(diagFieldsCode,/data-number-value="\$\{f21\.Field_ID\}"/);
  assert.match(diagFieldsCode,/data-answer="\$\{f22\.Field_ID\}"/);
  assert.match(diagFieldsCode,/casos por/);
  assert.match(diagFieldsCode,/data-number-period="\$\{f\.Field_ID\}"/);
  assert.match(diagFieldsCode,/if\(f\.Field_ID==='DF022'&&fields\.some\(x=>x\.Field_ID==='DF021'\)\)continue/);
});

test('state.returnTo round-trips: leaving a stage for the process map remembers it, and returning restores stageId and clears returnTo',()=>{
  const coreSrc=fs.readFileSync(path.join(root,'core/state.js'),'utf8');
  assert.match(coreSrc,/function goToProcessFromStage\(\)/);
  assert.match(coreSrc,/function returnToStage\(\)/);
  assert.match(coreSrc,/state\.returnTo=\{page:'diagnostico',stageId:e\.stageId\}/);
  assert.match(coreSrc,/state\.returnTo=null/);
  const diagSrc=fs.readFileSync(path.join(root,'pages/diagnostic-stages.js'),'utf8');
  assert.match(diagSrc,/data-goto-process/);
  const shellSrc=fs.readFileSync(path.join(root,'ui/shell.js'),'utf8');
  assert.match(shellSrc,/returnToStage/);
});

test('validationSummary (last-stage closing screen) uses only factual language — "con evidencia/controles registrados", never "revisada"/"confirmado" except the real e.confirmedAsIs state',()=>{
  const ctx=makeCtx();
  const e={confirmedAsIs:false,processSteps:[{id:'s1',status:'ACTIVE'}],frictions:[{id:'f1',status:'ACTIVE',evidence_type:'EV02'},{id:'f2',status:'ACTIVE',evidence_type:''}],risks:[{controls_present:true},{controls_present:false}],economicInputs:[{driver_id:'D1',evidence_type:'MEASURED'}],answers:{}};
  const completion={readyToCalculate:false,missing:[{type:'FIELD',id:'DF900',label:'Empresa',stage:'S01',navigationTarget:'diagnostico'}],blockers:[{type:'FIELD',id:'DF900',label:'Empresa',stage:'S01',navigationTarget:'diagnostico'}]};
  const html=ctx.validationSummary(e,completion);
  assert.match(html,/1 con evidencia registrada/);
  assert.match(html,/1 con controles registrados/);
  assert.match(html,/1 Medido/);
  assert.doesNotMatch(html,/✓ Diagnóstico confirmado y versión guardada/,'an incomplete AS-IS cannot appear finally sealed');
  assert.doesNotMatch(html,/id="confirmClosingAsIs"/,'missing capture must prevent final sealing despite separately confirmed layers');
  assert.match(html,/data-goto-stage="S01"/);
  assert.doesNotMatch(html,/id="runDiag"/,'the CALCULAR button must not appear while blockers remain');
});

test('PG09 confirms AS-IS and never offers engines even when internal calculation is ready',()=>{
  const ctx=makeCtx();
  const e={confirmedAsIs:true,processSteps:[{id:'s1',status:'ACTIVE'}],frictions:[],risks:[],economicInputs:[],answers:{DF098:'Solicitar evidencias — Pedro — 12/09/2026'}};
  const completion={readyToCalculate:true,missing:[],blockers:[]};
  const html=ctx.validationSummary(e,completion);
  assert.match(html,/data-page="resultados">Continuar a Trabajo interno/);
  assert.doesNotMatch(html,/id="runDiag"/);
  assert.doesNotMatch(html,/blocker-list/);
  assert.equal(e.answers.DF098,'Solicitar evidencias — Pedro — 12/09/2026','the agreed follow-up stays in its canonical owner rather than being duplicated in the final sign-off');
});

test('the last stage renders validationSummary and never a "Siguiente →" button (no stage 10)',()=>{
  assert.match(diagFieldsCode,/isLastStage\?validationSummary\(e,completion\):''/);
  assert.match(diagFieldsCode,/isLastStage\?'':`<button class="btn btn-primary" id="nextStage"/,'the last stage offers no Continuar: there is no stage 10');
  assert.doesNotMatch(diagFieldsCode,/stageIndex===schema\.flow\.length-1\?'disabled':''/,'the old disabled-but-present Siguiente button must be gone, not just disabled');
});

test('PG01–PG09 never calculate or recalculate recommendation',()=>{
  const ctx=makeCtx();
  const e=makeEngagement();
  e.answers={DF900:'ACME',DF010:'Reducir tiempos de espera'};
  e.processSteps=[{id:'s1',status:'ACTIVE'}];
  e.confirmedAsIs=true;
  confirmTechnicalReview(e);
  ctx.__eng=e;

  // The references put one action on a screen. Before the closing stage there is no calculate button
  // at all: the primary action is to continue.
  e.stageId='S01';
  let html=ctx.stagePage();
  assert.equal((html.match(/id="runDiag"/g)||[]).length,0,'no calculate CTA before the closing stage');
  assert.match(html,/id="nextStage"/);

  e.stageId='S03'; // last stage in this synthetic 3-stage flow
  html=ctx.stagePage();
  assert.equal((html.match(/id="runDiag"/g)||[]).length,0,'PG09 only confirms AS-IS');
  assert.doesNotMatch(html,/id="nextStage"/,'there is no stage 10 to continue to');
  assert.match(html,/data-page="resultados">Continuar a Trabajo interno/);
  assert.doesNotMatch(html,/id="runDiag"/);

  e.diagnosticOutput={recommendation:{}};
  html=ctx.stagePage();
  assert.doesNotMatch(html,/id="runDiag"|RECALCULAR/,'existing output never introduces engines into Session 1');
});


test('S09 closure shows objective first readings but never labels them diagnosis or recommendation',()=>{
  const ctx=makeCtx();
  const e={answers:{DF096:[]},processSteps:[{id:'s1',status:'ACTIVE',step_name:'Paso'}],frictions:[],risks:[],economicInputs:[],confirmedAsIs:false,confirmedSnapshots:[]};
  const html=ctx.validationSummary(e,{missing:[],blockers:[]});
  assert.match(html,/¿Está todo preparado para cerrar\?/);
  assert.doesNotMatch(html,/id="runDiag"/,'no engine calculation in PG09');
  assert.match(html,/Resuelve los elementos pendientes antes de confirmar el cierre/);
  assert.doesNotMatch(html,/id="confirmClosingAsIs"/,'unconfirmed AS-IS layers must block final sealing');
});

test('CONDITIONAL_90M never blocks merely because visible, and DERIVE_AND_CONFIRM only needs confirmation when a derivation exists',()=>{
  const ctx=makeCtx();const e=makeEngagement();ctx.__eng=e;
  e.answers.DF900='ACME';e.answers.DF010='Objetivo';
  e.processSteps=[{id:'s1',status:'ACTIVE'}];e.confirmedAsIs=true;
  e.engineGates={process_design_first:'NO',existing_tool_can_close:'NO',unstructured_interpretation_need:'NO',bounded_action_space:'NO',management_visibility_need:'NO'};
  assert.ok(!ctx.canonicalMissingRequired(e).includes('DF088'),'visible conditional field must not become a blocker');
  const derived={Field_ID:'DX',Stage_ID:'S01',Requiredness:'CONDITIONAL_90M',Ask_Mode:'DERIVE_AND_CONFIRM',Write_Target:'RT_PROCESS.Tools',Reuse_From:'RT_PROCESS_STEP.Tool',Branch_Rule_ID:'BR-BASE'};
  assert.equal(ctx.canonicalFieldRequiredNow(derived,e),false);
});


test('PG09 sealed closure offers internal work instead of a second seal action',()=>{
  const ctx=makeCtx();
  ctx.confirmedSnapshot=()=>({version:3,sealedAt:'2026-10-07T12:00:00Z'});
  ctx.formatDateEs=()=> '07/10/2026';
  const e={confirmedAsIs:true,processSteps:[],frictions:[],risks:[],economicInputs:[],answers:{}};
  const html=ctx.validationSummary(e,{missing:[],blockers:[]});
  assert.match(html,/data-page="resultados">Continuar a Trabajo interno/);
  assert.doesNotMatch(html,/id="confirmClosingAsIs"/);
  assert.match(html,/Diagnóstico confirmado y versión guardada/);
  assert.doesNotMatch(html,/Economics/);
});


test('PG09 pending map exposes both review and the existing layer confirmation action',()=>{
 const ctx=makeCtx();ctx.preCloseConsistencyReview=()=>({items:[{code:'LAYER_MAP',severity:'BLOCKER',message:'Falta confirmar mapa',stage:'S04'}],blockers:[{}],reviews:[]});
 const html=ctx.validationSummary({answers:{},processSteps:[{id:'s1',status:'ACTIVE',step_name:'Recibir'}],frictions:[],risks:[],economicInputs:[],layerConfirmations:{map:false,frictions:false,risks:false,impact:false}},{missing:[],blockers:[]});
 assert.match(html,/data-page="pasos">Consultar en Pasos/,'the canonical map remains accessible from PG09');
 assert.match(html,/Resuelve los elementos pendientes antes de confirmar el cierre/);
 assert.doesNotMatch(html,/id="confirmClosingAsIs"/,'an unconfirmed map cannot seal a snapshot');
 assert.doesNotMatch(html,/data-pg09-confirm-layer="map"/,'PG09 must not duplicate the confirmation control owned by Pasos');
});
// [AUNEA-UAT-COMPLETION-010] END
