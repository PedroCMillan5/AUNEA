// [AUNEA-UAT-CATALOGO-SYNC-731] START — El catálogo de funcionalidades no puede quedarse viejo
// PURPOSE: docs/AUNEA_FUNCIONALIDADES.md se genera desde tools/aunea-funcionalidades.cjs, pero
//          nada comprobaba que el fichero versionado siguiera siendo lo que el generador escribe.
//          Resultado medido el 16/12: tres filas describían defectos ya cerrados (D1b, D4) y dos
//          citaban el defecto equivocado, así que el propietario leía trabajo pendiente que no
//          existía. Era el mismo agujero que el sello de versión ya tenía tapado.
// SOURCE: tools/aunea-funcionalidades.cjs; misma disciplina que tests/sello-version.test.cjs.
// INPUTS: el generador, ejecutado contra una salida temporal para no tocar el fichero versionado.
// OUTPUTS: assertion de igualdad byte a byte y del recuento de la cabecera.
// SIDE_EFFECTS: escribe en el directorio temporal del sistema. No toca docs/.
// CHANGE_RISK: LOW.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {execFileSync}=require('node:child_process');

const RAIZ=path.join(__dirname,'..','..','..');
const DOC=path.join(RAIZ,'docs','AUNEA_FUNCIONALIDADES.md');
const GEN=path.join(RAIZ,'tools','aunea-funcionalidades.cjs');
const REMEDIO='Ejecuta: node tools/aunea-funcionalidades.cjs';

function regenerado(){
  const salida=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'aunea-cat-')),'cat.md');
  execFileSync(process.execPath,[GEN],{env:{...process.env,AUNEA_FUNCIONALIDADES_OUT:salida},stdio:'pipe'});
  return fs.readFileSync(salida,'utf8');
}

test('el catálogo versionado es lo que el generador escribe hoy',()=>{
  assert.equal(fs.readFileSync(DOC,'utf8'),regenerado(),
    `docs/AUNEA_FUNCIONALIDADES.md no coincide con el generador. ${REMEDIO}`);
});

test('la cabecera cuenta las mismas funcionalidades que la tabla',()=>{
  const doc=fs.readFileSync(DOC,'utf8');
  const cab=doc.match(/\*\*(\d+) funcionalidades\.\*\* (\d+) completas · (\d+) a medias · (\d+) sin puerta/);
  assert.ok(cab,`la cabecera no tiene la forma que escribe el generador. ${REMEDIO}`);
  const [,total,completas,medias,sinPuerta]=cab.map(Number);
  // Si los tres estados no suman el total, la cabecera miente aunque cada fila sea correcta.
  assert.equal(completas+medias+sinPuerta,total,
    `la cabecera dice ${total} y los estados suman ${completas+medias+sinPuerta}. ${REMEDIO}`);
  const filas=(doc.match(/^\| \*\*[^|]+\| /gm)||[]).length;
  assert.equal(filas,total,`la tabla tiene ${filas} filas y la cabecera dice ${total}. ${REMEDIO}`);
});
// [AUNEA-UAT-CATALOGO-SYNC-731] END
