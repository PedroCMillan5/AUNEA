// [AUNEA-UAT-INTERNAL-WORK-HANDOFF-787] START — Verificar el traspaso entre resultados y escenarios
const test=require('node:test'),assert=require('node:assert/strict');
const contractSource=require('./contract-source.cjs');
const {fs,path,root,results,comparison,workbench,state,display}=require('./internal-work-fixture.cjs');

// --- Contrato de páginas de trabajo interno -----------------------------------------------------
// docs/TRABAJO_INTERNO_CONTRATO_PAGINAS.md fija qué hace cada página. Estas pruebas lo sujetan:
// las acciones que el contrato declara están, y las que prohíbe no aparecen.
const contractDoc=fs.readFileSync(path.join(root,'../../docs/TRABAJO_INTERNO_CONTRATO_PAGINAS.md'),'utf8');
const officialPages=contractSource('pages/results-official.js');
const projectsPage=fs.readFileSync(path.join(root,'pages/projects.js'),'utf8');
const shell=require('./contract-source.cjs')('ui/shell.js');

// The slice of a page function, so an assertion about one page cannot be satisfied by another.
function pageBody(source,fn){
  const from=source.indexOf('function '+fn+'(');
  assert.ok(from>=0,fn+' must exist');
  const next=source.indexOf('\nfunction ',from+10);
  return source.slice(from,next<0?source.length:next);
}

test('contract: forward actions are gated, never unconditional',()=>{
  // PG10 only continues once an official diagnosis exists; PG12 only once nothing blocks.
  assert.match(pageBody(results,'resultsPage'),/const forward=official\?/);
  const pg12=pageBody(comparison,'tobeComparisonPage');
  assert.match(pg12,/const blocking=pg12ComparisonCounters\(pg12OverlayModel\(e,p,source\)\)\.blocking/);
  assert.match(pg12,/const forward=blocking\?''/);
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

// --- Escenarios: las tres opciones gobernadas ---------------------------------------------------
const workbenchSrc=contractSource('domain/analysis-workbench.js');
const masterSchema=JSON.parse(fs.readFileSync(path.join(root,'data/diagnostic-master.min.json'),'utf8'));

function workbenchApi(){
  // 2026-12-19: las opciones de solución se separaron a domain/solution-options.js, así que hay que
  // cargar los dos módulos en el orden del manifiesto, y darles el catálogo que leen.
  const src=workbenchSrc.slice(0,workbenchSrc.indexOf('function asisAnalysisSnapshot'))+'\n'+
    fs.readFileSync(path.join(root,'domain/solution-options.js'),'utf8');
  return new Function('schema',src+
    ';return {solutionOptionCatalogue,solutionOptionLabel,ASIS_CONDITIONAL_DIRECTIONS};')(masterSchema);
}

// 2026-12-19: aquí había una prueba que fijaba la decisión contraria —tres opciones fijas e I3 nunca
// ofrecible—. El propietario decidió ofrecer el multiagente desde N3, y qué se ofrece a cada nivel
// funcional pasa a comprobarse en un solo sitio, [AUNEA-UAT-AI-APPLICABILITY-800]
// (tests/ia-aplicabilidad.test.cjs), que además lo contrasta contra el motor. Reescribirla aquí
// habría dejado dos copias de la misma regla, que es justo lo que se está retirando.

// [AUNEA-UAT-INTERNAL-WORK-HANDOFF-787] END
