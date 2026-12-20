// [AUNEA-TEST-COVERAGE-PROCESS-943] START — Comportamiento del mapa AS-IS que ninguna prueba vigilaba.
// PURPOSE: cubrir con resultados observables las roturas del mapa de proceso y su bloqueo de edición.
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

test.before(async()=>{
  await run(`(async()=>{const row=uat3Seed(await (await fetch('uat/cases/invoices.json')).json());
    if(typeof reconcileLoadedUat3InvoiceFlow==='function')reconcileLoadedUat3InvoiceFlow(row.engagement);
    state.companies.push(row.company);state.contacts.push(...row.contacts);state.opportunities.push(row.opportunity);
    state.engagements.push(row.engagement);state.activeEngagementId=row.engagement.id;window.confirm=()=>true;})()`);
});
const lock=()=>run(`writeProcessEditorLease(currentEng().id,'tok')`);
const unlock=()=>run(`localStorage.removeItem(PROCESS_EDITOR_LEASE_KEY)`);

test('con la vista con cliente abierta, la consola no puede tocar el AS-IS',()=>{
  lock();
  assert.equal(run(`isAsisConsoleLocked()`),true);
  run(`supersedeStep('${S(6)}');supersedeFriction(currentEng().frictions[0].id)`);
  assert.equal(run(`currentEng().processSteps.find(s=>s.id==='${S(6)}').status||''`)==='SUPERSEDED',false);
  assert.notEqual(run(`currentEng().frictions[0].status||''`),'SUPERSEDED');
  run(`document.getElementById('modalRoot').innerHTML='';openFrictionModal();addDecisionStep()`);
  assert.equal(doc.getElementById('modalRoot').innerHTML,'');
  assert.equal(run(`confirmClosingAsIs()`),undefined);
  assert.match(run(`asisConsoleLockNotice()`),/Vista con cliente abierta/);
  run(`document.body.insertAdjacentHTML('beforeend','<button id="addStep"></button>');applyAsisConsoleEditLock()`);
  assert.ok(doc.body.classList.contains('asis-console-locked'));
  assert.ok(doc.getElementById('addStep').disabled);
  unlock();
  run(`applyAsisConsoleEditLock();document.getElementById('addStep').remove()`);
  assert.equal(run(`asisConsoleLockNotice()`),'');
  assert.ok(!doc.body.classList.contains('asis-console-locked'));
});

test('sin bloqueo, eliminar un paso lo retira y abrir fricción muestra el formulario',()=>{
  unlock();
  const was=run(`currentEng().processSteps.find(s=>s.id==='${S(6)}').status`);
  const refs=run(`JSON.stringify(currentEng().processSteps.map(s=>[s.normal_next_step,s.exception_path]))`);
  run(`supersedeStep('${S(6)}')`);
  assert.equal(run(`currentEng().processSteps.find(s=>s.id==='${S(6)}').status`),'SUPERSEDED');
  run(`(()=>{const e=currentEng(),back=${refs};e.processSteps.forEach((s,i)=>{s.normal_next_step=back[i][0];s.exception_path=back[i][1]});e.processSteps.find(s=>s.id==='${S(6)}').status=${JSON.stringify(was)}??undefined})();document.getElementById('modalRoot').innerHTML='';addDecisionStep()`);
  assert.notEqual(doc.getElementById('modalRoot').innerHTML,'');
  run(`closeModal()`);
});

test('la propia ventana del editor nunca se bloquea a sí misma',()=>{
  lock();
  run(`history.replaceState(null,'','?editorToken=tok#process-editor')`);
  assert.equal(run(`isAsisConsoleLocked()`),false);
  assert.equal(run(`processEditorToken()`),'tok');
  assert.match(run(`processPage()`),/data-process-engagement|client/i);
  run(`history.replaceState(null,'','?#process-editor');localStorage.removeItem(PROCESS_EDITOR_LEASE_KEY);startProcessEditorLease()`);
  assert.equal(run(`readProcessEditorLease()`),null,'sin token no se reserva el editor');
  run(`history.replaceState(null,'','?editorToken=tok2#process-editor');startProcessEditorLease();clearInterval(__auneaProcessEditorHeartbeat)`);
  assert.equal(json(`readProcessEditorLease().token`),'tok2');
  run(`history.replaceState(null,'','/index.html');localStorage.removeItem(PROCESS_EDITOR_LEASE_KEY)`);
  assert.equal(run(`processEditorToken()`),'');
});

test('el vigilante del bloqueo se arranca una sola vez',()=>{
  run(`startProcessEditorLeaseMonitor()`);
  assert.ok(run(`__auneaProcessEditorMonitor`));
  run(`clearInterval(__auneaProcessEditorMonitor)`);
});

test('las capas del AS-IS nacen sin confirmar y solo cuentan todas juntas',()=>{
  assert.deepEqual(json(`processLayerConfirmations({})`),{map:false,frictions:false,risks:false,impact:false});
  assert.equal(run(`allProcessLayersConfirmed({layerConfirmations:{map:true,frictions:true,risks:true,impact:false}})`),false);
  assert.equal(run(`allProcessLayersConfirmed({layerConfirmations:{map:true,frictions:true,risks:true,impact:true}})`),true);
  assert.deepEqual(json(`processLayerIntegrityIssues(null,'risks')`),[{layer:'risks',message:'No hay un estudio activo.'}]);
});

test('los metadatos de paso y fricción se conservan al volver a leerlos',()=>{
  assert.deepEqual(json(`stepMeta({_ui:{a:1},_details:{b:2}})`),{_ui:{a:1},_details:{b:2}});
  assert.deepEqual(json(`frictionMeta({_ui:{a:1},_details:{b:2}})`),{_ui:{a:1},_details:{b:2}});
  assert.deepEqual(json(`stepMeta({})`),{_ui:{},_details:{}});
});

test('los tiempos declarados se entienden en minutos, horas, días y semanas',()=>{
  assert.equal(run(`processTimeAnswerContext('')`),null);
  assert.deepEqual(json(`processTimeAnswerContext(30)`),{value:30,unit:'min'});
  assert.deepEqual(json(`processDurationContext('2 h')`),{minutes:120,label:'2 h'});
  assert.equal(json(`processDeclaredCycleContext(currentEng()).minutes`),72*60);
  assert.equal(json(`processDeclaredSlaContext(currentEng()).minutes`),48*60);
  assert.equal(json(`asisTemporalRequest(currentEng()).declared_cycle_minutes`),72*60);
  assert.match(run(`asisTemporalBar(currentEng())`),/72 h/);
});

test('el peso de un paso se calcula sobre el ciclo declarado y se repinta al escribir',()=>{
  assert.match(run(`processTimeShareHtml(currentEng(),'t1',432)`),/10,0/);
  assert.equal(run(`processTimeShareHtml({answers:{}},'t1',10)`),'');
  run(`document.body.insertAdjacentHTML('beforeend','<div id="__ts">'+processTimeShareHtml(currentEng(),'t1',0)+'<input id="t1" value="432"><select id="t1_unit"><option value="min" selected>min</option></select></div>');bindProcessTimeShares()`);
  assert.match(doc.querySelector('#__ts [data-step-time-share-text]').textContent,/10,0/);
  run(`document.getElementById('__ts').remove()`);
});

test('los controles numéricos de fricción conservan el valor guardado',()=>{
  assert.equal(frag(run(`frictionNumberControl('m',{value:5},'money')`)).querySelector('#m').value,'5');
  assert.equal(frag(run(`frictionNumberControl('m',7,'money')`)).querySelector('#m').value,'7');
});

test('un paso está dentro de una bifurcación solo si la estructura lo dice',()=>{
  assert.equal(run(`processStepInsideBranch(currentEng(),'${S(5)}')`),true);
  assert.equal(run(`processStepInsideBranch(currentEng(),'')`),false);
  assert.equal(run(`processStepInsideBranch(currentEng(),'${S(6)}')`),false);
});

test('los destinos de una decisión excluyen el propio paso',()=>{
  const opts=json(`decisionDestinationOptions(currentEng(),{id:'${S(4)}'}).map(o=>o.value)`);
  assert.ok(!opts.includes(S(4)));
  assert.ok(opts.includes(S(5)));
  const html=run(`exceptionControl(activeSteps(currentEng())[4],currentEng())`);
  assert.match(html,/Dirección no aprueba la factura/);
});

test('el selector con catálogo reconoce un valor propio como «Otro»',()=>{
  const opts=json(`fieldOptions('OS_TOOL_CATEGORY').map(o=>o.value)`);
  const own=frag(run(`datalistControl('dl','OS_TOOL_CATEGORY','${opts[0]}','x')`));
  assert.equal(own.querySelector('#dl').value,opts[0]);
});

test('el mapa pinta iconos por tipo de paso y los límites de inicio y fin',()=>{
  assert.deepEqual(json(`['ST04','ST05','ST03'].map(t=>processNodeIconName({step_type:t}))`),['decision','approval','system']);
  assert.equal(run(`processNodeIconName(null)`)!=='',true);
  assert.notEqual(run(`processNodeIconSvg('decision')`),run(`processNodeIconSvg('nada')`));
  assert.match(run(`processNodeIconSvg('nada')`),/M6 4h12|path/);
  assert.match(run(`flowBoundaryNode('start','A')`),/Inicio/);
  assert.match(run(`flowBoundaryNode('end','B')`),/Fin/);
  assert.notEqual(run(`flowBoundaryNode('start','A')`).match(/<svg[\s\S]*?<\/svg>/)[0],run(`flowBoundaryNode('end','A')`).match(/<svg[\s\S]*?<\/svg>/)[0]);
  assert.equal(run(`processBoundaryValue(currentEng(),'DF014','pendiente','DF012')`),'Recepción de email con factura PDF adjunta');
  assert.equal(run(`processBoundaryValue({answers:{}},'DF014','pendiente')`),'pendiente');
});

test('el mapa AS-IS de impacto es de solo lectura',()=>{
  const e='currentEng()',steps='activeSteps(currentEng())',fr='activeFrictions(currentEng())';
  const page=frag(run(`asisMapPage(${e},${steps},${fr})`));
  assert.equal(page.querySelector('[data-edit-step]'),null);
  const edit=frag(run(`processGraphHtml(${e},${steps},${fr},'a','b','cliente',false)`));
  assert.ok(edit.querySelector('[data-graph-node]'));
  assert.match(run(`graphNodeCard(${e},activeSteps(currentEng())[4],4,${fr})`),/Aprobar factura por dirección/);
  assert.match(run(`stepsEditor(${e},${steps},${fr})`),/Recibir factura PDF/);
  assert.match(run(`frictionsEditor(${e},${steps},${fr})`),/process-row/);
  assert.match(run(`asisParticipantContext(${e})`),/Roles declarados/);
  assert.equal(run(`asisParticipantContext({answers:{}})`),'');
});

test('las señales complementarias, la demanda y el resumen de impacto salen del estudio',()=>{
  assert.ok(Array.isArray(json(`asIsComplementarySignals(currentEng())`)));
  assert.match(run(`asisDemandBaseline(currentEng())`),/\d/);
  assert.match(run(`asisOverview(currentEng(),activeSteps(currentEng()),activeFrictions(currentEng()))`),/Recepción de email/);
  const sum=frag(run(`impactLayerReviewSummary(currentEng())`));
  assert.match(sum.textContent,/Impactos registrados\s*6/);
  assert.match(frag(run(`impactLayerReviewSummary(null)`)).textContent,/Impactos registrados\s*0/);
  assert.ok(Array.isArray(json(`pg05PendingReviewIssues(currentEng())`)));
  assert.deepEqual(json(`pg05PendingReviewIssues(null)`),['No hay estudio activo']);
});

test('la barra de confirmación de capa explica lo que falta y lleva a la siguiente',()=>{
  const bar=frag(run(`asisLayerConfirmBar('map',false,[{message:'Falta el responsable'}])`));
  assert.match(bar.textContent,/Falta el responsable/);
  assert.match(run(`asisLayerConfirmBar('map',true,[])`),/Fricciones/);
  assert.match(run(`layerCanonicalQuestions(currentEng(),'S05')+'x'`),/x$/);
});

test('la página de riesgos no muestra los riesgos sustituidos',()=>{
  const id=run(`currentEng().risks[0].risk_title||currentEng().risks[0].title||currentEng().risks[0].id`);
  run(`currentEng().risks[0].status='SUPERSEDED'`);
  const html=run(`consultantRisksPage()`);
  run(`currentEng().risks[0].status=undefined`);
  assert.ok(!html.includes(id));
});

test('la migración de captura pone a cero las pérdidas desconocidas y tolera vacío',()=>{
  const out=json(`(()=>{const list=[{answers:{},answerDetails:{},frictions:[{active_time_loss:{mode:'UNKNOWN',value:5}}]}];migrateProcessCaptureIntegrity(list);return list[0].frictions[0].active_time_loss.value})()`);
  assert.equal(out,0);
  assert.doesNotThrow(()=>run(`migrateProcessCaptureIntegrity(null)`));
});

test('el responsable del tiempo de una fricción solo ofrece pasos marcados',()=>{
  run(`document.body.insertAdjacentHTML('beforeend','<div id="__fo"><input type="checkbox" data-v1-multi="fr_steps" value="A" checked><div class="canonical-aunea-select"><input id="fr_time_owner"><details class="aunea-select"><button data-process-select-option="fr_time_owner" data-value="A"></button><button data-process-select-option="fr_time_owner" data-value="B"></button></details></div></div>');syncFrictionTimeOwnerOptions()`);
  const [a,b]=[...doc.querySelectorAll('#__fo [data-process-select-option]')];
  assert.equal(a.hidden,false);assert.equal(b.hidden,true);
  run(`document.getElementById('__fo').remove()`);
});

test('la frecuencia en porcentaje oculta el periodo',()=>{
  run(`document.body.insertAdjacentHTML('beforeend','<div id="__fq" data-fr-frequency-control="fq"><select id="fq_mode"><option value="percent" selected>%</option></select><input id="fq"><span data-fr-frequency-percent-suffix></span><span data-fr-frequency-period-wrap></span></div>');bindFrictionFrequencyControl('fq')`);
  assert.equal(doc.querySelector('#__fq [data-fr-frequency-period-wrap]').style.display,'none');
  assert.equal(doc.querySelector('#__fq [data-fr-frequency-percent-suffix]').style.display,'');
  run(`document.getElementById('__fq').remove()`);
});

test('dibujar el mapa traza las líneas entre nodos',()=>{
  run(`document.body.insertAdjacentHTML('beforeend','<div id="__gb" class="process-graph-board"><svg class="process-graph-lines"></svg>'+processGraphHtml(currentEng(),activeSteps(currentEng()),activeFrictions(currentEng()),'a','b')+'</div>');drawProcessGraph(document.getElementById('__gb'))`);
  assert.ok(doc.querySelector('#__gb .process-graph-lines').childNodes.length>0);
  run(`document.getElementById('__gb').remove()`);
});

test('el carril abre el estudio, el registro se lee en castellano y los desplegables se cierran',()=>{
  run(`document.body.insertAdjacentHTML('beforeend','<button id="__rc" data-open-context="'+currentEng().id+'"></button>');bindRailContextActions();state.activeEngagementId=null;document.getElementById('__rc').click()`);
  assert.equal(run(`state.activeEngagementId`),run(`state.engagements[0].id`));
  run(`document.getElementById('__rc').remove()`);
  assert.doesNotMatch(run(`readableAuditMessage('Cambio en DF001')`),/DF001/);
  assert.equal(run(`readableAuditMessage(null)`),'');
  run(`document.body.insertAdjacentHTML('beforeend','<details id="__d1" class="aunea-select" open></details><details id="__d2" class="aunea-select" open><i id="__in"></i></details>');closeOtherAuneaSelects(document.getElementById('__in'))`);
  assert.equal(doc.getElementById('__d1').open,false);assert.equal(doc.getElementById('__d2').open,true);
  run(`document.getElementById('__d1').remove();document.getElementById('__d2').remove()`);
});
// [AUNEA-TEST-COVERAGE-PROCESS-943] END
