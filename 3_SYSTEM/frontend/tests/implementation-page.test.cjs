// [AUNEA-UAT-PAGE-IMPLEMENTATION-564] START — Comportamiento de Decisión e implementación
// PURPOSE: Hasta ahora sólo había un recorrido de clics sin una sola aserción de modelo: nadie
//          comprobaba que el proyecto referencie el escenario de la revisión aprobada y no otro.
// SOURCE: pages/projects.js implementationPage; domain/project.js projectDecisionReadiness.
// INPUTS: runtime modular en DOM aislado; especificación servida por un fetch sustituido.
// OUTPUTS: assertions de la puerta, del estado de la especificación y de la referencia al escenario.
// SIDE_EFFECTS: ninguno fuera del DOM de prueba.
// CHANGE_RISK: HIGH.
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime,seedCase,sealSynthetic}=require('./runtime-harness.cjs');

const OPTIMO={scenario_id:'SC-OPT',scenario_name:'Óptimo',action_id:'ACT03',ai_level_id:'I0',
  economics:{status:'CALCULATED',annual_active_hours:20},risk:{residual_risk_level:'MEDIUM'},
  quote:{status:'OK',one_off_eur:3000,recurring_monthly_eur:0,tco_12m_eur:3000}};
const ELEGIDO={scenario_id:'SC-I1',scenario_name:'Asistida por IA',action_id:'ACT04',ai_level_id:'I1',
  economics:{status:'CALCULATED',annual_active_hours:12},risk:{residual_risk_level:'MEDIUM'},
  quote:{status:'OK',one_off_eur:4500,recurring_monthly_eur:0,tco_12m_eur:4500}};

function prepararHastaRevision(h,{elegir=false}={}){
  h.w.eval(`(()=>{const e=currentEng();
    e.diagnosticOutput={optimal_scenario:${JSON.stringify(OPTIMO)},quote:${JSON.stringify(OPTIMO.quote)}};
    e.scenarioResults=[${JSON.stringify(ELEGIDO)}];
    ${elegir?'e.selectedScenarioIndex=1;':''}
    e.lastEngineSnapshotVersion=confirmedSnapshot(e).version;
    if(typeof engineGateFingerprint==='function')e.lastEngineGateFingerprint=engineGateFingerprint(e);
    const p=latestTobe(e)||createTobeDraft(e);p.status='APPROVED_FOR_CLIENT';
    render();})()`);
}

test('Sin resultados aprobados la página dice por qué está cerrada, no se queda en blanco',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);
  prepararHastaRevision(h);
  h.open('implementacion');
  const texto=h.text();
  assert.match(texto,/Falta aprobar los resultados/,'la puerta se explica dentro de la superficie');
  assert.ok(texto.trim().length>80,'la página no queda vacía');
  assert.ok(h.d.querySelector('[data-page="revision"]'),'ofrece el camino para desbloquearla');
  assert.equal(h.d.querySelector('#decideImplementation'),null,
    'no se puede decidir sin resultados aprobados');
  assert.equal(h.errors.join('|'),'');
});

test('La decisión exige especificación aprobada y lo dice mientras falte',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);
  prepararHastaRevision(h);
  h.w.eval(`(()=>{const e=currentEng();
    createOutputReview(e);advanceOutputReview(e);advanceOutputReview(e);
    advanceEngagementTo(e,'Sesión 2','prueba de página');render();})()`);

  h.open('implementacion');
  let texto=h.text();
  assert.match(texto,/Especificación de solución/);
  assert.match(texto,/No hay especificación generada/);
  assert.match(texto,/especificación de solución del escenario seleccionado/i,
    'el motivo exacto del bloqueo se muestra');
  assert.equal(h.d.querySelector('#decideImplementation'),null,'aún no se puede decidir');
  assert.ok(h.d.querySelector('#generateSpecification'),'se puede generar la especificación');

  // El backend devuelve el borrador; la aprobación sigue siendo humana y en dos pasos.
  const review=h.w.eval('approvedOutputReview(currentEng()).id');
  h.w.eval(`(()=>{const e=currentEng();
    e.solutionSpecifications=[{id:'SPEC-UAT',version:1,sourceReviewId:${JSON.stringify(review)},
      status:'DRAFT',createdAt:now(),
      data:{status:'READY_FOR_BUILD',objective:'Objetivo sintético',missing_information:[]}}];
    render();})()`);
  h.open('implementacion');
  assert.match(h.text(),/Versión 1 · Borrador/);
  assert.equal(h.d.querySelector('#decideImplementation'),null,
    'un borrador de especificación no autoriza la decisión');

  h.click('#approveSpecification');
  assert.equal(h.w.eval(`currentSpecification(currentEng()).status`),'REVIEWED');
  assert.equal(h.d.querySelector('#decideImplementation'),null,
    'revisada tampoco basta: hace falta aprobada para cliente');
  h.click('#approveSpecification');
  assert.equal(h.w.eval(`currentSpecification(currentEng()).status`),'APPROVED_FOR_CLIENT');
  h.open('implementacion');
  assert.ok(h.d.querySelector('#decideImplementation'),'ahora sí se puede decidir');
  assert.equal(h.errors.join('|'),'');
});

test('El proyecto referencia el escenario de la revisión aprobada, no el óptimo',async t=>{
  const h=await bootRuntime({reviewService:true});
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);
  // Se elige la opción asistida ANTES de crear la revisión: es la revisión la que fija la referencia.
  prepararHastaRevision(h,{elegir:true});
  const {reviewBackend,decisionBackend}=require('./runtime-harness.cjs');
  reviewBackend(h.w);decisionBackend(h.w);
  await h.w.eval(`(async()=>{const e=currentEng();
    createOutputReview(e);advanceOutputReview(e);await approveReviewedOutput(e,false)})()`);
  h.w.eval(`(()=>{const e=currentEng();
    const review=approvedOutputReview(e);
    e.solutionSpecifications=[{id:'SPEC-UAT',version:1,sourceReviewId:review.id,
      status:'APPROVED_FOR_CLIENT',createdAt:now(),
      data:{status:'READY_FOR_BUILD',objective:'Objetivo sintético',missing_information:[]}}];
    advanceEngagementTo(e,'Sesión 2','prueba de página');render();})()`);

  assert.equal(h.w.eval(`approvedOutputReview(currentEng()).sources.scenario.scenario_id`),'SC-I1',
    'la revisión aprobada recoge la opción elegida');

  h.open('implementacion');
  h.click('#decideImplementation');
  await h.until(()=>h.w.eval('state.projects.length')===1);
  assert.equal(h.w.eval('state.projects[0].scenarioRef.scenarioId'),'SC-I1',
    'el proyecto referencia la opción elegida, no la óptima');
  assert.equal(h.w.eval('state.projects[0].scenarioRef.reviewId'),
    h.w.eval('currentEng().outputReviews.find(r=>r.status==="APPROVED_FOR_CLIENT").id'),
    'y referencia la revisión concreta que la aprobó');
  assert.equal(h.w.eval('engagementStatus(currentEng())'),'Cerrado',
    'la decisión cierra el estudio');
  assert.equal(h.errors.join('|'),'');
});
// [AUNEA-UAT-PAGE-IMPLEMENTATION-564] END
