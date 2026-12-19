// [AUNEA-UAT-PG10-COVERAGE-779] START — Verificar la cobertura por propietario
const test=require('node:test'),assert=require('node:assert/strict');
const {results,workbench}=require('./internal-work-fixture.cjs');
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
// [AUNEA-UAT-PG10-COVERAGE-779] END
