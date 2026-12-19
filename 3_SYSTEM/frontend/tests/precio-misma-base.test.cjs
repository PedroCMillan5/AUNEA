// [AUNEA-UAT-PRICE-SAME-BASE-720] START — Por qué las tres opciones cuestan lo mismo
// PURPOSE: Las tres opciones de solución salían con la misma cifra y sin una palabra de
//          explicación, así que parecía un fallo del catálogo de precios. Medido: no lo es. La
//          base la fija el NIVEL FUNCIONAL (REF_PRICING: los arquetipos System son N1..N4), no el
//          grado de IA, y lo que separaría a las tres son horas estimadas de forma explícita
//          que el motor sólo admite para la recomendación vigente. Esta prueba fija que se
//          explica, y que no se explica un empate que no existe.
// SOURCE: REF_PRICING; CFG-P02 («Reference addon day rate», esfuerzo estimado de forma explícita)
//         y CFG-P05/CFG-P07 (sin descuento ni recargo automático); engines.py 645-673, donde el
//         alcance de implantación se rechaza si no corresponde a la recomendación óptima.
// INPUTS: runtime modular en DOM aislado; salida de motor sintética, sin backend.
// OUTPUTS: assertions sobre la nota, su ausencia cuando los precios difieren y el enlace.
// SIDE_EFFECTS: ninguno fuera del DOM de prueba.
// CHANGE_RISK: LOW.
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime,seedCase,sealSynthetic}=require('./runtime-harness.cjs');

const texto=h=>h.w.document.body.textContent.replace(/\s+/g,' ');
const nota=h=>h.w.document.querySelectorAll('.same-base-price').length;

// Las tres opciones tal y como las devuelve el motor: mismo nivel funcional, misma base.
function opcion(accion,ia,nombre,precio){
  return {scenario_id:'SC-'+ia,scenario_name:nombre,action_id:accion,ai_level_id:ia,
    functional_level_id:'N3',risk:{residual_level:'R2'},payback_months:null,
    quote:{status:'BLOCKED',product_id:'PROD-S-GEN',one_off_eur:precio,notes:[]}};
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
  sealSynthetic(h);
  pon(h,opts);
  h.open('escenarios');
  return h;
}

test('con las tres al mismo precio se explica por qué, y se nombra el nivel funcional', async (t)=>{
  const h=await enEscenarios(t,{opciones:TRES,
    recomendacion:{action_id:'ACT03',functional_level_id:'N3',ai_level_id:'I0'}});
  assert.equal(nota(h),1,'una sola nota, no una por tarjeta');
  const t1=texto(h);
  assert.match(t1,/comparten precio porque comparten nivel funcional/);
  assert.match(t1,/Gestión de excepciones/,'el nivel se nombra, no se deja en N3');
  // Lo que de verdad hay que entender: la base va por nivel funcional, no por grado de IA.
  // 2026-12-19: el propietario pidió que la explicación nombre los tres factores del precio —horas,
  // complejidad e IA—, así que lo que se fija es que los tres aparezcan y que se diga que la IA no
  // multiplica la base, en lugar de dos frases concretas que ya no son el texto en pantalla.
  assert.match(t1,/complejidad/,'la complejidad fija la base y hay que decirlo');
  assert.match(t1,/la base \(nivel funcional\)/,'y de dónde sale esa base');
  assert.match(t1,/IA.{0,30}no multiplica la base/,'la IA no multiplica: entra por horas');
  // Y que lo que las separa es esfuerzo estimado, no un porcentaje.
  // 2026-12-18: el esfuerzo se estima en HORAS (CFG-P02 pasa a 100 EUR/hora por decision del
  // propietario). Lo que la prueba fija sigue siendo lo mismo: que se diga que es una estimacion
  // explicita y no un recargo.
  assert.match(t1,/horas estimadas de forma explícita/);
  assert.match(t1,/no un recargo porcentual/);
  assert.equal(h.errors.join('|'),'');
});

test('cuando la recomendación es una de las tres, lleva a estimar las horas', async (t)=>{
  const h=await enEscenarios(t,{opciones:TRES,
    recomendacion:{action_id:'ACT04',functional_level_id:'N3',ai_level_id:'I1'}});
  const t1=texto(h);
  assert.match(t1,/la opción recomendada, que ahora es/);
  assert.match(t1,/IA asistida/);
  const btn=h.w.document.querySelector('.same-base-price [data-page="recomendacion"]');
  assert.ok(btn,'falta el enlace para estimar las horas');
  assert.equal(h.errors.join('|'),'');
});

test('si la recomendación no es ninguna de las tres, se dice en vez de ofrecer un camino falso', async (t)=>{
  // Medido con el expediente de facturas: la recomendación real es ACT02, que no está entre las
  // tres opciones comparadas, así que ninguna puede cotizarse con horas.
  const h=await enEscenarios(t,{opciones:TRES,
    recomendacion:{action_id:'ACT02',functional_level_id:'N3',ai_level_id:'I0'}});
  const t1=texto(h);
  assert.match(t1,/no es ninguna de estas tres/);
  assert.equal(h.w.document.querySelector('.same-base-price [data-page="recomendacion"]'),null,
    'no se ofrece estimar horas donde el motor no las admitiría');
  assert.equal(h.errors.join('|'),'');
});

test('si los precios difieren no se explica un empate que no existe', async (t)=>{
  const distintas=[TRES[0],{...TRES[1],quote:{...TRES[1].quote,one_off_eur:7000}},TRES[2]];
  const h=await enEscenarios(t,{opciones:distintas,
    recomendacion:{action_id:'ACT03',functional_level_id:'N3',ai_level_id:'I0'}});
  assert.equal(nota(h),0);
  assert.doesNotMatch(texto(h),/comparten precio porque/);
  assert.equal(h.errors.join('|'),'');
});

test('sin opciones calculadas no aparece nada nuevo', async (t)=>{
  const h=await enEscenarios(t,{opciones:[],
    recomendacion:{action_id:'ACT03',functional_level_id:'N3',ai_level_id:'I0'}});
  assert.equal(nota(h),0);
  assert.equal(h.errors.join('|'),'');
});

test('no se escribe ninguna tarifa: esa cifra la publica el backend', async (t)=>{
  // CFG-P02 vive en el registro del servidor y sólo llega con el desglose de implantación.
  // Escribirla aquí sería inventar un número gobernado que esta pantalla no recibe.
  const h=await enEscenarios(t,{opciones:TRES,
    recomendacion:{action_id:'ACT03',functional_level_id:'N3',ai_level_id:'I0'}});
  const bloque=h.w.document.querySelector('.same-base-price').textContent;
  assert.doesNotMatch(bloque,/400|€\s*\/\s*jornada|por jornada/,
    'la nota no puede afirmar una tarifa que no recibe');
  assert.equal(h.errors.join('|'),'');
});
// [AUNEA-UAT-PRICE-SAME-BASE-720] END
