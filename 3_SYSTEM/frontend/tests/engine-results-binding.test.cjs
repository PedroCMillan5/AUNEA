// [AUNEA-UAT-ENGINE-RESULTS-BINDING-771] START
// PURPOSE: Verificar la vigencia de los resultados durante el cálculo
// SOURCE: DEC-034/050/052/055
// INPUTS: Escenarios de prueba
// OUTPUTS: Aserciones
// SIDE_EFFECTS: Contexto de prueba aislado
// CHANGE_RISK: HIGH
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {buildGateContext,record,fields,adapter,css,root}=require('./gate-fixture.cjs');
const stub={confirmedSnapshot:e=>e.snapshot,esc:s=>String(s??''),schema:{fields}};
const {context,fn,allKeys}=buildGateContext(stub);
test('The entire snapshot-to-results boundary invalidates review, client output and stale asynchronous responses',()=>{
 const results=fs.readFileSync(path.join(root,'pages/results.js'),'utf8');
 const outputReview=fs.readFileSync(path.join(root,'domain/output-review.js'),'utf8');
 const resultsContext=fs.readFileSync(path.join(root,'domain/result-context.js'),'utf8');
 const diagnosis=results.slice(results.indexOf('function diagnosisEngineDecisionTraceHtml(e)'),results.indexOf('function num(x)'));
 const view=resultsContext+'\n'+diagnosis;
 const review=outputReview.slice(outputReview.indexOf('function reviewSources(e)'),outputReview.indexOf('function createOutputReview(e)'));
 const extra={...stub,ENGINE_GATE_CONTRACT:fn.ENGINE_GATE_CONTRACT,ENGINE_GATE_GUIDE:vm.runInContext('ENGINE_GATE_GUIDE',context),engineGateOutputFresh:fn.engineGateOutputFresh,
   confirmedSnapshot:e=>e.snapshot,approvedTobeForClient:e=>e.approvedTobe,esc:stub.esc};
 const local=vm.runInNewContext(view+'\n'+review+'\n({currentDiagnosticOutput,diagnosticOutputFreshness,diagnosisEngineDecisionTraceHtml,reviewSources,approvedOutputReview})',extra);
 const e=record(),decisions=Object.fromEntries(allKeys.map(k=>[k,{answer:'NO',basis:'REVIEW'}]));
 e.engineGates=Object.fromEntries(allKeys.map(k=>[k,'NO']));
 e.engineGateReview={snapshotVersion:1,decisions};
 e.lastEngineSnapshotVersion=1;
 e.lastEngineGateFingerprint=fn.engineGateFingerprint(e);
 e.diagnosticOutput={recommendation:{},quote:{},optimal_scenario:{quote:{status:'BLOCKED'}}};
 e.approvedTobe={version:1,sourceSnapshotVersion:1};
 e.selectedScenarioIndex=0;
 assert.equal(local.diagnosticOutputFreshness(e).status,'CURRENT');
 assert.equal(local.currentDiagnosticOutput(e),e.diagnosticOutput);
 assert.match(local.diagnosisEngineDecisionTraceHtml(e),/cinco respuestas técnicas/);
 const reviewInputs=local.reviewSources(e);
 assert.ok(reviewInputs,'the current PG10 output can enter the consultant review stage');
 // Una revision real SIEMPRE lleva sus fuentes: createOutputReview hace
 // {fingerprint:reviewFingerprint(sources), sources:frozenCopy(sources)}. Desde 4a0e4cb9
 // approvedOutputReview exige que las dos cosas cuadren, asi que un registro sin
 // sources es un expediente que el producto no puede generar. 2026-12-14.
 e.outputReviews=[{status:'APPROVED_FOR_CLIENT',sources:reviewInputs,fingerprint:JSON.stringify(reviewInputs)}];
 assert.ok(local.approvedOutputReview(e),'the reviewed result can become client-eligible');
 e.engineGates.management_visibility_need='YES';
 assert.equal(local.currentDiagnosticOutput(e),null);
 assert.equal(local.diagnosticOutputFreshness(e).status,'OBSOLETE');
 assert.equal(local.reviewSources(e),null);
 assert.equal(local.approvedOutputReview(e),null,'the previous client approval cannot publish changed gate inputs');
 e.engineGates.management_visibility_need='NO';
 e.snapshot.version=2;
 assert.equal(local.currentDiagnosticOutput(e),null);
 assert.equal(local.reviewSources(e),null);
 // El control de la huella de decisiones tras el await se prueba por comportamiento en el
 // test E2E de más abajo (attempt('changed')): el cálculo no publica y avisa de que las
 // decisiones cambiaron. Fijar aquí el texto fuente con el nombre de la variable no añadía
 // garantía y rompía al renombrarla. 2026-12-15.
 assert.match(results,/diagnosisEngineDecisionTraceHtml\(e\)/);
 assert.match(results,/unresolved\.length===0/);
});


test('E2E consultant gate → backend → durable PG10 output: mid-run edits and save conflicts never publish',async()=>{
 const begin=adapter.indexOf('async function runDiagnosis()');
 const end=adapter.indexOf('// C05 · Optional internal AI',begin);
 assert.ok(begin>0&&end>begin,'the production diagnosis runner must exist');
 const realRunner=adapter.slice(begin,end);
 const base=()=>{
  const e=record();
  e.id='UAT-END-TO-END-01';e.confirmedAsIs=true;
  e.engineGates=Object.fromEntries(allKeys.map(k=>[k,'NO']));
  e.engineGateReview={snapshotVersion:1,decisions:Object.fromEntries(allKeys.map(k=>[k,{answer:'NO',basis:'REVIEW'}]))};
  return e;
 };
 const output={engagement_id:'UAT-END-TO-END-01',input_snapshot_hash:'test-hash',recommendation:{action_id:'TEST'},quote:{status:'BLOCKED'},optimal_scenario:{id:'OPTIMAL'}};
 async function attempt(behavior){
  const e=base(),messages=[],audit=[];
  // Un guardado concurrente sustituye el estado por un clon (persistence.js: state=next), así
  // que la referencia capturada antes del await queda huérfana. `vivo` reproduce ese cambio.
  let vivo=e;
  let persistCalls=0,renderCount=0;
  const state={backendOnline:true,backendUrl:'/test-backend',activePage:'resultados'};
  const mock={
   state,currentEng:()=>vivo,hasConfirmedSnapshot:x=>!!x.snapshot,
   confirmedSnapshot:x=>x.snapshot,
   canonicalMissingRequired:()=>[],captureIntegrityIssues:()=>[],
   engagementOfRecord:x=>x,unresolvedEngineGates:fn.unresolvedEngineGates,
   engineGateFingerprint:fn.engineGateFingerprint,engineGateOutputFresh:fn.engineGateOutputFresh,
   document:{getElementById:()=>null},buildBackendPayload:()=>({engagement_id:e.id}),
   diagnosticCoveragePreflight:async()=>({status:'READY',expected:'test-hash'}),handleCoveragePreflight:()=>true,
   fetch:async()=>{if(behavior==='changed')e.engineGates.management_visibility_need='YES';
    if(behavior==='clon')vivo=structuredClone(e);
    return {ok:true,json:async()=>output};},
   now:()=> '2026-10-23T10:00:00',markDirty:reason=>audit.push(reason),
   persistRecoverySnapshot:()=>{persistCalls++;return behavior!=='conflict';},
   render:()=>{renderCount++;},toast:t=>messages.push(t)
  };
  const {runDiagnosis}=vm.runInNewContext(realRunner+'\n({runDiagnosis})',mock);
  await runDiagnosis();
  return {e,vivo,messages,audit,persistCalls,renderCount,state};
 }
 const changed=await attempt('changed');
 assert.equal(changed.e.diagnosticOutput,undefined);
 assert.equal(changed.persistCalls,0);
 assert.match(changed.messages.join(' '),/decisiones técnicas cambiaron/);
 const conflict=await attempt('conflict');
 assert.equal(conflict.e.diagnosticOutput,undefined,'a failed durable commit rolls back official outputs');
 assert.equal(conflict.persistCalls,1);
 assert.match(conflict.messages.join(' '),/no se ha podido guardar/);
 const ok=await attempt('ok');
 assert.equal(ok.e.diagnosticOutput,output);
 assert.equal(ok.e.lastEngineSnapshotVersion,1);
 assert.equal(ok.persistCalls,1);
 assert.match(ok.messages.join(' '),/calculado y guardado/);

 // Un guardado concurrente durante la llamada al backend sustituye el estado por un clon. El
 // resultado tiene que aterrizar en el expediente VIVO: escribirlo en la referencia capturada
 // antes del await lo dejaba fuera del estado, currentEng() no lo veía y un diagnóstico
 // correcto se descartaba con «el estado guardado cambió durante el diagnóstico». El monitor
 // de backend lo provoca solo cada 5 s, y con el backend recién arrancado la sonda cae dentro
 // del cálculo: así fallaba browser_uat de forma intermitente. 2026-12-15.
 const clon=await attempt('clon');
 assert.equal(clon.vivo.diagnosticOutput,output,
  'el resultado debe escribirse en el expediente vivo, no en la referencia huérfana');
 assert.equal(clon.e.diagnosticOutput,undefined,
  'la referencia capturada antes del await no debe recibir el resultado');
 assert.equal(clon.vivo.lastEngineSnapshotVersion,1);
 assert.match(clon.messages.join(' '),/calculado y guardado/,
  'un guardado concurrente no puede descartar un diagnóstico correcto');
});
// [AUNEA-UAT-ENGINE-RESULTS-BINDING-771] END
