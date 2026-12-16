// [AUNEA-UAT-SYNC-KEY-WARNING-730] START — Perder la clave del estudio es irrecuperable, y se dice
// PURPOSE: El panel del expediente compartido decía qué PERMITE la clave («recuperar la última
//          versión en otro navegador») y callaba lo contrario: que sin el fichero .auneastudy la
//          copia del servidor no se puede descifrar. cipher() y write() sólo suben el blob cifrado
//          y remember() ya deja escrito que ninguna clave se copia al respaldo JSON ni al servidor,
//          así que el JSON rehace los datos pero NO descifra lo subido. Era un aviso de pérdida de
//          datos que faltaba. Esta prueba fija que está, y que no promete una recuperación falsa.
// SOURCE: services/study-sync.js cipher() 105, write() 135, remember() 150, saveTicket() 233.
// INPUTS: runtime modular en DOM aislado; sin servidor y sin Web Crypto real.
// OUTPUTS: assertions sobre el texto del panel en Configuración.
// SIDE_EFFECTS: ninguno fuera del DOM de prueba.
// CHANGE_RISK: LOW.
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime,seedCase,sealSynthetic}=require('./runtime-harness.cjs');

const texto=h=>h.w.document.body.textContent.replace(/\s+/g,' ');

async function enConfiguracion(t){
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);
  h.w.eval(`state.activePage='admin';render();`);
  return h;
}

test('el panel avisa de que sin el fichero de clave la copia del servidor no se recupera',async t=>{
  const h=await enConfiguracion(t);
  const t1=texto(h);
  // Lo que antes no estaba en ninguna parte: la consecuencia de perder el fichero.
  assert.match(t1,/pierdes el fichero de clave, la copia del servidor no se recupera/i);
  assert.match(t1,/\.auneastudy/);
  assert.equal(h.errors.length,0,h.errors.join(' | '));
});

test('dice por qué: el servidor guarda cifrado y nunca recibe la clave',async t=>{
  const t1=texto(await enConfiguracion(t));
  assert.match(t1,/servidor solo guarda el estudio cifrado/i);
  assert.match(t1,/nunca recibe la clave/i);
  // Sin esto el aviso sería una afirmación sin fundamento para quien lo lee.
  assert.match(t1,/nadie puede descifrar lo que hay subido/i);
});

test('señala el respaldo JSON como la única red que sí recupera',async t=>{
  const t1=texto(await enConfiguracion(t));
  assert.match(t1,/respaldo JSON/i);
  // El JSON lleva los datos en claro y NINGUNA clave (remember() 150): por eso rehace
  // el estudio pero no descifra lo subido. Prometer lo segundo sería mentir.
  assert.match(t1,/en claro, sin clave/i);
});

test('no promete recuperar la copia subida sin la clave',async t=>{
  const t1=texto(await enConfiguracion(t));
  const frases=t1.match(/[^.]*recuperar[^.]*\./gi)||[];
  for(const f of frases)
    assert.doesNotMatch(f,/servidor (la|lo) recupera|soporte|podemos recuperar|recuperamos/i,
      'una frase ofrece recuperar lo subido sin la clave: '+f.trim());
});
// [AUNEA-UAT-SYNC-KEY-WARNING-730] END
