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
  for(const file of ['core/state.js','core/state-answers.js','core/state-nav.js','core/state-ui.js','core/state-study.js','core/i18n.js','services/backend-client.js','services/schema.js','pages/diagnostic-stages.js','pages/diagnostic-stages-pg01.js','pages/diagnostic-stages-stage.js','pages/diagnostic-stages-pg09.js','ui/renderer.js','ui/renderer-duplicates.js','ui/renderer-controls.js','ui/renderer-bind.js','ui/renderer-primitives.js','domain/no-reask.js','domain/no-reask-reuse.js','domain/no-reask-derived.js','domain/no-reask-render.js','domain/risk.js','domain/economics.js','domain/economics-overlap.js','domain/economics-capture.js','domain/process-lifecycle.js','pages/results.js','pages/results-baseline.js','pages/results-workspace.js','pages/results-trace.js','domain/process.js','domain/process-controls.js','domain/process-step-modal.js','domain/process-friction-modal.js','domain/process-graph.js','domain/process-graph-draw.js','domain/process-asis-overview.js','domain/process-asis-layers.js','domain/process-asis-review.js','domain/process-consultant-pages.js','domain/process-finding-actions.js','ui/process-help.js','services/engine-input.js','services/engine-adapter.js','domain/completion.js','ui/shell.js','ui/shell-bind.js','services/persistence.js','services/persistence-sync.js','services/persistence-recovery.js','uat/visible.js','uat/endtoend-cases.js','uat/endtoend-cases-seed.js','uat/endtoend-cases-invoice.js','boot.js','styles.css','data/diagnostic-master.min.json'])assert.ok(requests.includes(file),file);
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
  await require('./runtime-navigation.cjs')({t,w,d,click,fill,until,schema,railPages,railStages,internalPages,crmPages,reached,fs,path,root});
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
  await require('./runtime-project.cjs')({t,w,d,click,fill,until,schema,railPages,railStages,internalPages});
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
