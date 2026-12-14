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

const rutasDelMapa=h=>[...h.w.document.querySelectorAll('[data-tobe-connect]')]
  .reduce((acc,b)=>{
    const id=b.getAttribute('data-tobe-connect');
    (acc[id]||(acc[id]=[])).push(b.getAttribute('data-tobe-kind'));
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

test('una decision heredada sigue ofreciendo las dos, y una actividad normal solo una',async()=>{
  const h=await bootRuntime();
  try{
    await borradorNuevo(h);
    const tipos=tiposFuturos(h),mapa=rutasDelMapa(h);
    const decision=Object.keys(tipos).find(id=>tipos[id]==='ST04');
    assert.ok(decision,'el expediente debe traer una decision heredada');
    assert.ok(mapa[decision].includes('exception')&&mapa[decision].includes('normal'),
      'la decision conserva sus dos rutas');
    const normales=Object.keys(tipos).filter(id=>tipos[id]==='ST02');
    assert.ok(normales.length,'debe haber actividades sin bifurcacion');
    for(const id of normales)
      assert.deepEqual(mapa[id],['normal'],
        'una actividad que no se bifurca no debe ofrecer ruta NO: '+id);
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
