// [AUNEA-UAT-INTERNAL-WORK-HANDOFF-787] START — Verificar el traspaso entre resultados y escenarios
const test=require('node:test'),assert=require('node:assert/strict');
const {fs,path,root,results,comparison,workbench,state,display}=require('./internal-work-fixture.cjs');

// --- Contrato de páginas de trabajo interno -----------------------------------------------------
// docs/TRABAJO_INTERNO_CONTRATO_PAGINAS.md fija qué hace cada página. Estas pruebas lo sujetan:
// las acciones que el contrato declara están, y las que prohíbe no aparecen.
const contractDoc=fs.readFileSync(path.join(root,'../../docs/TRABAJO_INTERNO_CONTRATO_PAGINAS.md'),'utf8');
const officialPages=fs.readFileSync(path.join(root,'pages/results-official.js'),'utf8');
const projectsPage=fs.readFileSync(path.join(root,'pages/projects.js'),'utf8');
const shell=fs.readFileSync(path.join(root,'ui/shell.js'),'utf8');

// The slice of a page function, so an assertion about one page cannot be satisfied by another.
function pageBody(source,fn){
  const from=source.indexOf('function '+fn+'(');
  assert.ok(from>=0,fn+' must exist');
  const next=source.indexOf('\nfunction ',from+10);
  return source.slice(from,next<0?source.length:next);
}

test('contract: the nine internal-work routes are documented and registered',()=>{
  const routes=['resultados','tobe','comparacion','escenarios','recomendacion',
    'revision','quote','modoresultados','implementacion'];
  const navBlock=state.slice(state.indexOf('const INTERNAL_WORK_NAV'),state.indexOf('const SYSTEM_NAV'));
  for(const route of routes){
    assert.ok(contractDoc.includes('ruta `'+route+'`'),route+' must have a contract entry');
    assert.ok(navBlock.includes("'"+route+"'"),route+' must be in the internal-work rail');
  }
  // The rail and the contract describe the same set: no page without a card, no card without a page.
  const documented=(contractDoc.match(/ruta `([a-z]+)`/g)||[]).map(m=>m.slice(6,-1));
  assert.deepEqual([...documented].sort(),[...routes].sort());
});

test('contract: PG10 and PG12 expose their forward action in the header',()=>{
  // Both used to offer only backward actions, with continuation buried in a section.
  const pg10=pageBody(results,'resultsPage');
  assert.match(pg10,/const forward=official\?'<button class="btn btn-primary" data-page="tobe">/);
  assert.match(pg10,/data-page="proceso">Revisar AS-IS<\/button>'\+forward/);
  const pg12=pageBody(comparison,'tobeComparisonPage');
  assert.match(pg12,/data-page="escenarios">Continuar a escenarios</);
  assert.match(pg12,/data-page="tobe">Volver a TO-BE<\/button>'\+forward/);
});

test('contract: forward actions are gated, never unconditional',()=>{
  // PG10 only continues once an official diagnosis exists; PG12 only once nothing blocks.
  assert.match(pageBody(results,'resultsPage'),/const forward=official\?/);
  const pg12=pageBody(comparison,'tobeComparisonPage');
  assert.match(pg12,/const blocking=pg12ComparisonCounters\(pg12OverlayModel\(e,p,source\)\)\.blocking/);
  assert.match(pg12,/const forward=blocking\?''/);
});

test('contract: human review is the only gate that opens the client surface',()=>{
  // Modo Resultados has no approval of its own: it reads the review's.
  assert.match(display,/if\(!snap\|\|!tobe\|\|!o\|\|!review\)/);
  const launcher=pageBody(display,'resultsModeLauncherPage');
  assert.doesNotMatch(launcher,/advanceOutputReview|createOutputReview/,
    'the client launcher must not be able to approve anything itself');
  // Whoever approves also decides, explicitly, whether the price may be shown.
  assert.match(fs.readFileSync(path.join(root,'pages/internal-work-events.js'),'utf8'),
    /await approveReviewedOutput\(owner,!!by\('authorizeResultsPrice'\)\?\.checked\)/);
});

test('contract: the recommendation page reads results and never edits them',()=>{
  const page=pageBody(officialPages,'recommendationPage');
  // The meeting recap is a consultant note on the study — the single declared exception.
  assert.match(page,/id="meetingRecap"/);
  assert.match(page,/id="saveRecap"/);
  assert.match(shell,/by\('saveRecap'\)\.onclick=\(\)=>\{currentEng\(\)\.meetingRecap=/);
  // Nothing on this page may recompute or restate an engine output.
  for(const forbidden of ['runDiag','newScenario','createProject','advanceOutputReview','printQuote']){
    assert.ok(!page.includes('id="'+forbidden+'"'),
      'recomendación must not expose '+forbidden+': engine outputs are read here, not produced');
  }
});

test('contract: PG14 and Cotización share a single selection for review',()=>{
  const scenarios=pageBody(officialPages,'scenariosPage');
  assert.match(scenarios,/id="newScenario"/);
  assert.ok(!scenarios.includes('quoteScenario'),
    'the quote selector is rendered only in Cotización');
  const quote=pageBody(officialPages,'quotePage');
  // The select is built through the shared control helper, not as raw markup.
  assert.match(quote,/auneaSelectControl\('quoteScenario'/);
  assert.match(shell,/by\('quoteScenario'\)\.onchange=\(\)=>chooseScenario\(/);
  assert.match(pageBody(officialPages,'bindScenarioDecision'),/chooseScenario\(index\)/);
  assert.match(pageBody(shell,'chooseScenario'),/e\.selectedScenarioIndex=index/);
  // The review reads that same choice as its source, so the two cannot drift apart.
  assert.match(fs.readFileSync(path.join(root,'domain/output-review.js'),'utf8'),
    /e\?\.selectedScenarioIndex\s*\?\?\s*0/);
});

test('contract: the project is created from an implementation decision, not from a quote',()=>{
  assert.match(pageBody(officialPages,'quotePage'),/id="createProject"/);
  assert.match(shell,/by\('createProject'\)\.onclick=createProjectFromEngagement/);
  // The guard lives in the action, so pressing it without a decision sends you to page 9.
  assert.match(state,/if\(!result\.ok\)\{toast\(result\.error\);state\.activePage='implementacion'/);
  const impl=pageBody(projectsPage,'implementationPage');
  for(const id of ['generateSpecification','approveSpecification','decideImplementation']){
    assert.ok(impl.includes('id="'+id+'"'),'implementación must own '+id);
  }
});

// --- Escenarios: las tres opciones gobernadas ---------------------------------------------------
const workbenchSrc=fs.readFileSync(path.join(root,'domain/analysis-workbench.js'),'utf8');
const masterSchema=JSON.parse(fs.readFileSync(path.join(root,'data/diagnostic-master.min.json'),'utf8'));

function workbenchApi(){
  const src=workbenchSrc.slice(0,workbenchSrc.indexOf('function asisAnalysisSnapshot'));
  return new Function(src+';return {solutionOptionCatalogue,solutionOptionLabel,ASIS_CONDITIONAL_DIRECTIONS};')();
}

test('escenarios: las tres opciones son niveles gobernados de REF_LEVEL_AI, e I3 nunca se ofrece',()=>{
  const {solutionOptionCatalogue}=workbenchApi();
  const options=solutionOptionCatalogue();
  assert.equal(options.length,3);
  assert.deepEqual(options.map(o=>o.aiId),['I0','I1','I2']);
  // Cada nivel y cada acción existen en el catálogo canónico, con el estado que permite ofrecerlos.
  const levels=Object.fromEntries(masterSchema.tables.REF_LEVEL_AI.map(r=>[r.AI_Level_ID,r]));
  const actions=new Set(masterSchema.tables.REF_ACTION.map(r=>r.Action_ID));
  for(const o of options){
    assert.ok(levels[o.aiId],o.aiId+' must exist in REF_LEVEL_AI');
    assert.match(levels[o.aiId].Status,/^ACTIVE/,o.aiId+' must be an active level');
    assert.ok(actions.has(o.actionId),o.actionId+' must exist in REF_ACTION');
  }
  // I3 está marcado futuro en el propio catálogo: ofrecerlo sería vender lo que no hay.
  assert.match(levels.I3.Status,/FUTURE/);
  assert.ok(!options.some(o=>o.aiId==='I3'));
});

test('escenarios: la tríada de exploración del AS-IS no se toca al añadir las opciones',()=>{
  const {ASIS_CONDITIONAL_DIRECTIONS}=workbenchApi();
  assert.equal(ASIS_CONDITIONAL_DIRECTIONS.length,3,'las direcciones siguen siendo tres');
  assert.deepEqual(ASIS_CONDITIONAL_DIRECTIONS.map(d=>d.actionId),['ACT03','ACT04','ACT02']);
});

test('escenarios: cada opción declara cuándo aplica, qué exige y qué hay que vigilar',()=>{
  const {solutionOptionCatalogue}=workbenchApi();
  for(const o of solutionOptionCatalogue()){
    for(const field of ['condition','approach','advantage','drawback']){
      assert.ok(typeof o[field]==='string'&&o[field].length>20,`${o.aiId}.${field}`);
    }
    assert.ok(Array.isArray(o.dependencies)&&o.dependencies.length>=2,o.aiId+'.dependencies');
  }
});

test('escenarios: la comparación no exige teclear supuestos, y el precio sólo sale del motor',()=>{
  const page=pageBody(officialPages,'scenariosPage');
  // Un solo botón para ver las tres; los supuestos quedan detrás de un disclosure.
  assert.match(page,/id="compareOptions"/);
  assert.match(page,/Comparar las tres opciones/);
  assert.match(page,/<details class="step-group">/);
  assert.doesNotMatch(page,/scFutureActive_|scRationale_/,'los supuestos no son la puerta de entrada');
  // El precio se lee de quote; sin quote se dice, no se rellena con un cero.
  const column=pageBody(officialPages,'solutionOptionColumn');
  assert.match(column,/r\.quote\?\.one_off_eur==null\?'<span class="field-help">No disponible/);
  assert.match(column,/Pendiente de calcular/);
  assert.doesNotMatch(column,/Math\.|\*\s*0\.\d|estimad/i,'la interfaz no estima economía');
});

test('escenarios: se calculan al nivel funcional recomendado y por un único cliente HTTP',()=>{
  const compare=pageBody(officialPages,'compareSolutionOptions');
  assert.match(compare,/o\.recommendation\?\.functional_level_id\|\|null/);
  assert.match(compare,/requestScenario\(e,o,\{/);
  // Una sola llamada real al endpoint en toda la página: la del helper compartido.
  assert.equal((officialPages.match(/fetch\(`\$\{state\.backendUrl\}\/v1\/scenarios\/compare`/g)||[]).length,1);
  // Elegir una opción fija el mismo índice que Cotización ya gobierna.
  assert.match(shell,/e\.selectedScenarioIndex=index/);
});

test('comparación: las tres vistas se nombran como las entiende el cliente',()=>{
  assert.match(comparison,/\['actual','Cómo funciona hoy'\],\['proposed','Cómo funcionaría'\],\['comparison','Qué cambia'\]/);
  assert.match(comparison,/El proceso confirmado, con las mejoras propuestas encima/);
});

test('un escenario se llama igual en Escenarios y en Cotización',()=>{
  // Elegir «Asistida por IA» y leer «Alternativa 2» rompe el hilo entre decidir y poner precio.
  const namer=pageBody(officialPages,'quoteScenarioName');
  assert.match(namer,/solutionOptionCatalogue\(\)\.find/);
  assert.match(namer,/x\.aiId===scenario\?\.ai_level_id&&x\.actionId===scenario\?\.action_id/,
    'sólo lleva el nombre de la opción si coincide también la acción');
  assert.match(namer,/solutionOptionLabel\(option\.aiId\)/);
  assert.match(namer,/Alternativa \$\{index\+1\}/,'las alternativas a medida sí se numeran');
  assert.match(officialPages,/name:quoteScenarioName\(s,i\)/,'y Cotización lo usa');
});

test('una página con puerta explica por qué está cerrada, no se queda en blanco',()=>{
  const projects=fs.readFileSync(path.join(root,'pages/projects.js'),'utf8');
  const gate=projects.match(/if\(!review\)return pageTop\('Decisión e implementación'[\s\S]*?;/)?.[0];
  assert.ok(gate,'Falta la puerta de Decisión e implementación');
  assert.match(gate,/auneaEmptyState\(/,
    'usa la misma superficie de vacío que el resto, como ya hace Modo Resultados con su pausa');
  assert.match(gate,/Falta aprobar los resultados/);
  assert.match(gate,/data-page="revision"/,'y deja a mano el sitio donde se desbloquea');
});

test('el texto explicativo de un KPI no se pega al valor',()=>{
  const styles=fs.readFileSync(path.join(root,'styles.css'),'utf8');
  assert.match(styles,/\.scenario-kpi b\+span\{display:block/,
    'el «No calculada» y su explicación son dos líneas, no una palabra pegada a la frase');
});
// [AUNEA-UAT-INTERNAL-WORK-HANDOFF-787] END
