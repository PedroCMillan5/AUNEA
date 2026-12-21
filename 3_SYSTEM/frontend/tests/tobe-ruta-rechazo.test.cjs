// [AUNEA-FE-APPROVAL-ROUTE-630] START — la aprobacion heredada puede dibujar su ruta NO
// PURPOSE: El mapa del TO-BE decidia si ofrecer el boton «Ruta NO» comparando el tipo a mano
//          (step_type==='ST04'), asi que una APROBACION heredada del AS-IS (ST05) se quedaba
//          sin boton, mientras el panel de rutas de al lado si pedia esa ruta porque usa
//          processDecisionStep. El software exigia un camino que no dejaba dibujar. Se alcanza
//          con datos reales: el expediente de facturas trae «Aprobar factura por direccion»,
//          que es justo el paso cuya ruta de rechazo decidio el propietario (vuelve a Finanzas).
// SOURCE: OS_STEP_TYPE ST04/ST05; domain/process.js processDecisionStep; DF041/DF043;
//         AUNEA-FE-ASIS-BRANCH-TYPE-550 (la misma regla en la puerta del AS-IS).
// INPUTS: runtime modular en DOM aislado y caso sintetico de facturas, sin backend vivo.
// OUTPUTS: assertions sobre el mapa, el panel de rutas y la coincidencia entre ambos.
// SIDE_EFFECTS: ninguno fuera del DOM de prueba.
// CHANGE_RISK: LOW.
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime,seedCase,sealSynthetic}=require('./runtime-harness.cjs');

// Mismo arranque que tobe-fast-path: expediente sellado y borrador de TO-BE recien creado.
async function borradorNuevo(h){
  await seedCase(h);
  sealSynthetic(h);
  h.w.eval(`(()=>{const e=currentEng();
    e.diagnosticOutput={optimal_scenario:{scenario_id:'S'},quote:{status:'OK'}};
    e.lastEngineSnapshotVersion=confirmedSnapshot(e).version;
    if(typeof engineGateFingerprint==='function')e.lastEngineGateFingerprint=engineGateFingerprint(e);
    createTobeDraft(e);state.activePage='tobe';render();})()`);
}

// El proceso futuro (columna izquierda, 2026-12-21) sustituye al lienzo: cada decisión enseña sus
// dos rutas, y se editan en la ficha de la actividad.
const rutasDelMapa=h=>[...h.w.document.querySelectorAll('.tobe-process-flow .tobe-pf-row')]
  .reduce((acc,row)=>{
    const id=row.querySelector('[data-tobe-select]')?.getAttribute('data-tobe-select');
    // Una actividad lineal sólo tiene su ruta siguiente, que el flujo dibuja como la línea vertical.
    const branches=[...row.querySelectorAll('[data-tobe-flow-route]')].map(x=>x.getAttribute('data-tobe-flow-route'));
    if(id)acc[id]=branches.length?branches:['normal'];
    return acc;
  },{});

const tiposFuturos=h=>JSON.parse(h.w.eval(
  "JSON.stringify(Object.fromEntries(tobeFutureSteps(currentEng(),latestTobe(currentEng()))"
  +".map(s=>[String(s.id),String(s.step_type)])))"));

test('el mapa del TO-BE ofrece las dos rutas de una aprobacion heredada',async()=>{
  const h=await bootRuntime();
  try{
    await borradorNuevo(h);
    const tipos=tiposFuturos(h),mapa=rutasDelMapa(h);
    const aprobacion=Object.keys(tipos).find(id=>tipos[id]==='ST05');
    assert.ok(aprobacion,'el expediente de facturas debe traer una aprobacion heredada');
    assert.ok(mapa[aprobacion],'la aprobacion debe aparecer en el mapa');
    assert.ok(mapa[aprobacion].includes('exception'),
      'una aprobacion puede no autorizarse: el mapa debe dejar conectar su ruta NO, y no lo hacia');
    assert.ok(mapa[aprobacion].includes('normal'),'tambien conserva su ruta principal');
    assert.equal(h.errors.length,0,'sin errores de JavaScript');
  }finally{await h.close()}
});

// La invariante que de verdad protege: las DOS superficies tienen que pedir lo mismo. El
// defecto no era que faltara una regla, era que el mapa y el panel usaban reglas distintas.
test('el mapa y el panel de rutas piden exactamente las mismas rutas',async()=>{
  const h=await bootRuntime();
  try{
    await borradorNuevo(h);
    const mapa=rutasDelMapa(h);
    for(const id of Object.keys(mapa)){
      h.click('[data-tobe-select="'+id+'"]');
      const panel=[...h.w.document.querySelectorAll('[id^=tobeRoute_],[name^=tobeRoute_]')]
        .map(x=>String(x.id||x.name))
        .filter(n=>n.endsWith('_'+id))
        .map(n=>n.split('_')[1]);
      assert.deepEqual([...new Set(panel)].sort(),[...new Set(mapa[id])].sort(),
        'el mapa y el panel discrepan en las rutas de '+id);
    }
    assert.equal(h.errors.length,0,'sin errores de JavaScript');
  }finally{await h.close()}
});
// [AUNEA-FE-APPROVAL-ROUTE-630] END
