// [AUNEA-UAT-INTERNAL-WORK-P0-778] START — Verificar la vigencia del diagnóstico y sus consumidores
const test=require('node:test'),assert=require('node:assert/strict');
const {fs,path,root,results,resultsContext,comparison,workbench,state,boot,display}=require('./internal-work-fixture.cjs');
test('Trabajo interno rail follows the governed lifecycle using only existing pages',()=>{
  const block=state.slice(state.indexOf('const INTERNAL_WORK_NAV'),state.indexOf('const SYSTEM_NAV'));
  const expected=['resultados','tobe','comparacion','escenarios','recomendacion','revision','quote','modoresultados','implementacion'];
  let last=-1;
  for(const page of expected){
    const i=block.indexOf("'"+page+"'");
    assert.ok(i>last,page+' must follow the previous internal-work page');
    last=i;
  }
  assert.doesNotMatch(boot,/INTERNAL_WORK_NAV\.push/);
  assert.doesNotMatch(display,/INTERNAL_WORK_NAV\.(?:push|splice)/);
});

test('Diagnóstico exposes current/obsolete state without persisting a STALE enum',()=>{
  assert.match(resultsContext,/status:'OBSOLETE'/);
  assert.match(resultsContext,/e\.lastEngineSnapshotVersion!==snap\.version/);
  assert.doesNotMatch(resultsContext,/\.status\s*=\s*['"]STALE['"]/);
});

const consumerBody=fn=>{
  const start=results.indexOf('function '+fn);
  assert.ok(start>=0,'no existe la funcion '+fn);
  const end=results.indexOf('\nfunction ',start+10);
  return results.slice(start,end<0?results.length:end);
};

test('all downstream diagnostic consumers use the current snapshot output',()=>{
  // Las superficies INTERNAS trabajan contra el diagnostico vigente.
  for(const fn of ['recommendationPage','scenariosPage','createScenario','quotePage']){
    const body=consumerBody(fn);
    assert.match(body,/currentDiagnosticOutput\(e\)/,fn);
    assert.doesNotMatch(body,/const o=e\.diagnosticOutput/,fn);
  }
  // El PDF no es una superficie interna: es un ENTREGABLE DE CLIENTE. El contrato
  // (docs/TRABAJO_INTERNO_CONTRATO_PAGINAS.md: «Revision humana ... Exposicion al cliente»)
  // dice que lo que ve el cliente lo gobierna esa puerta, no el diagnostico vivo. Desde
  // 4a0e4cb9 se construye con las fuentes que se aprobaron, y approvedOutputReview ya exige
  // por dentro que sigan cuadrando con el diagnostico vigente: si el diagnostico cambia, la
  // aprobacion se cae y el PDF no se genera. Exigir aqui la llamada literal a
  // currentDiagnosticOutput fijaba la forma anterior. 2026-12-14.
  const pdf=consumerBody('downloadQuotePdf');
  assert.match(pdf,/approvedOutputReview\(/,'el entregable de cliente pasa por la puerta de revision');
  assert.match(pdf,/review\.sources/,'el entregable se construye con las fuentes aprobadas');
  assert.doesNotMatch(pdf,/const o=e\.diagnosticOutput/,'el entregable no lee el expediente en crudo');
});

test('Diagnóstico copy is conservative and keeps waiting separate',()=>{
  assert.match(results,/Trabajo activo de los pasos/);
  assert.match(results,/EconomicInput/);
  assert.match(results,/Exposición a espera/);
  assert.match(results,/no horas laborales ni ahorro/);
  assert.match(results,/no horas laborales ni ahorro|no se monetiza como trabajo/);
  assert.doesNotMatch(results,/Revisado: continuar a TO-BE/);
  assert.match(results,/Continuar al diseño TO-BE/);
});

test('preliminary diagnosis recommendation does not expose price',()=>{
  const start=results.indexOf('function diagnosisRecommendationHtml');
  const end=results.indexOf('\nfunction resultsPage',start);
  const body=results.slice(start,end);
  assert.doesNotMatch(body,/one_off_eur|Precio base|TCO|recurring_monthly_eur/);
  assert.match(results,/function codedField[\s\S]*internal-tag/,'technical ids remain secondary metadata, not the business label');
});

test('AS-IS/TO-BE comparison does not calculate economics from ProcessStep in frontend',()=>{
  const start=comparison.indexOf('function tobeComparisonPage');
  const end=comparison.indexOf('// [AUNEA-FE-PG12-OVERLAY-VIEW-470] END',start);
  assert.ok(start>=0&&end>start,'PG12 has its own view module');
  const body=comparison.slice(start,end);
  assert.match(body,/currentDiagnosticOutput\(e\)/);
  assert.doesNotMatch(body,/asis\.reduce|annual_active_hours\s*=|annual_wait_hours\s*=/);
  assert.match(body,/sin cálculos económicos en el navegador/);
});

test('Diagnóstico keeps the existing AS-IS renderer as its single map reference',()=>{
  const start=results.indexOf('function diagnosisReadonlyMap');
  const end=results.indexOf('\nfunction diagnosisFindingsHtml',start);
  const body=results.slice(start,end);
  assert.match(body,/processGraphHtml\(/);
  assert.doesNotMatch(body,/new .*Graph|clone|copy/i);
});


test('client-ready PDF remains behind the existing OutputReview approval gate',()=>{
  const start=results.indexOf('async function downloadQuotePdf');
  const end=results.indexOf('\nfunction quotePage',start);
  const body=results.slice(start,end);
  assert.match(body,/approvedOutputReview\(e\)/);
  assert.match(body,/Revisión humana antes de generar un entregable para cliente/);
});

test('recalculation integrity gate stays on Diagnóstico instead of forcing Impacto',()=>{
  const engine=require('./contract-source.cjs')('services/engine-adapter.js');
  const start=engine.indexOf('async function runDiagnosis');
  const end=engine.indexOf('// C05 · Optional internal AI orchestration',start);
  const body=engine.slice(start,end);
  assert.match(body,/captureIntegrityIssues/);
  assert.match(body,/state\.activePage='resultados'/);
  assert.doesNotMatch(body,/state\.activePage='impacto'/);
  assert.match(body,/No se ha recalculado:/);
});


test('PG10 provides an inspectable trace for each engine finding',()=>{
  const start=results.indexOf('function diagnosisFindingsHtml(');
  const end=results.indexOf('\nfunction ',start+10);
  const source=results.slice(start,end);
  assert.match(source,/<details class="diagnosis-source-review">/);
  assert.match(source,/Ver trazabilidad del hallazgo/);
  assert.match(source,/data-page="proceso"/);
  assert.match(source,/deduplication_key/);
  assert.match(source,/p\.confidence/);
});


test('client presentation helper note uses the shared block and 8px spacing',()=>{
  const shared=fs.readFileSync(path.join(root,'styles.css'),'utf8');
  assert.match(results,/class="client-presentation-note aunea-ui-block aunea-ui-mt-8"/);
  assert.match(shared,/\.aunea-ui-block\{display:block\}/);
  assert.match(shared,/\.aunea-ui-mt-8\{margin-top:8px\}/);
});

test('PG10 coverage separates accessible, derived and nonrequired absent data',()=>{
  assert.match(workbench,/status=present\?/);
  assert.match(workbench,/DERIVATION_NOT_AVAILABLE/);
  assert.match(workbench,/NOT_CAPTURED_OR_CONDITIONAL/);
  assert.match(workbench,/canonicalMissingRequired\(e\)/);
  assert.match(workbench,/Los campos condicionales no implican por sí solos una respuesta obligatoria pendiente/);
  assert.match(workbench,/x\.blocking\?' · Bloqueante cuando aplica':' · No bloqueante según el contrato'/);
  assert.match(workbench,/source_fields/);
});
// [AUNEA-UAT-INTERNAL-WORK-P0-778] END
