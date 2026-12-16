const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const results=require('./pg11-source.cjs')();
const sharedNoticeSource=fs.readFileSync(path.join(root,'ui/renderer.js'),'utf8')
  .match(/function auneaNoticeMessage\(tone,message\)\{[\s\S]*?\n\}/)?.[0];
assert.ok(sharedNoticeSource,'PG10 test must load real common notice renderer');
const resultsContext=fs.readFileSync(path.join(root,'domain/result-context.js'),'utf8');
// economicDriverUi dice que campos tiene cada driver economico. Desde 4a0e4cb9 los ceros
// solo se anuncian para los campos que ESE driver tiene de verdad (antes se anunciaban
// siempre, asi que ED12 declaraba «Trabajo declarado: 0 h/año» sin tener horas). Se carga la
// regla real en vez de un doble escrito a mano. 2026-12-14.
const economicsContext=require('node:vm').createContext({console});
require('node:vm').runInContext(fs.readFileSync(path.join(root,'domain/economics.js'),'utf8'),economicsContext);
const realEconomicDriverUi=require('node:vm').runInContext('economicDriverUi',economicsContext);
assert.equal(typeof realEconomicDriverUi,'function','PG10 test must load the real economic driver shape');
const comparison=fs.readFileSync(path.join(root,'pages/comparison.js'),'utf8');
const workbench=fs.readFileSync(path.join(root,'domain/analysis-workbench.js'),'utf8');
const state=fs.readFileSync(path.join(root,'core/state.js'),'utf8');
const boot=fs.readFileSync(path.join(root,'boot.js'),'utf8');
const display=fs.readFileSync(path.join(root,'pages/session-display.js'),'utf8');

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
  const engine=fs.readFileSync(path.join(root,'services/engine-adapter.js'),'utf8');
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
// [AUNEA-UAT-PG10-COVERAGE-OWNER-161] START — Repeatable owners and independent gate messages.
test('PG10 coverage reads actual repeatable owners and identifies partial coverage',()=>{
  const extract=name=>{
    const from=workbench.indexOf('function '+name+'(');
    const to=workbench.indexOf('\nfunction ',from+10);
    assert.ok(from>=0&&to>from,name+' must exist');
    return workbench.slice(from,to);
  };
  const fields=[
    {Field_ID:'DF031',Stage_ID:'S04',Pregunta_o_etiqueta_ES:'Nombre de paso',Ask_Mode:'CAPTURE_IN_PROCESS_STEP'},
    {Field_ID:'DF033',Stage_ID:'S04',Pregunta_o_etiqueta_ES:'Responsable',Ask_Mode:'CAPTURE_IN_PROCESS_STEP'},
    {Field_ID:'DF056',Stage_ID:'S05',Pregunta_o_etiqueta_ES:'Fricción',Ask_Mode:'CAPTURE_IN_FRICTION'},
    {Field_ID:'DF070',Stage_ID:'S06',Pregunta_o_etiqueta_ES:'Probabilidad',Ask_Mode:'CAPTURE_IN_RISK'},
    {Field_ID:'DF076',Stage_ID:'S07',Pregunta_o_etiqueta_ES:'Coste de capacidad',Ask_Mode:'CONDITIONAL_ASK'},
    {Field_ID:'DF085',Stage_ID:'S07',Pregunta_o_etiqueta_ES:'Evidencia',Ask_Mode:'DERIVED'}
  ];
  const inventory=new Function('schema','valuePresent','canonicalFieldRequiredNow','effectiveValue',
    extract('asisOwnerCollectionValue')+'\n'+extract('asisFieldInventory')+'\nreturn asisFieldInventory;')
    ({fields,flow:[{Stage_ID:'S04',Stage_ES:'Pasos'},{Stage_ID:'S05',Stage_ES:'Fricciones'},{Stage_ID:'S06',Stage_ES:'Riesgos'},{Stage_ID:'S07',Stage_ES:'Economía'}]},
     v=>v!==undefined&&v!==null&&v!==''&&(!Array.isArray(v)||v.length>0),
     ()=>false,(f,e)=>f.Field_ID==='DF085'?['EV02']:e.answers?.[f.Field_ID]);
  const record={answers:{},
    processSteps:[{step_name:'P1',actor:'Compras'},{step_name:'P2',actor:'Finanzas'},
      {step_name:'P3'},{step_name:'P4',actor:'Administración'}],
    frictions:[{friction_type:'P03',observable_signal:'Reintroducción de datos'},{friction_type:'P09',client_label:'Seguimiento'},{friction_type:'P07',client_label:'Esperas'}],
    risks:[{likelihood_1_5:3},{likelihood_1_5:2}],
    economicInputs:[{driver_id:'ED01',capacity_cost_rate_eur_hour:19},
      {driver_id:'ED14',capacity_cost_rate_eur_hour:23},{driver_id:'ED12',current_tool_cost_eur_annual:0}]};
  const flat=inventory(record).flatMap(g=>g.items),byId=id=>flat.find(x=>x.id===id);
  assert.deepEqual([byId('DF031').source.count,byId('DF031').source.total],[4,4]);
  assert.deepEqual([byId('DF033').source.count,byId('DF033').source.total],[3,4]);
  assert.equal(byId('DF033').status,'AVAILABLE');
  assert.deepEqual([byId('DF056').source.count,byId('DF056').source.total],[3,3]);
  assert.deepEqual([byId('DF070').source.count,byId('DF070').source.total],[2,2]);
  assert.deepEqual([byId('DF076').source.count,byId('DF076').source.total],[2,2]);
  assert.equal(byId('DF085').status,'DERIVED');
  assert.equal(Object.keys(record.answers).length,0,'read-only inventory cannot synthesize answers');
  assert.match(workbench,/cobertura parcial/);
});
test('PG10 preparation distinguishes missing capture data from unresolved consultant gates',()=>{
  assert.match(results,/miss\.length\?'Existen '|miss\.length\?'Hay datos/);
  assert.match(results,/decisiones técnicas internas para preparar una recomendación oficial/);
  assert.match(results,/unresolved\.length/);
  assert.doesNotMatch(results,/Hay información obligatoria pendiente:/);
});
// [AUNEA-UAT-PG10-COVERAGE-OWNER-161] END

// [AUNEA-UAT-PG10-COVERAGE-162] START — Real three-level renderer with backend-authoritative status.
test('PG10 coverage shows capture integrity, server sufficiency and consultant gates as separate levels',()=>{
  const extract=name=>{
    const start=workbench.indexOf('function '+name+'(');
    const end=workbench.indexOf('\nfunction ',start+10);
    assert.ok(start>=0&&end>start,'renderer present: '+name);
    return workbench.slice(start,end);
  };
  const fields=Array.from({length:100},(_,i)=>({
    Field_ID:'DF'+String(i+1).padStart(3,'0'),
    Pregunta_o_etiqueta_ES:'Pregunta '+(i+1),Stage_ID:'S01',Ask_Mode:'ASK'
  }));
  const inputSource=[
    {status:'COVERED',source_fields:['DF031'],blocking:true},
    {status:'GAP',source_fields:['DF070'],blocking:true},
    {status:'UNKNOWN_APPLICABILITY',source_fields:['DF084'],blocking:false},
    {status:'NOT_APPLICABLE',source_fields:['DF075'],blocking:false}
  ];
  const fn=new Function('schema','asisAnalysisSource','asisFieldInventory','canonicalMissingRequired',
    'captureIntegrityIssues','asisAnalysisSnapshot','normalizeArray','esc',
    'currentDiagnosticOutput','unresolvedEngineGates','ENGINE_GATE_CONTRACT','ENGINE_GATE_GUIDE','asisConfirmedDataHtml','asisFieldValueDisplay',
    extract('asisCoverageHtml')+'\nreturn asisCoverageHtml;')(
      {fields},
      e=>e,
      ()=>[{stage:'S01',title:'Contexto',filled:2,items:fields.map((f,i)=>({
        id:f.Field_ID,label:f.Pregunta_o_etiqueta_ES,status:i===0?'AVAILABLE':'NOT_CAPTURED_OR_CONDITIONAL',
        filled:i===0,source:i===0?{count:2,total:4}:null,
        consumers:i===0?'Recommendation; Risk':''
      }))}],
      ()=>[],()=>[],
      ()=>({version:3}),
      x=>Array.isArray(x)?x:x?[x]:[],
      x=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'),
      ()=>null,
      ()=>[{key:'existing_tool_can_close',label:'¿Herramientas existentes?'}],
      [{key:'existing_tool_can_close'},{key:'process_design_first'}],
      {existing_tool_can_close:{title:'¿Las herramientas actuales pueden resolver el problema?'}},
      ()=>'<section>Datos del AS-IS confirmado</section>',
      ()=>''
  );
  const e={id:'TEST-ENG',confirmedAsIs:true};
  const empty=fn(e,null);
  assert.match(empty,/1\. Integridad de la captura/);
  assert.match(empty,/2\. Suficiencia para el análisis/);
  assert.match(empty,/3\. Preparación de los motores/);
  assert.match(empty,/No consta una evaluación vigente de las entradas del backend/);
  assert.match(empty,/Quedan 1 de 2 decisiones técnicas pendientes/);
  assert.match(empty,/Detalle de los 100 campos/);
  assert.match(empty,/2 de 4 registros con dato/,'partial coverage must remain visible');
  assert.match(empty,/1 campo parcial/,'group must show partial fields');
  assert.match(empty,/Sin dato; comprobar si aplica/,'non-required absent fields retain a neutral note');
  assert.doesNotMatch(empty,/Consumidores:|Recommendation; Risk/,'engine consumers are internal metadata');
  assert.doesNotMatch(empty,/Dato accesible en su propietario|Derivación disponible/,'present values have no redundant badges');
  assert.doesNotMatch(empty,/InputCoverageEngine/,'backend class name is not a consultant-facing label');
  assert.doesNotMatch(empty,/Todos los datos permiten recomendar una solución/);
  const blocked=fn(e,{input_coverage:{status:'BLOCKED',items:inputSource}});
  assert.match(blocked,/Entradas bloqueantes/);
  assert.match(blocked,/Entradas evaluadas: 4/);
  assert.match(blocked,/Cubiertas: 1/);
  assert.match(blocked,/Bloqueantes: 1/);
  assert.match(blocked,/Probabilidad|Pregunta 70/);
  assert.match(blocked,/No aplicables: 1/);
  assert.match(blocked,/Aplicabilidad incierta: 1/);
  assert.ok(blocked.indexOf('Integridad de la captura')<blocked.indexOf('Suficiencia para el análisis'));
  assert.ok(blocked.indexOf('Suficiencia para el análisis')<blocked.indexOf('Preparación de los motores'));
});
test('PG10 source audit counts only backend-aligned fields, not similar-looking UI aliases',()=>{
  assert.match(workbench,/DF056:'friction_type'/);
  assert.match(workbench,/DF061:'impact'/);
  assert.match(workbench,/DF072:'controls_present'/);
  assert.match(workbench,/fid==='DF061'&&present\(x\.severity\)/);
  assert.doesNotMatch(workbench,/DF084:'direct_loss_eur_annual'/);
  assert.doesNotMatch(workbench,/fid==='DF057'&&present\(x\.friction_type\)/);
});
// [AUNEA-UAT-PG10-COVERAGE-162] END

// [AUNEA-UAT-PG10-SOURCE-DATA-163] START — real values, evidence and snapshot insulation.
test('PG10 renders true registered values from sealed snapshot, not just field-presence markers',()=>{
  const extract=name=>{
    const from=workbench.indexOf('function '+name+'('),to=workbench.indexOf('\nfunction ',from+10);
    assert.ok(from>=0&&to>from,name+' must exist');
    return workbench.slice(from,to);
  };
  const fields=[
    {Field_ID:'DF021',Option_Set_ID:null},{Field_ID:'DF022',Option_Set_ID:'OS_PERIOD'},
    {Field_ID:'DF025',Option_Set_ID:null},{Field_ID:'DF026',Option_Set_ID:null},
    {Field_ID:'DF037',Option_Set_ID:null},{Field_ID:'DF056',Option_Set_ID:'OS_FRICTION_TYPE'},
    {Field_ID:'DF060',Option_Set_ID:null},{Field_ID:'DF070',Option_Set_ID:null},
    {Field_ID:'DF086',Option_Set_ID:'OS_FUTURE_OUTCOME'}
  ];
  const schema={fields};
  const snap={version:4,company:{name:'Empresa sellada'},processName:'Facturas selladas',
    answers:{DF021:120,DF022:'MONTH',DF025:{value:48,unit:'h'},DF026:{value:250,unit:'min'},DF086:['VISIBILITY']},
    processSteps:[{id:'P1',step_name:'Recibir',active_time:3,wait_time:0,rework_time:0},
      {id:'P2',step_name:'Registrar',active_time:10,wait_time:15,rework_time:5}],
    frictions:[{id:'F1',client_label:'Doble entrada',frequency:{mode:'percent',value:25}}],
    risks:[{id:'R1',description:'Error en datos',likelihood_1_5:2,impact_1_5:4}],
    economicInputs:[{driver_id:'ED14',role_or_resource:'ADMIN',value:120,unit:'h',period:'month',
      capacity_cost_rate_eur_hour:32,evidence_type:'EV04'}]
  };
  const source={answers:snap.answers,processSteps:snap.processSteps,frictions:snap.frictions,
    risks:snap.risks,economicInputs:snap.economicInputs};
  const translate=(set,value)=>({OS_PERIOD:{MONTH:'mes'},OS_FUTURE_OUTCOME:{VISIBILITY:'Visibilidad'},
    OS_EVIDENCE_TYPE:{EV04:'Hipótesis'}})[set]?.[value]||value;
  const esc=x=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const fn=new Function('schema','asisAnalysisSnapshot','asisAnalysisSource','esc','labelFrom','econDriverLabel',
    extract('asisReadableValue')+'\n'+extract('asisConfirmedDataHtml')+'\nreturn {asisReadableValue,asisConfirmedDataHtml};')
    (schema,()=>snap,()=>source,esc,translate,id=>id==='ED14'?'Coste de capacidad':id);
  const html=fn.asisConfirmedDataHtml({answers:{DF021:9999},company:{name:'Empresa CRM modificada'}});
  assert.match(html,/Empresa sellada/);
  assert.doesNotMatch(html,/Empresa CRM modificada|9\.999/);
  assert.match(html,/120 \/ mes/);
  assert.match(html,/250 min/);
  assert.match(html,/48 h/);
  assert.match(html,/Recibir/);
  assert.match(html,/trabajo 3 min/);
  assert.match(html,/espera 15 min/);
  assert.match(html,/Doble entrada/);
  assert.match(html,/Error en datos/);
  assert.match(html,/32 €/);
  assert.match(html,/Hipótesis/);
  assert.doesNotMatch(html,/ahorro demostrado 32/);
  const ownerFn=new Function('schema','asisReadableValue','econDriverLabel','effectiveValue',
    extract('asisFieldValueDisplay')+'\nreturn asisFieldValueDisplay;')(
      schema,fn.asisReadableValue,()=>'Coste de capacidad',()=>null);
  assert.equal(ownerFn({id:'DF037',source:{owner:'step',key:'active_time',rows:snap.processSteps}},
    source,snap),'Paso 1: 3 min | Paso 2: 10 min');
  assert.equal(ownerFn({id:'DF070',source:{owner:'risk',key:'likelihood_1_5',rows:snap.risks}},
    source,snap),'Riesgo 1: 2/5');
});
test('PG10 covers real values only through verified fields and escaped text',()=>{
  assert.match(workbench,/asisConfirmedDataHtml\(e\)\+ledger/);
  assert.match(workbench,/f\.filled\?asisFieldValueDisplay\(f,record,snap\)/);
  assert.match(workbench,/esc\(actual\)/);
  assert.match(workbench,/const snap=asisAnalysisSnapshot\(e\)/);
  assert.match(workbench,/No existe un snapshot confirmado/);
});
// [AUNEA-UAT-PG10-SOURCE-DATA-163] END

// [AUNEA-UAT-PG10-LEDGER-UX-164] START — all source data readable without a wall of values.
test('PG10 audit shows short values and hides long/repeated values in expandable row details',()=>{
  const start=workbench.indexOf('function asisCoverageHtml(');
  const end=workbench.indexOf('\nfunction ',start+10);
  assert.ok(start>=0&&end>start);
  const source=workbench.slice(start,end);
  const fields=[{Field_ID:'DF037',Pregunta_o_etiqueta_ES:'Tiempo activo típico'},
    {Field_ID:'DF011',Pregunta_o_etiqueta_ES:'Proceso'}];
  const rows=[{id:'DF037',label:'Tiempo activo típico',status:'AVAILABLE',filled:true,
    source:{count:3,total:3,owner:'step'},consumers:'Economic; Recommendation'},
    {id:'DF011',label:'Proceso',status:'AVAILABLE',filled:true,source:null,consumers:'Recommendation'}];
  const read=id=>id==='DF037'
    ?'Paso 1: 5 min | Paso 2: 18 min | Paso 3: <no fiable>':'Recepción y registro de facturas';
  const esc=x=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const render=new Function('schema','asisAnalysisSource','asisFieldInventory','canonicalMissingRequired',
    'captureIntegrityIssues','asisAnalysisSnapshot','normalizeArray','esc','currentDiagnosticOutput',
    'unresolvedEngineGates','ENGINE_GATE_CONTRACT','ENGINE_GATE_GUIDE',
    'asisConfirmedDataHtml','asisFieldValueDisplay',
    source+'\nreturn asisCoverageHtml;')(
      {fields},e=>e,()=>[{stage:'S04',title:'Mapa AS-IS',items:rows,filled:2}],
      ()=>[],()=>[],()=>({version:4}),x=>Array.isArray(x)?x:x?[x]:[],esc,()=>null,
      ()=>[],[{key:'test'}],{},()=>'<section>Resumen confirmado</section>',
      f=>read(f.id));
  const html=render({id:'E',confirmedAsIs:true},null);
  assert.match(html,/<details class="asis-field-ledger">/);
  assert.match(html,/<details name="asis-coverage-field-groups">/,'group sections use exclusive accordion');
  assert.match(html,/<details class="asis-ledger-value"><summary>3 registros · Ver valores<\/summary>/);
  assert.match(html,/Paso 1: 5 min \| Paso 2: 18 min/);
  assert.match(html,/&lt;no fiable&gt;/);
  assert.doesNotMatch(html,/<no fiable>|Consumidores:|Economic; Recommendation/);
  assert.match(html,/class="asis-ledger-short-value">Recepción y registro de facturas/);
  assert.match(html,/Resumen confirmado/);
  assert.doesNotMatch(html,/class="asis-ledger-short-value">Paso 1/);
});
// [AUNEA-UAT-PG10-LEDGER-UX-164] END

// [AUNEA-UAT-PG10-ASIS-ECON-165] START — Baseline includes all four server-owned results.
test('PG10 AS-IS backend results present time, pains, economics and risks without solutions',()=>{
  const from=workbench.indexOf('function asisBaselineHtml(');
  const to=workbench.indexOf('\n// ['+'AUNEA-FE-PG10-ASIS-ECON-165] END',from);
  assert.ok(from>=0&&to>from,'baseline body must exist');
  const source=workbench.slice(from,to);
  const output={status:'ANALYZED',process_time_projection:{annual_active_hours:15},
    pain_results:[{pain_id:'P01'}],economic_result:{status:'PARTIAL',current_tool_cost_eur_annual:960},
    risk_result:{status:'PARTIAL'},diagnostic_type:'ASIS_ONLY'};
  let rendered=[];
  const render=new Function('asisAnalysisResult','asisAnalysisSource','esc','asisCoverageHtml',
    'diagnosisProcessBaselineHtml','diagnosisFindingsHtml','diagnosisEconomicsHtml','diagnosisRisksHtml',
    source+'\nreturn asisBaselineHtml;')(
      ()=>output,()=>({processSteps:[]}),x=>String(x),
      ()=>'<div>Datos y fuentes pendientes</div>',
      p=>{rendered.push('time');return 'TEMPORAL-'+p.annual_active_hours;},
      (record,p)=>{rendered.push('pain');return 'PAIN-'+p.length;},
      econ=>{rendered.push('economic');return 'ECON-'+econ.current_tool_cost_eur_annual;},
      risk=>{rendered.push('risk');return 'RISK-'+risk.status;});
  const html=render({id:'E'});
  assert.deepEqual(rendered,['time','pain','economic','risk']);
  for(const expected of ['Línea base temporal','Problemas y evidencias',
    'Línea base económica del proceso','Riesgos y controles','TEMPORAL-15','PAIN-1',
    'ECON-960','RISK-PARTIAL','cobertura del análisis económico es parcial']){
    assert.ok(html.includes(expected),expected);
  }
  assert.doesNotMatch(html,/recommendation|optimal_scenario|quote|one_off_eur/);
  output.economic_result=null;
  assert.match(render({id:'E'}),/No se dispone de una cuantificación económica validada/);
  output.status='INPUT_GAPS';
  assert.match(render({id:'E'}),/Análisis parcial/);
});
test('PG10 AS-IS endpoint is solution-independent and exposes economics',()=>{
  assert.match(workbench,/\/v1\/diagnostic\/asis-analysis/);
  assert.match(workbench,/asisAnalysisKey\(e\)!==key/);
  assert.match(workbench,/diagnosisEconomicsHtml\(economic,record,data\.process_time_projection\)/);
  assert.doesNotMatch(workbench.slice(workbench.indexOf('function asisBaselineHtml(')),
    /data\.recommendation\./);
});
// [AUNEA-UAT-PG10-ASIS-ECON-165] END






test('PG10 findings use canonical Spanish friction labels and show grounded trace',()=>{
  const start=results.indexOf('function diagnosisPainLabel(');
  const end=results.indexOf('\nfunction ',start+10);
  const fn=results.slice(start,end);
  assert.match(fn,/schema\.friction_pain_map/);
  assert.match(fn,/mapped\?\.Label_ES/);
  assert.doesNotMatch(fn,/ref\?\.Pain_Pattern/);
  assert.match(results,/Factores declarados \(no demuestran causa raíz\)/);
  assert.match(results,/Prioridad del cliente/);
  assert.match(results,/No registrada/);
  assert.match(results,/priorityKnown&&prioritySelected/);
  assert.match(results,/Impactos relacionados por pasos compartidos/);
  assert.match(results,/relación contextual, no causal/);
  assert.match(results,/Ver punto de análisis en esta página/);
  assert.match(workbench,/asis-source-step-/);
});
test('PG10 temporal cards keep additional friction labour and declared E2E separate',()=>{
  const start=results.indexOf('function diagnosisProcessBaselineHtml(');
  const end=results.indexOf('\nfunction ',start+10);
  const fn=results.slice(start,end);
  assert.match(fn,/annual_active_hours/);
  assert.match(fn,/annual_friction_additional_hours/);
  assert.match(fn,/annual_total_active_hours/);
  assert.match(fn,/annual_wait_exposure_hours/);
  assert.match(fn,/annual_rework_hours/);
  assert.match(fn,/asisSourceBoundary\(record,'DF026'\)/);
  assert.match(fn,/Comparación numérica orientativa · tiempo de ciclo no conciliado/);
  assert.match(fn,/no horas laborales ni ahorro/);
  assert.match(workbench,/diagnosisProcessBaselineHtml\(data.process_time_projection,record\)/);
  assert.match(results,/diagnosisProcessBaselineHtml\(official.process_time_projection,record\)/);
});

test('PG10 EconomicInput cards distinguish zero, missing and unearned savings',()=>{
  const start=results.indexOf('function diagnosisEconomicsHtml(');
  const end=results.indexOf('\nfunction ',start+10);
  const fn=results.slice(start,end);
  assert.match(fn,/x.annual_active_hours!=null/);
  assert.match(fn,/x.annual_wait_hours!=null/);
  assert.match(fn,/money\(econ\.direct_loss_eur_annual\)/);
  assert.match(fn,/money\(econ\.realized_cash_saving_eur_annual\)/);
  assert.match(fn,/Ahorro de caja ya realizado/);
  assert.match(fn,/No se presupone eliminable/);
  assert.match(fn,/diagnosis-economic-detail/);
  assert.match(fn,/x\.capacity_cost_rate_eur_hour/);
});


// [AUNEA-UAT-PG10-COMPACT-158] START — Source-grounded UAT for one comparator and progressive drilldown.
// Tests the HTML returned by the real PG10 functions, without any backend or persisted mutations.
function pg10CompactRenderers(){
  const begin=workbench.indexOf('const ASIS_CONDITIONAL_DIRECTIONS=');
  const stop=workbench.indexOf('function asisAnalysisSnapshot(',begin);
  assert.ok(begin>=0&&stop>begin);
  const extract=name=>{
    const from=workbench.indexOf('function '+name+'('),to=workbench.indexOf('\nfunction ',from+10);
    assert.ok(from>=0&&to>from,'Function '+name+' is present');
    return workbench.slice(from,to);
  };
  const source=workbench.slice(begin,stop)
    +['asisPointRecords','asisPointReviewHtml','asisPointCardsHtml','asisDirectionCardsHtml'].map(extract).join('\n')
    +'\nreturn {asisPointCardsHtml,asisDirectionCardsHtml};';
  let official=false;
  const renderers=new Function(
    'normalizeArray','labelFrom','esc','attr','asisSourceTime','econDriverLabel','asisAnalysisSource','currentDiagnosticOutput',source
  )(
    v=>Array.isArray(v)?v:v==null?[]:[v],
    (_,v)=>v,
    v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'),
    v=>String(v??'').replaceAll('"','&quot;'),
    v=>v==null?'No consta':v+' min',
    x=>x||'Evento',
    e=>e,
    ()=>official?{input_snapshot_hash:'official'}:null
  );
  return {...renderers,enableOfficial:()=>{official=true}};
}
function levantePg10Fixture(){
  return {
    processSteps:[
      {id:'P1',step_name:'Recibir factura del proveedor',active_time:3,wait_time:0,rework_time:0,inputs:['PDF'],manual_actions:['CHECK']},
      {id:'P2',step_name:'Determinar si procede aprobación',step_type:'ST04',decision_criteria:['THRESHOLD'],exception_path:{destination_step:'P4'},active_time:2,wait_time:0,rework_time:0,manual_actions:['COMPARE']},
      {id:'P3',step_name:'Aprobar factura',step_type:'ST05',active_time:6,wait_time:768,rework_time:0,inputs:['PDF'],manual_actions:['CHECK']},
      {id:'P4',step_name:'Registrar en ERP y archivar expediente',active_time:10,wait_time:0,rework_time:5,inputs:['PDF'],manual_actions:['REKEY']}
    ],
    frictions:[
      {id:'F1',affected_steps:['P4'],client_label:'Reintroducción manual',observable_signal:'5 min ya incluidos',time_attribution:{mode:'INCLUDED'}},
      {id:'F2',affected_steps:['P1','P2'],client_label:'Falta de visibilidad',observable_signal:'10 min adicionales',time_attribution:{mode:'ADDITIONAL'}},
      {id:'F3',affected_steps:['P2','P3'],client_label:'Esperas de aprobación',observable_signal:'2 días ponderados',time_attribution:{mode:'INCLUDED'}}
    ],
    risks:[{step_ids:['P1','P4'],description:'Pérdida de trazabilidad'},{step_ids:['P4'],description:'Errores ERP'}],
    economicInputs:[{step_ids:['P1','P2','P4'],driver_id:'ED14'},{step_ids:['P3'],driver_id:'ED14'},{step_ids:['P4'],driver_id:'ED12'}]
  };
}
test('PG10 renders one compact step card per active source step without repeating three alternatives inside each',()=>{
  const render=pg10CompactRenderers(),html=render.asisPointCardsHtml(levantePg10Fixture());
  assert.equal(html.split('class="asis-opportunity-point"').length-1,4);
  assert.equal(html.split('class="asis-point-review"').length-1,4);
  assert.doesNotMatch(html,/asis-point-alternatives-grid|asis-point-alternative"/);
  assert.match(html,/Reintroducción manual/);
  assert.match(html,/Falta de visibilidad/);
  assert.match(html,/Incluido: no sumar otra vez/);
  assert.match(html,/Adicional: sumar solo una vez al conciliar/);
  assert.match(html,/no implica causa, importe recuperable ni ahorro/);
  assert.match(html,/id="asis-source-step-P4"/);
});
test('PG10 has exactly three global paths grounded in AS-IS and preserves governed scenario actions',()=>{
  const render=pg10CompactRenderers(),record=levantePg10Fixture();
  const pending=render.asisDirectionCardsHtml(record);
  assert.equal(pending.split('class="asis-direction-card"').length-1,3);
  assert.match(pending,/Acciones manuales registradas en:/);
  assert.match(pending,/Documentos o mensajes registrados como entrada en:/);
  assert.match(pending,/Decisiones, excepciones o aprobaciones registradas en:/);
  assert.match(pending,/Disponible tras calcular el diagnóstico oficial/);
  assert.equal(pending.split('disabled title="Primero calcula el diagnóstico oficial"').length-1,3);
  render.enableOfficial();
  const official=render.asisDirectionCardsHtml(record);
  assert.equal(official.split('data-draft-conditional-scenario=').length-1,3);
  assert.doesNotMatch(official,/disabled title="Primero calcula el diagnóstico oficial"/);
  assert.match(official,/Tiempo futuro, ahorro y precio pendientes/);
});
test('PG10 compact hierarchy stays Spanish, responsive and does not duplicate the diagram or stages',()=>{
  const css=fs.readFileSync(path.join(root,'ui-system.css'),'utf8');
  assert.match(css,/\.asis-opportunity-point:target/);
  assert.match(css,/\.asis-point-review-grid/);
  assert.match(css,/\.asis-direction-source/);
  assert.match(css,/@media\(max-width:760px\)/);
  assert.match(results,/5\. Conclusiones y prioridades/);
  assert.match(results,/4\. Diagnóstico calculado/);
  assert.doesNotMatch(results,/<span>Recommendation<\/span>/);
  const start=results.indexOf('function resultsPage(');
  const end=results.indexOf('\nfunction ',start+10);
  const page=results.slice(start,end);
  assert.equal(page.split("auneaUiLegacySection('2. Estado actual y mapa AS-IS'").length-1,1);
  assert.equal(page.split("auneaUiLegacySection('5. Conclusiones y prioridades'").length-1,1);
  assert.equal(page.split("auneaUiLegacySection('6. Revisión y continuación'").length-1,1);
  assert.doesNotMatch(page,/section\('Alternativas de intervención a contrastar'/);
});
// [AUNEA-UAT-PG10-COMPACT-158] END


// [AUNEA-UAT-PG10-REFERENCE-159] START — Reference-card typography regression.
test('PG10 reference cards always separate the value and its supporting explanation',()=>{
  const css=fs.readFileSync(path.join(root,'ui-system.css'),'utf8');
  const pageStart=results.indexOf('const reference=');
  const pageEnd=results.indexOf('const map=diagnosisReadonlyMap(e,record)',pageStart);
  const section=results.slice(pageStart,pageEnd);
  assert.ok(pageStart>=0&&pageEnd>pageStart);
  assert.equal(section.split('class="notice diagnosis-reference-card"').length-1,3);
  assert.equal(section.split('class="diagnosis-reference-value"').length-1,3);
  assert.equal(section.split('class="diagnosis-reference-note"').length-1,3);
  assert.match(section,/asisSourceBoundary\(record,'DF026'\)/);
  assert.match(section,/asisSourceBoundary\(record,'DF025'\)/);
  assert.match(section,/record\.answers\?\.DF086/);
  assert.match(css,/\.diagnosis-reference-card \.diagnosis-reference-note\{/);
  assert.match(css,/display:block;margin:auto 0 0;padding-top:11px/);
  assert.match(css,/\.diagnosis-reference-grid \.diagnosis-reference-card\{/);
  assert.doesNotMatch(section,/<small>No equivale|<small>Sin tiempo futuro/);
});
// [AUNEA-UAT-PG10-REFERENCE-159] END


// [AUNEA-UAT-PG10-MAP-NAV-160] START — Clicking a graph node reveals its owned PG10 analysis.
test('PG10 map nodes open their matching read-only analysis cards and are keyboard accessible',()=>{
  const start=results.indexOf('function bindDiagnosticMapPointNavigation(');
  const end=results.indexOf('\nfunction ',start+10);
  assert.ok(start>=0&&end>start);
  const fn=results.slice(start,end);
  const classes=()=>{
    const set=new Set();
    return {add:x=>set.add(x),remove:x=>set.delete(x),contains:x=>set.has(x)};
  };
  const targetIds=['P1','P2','P3','P4'];
  const targets=Object.fromEntries(targetIds.map(id=>{
    const details={open:false};
    return ['asis-source-step-'+id,{classList:classes(),details,scrolls:0,
      querySelector:q=>q==='.asis-point-review'?details:{textContent:'Paso '+id},
      scrollIntoView(){this.scrolls++;}
    }];
  }));
  const nodes=[...targetIds.map(id=>({dataset:{graphNode:id},classList:classes(),events:{},attrs:{},
    addEventListener(event,fn){this.events[event]=fn},
    setAttribute(k,v){this.attrs[k]=v}
  })),{dataset:{graphNode:'__START__'},classList:classes(),events:{},
    addEventListener(event,fn){this.events[event]=fn},
    setAttribute(k,v){this.attrs[k]=v}
  }];
  const doc={
    getElementById:id=>targets[id]||null,
    querySelectorAll:q=>q==='.process-graph-readonly [data-graph-node]'?nodes:
      q==='.asis-opportunity-point.is-selected'?Object.values(targets).filter(x=>x.classList.contains('is-selected')):[]
  };
  const bind=new Function('state','document',fn+'\nreturn bindDiagnosticMapPointNavigation;')({activePage:'resultados'},doc);
  bind();
  assert.equal(nodes.slice(0,4).filter(n=>n.attrs.role==='button'&&n.attrs.tabindex==='0').length,4);
  assert.equal(Object.keys(nodes[4].events).length,0,'start boundary is not actionable');
  nodes[0].events.click();
  assert.equal(targets['asis-source-step-P1'].details.open,true);
  assert.equal(targets['asis-source-step-P1'].scrolls,1);
  let prevented=false;
  nodes[3].events.keydown({key:'Enter',preventDefault(){prevented=true;}});
  assert.equal(prevented,true);
  assert.equal(targets['asis-source-step-P4'].details.open,true);
  assert.equal(targets['asis-source-step-P4'].classList.contains('is-selected'),true);
  assert.equal(targets['asis-source-step-P1'].classList.contains('is-selected'),false);
  assert.match(results,/bindDiagnosticMapPointNavigation\(\);/);
  const css=fs.readFileSync(path.join(root,'ui-system.css'),'utf8');
  assert.match(css,/\.diagnosis-map-selectable:focus-visible/);
});
test('PG10 map click handler does not alter confirmed process records or call an editor',()=>{
  const start=results.indexOf('function bindDiagnosticMapPointNavigation(');
  const end=results.indexOf('\nfunction ',start+10);
  const fn=results.slice(start,end);
  assert.doesNotMatch(fn,/markDirty|save|mutation|data-edit-step|render\(/);
  assert.match(fn,/\.asis-point-review/);
  assert.match(fn,/scrollIntoView/);
});
// [AUNEA-UAT-PG10-MAP-NAV-160] END


// [AUNEA-UAT-PG10-ANALYSIS-UX-166] START — Readability, risk source, economy and traceability.
test('PG10 shows unique problem facts once, with shared risks and economics in traceability',()=>{
  const source=results.slice(results.indexOf('function diagnosisFindingsHtml('),results.indexOf('function diagnosisProcessBaselineHtml('));
  const primary=source.slice(source.indexOf('<div class="diagnosis-trace-grid">'),source.indexOf('<details class="diagnosis-source-review">'));
  assert.doesNotMatch(primary,/Riesgos en los mismos pasos|Impacto relacionado|No consta una prioridad confirmada/);
  assert.match(source,/Riesgos en esos pasos/);
  assert.match(source,/Impactos relacionados por pasos compartidos/);
  assert.match(source,/relación contextual, no causal/);
  assert.match(source,/distinctCauses/);
  assert.doesNotMatch(source,/class="code internal-only"/);
});
test('PG10 compact economics preserves original source entries and does not present zero as a cash saving',()=>{
  const start=results.indexOf('function diagnosisEconomicsHtml(');
  const end=results.indexOf('function diagnosisRisksHtml(',start);
  const fn=new Function('num','eur','esc','engineLabel','evidenceTypeBackend','econDriverLabel','labelFrom',
    results.slice(start,end)+'\nreturn diagnosisEconomicsHtml;')(
      n=>Number(n).toLocaleString('es-ES'),n=>Number(n).toLocaleString('es-ES')+' €',
      v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;'),
      ()=> 'Hipótesis', x=>x,
      x=>x==='ED12'?'Coste de herramientas':'Coste de capacidad',
      (_,x)=>x
    );
  const html=fn({annual_active_hours:0,annual_wait_hours:0,capacity_value_eur_annual:0,
      current_tool_cost_eur_annual:960,direct_loss_eur_annual:0,realized_cash_saving_eur_annual:0},
    {economicInputs:[
      {driver_id:'ED14',role_or_resource:'ADMIN',capacity_cost_rate_eur_hour:32,evidence_type:'EV04'},
      {driver_id:'ED14',role_or_resource:'MANAGER',capacity_cost_rate_eur_hour:40,evidence_type:'EV04'},
      {driver_id:'ED12',current_tool_cost_eur_annual:960,evidence_type:'EV04'}
    ]});
  assert.match(html,/Valoración laboral incompleta/);
  assert.match(html,/960 €\/año/);
  assert.match(html,/Sin importe acreditado/);
  assert.match(html,/Consultar cálculos, pasos y fuentes \(3 registros\)/);
  assert.equal((html.match(/<details class="diagnosis-economic-detail">/g)||[]).length,1);
  assert.match(html,/Registros económicos originales/);
  assert.match(html,/Administración/);
  assert.match(html,/Dirección \/ responsable/);
  assert.ok(html.includes('32 €/hora de capacidad'));
  assert.ok(html.includes('40 €/hora de capacidad'));
  assert.match(html,/No hay pérdidas directas ni ahorros de caja positivos acreditados/);
  assert.doesNotMatch(html,/ahorro garantizado|Valor anual del trabajo dedicado al proceso/);
  assert.equal((html.match(/<li>/g)||[]).length,3);
});
test('PG10 risk results remain grounded without displaying raw English rationale',()=>{
  const s=results.slice(results.indexOf('function diagnosisRisksHtml('),results.indexOf('function diagnosisRecommendationHtml('));
  const fn=new Function('esc','engineLabel','normalizeArray','diagnosisStepName','labelFrom',
    s+'\nreturn diagnosisRisksHtml;')(
      x=>String(x),(_field,x)=>({R3:'Riesgo crítico',CONTROL_GAP:'Brecha de control'})[x]||x,
      x=>Array.isArray(x)?x:[],(_,id)=>id==='P4'?'Registrar en ERP':id,()=> 'Riesgo'
    );
  const html=fn({inherent_level:'R3',residual_level:'R3',status:'CONTROL_GAP',
    rationale:'Highest contextual risk=R3; controls_present=False. Canonical inputs used=IN-K-01'},
    {risks:[{description:'Error de registro',step_ids:['P4'],likelihood_1_5:3,impact_1_5:4,controls_present:false}]});
  assert.match(html,/Riesgo crítico/);
  assert.match(html,/Brecha de control/);
  assert.match(html,/1 sin controles registrados/);
  assert.match(html,/Error de registro/);
  assert.doesNotMatch(html,/Highest contextual risk|controls_present|Canonical inputs|IN-K-01/);
});
// [AUNEA-UAT-PG10-ANALYSIS-UX-166] END

// [AUNEA-UAT-PG10-WORKSPACE-167] START — Stable layout, source-only synthesis and preserved review actions.
test('PG10 uses exactly six sections in one stable rendering path with no recommendation cards',()=>{
  const start=results.indexOf('function resultsPage('),end=results.indexOf('\n// ['+'AUNEA-FE-PG10-WORKSPACE-167] END',start);
  assert.ok(start>=0&&end>start);
  const page=results.slice(start,end);
  const sections=['Resumen del estudio','Estado actual y mapa AS-IS','Integridad de datos y gaps',
    'Diagnóstico calculado','Conclusiones y prioridades','Revisión y continuación'];
  sections.forEach((name,i)=>assert.equal(page.split("auneaUiLegacySection('"+(i+1)+'. '+name+"'").length-1,1,name));
  assert.equal((page.match(/auneaUiLegacySection\('/g)||[]).length,6);
  assert.doesNotMatch(page,/section\('Recomendación preliminar'|section\('Alternativas de intervención a contrastar'/);
  assert.match(page,/const official=currentDiagnosticOutput\(e\)/);
  assert.match(page,/if\(!hasConfirmedEngagementSnapshot\(e\)\) return pageTop/);
  assert.match(page,/recommendationReady/);
  assert.match(page,/asisCoverageHtml\(e,official/);
  assert.match(page,/asisBaselineHtml\(e\)/);
  assert.match(page,/diagnosisFindingsHtml\(record,official\.pain_results/);
  assert.match(page,/pg10SynthesisHtml\(record,data\)/);
  assert.match(page,/pg10ReviewHtml\(e,official,asis/);
  assert.match(page,/pg10-critical-points/);
});
test('PG10 shared trace excludes historical economic and risk records from active findings',()=>{
  const from=results.indexOf('function diagnosisTrace(');
  const to=results.indexOf('function diagnosisReadonlyMap(',from);
  const trace=new Function('diagnosisLinkedFrictions','normalizeArray',
    results.slice(from,to)+'\nreturn diagnosisTrace;')(
      ()=>[{id:'F1',affected_steps:['P1']}],
      x=>Array.isArray(x)?x:x==null?[]:[x]);
  const record={economicInputs:[
    {id:'E1',step_ids:['P1'],status:'ACTIVE'},
    {id:'E2',step_ids:['P1'],status:'SUPERSEDED'},
    {id:'E3',step_ids:['P2'],status:'ACTIVE'}
  ],risks:[
    {id:'R1',step_ids:['P1'],status:'ACTIVE'},
    {id:'R2',step_ids:['P1'],status:'SUPERSEDED'},
    {id:'R3',step_ids:['P2'],status:'ACTIVE'}
  ]};
  const read=trace(record,{pain_id:'PAIN1'});
  assert.deepEqual(read.stepIds,['P1']);
  assert.deepEqual(read.economics.map(x=>x.id),['E1']);
  assert.deepEqual(read.risks.map(x=>x.id),['R1']);
  assert.equal(record.economicInputs.length,3,'read only: original sources remain intact');
});
test('PG10 synthesis reads the backend projection without inventing rankings, causal savings or priorities',()=>{
  const start=results.indexOf('function pg10SynthesisHtml(');
  const end=results.indexOf('\nfunction pg10ReviewHtml(',start);
  assert.ok(start>=0&&end>start);
  const fn=new Function('normalizeArray','diagnosisTrace','diagnosisStepName','diagnosisPainLabel',
    'engineLabel','esc','labelFrom','evidenceTypeBackend','num','attr',
    sharedNoticeSource+'\n'+results.slice(start,end)+'\nreturn pg10SynthesisHtml;')(
      v=>Array.isArray(v)?v:v==null?[]:[v],
      (_record,p)=>({
        frictions:[{id:p.frictionId,friction_type:'FT1',observable_signal:'Seguimiento manual',
          evidence_type:'HYPOTHESIS',client_label:p.pain_id==='P02'?'Duplicación de captura':'Falta de visibilidad'}],
        stepIds:[p.stepId],risks:[{description:'Riesgo registrado en ese paso'}]
      }),
      (_record,id)=>id==='S1'?'Registrar factura':'Aprobar factura',
      id=>id==='P02'?'Reintroducción manual':'Espera de aprobación',
      (_kind,v)=>v==='HIGH'?'Alta':v==='LOW'?'Baja':v==='CONFIRMED'?'Confirmado':v==='INDICATED'?'Indicado':v,
      s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;'),
      (_,v)=>v, x=>x, n=>String(n).replace('.',','),x=>String(x)
    );
  const data={status:'ANALYZED',pain_results:[
    {pain_id:'P02',frictionId:'F1',stepId:'S1',confidence:'LOW',state:'CONFIRMED'},
    {pain_id:'P03',frictionId:'F2',stepId:'S2',confidence:'HIGH',state:'INDICATED'}
  ],process_time_projection:{
    additional_friction_breakdown:[{friction_id:'F2',mode:'ADDITIONAL',annual_additional_hours:12}],
    step_breakdown:[{step_id:'S2',annual_wait_exposure_hours:450,annual_rework_hours:0},
      {step_id:'S1',annual_wait_exposure_hours:0,annual_rework_hours:5}]
  }};
  const html=fn({answers:{DF096:['F2']}},data);
  assert.match(html,/Reintroducción manual/);
  assert.match(html,/Espera de aprobación/);
  assert.equal((html.match(/Prioridad señalada por el cliente/g)||[]).length,1);
  assert.match(html,/12 h\/año/);
  assert.match(html,/450 h\/año/);
  assert.match(html,/5 h\/año/);
  assert.match(html,/Exposición contextual, no atribuida como causa exclusiva/);
  assert.match(html,/Ya incluido en el diagnóstico económico; no es un ahorro/);
  assert.match(html,/Calidad de evidencia/);
  assert.match(html,/Riesgos en los mismos pasos/);
  assert.match(html,/Relación contextual, no causal/);
  assert.match(html,/Contrastar el mecanismo observado/);
  assert.match(html,/Estos hallazgos no constituyen un ranking/);
  assert.match(html,/no deben sumarse entre tarjetas/);
  assert.match(html,/El diseño del TO-BE/);
  assert.doesNotMatch(html,/Prioridad analítica: (Alta|Baja)|Ahorro anual generado|tiempo futuro calculado/);
  assert.match(html,/class="pg10-conclusion-source"/);
  assert.match(fn({answers:{DF096:[]}},data),/El cliente no ha señalado prioridades/);
  assert.match(fn({answers:{}},null),/Todavía no existe un análisis/);
  // Projection missing is not zero: no number, no invented year value.
  const noTime=fn({answers:{}},{status:'ANALYZED',pain_results:data.pain_results});
  assert.match(noTime,/Impacto específico no cuantificado/);
  assert.doesNotMatch(noTime,/12 h\/año|450 h\/año/);
  const withExcluded=fn({answers:{}},{status:'ANALYZED',
    pain_results:[
      {pain_id:'P02',frictionId:'F1',stepId:'S1',confidence:'LOW',state:'NOT_DETECTED'},
      {pain_id:'P03',frictionId:'F2',stepId:'S2',confidence:'LOW',state:'INSUFFICIENT_EVIDENCE'}
    ]});
  assert.doesNotMatch(withExcluded,/Reintroducción manual|Espera de aprobación/);
  assert.match(withExcluded,/No hay hallazgos confirmados o indicados/);
  assert.match(withExcluded,/1 señal sin evidencia suficiente/);
});
test('PG10 review distinguishes preliminary PG11 from official design and never double-approves',()=>{
  const a=results.indexOf('function pg10ReviewHtml('),b=results.indexOf('\nfunction resultsPage(',a);
  assert.ok(a>=0&&b>a);
  const renderer=fs.readFileSync(path.join(root,'ui/renderer.js'),'utf8');
  const sharedDisclosure=renderer.match(/\/\/ \[AUNEA-FE-GLOBAL-DISCLOSURE-450\] START[\s\S]*?\/\/ \[AUNEA-FE-GLOBAL-DISCLOSURE-450\] END/)?.[0];
  assert.ok(sharedDisclosure,'Actual shared disclosure builder is available');
  const fn=new Function('esc','attr','diagnosisEngineDecisionTraceHtml',
    sharedDisclosure+'\n'+sharedNoticeSource+'\n'+results.slice(a,b)+'\nreturn pg10ReviewHtml;')(
      v=>String(v),v=>String(v),()=>'<p>Decisión técnica registrada</p>');
  const pending=fn({},null,{status:'ANALYZED'},[],[{},{}],{status:'OBSOLETE'},false);
  assert.match(pending,/id="reviewEngineGates"/);
  assert.doesNotMatch(pending,/id="checkRecommendationReadiness"/);
  assert.match(pending,/<button class="btn btn-primary" id="reviewEngineGates">Revisar las cinco decisiones técnicas<\/button>/);
  assert.equal((pending.match(/id="reviewEngineGates"/g)||[]).length,1);
  assert.doesNotMatch(pending,/id="runDiag"/);
  assert.match(pending,/id="pg10RecommendationStatus"/);
  assert.match(pending,/id="pg10OpenAsisSources"/);
  assert.match(pending,/Primero revisa y confirma las decisiones técnicas/);
  assert.match(pending,/data-page="tobe"/);
  assert.match(pending,/Consultar fuentes AS-IS/);
  assert.match(pending,/resultado oficial anterior no vigente/);
  assert.match(pending,/Consultar TO-BE preliminar/);
  assert.match(pending,/No crea ni aprueba el proceso futuro, y no calcula ahorros/);
  assert.equal((pending.match(/btn btn-primary/g)||[]).length,1);
  assert.doesNotMatch(pending,/id="confirmDiagnosis"|id="approveDiagnosis"/);
  assert.match(pending,/Ver condiciones para generar la recomendación/);
  assert.match(pending,/Consultar fuentes y opciones de revisión/);
  assert.equal((pending.match(/data-page="tobe"/g)||[]).length,1);
  const capturePending=fn({},null,{status:'INPUT_GAPS'},['DF017'],[{},{}],{status:'CURRENT'},false);
  assert.match(capturePending,/<button class="btn btn-primary" id="pg10OpenAsisSources">Revisar los datos obligatorios del AS-IS<\/button>/);
  assert.equal((capturePending.match(/id="pg10OpenAsisSources"/g)||[]).length,1);
  assert.equal((capturePending.match(/id="reviewEngineGates"/g)||[]).length,1);
  assert.equal((capturePending.match(/btn btn-primary/g)||[]).length,1);
  const ready=fn({},null,{status:'ANALYZED'},[],[],{status:'CURRENT'},true);
  assert.match(ready,/Calcular recomendación oficial/);
  assert.match(ready,/id="runDiag"/);
  assert.doesNotMatch(ready,/id="checkRecommendationReadiness"/);
  assert.equal((ready.match(/id="reviewEngineGates"/g)||[]).length,1);
  assert.equal((ready.match(/btn btn-primary/g)||[]).length,1);
  const official=fn({}, {pain_results:[]},{status:'ANALYZED'},[],[],{status:'CURRENT'},true);
  assert.match(official,/Continuar al diseño TO-BE/);
  assert.match(official,/Decisión técnica registrada/);
  assert.equal((official.match(/btn btn-primary/g)||[]).length,1);
  assert.equal((official.match(/data-page="tobe"/g)||[]).length,1);
  assert.doesNotMatch(official,/id="checkRecommendationReadiness"/);
  assert.doesNotMatch(official,/Consultar TO-BE preliminar/);
  assert.equal((official.match(/id="reviewEngineGates"/g)||[]).length,1);
});
test('PG11 preliminary view states its purpose, remains read-only and routes back to PG10',()=>{
  const start=results.indexOf("function tobePage()"),
    end=results.indexOf("// [AUNEA-FE-PG11-WORKSPACE-205] END",start);
  assert.ok(start>0&&end>start);
  const source=results.slice(start,end);
  assert.match(source,/TO-BE preliminar/);
  assert.match(source,/Para qué sirve esta vista/);
  assert.match(source,/Qué puedes hacer ahora/);
  assert.match(source,/Qué falta para diseñar/);
  assert.match(source,/Qué no sucede aquí/);
  assert.match(source,/no se crea ni aprueba un TO-BE/);
  assert.match(source,/no se calculan ahorros o precios futuros/);
  assert.match(source,/Volver a revisión del AS-IS/);
  assert.match(source,/data-page="resultados"/);
  assert.match(source,/cinco decisiones técnicas internas/);
  assert.match(source,/recomendación oficial vigente/);
  const startPreliminary=source.indexOf('if(!currentDiagnosticOutput(e))');
  const endPreliminary=source.indexOf('if(!p)return pageTop',startPreliminary);
  assert.ok(startPreliminary>0&&endPreliminary>startPreliminary,
    'the optional version-recovery screen precedes the read-only PG10 gate');
  const preliminary=source.slice(startPreliminary,endPreliminary);
  assert.doesNotMatch(preliminary,/id="createTobeDraft"|advanceTobeStatus\(/);
});
test('PG10 AS-IS source navigation returns to exactly the prior review position without mutating Engagement',()=>{
  const stateJs=fs.readFileSync(path.join(root,'core/state.js'),'utf8');
  const processJs=fs.readFileSync(path.join(root,'domain/process.js'),'utf8');
  const shellJs=fs.readFileSync(path.join(root,'ui/shell.js'),'utf8');
  const start=stateJs.indexOf('let __pg10SourceOrigin=null;'),end=stateJs.indexOf('// ['+'AUNEA-FE-PG10-SOURCE-RETURN-178] END',start);
  assert.ok(start>=0&&end>start);
  assert.match(processJs,/id="returnFromAsisToPg10"/);
  assert.match(results,/id="pg10OpenAsisSources"/);
  assert.match(results,/id="pg10-review-section"/);
  assert.match(shellJs,/pg10OpenAsisSources.*openPg10Sources/);
  assert.match(shellJs,/returnFromAsisToPg10.*returnFromAsisToPg10/);
  assert.match(shellJs,/reviewEngineGates/);
  const e={id:'E-TEST',confirmedAsIs:true,answers:{DF026:250}};
  const snapshots=JSON.stringify(e),calls=[];
  let currentPage='resultados';
  const navState={activePage:'resultados'};
  const support={open:true};
  const api=new Function('currentEng','setPage','window','document','state',
    stateJs.slice(start,end)+'\nreturn {openPg10Sources,canReturnToPg10FromAsis,returnFromAsisToPg10};')(
    ()=>e,page=>{currentPage=page;calls.push(page);navState.activePage=page},
    {scrollY:763,scrollTo:(x,y)=>calls.push(['scroll',x,y])},
    {getElementById:()=>({scrollIntoView:()=>calls.push('fallback')}),querySelector:()=>support},
    navState
  );
  api.openPg10Sources();
  support.open=false;
  assert.equal(currentPage,'proceso');
  assert.equal(api.canReturnToPg10FromAsis(e),true);
  api.returnFromAsisToPg10();
  assert.equal(currentPage,'resultados');
  assert.deepEqual(calls,['proceso','resultados',['scroll',0,763]]);
  assert.equal(support.open,true,'the source/review controls remain expanded on return');
  assert.equal(api.canReturnToPg10FromAsis(e),false);
  assert.equal(JSON.stringify(e),snapshots,'source lookup never edits confirmed input');
});
test('PG10 requirements stay informational and the primary decision action keeps the existing review handler',()=>{
  const shellJs=fs.readFileSync(path.join(root,'ui/shell.js'),'utf8');
  assert.match(shellJs,/reviewEngineGates.*openEngineGateReview/);
  const source=results.slice(results.indexOf('function pg10ReviewHtml('),results.indexOf('\nfunction resultsPage('));
  assert.match(source,/Ver condiciones para generar la recomendación/);
  assert.match(source,/id="pg10RecommendationStatus"/);
  assert.match(source,/id="reviewEngineGates"/);
  assert.match(source,/class="btn btn-primary" id="reviewEngineGates"/);
  assert.doesNotMatch(source,/id="checkRecommendationReadiness"/);
  assert.match(source,/id="pg10OpenAsisSources"/);
  assert.match(source,/data-page="tobe"/);
  assert.doesNotMatch(source,/function\s+runDiagnosis\s*\(/);
});
test('PG10 collapsed map source cards open from map and finding navigation',()=>{
  const start=results.indexOf('function bindDiagnosticMapPointNavigation('),end=results.indexOf('\nfunction ',start+10);
  const source=results.slice(start,end);
  assert.match(source,/closest\?\.\('\.pg10-critical-points'\)/);
  assert.match(source,/if\(parent\)parent\.open=true/);
  assert.match(source,/\.diagnosis-finding a\[href/);
  assert.match(source,/\.pg10-conclusion-source\[href/);
});
// [AUNEA-UAT-PG10-WORKSPACE-167] END

// [AUNEA-UAT-PG10-DIAGNOSTIC-ACTION-168] START
test('PG10 analysis action has a visible gap below the informational notice',()=>{
  const css=fs.readFileSync(path.join(root,'ui-system.css'),'utf8');
  const from=workbench.indexOf('function asisBaselineHtml(');
  const body=workbench.slice(from,workbench.indexOf('// ['+'AUNEA-FE-PG10-ASIS-ECON-165] END',from));
  assert.match(body,/class="notice info"/);
  assert.match(body,/id="analyzeAsisOnly"/);
  assert.ok(css.includes('#analyzeAsisOnly{margin-top:16px;}'));
});
// [AUNEA-UAT-PG10-DIAGNOSTIC-ACTION-168] END


// [AUNEA-UAT-PG10-TIME-169] START — Temporal walkthrough is source-linked and doesn't recompute annual metrics.
test('PG10 displays the step-linked timeline using backend-owned annual contributions',()=>{
  const from=results.indexOf('function diagnosisProcessStepTimelineHtml(');
  const end=results.indexOf('// ['+'AUNEA-FE-PG10-STEP-TIMELINE-169] END',from);
  assert.ok(from>=0&&end>from);
  const fn=new Function('num','esc','attr',results.slice(from,end)+'\nreturn diagnosisProcessStepTimelineHtml;')(
    x=>Number(x).toLocaleString('es-ES',{maximumFractionDigits:2}),
    x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'),
    x=>String(x).replaceAll('"','&quot;'));
  const record={
    processSteps:[
      {id:'P1',step_name:'Recibir factura',active_time:3,wait_time:0,rework_time:0,applies_to:{mode:'ALL'}},
      {id:'P2',step_name:'Aprobar factura',active_time:6,wait_time:240,rework_time:0,
        applies_to:{mode:'PERCENT',value:25}},
      {id:'P3',step_name:'Registrar en ERP',active_time:10,wait_time:0,rework_time:5},
      {id:'OLD',step_name:'Retirado',status:'SUPERSEDED',active_time:500}
    ],
    frictions:[{id:'F2',client_label:'Falta de visibilidad',time_attribution:{step_id:'P3'}}]
  };
  const projection={
    step_breakdown:[
      {step_id:'P1',annual_active_hours:72,annual_wait_exposure_hours:0,annual_rework_hours:0},
      {step_id:'P2',annual_active_hours:36,annual_wait_exposure_hours:1440,annual_rework_hours:0,
        applies_to:{mode:'PERCENT',value:25}},
      {step_id:'P3',annual_active_hours:240,annual_wait_exposure_hours:0,annual_rework_hours:24}
    ],
    additional_friction_breakdown:[{friction_id:'F2',owner_step_id:'P3',minutes_per_event:10,annual_additional_hours:72}]
  };
  const html=fn(projection,record);
  assert.equal((html.match(/class="pg10-time-step"/g)||[]).length,3);
  assert.match(html,/Recibir factura/);
  assert.match(html,/Aprobar factura/);
  assert.match(html,/25 % de los casos/);
  assert.match(html,/240 min/);
  assert.match(html,/(?:1[.]?440) h\/año/);
  assert.match(html,/Falta de visibilidad/);
  assert.match(html,/72 h\/año/);
  assert.match(html,/href="#asis-source-step-P2"/);
  assert.match(html,/no una escala cronológica/);
  assert.match(html,/El recorrido indica orden y bifurcaciones/);
  assert.doesNotMatch(html,/Retirado|href="#asis-source-step-OLD"/);
  const old=fn({},record);
  assert.match(old,/Desglose anual por paso no disponible/);
  assert.doesNotMatch(old,/NaN|undefined h\/año/);
});
test('PG10 temporal UI is linked to source cards and annualization stays server-owned',()=>{
  const a=results.indexOf('function diagnosisProcessStepTimelineHtml(');
  const b=results.indexOf('// ['+'AUNEA-FE-PG10-STEP-TIMELINE-169] END',a);
  const source=results.slice(a,b);
  assert.match(source,/annual_active_hours/);
  assert.match(source,/additional_friction_breakdown/);
  assert.doesNotMatch(source,/annual_cases\s*\*|annual_active_hours\s*=|annual_wait_exposure_hours\s*=/);
  assert.match(results,/diagnosisProcessStepTimelineHtml\(p,record\)/);
  assert.match(results,/\.pg10-time-source\[href/);
  const css=fs.readFileSync(path.join(root,'ui-system.css'),'utf8');
  assert.match(css,/\.pg10-time-route\{/);
  assert.match(css,/\.pg10-time-step:not\(:last-child\):after/);
  assert.match(css,/@media\(max-width:650px\)/);
});
// [AUNEA-UAT-PG10-TIME-169] END


// [AUNEA-UAT-PG10-TEMPORAL-ROUTES-170] START — Canonical routing, frequency and compact totals.
test('PG10 temporal route renders the real yes/no decision and rejoin without inventing route percentages',()=>{
  const all=results.slice(results.indexOf('function diagnosisProcessStepTimelineHtml('),
    results.indexOf('// ['+'AUNEA-FE-PG10-STEP-TIMELINE-169] END'));
  const process=fs.readFileSync(path.join(root,'domain/process.js'),'utf8');
  const from=process.indexOf('function processBranchStructure(');
  const to=process.indexOf('// ['+'AUNEA-FE-PROC-BRANCH-075] END',from);
  assert.ok(from>=0&&to>from);
  const actualBranch=new Function('processDecisionStep','normalizeArray',process.slice(from,to)+
    '\nreturn processBranchStructure;')(
      step=>step._ui?.has_decision===true,
      x=>Array.isArray(x)?x:[]);
  const htmlFn=new Function('num','esc','attr','processBranchStructure',all+
    '\nreturn diagnosisProcessStepTimelineHtml;')(
      n=>Number(n).toLocaleString('es-ES',{maximumFractionDigits:2}),
      s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'),
      s=>String(s).replace(/"/g,'&quot;'),
      actualBranch
    );
  const record={processSteps:[
    {id:'P1',step_name:'Recibir factura',normal_next_step:'P2',active_time:3,wait_time:0,rework_time:0},
    {id:'P2',step_name:'Determinar aprobación',_ui:{has_decision:true},normal_next_step:'P3',
      exception_path:{destination_step:'P4'},active_time:2,wait_time:0,rework_time:0},
    {id:'P3',step_name:'Aprobar factura',normal_next_step:'P4',active_time:6,wait_time:768,rework_time:0,
      applies_to:{mode:'PERCENT',value:30}},
    {id:'P4',step_name:'Registrar en ERP',normal_next_step:'__END__',active_time:10,wait_time:0,rework_time:5,
      error_rate:{mode:'percent',value:8}}
  ],frictions:[{id:'F2',client_label:'Seguimiento manual'},
    {id:'F3',client_label:'Esperas por aprobación',affected_steps:['P3']}]};
  const proj={step_breakdown:record.processSteps.map(s=>({step_id:s.id,annual_active_hours:100,
    annual_wait_exposure_hours:s.id==='P3'?5529.6:0,
    annual_rework_hours:s.id==='P4'?9.6:0,
    applies_to:s.applies_to||{mode:'ALL'},error_rate:s.error_rate})),
    additional_friction_breakdown:[{friction_id:'F2',owner_step_id:'P4',
      minutes_per_event:10,frequency:{mode:'percent',value:30,period:'case'},
      annual_additional_hours:72}]};
  const html=htmlFn(proj,record);
  assert.match(html,/Bifurcaciones del proceso confirmado/);
  assert.match(html,/Decisión: Determinar aprobación/);
  assert.match(html,/Sí<\/strong><span>Aprobar factura → Registrar en ERP/);
  assert.match(html,/No<\/strong><span>Registrar en ERP/);
  assert.match(html,/pg10-time-route-branched/);
  assert.equal((html.match(/class="pg10-time-step"/g)||[]).length,4);
  assert.equal((html.match(/href="#asis-source-step-P4"/g)||[]).length,1);
  assert.match(html,/30 % de los casos/);
  assert.match(html,/768 min/);
  assert.match(html,/Fricciones relacionadas con este paso: Esperas por aprobación/);
  assert.match(html,/Relación contextual, sin duplicar la espera/);
  assert.match(html,/5\.?529,6 h\/año/);
  assert.match(html,/Frecuencia de retrabajo: 8 % de las ejecuciones de este paso/);
  assert.match(html,/Frecuencia: 30 % de los casos/);
  assert.match(html,/72 h\/año/);
  assert.doesNotMatch(html,/70 %|Tiempo total del proceso: 768/);
});
test('PG10 shows four primary annual metrics while preserving the four secondary values on demand',()=>{
  const from=results.indexOf('function diagnosisProcessBaselineHtml(');
  const to=results.indexOf('// ['+'AUNEA-FE-PG10-ANALYSIS-UX-166] START',from);
  assert.ok(from>=0&&to>from);
  const fn=new Function('num','esc','asisSourceBoundary','diagnosisProcessStepTimelineHtml',
    results.slice(from,to)+'\nreturn diagnosisProcessBaselineHtml;')(
    n=>Number(n).toLocaleString('es-ES',{maximumFractionDigits:2}),
    x=>String(x),()=> '250 min',()=> '<section>Recorrido temporal</section>');
  const result=fn({
    annual_cases:1440,annual_active_hours:403.2,annual_friction_additional_hours:72,
    annual_total_active_hours:475.2,annual_wait_exposure_hours:5529.6,
    annual_rework_hours:9.6,status:'CALCULATED',gaps:[]},{});
  const visible=result.slice(0,result.indexOf('<details class="pg10-time-summary-detail">'));
  const detail=result.slice(result.indexOf('<details class="pg10-time-summary-detail">'));
  assert.equal((visible.match(/class="notice pg10-time-summary-card"/g)||[]).length,4);
  assert.equal((detail.match(/class="notice pg10-time-summary-card"/g)||[]).length,4);
  for(const literal of ['1440','475,2 h/año','5529,6 caso-horas/año','9,6 h/año'])
    assert.ok(visible.replace(/(?<=\d)\.(?=\d{3}(?:[,\s]|$))/g,'').includes(literal),literal);
  for(const literal of ['403,2 h/año','72 h/año','250 min','Componentes calculados'])
    assert.ok(detail.includes(literal),literal);
  assert.match(result,/Comparación numérica no disponible/);
  assert.doesNotMatch(result,/ahorro acreditado de 475/);
});
// [AUNEA-UAT-PG10-TEMPORAL-ROUTES-170] END


// [AUNEA-UAT-PG10-TEMPORAL-EXPLANATIONS-171] START — Coherence, source overlap, trace and risk.
test('PG10 renders numeric consistency without claiming elapsed reconciliation',()=>{
  const from=results.indexOf('function diagnosisProcessBaselineHtml(');
  const to=results.indexOf('// ['+'AUNEA-FE-PG10-ANALYSIS-UX-166] START',from);
  const source=results.slice(from,to);
  const build=new Function('num','esc','asisSourceBoundary','diagnosisProcessStepTimelineHtml',
    source+'\nreturn diagnosisProcessBaselineHtml;')(
      n=>Number(n).toLocaleString('es-ES',{maximumFractionDigits:2}),String,
      ()=> '250 min',()=>'<p>Ruta temporal</p>');
  const base={annual_cases:1440,annual_active_hours:403.2,
    annual_total_active_hours:475.2,annual_wait_exposure_hours:5529.6,
    annual_rework_hours:9.6,annual_friction_additional_hours:72,status:'CALCULATED',gaps:[],
    numeric_comparison:{status:'WITHIN_REVIEW_THRESHOLD',declared_minutes:250,
      component_minutes:250.6,difference_minutes:0.6,difference_percent:0.24,
      review_threshold_percent:25,elapsed_reconciled:false}};
  const record={frictions:[{id:'F1',client_label:'Reintroducción manual',
      active_time_loss:{value:5},time_attribution:{mode:'INCLUDED',step_id:'P4'}}],
    processSteps:[{id:'P4',step_name:'Registrar en ERP',rework_time:5}]};
  const html=build(base,record);
  assert.match(html,/Comparación numérica orientativa · tiempo de ciclo no conciliado/);
  assert.match(html,/250,6 min/);
  assert.match(html,/0,6 min/);
  assert.match(html,/0,24 %/);
  assert.match(html,/la proximidad de cifras no acredita el tiempo end-to-end/);
  assert.match(html,/Comprobación de posibles actividades coincidentes/);
  assert.match(html,/No se suma dos veces la fricción incluida/);
  assert.doesNotMatch(html,/Tiempo transcurrido confirmado|Ahorro demostrado/);
  const incomplete=build({...base,numeric_comparison:{status:'UNAVAILABLE'}},record);
  assert.match(incomplete,/Comparación numérica no disponible/);
});
test('PG10 shows source factors without asserting root cause; hides technical evidence by default',()=>{
  const fn=results.slice(results.indexOf('function diagnosisFindingsHtml('),
    results.indexOf('// ['+'AUNEA-FE-PG10-STEP-TIMELINE-169] START'));
  assert.match(fn,/Factores declarados \(no demuestran causa raíz\)/);
  assert.match(fn,/No se ha acreditado una causa distinta/);
  assert.match(fn,/pg10-technical-trace/);
  assert.match(fn,/evidenceTypeBackend\(f.evidence_type\)/);
  assert.doesNotMatch(fn,/f.id\|\|'Sin identificador'/);
});
test('PG10 explains monetary limits and risk triggers with existing source attributes',()=>{
  const econ=results.slice(results.indexOf('function diagnosisEconomicsHtml('),
    results.indexOf('function diagnosisRisksHtml('));
  assert.match(econ,/tarifas registradas/);
  const risk=results.slice(results.indexOf('function diagnosisRisksHtml('),
    results.indexOf('// ['+'AUNEA-FE-PG10-ANALYSIS-UX-166] END'));
  assert.match(risk,/r\.critical_trigger===true/);
  assert.match(risk,/r\.sensitive_or_high_impact===true/);
  assert.match(risk,/No constan controles que permitan justificar una reducción/);
  assert.match(risk,/Factores registrados para la valoración/);
});
// [AUNEA-UAT-PG10-TEMPORAL-EXPLANATIONS-171] END


// [AUNEA-UAT-PG10-COST-RISK-172] START — Source-matched operating labour without cash claims.
test('PG10 economic baseline shows one summary, readable roles, separate impacts and one auditable detail',()=>{
  const from=results.indexOf('function diagnosisEconomicsHtml(');
  const to=results.indexOf('function diagnosisRisksHtml(');
  const fn=new Function('eur','esc','num','engineLabel','evidenceTypeBackend','labelFrom','econDriverLabel','economicDriverUi',
    results.slice(from,to)+'\nreturn diagnosisEconomicsHtml;')(
      x=>Number(x).toLocaleString('es-ES',{maximumFractionDigits:2})+' €',
      String,x=>Number(x).toLocaleString('es-ES',{maximumFractionDigits:2}),
      (key,value)=>value,(x)=>x,(_,x)=>x,x=>x,realEconomicDriverUi);
  const source={frictions:[{id:'F2',client_label:'Falta de visibilidad',evidence_type:'HYPOTHESIS'}],economicInputs:[
    {driver_id:'ED01',role_or_resource:'ADMIN',capacity_cost_rate_eur_hour:32,evidence_type:'HYPOTHESIS'},
    {driver_id:'ED01',role_or_resource:'MANAGER',capacity_cost_rate_eur_hour:40,evidence_type:'HYPOTHESIS'},
    {driver_id:'ED12',current_tool_cost_eur_annual:960,evidence_type:'HYPOTHESIS'}
  ]};
  const time={annual_active_hours:403.2,annual_friction_additional_hours:72,annual_total_active_hours:475.2,
    additional_friction_breakdown:[{friction_id:'F2',owner_step_id:'P2',annual_additional_hours:72,
      minutes_per_event:10,frequency:{mode:'percent',value:30}}],
    process_labor_capacity:{status:'COMPLETE',
      annual_labor_capacity_value_eur:15552,capacity_value_eur_per_case:10.8,covered_hours:475.2,
      role_breakdown:[
        {role:'ADMIN',annual_hours:432,hourly_rate:32,annual_capacity_value_eur:13824,capacity_value_eur_per_case:9.6},
        {role:'MANAGER',annual_hours:43.2,hourly_rate:40,annual_capacity_value_eur:1728,capacity_value_eur_per_case:1.2}
      ],
      rework_separate_value_eur:307.2,steps:[
        {step_id:'P1',step_name:'Recibir factura',role:'ADMIN',annual_hours:72,base_annual_hours:72,additional_annual_hours:0,
          hourly_rate:32,capacity_value:2304,evidence:['HYPOTHESIS']},
        {step_id:'P2',step_name:'Determinar aprobación',role:'ADMIN',annual_hours:120,base_annual_hours:48,additional_annual_hours:72,
          hourly_rate:32,capacity_value:3840,evidence:['HYPOTHESIS']},
        {step_id:'P3',step_name:'Aprobar',role:'MANAGER',annual_hours:43.2,base_annual_hours:43.2,additional_annual_hours:0,
          hourly_rate:40,capacity_value:1728,evidence:['HYPOTHESIS']},
        {step_id:'P4',step_name:'Registrar',role:'ADMIN',annual_hours:240,base_annual_hours:240,additional_annual_hours:0,
          hourly_rate:32,capacity_value:7680,evidence:['HYPOTHESIS']}
      ]}};
  const html=fn({current_tool_cost_eur_annual:960},source,time);
  assert.match(html,/Capacidad anual valorada/);
  assert.match(html,/15\.552 €/);
  assert.match(html,/Valor de capacidad por caso/);
  assert.match(html,/10,80\s*€/);
  assert.match(html,/Distribución anual por rol/);
  assert.match(html,/Administración/);
  assert.match(html,/Dirección \/ responsable/);
  assert.match(html,/432/);
  assert.match(html,/43,2/);
  assert.match(html,/13\.824 €/);
  assert.match(html,/1\.?728 €/);
  assert.match(html,/9,60\s*€/);
  assert.match(html,/1,20\s*€/);
  assert.match(html,/<tfoot><tr><th scope="row">Total<\/th>/);
  assert.match(html,/Otros importes registrados/);
  assert.match(html,/960 €\/año/);
  assert.match(html,/307,20\s*€\/año/);
  assert.match(html,/No se suma: podría solaparse con trabajo ya contabilizado/);
  assert.match(html,/Sin importe acreditado/);
  assert.match(html,/No son gasto contable ni ahorro realizable|no son gasto contable ni ahorro realizable/);
  assert.equal((html.match(/<details class="diagnosis-economic-detail">/g)||[]).length,1);
  assert.match(html,/Consultar cálculos, pasos y fuentes \(3 registros\)/);
  assert.match(html,/Cómo se obtienen las horas/);
  assert.match(html,/403,2 h\/año/);
  assert.match(html,/72 h\/año/);
  assert.match(html,/475,2 h\/año/);
  assert.match(html,/Procedencia por paso/);
  assert.match(html,/48 h\/año del paso \+ 72 h\/año adicionales = 120 h\/año/);
  assert.match(html,/2\.304 €|2304 €/);
  assert.match(html,/El valor por paso usa las horas atribuidas por el backend/);
  assert.match(html,/Recibir factura/);
  assert.match(html,/Determinar aprobación/);
  assert.match(html,/Falta de visibilidad/);
  assert.match(html,/10 min por ocurrencia/);
  assert.match(html,/Frecuencia registrada: 30 % de los casos/);
  assert.match(html,/Registros económicos originales/);
  assert.match(html,/Calidad de la evidencia/);
  assert.doesNotMatch(html,/diagnosis-economic-source-values|Ver detalle económico completo|Valor anual del trabajo dedicado al proceso/);
  const missing=fn({current_tool_cost_eur_annual:960},source,{
    process_labor_capacity:{status:'PARTIAL',unvalued_steps:['Aprobar: falta tarifa']}});
  assert.match(missing,/Valoración laboral incompleta/);
  assert.match(missing,/Aprobar: falta tarifa/);
  assert.doesNotMatch(missing,/15\.552 €/);
  assert.doesNotMatch(missing,/Distribución anual por rol/);
  const legacy=fn({current_tool_cost_eur_annual:960},source,{
    process_labor_capacity:{...time.process_labor_capacity,role_breakdown:undefined}});
  assert.match(legacy,/No se dispone del desglose por rol en este análisis/);
  assert.match(legacy,/Procedencia por paso/);
  const zero=fn({annual_active_hours:0}, {economicInputs:[{driver_id:'ED01',annual_active_hours:0}]},time);
  assert.match(zero,/Ver campos consignados con valor cero \(1\)/);
  assert.match(zero,/Trabajo declarado: 0 h\/año/);
  assert.doesNotMatch(zero,/0 h\/año de trabajo consignado directamente/);
  assert.doesNotMatch(zero,/0 h\/año de capacidad no utilizada/);
});
test('PG10 explains risk severity before/after controls and does not hallucinate protections',()=>{
  const from=results.indexOf('function diagnosisRisksHtml(');
  const to=results.indexOf('// ['+'AUNEA-FE-PG10-ANALYSIS-UX-166] END',from);
  const fn=new Function('esc','engineLabel','normalizeArray','diagnosisStepName','labelFrom',
    results.slice(from,to)+'\nreturn diagnosisRisksHtml;')(
      String,(_,x)=>({R3:'Riesgo crítico',CONTROL_GAP:'Brecha de control'})[x]||x,
      x=>Array.isArray(x)?x:[],(_,id)=>id==='P4'?'Registrar en ERP':id,()=> 'Riesgo');
  const html=fn({inherent_level:'R3',residual_level:'R3',status:'CONTROL_GAP'},
    {risks:[{description:'Error de registro',step_ids:['P4'],likelihood_1_5:3,
      impact_1_5:4,controls_present:false,critical_trigger:true}]});
  assert.match(html,/Gravedad antes de controles/);
  assert.match(html,/Gravedad con controles registrados/);
  assert.match(html,/Se ha registrado 1 riesgo/);
  assert.match(html,/No constan controles para 1 de 1 riesgos/);
  assert.match(html,/no puede acreditar su protección/);
  assert.match(html,/Factores registrados para la valoración/);
  assert.match(html,/no un incidente ocurrido ni una pérdida monetaria calculada/);
  assert.match(html,/Cómo interpretar el nivel global/);
  assert.match(html,/no se asigna ese nivel automáticamente a todos los riesgos/);
  assert.doesNotMatch(html,/Se han evitado|Controles eficaces confirmados/);
});
// [AUNEA-UAT-PG10-COST-RISK-172] END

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
