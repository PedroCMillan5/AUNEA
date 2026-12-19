// [AUNEA-UAT-SCENARIO-CHOICE-541] START — la opción elegida no sobrevive a un diagnóstico inválido.
// PURPOSE: comprobar que elegir una de las tres opciones gobernadas no deja un rastro que
//          siga cotizándose después de que los inputs del diagnóstico cambien.
// SOURCE: DEC-034 (la interfaz no calcula negocio); RULE_RECALC_INVALIDATION; catálogo REF_LEVEL_AI.
// INPUTS: invalidateDerivedState real de core/state.js y el catálogo de opciones.
// OUTPUTS: assertions. El camino feliz lo recorre runtime.test.cjs por la interfaz.
// CHANGE_RISK: MEDIUM.
const test=require('node:test');
const contractSource=require('./contract-source.cjs');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');

const root=path.resolve(__dirname,'..');
const stateSrc=fs.readFileSync(path.join(root,'core/state.js'),'utf8');
const shellSrc=fs.readFileSync(path.join(root,'ui/shell.js'),'utf8');
const workbenchSrc=contractSource('domain/analysis-workbench.js');

function invalidationHarness(){
  const audits=[];
  const engagement={
    id:'ENG-1',
    diagnosticOutput:{optimal_scenario:{scenario_id:'SC-OPT'}},
    scenarioResults:[{scenario_id:'SC-I0',ai_level_id:'I0'},
      {scenario_id:'SC-I1',ai_level_id:'I1'},{scenario_id:'SC-I2',ai_level_id:'I2'}],
    selectedScenario:{scenario_id:'SC-I2'},selectedScenarioIndex:3,
    lastEngineRunAt:'2026-12-09T10:00:00Z',lastEngineSnapshotVersion:2
  };
  const sandbox={Array,Object,String,Number,engagement,
    schema:{engine_dependency_graph:{field_invalidation_map:{}}},
    audit:message=>audits.push(message),now:()=>'2026-12-09T11:00:00Z'};
  vm.createContext(sandbox);
  const fn=stateSrc.match(/function invalidateDerivedState\(e,reason[\s\S]*?\n\}/)?.[0];
  assert.ok(fn,'Falta invalidateDerivedState en core/state.js');
  vm.runInContext(fn,sandbox);
  return {engagement,audits,
    invalidate:()=>vm.runInContext("invalidateDerivedState(engagement,'cambio en inputs','DF011')",sandbox)};
}

test('invalidar el diagnóstico borra la opción elegida en lugar de dejarla cotizándose',()=>{
  const h=invalidationHarness();
  assert.equal(h.engagement.selectedScenarioIndex,3,'de partida está elegida la tercera opción');
  assert.equal(h.invalidate(),true,'había estado derivado que invalidar');

  assert.equal(h.engagement.selectedScenarioIndex,0,
    'la elección vuelve a la óptima: una opción calculada sobre inputs viejos no puede seguir elegida');
  assert.equal(h.engagement.scenarioResults.length,0,
    'las tres opciones calculadas desaparecen con el diagnóstico que las produjo');
  assert.equal(h.engagement.selectedScenario,null);
  assert.equal(h.engagement.diagnosticOutput,null);
  assert.equal(h.engagement.lastEngineSnapshotVersion,null);
  assert.ok(h.engagement.staleDerivedState,'y queda registrado qué quedó obsoleto');
  assert.ok(h.engagement.staleDerivedState.affected.includes('ScenarioComparator'),
    'el comparador de escenarios entra en el plan de recálculo');
  assert.equal(h.audits.length,1);
  assert.match(h.audits[0],/invalidados/);

  assert.equal(h.invalidate(),false,'sin estado derivado no hay nada que invalidar dos veces');
});

test('el selector de opción rechaza un resultado ajeno al diagnóstico vigente',()=>{
  // El manejador vive dentro del bind del shell, así que aquí se acredita la guarda
  // y el camino feliz se recorre por la interfaz en runtime.test.cjs.
  const handler=shellSrc.match(/\[data-pick-option\][\s\S]{0,900}?\n  \}\);/)?.[0];
  assert.ok(handler,'Falta el selector de opción de solución en ui/shell.js');
  assert.match(handler,/if\(index<0\)return toast\('Esa opción ya no corresponde al diagnóstico vigente/,
    'elegir una opción que el diagnóstico vigente ya no contiene debe rechazarse, no guardarse');
  assert.match(handler,/if\(!result\)return toast\('Calcula esa opción antes de elegirla/,
    'no se puede elegir una opción que el motor todavía no ha calculado');
  assert.match(handler,/markDirty\(/,'la elección se persiste explícitamente');
});

test('una columna no se rellena con el resultado de otra acción gobernada',()=>{
  // Levante lo destapó: su escenario óptimo es ACT02, optimizar una herramienta que el cliente ya
  // tiene, y se estaba mostrando en la columna «Sin IA», que promete ACT03, construir un sistema.
  // Son líneas comerciales distintas, así que su cobertura y su precio no valen la una por la otra.
  const fn=contractSource('pages/results-official.js')
    .match(/function solutionOptionResult\(e,o,option\)[\s\S]*?\n\}/)?.[0];
  assert.ok(fn,'Falta solutionOptionResult');
  const sandbox={Array};
  vm.createContext(sandbox);
  vm.runInContext(fn,sandbox);
  const resolve=(optimal,results,option)=>vm.runInContext(
    'solutionOptionResult('+JSON.stringify({scenarioResults:results})+','+
    JSON.stringify({optimal_scenario:optimal})+','+JSON.stringify(option)+')',sandbox);

  const sinIa={aiId:'I0',actionId:'ACT03'};
  assert.equal(resolve({scenario_id:'SC-OPT',ai_level_id:'I0',action_id:'ACT02'},[],sinIa),null,
    'el óptimo ACT02 no puede ocupar la columna ACT03: hay que calcularla');
  assert.equal(resolve({scenario_id:'SC-OPT',ai_level_id:'I0',action_id:'ACT02'},
    [{scenario_id:'SC-I0',ai_level_id:'I0',action_id:'ACT03'}],sinIa).scenario_id,'SC-I0',
    'y cuando existe la de su acción, es esa la que se muestra');
  assert.equal(resolve({scenario_id:'SC-OPT',ai_level_id:'I0',action_id:'ACT03'},[],sinIa).scenario_id,'SC-OPT',
    'si el óptimo ya es de esa acción, se reutiliza en lugar de pedirlo otra vez al motor');
});

// 2026-12-19: aquí había una prueba que leía el TEXTO de solutionOptionCatalogue y exigía que no
// contuviera «I3». Fijaba la decisión contraria a la que tomó el propietario —multiagente ofrecible
// desde N3— y, por su forma, tampoco demostraba nada: una función puede nombrar I3 y no ofrecerlo, o
// no nombrarlo y ofrecerlo por tabla. Lo que se ofrece a cada nivel funcional se comprueba ahora
// ejecutando la función y contrastándola con REF_PRODUCT_OPTION y con el motor, en
// [AUNEA-UAT-AI-APPLICABILITY-800] (tests/ia-aplicabilidad.test.cjs).
// [AUNEA-UAT-SCENARIO-CHOICE-541] END
