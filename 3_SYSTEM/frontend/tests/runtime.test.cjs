// [AUNEA-UAT-RUNTIME-TEST-010] START — Regresión de arranque modular
// PURPOSE: Ejecutar recursos reales y recorrido de captura en un DOM aislado.
// SOURCE: REQ-CRM-002, REQ-DIAG-002, REQ-FRIC-001, REQ-UX-001, REQ-UAT-001; baseline v1.0.4 + V2.0.0 REVIEW runtime.
// INPUTS: frontend servido por HTTP; fixtures sintéticos locales.
// OUTPUTS: assertions ejecutadas; no equivale a validación visual en Chromium.
// SIDE_EFFECTS: servidores efímeros y almacenamiento de prueba en memoria.
// CHANGE_RISK: HIGH.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {JSDOM, VirtualConsole} = require('jsdom');
const {createServer} = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

test('HTTP, arranque, modos UX, CRM, navegación, pasos, fricciones y persistencia aislada', async t => {
  const requests=[], errors=[];
  const server=createServer(async(req,res)=>{
    const name=req.url==='/'?'index.html':req.url.slice(1);
    requests.push(name);
    try { const bytes=await fs.readFile(path.join(root,name));
      res.setHeader('Content-Type',name.endsWith('.js')?'text/javascript':name.endsWith('.json')?'application/json':name.endsWith('.css')?'text/css':'text/html');
      res.end(bytes);
    } catch {res.statusCode=404;res.end('missing');}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const url=`http://127.0.0.1:${server.address().port}/`;
  const console=new VirtualConsole();console.on('jsdomError',e=>errors.push(e.message));
  const dom=await JSDOM.fromURL(url,{resources:'usable',runScripts:'dangerously',virtualConsole:console,beforeParse(w){
    w.structuredClone=structuredClone;
    w.fetch=(input,options)=>fetch(new URL(input,url),options);
    w.confirm=()=>true;
    w.URL.createObjectURL=()=> 'blob:uat';w.URL.revokeObjectURL=()=>{};
  }});
  t.after(()=>dom.window.close());
  const w=dom.window,d=w.document;
  async function until(fn){const end=Date.now()+5000;while(!fn()){if(Date.now()>end)throw Error('Timeout: '+d.body.textContent.slice(-1000));await new Promise(r=>setTimeout(r,20));}}
  const click=s=>{const el=d.querySelector(s);assert.ok(el,s);el.click();};
  const fill=(s,v)=>{const el=d.querySelector(s);assert.ok(el,s);el.value=v;el.dispatchEvent(new w.Event('change',{bubbles:true}));};
  await until(()=>d.querySelector('h1'));
  assert.match(d.querySelector('h1').textContent,/Cockpit/);
  assert.match(d.title,/AUNEA Internal v2\.0\.0 REVIEW/);
  // The rail carries the AUNEA SYSTEM brand, per the approved references. The product version is
  // not shown there and is surfaced on Configuración/Admin instead, so this checks both: the rail
  // reproduces the reference, and the version is still reachable rather than quietly dropped.
  const railLogo=d.querySelector('#railHead .aunea-brand-logo');
  assert.ok(railLogo,'el rail usa el logo oficial');
  assert.match(railLogo.getAttribute('src'),/assets\/brand\/Logo\.png/);
  assert.doesNotMatch(d.querySelector('.sidebar').textContent,/v?2\.0\.0/i,'the rail must not carry a product version string');
  assert.equal(d.querySelectorAll('script:not([src])').length,0);
  for(const file of ['core/state.js','core/i18n.js','services/backend-client.js','services/schema.js','pages/diagnostic-stages.js','ui/renderer.js','domain/no-reask.js','domain/risk.js','domain/economics.js','domain/process-lifecycle.js','pages/results.js','domain/process.js','ui/process-help.js','services/engine-adapter.js','domain/completion.js','ui/shell.js','services/persistence.js','uat/visible.js','uat/endtoend-cases.js','boot.js','styles.css','data/diagnostic-master.min.json'])assert.ok(requests.includes(file),file);
  for(const retired of ['uat/fixtures.js','uat/asis-suite.js','uat/study-suite.js','uat/crm-fixtures.js','uat/study-fixtures.js'])assert.ok(!requests.includes(retired),retired+' must be retired from the runtime');
  assert.ok(!requests.includes('app-no-reask-capacity-v1.js'),'retired capacity wrapper must not be part of the runtime');
  assert.ok(!requests.includes('app-persistence-uat-v1.js'),'retired mixed persistence/UAT module must not be part of the runtime');
  assert.ok(!requests.includes('app-process-editor.js'),'retired mixed risk/economics/lifecycle module must not be part of the runtime');
  const schema=await (await fetch(url+'data/diagnostic-master.min.json')).json();
  assert.equal(new Set(schema.fields.map(f=>f.Field_ID)).size,100);
  assert.equal(schema.no_reask_rules.length,15);
  assert.equal(w.eval("typeof loadSingleUat"),'function','the single end-to-end UAT loader is available');
  assert.equal(w.eval("typeof uat3Seed"),'function','the single UAT reuses the governed end-to-end seed builder');
  assert.equal(w.eval("typeof phase1CrmSeed"),'undefined','superseded Phase 1 fixture is not runtime-loaded');
  assert.equal(w.eval("typeof phase2StudySeed"),'undefined','superseded Phase 2 fixture is not runtime-loaded');
  assert.equal(
    w.eval("auneaWorkspaceBackendCandidate({protocol:'https:',hostname:'sample-space-5500.app.github.dev'})"),
    'https://sample-space-8000.app.github.dev'
  );
  assert.equal(
    w.eval("auneaWorkspaceBackendCandidate({protocol:'http:',hostname:'127.0.0.1'})"),
    ''
  );
  assert.equal(typeof w.top,'object');assert.equal(typeof w.status,'string');
  assert.equal(d.querySelector('#uiModeToggle'),null);
  assert.ok(d.body.classList.contains('mode-internal'));
  click('[data-page="contactos"]');click('#addCompanyBtn');fill('#cCoName','UAT Runtime empresa');click('#modalSave');
  click('#addContactBtn');fill('#cContactFirst','UAT Contacto');fill('#cContactEmail','uat@example.invalid');click('#modalSave');
  click('[data-contact-study]');
  // Opening a study lands on the session surface: the top bar switches to the session context and
  // the private-console marker, and the open study is identified in the rail context card.
  assert.equal(d.querySelector('#breadcrumb').textContent,'');
  assert.equal(d.querySelector('#topbarContext').textContent,'');
  assert.match(d.querySelector('.topbar-study').textContent,/UAT Runtime empresa/);
  assert.equal(d.querySelector('.rail-context'),null,'active context must no longer duplicate the rail');
  assert.ok(d.querySelector('.topbar-study-disclosure [data-change-context]'),'study actions remain available');
  assert.match(d.querySelector('#stepProgress').textContent,/Paso 1 de 9/);
  // DF001 arrives prefilled from the Company and carries its provenance chip — an ordinary filled
  // control, as the references show, not a blank question and not a read-only panel.
  const df001=d.querySelector('.field[data-field="DF001"]');
  assert.ok(df001,'DF001 debe renderizarse en la etapa de contexto');
  assert.ok(df001.innerHTML.includes('UAT Runtime empresa'),'DF001 llega prerrellenado desde la empresa');
  assert.ok(df001.querySelector('.field-status-reused[data-tooltip^="Autocompletado desde"]'),'y declara de dónde viene al pasar el cursor');
  // C01: Teléfono is the prefix+number compound IMG90-01 shows, and both boxes write the single
  // Contact.Teléfono value that DEC-057 closes — not a second attribute.
  await t.test('PG01 Contexto uses only the shared AUNEA Select and no native dropdowns',()=>{
    w.eval("currentEng().stageId='S01';render()");
    const stage=d.querySelector('.stage-card');
    assert.ok(stage,'PG01 stage card exists');
    assert.equal(stage.querySelectorAll('select').length,0,'PG01 must not render any browser-native select');
    for(const selector of ['[data-pg01-contact-ref]','[data-pg01-company="sector"]','[data-pg01-company="orgType"]','[data-pg01-company="entryChannel"]']){
      const hidden=stage.querySelector(selector);
      assert.ok(hidden,selector+' exists');
      assert.ok(hidden.closest('.canonical-aunea-select')?.querySelector('.aunea-select'),'control is wrapped by the single AUNEA Select');
    }
  });
  await t.test('C01 PG01 phone compound writes one Contact field',()=>{
    const prefix=d.querySelector('[data-pg01-phone="prefix"]'),number=d.querySelector('[data-pg01-phone="number"]');
    assert.ok(prefix&&number,'Teléfono se compone de prefijo y número');
    const type=(el,v)=>{el.value=v;el.dispatchEvent(new w.Event('input',{bubbles:true}))};
    type(prefix,'+34');type(number,'612 345 678');
    assert.equal(w.eval('state.contacts[0].phone'),'+34 612 345 678');
    assert.equal(w.eval('typeof state.contacts[0].phonePrefix'),'undefined','no second phone attribute is created');
  });
  await t.test('active context survives Inicio and Abrir / Continuar returns to the open diagnostic',()=>{
    w.eval("setPage('diagnostico')");
    const engId=w.eval('currentEng().id');
    click('#nav [data-page="inicio"]');
    assert.equal(w.eval('state.activePage'),'inicio');
    const open=d.querySelector(`[data-open-context="${engId}"]`);assert.ok(open,'el contexto activo ofrece Abrir / Continuar');
    open.click();
    assert.equal(w.eval('state.activeEngagementId'),engId);
    assert.equal(w.eval('state.activePage'),'diagnostico');
    assert.ok(d.querySelector('[data-field="DF008"]'),'PG01 vuelve a renderizarse');
  });

  await t.test('PG01 contextual Contact creation, conditional Otra and help popovers work in the real DOM',()=>{
    const contactsBefore=w.eval('state.contacts.length');
    const create=d.querySelector('[data-create-contact-for-field="DF007"]');assert.ok(create,'DF007 ofrece crear contacto');
    create.click();
    fill('#cContactFirst','Nueva decisora');
    fill('#cContactEmail','decision@example.invalid');
    click('#modalSave');
    assert.equal(w.eval('state.contacts.length'),contactsBefore+1,'el contacto se crea en CRM');
    const newId=w.eval('state.contacts[state.contacts.length-1].id');
    assert.ok(Array.from(w.currentEng().answers.DF007||[]).includes(newId),'y queda seleccionado en DF007');

    const other=d.querySelector('[data-multi="DF010"][value="OTHER"]');assert.ok(other,'DF010 incluye Otra');
    const detail=d.querySelector('[data-detail-wrap="DF010"]');assert.ok(detail);
    assert.equal(detail.style.display,'none','el detalle de Otra empieza oculto');
    other.checked=true;other.dispatchEvent(new w.Event('change',{bubbles:true}));
    assert.notEqual(detail.style.display,'none','el detalle aparece al seleccionar Otra');

    const help=d.querySelector('.field[data-field="DF008"] [data-help-toggle]');assert.ok(help,'DF008 tiene ayuda');
    const pop=d.getElementById(help.dataset.helpToggle);assert.ok(pop);
    help.click();
    assert.ok(pop.classList.contains('open'),'la ayuda se abre');
    assert.match(pop.textContent,/Para qué sirve:/);
  });

  // C01: Continuar refuses to skip a REQUIRED_90M field of S01; the canonical block is always visible.
  await t.test('C01 Continuar stops on a pending required field in the always-open block',()=>{
    const block=d.querySelector('section.pg01-disclosure');
    assert.ok(block,'PG01 mantiene visible Objetivo, criterios y restricciones');
    assert.match(block.textContent,/Objetivo, criterios y restricciones de la sesión/);
    assert.equal(w.eval('currentEng().stageId'),'S01');
    click('#nextStage');
    assert.equal(w.eval('currentEng().stageId'),'S01','no avanza mientras falte un obligatorio');
    assert.ok(d.querySelector('.field-pending'),'y el campo pendiente queda señalado');
    // With every S01 obligation answered, Continuar advances.
    w.eval(`setAnswer('DF008',['UNDERSTAND']);answerDetails(currentEng()).DF010='Restricción UAT';render()`);
    click('#nextStage');
    assert.equal(w.eval('currentEng().stageId'),'S02','con los obligatorios resueltos sí avanza');
    w.eval(`(()=>{const e=currentEng();e.stageId='S01';render()})()`);
  });
  // The rail no longer carries a single "Diagnóstico" entry: the approved references replace it with
  // the nine numbered session steps, so step 1 is how the diagnostic surface is reached.
  click('[data-stage-nav="S01"]');assert.ok(d.querySelector('h1'),'diagnostico');
  // B01 / VR-02: exercise the rendered navigation and its real click handlers in every context.
  const railPages=()=>Array.from(d.querySelectorAll('#nav [data-page]'),el=>el.dataset.page);
  const railStages=()=>Array.from(d.querySelectorAll('#nav [data-stage-nav]'),el=>el.dataset.stageNav);
  const crmPages=['inicio','empresas','contactos','interacciones','oportunidades','estudios','proyectos'];
  const internalPages=['resultados','tobe','comparacion','recomendacion','escenarios','quote','revision','modoresultados','implementacion'];
  const reached=new Set(['diagnostico']);
  await t.test('VR-02 CRM keeps all relationship pages reachable with an open engagement',()=>{
    click('#nav [data-page="inicio"]');
    for(const page of [...crmPages,'uat','admin']){
      click(`#nav [data-page="${page}"]`);reached.add(page);
      for(const target of crmPages)assert.ok(railPages().includes(target),`${page} -> ${target}`);
      assert.deepEqual(railStages(),[],'CRM must not mix in the diagnostic questionnaire');
      assert.ok(d.querySelector('h1'),page);
    }
    assert.match(d.querySelector('#breadcrumb').textContent,/UAT Runtime empresa/);
    click('#nav [data-page="contactos"]');
    assert.equal(d.querySelector('#breadcrumb').textContent,'CRM · Contactos');
  });
  await t.test('VR-02 Estudios respects PG09 gating and still opens the study',()=>{
    click('#nav [data-page="estudios"]');
    const captured=w.eval('JSON.stringify(currentEng())');
    assert.equal(w.eval('hasConfirmedSnapshot(currentEng())'),false);
    assert.equal(d.querySelector('[data-open-eng-page="resultados"]'),null);
    click('[data-study-actions]');
    assert.ok(d.querySelector('#studyFloatingMenu [data-study-menu-open]'));
    assert.equal(d.querySelector('#studyFloatingMenu [data-study-menu-work]'),null);
    click('#studyFloatingMenu [data-study-menu-open]');
    assert.equal(w.eval('state.activePage'),'diagnostico');
    assert.equal(w.eval('JSON.stringify(currentEng())'),captured);
  });
  await t.test('VR-02 PG01–PG09 keep nine schema steps and exclude CRM/internal work in the Console',()=>{
    const ids=Array.from(w.eval('schema.flow.map(s=>s.Stage_ID)'));
    assert.equal(ids.length,9);
    assert.deepEqual(ids,['S01','S02','S03','S08','S04','S05','S06','S07','S09']);
    const visibleStageIds=ids.filter(id=>!['S04','S05','S06','S07'].includes(id));
    const sessionPages=['inicio','proceso','pasos','fricciones','riesgos','impacto'];
    for(const mode of ['INTERNAL']){
      for(const stage of schema.flow){
        w.eval(`currentEng().stageId='${stage.Stage_ID}';render()`);
        assert.deepEqual(railStages(),visibleStageIds,`${mode} / ${stage.Stage_ID}`);
        assert.deepEqual(railPages(),sessionPages);
        assert.doesNotMatch(d.querySelector('#nav').textContent,/Interacciones|Oportunidades|Trabajo interno|UAT|Configuración/);
        const active=d.querySelector('#nav .nav-step.active');
        if(visibleStageIds.includes(stage.Stage_ID))assert.equal(active?.dataset.stageNav,stage.Stage_ID);
        else assert.equal(active,null,'S04-S07 se trabajan en las páginas AS-IS, no como un segundo rail de etapas');
        assert.equal(w.eval('currentEng().stageId'),stage.Stage_ID);
        assert.ok(d.querySelector('h1'));
      }
      for(const page of ['proceso','pasos','fricciones','riesgos','impacto']){click(`#nav [data-page="${page}"]`);reached.add(page);assert.ok(d.querySelector('h1'),page)}
      assert.deepEqual(railPages(),sessionPages);
      assert.deepEqual(railStages(),visibleStageIds);
      click(`#nav [data-stage-nav="${visibleStageIds[0]}"]`);
    }
  });
  await t.test('PG04 target state keeps Otro conditional and questions 2/3 on full rows',async()=>{
    const html=w.eval(`(()=>{const f=schema.fields.find(x=>x.Field_ID==='DF086');return renderControl(f,[],fieldOptions(f.Option_Set_ID),currentEng())})()`);
    assert.match(html,/value="OTHER"/,'DF086 expone la opción canónica Otro');
    assert.match(html,/data-multi="DF086"/,'la opción Otro escribe sobre DF086');
    assert.match(html,/data-detail-wrap="DF086" style="display:none"/,'el detalle de Otro empieza oculto');
    const css=await fs.readFile(path.join(root,'ui-system.css'),'utf8');
    assert.match(css,/\.field\[data-field="DF087"\],[\s\S]*?\.field\[data-field="DF088"\]\{grid-column:1\/-1\}/,'DF087 y DF088 ocupan filas completas independientes');
  });
  await t.test('PG03 real DOM aligns filled seasonality controls and retains SLA unit when peak period changes',async()=>{
    const before=w.eval('JSON.stringify({stageId:currentEng().stageId,answers:currentEng().answers,details:currentEng().answerDetails,dirty:state.dirty})');
    try{
      w.eval(`(()=>{const e=currentEng();e.stageId='S03';e.answers.DF024='PREDICTABLE';e.answerDetails.DF024='Picos de fin de mes';e.answers.DF025={value:48,unit:'h',mode:''};e.answers.DF026={value:250,unit:'min'};e.answers.DF023={value:170,unit:'case',period:'month'};render()})()`);
      const field=d.querySelector('.field[data-field="DF024"]'),pair=field?.querySelector('.demand-seasonality-pair');
      assert.ok(field?.classList.contains('full'),'DF024 must use the full grid row');
      assert.ok(pair,'seasonality is one paired DOM unit even when prefilled');
      assert.ok(pair.querySelector(':scope > .canonical-aunea-select'),'left-hand select exists');
      assert.ok(pair.querySelector(':scope > .detail-wrap input'),'right-hand detailed cause exists');
      const css=await fs.readFile(path.join(root,'ui-system.css'),'utf8');
      assert.match(css,/\.demand-seasonality-pair\{[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
      const slaUnit=d.querySelector('[data-number-unit="DF025"]');
      assert.equal(slaUnit?.value,'h','the owner value 48 h must render with a selected unit');
      assert.match(d.querySelector('[data-sla-value-wrap="DF025"]').textContent,/horas/);
      assert.match(d.querySelector('[data-s03-service-time-compare]').textContent,/inferior al objetivo/);
      const peakPeriod=d.querySelector('[data-aunea-select-option="DF023__period"][data-value="MONTH"]');
      assert.ok(peakPeriod,'peak-period MONTH option exists');
      peakPeriod.click();
      assert.equal(w.eval('currentEng().answers.DF025.unit'),'h','changing DF023 must not erase DF025 unit');
      assert.equal(d.querySelector('[data-number-unit="DF025"]').value,'h');
      assert.ok(d.querySelector('.field[data-field="DF027"]'),'backlog remains in the same canonical stage');
      assert.match(css,/\.field\[data-field="DF027"\]\{grid-column:1\}/);
    }finally{
      w.eval(`(()=>{const e=currentEng(),prior=${before};e.stageId=prior.stageId;e.answers=prior.answers;e.answerDetails=prior.details;state.dirty=prior.dirty;render()})()`);
    }
  });
  await t.test('VR-02 stage labels and order react to schema changes without a second list',()=>{
    w.eval('window.__flowBefore=schema.flow; schema.flow=schema.flow.slice().reverse().map((s,i)=>i===0?{...s,Stage_ES:"Etapa de prueba del schema"}:s); render()');
    try{
      assert.deepEqual(railStages(),Array.from(w.eval("[...schema.flow.map(s=>s.Stage_ID).filter(id=>!['S04','S05','S06','S07','S09'].includes(id)),'S09']")));
      assert.match(d.querySelector('#nav [data-stage-nav="S09"]').textContent,/Etapa de prueba del schema/);
    }finally{w.eval('schema.flow=window.__flowBefore; delete window.__flowBefore; render()');}
  });
  await t.test('VR-02 session can return to CRM and reopen the same study without losing its stage',()=>{
    w.eval("currentEng().stageId='S04';render()");
    const before=w.eval('JSON.stringify(currentEng())');
    click('#nav [data-page="inicio"]');
    click('#nav [data-page="estudios"]');
    click('[data-open-eng]:not([data-open-eng-page])');
    assert.equal(w.eval('JSON.stringify(currentEng())'),before);
    assert.equal(w.eval('currentEng().stageId'),'S04');
    assert.ok(d.querySelector('#nav [data-page="proceso"]'),'S04 se retoma mediante el bloque AS-IS');
    assert.deepEqual(railStages(),['S01','S02','S03','S08','S09']);
    assert.deepEqual(railPages(),['inicio','proceso','pasos','fricciones','riesgos','impacto']);
  });
  click('[data-page="pasos"]');click('#addStep');fill('#step_name','Validar solicitud');fill('#step_type','ST02');fill('#step_actor','OPERATIONS');
  fill('#step_active','12');fill('#step_wait','60');fill('#step_rework','3');click('#modalSave');
  assert.equal(d.querySelector('#modalSave'),null);
  click('[data-confirm-process-layer="map"]');
   click('[data-page="fricciones"]');click('#addFriction');click('[data-aunea-select-option="fr_type"]:not([data-value=""])');fill('#fr_signal','UAT: faltan datos en la solicitud');click('#modalSave');
  assert.ok(d.querySelector('#modalSave'),'La fricción sin paso ni causa debe seguir abierta');
  const stepChoice=d.querySelector('[data-v1-multi="fr_steps"]'),causeChoice=d.querySelector('[data-v1-multi="fr_causes"]');assert.ok(stepChoice);assert.ok(causeChoice);stepChoice.checked=true;causeChoice.checked=true;click('#modalSave');assert.equal(d.querySelector('#modalSave'),null);
  click('[data-page="pasos"]');
  assert.equal(w.eval('currentEng().layerConfirmations.map'),true,'registering a friction must not revoke the existing client map');
  click('[data-page="fricciones"]');click('[data-confirm-process-layer="frictions"]');
  click('[data-page="riesgos"]');click('[data-confirm-process-layer="risks"]');
  click('[data-page="impacto"]');click('[data-confirm-process-layer="impact"]');
  assert.equal(w.eval('currentEng().confirmedAsIs'),false,'las cuatro capas sólo desbloquean PG09');
  assert.equal(w.eval('hasConfirmedSnapshot(currentEng())'),false,'el snapshot no existe antes del cierre explícito');
  // This generic runtime fixture is intentionally incomplete, so PG09 must not be forced closed here.
  // The complete single-UAT test covers the real final closure. Persist the partial capture as partial.
  click('#saveBtn');
  const saved=JSON.parse(w.localStorage.getItem('aunea_internal_v1'));
  assert.equal(saved.companies.length,1);assert.equal(saved.contacts.length,2);assert.equal(saved.engagements.length,1);
  assert.equal(saved.engagements[0].processSteps[0].active_time,12);
  assert.equal(saved.engagements[0].processSteps[0].wait_time,60);
  assert.equal(saved.engagements[0].processSteps[0].rework_time,3);
  assert.equal(saved.engagements[0].frictions[0].affected_steps.length,1);
  assert.ok(saved.engagements[0].frictions[0].derived_pain_id,'La fricción debe persistir Pain derivado');
  assert.equal(saved.engagements[0].confirmedAsIs,false,'an incomplete generic fixture must not bypass PG09 validation');
  assert.equal(saved.recoveryMeta.format,'AUNEA_INTERNAL_STATE_V1');
  assert.equal(saved.recoveryMeta.productVersion,'2.0.0');
  await t.test('C07 internal review → results → decision → Project → Actuals/Outcomes',async()=>{
    // C07 is a downstream lifecycle fixture, not a second capture-completeness test.
    w.eval('stopBackendMonitor()'); // This fixture supplies its own backend for the whole flow.
    // Give it an explicit synthetic sealed baseline so it exercises only post-diagnostic behavior.
    w.eval(`(()=>{const e=currentEng();e.confirmedAsIs=true;e.answers.DF093='YES';e.asIsConfirmedAt=now();const snap=sealConfirmedSnapshot(e,'fixture sintético C07');e.engineGates={process_design_first:'NO',existing_tool_can_close:'NO',unstructured_interpretation_need:'NO',bounded_action_space:'NO',management_visibility_need:'NO'};e.engineGateReview={snapshotVersion:snap.version,decisions:Object.fromEntries(Object.entries(e.engineGates).map(([key,answer])=>[key,{answer,basis:'CONSULTANT_ASSERTION'}]))};e.lastEngineGateFingerprint=engineGateFingerprint(e);e.lastEngineSnapshotVersion=snap.version;e.diagnosticOutput={optimal_scenario:{scenario_id:'SC-UAT',scenario_name:'Escenario UAT',economics:{annual_active_hours:12}},recommendation:{},economic_result:{},risk_result:{},pain_results:[]};state.activePage='tobe';render()})()`);
    const sealed=w.eval('JSON.stringify(confirmedSnapshot(currentEng()))');
    for(const page of internalPages){
      click(`#nav [data-page="${page}"]`);
      assert.ok(d.querySelector('h1'),page);
      assert.deepEqual(railStages(),[]);
      for(const target of internalPages)assert.ok(railPages().includes(target),target);
      assert.equal(w.eval('JSON.stringify(confirmedSnapshot(currentEng()))'),sealed);
    }
    click('#nav [data-page="tobe"]');
    click('#createTobeDraft');
    const tobeBefore=w.eval('JSON.stringify(confirmedSnapshot(currentEng()))');
    // The PG11 inspector edits one selected activity; populate the other synthetic
    // source activities via the fixture without manufacturing a second UI owner.
    w.eval("latestTobe(currentEng()).items.forEach(x=>{x.transformation='Se mantiene';x.problemResolved='Se mantiene la actividad existente mientras no se acredite una mejora; controles de origen conservados.';if(!x.futureActor)x.futureActor='Responsable del proceso'})");
    d.querySelectorAll('[data-tobe-field="transformation"]').forEach(el=>el.value='Se mantiene');
    d.querySelectorAll('[data-tobe-field="futureActor"]').forEach(el=>el.value='Responsable del proceso');
     d.querySelectorAll('[data-tobe-field="problemResolved"]').forEach(el=>el.value='Se mantiene la actividad existente mientras no se acredite una mejora; controles de origen conservados.');
    // El autoguardado (AUNEA-FE-PG11-AUTOSAVE-530) vuelca lo escrito y refresca la lista
    // de pendientes en sitio, sin repintar: basta con emitir el evento y esperar el retardo.
    d.querySelector('[data-tobe-field="problemResolved"]')
      ?.dispatchEvent(new w.window.Event('input',{bubbles:true}));
    await new Promise(resolve=>w.window.setTimeout(resolve,500));
    const blockersPanel=d.querySelector('[data-tobe-blockers]');
    assert.ok(blockersPanel,'el panel de pendientes existe para poder rellenarse en vivo');
    assert.equal(blockersPanel.hidden,true,'sin actividades pendientes no se lista nada');
    assert.equal(d.getElementById('advanceTobe').disabled,false,'y el botón queda disponible');
    click('#advanceTobe');
    assert.equal(w.eval('latestTobe(currentEng()).status'),'REVIEWED',
      'PG11 must persist REVIEWED on the current Engagement after a synchronous recovery save');
    click('#advanceTobe');
    assert.equal(w.eval('latestTobe(currentEng()).status'),'APPROVED_FOR_CLIENT',
      'PG11 reviewed version should be approved for client');
    assert.equal(w.eval('JSON.stringify(confirmedSnapshot(currentEng()))'),tobeBefore);
    // [AUNEA-UAT-SCENARIO-CHOICE-540] START — la opción elegida llega hasta la cotización y el proyecto.
    // El motor es server-owned: la interfaz sólo pide y presenta, así que se sirve /v1/scenarios/compare
    // con respuestas gobernadas y se comprueba que la elección manda por delante de la óptima.
    const engineFetch=w.fetch;
    const compareCalls=[];
    w.fetch=async(input,options)=>{
      if(!String(input).includes('/v1/scenarios/compare'))return engineFetch(input,options);
      const {scenario}=JSON.parse(options.body);
      compareCalls.push(scenario);
      return {ok:true,status:200,json:async()=>({
        input_snapshot_hash:undefined,rule_bundle_version:undefined,
        compared:{scenario_id:'SC-'+scenario.ai_level_id,scenario_name:scenario.scenario_name,
          action_id:scenario.action_id,ai_level_id:scenario.ai_level_id,
          coverage_by_pain:[],capability_delta:[],assumptions:[],
          economics:{status:'CALCULATED',annual_active_hours:12},risk:{residual_risk_level:'MEDIUM'},
          quote:{status:'OK',one_off_eur:1000*(scenario.ai_level_id==='I2'?7:3),
            recurring_monthly_eur:0,tco_12m_eur:1000*(scenario.ai_level_id==='I2'?7:3)}}})}};
    w.eval('state.backendOnline=true');
    click('#nav [data-page="escenarios"]');
    click('#compareOptions');
    await until(()=>w.eval('(currentEng().scenarioResults||[]).length')===3);
    assert.equal(compareCalls.map(x=>x.ai_level_id).join('|'),'I0|I1|I2',
      'Escenarios compara exactamente los tres niveles gobernados, en orden');
    assert.ok(!compareCalls.some(x=>x.ai_level_id==='I3'),
      'I3 está marcado como futuro en el catálogo y no puede ofrecerse');
    assert.equal(d.querySelectorAll('.option-grid .option-card').length,3,
      'las tres opciones se presentan una al lado de otra');
    // Elegir la que NO es la óptima por defecto: el agente acotado.
    click('[data-pick-option="I2"]');
    assert.equal(w.eval('currentEng().selectedScenarioIndex'),3,
      'la elección apunta al resultado del agente acotado, no a la óptima');
    click('#nav [data-page="quote"]');
    assert.equal(d.querySelector('#quoteScenario').value,'3',
      'la cotización parte de la opción elegida');
    assert.match(d.querySelector('#content').textContent,/7[.\s]?000\s*€/,
      'y presenta el precio que el motor devolvió para esa opción, no el de la óptima');
    // [AUNEA-UAT-SCENARIO-CHOICE-540] END
    const restoreBackend=require('./runtime-harness.cjs').reviewBackend(w);
    const notices=[],previousToast=w.toast;w.toast=msg=>{notices.push(msg);previousToast(msg)};
    click('#nav [data-page="revision"]');click('#createOutputReview');click('#advanceOutputReview');click('#advanceOutputReview');
    await until(()=>w.eval('!!approvedOutputReview(currentEng())?.approval')||notices.length);
    w.toast=previousToast;
    assert.ok(w.eval('!!approvedOutputReview(currentEng())?.approval'),notices.join(' | '));
    assert.equal(w.eval("approvedOutputReview(currentEng()).sources.scenario.scenario_id"),'SC-I2',
      'la revisión humana congela la opción elegida, no la óptima');
    assert.equal(w.eval('engagementStatus(currentEng())'),'Listo para resultados');
    w.open=()=>({});click('#nav [data-page="modoresultados"]');
    if(w.eval('CLIENT_DISPLAY_PAUSED')){
      assert.match(d.querySelector('#content').textContent,/temporalmente bloquead/);
      assert.equal(d.querySelector('#openResultsMode'),null,'no client publication while paused');
      assert.equal(w.eval('engagementStatus(currentEng())'),'Listo para resultados');
      // Continue this internal-only lifecycle fixture without opening/publishing a client window.
      w.eval("advanceEngagementTo(currentEng(),'Sesión 2','UAT recorrido interno, vista cliente en pausa');render()");
    } else {
      click('#openResultsMode');
      await until(()=>w.eval("engagementStatus(currentEng())==='Sesión 2'"));
    }
    restoreBackend();
    assert.equal(w.eval('engagementStatus(currentEng())'),'Sesión 2');
    const originalFetch=w.fetch;
    w.fetch=async(input,options)=>{if(String(input).includes('/v1/solution-specifications/generate')){const body=JSON.parse(options.body);assert.equal(body.request.selected_scenario.scenario_id,'SC-I2','la especificación se genera sobre la opción elegida');return {ok:true,json:async()=>({specification_id:'SPEC-UAT',engagement_id:body.engagement.engagement_id,source_scenario_id:'SC-I2',status:'BLOCKED_NOT_SYSTEM',outputs:[]})}}return originalFetch(input,options)};
    require('./runtime-harness.cjs').decisionBackend(w);
    click('#nav [data-page="implementacion"]');click('#generateSpecification');await until(()=>d.querySelector('#approveSpecification'));click('#approveSpecification');click('#approveSpecification');click('#decideImplementation');
    await until(()=>w.eval('state.projects.length')===1);
    assert.equal(w.eval('state.projects[0].id'),'PRJ-DOM');
    assert.equal(w.eval('state.projects.length'),1);assert.equal(w.eval('engagementStatus(currentEng())'),'Cerrado');
    assert.equal(w.eval('state.projects[0].scenarioRef.scenarioId'),'SC-I2',
      'el proyecto referencia la opción que se eligió en Escenarios');
    click('[data-project-actual]');fill('#actualPhase','Entrega');fill('#actualHours','2');fill('#actualEvidence','Parte de trabajo UAT');click('#modalSave');
    click('[data-project-outcome]');fill('#outcomeValue','10');fill('#outcomePeriod','2026');fill('#outcomeEvidence','Medición anual UAT');click('#modalSave');
    assert.equal(w.eval('state.projects[0].actuals[0].hours'),2);assert.equal(w.eval('projectLearning(state.projects[0])[0].delta'),null,'las horas recuperables no son horas de trabajo observadas');
    assert.match(d.querySelector('#content').textContent,/Estimado frente a real/);w.fetch=originalFetch;
  });
  click('#nav [data-page="inicio"]');click('[data-page="contactos"]');click('[data-contact-study]');click('#saveBtn');
  const saved2=JSON.parse(w.localStorage.getItem('aunea_internal_v1'));
  assert.equal(saved2.companies.length,1);assert.equal(saved2.contacts.length,2);assert.equal(saved2.engagements.length,2);
  await t.test('client windows boot read-only without loading or saving Console records',async()=>{
    for(const hash of ['#session','#results']){
      const reads=[],writes=[],calls=[],clientErrors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>clientErrors.push(e.message));
      const client=await JSDOM.fromURL(url+hash,{resources:'usable',runScripts:'dangerously',virtualConsole:vc,beforeParse(c){
        c.localStorage.setItem('aunea_internal_v1',JSON.stringify({companies:[{id:'SECRET',name:'Internal only'}]}));
        for(const key of ['aunea_session_display_v1','aunea_results_display_v1']){const value=w.localStorage.getItem(key);if(value)c.localStorage.setItem(key,value)}
        const proto=c.Storage.prototype,get=proto.getItem,set=proto.setItem;proto.getItem=function(k){reads.push(k);return get.call(this,k)};proto.setItem=function(k,v){writes.push(k);return set.call(this,k,v)};
        c.fetch=(...args)=>{calls.push(args);throw Error('Client must never call backend')};
      }});
      try{
        await new Promise(resolve=>client.window.addEventListener('load',resolve));
        const cd=client.window.document;
        assert.ok(cd.querySelector('h1,h2'));assert.equal(cd.querySelector('.sidebar,.topbar,input,select,textarea,button'),null);
        assert.equal(client.window.eval('state.companies.length'),0);assert.ok(!reads.includes('aunea_internal_v1'));
        cd.dispatchEvent(new client.window.Event('visibilitychange'));client.window.dispatchEvent(new client.window.Event('beforeunload'));
        assert.deepEqual(writes,[]);assert.deepEqual(calls,[]);assert.deepEqual(clientErrors,[]);
      }finally{client.window.close()}
    }
  });
  assert.deepEqual(errors,[]);
});
// [AUNEA-UAT-RUNTIME-TEST-010] END
