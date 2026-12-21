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
    // 2026-12-21: las horas salen del TO-BE, una por actividad que cambia, y se calculan desde Escenarios.
    assert.match(t,/Salen del TO-BE, una cifra por actividad que cambia/,'no dice de donde salen las horas');
  }finally{h.close();}
});
// [AUNEA-UAT-PRICE-RISK-744] END
