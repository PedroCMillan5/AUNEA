// [AUNEA-UAT-RUNTIME-PROJECT-799] START — Probar la decisión y el proyecto en sesión
const assert = require('node:assert/strict');
// FN-940179
module.exports=async function verifyProject({t,w,d,click,fill,until,schema,railPages,railStages,internalPages}){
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
    // 2026-12-19: antes fijaba tres niveles e I3 prohibido. El propietario decidió ofrecer el
    // multiagente desde N3, así que cuántas se comparan lo dice REF_PRODUCT_OPTION para el nivel
    // funcional del diagnóstico, no un número escrito aquí.
    const ofrecibles=w.eval(
      "solutionOptionCatalogue(currentDiagnosticOutput(currentEng())?.recommendation?.functional_level_id||null).map(x=>x.aiId).join('|')");
    const cuantas=ofrecibles.split('|').length;
    await until(()=>w.eval('(currentEng().scenarioResults||[]).length')===cuantas);
    assert.equal(compareCalls.map(x=>x.ai_level_id).join('|'),ofrecibles,
      'Escenarios compara exactamente los niveles que el catálogo ofrece a este nivel funcional, en orden');
    // 2026-12-21: una sola comparación; cada opción ofrecible es una columna de la misma tabla.
    assert.equal(d.querySelectorAll('#scenarioComparison [data-comparison-col]').length,cuantas,
      'cada opción ofrecible se presenta una al lado de otra');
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
};
// [AUNEA-UAT-RUNTIME-PROJECT-799] END
