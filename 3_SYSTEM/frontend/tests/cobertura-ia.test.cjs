// [AUNEA-TEST-COVERAGE-AI-949] START — Comportamiento del asistente IA, la revisión de resultados y los eventos del trabajo interno que ninguna prueba vigilaba.
// PURPOSE: cubrir con resultados observables las roturas del lote A4 (grupo 3): revisión de resultados, piloto IA, auditoría y eventos de PG11.
// SOURCE: docs/audit/pruebas-mutantes.json (lote A4). INPUTS: runtime sin red, expediente de facturas sellado y su borrador TO-BE.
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
const S=n=>'UAT3-CASE-INVOICE-STEP-00'+n;
function stub(t,name,src){
  run(`window.__orig_${name}=${name};${name}=${src};`);
  t.after(()=>run(`${name}=window.__orig_${name};`));
}
function html(t,markup){
  const host=doc.createElement('div');host.innerHTML=markup;doc.body.appendChild(host);
  t.after(()=>host.remove());
  return host;
}

test.before(async()=>{
  await run(`(async()=>{const row=uat3Seed(await (await fetch('uat/cases/invoices.json')).json());
    if(typeof reconcileLoadedUat3InvoiceFlow==='function')reconcileLoadedUat3InvoiceFlow(row.engagement);
    state.companies.push(row.company);state.contacts.push(...row.contacts);state.opportunities.push(row.opportunity);
    state.engagements.push(row.engagement);state.activeEngagementId=row.engagement.id;
    const e=currentEng();e.confirmedAsIs=true;e.answers.DF093='YES';e.asIsConfirmedAt=now();
    sealConfirmedSnapshot(e,'prueba');createTobeDraft(e);window.__p=latestTobe(e);
    window.__toasts=[];toast=m=>window.__toasts.push(String(m));
    internalWorkEventsActions();internalWorkEventsDecisions();})()`);
});

// ── Revisión de resultados ────────────────────────────────────────────────
test('sin un origen seguro, la huella de la revisión no se calcula en silencio', async()=>{
  await assert.rejects(()=>run(`reviewDigest({a:1})`),/HTTPS o localhost/);
});

test('sin revisión abierta no se avanza nada', ()=>{
  assert.equal(run(`advanceOutputReview(currentEng())`),false);
});

test('la comprobación de la revisión viaja con la credencial de edición', async t=>{
  stub(t,'reviewRequest',`()=>({})`);
  stub(t,'reviewedDesignReference',`async()=>null`);
  stub(t,'fetch',`async(u,o)=>{window.__headers=o.headers;return {ok:false,json:async()=>({detail:'parar aquí'})}}`);
  run(`window.__wh=studySync.writerHeaders;studySync.writerHeaders=()=>({'X-Prueba':'editor'});
    window.__bo=state.backendOnline;state.backendOnline=true;`);
  t.after(()=>run(`studySync.writerHeaders=window.__wh;state.backendOnline=window.__bo`));
  await assert.rejects(()=>run(`reviewOperation('verify',{sources:{output:{engagement_id:'E1'}}})`),/parar aquí/);
  assert.equal(run(`window.__headers['X-Prueba']`),'editor');
});

test('sin aprobación del consultor no se verifican los resultados', async t=>{
  stub(t,'buildResultsProjection',`()=>({})`);
  stub(t,'approvedOutputReview',`()=>null`);
  await assert.rejects(()=>run(`verifyReviewedOutput(currentEng())`),/aprobación vigente del consultor/);
});

// ── Eventos del trabajo interno ───────────────────────────────────────────
test('el resumen de pendientes se refresca aunque no esté el botón de revisión', t=>{
  const host=html(t,'<div data-tobe-blockers></div><span data-tobe-current-choice>antes</span>');
  run(`state.activePage='tobe'`);
  run(`internalWorkEventsAutosave({tobeMaybeAdvanceActivity:()=>{}}).refreshTobePendingWork()`);
  assert.notEqual(host.querySelector('[data-tobe-current-choice]').textContent,'antes');
});

test('al enfocar el campo pendiente se cancela el salto automático pendiente', t=>{
  stub(t,'tobeActivityDesignIssue',`()=>{window.__evaluado=(window.__evaluado||0)+1;return ''}`);
  run(`state.activePage='tobe';window.__ins=internalWorkEventsInspector();window.__evaluado=0`);
  const host=html(t,'<input data-tobe-field="transformation">');
  const cambio=()=>host.querySelector('input').dispatchEvent(new r.w.Event('change',{bubbles:true}));
  cambio();run(`__ins.tobeMaybeAdvanceActivity()`);
  assert.ok(run(`window.__evaluado`)>0,'un cambio discreto sí prepara el salto');
  run(`window.__evaluado=0`);cambio();
  run(`__ins.focusTobePendingField();__ins.tobeMaybeAdvanceActivity()`);
  assert.equal(run(`window.__evaluado`),0);
});

test('cambiar el tipo de una actividad nueva la guarda en la página del TO-BE', t=>{
  run(`__p.flow=__p.flow||{};__p.flow.addedSteps=[{id:'TOBE-NUEVA',isAddition:true,status:'ACTIVE'}]`);
  t.after(()=>run(`__p.flow.addedSteps=[]`));
  stub(t,'saveTobeFromDom',`()=>{window.__guardado=1;return true}`);
  stub(t,'saveState',`()=>true`);
  stub(t,'render',`()=>{}`);
  run(`state.activePage='tobe';window.__guardado=0`);
  const host=html(t,'<select data-tobe-field="stepType" data-tobe-item="TOBE-NUEVA"><option>ST01</option></select>');
  host.querySelector('select').dispatchEvent(new r.w.Event('change',{bubbles:true}));
  assert.equal(run(`window.__guardado`),1);
});

test('analizar las actividades pendientes lanza el generador una sola vez', async t=>{
  stub(t,'generateTobeAiPilot',`async()=>{window.__generado=(window.__generado||0)+1}`);
  run(`state.activePage='tobe';window.__generado=0`);
  const host=html(t,'<button data-tobe-generate-all-remaining>Analizar</button>');
  host.querySelector('button').dispatchEvent(new r.w.MouseEvent('click',{bubbles:true}));
  await new Promise(res=>setTimeout(res,0));
  assert.equal(run(`window.__generado`),1);
});

// ── Piloto IA: progreso, cancelación y botones ───────────────────────────
test('el progreso vacío retira el indicador de la página', t=>{
  stub(t,'internalAiProgressHtml',`()=>''`);
  const host=html(t,'<div data-pg11-progress="global">50 %</div>');
  run(`internalAiUpdateProgress(currentEng())`);
  assert.equal(host.querySelector('[data-pg11-progress]'),null);
});

test('una ejecución cancelada se detiene', t=>{
  run(`__auneaAiRuns.set('K-CANCEL',{cancelled:true})`);
  t.after(()=>run(`__auneaAiRuns.delete('K-CANCEL')`));
  assert.throws(()=>run(`internalAiAssertActive('K-CANCEL')`),/PG11_AI_CANCELLED/);
});

test('mientras la IA trabaja, sus botones quedan desactivados', t=>{
  stub(t,'internalAiPilotKey',`()=>'K-BUSY'`);
  run(`__auneaAiWorking.add('K-BUSY')`);
  t.after(()=>run(`__auneaAiWorking.delete('K-BUSY')`));
  const host=html(t,'<button id="generateTobeAiPilot">Generar</button>');
  run(`internalAiSyncButtons(currentEng())`);
  assert.equal(host.querySelector('button').disabled,true);
});

test('el progreso de una ejecución activa se distingue del reposo', t=>{
  stub(t,'internalAiPilotKey',`()=>'K-PROG'`);
  const idle=run(`internalAiProgressHtml(currentEng(),'steps')`);
  run(`__auneaAiRuns.set('K-PROG',{mode:'steps',detail:'Analizando la actividad de prueba',startedAt:Date.now()})`);
  t.after(()=>run(`__auneaAiRuns.delete('K-PROG')`));
  assert.notEqual(run(`internalAiProgressHtml(currentEng(),'steps')`),idle);
});

test('el panel guía dice que la propuesta IA está pendiente', t=>{
  const host=html(t,'<div class="tobe-ia-guide-summary"><strong>antes</strong><p>antes</p></div>');
  run(`internalAiPilotRefreshPanel(currentEng())`);
  assert.equal(host.querySelector('strong').textContent,'Propuesta IA pendiente');
});

test('refrescar el análisis global repinta su bloque', t=>{
  stub(t,'tobeGlobalOverviewHtml',`()=>'<div id="tobeGlobalAnalysis">nuevo</div>'`);
  html(t,'<div id="tobeGlobalAnalysis">viejo</div>');
  run(`internalAiGlobalRefresh(currentEng())`);
  assert.equal(doc.getElementById('tobeGlobalAnalysis').textContent,'nuevo');
});

test('repintar el análisis global no mete un bloque de problemas dentro de otro', t=>{
  const block=`'<div class="tobe-decision-context" data-tobe-decision="S1"><p>Problemas</p><details class="tobe-decision-context-compact"><summary>Historial</summary></details></div>'`;
  stub(t,'tobeAlternativesHtml',`()=>'<div id="tobeOpportunityWorkbench"></div>'`);
  stub(t,'tobeSelectedItem',`()=>({sourceStepId:'S1'})`);
  stub(t,'tobeDecisionSourceSummaryHtml',`()=>${block}`);
  const host=html(t,'<div id="tobeOpportunityWorkbench"></div><div id="tobeStepDesign">'+eval(block).replace('<details class','<details open class')+'</div>');
  run(`internalAiGlobalRefresh(currentEng())`);run(`internalAiGlobalRefresh(currentEng())`);
  assert.equal(host.querySelectorAll('.tobe-decision-context').length,1);
  assert.equal(host.querySelectorAll('.tobe-decision-context-compact').length,1);
  assert.equal(host.querySelector('.tobe-decision-context-compact').open,true,'el historial abierto sigue abierto');
});

test('el primer intento de un lote global envía la petición original', async()=>{
  const sent=await run(`(async()=>{let b;await internalAiGlobalScopedCall('K-LOTE',async(n,x)=>{b=x;return 'ok'})({lote:1});return JSON.stringify(b)})()`);
  assert.deepEqual(JSON.parse(sent),{lote:1});
});

// ── Borrador, pendientes y revisión ───────────────────────────────────────
test('la revisión acotada conserva su estado', ()=>{
  assert.equal(run(`internalAiBoundedReview({status:'OK'}).status`),'OK');
});

test('sin clave no hay actividades pendientes guardadas', t=>{
  run(`__auneaAiCompletedSteps.set(null,{stepSignature:latestTobe(currentEng()).items.map(x=>String(x.sourceStepId)).join('|'),items:new Map()})`);
  t.after(()=>run(`__auneaAiCompletedSteps.delete(null)`));
  assert.equal(run(`internalAiPendingSteps(currentEng(),null)`),null);
});

test('un TO-BE ya revisado no acepta borrador IA', t=>{
  run(`window.__st=__p.status;__p.status='REVIEWED'`);
  t.after(()=>run(`__p.status=window.__st`));
  assert.equal(run(`persistTobeAiDraft(currentEng())`),false);
});

test('sin clave del estudio no se relanza la revisión IA', async t=>{
  stub(t,'internalAiPilotKey',`()=>null`);
  run(`window.__toasts=[]`);
  await run(`retryTobeAiReviewOnly()`);
  assert.ok(json(`window.__toasts`).includes('No hay un borrador TO-BE vigente para revisar.'));
});

test('el panel de pendientes titula cada tarjeta con su actividad', t=>{
  stub(t,'internalAiCheckpointSaved',`()=>false`);
  const name=run(`__p.items[1].sourceStepName`);
  const out=run(`internalAiPendingPanel(currentEng(),'K',{items:new Map([['${S(2)}',{source_step_id:'${S(2)}',rationale:''}]])},'')`);
  assert.match(out,new RegExp('<h4>'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'</h4>'));
});

// ── Auditoría legible ─────────────────────────────────────────────────────
test('la auditoría pinta los objetos como lista de definiciones', ()=>{
  assert.match(run(`internalAiAuditValues({modelo:'x'})`),/^<dl>/);
});

test('un intento sin validar lo dice', ()=>{
  assert.match(run(`internalAiAuditContext({attempts:[{}]},0)`),/Validación pendiente/);
});

test('las referencias legibles nombran solo las actividades del TO-BE', ()=>{
  const label=run(`internalAiActivityLabel(currentEng(),'${S(1)}')`);
  assert.equal(label,run(`__p.items[0].sourceStepName`)+' ('+S(1)+')');
  assert.equal(run(`internalAiReadableRefs(currentEng(),['${S(1)}','OTRA'])`),label+', OTRA');
});

test('las observaciones generales solo recogen las globales', ()=>{
  const out=run(`internalAiReviewPanel({issues:[{step_id:'GLOBAL',issue:'Global uno'},{step_id:'${S(1)}',issue:'Local dos'}]})`);
  assert.match(out,/Global uno/);
  assert.doesNotMatch(out,/Local dos/);
});

test('un bloqueo se nombra como bloqueo', ()=>{
  assert.match(run(`internalAiReviewIssue({category:'BLOCKING',issue:'x'})`),/Bloqueo/);
});
// [AUNEA-TEST-COVERAGE-AI-949] END
