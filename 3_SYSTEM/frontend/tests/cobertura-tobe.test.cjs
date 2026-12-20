// [AUNEA-TEST-COVERAGE-TOBE-948] START — Comportamiento del TO-BE (PG11) que ninguna prueba vigilaba.
// PURPOSE: cubrir con resultados observables las roturas del lote A4 en el modelo, el flujo y el banco de trabajo TO-BE.
// SOURCE: docs/audit/pruebas-mutantes.json (lote A4). INPUTS: runtime sin red, expediente de facturas sellado y su borrador.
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
    const e=currentEng();e.processSteps[0]._details={...(e.processSteps[0]._details||{}),inputs:'Factura PDF del proveedor'};
    e.confirmedAsIs=true;e.answers.DF093='YES';e.asIsConfirmedAt=now();sealConfirmedSnapshot(e,'prueba');
    createTobeDraft(e);window.__p=latestTobe(e);})()`);
});

test('el borrador hereda el detalle de entradas del AS-IS', ()=>{
  assert.equal(run(`__p.items[0]._details.inputs`),'Factura PDF del proveedor');
});

test('el estado siguiente del TO-BE no pasa del último', ()=>{
  const states=json(`TOBE_PUBLICATION_STATES`);
  assert.equal(run(`nextTobeStatus({status:'${states[0]}'})`),states[1]);
  assert.equal(run(`nextTobeStatus({status:'${states.at(-1)}'})`),null);
});

test('las notas de la especificación citan la propuesta aprobada', ()=>{
  assert.match(json(`specificationNotes(currentEng(),__p)`)[0],/^Propuesta TO-BE aprobada v1; AS-IS v1/);
});

test('lo que falta del trabajo interno se ofrece como botón', ()=>{
  const f=json(`trabajoInternoPrimerFalta(currentEng())`),b=run(`trabajoInternoFaltaBoton(currentEng())`);
  assert.equal(typeof b,'string');
  if(f)assert.ok(b.includes(f.boton));
});

test('el diseño de una actividad nombra la actividad', ()=>{
  assert.match(run(`tobeActivityDesignIssue({sourceStepName:'Recibir factura',transformation:''})`),/Recibir factura/);
});

test('claves y valores estables de las alternativas', ()=>{
  assert.equal(run(`tobeAlternativeKey({id:'E'},{version:2,sourceSnapshotVersion:1},'X')`),'E|2|1|X');
  assert.equal(JSON.stringify(json(`tobeStableDesignValue({b:1,a:{d:1,c:2}})`)),'{"a":{"c":2,"d":1},"b":1}');
  assert.equal(run(`tobeSnapshotContentSignature({version:3,b:{y:1,x:2}})`),'{"b":{"x":2,"y":1}}');
});

test('los cambios de ruta nombran la actividad aunque ya no esté en la proyección', ()=>{
  const html=run(`(()=>{const e=currentEng(),before=tobeDesignState(__p),projected=tobeClone(__p);
    projected.items=projected.items.filter(x=>x.sourceStepId!=='${S(3)}');
    projected.flow.routes['${S(1)}'].normal='${S(3)}';
    return tobeAlternativeChangesHtml(e,{before,projected});})()`);
  assert.match(txt(html),/Cotejar pedido y albarán/);
});

test('deshacer sólo recupera intervenciones vigentes', ()=>{
  run(`__p.aiDraft={applyHistory:[{transaction:{itemIds:[]},undoneAt:'ayer',sourceStepId:'${S(1)}'}]}`);
  try{assert.throws(()=>run(`tobeUndoAlternative(currentEng())`),/No hay una intervención recuperable/);}
  finally{run(`delete __p.aiDraft`);}
});

test('sin borrador editable no se guarda nada', ()=>{
  assert.equal(run(`saveTobeFromDom({id:'SIN',tobeHistory:[]})`),false);
});

test('una sugerencia de IA en memoria se muestra en su actividad', (t)=>{
  stub(t,'internalAiPilotKey',`()=>'K-PRUEBA'`);
  run(`__auneaAiPreview.set('K-PRUEBA',{items:[{source_step_id:'${S(1)}',transformation:'Se automatiza',rationale:'Leer el PDF'}]})`);
  t.after(()=>run(`__auneaAiPreview.delete('K-PRUEBA')`));
  assert.doesNotMatch(txt(run(`tobeAiAdviceHtml(currentEng(),__p.items[0])`)),/Todavía no hay una sugerencia de IA vigente/);
});

test('etiquetas, ayudas y avisos de los campos', ()=>{
  assert.equal(run(`tobeTransformationRationaleLabel('Se mantiene')`),'Motivo para conservar la actividad');
  assert.doesNotMatch(run(`tobeField(__p.items[0],'problemResolved','Motivo','Elimina la doble entrada')`),/Valor heredado/);
  assert.match(run(`tobeField(__p.items[0],'problemResolved','Motivo','no')`),/Valor heredado/);
  assert.match(run(`tobeFieldHelp('problemResolved',{transformation:'Se mantiene'})`),/^Explica por qué debe mantenerse/);
  assert.equal(typeof run(`tobeRequiredMark(__p.items[0],'tool')`),'string');
  assert.equal(run(`tobeCurrentChoice({transformation:'Se automatiza',problemResolved:' Menos errores '})`),'Se automatiza · Menos errores');
});

test('sin el grupo de tiempo en pantalla, refrescarlo no falla', ()=>{
  assert.doesNotThrow(()=>run(`refreshTobeTimeReview(currentEng(),__p)`));
});

test('el inspector y el tiempo futuro', ()=>{
  run(`__auneaTobeSelection={engagementId:currentEng().id,version:__p.version,stepId:'${S(1)}'}`);
  const next=run(`tobeFlowItemId(__p.items[1])`);
  assert.ok(run(`tobeInspectorHtml(currentEng(),__p)`).includes('data-tobe-select="'+next+'"'),'el inspector enlaza la actividad siguiente');
  run(`__p.items[0].futureTime=5`);
  try{assert.match(txt(run(`tobeFutureTimeReviewHtml(__p.items[0],currentEng().processSteps[0],false)`)),/Tiempo registrado · 5/);}
  finally{run(`__p.items[0].futureTime=''`);}
});

test('proyectar una alternativa sobre una actividad ajena se rechaza', ()=>{
  assert.throws(()=>run(`tobeProjectAlternative(currentEng(),__p,{sourceId:'NO-EXISTE'})`),/ya no pertenece al borrador editable/);
});

test('un resultado de alternativas incompatible se explica por su contrato', ()=>{
  const key=run(`tobeAlternativeKey(currentEng(),__p,'${S(1)}')`);
  run(`__auneaTobeAlternatives.set('${key}',{input_hash:'OTRO'})`);
  try{
    const error=run(`tobeOpportunityContext(currentEng(),__p,__p.items[0]).error`);
    assert.equal(error,run(`tobeRulesResultIssue({input_hash:'OTRO'})`));
  }finally{run(`__auneaTobeAlternatives.delete('${key}')`);}
});

test('las condiciones bloqueantes de una vista previa se cuentan', ()=>{
  assert.match(txt(run(`tobeAlternativePendingHtml({pending:['Falta el responsable']})`)),/1 condición bloqueante/);
});

test('un TO-BE ya revisado no ofrece acciones de IA por fila', ()=>{
  run(`window.__st=__p.status;__p.status='REVIEWED'`);
  try{assert.equal(run(`tobeAiRowActions(currentEng(),__p,__p.items[0],'tool')`),'');}
  finally{run(`__p.status=window.__st`);}
});

test('una actividad nueva nunca recibe acciones de IA por fila', t=>{
  stub(t,'internalAiSavedDraft',`()=>({items:[{source_step_id:'${S(1)}'}]})`);
  stub(t,'tobeAiReviewDiff',`()=>({allFields:[{key:'tool',changed:true}],skipped:[]})`);
  assert.notEqual(run(`tobeAiRowActions(currentEng(),__p,__p.items[0],'tool')`),'','la actividad del AS-IS sí las recibe');
  assert.equal(run(`tobeAiRowActions(currentEng(),__p,{isAddition:true,sourceStepId:'${S(1)}'},'tool')`),'');
});

test('las acciones pendientes distinguen avisos internos de actividades', ()=>{
  assert.match(run(`tobePendingAction({id:'__revision__'},'Ver')`),/data-tobe-review-issue/);
  assert.match(run(`tobePendingAction({id:'__solo-inicio'},'Ver')`),/data-tobe-pending/);
});

test('las entradas y salidas ofrecen el catálogo de artefactos', ()=>{
  const label=run(`fieldOptions('OS_ARTIFACT_TYPE')[0].label`);
  assert.ok(run(`tobeArtifactField(__p.items[0],'inputs','Entradas')`).includes(label));
});

test('sin borrador no hay compatibilidad con el AS-IS', ()=>{
  assert.equal(run(`tobeAsisCompatibility(currentEng(),null).message`),'No existe un borrador TO-BE vigente.');
});

test('la revisión humana vigente se recupera con el hash de la propuesta', (t)=>{
  stub(t,'currentDiagnosticOutput',`()=>({input_snapshot_hash:'D'})`);
  run(`__p.aiDraft={proposal:{input_hash:'H'},humanReview:{tobeVersion:__p.version,sourceSnapshotVersion:__p.sourceSnapshotVersion,
    diagnosticInputHash:'D',proposalInputHash:'H',proposalFingerprint:tobeCandidateFingerprint(__p)}}`);
  t.after(()=>run(`delete __p.aiDraft`));
  assert.ok(run(`!!tobeHumanReviewRecord(currentEng(),__p)`));
});

test('detalle, tiempo y rutas de las actividades futuras', ()=>{
  assert.equal(run(`tobeFutureStepDetails({},{_details:{inputs:'X'}}).inputs`),'X');
  assert.equal(run(`tobeFutureStepDetails({_details:{actor:'FINANCE'}},{}).actor`),'FINANCE');
  assert.equal(run(`tobeTimeSummary({comparable:false,change:'Sin estimación',current:'5 min'})`),'Opcional · Actual 5 min');
  const values=json(`tobeFlowOptions(currentEng(),__p,__p.items[0]).map(x=>x.value)`);
  assert.ok(!values.includes('${S(1)}'.replace('${S(1)}',run(`tobeFlowItemId(__p.items[0])`))));
  assert.ok(values.includes(run(`tobeFlowItemId(__p.items[1])`)));
});

test('una actividad nueva cita su paso de origen', ()=>{
  assert.match(run(`tobeDecisionSourceSummaryHtml(currentEng(),__p,{isAddition:true,sourceStepName:'Recibir factura PDF'})`),/vinculada a Recibir factura PDF/);
});

test('sin borrador no se evalúa ni la preferencia de conservar herramientas', t=>{
  stub(t,'tobeProposalSnapshot',`()=>({answers:{DF089:['KEEP_EXISTING']}})`);
  const item={automationAi:'Registro automático en el ERP'};
  assert.equal(json(`tobeConstraintAssessments(currentEng(),__p,${JSON.stringify(item)})`).length,1,'con borrador sí avisa');
  assert.deepEqual(json(`tobeConstraintAssessments(currentEng(),null,${JSON.stringify(item)})`),[]);
});

test('sin borrador no hay restricciones ni hallazgos de optimización', ()=>{
  assert.deepEqual(json(`tobeConstraintAssessments(currentEng(),null,{})`),[]);
  assert.deepEqual(json(`tobeConstraintAssessments(null,__p,__p.items[0])`),[]);
  assert.deepEqual(json(`tobeConstraintAssessments(currentEng(),__p,null)`),[]);
  assert.deepEqual(json(`tobeOptimizationFindings(currentEng(),null,{})`),[]);
});

test('el panel de impacto nombra los pasos siguientes de la actividad', ()=>{
  assert.match(txt(run(`tobeOptimizationPanelHtml(currentEng(),__p,__p.items[1])`)),/Pasos siguientes Cotejar pedido y albarán/);
});

test('un cambio aplicado por reglas muestra su procedencia en su campo', ()=>{
  run(`__p.aiDraft={applyHistory:[{transaction:{changes:[]},sourceStepId:'${S(1)}',fields:['tool'],provenance:'RULES'}]}`);
  try{assert.match(run(`tobeWithAiHint(currentEng(),__p,__p.items[0],'tool','<input>')`),/Procedencia/);}
  finally{run(`delete __p.aiDraft`);}
});

test('la revisión global: enlaces, avisos y opciones', (t)=>{
  assert.deepEqual(json(`tobeGlobalLinksForStep(currentEng(),__p,null)`),[]);
  assert.deepEqual(json(`tobeGlobalGroupWarnings({entries:[{issues:['a',' a ','b']}]})`),['a','b']);
  assert.deepEqual(json(`tobeGlobalOptionWarnings({entries:[{issues:['q']},{issues:['q','r']}]},{issues:['q','r']})`),['r']);
  stub(t,'tobeGlobalStored',`()=>({opportunities:[]})`);
  assert.equal(run(`tobeGlobalLinkedStepHtml(currentEng(),__p,__p.items[0])`),'');
});
// [AUNEA-TEST-COVERAGE-TOBE-948] END
