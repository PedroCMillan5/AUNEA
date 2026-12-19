// [AUNEA-UAT-UAT-RESULTS-HANDOFF-769] START
// PURPOSE: Verificar el paso de diagnóstico a rediseño
// SOURCE: DEC-034/050/052/055
// INPUTS: Escenarios de prueba
// OUTPUTS: Aserciones
// SIDE_EFFECTS: Contexto de prueba aislado
// CHANGE_RISK: HIGH
const test=require('node:test'),assert=require('node:assert/strict');
const {buildRuntime,read}=require('./runtime-fixture.cjs');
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
// [AUNEA-UAT-UAT-RESULTS-HANDOFF-769] END
