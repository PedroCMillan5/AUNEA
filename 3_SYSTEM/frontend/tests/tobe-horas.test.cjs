// [AUNEA-TEST-TOBE-HOURS-961] START — «Horas para implantarlo» en el TO-BE.
// PURPOSE: fijar que el campo sale solo en las actividades que cambian, que la cifra del consultor
//          manda, que las horas viajan en el diseño y que la sugerencia sólo se pide con servidor.
// SOURCE: pages/tobe-hours.js, pages/comparison-impact.js, CFG-P10.
// INPUTS: runtime sin red. OUTPUTS: aserciones de comportamiento. SIDE_EFFECTS: ninguno. CHANGE_RISK: LOW.
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {buildRuntime}=require('./runtime-fixture.cjs');

const r=buildRuntime();
const run=src=>r.run(src);
const json=src=>JSON.parse(run('JSON.stringify('+src+')'));
const P=`{version:1,items:[{id:'i1',sourceStepId:'S1',transformation:'Se automatiza',futureTime:'2 min'},
  {id:'i2',sourceStepId:'S2',transformation:'Se mantiene'},{id:'i3',sourceStepId:'S3',transformation:'Se asiste con IA',implementationHours:'12,5'}]}`;

test('el campo sale sólo en las actividades que cambian', ()=>{
  run(`window.__p=${P}`);
  assert.equal(run(`tobeImplementationHoursHtml(__p,__p.items[1],true)`),'');
  const html=run(`tobeImplementationHoursHtml(__p,__p.items[0],true)`);
  assert.match(html,/Horas para implantarlo/);
  assert.match(html,/data-tobe-field="implementationHours"/);
  assert.match(html,/Se rellena sola al conectar con el servidor/);
});

test('la sugerencia del servidor se ve como automática; la del consultor manda', ()=>{
  run(`window.__p=${P};__auneaTobeHoursSuggestion={key:tobeHoursKey(__p),level:'N3',reference_hours:45,byId:{S1:30,S3:15}}`);
  const auto=run(`tobeImplementationHoursHtml(__p,__p.items[0],true)`);
  assert.match(auto,/Automática: 30 h\. Reparto de las 45 h de referencia del nivel N3/);
  assert.match(auto,/placeholder="30 h"/);
  assert.match(run(`tobeImplementationHoursHtml(__p,__p.items[2],true)`),/Ajustada por ti\. La automática era 15 h\./);
  assert.match(run(`tobeImplementationHoursHtml(__p,__p.items[2],false)`),/12,5 h \(ajustada\)/);
  // Cambiar el diseño deja la sugerencia sin vigencia: no se enseña una cifra de otro diseño.
  run(`__p.items[0].transformation='Se modifica'`);
  assert.equal(run(`tobeHoursSuggested(__p,__p.items[0])`),null);
});

test('las horas viajan al servidor como número, o vacías si no se han ajustado', ()=>{
  run(`window.__p=${P}`);
  assert.deepEqual(json(`tobeHoursActivities(__p).map(x=>[x.step_id,x.transformation,x.implementation_hours])`),
    [['S1','Se automatiza',null],['S2','Se mantiene',null],['S3','Se asiste con IA',12.5]]);
  assert.equal(run(`tobeHoursValue('abc')`),null);
});

test('sin servidor conectado no se pide nada', async()=>{
  run(`window.__calls=0;window.__fetch=fetch;fetch=async()=>{window.__calls++;return {ok:false,json:async()=>null}};state.backendOnline=false`);
  await run(`(async()=>{await requestTobeHoursSuggestion(currentEng())})()`);
  assert.equal(run('window.__calls'),0);
  run('fetch=window.__fetch');
});
// [AUNEA-TEST-TOBE-HOURS-961] END
