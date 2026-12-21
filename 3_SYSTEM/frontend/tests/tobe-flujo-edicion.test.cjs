// [AUNEA-TEST-TOBE-FLOW-EDIT-963] START — Diseñar el proceso futuro: insertar, retirar, juntar y mover.
// PURPOSE: fijar que cada operación deja el flujo TO-BE válido (tobeFlowIntegrity) y que, donde
//          una operación reescribiría una bifurcación, se niega diciendo por qué.
// SOURCE: domain/tobe-flow-edit.js; caso de facturas de la UAT (P4 decide, P5 aprueba con NO → P2).
// INPUTS: runtime sin red. OUTPUTS: aserciones de comportamiento. SIDE_EFFECTS: ninguno. CHANGE_RISK: LOW.
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {buildRuntime}=require('./runtime-fixture.cjs');

const r=buildRuntime();
const run=src=>r.run(src);
const json=src=>JSON.parse(run('JSON.stringify('+src+')'));
const S=n=>'UAT3-CASE-INVOICE-STEP-00'+n;
const order=()=>json(`tobeFlowOrder(currentEng(),__p).filter(x=>!x.retired).map(x=>x.id)`);
const routes=()=>json(`tobeFlowOwner(currentEng(),__p).routes`);
const integrity=()=>run(`tobeFlowIntegrity(currentEng(),__p)`);

test.beforeEach(async()=>{
  await run(`(async()=>{state.engagements=[];const row=uat3Seed(await (await fetch('uat/cases/invoices.json')).json());
    if(typeof reconcileLoadedUat3InvoiceFlow==='function')reconcileLoadedUat3InvoiceFlow(row.engagement);
    state.companies.push(row.company);state.contacts.push(...row.contacts);state.opportunities.push(row.opportunity);
    state.engagements.push(row.engagement);state.activeEngagementId=row.engagement.id;
    const e=currentEng();e.confirmedAsIs=true;e.answers.DF093='YES';e.asIsConfirmedAt=now();
    sealConfirmedSnapshot(e,'prueba');createTobeDraft(e);window.__p=latestTobe(e);})()`);
});

test('el orden sigue las rutas desde el inicio y marca la rama SÍ de la decisión', ()=>{
  assert.deepEqual(order(),[1,2,3,4,5,6].map(S));
  assert.equal(json(`tobeFlowOrder(currentEng(),__p)`)[4].branch,'SÍ');
});

test('insertar deja la actividad nueva conectada entre las dos', ()=>{
  const res=json(`tobeInsertAfter(currentEng(),__p,'${S(2)}')`);
  assert.equal(res.ok,true);
  assert.equal(routes()[S(2)].normal,res.id);
  assert.equal(routes()[res.id].normal,S(3));
  assert.deepEqual(order().slice(1,4),[S(2),res.id,S(3)]);
  assert.equal(json(`tobeFlowItem(currentEng(),__p,'${res.id}').sourceStepId`),S(2));
});

test('retirar en un tramo lineal reconecta y el flujo sigue siendo válido', ()=>{
  assert.equal(json(`tobeRetire(currentEng(),__p,'${S(3)}')`).ok,true);
  assert.equal(routes()[S(2)].normal,S(4));
  assert.equal(integrity(),null);
  assert.equal(json(`tobeFlowOrder(currentEng(),__p).find(x=>x.id==='${S(3)}').retired`),true);
});

test('retirar una decisión deja sus entradas pendientes en vez de elegir una rama', ()=>{
  run(`tobeRetire(currentEng(),__p,'${S(4)}')`);
  assert.equal(routes()[S(3)].normal,'__PENDING__');
  assert.match(integrity(),/pendiente|eliminada/);
});

test('juntar con la siguiente retira la siguiente, la salta y deja constancia', ()=>{
  const res=json(`tobeMerge(currentEng(),__p,'${S(2)}')`);
  assert.equal(res.ok,true);
  assert.equal(routes()[S(2)].normal,S(4));
  assert.equal(json(`tobeFlowItem(currentEng(),__p,'${S(3)}').transformation`),'Se elimina');
  assert.match(json(`tobeFlowItem(currentEng(),__p,'${S(3)}').problemResolved`),/Se junta con «Validar emisor/);
  assert.match(json(`tobeFlowItem(currentEng(),__p,'${S(2)}').problemResolved`),/Asume «Cotejar pedido/);
  assert.equal(json(`tobeFlowOwner(currentEng(),__p).mergedInto`)[S(3)],S(2));
  assert.equal(integrity(),null);
});

test('juntar se niega junto a una decisión y dice por qué', ()=>{
  assert.match(json(`tobeCanMerge(currentEng(),__p,'${S(3)}')`).reason,/decisión/);
  assert.match(json(`tobeCanMerge(currentEng(),__p,'${S(4)}')`).reason,/decisión/);
});

test('mover arriba intercambia dos actividades de un tramo lineal', ()=>{
  const x=json(`tobeInsertAfter(currentEng(),__p,'${S(3)}')`).id;
  assert.equal(json(`tobeMoveUp(currentEng(),__p,'${x}')`).ok,true);
  assert.deepEqual(order().slice(0,5),[S(1),S(2),x,S(3),S(4)]);
  assert.equal(json(`tobeMoveDown(currentEng(),__p,'${x}')`).ok,true);
  assert.deepEqual(order().slice(0,5),[S(1),S(2),S(3),x,S(4)]);
});

test('subir hasta el principio cambia el inicio del proceso', ()=>{
  const x=json(`tobeInsertAfter(currentEng(),__p,'${S(1)}')`).id;
  assert.equal(json(`tobeMoveUp(currentEng(),__p,'${x}')`).ok,true);
  assert.equal(json(`tobeFlowOwner(currentEng(),__p).startStepId`),x);
  assert.deepEqual(order().slice(0,3),[x,S(1),S(2)]);
});

test('mover se niega donde el orden lo marcan las ramas', ()=>{
  // A P2 llega también la ruta NO de la aprobación: subir P3 por encima la rompería.
  assert.match(json(`tobeCanMoveUp(currentEng(),__p,'${S(3)}')`).reason,/varias rutas/);
  assert.match(json(`tobeCanMoveUp(currentEng(),__p,'${S(5)}')`).reason,/decisión/);
  assert.match(json(`tobeCanMoveDown(currentEng(),__p,'${S(6)}')`).reason,/última/);
});
// [AUNEA-TEST-TOBE-FLOW-EDIT-963] END
