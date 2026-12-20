// [AUNEA-TEST-COVERAGE-MAP-946] START — Lo que la primera tanda de cobertura de captura y mapa dejó sin detectar.
// PURPOSE: cubrir con resultados observables las roturas del lote A2 que sobrevivieron a las dos primeras pruebas.
// SOURCE: docs/audit/pruebas-mutantes.json (lote A2). INPUTS: runtime sin red y el expediente de facturas.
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
const S=n=>'UAT3-CASE-INVOICE-STEP-00'+n;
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

test('la ventana de cliente nunca guarda', (t)=>{
  stub(t,'isClientDisplay',`()=>true`);
  stub(t,'persistRecoverySnapshot',`()=>true`);
  run(`localStorage.removeItem(STORAGE_KEY)`);
  assert.equal(run(`saveState('prueba')`),false);
  assert.equal(run(`localStorage.getItem(STORAGE_KEY)`),null);
});

test('las señales de reintroducción ignoran los pasos retirados', ()=>{
  const ids=json(`duplicateEntryIncompleteSignals({processSteps:[{id:'a',manual_actions:['REKEY']},
    {id:'b',status:'SUPERSEDED',manual_actions:['REKEY']}],frictions:[]}).map(x=>x.id)`);
  assert.deepEqual(ids,['step:a']);
});

test('una reintroducción descartada deja de proponerse', (t)=>{
  const ids=json(`duplicateEntryCandidates(currentEng()).map(x=>x.id)`);
  assert.ok(ids.length);
  run(`currentEng().answerDetails.DF051__dismissed=${JSON.stringify(ids)}`);
  t.after(()=>run(`delete currentEng().answerDetails.DF051__dismissed`));
  assert.doesNotMatch(run(`duplicateEntryControl('DF051',currentEng(),[])`),/Posibles reintroducciones detectadas/);
});

test('un número marcado como desconocido no exige valor', ()=>{
  assert.equal(run(`canonicalFieldValidationIssue({Field_ID:'DFX',Control_UI:'NUMBER'},{mode:'UNKNOWN'},currentEng())`),'');
});

test('confirmar un campo que no existe no hace nada', ()=>{
  run(`window.__toasts=[]`);
  run(`confirmDerivedValue('DF_NO_EXISTE')`);
  assert.deepEqual(json(`window.__toasts`),[]);
});

test('sólo se escribe en la empresa lo que se reutiliza de ella', ()=>{
  assert.equal(run(`writeThroughTarget({Field_ID:'DFX',Write_Target:'RT_COMPANY.Sector'})`),null);
});

test('la revisión de excepciones enseña la ruta de rechazo', ()=>{
  assert.match(run(`structuredRiskDerivedReviewHtml('DF066',currentEng())`),/Dirección no aprueba la factura/);
});

test('con varios roles en el proceso la sugerencia habla en plural', ()=>{
  assert.match(json(`processStepSuggestions(currentEng(),{}).actor`)[0].text,/^Estos roles/);
});

test('la traza de sugerencias guarda una entrada por regla y campo', ()=>{
  const trace=json(`(()=>{const s={};processSuggestionTrace(s,{ruleId:'A',targetField:'f'},true);
    processSuggestionTrace(s,{ruleId:'B',targetField:'f'},true);processSuggestionTrace(s,{ruleId:'A',targetField:'f'},false);
    return s._suggestion_trace.map(x=>[x.rule_id,x.accepted]);})()`);
  assert.deepEqual(trace,[['A',false],['B',true]]);
});

test('cambiar a mano un campo sugerido deshace la sugerencia', ()=>{
  const id=run(`processSuggestionFieldControl('actor')`);
  run(`document.body.insertAdjacentHTML('beforeend','<div id="sgRow" data-step-suggestion-row-field="actor" data-suggestion-applied="1"></div><input id="${id}">');
    window.__sg={};bindProcessStepSuggestions(window.__sg,{})`);
  const input=doc.getElementById(id);
  input.dispatchEvent(new r.w.Event('change',{bubbles:true}));
  const trace=json(`window.__sg._suggestion_trace||[]`);
  run(`document.getElementById('sgRow').remove();document.getElementById(processSuggestionFieldControl('actor')).remove()`);
  assert.equal(trace.length,1);
  assert.equal(trace[0].accepted,false);
});

test('sin token de editor no se reserva el AS-IS', ()=>{
  run(`localStorage.removeItem(PROCESS_EDITOR_LEASE_KEY);history.replaceState(null,'','#process-editor')`);
  try{
    run(`startProcessEditorLease()`);
    assert.equal(run(`localStorage.getItem(PROCESS_EDITOR_LEASE_KEY)`),null);
  }finally{run(`clearInterval(__auneaProcessEditorHeartbeat);localStorage.removeItem(PROCESS_EDITOR_LEASE_KEY);history.replaceState(null,'','#')`);}
});

test('cada fricción nombra los pasos a los que afecta', ()=>{
  const html=run(`frictionsEditor(currentEng(),activeSteps(currentEng()),activeFrictions(currentEng()))`);
  const nombre=run(`currentEng().processSteps.find(s=>s.id==='${S(6)}').step_name`);
  assert.ok(html.includes('Pasos: '+nombre));
});

test('un valor fuera del catálogo se conserva como texto propio', ()=>{
  const c=frag(run(`datalistControl('dlX','OS_ACTOR_ROLE','Rol inventado','Selecciona')`));
  assert.equal(c.querySelector('#dlX_other').getAttribute('value'),'Rol inventado');
});

test('sin su contenedor, los controles de tiempo no fallan', ()=>{
  run(`document.body.insertAdjacentHTML('beforeend','<input id="tsX"><select id="tsX_unit"></select><select id="fr_time_owner"></select>')`);
  try{
    assert.doesNotThrow(()=>run(`refreshProcessTimeShare('tsX')`));
    assert.doesNotThrow(()=>run(`syncFrictionTimeOwnerOptions()`));
  }finally{run(`['tsX','tsX_unit','fr_time_owner'].forEach(i=>document.getElementById(i).remove())`);}
});

test('el inicio del flujo lleva el icono de inicio', ()=>{
  assert.ok(run(`flowBoundaryNode('start','Entrada')`).includes(run(`processNodeIconSvg('start')`)));
});

test('la tarjeta de un paso lleva la clase de su tipo', ()=>{
  const [html,tipo]=json(`(()=>{const e=currentEng(),i=e.processSteps.findIndex(s=>s.id==='${S(2)}'),s=e.processSteps[i];
    return [graphNodeCard(e,s,i,activeFrictions(e)),'step-type-'+String(s.step_type).toLowerCase()]})()`);
  assert.ok(tipo!=='step-type-undefined'&&html.includes(tipo));
});

test('los riesgos enlazados agrandan las tarjetas del mapa', ()=>{
  const alto=risks=>Number(run(`(()=>{const e={...currentEng(),risks:${risks}};
    return processGraphHtml(e,activeSteps(e),activeFrictions(e),'Inicio','Fin')})()`).match(/--graph-card-height:(\d+)px/)?.[1]);
  const con=alto(`currentEng().risks`),sin=alto('[]');
  assert.ok(Number.isFinite(con)&&con>sin);
});

test('la demanda heredada se lee de su propio campo', ()=>{
  assert.match(run(`asisDemandBaseline(currentEng())`).replace(/<[^>]+>/g,' ').replace(/\s+/g,' '),/Volumen habitual 160 casos/);
});

test('los roles del alcance se muestran con su nombre', ()=>{
  const label=run(`labelFrom('OS_ACTOR_ROLE','FINANCE')`);
  assert.ok(label&&label!=='FINANCE');
  assert.ok(run(`asisParticipantContext(currentEng())`).includes(label));
});

test('las señales complementarias nombran el paso por su nombre', ()=>{
  const m=json(`asIsComplementarySignals({processSteps:[{id:'p1',step_name:'Alta proveedor',inputs:['MASTER_DATA']}],
    frictions:[],answers:{},answerDetails:{}}).find(x=>x.field==='DF048').message`);
  assert.match(m,/Alta proveedor/);
});

test('las capas del AS-IS piden sus preguntas canónicas', ()=>{
  assert.ok(run(`layerCanonicalQuestions(currentEng(),'S03')`).length>0);
});

test('la ventana del editor no enseña la consola', ()=>{
  const consola=run(`processPage()`);
  run(`history.replaceState(null,'','#process-editor')`);
  try{assert.notEqual(run(`processPage()`),consola);}
  finally{run(`history.replaceState(null,'','#')`);}
});

test('una selección confirmada deja de pedirse en PG05', (t)=>{
  run(`window.__a48=currentEng().answers.DF048;currentEng().answers.DF048=['X']`);
  t.after(()=>run(`currentEng().answers.DF048=window.__a48;delete currentEng().answerDetails.DF048__finding_confirmation`));
  const label=run(`schema.fields.find(f=>f.Field_ID==='DF048').Pregunta_o_etiqueta_ES`);
  const pide=()=>json(`pg05PendingReviewIssues(currentEng())`).includes('Confirma la selección de '+label+'.');
  assert.equal(pide(),true);
  run(`currentEng().answerDetails.DF048__finding_confirmation={fingerprint:JSON.stringify(['X'])}`);
  assert.equal(pide(),false);
});

test('Riesgos enseña los activos y no los retirados', (t)=>{
  run(`currentEng().risks.push({id:'RX',status:'SUPERSEDED',description:'Riesgo retirado de prueba',step_ids:[]})`);
  t.after(()=>run(`currentEng().risks=currentEng().risks.filter(x=>x.id!=='RX')`));
  const html=run(`consultantRisksPage()`);
  assert.doesNotMatch(html,/Riesgo retirado de prueba/);
  assert.match(html,/Pago duplicado de la misma factura/);
});

test('abrir un estudio desde el carril activa ese estudio', (t)=>{
  run(`window.__eng=state.engagements.slice();state.engagements.unshift({...currentEng(),id:'OTRO'});
    document.body.insertAdjacentHTML('beforeend','<button id="ctxBtn" data-open-context="'+currentEng().id+'"></button>');
    window.__active=state.activeEngagementId;state.activeEngagementId='OTRO';bindRailContextActions()`);
  t.after(()=>run(`state.engagements=window.__eng;state.activeEngagementId=window.__active;document.getElementById('ctxBtn')?.remove()`));
  doc.getElementById('ctxBtn').click();
  assert.equal(run(`state.activeEngagementId`),run(`window.__active`));
});
// [AUNEA-TEST-COVERAGE-MAP-946] END
