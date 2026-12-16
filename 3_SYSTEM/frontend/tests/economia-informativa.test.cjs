// [AUNEA-UAT-ECON-INFORMATIVE-690] START — La capacidad orientativa, dicha sin engañar
// PURPOSE: El business case oficial sale vacío en los tres expedientes porque el motor de economía
//          sólo agrega filas declaradas y tiene prohibido derivar de los tiempos del proceso. El
//          mismo diagnóstico sí trae una valoración orientativa del proceso actual, que PG10 y la
//          sección 5 ya enseñaban y Escenarios/Recomendación no. Esta prueba fija que se enseña y,
//          sobre todo, que no se puede colar como business case, como ahorro ni como total.
// SOURCE: session_time.py AUNEA-BE-PG10-CAPACITY-VALUATION-172 («informative labour capacity value,
//         never cash cost, realized savings or official EconomicsResult»); engines.py 101 («never
//         derives a formula from process-step times»); DEC-021/032/033/034/050/068.
// INPUTS: runtime modular en DOM aislado; salida de motor sintética, sin backend.
// OUTPUTS: assertions sobre las dos rutas, los dos estados de la valoración y las tres marcas.
// SIDE_EFFECTS: ninguno fuera del DOM de prueba.
// CHANGE_RISK: MEDIUM.
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime,seedCase,sealSynthetic}=require('./runtime-harness.cjs');

// La nota la escribe el backend, no la página. Se copia literal para comprobar que se presenta tal
// cual en vez de reescribirla aquí: si el motor cambia su redacción, debe cambiar lo que se lee.
const NOTA='Valor orientativo de capacidad ocupada. No es gasto de caja, ahorro ni coste contable '
  +'total. El retrabajo se mantiene separado hasta verificar solapamientos.';

// Forma real de process_labor_capacity (session_time.py 513-523), en sus dos estados.
const COMPLETA={status:'COMPLETE',annual_labor_capacity_value_eur:17408,
  capacity_value_eur_per_case:9.07,covered_value_eur:17408,covered_hours:544,
  step_count:6,steps_valued:6,rework_separate_value_eur:1740.8,
  unvalued_steps:[],role_breakdown:[],steps:[],note:NOTA};
// Lo que de verdad devuelve el expediente de facturas: sin tarifa para dos roles, el backend deja
// el total en null y publica aparte el subtotal de lo que sí pudo valorar.
const PARCIAL={...COMPLETA,status:'PARTIAL',annual_labor_capacity_value_eur:null,
  capacity_value_eur_per_case:null,steps_valued:4,rework_separate_value_eur:null,
  unvalued_steps:['Aprobar factura (falta tarifa única por rol o tiempo anual)',
    'Registrar en ERP (falta tarifa única por rol o tiempo anual)']};

const ESCENARIO={scenario_id:'SC-OPT',scenario_name:'Óptimo',action_id:'ACT03',ai_level_id:'I0',
  functional_level_id:'FL-01',risk:{residual_level:'R3'},payback_months:null,
  quote:{status:'BLOCKED',product_id:'PROD-A-P2',one_off_eur:null,notes:[]}};

function putOutput(h,{capacity,activeHours=null}){
  const salida={optimal_scenario:ESCENARIO,quote:ESCENARIO.quote,
    economic_result:{status:'PARTIAL',annual_active_hours:activeHours,annual_wait_hours:null,
      capacity_value_eur_annual:null,missing_input_ids:['IN-E-02','IN-E-04']},
    process_time_projection:capacity?{status:'CALCULATED',annual_cases:1920,annual_total_active_hours:848,
      process_labor_capacity:capacity}:null};
  h.w.eval(`(()=>{const e=currentEng();
    e.diagnosticOutput=${JSON.stringify(salida)};
    e.scenarioResults=${JSON.stringify([ESCENARIO])};
    e.selectedScenarioIndex=0;
    e.lastEngineSnapshotVersion=confirmedSnapshot(e).version;
    if(typeof engineGateFingerprint==='function')e.lastEngineGateFingerprint=engineGateFingerprint(e);
    render();})()`);
}
async function arranca(t,opciones){
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);
  putOutput(h,opciones);
  return h;
}
const RUTAS=['escenarios','recomendacion'];
// Cuántas veces aparece el bloque en cada ruta. Una por pantalla, no una por tarjeta: repetirlo en
// las seis columnas sería ruido. Si alguien lo añade en un sitio más, esta cuenta cambia y tiene
// que pasar por aquí.
const cuantos=h=>h.w.document.querySelectorAll('.econ-informative').length;
const texto=h=>h.w.document.body.textContent.replace(/\s+/g,' ');

test('con la valoración completa, las dos pantallas enseñan el total como orientativo',async t=>{
  const h=await arranca(t,{capacity:COMPLETA});
  for(const r of RUTAS){
    h.open(r);
    assert.equal(cuantos(h),1,`${r} tiene que enseñar el bloque una vez`);
    const t0=texto(h);
    assert.match(t0,/17\.408/,`${r} enseña la cifra que el motor ya calculó`);
    assert.match(t0,/orientativo/i,`${r} la marca como orientativa`);
    // El formato se deriva del propio runtime para no fijar aquí una redacción de moneda.
    // Con céntimos: eur() redondea a euros enteros y convertiría 9,07 € en «9 €».
    // El formateador de moneda mete un espacio fino antes del €, y texto() lo normaliza: hay que
    // normalizar también lo esperado o la comparación falla por un carácter invisible.
    const porCaso=h.w.eval('conCentimos(9.07)').replace(/\s+/g,' ')+' por caso';
    assert.ok(t0.includes(porCaso),
      `${r} enseña el valor por caso con céntimos, no redondeado`);
    assert.doesNotMatch(t0,/Equivale a 9 € por caso/,
      'un valor por caso redondeado a euros enteros pierde el sentido');
    assert.doesNotMatch(t0,/subtotal/i,`${r} no puede llamar subtotal a un total completo`);
  }
  assert.equal(h.errors.length,0,h.errors.join('\n'));
});

test('con la valoración incompleta, se dice que es un subtotal y cuántas actividades cubre',async t=>{
  const h=await arranca(t,{capacity:PARCIAL}),cap0=PARCIAL;
  for(const r of RUTAS){
    h.open(r);
    const t0=texto(h);
    assert.equal(cuantos(h),1,`${r} tiene que enseñar el bloque una vez`);
    assert.match(t0,/subtotal/i,`${r} tiene que decir que no es el total`);
    // La misma frase que la sección 5 del informe de cliente, para que las dos superficies
    // describan el mismo número de la misma manera.
    assert.match(t0,/cubre 544 de 848 horas y 4 de 6 actividades/,
      `${r} describe el subtotal como lo describe el informe de cliente`);
    assert.match(t0,/Sin valorar:.*falta tarifa única por rol/i,`${r} nombra lo que impide cerrar la valoración`);
    // El motor ya mete el motivo dentro de cada actividad: anunciarlo además delante lo repetía
    // una vez por actividad y no había quien lo leyera.
    assert.equal((t0.match(/falta tarifa única por rol/gi)||[]).length,cap0.unvalued_steps.length,
      `${r} no puede repetir el motivo más veces que actividades sin valorar`);
    assert.doesNotMatch(t0,/por caso/i,
      `${r} no puede dar un valor por caso que el motor dejó en null al no tener el total`);
  }
  assert.equal(h.errors.length,0,h.errors.join('\n'));
});

test('la cifra nunca se presenta como business case ni como ahorro',async t=>{
  // La guarda que decide si esta prueba sirve de algo. Las tres marcas son lo único que separa una
  // cifra orientativa del proceso actual de una promesa económica: que es orientativa, que es de
  // HOY y no la mejora del escenario, y la nota del motor diciendo que no es caja ni ahorro.
  for(const capacity of [COMPLETA,PARCIAL]){
    const h=await arranca(t,{capacity});
    for(const r of RUTAS){
      h.open(r);
      const t0=texto(h);
      assert.match(t0,/no es la mejora de ningún escenario/i,
        `${r} tiene que separar esta cifra de la mejora del escenario`);
      assert.match(t0,/ahorro de caja/i,`${r} tiene que decir que no es un ahorro de caja`);
      assert.ok(t0.includes('No es gasto de caja, ahorro ni coste contable total'),
        `${r} tiene que presentar la nota del motor tal cual, no una reescrita`);
    }
    h.close();
  }
});

test('mientras no haya horas declaradas, dice qué declarar y lleva a la etapa 7',async t=>{
  const h=await arranca(t,{capacity:PARCIAL});
  for(const r of RUTAS){
    h.open(r);
    // Redacción revisada el 16/12: la frase anterior («horas anuales por rol») hacía creer
    // que había que inventarlas. Se fija la sustancia, no aquella frase.
    assert.match(texto(h),/falta una .{0,20}fila de impacto con horas anuales/i,
      `${r} dice qué falta declarar`);
    assert.match(texto(h),/entran solas desde el mapa/i,
      `${r} dice de dónde salen las horas, para no pedir que se inventen`);
    assert.ok(h.w.document.querySelector('.econ-informative [data-stage-nav="S07"]'),
      `${r} tiene que llevar a donde se declara, no sólo nombrarlo`);
  }
  assert.equal(h.errors.length,0,h.errors.join('\n'));
});

test('con horas declaradas desaparece el encargo, y sin diagnóstico no aparece nada nuevo',async t=>{
  const conHoras=await arranca(t,{capacity:PARCIAL,activeHours:848});
  conHoras.open('escenarios');
  assert.equal(cuantos(conHoras),1,'la cifra orientativa se sigue enseñando');
  assert.ok(!conHoras.w.document.querySelector('[data-stage-nav="S07"]'),
    'si ya hay horas declaradas, pedirlas otra vez sobra');
  conHoras.close();

  const sinCapacidad=await arranca(t,{capacity:null});
  for(const r of RUTAS){
    sinCapacidad.open(r);
    assert.equal(cuantos(sinCapacidad),0,`${r} sin valoración tiene que quedarse como estaba`);
  }
  assert.equal(sinCapacidad.errors.length,0,sinCapacidad.errors.join('\n'));
});
// [AUNEA-UAT-ECON-INFORMATIVE-690] END
