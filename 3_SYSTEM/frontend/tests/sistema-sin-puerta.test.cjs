// [AUNEA-UAT-SYSTEM-GATES-700] START — Lo que el servidor sabe, con puerta desde Admin
// PURPOSE: Tres capacidades del backend estaban construidas, probadas y sin un solo llamante en
//          todo el frontend: el registro de reglas cargado en el servidor, la traza de cálculos de
//          motor y la aceptación canónica. Admin decía enseñar «fuente canónica, persistencia y
//          trazabilidad» y sólo enseñaba lo del propio navegador. Esta prueba fija que las tres
//          tienen puerta, que el clic las llama de verdad y que un fallo del servidor se lee como
//          motivo en vez de romper la página.
// SOURCE: api.py /registry/status, /v1/audit/runs, /v1/uat/run; registry.py rule_bundle_version();
//         DEC-041/055. El cotejo de versión reutiliza la comparación que el producto ya hace en
//         pages/results-official.js 295,300 y domain/result-context.js 9, pero contra el servidor.
// INPUTS: runtime modular en DOM aislado; fetch sustituido, sin backend real.
// OUTPUTS: assertions sobre los tres paneles, el cotejo de reglas y el recorrido clic→pantalla.
// SIDE_EFFECTS: ninguno fuera del DOM de prueba.
// CHANGE_RISK: MEDIUM.
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime,seedCase,sealSynthetic}=require('./runtime-harness.cjs');

const texto=h=>h.w.document.body.textContent.replace(/\s+/g,' ');

// Lo que devuelven de verdad los tres endpoints (api.py 214, 383, 232 y store.py 229).
// 2026-12-19: v0.10 al ofrecer el multiagente desde N3: tres altas (ACT07, MAP-ACT07,
// OPT-SYS-N3-I3 y OPT-SYS-N4-I3) y una baja (OPT-SYS-I3), 191 -> 194 filas.
// 2026-12-18: v0.9 al pasar la tarifa de esfuerzo a 100 EUR/hora (CFG-P02). Los recuentos no
// cambian: la herramienta del registro solo cambia valores y falla si cambia la forma.
const REGISTRO={version:'v0.10',tables:11,rows:194};
const TRAZA=[{id:1,engagement_id:'E1',engine:'EconomicsEngine',input_hash:'abcdef0123456789',
  output_hash:'9876543210fedcba',status:'COMPLETED',created_at:'2026-12-15T10:00:00'}];
const ACEPTACION={suite:'canonical',isolated:true,fixture_count:12,assertion_count:48,
  pass_count:47,fail_count:1,pass:false,
  fixtures:[{test_id:'UAT-07',title:'Riesgo residual con aprobación',assertions:4,pass:false},
    {test_id:'UAT-01',title:'Cobertura de entradas',assertions:6,pass:true}]};

// Sustituye fetch para que las sondas devuelvan lo que decide cada prueba. Es lo que permite
// comprobar el recorrido entero, del clic a la pantalla, sin levantar el backend.
function serviranda(h,respuestas){
  h.w.eval(`window.fetch=async(url)=>{
    const r=${JSON.stringify(respuestas)};
    const clave=Object.keys(r).find(k=>String(url).includes(k));
    if(!clave)return {ok:false,status:404,json:async()=>({})};
    if(r[clave]===null)throw new Error('sin servidor');
    return {ok:true,status:200,json:async()=>r[clave]};
  };`);
}

async function pulsa(h,cual,patron){
  h.click(`[data-system-gate="${cual}"]`);
  await h.until(()=>patron.test(texto(h)));
}

async function enAdmin(t){
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);
  h.w.eval(`state.backendUrl='http://127.0.0.1:8017';state.activePage='admin';render();`);
  return h;
}

// La aceptación del servidor vive en UAT / QA, junto al recorrido de navegador, no en Admin.
async function enUat(t){
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);
  h.w.eval(`state.backendUrl='http://127.0.0.1:8017';state.activePage='uat';render();`);
  return h;
}

function conReglas(h,version){
  h.w.eval(`(()=>{const e=currentEng();
    e.diagnosticOutput={rule_bundle_version:${JSON.stringify(version)}};render();})()`);
}

test('las tres capacidades tienen puerta, cada una donde le toca', async (t)=>{
  const h=await enAdmin(t);
  for(const cual of ['registry','runs'])
    assert.ok(h.w.document.querySelector(`[data-system-gate="${cual}"]`),`falta el botón de ${cual} en Admin`);
  const t0=texto(h);
  assert.match(t0,/Reglas cargadas/);
  assert.match(t0,/Traza de cálculos del servidor/);
  // Sin consultar no se inventa nada: se dice que no se ha preguntado y por qué importa.
  assert.match(t0,/El servidor es quien carga las reglas/);
  // La aceptación no va en Configuración: va en la página que se llama UAT / QA.
  assert.equal(h.w.document.querySelector('[data-system-gate="acceptance"]'),null);
  assert.equal(h.errors.length,0,h.errors.join(' | '));

  const u=await enUat(t);
  assert.ok(u.w.document.querySelector('[data-system-gate="acceptance"]'),'falta el botón de aceptación en UAT / QA');
  assert.match(texto(u),/comprueba los motores, aislada de él/);
  assert.equal(u.errors.length,0,u.errors.join(' | '));
});

test('el clic lee el registro del servidor y lo enseña', async (t)=>{
  const h=await enAdmin(t);
  serviranda(h,{'/registry/status':REGISTRO});
  conReglas(h,'v0.10');
  await pulsa(h,'registry',/Reglas del servidor/);
  const t1=texto(h);
  assert.match(t1,/Reglas del servidor: v0\.10/);
  assert.match(t1,/11 tablas y 194 filas/);
  // Los recuentos no son comparables con los del navegador: decirlo es parte de la honestidad.
  assert.match(t1,/No son comparables con las de este navegador/);
  assert.equal(h.errors.length,0,h.errors.join(' | '));
});

test('coteja la versión del servidor con la que calculó el diagnóstico', async (t)=>{
  const h=await enAdmin(t);
  serviranda(h,{'/registry/status':REGISTRO});

  conReglas(h,'v0.10');
  await pulsa(h,'registry',/Reglas del servidor/);
  assert.match(texto(h),/las mismas reglas que el servidor tiene cargadas ahora/);
  assert.doesNotMatch(texto(h),/vuelve a calcularlo/);

  // El caso que de verdad importa: el diagnóstico se calculó con otras reglas.
  conReglas(h,'v0.7');
  assert.match(texto(h),/se calculó con v0\.7 y el servidor tiene cargado v0\.10/);
  assert.match(texto(h),/vuelve a calcularlo antes de enseñar nada/);
  assert.equal(h.errors.length,0,h.errors.join(' | '));
});

test('la traza del servidor se lee y se distingue de la auditoría local', async (t)=>{
  const h=await enAdmin(t);
  serviranda(h,{'/v1/audit/runs':TRAZA});
  await pulsa(h,'runs',/registrad/);
  const t1=texto(h);
  assert.match(t1,/1 cálculo registrado en el servidor/);
  assert.match(t1,/EconomicsEngine/);
  assert.match(t1,/entrada abcdef012345/);
  // Las dos trazas conviven: la del servidor no sustituye a la local ni al revés.
  assert.match(t1,/Auditoría local/);
  assert.equal(h.errors.length,0,h.errors.join(' | '));
});

test('la aceptación del servidor dice cuántas pasan y cuál falla', async (t)=>{
  const h=await enUat(t);
  serviranda(h,{'/v1/uat/run':ACEPTACION});
  await pulsa(h,'acceptance',/comprobaciones/);
  const t1=texto(h);
  assert.match(t1,/Aceptación fallida: 47 de 48 comprobaciones/);
  assert.match(t1,/UAT-07/);
  // Sólo los fallos: listar los 12 casos enterraría el único que importa.
  assert.doesNotMatch(t1,/UAT-01/);
  assert.equal(h.errors.length,0,h.errors.join(' | '));
});

test('si el servidor no responde se lee el motivo y la página sigue en pie', async (t)=>{
  const h=await enAdmin(t);
  serviranda(h,{'/registry/status':null});
  await pulsa(h,'registry',/No se pudo leer/);
  const t1=texto(h);
  assert.match(t1,/No se pudo leer \/registry\/status/);
  // La página no se rompe: el resto de Admin sigue ahí.
  assert.match(t1,/Auditoría local/);
  assert.match(t1,/Qué versión estás viendo/);
  assert.equal(h.errors.length,0,h.errors.join(' | '));
});
// [AUNEA-UAT-SYSTEM-GATES-700] END
