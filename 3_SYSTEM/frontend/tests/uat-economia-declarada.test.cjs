// [AUNEA-FE-UAT-ECON-DECLARADA-640] START — un expediente de UAT no afirma mediciones inexistentes.
// PURPOSE: el sembrador rellenaba con 0 columnas que el driver no mide. El backend descarta
//          ese relleno por driver (engines.py:109 «legacy clients padded unrelated columns
//          with zeros»), salvo el ahorro de caja de ED12, que SI pertenece a ese driver: ahi
//          el 0 sobrevivia y se presentaba como declaracion del cliente («Ahorro realizado
//          declarado: 0 EUR/año», results-analysis.js:114) sin que nadie la hubiera hecho.
// SOURCE: PROJECT_RULES economics discipline; DEC-034/065/068; economicDriverUi como unica
//         fuente de que campos pide cada driver.
// INPUTS: el runtime real sembrado con los tres expedientes y el economicDriverUi real.
// OUTPUTS: assertions. CHANGE_RISK: HIGH.
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime,seedCase}=require('./runtime-harness.cjs');

// Columna de medicion -> interruptor de economicDriverUi que declara si el driver la pide.
const COLUMNAS=[
  ['annual_active_hours','showActive'],
  ['annual_wait_hours','showWait'],
  ['capacity_cost_rate_eur_hour','showRate'],
  ['direct_loss_eur_annual','showDirect'],
  ['current_tool_cost_eur_annual','showTool'],
  ['realized_cash_saving_eur_annual','showCash'],
];
const CASOS=['invoices','unified-requests','email-orders'];

async function filas(){
  const h=await bootRuntime();
  try{
    for(const caso of CASOS)await seedCase(h,caso);
    return h.w.eval(`JSON.stringify(state.engagements.map(e=>({
      id:e.id,
      rows:(e.economicInputs||[]).map(x=>({
        driver_id:x.driver_id,
        ui:economicDriverUi(x.driver_id),
        valores:Object.fromEntries(${JSON.stringify(COLUMNAS.map(c=>c[0]))}.map(k=>[k,x[k]??null]))
      }))
    })))`);
  }finally{h.close()}
}

test('ningun expediente de UAT declara una medicion que su driver no pide',async()=>{
  const expedientes=JSON.parse(await filas());
  assert.equal(expedientes.length,CASOS.length,'los tres expedientes tienen que sembrarse');
  let revisadas=0;
  for(const e of expedientes){
    assert.ok(e.rows.length,'cada expediente trae filas economicas: '+e.id);
    for(const row of e.rows){
      for(const [columna,interruptor] of COLUMNAS){
        revisadas++;
        if(row.ui?.[interruptor])continue;
        assert.equal(row.valores[columna],null,
          'el driver '+row.driver_id+' no pide '+columna+', asi que no puede declararla ('+
          e.id+' trae '+JSON.stringify(row.valores[columna])+')');
      }
    }
  }
  assert.ok(revisadas>=COLUMNAS.length*2*CASOS.length,
    'se revisan todas las columnas de todas las filas, no una muestra');
});

test('las mediciones que el expediente SI declara siguen llegando',async()=>{
  // Sin esto, anular todas las columnas haria pasar la prueba anterior sin medir nada.
  const expedientes=JSON.parse(await filas());
  for(const e of expedientes){
    const tarifa=e.rows.find(x=>x.driver_id==='ED14');
    const herramienta=e.rows.find(x=>x.driver_id==='ED12');
    assert.ok(tarifa,'el expediente declara capacidad practica: '+e.id);
    assert.ok(herramienta,'el expediente declara coste de herramienta: '+e.id);
    assert.ok(Number(tarifa.valores.capacity_cost_rate_eur_hour)>0,
      'la tarifa de capacidad es una medicion real, no un hueco: '+e.id);
    assert.ok(Number(herramienta.valores.current_tool_cost_eur_annual)>0,
      'el coste anual de herramienta es una medicion real, no un hueco: '+e.id);
  }
});

// La invariante de forma de arriba no basta: ED12 SI pide ahorro de caja, asi que un 0
// fabricado en esa columna le parece legitimo. Lo que distingue una medicion real de una
// inventada no es el driver, es si el expediente la declara. Unica fuente: el bloque
// `economics` del propio caso en uat/cases/*.json.
const ORIGEN={
  // 2026-12-16: la tarifa deja de ser un unico `rate` para todo el proceso y pasa a ser un mapa
  // `rates` de rol a EUR/hora. Los tres expedientes declaraban un solo rol aunque su mapa usa dos
  // o tres actores, asi que el motor solo podia valorar los pasos de ese rol. La regla no cambia:
  // la columna solo puede llegar si el caso la declara en su bloque economics.
  capacity_cost_rate_eur_hour:'rates',
  current_tool_cost_eur_annual:'toolAnnual',
  // 2026-12-16: el expediente de facturas declara sus HORAS anuales, que son las del propio mapa
  // de proceso, para que el business case oficial deje de salir vacio. Siguen la misma regla que
  // las demas columnas: solo pueden llegar si el caso las declara en su bloque economics. Los
  // otros dos expedientes no las declaran, asi que para ellos siguen prohibidas.
  annual_active_hours:'activeHours',
  annual_wait_hours:'waitHours',
};

test('el sembrador solo rellena columnas que el caso declara en su propio JSON',async()=>{
  const fs=require('node:fs'),path=require('node:path');
  const expedientes=JSON.parse(await filas());
  assert.equal(expedientes.length,CASOS.length);
  for(let i=0;i<CASOS.length;i++){
    const caso=CASOS[i];
    const declarado=JSON.parse(fs.readFileSync(
      path.join(__dirname,'..','uat/cases',caso+'.json'),'utf8')).economics||{};
    for(const [columna] of COLUMNAS){
      const clave=ORIGEN[columna];
      const permitida=clave!==undefined&&declarado[clave]!==undefined&&declarado[clave]!==null;
      if(permitida)continue;
      for(const row of expedientes[i].rows)
        assert.equal(row.valores[columna],null,
          caso+' no declara '+columna+(clave?' (falta la clave '+clave+')':' en su bloque economics')+
          ', asi que ninguna fila puede afirmarla; el driver '+row.driver_id+' trae '+
          JSON.stringify(row.valores[columna]));
    }
    // Y lo que el caso si declara tiene que haber llegado, para que anular todo no pase.
    // Solo se exige de las claves que ESTE caso declara: no todas las columnas valen para todos.
    for(const [columna,clave] of Object.entries(ORIGEN)){
      const valor=declarado[clave];
      if(valor===undefined||valor===null)continue;
      // Una clave puede declarar un mapa (rates: rol -> EUR/hora). Entonces se exige que TODOS
      // sus valores hayan llegado: con un solo rol presente la capacidad volveria a ser parcial.
      const esperados=typeof valor==='object'?Object.values(valor):[valor];
      for(const esperado of esperados)
        assert.ok(expedientes[i].rows.some(r=>Number(r.valores[columna])===Number(esperado)),
          caso+' declara '+clave+' con el valor '+esperado+' y ninguna fila lo lleva en '+columna);
    }
  }
});
// [AUNEA-FE-UAT-ECON-DECLARADA-640] END
