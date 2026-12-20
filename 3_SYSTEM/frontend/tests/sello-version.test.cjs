// [AUNEA-UAT-BUILD-STAMP-680] START — El sello de versión no puede mentir
// PURPOSE: Garantizar que lo que la aplicación dice estar ejecutando es lo que ejecuta.
// SOURCE: tools/aunea-version.cjs; core/version.js; boot.js; ui/shell.js pages.admin.
// INPUTS: el generador importado como módulo y el runtime modular en DOM aislado.
// OUTPUTS: assertions sobre la huella escrita, el título de la pestaña y Admin / Auditoría.
// SIDE_EFFECTS: ninguno; no escribe core/version.js, sólo lo compara.
// CHANGE_RISK: LOW.
// NOTE: el propietario abrió la aplicación tras un push y dijo «la veo igual». El sello existe
// para que pueda distinguir el código recién traído de una copia anterior del navegador, así que
// un sello desfasado es peor que no tenerlo: engañaría justo en el momento en que se consulta.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {bootRuntime,seedCase}=require('./runtime-harness.cjs');

// Se importa el cálculo del generador en vez de rehacerlo aquí: si viviera en dos sitios, esta
// guarda podría dar por bueno un sello que `node tools/aunea-version.cjs` no produce.
const generador=require('../../../tools/aunea-version.cjs');

const SELLO=path.join(__dirname,'..','core','version.js');
const REMEDIO='Ejecuta: node tools/aunea-version.cjs';

function selloEscrito(){
  const texto=fs.readFileSync(SELLO,'utf8');
  const digest=texto.match(/digest:'([0-9a-f]{8})'/);
  const files=texto.match(/files:(\d+)/);
  const date=texto.match(/date:'(\d{4}-\d{2}-\d{2})'/);
  assert.ok(digest&&files&&date,`core/version.js no tiene la forma que escribe el generador. ${REMEDIO}`);
  return {digest:digest[1],ficheros:Number(files[1]),date:date[1]};
}

test('la huella escrita es la del frontend que hay en disco',()=>{
  const calculada=generador.huella();
  const escrita=selloEscrito();
  assert.equal(escrita.digest,calculada.digest,
    `El sello de core/version.js no corresponde al código actual del frontend: dice ${escrita.digest} y el código da ${calculada.digest}. ${REMEDIO}`);
  assert.equal(escrita.ficheros,calculada.ficheros,
    `El sello cuenta ${escrita.ficheros} ficheros y el frontend tiene ${calculada.ficheros}. ${REMEDIO}`);
});

test('la huella cubre todo lo que el navegador carga, y nada más',()=>{
  const entradas=generador.entradas();
  const manifiesto=JSON.parse(fs.readFileSync(path.join(__dirname,'..','module-manifest.json'),'utf8'));
  // La página y sus hojas de estilo también cambian lo que se ve, así que entran en la huella.
  for(const fijo of ['index.html','styles.css','ui-system.css'])
    assert.ok(entradas.includes(fijo),`${fijo} tiene que entrar en la huella: cambia lo que el navegador sirve`);
  for(const m of manifiesto.modules){
    if(m.path==='core/version.js')continue;
    assert.ok(entradas.includes(m.path),`${m.path} está en el manifiesto y no entra en la huella`);
  }
  // El fichero donde se escribe el resultado queda fuera: incluirlo haría el cálculo circular.
  assert.ok(!entradas.includes('core/version.js'),'core/version.js no puede entrar en su propia huella');
  const hojas=[...fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8').matchAll(/<link rel="stylesheet" href="([^"]+\.css)">/g)].length;
  assert.equal(entradas.length,manifiesto.modules.length-1+1+hojas,
    'la huella son los módulos del manifiesto menos el propio sello, más la página y todas sus hojas de estilo');
});

test('cambiar un módulo mueve la huella, y mover código de sitio también',()=>{
  const leer=rel=>fs.readFileSync(path.join(generador.raiz,rel));
  assert.equal(generador.huellaDeLectura(leer).digest,generador.huella().digest,
    'leer el árbol tal cual tiene que dar la misma huella que el generador');

  // Un byte de más en un solo módulo. No se escribe nada: se le da al cálculo una lectura
  // distinta, así que esta prueba no puede desestabilizar a las que corren en paralelo.
  const tocado=rel=>rel==='pages/tobe.js'
    ?Buffer.concat([leer(rel),Buffer.from('\n// un byte de más\n')])
    :leer(rel);
  assert.notEqual(generador.huellaDeLectura(tocado).digest,generador.huella().digest,
    'si tocar un módulo no mueve la huella, el sello no distingue una versión de otra y no sirve de nada');

  // El nombre entra en la huella: el mismo código en otro fichero es un cambio, porque cambia
  // el orden de carga, que es un contrato.
  const intercambiado=rel=>rel==='core/i18n.js'?leer('core/state.js'):rel==='core/state.js'?leer('core/i18n.js'):leer(rel);
  assert.notEqual(generador.huellaDeLectura(intercambiado).digest,generador.huella().digest,
    'mover código de un módulo a otro tiene que mover la huella');
});

test('el sello se ve en la pestaña y en Admin, con qué hacer si no cambia',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);

  const escrito=selloEscrito();
  assert.match(h.d.title,new RegExp(escrito.digest),
    'el título de la pestaña lleva la huella: es el único sitio visible desde cualquier superficie que no entra en las capturas congeladas');
  const [a,m,dd]=escrito.date.split('-');
  assert.match(h.d.title,new RegExp(`${dd}/${m}/${a}`),
    'la fecha va en el título para poder juzgar que una copia es vieja sin comparar huellas');

  h.open('admin');
  const texto=h.text();
  assert.match(texto,new RegExp(escrito.digest),'Admin / Auditoría enseña el sello');
  assert.match(texto,/Ctrl\+Shift\+R/,
    'decir la huella sin decir qué hacer cuando no cambia deja al consultor igual que antes');
  assert.equal(h.errors.length,0,h.errors.join('\n'));
});
// [AUNEA-UAT-BUILD-STAMP-680] END
