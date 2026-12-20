// [AUNEA-TEST-COVERAGE-STAGES-947] START — Etapas de captura, PG09, riesgos, análisis AS-IS y opciones: lo que nadie vigilaba.
// PURPOSE: cubrir con resultados observables las roturas del lote A4 fuera del TO-BE y de la IA.
// SOURCE: docs/audit/pruebas-mutantes.json (lote A4). INPUTS: runtime sin red y el expediente de facturas sellado.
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
const txt=html=>String(html).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
const F=id=>`schema.fields.find(f=>f.Field_ID==='${id}')`;
function stub(t,name,src){
  run(`window.__orig_${name}=${name};${name}=${src};`);
  t.after(()=>run(`${name}=window.__orig_${name};`));
}

test.before(async()=>{
  await run(`(async()=>{const row=uat3Seed(await (await fetch('uat/cases/invoices.json')).json());
    if(typeof reconcileLoadedUat3InvoiceFlow==='function')reconcileLoadedUat3InvoiceFlow(row.engagement);
    state.companies.push(row.company);state.contacts.push(...row.contacts);state.opportunities.push(row.opportunity);
    state.engagements.push(row.engagement);state.activeEngagementId=row.engagement.id;
    window.__toasts=[];toast=m=>{window.__toasts.push(String(m))};window.confirm=()=>true;
    const e=currentEng();e.confirmedAsIs=true;e.answers.DF093='YES';e.asIsConfirmedAt=now();sealConfirmedSnapshot(e,'prueba');})()`);
});
const toasts=()=>json('window.__toasts.splice(0)');

test('volumen y SLA muestran el valor declarado', ()=>{
  const vol=frag(run(`habitualVolumeBlock(${F('DF021')},${F('DF022')},currentEng())`)).querySelector('input[type=number]');
  assert.equal(vol.getAttribute('value'),'160');
  const sla=run(`slaTargetBlock(${F('DF025')},currentEng())`);
  assert.equal(frag(sla).querySelector('[data-number-value="DF025"]').getAttribute('value'),'48');
  assert.equal(frag(sla).querySelector('#DF025__mode').getAttribute('value'),'');
  assert.equal(frag(sla).querySelector('[data-sla-value-wrap="DF025"]').hasAttribute('hidden'),false);
});

test('sólo los campos obligatorios llevan la marca', ()=>{
  assert.equal(run(`diagnosticFieldMeta({Requiredness:'REQUIRED_90M'})`),run(`requiredMark()`));
  assert.equal(run(`diagnosticFieldMeta({Requiredness:'OPTIONAL'})`),'');
});

test('el SLA se compara con el tiempo real', ()=>{
  assert.match(txt(run(`s03ServiceTimeComparisonHtml(currentEng())`)),/\(72 h\) es superior al objetivo \(48 h\)/);
});

test('las tarjetas de una etapa dicen su objetivo, cobertura y vista', ()=>{
  run(`window.__st=schema.flow.find(s=>s.Stage_ID==='S01')`);
  assert.match(run(`stagePurposeCard(__st)`),/Qué prepara este paso/);
  assert.match(run(`stageCoverageCard(__st,[{Field_ID:'DF001'}])`),/1 preguntas/);
  assert.ok(run(`stageClientCard(__st)`).includes(run(`esc(STAGE_CLIENT_STATE.S01.text)`)));
  const plain=run(`STAGE_PLAIN_COPY.S01.Criterio_de_salida`);
  assert.ok(plain);
  assert.equal(run(`stageNarrative(__st,'Criterio_de_salida')`),plain);
});

test('el progreso de captura cuenta los campos de la etapa', ()=>{
  const st=json(`completionStageStats(currentEng()).S01`);
  assert.ok(st.applicable>0);
  assert.ok(txt(run(`captureProgressHtml(currentEng(),__st)`)).includes(`${st.answered} de ${st.applicable} campo(s) con dato`));
  run(`document.body.insertAdjacentHTML('beforeend','<div id="captureProgressLive"></div>');refreshCaptureProgress()`);
  try{assert.ok(doc.getElementById('captureProgressLive').innerHTML.length>0);}
  finally{doc.getElementById('captureProgressLive').remove();}
});

test('PG09 en lectura: grupos, evidencias y mapa sin controles de edición', ()=>{
  assert.match(run(`pg09ReadOnlyGroup('Pasos',['Uno'],'Nada')`),/pg09-readrow">Uno/);
  assert.match(txt(run(`pg09EvidenceReview(currentEng())`)),/Evidencia de Información incompleta Relacionado con F1/);
  assert.doesNotMatch(run(`pg09ProcessReadOnlyReview(currentEng())`),/data-move-step-up/);
});

test('enfocar un campo que no está en pantalla devuelve falso', ()=>{
  assert.equal(run(`focusPendingField('DF_NO_EXISTE')`),false);
});

test('sin estudio activo no se confirma la selección final de perfiles', ()=>{
  run(`window.__act=state.activeEngagementId;state.activeEngagementId=null`);
  try{assert.equal(run(`confirmDf017FinalSelection()`),false);}
  finally{run(`state.activeEngagementId=window.__act`);}
});

test('la vista de registro conserva el área de negocio del snapshot', ()=>{
  assert.equal(run(`engagementOfRecord(currentEng()).businessAreaId`),'D14');
});

test('riesgos: completitud, vista cliente y migración', ()=>{
  const full=run(`riskIncompleteFields({step_ids:['a'],category:'X',description:'Pago doble',likelihood_1_5:2,impact_1_5:3})`);
  assert.ok(!full.includes('qué podría salir mal'));
  assert.equal(run(`clientRisk({id:'RX'},0).id`),'RX');
  assert.equal(run(`migrateRiskCaptureIntegrity([{id:'E',answers:{},risks:[{description:'x'}]}])`),1);
});

test('con la vista con cliente abierta no se añaden riesgos', ()=>{
  run(`writeProcessEditorLease(currentEng().id,'tok');document.getElementById('modalRoot').innerHTML=''`);
  try{run(`addRisk()`);assert.equal(doc.getElementById('modalRoot').innerHTML,'');}
  finally{run(`localStorage.removeItem(PROCESS_EDITOR_LEASE_KEY)`);}
});

test('sin backend el análisis AS-IS lo dice y no llama al servidor', async(t)=>{
  stub(t,'checkBackend',`async()=>false`);
  run(`state.backendOnline=false`);toasts();
  await run(`runAsisAnalysis(currentEng())`);
  assert.match(toasts().join(' '),/El análisis necesita el backend/);
});

test('el detalle de un punto nombra los pasos compartidos y el propietario', ()=>{
  const html=run(`asisPointReviewHtml({step:{id:'a'},allSteps:[{id:'a',step_name:'Alfa'},{id:'b',step_name:'Beta'}],
    frictions:[{friction_type:'P03',affected_steps:['a','b'],time_attribution:{step_id:'b'}}],risks:[],impacts:[],gaps:[],economics:[],allEconomics:[]})`);
  assert.match(txt(html),/Ámbito compartido: Alfa · Beta/);
  assert.match(html,/#asis-source-step-b">Beta</);
});

test('el análisis AS-IS cuenta, nombra y resume lo confirmado', ()=>{
  assert.match(txt(run(`asisDirectionCardsHtml(currentEng())`)),/Acciones manuales registradas en: Recibir factura PDF/);
  assert.match(txt(run(`asisCoverageHtml(currentEng())`)),/100 campos canónicos examinados · 89 con algún dato/);
  const pts=txt(run(`asisPointCardsHtml(engagementOfRecord(currentEng()))`));
  assert.match(pts,/1 fricción · 1 riesgo · 4 registros económicos/);
  assert.equal(run(`asisSourceBoundary({answers:{X:'texto'}},'X')`),'texto');
});

test('las opciones de solución salen en su orden de grado de IA', ()=>{
  assert.deepEqual(json(`solutionOptionCatalogue(null).map(x=>x.aiId)`),['I0','I1','I2','I3']);
});

test('con un solo grado de IA ofrecible no hay notas de comparación de precio', ()=>{
  const act=run(`solutionOptionCatalogue('N1')[0].actionId`);
  run(`window.__sr=currentEng().scenarioResults;currentEng().scenarioResults=[
    {functional_level_id:'N1',ai_level_id:'I0',action_id:'${act}',quote:{status:'PROVISIONAL',one_off_eur:1}},
    ...solutionOptionCatalogue(null).filter(x=>x.aiId!=='I0').map(x=>({ai_level_id:x.aiId,action_id:x.actionId,capability_delta:{included:['C1']}}))]`);
  try{
    assert.equal(run(`sameBasePriceNotice(currentEng(),{recommendation:{functional_level_id:'N1'}})`),'');
    assert.equal(run(`aiLevelsEquivalentNotice(currentEng(),{recommendation:{functional_level_id:'N1'}})`),'');
    assert.notEqual(run(`aiLevelsEquivalentNotice(currentEng(),{recommendation:{functional_level_id:'N3'}})`),'');
  }finally{run(`currentEng().scenarioResults=window.__sr`);}
});

test('la completitud usa la regla canónica de obligatoriedad y nombra las evidencias', (t)=>{
  assert.ok(json(`Object.keys(completionStageStats(currentEng()))`).includes('S01'));
  const pend=json(`completionEvidencePending({frictions:[{id:'f1',client_label:'Etiqueta cliente',friction_type:'P03'}],processSteps:[],economicInputs:[]})`);
  assert.equal(pend[0].label,'Etiqueta cliente');
  stub(t,'canonicalFieldRequiredNow',`()=>false`);
  assert.equal(run(`engagementCompletion(currentEng()).requiredApplicable`),0);
});
// [AUNEA-TEST-COVERAGE-STAGES-947] END
