// [AUNEA-FE-FIRMAS-LITERALES-620] START — que la suite no vuelva a agarrarse a la forma del codigo.
// PURPOSE: una asercion como assert.match(src,/function diagnosticOutputFreshness\(e\)/) no
//   comprueba que el diagnostico detecte estar obsoleto: comprueba que en el fichero esta escrita
//   esa firma, letra por letra. Renombra el parametro y falla aunque el software funcione igual.
//   Llegaron a ser 103; se retiraron 77 cuya funcion la suite ya ejecutaba. Esto impide que la
//   cuenta vuelva a subir sola, que es lo que paso durante cuatro meses sin que nadie mirara.
// SOURCE: docs/AUNEA_FUNCIONALIDADES.md (columna «Protegida»); tools/aunea-cobertura.cjs.
// INPUTS: el texto de los propios ficheros de prueba.
// OUTPUTS: falla nombrando el fichero que se pasa de su cupo y que hacer en su lugar.
// BOUNDARY: no juzga las reglas de frontera (assert.doesNotMatch de que una funcion no vive en tal
//   modulo): eso NO lo sustituye ejecutar, porque ejecutar no prueba en que modulo esta.
// CHANGE_RISK: LOW.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const DIR=__dirname;

// Las tres formas de afirmar que una firma esta escrita en el fichero.
const FORMAS=[
  /assert\.match\([^,]+,\s*\/function [a-zA-Z_]/,
  /assert\.[a-zA-Z]+\([^;]*includes\('function [a-zA-Z_]/,
  /assert\.[a-zA-Z]+\([^;]*indexOf\('function [a-zA-Z_]/,
];

// Cupo por fichero: lo que habia el 2026-12-14, despues de retirar 77. Para que esto baje, se
// convierte la asercion en una de comportamiento y se baja el numero. Nunca se sube.
const CUPO={
  'backend-discovery-v1.test.cjs':1,
  'companies-ui-v2.test.cjs':1,
  'completion-model-v1.test.cjs':2,
  'crm-list-viewport-v1.test.cjs':2,
  'crm-v1.test.cjs':1,
  'dropdown-contract-v1.test.cjs':2,
  'internal-work-p0.test.cjs':1, // El segundo contrato se trasladó a pg10-baseline.
  'pg10-baseline.test.cjs':1,
  'module-manifest.test.cjs':6,
  'pain-candidates-v1.test.cjs':1,
  'pg11-global-overview.test.cjs':1,
  'pg11-module-boundaries.test.cjs':2,
  'pg12-overlay.test.cjs':1,
  'process-layer-v2.test.cjs':1,
  'process-v1.test.cjs':2,
  'risk-capture-v1.test.cjs':3,
  'session-display-v1.test.cjs':2,
  'shell-reference-v1.test.cjs':1,
  'uat-study-phase2-v1.test.cjs':1,
};

function cuenta(){
  const out=new Map();
  for(const f of fs.readdirSync(DIR).filter(x=>x.endsWith('.test.cjs'))){
    if(f===path.basename(__filename))continue;   // esta misma prueba trae un ejemplo en su cabecera
    const lineas=fs.readFileSync(path.join(DIR,f),'utf8').split('\n');
    const sitios=[];
    lineas.forEach((l,i)=>{
      if(/^\s*(\/\/|\*)/.test(l))return;          // un comentario no afirma nada
      if(FORMAS.some(r=>r.test(l)))sitios.push(i+1);
    });
    if(sitios.length)out.set(f,sitios);
  }
  return out;
}

test('ningun fichero de prueba fija mas firmas literales que su cupo',()=>{
  const actual=cuenta(),exceso=[];
  for(const [f,sitios] of actual){
    const cupo=CUPO[f]??0;
    if(sitios.length>cupo)
      exceso.push(`${f}: ${sitios.length} firmas literales y el cupo es ${cupo} (lineas ${sitios.join(', ')})`);
  }
  assert.deepEqual(exceso,[],
    'Una asercion sobre el texto fuente no comprueba comportamiento: se rompe al renombrar y no\n'+
    'detecta que el software deje de funcionar. En su lugar, ejercita la funcion y comprueba su\n'+
    'efecto; mira tests/acciones-sin-red.test.cjs como ejemplo. Si de verdad hace falta fijar el\n'+
    'texto, sube el cupo de ese fichero aqui y explica por que en el commit.\n'+
    'Exceso:\n  '+exceso.join('\n  '));
});

test('el cupo no nombra ficheros que ya no fijan ninguna firma', ()=>{
  const actual=cuenta();
  const sobran=Object.keys(CUPO).filter(f=>!actual.has(f));
  assert.deepEqual(sobran,[],
    'Estos ficheros ya no fijan firmas literales: quita su linea del CUPO para que el cupo no\n'+
    'guarde sitio para volver a meterlas. Sobran: '+sobran.join(', '));
});

test('el cupo de cada fichero coincide con lo que hay, para que solo pueda bajar',()=>{
  const actual=cuenta(),desajuste=[];
  for(const [f,cupo] of Object.entries(CUPO)){
    const hay=(actual.get(f)||[]).length;
    if(hay&&hay<cupo)desajuste.push(`${f}: el cupo dice ${cupo} y solo quedan ${hay}`);
  }
  assert.deepEqual(desajuste,[],
    'Se retiraron firmas y el cupo se quedo alto, asi que deja sitio para volver a meterlas.\n'+
    'Bajalo a lo que hay. Desajuste:\n  '+desajuste.join('\n  '));
});
// [AUNEA-FE-FIRMAS-LITERALES-620] END
