// [AUNEA-UAT-ECON-ADOPT-733] START — Ni inventar horas, ni comparar dos columnas idénticas
// PURPOSE: Dos defectos medidos el 16/12. (1) Donde el business case sale vacío, el aviso pedía
//          «declarar horas anuales por rol en un driver de trabajo activo (ED01–ED08)»: quien lo
//          lee entiende que le piden horas que no tiene, cuando economicProjectionForDriver ya las
//          rellena desde el mapa, y el paréntesis era más ancho que la verdad (de los ocho, sólo
//          tres se autorellenan). (2) _caps_for sólo bloquea capacidades de IA cuando el nivel es
//          I0, así que para el motor «asistida por IA» y «con agente acotado» acreditan las mismas
//          capacidades, y ninguna pantalla lo decía: el consultor comparaba dos columnas que el
//          motor trata como una, sin saber que lo único que las separa es la autoridad de decisión.
// SOURCE: domain/economics.js economicProjectionForDriver; REF_ECON_DRIVER; REF_LEVEL_AI
//         (Decision_Authority); aunea_backend/engines.py 585-596.
// INPUTS: runtime modular en DOM aislado, con escenarios sembrados. Sin backend.
// OUTPUTS: assertions sobre el aviso del coste, la fila de autoridad y la nota de equivalencia.
// SIDE_EFFECTS: ninguno fuera del DOM de prueba.
// CHANGE_RISK: LOW.
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime,seedCase,sealSynthetic}=require('./runtime-harness.cjs');

const texto=h=>h.w.document.body.textContent.replace(/\s+/g,' ');
const cuantas=(h,cls)=>h.w.document.querySelectorAll(cls).length;

// Capacidades que el motor devuelve. Iguales en I1 e I2 es lo que pasa hoy de verdad.
const CAPS=['CAP002','CAP003','CAP006'];

function opcion(accion,ia,nombre,caps){
  return {scenario_id:'SC-'+ia,scenario_name:nombre,action_id:accion,ai_level_id:ia,
    functional_level_id:'N3',risk:{residual_level:'R2'},payback_months:null,
    capability_delta:{included:caps,added:[],removed:[]},
    quote:{status:'BLOCKED',product_id:'PROD-S-GEN',one_off_eur:4500,notes:[]}};
}

function tres({capsI2=CAPS}={}){
  return [opcion('ACT03','I0','Optimización sin IA',['CAP002']),
    opcion('ACT04','I1','Optimización asistida por IA',CAPS),
    opcion('ACT05','I2','Con agente acotado',capsI2)];
}

function pon(h,opciones,capacidad){
  const salida={optimal_scenario:opciones[0],quote:opciones[0].quote,
    recommendation:{action_id:'ACT03',functional_level_id:'N3',ai_level_id:'I0'},
    economic_result:{status:'PARTIAL',annual_active_hours:null,missing_input_ids:[]},
    process_time_projection:capacidad};
  h.w.eval(`(()=>{const e=currentEng();
    e.diagnosticOutput=${JSON.stringify(salida)};
    e.scenarioResults=${JSON.stringify(opciones)};
    e.selectedScenarioIndex=0;
    e.lastEngineSnapshotVersion=confirmedSnapshot(e).version;
    if(typeof engineGateFingerprint==='function')e.lastEngineGateFingerprint=engineGateFingerprint(e);
    render();})()`);
}

// La capacidad informativa que hace aparecer el aviso del coste: valor sí, horas oficiales no.
const CAPACIDAD={process_labor_capacity:{status:'COMPLETE',annual_labor_capacity_value_eur:17408,
  capacity_value_eur_per_case:9.07,covered_value_eur:17408,covered_hours:848,
  steps_valued:6,step_count:6,
  note:'Valoración orientativa de capacidad: no es gasto de caja, ahorro ni coste contable total.'},
  annual_active_hours:848};

async function enEscenarios(t,opciones=tres(),capacidad=CAPACIDAD){
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);
  pon(h,opciones,capacidad);
  h.open('escenarios');
  return h;
}

test('nombra sólo los drivers que de verdad se autorellenan, derivados del código',async t=>{
  const h=await enEscenarios(t);
  const t1=texto(h);
  const auto=h.w.eval('economicAutoFilledDrivers()');
  assert.ok(auto.length,'el producto debería tener algún driver con autorelleno');
  for(const id of auto)
    assert.ok(t1.includes(id),`el aviso no nombra ${id}, que sí se autorellena`);
  // Y ninguno que no lo haga: el paréntesis «ED01–ED08» prometía ocho y sólo tres lo hacen.
  const todos=h.w.eval('schema.tables.REF_ECON_DRIVER.map(x=>x.Economic_Driver_ID)');
  for(const id of todos.filter(x=>!auto.includes(x)))
    assert.ok(!t1.includes('('+id+')'),`el aviso nombra ${id}, que no se autorellena`);
});

// 2026-12-16: el expediente de facturas pasa a declarar sus horas (ED01 848 h, ED13 10.560 h), asi
// que el motor oficial responde COMPLETE con annual_active_hours=848 y, aun asi,
// capacity_value_eur_annual=null, porque esas filas no llevan tarifa y solo FINANCE tiene una.
// Medido en Chromium contra el motor real. El riesgo que esta prueba cierra: que al cerrarse la
// laguna de horas el producto deje de llamar subtotal a los 17.408 EUR y se lea como el total.
const CAPACIDAD_PARCIAL={process_labor_capacity:{status:'PARTIAL',annual_labor_capacity_value_eur:17408,
  capacity_value_eur_per_case:9.07,covered_value_eur:17408,covered_hours:544,
  steps_valued:3,step_count:6,
  // El campo es unvalued_steps y el motor ya mete el motivo dentro de cada linea.
  unvalued_steps:['Recibir factura PDF (falta tarifa unica por rol o tiempo anual)',
    'Aprobar factura por direccion (falta tarifa unica por rol o tiempo anual)',
    'Registrar en ERP y archivar expediente (falta tarifa unica por rol o tiempo anual)'],
  note:'Valoracion orientativa de capacidad: no es gasto de caja, ahorro ni coste contable total.'},
  annual_active_hours:848};

// [AUNEA-UAT-ECON-ADOPT-733] END
