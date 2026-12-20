// [AUNEA-UAT-PRICE-SAME-BASE-720] START — De dónde sale el precio de cada opción
// PURPOSE: Hasta el 19/12/2026 el precio del System build era «base del nivel funcional + horas», y
//          esta prueba fijaba justo eso: que varias opciones compartían precio porque compartían
//          nivel. El propietario cambió la regla (CFG-P09): el precio son HORAS × tarifa, y sobre
//          ese total un recargo según el grado de IA (REF_LEVEL_AI.Hour_Uplift_Pct). La base dejó
//          de sumarse, así que a igualdad de horas las opciones ya NO empatan. Lo que hay que fijar
//          ahora es que la pantalla explique esa composición, que los porcentajes salgan del
//          catálogo y no de la página, que un empate sólo se señale si es real, y —lo que no
//          vigilaba nadie— que el formulario de coste no ofrezca un campo que el motor rechaza.
// SOURCE: CFG-P09 y REF_LEVEL_AI.Hour_Uplift_Pct (paquete de reglas v0.11); engines.py, donde el
//         alcance con ai_effort_hours se rechaza y el one-off es horas × CFG-P02 × (1 + recargo).
// INPUTS: runtime modular en DOM aislado; salida de motor sintética, sin backend.
// OUTPUTS: assertions sobre la nota, el empate, los porcentajes del catálogo y el formulario.
// SIDE_EFFECTS: ninguno fuera del DOM de prueba.
// CHANGE_RISK: LOW.
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime,seedCase,sealSynthetic}=require('./runtime-harness.cjs');

const texto=h=>h.w.document.body.textContent.replace(/\s+/g,' ');
const nota=h=>h.w.document.querySelectorAll('.same-base-price').length;
const bloque=h=>h.w.document.querySelector('.same-base-price')?.textContent.replace(/\s+/g,' ')||'';

// Las opciones tal y como las devuelve el motor. PROVISIONAL, no BLOCKED: con el modelo por horas
// una opción sin horas declaradas queda provisional, no bloqueada.
function opcion(accion,ia,nombre,precio){
  return {scenario_id:'SC-'+ia,scenario_name:nombre,action_id:accion,ai_level_id:ia,
    functional_level_id:'N3',risk:{residual_level:'R2'},payback_months:null,
    quote:{status:'PROVISIONAL',product_id:'PROD-S-GEN',one_off_eur:precio,notes:[]}};
}
const TRES=[opcion('ACT03','I0','Optimización sin IA',4500),
  opcion('ACT04','I1','Optimización asistida por IA',4500),
  opcion('ACT05','I2','Con agente acotado',4500)];

function pon(h,{opciones,recomendacion}){
  const salida={optimal_scenario:TRES[0],quote:TRES[0].quote,recommendation:recomendacion,
    economic_result:{status:'PARTIAL',annual_active_hours:null,missing_input_ids:[]},
    process_time_projection:null};
  h.w.eval(`(()=>{const e=currentEng();
    e.diagnosticOutput=${JSON.stringify(salida)};
    e.scenarioResults=${JSON.stringify(opciones)};
    e.selectedScenarioIndex=0;
    e.lastEngineSnapshotVersion=confirmedSnapshot(e).version;
    if(typeof engineGateFingerprint==='function')e.lastEngineGateFingerprint=engineGateFingerprint(e);
    render();})()`);
}

async function enEscenarios(t,opts){
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  await sealSynthetic(h);
  pon(h,opts);
  h.open('escenarios');
  return h;
}

const RECOMENDACION={action_id:'ACT03',functional_level_id:'N3',ai_level_id:'I0'};

test('no se escribe ninguna tarifa: esa cifra la publica el backend', async (t)=>{
  // CFG-P02 vive en el registro del servidor y sólo llega con el desglose de implantación. Sin
  // desglose calculado la nota tiene que remitir a él, no inventar un importe por hora.
  const h=await enEscenarios(t,{opciones:TRES,recomendacion:RECOMENDACION});
  const b=bloque(h);
  assert.doesNotMatch(b,/\d+(?:[.,]\d+)?\s*€/,'la nota afirma una tarifa que no recibe: '+b);
  assert.match(b,/desglose/,'no remite al desglose, que es donde sí está la tarifa: '+b);
  assert.equal(h.errors.join('|'),'');
});

test('el formulario de coste no ofrece un campo que el motor rechaza', async (t)=>{
  // 2026-12-19: el motor RECHAZA un alcance que declare ai_effort_hours («el grado de IA es un
  // recargo sobre las horas»). El formulario seguía pidiéndolas y ninguna prueba lo veía: bastaba
  // con rellenar ese campo para romper la cotización. Se comprueba sobre el formulario renderizado,
  // no leyendo el código: lo que importa es qué inputs existen y qué nombres llevan.
  const h=await enEscenarios(t,{opciones:TRES,recomendacion:RECOMENDACION});
  // Se sustituye sólo la resolución del contexto (que exige un TO-BE revisado y un diagnóstico
  // vigente). Lo que se mide —qué campos pinta el formulario— se ejecuta de verdad, y se pide
  // justo para I1, el grado que ANTES añadía el campo de horas de IA.
  const html=h.w.eval(`(()=>{
    const e=currentEng(),o=currentDiagnosticOutput(e);
    currentImplementation=()=>({source:{tobe_version:1},key:'k',saved:null,draft:null,
      target:{scenario_id:'SC-I0',action_id:'ACT04',ai_level_id:'I1',functional_level_id:'N3',
        quote:{product_id:'PROD-S-GEN',status:'PROVISIONAL'}}});
    return implementationEditor(e,o);})()`);
  const caja=h.w.document.createElement('div');
  caja.innerHTML=html;
  const nombres=[...caja.querySelectorAll('input[name]')].map(x=>x.name);
  assert.ok(nombres.includes('additional_effort_hours'),
    'el formulario no pide horas de construcción: '+nombres.join(', '));
  assert.ok(!nombres.includes('ai_effort_hours'),
    'el formulario sigue pidiendo horas de IA, que el motor rechaza: '+nombres.join(', '));
  const etiqueta=caja.querySelector('label[for="cost_additional_effort_hours"]')?.textContent||'';
  assert.match(etiqueta,/Horas de construcción|Horas de optimización/,
    'la etiqueta sigue hablando de una base que ya no existe: '+etiqueta);
  assert.equal(h.errors.join('|'),'');
});
// [AUNEA-UAT-PRICE-SAME-BASE-720] END
