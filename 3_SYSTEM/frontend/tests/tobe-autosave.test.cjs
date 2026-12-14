// [AUNEA-UAT-PG11-AUTOSAVE-530] START — lo escrito en el TO-BE se guarda sin pulsar «Guardar borrador».
// PURPOSE: comprobar que escribir vuelca al modelo y refresca la lista de pendientes
// sin repintar la página, para que la puerta de revisión deje de parecer rota.
// SOURCE: instrucción del propietario 2026-12-09; DEC-055 (la regla no cambia).
// INPUTS: el bloque AUNEA-FE-PG11-AUTOSAVE-530 real y un DOM aislado.
// OUTPUTS: assertions; la UAT en Chromium verifica el recorrido completo.
// CHANGE_RISK: MEDIUM.
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');

const root=path.resolve(__dirname,'..');
const eventsSrc=fs.readFileSync(path.join(root,'pages/internal-work-events.js'),'utf8');
const tobeSrc=fs.readFileSync(path.join(root,'pages/tobe.js'),'utf8');
const MARK=/\/\/ \[AUNEA-FE-PG11-AUTOSAVE-530\] START[\s\S]*?\/\/ \[AUNEA-FE-PG11-AUTOSAVE-530\] END/;
const listener=eventsSrc.match(MARK)?.[0];
const PANEL=/\/\/ \[AUNEA-FE-PG11-PENDING-PANEL-531\] START[\s\S]*?\/\/ \[AUNEA-FE-PG11-PENDING-PANEL-531\] END/;
const markup=tobeSrc.match(PANEL)?.[0];

test('el autoguardado del TO-BE no repinta la página', () => {
  assert.ok(listener,'Falta el bloque de autoguardado PG11');
  assert.doesNotMatch(listener,/\brender\s*\(/,
    'El autoguardado no puede llamar a render(): perdería el foco a media palabra');
  assert.match(listener,/setTimeout\(flushTobeAutosave,350\)/,
    'El retardo debe coincidir con el guardado de recuperación existente');
  assert.match(listener,/addEventListener\('input'/,'Debe escuchar lo que se teclea');
  assert.match(listener,/addEventListener\('change'/,'Debe escuchar los selectores y casillas');
  assert.match(listener,/saveTobeFromDom\(e\)/,'Debe reutilizar el volcado existente');
  assert.match(listener,/markDirty\(/,'Debe marcar sucio para que persista el mecanismo existente');
  assert.ok(markup,'Falta el markup compartido del panel de pendientes');
});

function harness(blockers){
  const dom=new JSDOM('<!doctype html><body>'+
    '<textarea id="campo" data-tobe-item="S1" data-tobe-field="problemResolved"></textarea>'+
    '<div class="tobe-blockers" data-tobe-blockers hidden></div>'+
    '<button id="advanceTobe" disabled>Marcar como revisado</button>'+
    '<input id="fuera">'+
    '</body>');
  const {window}=dom;
  const saves=[],dirty=[];
  let pending=blockers.slice();
  const sandbox={
    document:window.document,setTimeout:window.setTimeout,clearTimeout:window.clearTimeout,
    Array,String,
    state:{activePage:'tobe'},
    currentEng:()=>({id:'E1'}),
    latestTobe:()=>({status:'DRAFT'}),
    tobeEditable:()=>true,
    saveTobeFromDom:e=>{saves.push(e);return true},
    markDirty:message=>dirty.push(message),
    tobeMaybeAdvanceActivity(){},
    tobeReviewBlockers:()=>pending,
    tobeBlockersMarkup:list=>list.length?'<ul>'+list.map(b=>'<li>'+b.name+'</li>').join('')+'</ul>':''
  };
  vm.createContext(sandbox);
  vm.runInContext(listener,sandbox);
  return {window,saves,dirty,
    setPending:next=>{pending=next},
    type:value=>{
      const field=window.document.getElementById('campo');
      field.focus();field.value=value;
      field.dispatchEvent(new window.Event('input',{bubbles:true}));
    },
    settle:()=>new Promise(resolve=>window.setTimeout(resolve,450))};
}

test('escribir guarda solo y actualiza lo que falta, sin perder el foco', async () => {
  const h=harness([{id:'S1',name:'Registrar',message:'Falta el motivo del cambio'},
    {id:'S2',name:'Validar',message:'Falta el actor futuro'}]);
  const button=h.window.document.getElementById('advanceTobe');
  const panel=h.window.document.querySelector('[data-tobe-blockers]');

  h.type('Entrada duplicada');
  assert.equal(h.saves.length,0,'No debe guardar en cada tecla');
  await h.settle();

  assert.equal(h.saves.length,1,'Debe guardar una sola vez tras el retardo');
  assert.equal(h.dirty.length,1);
  assert.match(h.dirty[0],/TO-BE/);
  assert.equal(h.window.document.activeElement.id,'campo',
    'El foco debe seguir en el campo que se estaba rellenando');
  assert.equal(panel.hidden,false);
  assert.match(panel.innerHTML,/Registrar/);
  assert.equal(button.disabled,true);
  assert.match(button.textContent,/2 pendientes/);

  h.setPending([{id:'S2',name:'Validar',message:'Falta el actor futuro'}]);
  h.type('Entrada duplicada y revisada');
  await h.settle();
  assert.match(button.textContent,/1 pendiente\b/);
  assert.doesNotMatch(button.textContent,/pendientes/);

  h.setPending([]);
  h.type('Listo');
  await h.settle();
  assert.equal(button.disabled,false,'Sin pendientes el botón debe habilitarse solo');
  assert.equal(button.textContent,'Marcar como revisado');
  assert.equal(panel.hidden,true);
  assert.equal(panel.innerHTML,'');
});

test('el autoguardado ignora lo que no pertenece al diseño TO-BE', async () => {
  const h=harness([]);
  const fuera=h.window.document.getElementById('fuera');
  fuera.value='x';
  fuera.dispatchEvent(new h.window.Event('input',{bubbles:true}));
  await h.settle();
  assert.equal(h.saves.length,0,'Un campo ajeno al TO-BE no debe disparar el volcado');
});
// [AUNEA-UAT-PG11-AUTOSAVE-530] END
