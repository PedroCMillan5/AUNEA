// [AUNEA-UAT-PAGE-PROJECTS-563] START — Comportamiento de la página Proyectos
// PURPOSE: El dominio ya está cubierto por project-v1.test.cjs; lo que nadie comprobaba es lo que
//          el consultor ve: referencias al origen, ejecución real y comparación estimado/real.
// SOURCE: pages/projects.js projectsPage; domain/project.js PROJECT_OUTCOME_FIELDS.
// INPUTS: runtime modular en DOM aislado; decisión de implementación real, sin backend vivo.
// OUTPUTS: assertions de contenido renderizado y de ausencia de valores por defecto.
// SIDE_EFFECTS: ninguno fuera del DOM de prueba.
// CHANGE_RISK: MEDIUM.
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime,seedCase,sealSynthetic}=require('./runtime-harness.cjs');

const ESCENARIO={scenario_id:'SC-PAGINA',scenario_name:'Escenario de prueba de página',
  action_id:'ACT03',ai_level_id:'I1',assumptions:[{realized_cash_saving_eur_annual:12}],economics:{status:'COMPLETE',realized_cash_saving_eur_annual:12},
  risk:{residual_risk_level:'MEDIUM'},
  quote:{status:'OK',one_off_eur:3000,recurring_monthly_eur:0,tco_12m_eur:3000}};

// Recorre el camino real hasta que existe un proyecto: TO-BE aprobado, revisión aprobada,
// especificación aprobada y decisión registrada. Nada se inyecta directamente en state.projects.
function crearProyecto(h){
  return h.w.eval(`(()=>{const e=currentEng();
    e.diagnosticOutput={optimal_scenario:${JSON.stringify(ESCENARIO)},quote:${JSON.stringify(ESCENARIO.quote)}};
    e.lastEngineSnapshotVersion=confirmedSnapshot(e).version;
    if(typeof engineGateFingerprint==='function')e.lastEngineGateFingerprint=engineGateFingerprint(e);
    const p=latestTobe(e)||createTobeDraft(e);
    p.status='APPROVED_FOR_CLIENT';
    createOutputReview(e);advanceOutputReview(e);advanceOutputReview(e);
    const review=approvedOutputReview(e);
    e.solutionSpecifications=[{id:'SPEC-PAGINA',version:1,sourceReviewId:review.id,
      status:'APPROVED_FOR_CLIENT',createdAt:now(),
      data:{status:'READY_FOR_BUILD',objective:'Objetivo sintético',missing_information:[]}}];
    advanceEngagementTo(e,'Sesión 2','prueba de página');
    const r=recordImplementationDecision(e);
    render();
    return JSON.stringify({ok:r.ok,error:r.error||'',id:r.project&&r.project.id});})()`);
}

test('Proyectos sin ninguno explica de dónde nace un proyecto',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  h.open('proyectos');
  assert.match(h.text(),/Aún no hay proyectos/);
  assert.match(h.text(),/decisión de implementación/i,
    'dice que el proyecto nace de una decisión, no de un botón suelto');
  assert.equal(h.errors.join('|'),'');
});

test('Un proyecto referencia su origen sin copiar el diagnóstico',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);
  const creado=JSON.parse(crearProyecto(h));
  assert.equal(creado.ok,true,'la decisión se registra: '+creado.error);

  h.open('proyectos');
  const texto=h.text();
  const empresa=h.w.eval('companyById(currentEng().companyId).name');
  assert.match(texto,new RegExp(empresa.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')),'nombra la empresa');
  assert.match(texto,/Escenario de prueba de página/,'nombra el escenario aprobado');
  assert.match(texto,/Estudio:/,'referencia el estudio de origen');
  assert.match(texto,/TO-BE:/,'referencia la versión del TO-BE');
  assert.match(texto,/Especificación:/,'referencia la versión de la especificación');
  assert.ok(h.d.querySelector('[data-open-eng]'),'se puede abrir el estudio de origen');
  assert.ok(h.d.querySelector('[data-project-actual]'),'se puede registrar ejecución real');
  assert.ok(h.d.querySelector('[data-project-outcome]'),'se puede registrar resultado medido');

  // El proyecto referencia; no se lleva el diagnóstico dentro.
  const copiado=h.w.eval(`JSON.stringify(['answers','processSteps','diagnosticOutput','tobeProposals','frictions']
    .filter(k=>state.projects[0][k]!==undefined))`);
  assert.equal(copiado,'[]','el proyecto no copia datos del diagnóstico');
  assert.equal(h.errors.join('|'),'');
});

test('Sin mediciones no se inventan valores; con ellas aparece la desviación real',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);
  assert.equal(JSON.parse(crearProyecto(h)).ok,true);

  h.open('proyectos');
  assert.match(h.text(),/Sin registros reales todavía/,'la ejecución real empieza vacía');
  assert.match(h.text(),/No se generan valores por defecto/,
    'la comparación se niega a rellenar lo que nadie ha medido');

  // Las mediciones posibles son sólo las del catálogo del escenario, no KPIs nuevos.
  const inventado=h.w.eval(`JSON.stringify(addProjectOutcome(state.projects[0].id,
    {field:'roi_inventado',value:'5',period:'2026',evidence:'x'}))`);
  assert.equal(JSON.parse(inventado).ok,false,'un KPI que no existe se rechaza');

  const campo=h.w.eval(`PROJECT_OUTCOME_FIELDS.find(x=>x[0]==='realized_cash_saving_eur_annual')[0]`);
  h.w.eval(`(()=>{const p=state.projects[0];
    addProjectActual(p.id,{phase:'Entrega',hours:'2',cost:'0',evidence:'Parte aprobado'});
    addProjectOutcome(p.id,{field:${JSON.stringify(campo)},value:'10',period:'2026',evidence:'Registro anual'});
    render();})()`);
  h.open('proyectos');
  const texto=h.text();
  assert.match(texto,/Estimado frente a real/);
  assert.match(texto,/Parte aprobado/,'la evidencia de la ejecución real se conserva');
  // El escenario estimaba 12 €/año y se han medido 10: la desviación es -2 y se muestra.
  assert.equal(h.w.eval('projectLearning(state.projects[0])[0].delta'),-2);
  assert.match(texto,/-2/,'la desviación se presenta en la tabla');
  assert.equal(h.errors.join('|'),'');
});
// [AUNEA-UAT-PAGE-PROJECTS-563] END
