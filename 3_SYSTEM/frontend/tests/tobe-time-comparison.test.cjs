// La comparacion de tiempo futuro, ahora que es una funcion de dominio y no HTML.
// Antes vivia dentro de tobeFutureTimeReviewHtml con \\d en la expresion regular, asi que
// NUNCA podia coincidir: el consultor escribia "30 min" y la pantalla le decia que no se
// podia calcular. Esta prueba existe para que eso no pueda volver.
const {test}=require('node:test'),assert=require('node:assert');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');

const ctx=vm.createContext({console});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../domain/tobe-model.js'),'utf8'),ctx);
const comparar=(futureTime,active_time)=>
  ctx.tobeFutureTimeComparison({futureTime},{active_time});

test('PG11 y PG12 solo comparan hipótesis justificadas por ejecución',()=>{
  const item={futureTime:ctx.tobeMinutesInput('1,5'),futureTimeAssumption:'Ensayo local'};
  const compare=(patch={},step={active_time:3,wait_time:120})=>ctx.tobeDocumentedTime({...item,...patch},step);
  assert.equal(compare().delta,1.5);
  assert.equal(compare({futureTime:'0 min'}).delta,3);
  assert.equal(compare({futureTime:'4 min'}).delta,-1);
  assert.equal(compare({futureTime:'3 min'}).delta,0);
  for(const patch of [{futureTimeAssumption:' '},{isAddition:true},{transformation:'Se elimina'},{futureTime:'dos horas'}])
    assert.equal(compare(patch).delta,null);
  assert.equal(compare({},{active_time:' '}).delta,null);
  assert.equal(compare({isAddition:true}).estimated,1.5);
});
