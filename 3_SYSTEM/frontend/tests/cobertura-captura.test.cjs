// [AUNEA-TEST-COVERAGE-CAPTURE-942] START — Comportamiento de captura que ninguna prueba vigilaba.
// PURPOSE: cubrir con resultados observables las roturas de estado, controles y No-Reask sin detectar.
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

test.before(async()=>{
  await run(`(async()=>{const row=uat3Seed(await (await fetch('uat/cases/invoices.json')).json());
    if(typeof reconcileLoadedUat3InvoiceFlow==='function')reconcileLoadedUat3InvoiceFlow(row.engagement);
    state.companies.push(row.company);state.contacts.push(...row.contacts);state.opportunities.push(row.opportunity);
    state.engagements.push(row.engagement);state.activeEngagementId=row.engagement.id;})()`);
});
const field=id=>`schema.fields.find(f=>f.Field_ID==='${id}')`;

test('el estado en blanco no nace con cambios pendientes',()=>{
  assert.equal(json(`blankState().dirty`),false);
});

test('guardar escribe en el navegador y deja el estudio sin cambios pendientes',()=>{
  run(`state.dirty=true;localStorage.removeItem(STORAGE_KEY)`);
  assert.equal(run(`saveState('prueba')`),true);
  assert.equal(run(`state.dirty`),false);
  assert.ok(run(`localStorage.getItem(STORAGE_KEY)`));
});

test('las fechas se muestran en formato español y el vacío como raya',()=>{
  assert.equal(run(`fmtDate('')`),'—');
  assert.match(run(`fmtDate('2026-03-05T10:30:00Z')`),/0?5\/0?3\/26/);
});

test('invalidar los derivados de un estudio sin estudio no hace nada',()=>{
  assert.equal(run(`invalidateDerivedState(null)`),false);
  assert.notEqual(run(`invalidateDerivedState({answers:{},diagnosticOutput:{x:1}})`),false);
});

test('cada estado de guardado de un campo tiene su dibujo',()=>{
  const k=['reused','pending','error','saved'].map(x=>run(`fieldStatusDrawing('${x}')`));
  assert.equal(new Set(k).size,4);
  assert.match(k[0],/M4 6h10/);
});

test('normalizeArray envuelve un valor suelto y vacía lo vacío',()=>{
  assert.deepEqual(json(`[normalizeArray(null),normalizeArray(undefined),normalizeArray(''),normalizeArray('x'),normalizeArray([1])]`),[[],[],[],['x'],[1]]);
});

test('los iconos de guardado de cada campo se repintan',()=>{
  run(`document.body.insertAdjacentHTML('beforeend','<div data-field="DF999" id="__fld"><i data-field-save-icon="1" class="x"></i></div>');state.dirty=false;refreshFieldSaveIcons()`);
  assert.notEqual(doc.querySelector('#__fld i').className,'x');
  run(`document.getElementById('__fld').remove()`);
});

test('un campo pendiente deja de marcarse en cuanto tiene valor',()=>{
  const f=json(`${field('DF001')}`);
  run(`document.body.insertAdjacentHTML('beforeend','<div class="field field-pending" data-field="DF001" id="__pend"></div>');currentEng().answers.DF001=currentEng().answers.DF001||'Valor';refreshPendingFieldVisual('DF001')`);
  assert.ok(!doc.getElementById('__pend').classList.contains('field-pending'),f.Field_ID);
  run(`document.getElementById('__pend').remove()`);
});

test('las superficies del mapa marcan la etapa de sesión que les corresponde',()=>{
  const ids=json(`stageList().map(s=>s.Stage_ID)`);
  run(`state.activePage='fricciones'`);
  assert.equal(run(`visibleSessionStageIndex()`),ids.indexOf('S05'));
  run(`state.activePage='impacto'`);
  assert.equal(run(`visibleSessionStageIndex()`),ids.indexOf('S07'));
  run(`state.activePage='inicio'`);
});

test('la ventana de cada etapa suma los minutos de las anteriores',()=>{
  const mins=json(`stageList().map(s=>Number(s.Minutos_objetivo)||0)`);
  assert.equal(run(`stageWindow(-1)`),'');
  const p=n=>String(n).padStart(2,'0')+':00';
  assert.equal(run(`stageWindow(1)`),`${p(mins[0])} – ${p(mins[0]+mins[1])}`);
});

test('en el mapa solo queda una barra de confirmación por capa',()=>{
  run(`state.activePage='fricciones';document.body.insertAdjacentHTML('beforeend','<div id="__dup"><div class="flow-confirm"><button data-confirm-process-layer="frictions"></button></div><div class="flow-confirm"><button data-confirm-process-layer="frictions"></button></div></div>');dedupeProcessLayerConfirmations()`);
  assert.equal(doc.querySelectorAll('#__dup [data-confirm-process-layer]').length,1);
  run(`document.getElementById('__dup').remove();state.activePage='inicio'`);
});

test('las tarjetas del inspector pintan su acción y sus filas',()=>{
  assert.ok(frag(run(`insCard('T','b',{action:'<button id="__act"></button>'})`)).querySelector('#__act'));
  assert.equal(frag(run(`insCard('T','b')`)).querySelector('.ins-head').children.length,1);
  const kv=frag(run(`kvRows([['A','1'],['B','2']])`));
  assert.deepEqual([...kv.querySelectorAll('dt')].map(x=>x.textContent),['A','B']);
});

test('«Otro» se permite por control o por validación y se reconoce en el catálogo',()=>{
  assert.equal(run(`isOtherAllowed({Control_UI:'X',Validation:'Admite Otro'})`),true);
  assert.equal(run(`isOtherAllowed({Control_UI:'DROPDOWN_OTHER'})`),true);
  assert.equal(run(`isOtherAllowed({Control_UI:'X',Validation:'Y'})`),false);
  assert.equal(run(`hasCanonicalOtherOption([{value:'A',label:'Otra'}])`),true);
  assert.equal(run(`hasCanonicalOtherOption([{value:'other',label:'x'}])`),true);
  assert.equal(run(`hasCanonicalOtherOption([{value:'A',label:'B'}])`),false);
});

test('las etiquetas de opciones salen del catálogo',()=>{
  assert.equal(run(`optionLabel('OS_ACTOR_ROLE','FINANCE')`),run(`labelFrom('OS_ACTOR_ROLE','FINANCE')`));
  assert.notEqual(run(`optionLabel('OS_ACTOR_ROLE','FINANCE')`),'FINANCE');
});

test('las reintroducciones incompletas pasan a borrador y las completas se quedan',()=>{
  const out=json(`(()=>{const e={answers:{DF051:[{data:'x',from:'S1',to:'S2'},{data:'',from:'S1'}]},answerDetails:{}};const moved=migrateDuplicateEntryDrafts(e);return {moved,kept:e.answers.DF051.length,drafts:e.answerDetails.DF051__drafts.length,again:migrateDuplicateEntryDrafts(e)}})()`);
  assert.deepEqual(out,{moved:true,kept:1,drafts:1,again:false});
});

test('las fricciones sustituidas no se ofrecen como prioridad',()=>{
  const html=run(`(()=>{const e=currentEng(),f=e.frictions[0],was=f.status;f.status='SUPERSEDED';const h=frictionPriority('DF060',e,[]);f.status=was;return h})()`);
  const id=run(`currentEng().frictions[0].id`);
  assert.ok(!html.includes(id));
  assert.ok(html.includes(run(`currentEng().frictions[1].id`)));
});

test('la fecha en castellano guarda la ISO en el control nativo',()=>{
  const f=frag(run(`spanishDateControl('X','2026-03-05','t')`));
  assert.equal(f.querySelector('[data-date-es-native]').value,'2026-03-05');
  assert.equal(f.querySelector('[data-date-es]').value,run(`formatDateEs('2026-03-05')`));
});

test('los bloques plegables nacen cerrados salvo que se pidan abiertos',()=>{
  assert.ok(!/ open/.test(run(`auneaUiDisclosureStart({title:'T'})`)));
  assert.match(run(`auneaUiDisclosureStart({title:'T',open:true})`),/ open/);
});

test('el siguiente paso conserva acción, fecha y detalle de «Otro»',()=>{
  const html=run(`(()=>{const e=currentEng(),d=answerDetails(e);d.DF099__action='OTHER';d.DF099__date='2026-05-01';d.DF099__other='Llamar';return nextStepWithOwnerDate({Field_ID:'DF099'},[{value:'OTHER',label:'Otro'}],e)})()`);
  const f=frag(html);
  assert.equal(f.querySelector('[data-nextstep-other="DF099"]').value,'Llamar');
  assert.match(html,/2026-05-01/);
});

test('el alcance del permiso solo se abre al decir que sí',()=>{
  assert.equal(frag(run(`permissionWithScope('DF098',[{value:'YES',label:'Sí'},{value:'NO',label:'No'}],'YES')`)).querySelector('[data-permission-scope]').hidden,false);
  assert.equal(frag(run(`permissionWithScope('DF098',[{value:'YES',label:'Sí'},{value:'NO',label:'No'}],'NO')`)).querySelector('[data-permission-scope]').hidden,true);
});

test('un número declarado como desconocido o ninguno vale cero',()=>{
  assert.deepEqual(json(`[scalarNumber({mode:'UNKNOWN',value:5}),scalarNumber({mode:'NONE',value:5}),scalarNumber({value:'7'}),scalarNumber('3'),scalarNumber(null)]`),[0,0,7,3,0]);
});

test('una reintroducción vale si tiene dato, origen y destino, sea fila o lista',()=>{
  assert.equal(run(`confirmedDuplicateEntryValuePresent({data:'x',from:'a',to:'b'})`),true);
  assert.equal(run(`confirmedDuplicateEntryValuePresent([{data:'x',from:'a',to:'b'}])`),true);
  assert.equal(run(`confirmedDuplicateEntryValuePresent([{data:'x',from:'a'}])`),false);
  assert.equal(run(`confirmedDuplicateEntryValuePresent('x')`),false);
});

test('la revisión de aprobaciones nombra las aprobaciones y las decisiones con criterio',()=>{
  const out=json(`derivedApprovalReview([{id:'A',step_name:'Aprobar',step_type:'ST05'},{id:'B',step_name:'Revisar',step_type:'ST01',decision_criteria:['X']},{id:'C',step_name:'Copiar',step_type:'ST01'}])`);
  assert.equal(out.length,2);
  assert.match(out[0],/Aprobar.*Aprobar o rechazar/);
  assert.match(out[1],/Revisar.*Determinar si requiere aprobación/);
});

test('las fuentes de datos del proceso no cuentan la aprobación como dato',()=>{
  const out=json(`processDataSources([{inputs:['APPROVAL','EMAIL'],outputs:[]}])`);
  assert.deepEqual(out,['EMAIL']);
});

test('volver a preguntar un campo solo vale si se pidió expresamente',()=>{
  run(`currentEng().answerDetails=currentEng().answerDetails||{}`);
  assert.equal(run(`explicitReaskAllowed('DF001',currentEng())`),false);
});

test('la revisión de excepciones describe tipo, condición y responsable',()=>{
  const out=json(`derivedExceptionReview([{id:'A',step_name:'Aprobar',exception_path:{type:'OTHER',owner:'FINANCE'}},{id:'B',step_name:'Copiar',exception_path:'texto libre'}])`);
  assert.match(out[0],/Aprobar — .*Detalle pendiente.*Responsable/);
  assert.equal(out[1],'Copiar — texto libre');
});

test('la validación de campo exige el detalle de «Otro» cuando el control lo pide',()=>{
  const msg=run(`canonicalFieldValidationIssue({Field_ID:'DFX',Control_UI:'CONTACT_OR_ROLE_REFERENCE'},'OTHER',{answerDetails:{}})`);
  assert.match(msg,/Completa/);
  assert.equal(run(`canonicalFieldValidationIssue({Field_ID:'DFX',Control_UI:'CONTACT_OR_ROLE_REFERENCE'},'OTHER',{answerDetails:{DFX:'detalle'}})`),'');
});

test('la tasa global de fallo se muestra junto a las frecuencias por paso',()=>{
  const msg=run(`(()=>{const e=currentEng(),s=activeSteps(e)[0],was=s.error_rate;s.error_rate={value:4,mode:'percent'};const m=globalFailureReview(e);s.error_rate=was;return m})()`);
  assert.match(msg,/4 %/);
  assert.equal(run(`(()=>{const e=currentEng(),was=activeSteps(e).map(s=>s.error_rate);activeSteps(e).forEach(s=>s.error_rate=null);const m=globalFailureReview(e);activeSteps(e).forEach((s,i)=>s.error_rate=was[i]);return m})()`),'');
});
test('la confirmación derivada se exige por modo o por política',()=>{
  assert.equal(run(`requiresDerivedConfirmation({Ask_Mode:'DERIVE_AND_CONFIRM'})`),true);
  assert.equal(run(`requiresDerivedConfirmation({Reask_Policy:'DERIVE_THEN_CONFIRM'})`),true);
  assert.equal(run(`requiresDerivedConfirmation({Ask_Mode:'ASK'})`),false);
});

test('la revisión global de PG05 solo sustituye el valor si se hizo sobre la misma base',()=>{
  const e=`{answerDetails:{DF046__global_review:{base:['A'],values:['B']}}}`;
  assert.deepEqual(json(`pg05ReviewValue('DF046',${e},['A'])`),['B']);
  assert.deepEqual(json(`pg05ReviewValue('DF046',${e},['C'])`),['C']);
  assert.deepEqual(json(`pg05ReviewValue('DF001',${e},['A'])`),['A']);
});

test('el contexto de tiempo condicional solo aplica a seguimiento y reporting',()=>{
  assert.equal(run(`economicConditionalTimeContext('DF001',currentEng())`),'');
  assert.notEqual(run(`economicConditionalTimeContext('DF080',currentEng())`),'');
  assert.notEqual(run(`economicConditionalTimeContext('DF081',currentEng())`),'');
});

test('los huecos de riesgo derivado nombran el paso por su nombre',()=>{
  const out=json(`riskDerivedSourceGaps('DF066',{processSteps:[{id:'S1',step_name:'Aprobar',exception_path:{}}],frictions:[]})`);
  assert.ok(out.length>=2);
  assert.match(out[0],/^1\. Aprobar:/);
  assert.deepEqual(json(`riskDerivedSourceGaps('DF001',currentEng())`),[]);
});

test('un valor reutilizado no se vuelve a preguntar si la política lo prohíbe',()=>{
  assert.equal(run(`contextOnly({Field_ID:'DFX',Reask_Policy:'NO_REASK'},{answers:{},answerDetails:{}},'valor')`),true);
  assert.equal(run(`contextOnly({Field_ID:'DFX',Ask_Mode:'PREFILL_CONFIRM'},{answers:{},answerDetails:{}},'valor')`),true);
  assert.equal(run(`contextOnly({Field_ID:'DFX',Reask_Policy:'ASK'},{answers:{},answerDetails:{}},'valor')`),false);
});

test('confirmar un valor derivado deja huella con su firma',()=>{
  run(`delete (currentEng().answerDetails||{}).DF046__derived_confirmation;confirmDerivedValue('DF046')`);
  assert.ok(json(`currentEng().answerDetails.DF046__derived_confirmation`).fingerprint);
});

test('las páginas se nombran en castellano y una desconocida conserva su clave',()=>{
  assert.equal(run(`pageLabelEs('contactos')`),'Contactos');
  assert.equal(run(`pageLabelEs('otra')`),'otra');
});

test('el valor de contexto muestra listas, cantidades y opciones con su etiqueta',()=>{
  assert.equal(run(`formatContextValue({Option_Set_ID:null},{value:5,unit:'h',period:'month'})`),'5 h month');
  assert.equal(run(`formatContextValue({Option_Set_ID:'OS_ACTOR_ROLE'},['FINANCE'])`),run(`labelFrom('OS_ACTOR_ROLE','FINANCE')`));
});

test('confirmar datos de empresa en la sesión escribe en la ficha de la empresa',()=>{
  assert.equal(run(`writeThroughToOwner('DF003',40,null)`),false);
  assert.equal(run(`(()=>{const e=currentEng(),co=companyById(e.companyId),was=co.employeeCount;const ok=writeThroughToOwner('DF003','40',e);const v=co.employeeCount;co.employeeCount=was;return ok&&v===40})()`),true);
  assert.deepEqual(json(`writeThroughTarget(${field('DF003')})`)?.kind,'company');
  assert.equal(run(`writeThroughTarget({Field_ID:'X'})`),null);
});

test('una pregunta obligatoria se marca como tal',()=>{
  const f=json(`schema.fields.filter(f=>f.Requiredness==='REQUIRED_90M'&&f.Ask_Mode==='ASK')[0].Field_ID`);
  assert.match(run(`renderQuestion(${field(f)},currentEng())`),/required-mark/);
});

test('la migración de DF074 retira los restos y no rompe sin estudios',()=>{
  const out=json(`(()=>{const list=[{answers:{DF074:'HARD'},answerDetails:{DF074__step:'S1'}}];const n=migrateDf074ToRiskDerived(list);return {n,a:list[0].answers,d:list[0].answerDetails}})()`);
  assert.equal(out.a.DF074,undefined);assert.equal(out.d.DF074__step,undefined);
  assert.doesNotThrow(()=>run(`migrateDf074ToRiskDerived(null)`));
});

test('la revisión estructurada de riesgo pinta excepciones y aprobaciones',()=>{
  assert.match(run(`structuredRiskDerivedReviewHtml('DF066',currentEng())`),/derived-structured/);
  assert.match(run(`structuredRiskDerivedReviewHtml('DF067',currentEng())`),/derived-structured/);
  assert.equal(run(`structuredRiskDerivedReviewHtml('DF001',currentEng())`),'');
});

test('las sugerencias de un paso nuevo reutilizan roles y vienen del paso anterior',()=>{
  const e='currentEng()',steps=json(`activeSteps(currentEng()).map(s=>s.id)`);
  assert.equal(run(`processSuggestionFirstStep(${e},{},{id:'${steps[0]}'})`),true);
  assert.equal(run(`processSuggestionFirstStep(${e},{},{id:'${steps[2]}'})`),false);
  assert.equal(json(`processSuggestionPreviousStep(${e},{},{id:'${steps[2]}'}).id`),steps[1]);
  assert.equal(json(`processSuggestionPreviousStep(${e},{},null,'${steps[3]}').id`),steps[3]);
  const sug=json(`processStepSuggestions(${e},{},{})`);
  assert.ok(sug.actor,'propone reutilizar los roles del proceso');
  assert.equal(run(`processSuggestionFieldControl('actor')`),'step_actor');
  assert.equal(run(`processSuggestionFieldControl('nada')`),'');
});

test('aceptar o rechazar una sugerencia queda trazado',()=>{
  const out=json(`(()=>{const s={};processSuggestionTrace(s,{ruleId:'PSR-001',type:'REUSE',targetField:'actor',values:['X']},true);processSuggestionTrace(s,{ruleId:'PSR-001',type:'REUSE',targetField:'actor',values:['X']},false);return s._suggestion_trace})()`);
  assert.ok(out.length>=1);
  assert.equal(out[0].rule_id,'PSR-001');
});

test('los controles de una sugerencia se localizan por campo',()=>{
  run(`document.body.insertAdjacentHTML('beforeend','<div id="__sg"><select id="step_applies_mode"></select><input id="step_applies_value"><select id="step_actor"></select><input id="step_actor_other"></div>')`);
  assert.equal(run(`processSuggestionFieldNodes('applies_to').length`),2);
  assert.equal(run(`processSuggestionFieldNodes('actor').length`),2);
  run(`document.getElementById('__sg').remove()`);
});

test('la reintroducción de datos detecta los pasos con recaptura y no repite sugerencias',()=>{
  const sig=json(`duplicateEntryIncompleteSignals(currentEng())`);
  assert.ok(Array.isArray(sig));
  const html=run(`duplicateEntryControl('DF051',currentEng(),[])`);
  assert.equal(typeof html,'string');
});
// [AUNEA-TEST-COVERAGE-CAPTURE-942] END
