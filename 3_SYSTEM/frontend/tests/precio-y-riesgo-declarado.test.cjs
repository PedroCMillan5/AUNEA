// [AUNEA-UAT-PRICE-RISK-744] START — El precio no puede bloquearse por una respuesta inventada
// PURPOSE: Medido el 16/12. El sembrador de los tres expedientes UAT contestaba por el cliente dos
//          preguntas que el producto hace al consultor: fijaba sensitive_or_high_impact a true
//          siempre y derivaba critical_trigger de impact===5. RiskEngine._level
//          (engines.py:279) devolvia entonces R3, y PricingEngine (engines.py:556) bloquea todo
//          precio con R3, asi que las tres opciones de Escenarios decian «Sin precio autorizado».
//          Ademas, las seis celdas que presentan Quote.missing_effort decian «Faltan horas» a
//          secas, perdiendo la distincion entre implantacion e IA que el motor si hace.
// SOURCE: uat/cases/*.json (risks[].sensitive, risks[].criticalTrigger);
//         aunea_backend/engines.py 279-281, 556, 559-561.
// INPUTS: el sembrador real cargado en DOM aislado; runtime modular con escenarios sembrados.
// OUTPUTS: assertions sobre lo que declara cada expediente y sobre las etiquetas de la tabla.
// SIDE_EFFECTS: ninguno.
// CHANGE_RISK: LOW.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {bootRuntime,seedCase,sealSynthetic}=require('./runtime-harness.cjs');

const CASOS=['invoices','email-orders','unified-requests'];
const caso=n=>JSON.parse(fs.readFileSync(path.join(__dirname,'..','uat/cases',n+'.json'),'utf8'));
const texto=h=>h.w.document.body.textContent.replace(/\s+/g,' ');

test('cada riesgo de cada expediente contesta sensibilidad y criticidad',()=>{
  for(const n of CASOS){
    const d=caso(n);
    assert.ok(d.risks.length,n+' no declara riesgos');
    for(const[i,r]of d.risks.entries()){
      assert.equal(typeof r.sensitive,'boolean',
        n+' riesgo '+(i+1)+': `sensitive` tiene que ser una respuesta declarada, no derivada');
      assert.equal(typeof r.criticalTrigger,'boolean',
        n+' riesgo '+(i+1)+': `criticalTrigger` tiene que ser una respuesta declarada');
      assert.ok(typeof r.sensitivityBasis==='string'&&r.sensitivityBasis.length>20,
        n+' riesgo '+(i+1)+': falta el porque de esas dos respuestas');
    }
  }
});

test('la criticidad no se deriva del impacto y la sensibilidad no es un si automatico',()=>{
  // Esto es lo que el sembrador hacia: impact===5 -> critico, y sensible siempre.
  const todos=CASOS.flatMap(n=>caso(n).risks);
  const impacto5=todos.filter(r=>r.impact===5);
  assert.ok(impacto5.length,'ningun riesgo con impacto 5: la prueba dejaria de medir nada');
  assert.ok(impacto5.every(r=>r.criticalTrigger===false),
    'un impacto 5 no convierte un riesgo en evento critico: la pregunta dice «aunque su '+
    'probabilidad sea baja», es independiente del impacto');
  assert.ok(todos.some(r=>r.sensitive===false),'si todos siguen sensibles, nada ha cambiado');
  assert.ok(todos.some(r=>r.sensitive===true),
    'y alguno tiene que seguir siendo sensible de verdad: el acceso indebido a peticiones de '+
    'otras areas lo es, y su precio debe seguir bloqueado');
});

test('el sembrador no inventa esas respuestas: falla si el expediente no las declara',async()=>{
  const h=await bootRuntime();
  try{
    const err=h.w.eval(`(()=>{try{
      uat3RiskBool({key:'PRUEBA'},0,{impact:5},'sensitive','sensibilidad');return null;
    }catch(e){return e.message}})()`);
    assert.ok(err&&/no declara sensibilidad/.test(err),
      'el sembrador tiene que negarse a contestar por el cliente, no derivarlo; dio: '+err);
    assert.ok(/no se deriva del impacto/.test(err),'y tiene que decir por que');
    assert.equal(h.w.eval("uat3RiskBool({key:'P'},0,{sensitive:false},'sensitive','s')"),false,
      'una respuesta declarada como false tiene que llegar como false, no caer al valor por defecto');
  }finally{h.close();}
});

test('el riesgo sembrado lleva las respuestas del expediente, no las del sembrador',async()=>{
  // M1 del 16/12: comprobar solo uat3RiskBool no basta. Si alguien vuelve a cablear `true` en el
  // sitio de la llamada, el ayudante sigue correcto y el precio se bloquea otra vez. Esto mide lo
  // que de verdad sale del sembrador, para cada riesgo de cada expediente.
  const h=await bootRuntime();
  try{
    for(const n of CASOS){
      const d=caso(n);
      const sembrados=h.w.eval(`uat3Seed(${JSON.stringify(d)}).engagement.risks`
        +`.map(r=>({s:r.sensitive_or_high_impact,c:r.critical_trigger}))`);
      assert.equal(sembrados.length,d.risks.length,n+': se perdio algun riesgo al sembrar');
      for(const[i,r]of d.risks.entries()){
        assert.equal(sembrados[i].s,r.sensitive,
          n+' riesgo '+(i+1)+': el expediente declara sensible='+r.sensitive+
          ' y el sembrador entrega '+sembrados[i].s);
        assert.equal(sembrados[i].c,r.criticalTrigger,
          n+' riesgo '+(i+1)+': el expediente declara critico='+r.criticalTrigger+
          ' y el sembrador entrega '+sembrados[i].c);
      }
    }
  }finally{h.close();}
});

// 2026-12-18: el esfuerzo se estima en HORAS (CFG-P02 pasa a 100 EUR/hora). 2026-12-19 (CFG-P09):
// el motor ya solo pide horas de CONSTRUCCION; 'AI' se conserva por los estudios guardados antes
// de ese cambio. Lo que la prueba fija sigue siendo lo mismo: que digan QUE esfuerzo falta.
test('las celdas sin importe dicen que horas faltan, no «Faltan horas» a secas',async()=>{
  const h=await bootRuntime();
  try{
    assert.equal(h.w.eval("scenarioMissingEffortLabel({missing_effort:'AI'})"),
      'Faltan horas de IA');
    assert.equal(h.w.eval("scenarioMissingEffortLabel({missing_effort:'IMPLEMENTATION'})"),
      'Faltan horas de construcción');
    assert.equal(h.w.eval("scenarioMissingEffortLabel({status:'PROVISIONAL'})"),'',
      'sin horas pendientes no se dice nada');
  }finally{h.close();}
});

test('la comparacion dice donde se estiman las horas que faltan',async()=>{
  const h=await bootRuntime();
  try{
    await seedCase(h);await sealSynthetic(h);
    const opcion=(ia,falta)=>({scenario_id:'SC-'+ia,scenario_name:'Op '+ia,action_id:'ACT03',
      ai_level_id:ia,functional_level_id:'N3',risk:{residual_level:'R2'},payback_months:null,
      capability_delta:{included:['CAP002'],added:[],removed:[]},
      quote:{status:'PROVISIONAL',product_id:'PROD-S-GEN',one_off_eur:falta?null:4500,
             missing_effort:falta,notes:[]}});
    const opciones=[opcion('I0','IMPLEMENTATION'),opcion('I1','AI'),opcion('I2',null)];
    h.w.eval(`(()=>{const e=currentEng();
      e.diagnosticOutput=${JSON.stringify({optimal_scenario:opciones[0],quote:opciones[0].quote,
        recommendation:{action_id:'ACT03',functional_level_id:'N3',ai_level_id:'I0'},
        economic_result:{status:'COMPLETE',annual_active_hours:848,missing_input_ids:[]}})};
      e.scenarioResults=${JSON.stringify(opciones)};
      e.selectedScenarioIndex=0;
      e.lastEngineSnapshotVersion=confirmedSnapshot(e).version;
      if(typeof engineGateFingerprint==='function')e.lastEngineGateFingerprint=engineGateFingerprint(e);
      state.activePage='escenarios';render();})()`);
    const t=texto(h);
    assert.match(t,/Faltan horas de construcción/,'la columna de construccion no lo dice');
    assert.match(t,/Faltan horas de IA/,'la columna de IA no lo dice');
    assert.match(t,/esperan horas estimadas/,'no dice que las columnas vacias esperan horas');
    assert.match(t,/las de construcción y las de IA/,'no nombra las dos clases que faltan');
    assert.match(t,/Coste de implantación/,'no dice donde se declaran');
  }finally{h.close();}
});
// [AUNEA-UAT-PRICE-RISK-744] END
