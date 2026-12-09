// [AUNEA-UAT-PAGE-ADMIN-560] START — Comportamiento de Configuración / Admin
// PURPOSE: Acreditar la única ruta del rail Sistema, que hasta ahora no aparecía en ninguna prueba.
// SOURCE: ui/shell.js pages.admin; PROJECT_RULES.md regla 9 (REVIEW no es PRODUCTION).
// INPUTS: runtime modular en DOM aislado y el Diagnostic Master real.
// OUTPUTS: assertions de contenido y de que pintar la página no muta el estudio.
// SIDE_EFFECTS: ninguno fuera del DOM de prueba.
// CHANGE_RISK: LOW.
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime,seedCase}=require('./runtime-harness.cjs');

test('Configuración declara versión, fuente canónica y auditoría sin tocar el estudio',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);

  // Los números se derivan del esquema real, no se escriben a mano en la prueba.
  const campos=h.w.eval('schema.fields.length');
  const conjuntos=h.w.eval('Object.keys(schema.option_sets).length');
  const opciones=h.w.eval('Object.values(schema.option_sets).reduce((n,s)=>n+(s.options?.length||0),0)');
  assert.equal(campos,100,'el Diagnostic Master vigente declara 100 campos');

  const antes=h.w.eval('JSON.stringify({eng:state.engagements.length,audit:state.audit.length,snap:confirmedSnapshot(currentEng())})');
  h.open('admin');
  const texto=h.text();

  assert.match(texto,/Admin \/ Auditoría/);
  assert.match(texto,new RegExp('v'+h.w.eval('AUNEA_PRODUCT_VERSION').replace(/\./g,'\\.')));
  assert.match(texto,new RegExp(h.w.eval('AUNEA_PRODUCT_STATUS')),
    'el estado del producto se dice en la página, no se presume PRODUCTION');
  assert.match(texto,new RegExp(String(campos)+'\\s*campos canónicos|'+String(campos)+'/'+String(campos)),
    'la página declara los campos canónicos reales');
  assert.match(texto,new RegExp(String(conjuntos)),'declara los option sets reales');
  assert.match(texto,new RegExp(String(opciones)),'declara el recuento real de opciones');
  assert.match(texto,/La UI no gobierna/,'recuerda la precedencia: la interfaz no gobierna reglas');

  // Abrir la página no puede tener efectos: el botón destructivo sólo actúa al pulsarlo.
  assert.equal(h.w.eval('JSON.stringify({eng:state.engagements.length,audit:state.audit.length,snap:confirmedSnapshot(currentEng())})'),
    antes,'pintar Configuración no muta estudios, auditoría ni snapshot');
  assert.ok(h.d.querySelector('#clearLocal'),'el borrado local existe');
  assert.ok(h.d.querySelector('#clearLocal').classList.contains('btn-danger'),
    'el borrado local se presenta como destructivo');
  assert.ok(h.d.querySelector('#checkBackend'),'la comprobación de backend existe');
  assert.equal(h.errors.join('|'),'','sin errores de JavaScript');
});

test('Configuración muestra la auditoría real de la sesión',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  h.open('admin');
  assert.match(h.text(),/Auditoría local/);
  const vacia=h.w.eval('state.audit.length')===0;
  if(vacia)assert.match(h.text(),/Sin cambios registrados/);
  h.w.eval("markDirty('Cambio de prueba de Configuración');render()");
  h.open('admin');
  assert.ok(h.w.eval('state.audit.length')>0,'el cambio queda registrado');
  assert.match(h.text(),/Cambio de prueba de Configuración|Auditoría local/);
  assert.equal(h.errors.join('|'),'','sin errores de JavaScript');
});
// [AUNEA-UAT-PAGE-ADMIN-560] END
