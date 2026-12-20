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
// [AUNEA-UAT-PG10-COVERAGE-OWNER-161] END

// [AUNEA-UAT-PG10-COVERAGE-162] START — Real three-level renderer with backend-authoritative status.
// [AUNEA-UAT-PG10-COVERAGE-162] END
// [AUNEA-UAT-PG10-COVERAGE-779] END
