// [AUNEA-TEST-TEST-MAP-895] START — El mapa de pruebas por modulo esta al dia y no tiene agujeros
// PURPOSE: npm run t:cambios lanza solo las pruebas que el mapa asocia a lo que has cambiado. Si
//          un modulo nuevo no esta en el mapa, la herramienta lanza la suite entera; pero si el mapa
//          se queda viejo en silencio, nadie lo sabria. Esta guarda falla en cuanto el conjunto de
//          modulos del producto y el del mapa dejan de coincidir, y dice que hay que rehacerlo.
// SOURCE: tools/aunea-mapa-pruebas.cjs; tests/mapa-pruebas.json; module-manifest.json; index.html.
// INPUTS: el mapa generado y la lista viva de modulos y hojas de estilo.
// OUTPUTS: assertions sobre cobertura del mapa, pruebas existentes y la seleccion de seguridad.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {seleccion,modulosProducto,regiones}=require('../../../tools/aunea-mapa-pruebas.cjs');
const mapa=JSON.parse(fs.readFileSync(path.join(__dirname,'mapa-pruebas.json'),'utf8'));
const REHACER='rehaz el mapa con: npm run t:mapa';

test('cada modulo y hoja del producto esta en el mapa, con pruebas o declarado sin prueba',()=>{
  const vivos=new Set(modulosProducto());
  const enMapa=new Set([...Object.keys(mapa.modulos),...mapa.sinPrueba]);
  assert.deepEqual([...vivos].filter(m=>!enMapa.has(m)),[],`modulos fuera del mapa; ${REHACER}`);
  assert.deepEqual([...enMapa].filter(m=>!vivos.has(m)),[],`el mapa nombra modulos retirados; ${REHACER}`);
});

test('las pruebas que nombra el mapa existen',()=>{
  const faltan=mapa.pruebas.filter(p=>!fs.existsSync(path.join(__dirname,p)));
  assert.deepEqual(faltan,[],`el mapa nombra pruebas que ya no existen; ${REHACER}`);
});

test('ante lo que el mapa no puede razonar, se lanza la suite entera',()=>{
  for(const f of ['module-manifest.json','index.html','tests/runtime-harness.cjs','pages/no-existe.js'])
    assert.ok(seleccion([f]).todo,`${f} deberia forzar la suite entera`);
  assert.deepEqual(seleccion(['tests/mapa-pruebas.test.cjs'],false).pruebas,['mapa-pruebas.test.cjs']);
});

test('una linea solo cuenta como de una funcion si queda dentro de su cuerpo sangrado',()=>{
  const r=regiones(['function a(){','  x();','}','const k=1;','function b(){ return 2; }','let z;'].join('\n'));
  assert.deepEqual(r,['a','a','a',null,'b',null]);
});
// [AUNEA-TEST-TEST-MAP-895] END
