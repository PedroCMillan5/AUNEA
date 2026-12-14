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

test('una duracion valida con linea base SI es comparable', ()=>{
  const r=comparar('30 min',3);
  assert.equal(r.comparable,true,'con "30 min" y linea base 3 tiene que poder compararse');
  assert.equal(r.baseline,3);
  assert.equal(r.future,30);
  assert.equal(r.delta,-27,'3 - 30 = -27: son 27 min mas, no menos');
});

test('acepta las formas que el consultor escribe de verdad', ()=>{
  for(const [txt,esperado] of [['30 min',30],['30min',30],['12,5 minutos',12.5],
      ['12.5 minuto',12.5],['  45 mins  ',45],['30 MIN',30]])
    assert.equal(comparar(txt,60).future,esperado,`"${txt}" deberia leerse como ${esperado}`);
});

test('lo que no es una duracion no es comparable', ()=>{
  for(const txt of ['','media hora','30','30 horas','-5 min','pendiente']){
    const r=comparar(txt,60);
    assert.equal(r.comparable,false,`"${txt}" no deberia ser comparable`);
    assert.equal(r.delta,null);
  }
});

test('sin linea base en el AS-IS no se compara, aunque la duracion sea valida', ()=>{
  for(const base of [null,undefined,'',-1,'tres'])
    assert.equal(comparar('30 min',base).comparable,false,`linea base ${JSON.stringify(base)}`);
  // pero lo escrito se conserva: la pantalla lo sigue mostrando como valor anterior
  assert.equal(comparar('30 min',null).escrito,'30 min');
});

test('una mejora da delta positivo', ()=>{
  const r=comparar('10 min',25);
  assert.equal(r.delta,15,'25 - 10 = 15 min menos por ejecucion');
});

test('no estima, no monetiza y no toca el expediente', ()=>{
  const item={futureTime:'30 min'}, paso={active_time:3};
  const antes=JSON.stringify({item,paso});
  const r=ctx.tobeFutureTimeComparison(item,paso);
  assert.equal(JSON.stringify({item,paso}),antes,'no puede modificar lo que recibe');
  assert.deepEqual(Object.keys(r).sort(),
    ['baseline','comparable','delta','escrito','future','hasBaseline'],
    'no devuelve euros ni ahorro: eso no es suyo');
});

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
