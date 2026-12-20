// [AUNEA-TEST-COVERAGE-SESSION-PROJECT-945] START — Comparación, Modo Resultados y proyecto: lo que ninguna prueba vigilaba.
// PURPOSE: cubrir con resultados observables las roturas del lote A3 en PG12, la vista cliente y el proyecto.
// SOURCE: docs/audit/pruebas-mutantes.json (lote A3). INPUTS: runtime sin red y el expediente de facturas.
// OUTPUTS: aserciones de comportamiento. SIDE_EFFECTS: ninguno fuera del jsdom.
// CHANGE_RISK: LOW.
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {buildRuntime}=require('./runtime-fixture.cjs');

const r=buildRuntime();
const run=src=>r.run(src);
const json=src=>JSON.parse(run('JSON.stringify('+src+')'));
const doc=r.w.document;
const frag=html=>{const t=doc.createElement('template');t.innerHTML=html;return t.content;};

function stub(t,name,src){
  run(`window.__orig_${name}=${name};${name}=${src};`);
  t.after(()=>run(`${name}=window.__orig_${name};`));
}

test.before(async()=>{
  await run(`(async()=>{const row=uat3Seed(await (await fetch('uat/cases/invoices.json')).json());
    if(typeof reconcileLoadedUat3InvoiceFlow==='function')reconcileLoadedUat3InvoiceFlow(row.engagement);
    state.companies.push(row.company);state.contacts.push(...row.contacts);state.opportunities.push(row.opportunity);
    state.engagements.push(row.engagement);state.activeEngagementId=row.engagement.id;
    window.__toasts=[];toast=m=>{window.__toasts.push(String(m))};})()`);
});
const toasts=()=>json('window.__toasts.splice(0)');

test('sin la huella del diagnóstico no hay coste de diseño', (t)=>{
  stub(t,'latestTobe',`()=>({status:'REVIEWED',version:2,sourceSnapshotVersion:1})`);
  stub(t,'currentDiagnosticOutput',`()=>({})`);
  stub(t,'tobeAsisCompatibility',`()=>({compatible:true})`);
  assert.equal(run(`designCostSource(currentEng())`),null);
});

test('en PG12 el filtro de la tabla de cambios se aplica y se recuerda', (t)=>{
  run(`registerInternalWorkPages();state.activePage='comparacion';
    document.body.insertAdjacentHTML('beforeend','<input id="pg12Filtro" data-aunea-table-filter="pg12ChangesTable">'+
      '<table id="pg12ChangesTable"><tbody><tr><td>Recibir factura</td></tr><tr><td>Registrar en ERP</td></tr></tbody></table>')`);
  t.after(()=>run(`document.getElementById('pg12Filtro').remove();document.getElementById('pg12ChangesTable').remove();
    __auneaPg12TableQuery='';state.activePage='inicio'`));
  const input=doc.getElementById('pg12Filtro');
  input.value='erp';
  input.dispatchEvent(new r.w.Event('input',{bubbles:true}));
  assert.equal(run(`__auneaPg12TableQuery`),'erp');
  run(`__auneaPg12TableQuery='recibir';pg12AfterBind()`);
  const rows=[...doc.querySelectorAll('#pg12ChangesTable tbody tr')].map(x=>x.hidden);
  assert.deepEqual(rows,[false,true]);
});

test('la proyección de resultados exige el TO-BE aprobado', (t)=>{
  stub(t,'confirmedSnapshot',`()=>({version:1})`);
  stub(t,'approvedTobeForClient',`()=>null`);
  stub(t,'approvedOutputReview',`()=>({sources:{output:{}}})`);
  assert.equal(run(`buildResultsProjection(currentEng())`),null);
});

test('Modo Resultados pinta los pasos del AS-IS confirmado', ()=>{
  const p={reviewVersion:1,snapshotVersion:1,tobeVersion:1,process:'Facturas',company:'Levante',
    asis:{steps:[{n:1,name:'Recibir factura PDF',actor:'Administración'}],frictions:[],risks:[]},
    tobe:{items:[]},findings:[],impact:{},recommendation:{},nextStep:{}};
  const h=frag(run(`resultsModePage(${JSON.stringify(p)},true)`)).querySelector('.flow-step');
  assert.equal(h.querySelector('h4').textContent,'1. Recibir factura PDF');
  assert.equal(h.querySelector('p').textContent,'Administración');
});

test('las etiquetas del TO-BE para el cliente salen del catálogo', ()=>{
  const x=json(`clientSafeTobeLabels({items:[{currentActor:'FINANCE'}]}).items[0]`);
  assert.equal(x.currentActor,run(`labelFrom('OS_ACTOR_ROLE','FINANCE')`));
  assert.notEqual(x.currentActor,'');
});

test('mientras se publica Modo Resultados el botón queda bloqueado', async(t)=>{
  stub(t,'engagementStatus',`()=>'Sesión 2'`);
  stub(t,'verifyReviewedOutput',`()=>{window.__disabled=document.getElementById('openResultsMode').disabled;throw Error('alto')}`);
  run(`document.body.insertAdjacentHTML('beforeend','<button id="openResultsMode"></button>')`);
  t.after(()=>run(`document.getElementById('openResultsMode').remove()`));
  await run(`openResultsMode()`);
  assert.equal(run(`window.__disabled`),true);
  assert.equal(doc.getElementById('openResultsMode').disabled,false);
});

test('la solicitud del plan de ingeniería lleva el nombre del proceso', ()=>{
  assert.equal(run(`systemBuildRequest({data:{process_name:'Facturas'}}).implementation_name`),'Facturas');
});

test('la solicitud de especificación lleva la plataforma elegida', (t)=>{
  stub(t,'specificationNotes',`()=>''`);
  assert.equal(run(`specificationRequest(currentEng(),{sources:{scenario:{},design:{}}},'AZURE').target_platform`),'AZURE');
});

test('sin especificación no se pide ni plan ni paquete', async(t)=>{
  stub(t,'currentSpecification',`()=>null`);
  assert.equal(await run(`requestSystemBuildPlan(currentEng()).then(x=>x.ok)`),false);
  assert.equal(await run(`requestSystemBuildPackage(currentEng()).then(x=>x.ok)`),false);
});

test('si el plan falla se enseña el motivo tal cual', async(t)=>{
  stub(t,'requestSystemBuildPlan',`async()=>{throw Error('sin conexión')}`);
  toasts();
  await run(`generateSystemBuildPlan(currentEng())`);
  assert.deepEqual(toasts(),['sin conexión']);
});

test('con un proyecto ya creado sólo se registra la decisión', async(t)=>{
  stub(t,'recordImplementationDecision',`()=>'REGISTRADA'`);
  run(`window.__projects=state.projects;state.projects=[{engagementId:currentEng().id}]`);
  t.after(()=>run(`state.projects=window.__projects`));
  assert.equal(await run(`confirmImplementation(currentEng())`),'REGISTRADA');
});

// Las ventanas de cliente arrancan quitando la consola: se prueban en un runtime aparte.
test('las ventanas de cliente sólo reaccionan a su clave y a Escape', ()=>{
  const v=buildRuntime(),go=src=>v.run(src);
  go(`window.__n={res:0,ses:0,esc:0};renderResultsMode=()=>{__n.res++};renderSessionDisplay=()=>{__n.ses++};
    closeSessionStepDetails=()=>{__n.esc++};bootResultsMode();bootSessionDisplay();`);
  const fire=(key,area)=>v.w.dispatchEvent(new v.w.StorageEvent('storage',{key,storageArea:area}));
  const base=go(`__n.res`);
  fire('otra',v.w.localStorage);
  assert.equal(go(`__n.res`),base);
  fire(go('RESULTS_DISPLAY_KEY'),v.w.localStorage);
  assert.equal(go(`__n.res`),base+1);
  v.w.document.dispatchEvent(new v.w.KeyboardEvent('keydown',{key:'a'}));
  assert.equal(go(`__n.esc`),0);
  v.w.document.dispatchEvent(new v.w.KeyboardEvent('keydown',{key:'Escape'}));
  assert.equal(go(`__n.esc`),1);
});
// [AUNEA-TEST-COVERAGE-SESSION-PROJECT-945] END
