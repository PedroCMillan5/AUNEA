// [AUNEA-UAT-PG12-CHROMIUM-495] START — native PG12 full browser acceptance
// PURPOSE: Verify one canonical process map, both decision routes, three modes,
// linked counters/detail, persistence and structural what-if scenarios in Chromium.
// SOURCE: Simulator CANONICAL PG12; DEC-050/055/075; synthetic four-step PG11 fixture.
// INPUTS: synthetic confirmed AS-IS, reviewed TO-BE, live backend diagnosis.
// OUTPUTS: PASS/FAIL and Chromium screenshots for audit. No real client data.
// SIDE_EFFECTS: disposable browser/localStorage only. CHANGE_RISK: HIGH.
'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const backend=process.env.AUNEA_UAT_BACKEND||'http://127.0.0.1:8017';
const evidence=path.join(__dirname,'browser-evidence');
const contentTypes={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json'};
const server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html');
  const file=path.resolve(root,'.'+pathname);
  if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
  fs.readFile(file,(error,bytes)=>{
    if(error)return res.writeHead(404).end();
    res.setHeader('Content-Type',contentTypes[path.extname(file)]||'application/octet-stream');
    res.end(bytes);
  });
});
const json=async(page,js,arg)=>page.evaluate(js,arg);
async function main(){
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const channel=process.env.AUNEA_BROWSER_CHANNEL||'',
    options={headless:true,...(channel?{channel}:{
      executablePath:process.env.CHROMIUM_PATH||
        (fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
    }),args:['--no-sandbox']};
  const browser=await chromium.launch(options);
  try{
    const context=await browser.newContext({viewport:{width:1440,height:1000}}),
      page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(origin+'/index.html');
    await page.waitForFunction(()=>typeof uat3Seed==='function'&&schema?.fields?.length);
    await page.evaluate(require('./pg11-journey-fixture.cjs'),{kind:'invoice',backend});
    const original=await json(page,()=>JSON.stringify(confirmedSnapshot(currentEng())));
    const before=await json(page,()=>{
      const e=currentEng(),p=latestTobe(e);
      return {status:p.status,steps:p.items.length,
        sourceVersion:tobeProposalSnapshot(e,p).version,issues:tobeFlowIntegrity(e,p)};
    });
    assert.equal(before.status,'DRAFT');
    assert.equal(before.steps,4);
    // Edit the actual PG11 controls (first step: 3 active minutes), visible without opening anything.
    const group=page.locator('#tobeDesignGroup05');
    assert.equal(await group.isVisible(),true,'future time is visible in the ficha without opening anything');
    const minutes=group.locator('[data-tobe-field="futureTime"]');
    const assumption=group.locator('[data-tobe-field="futureTimeAssumption"]');
    await minutes.fill('1,5');
    await page.waitForFunction(()=>document.querySelector('#tobeDesignGroup05 .tobe-design-time-summary')
      ?.textContent.includes('Falta justificar'));
    assert.equal(await minutes.evaluate(el=>document.activeElement===el),true);
    await assumption.fill('Hipótesis de lectura automática con revisión manual');
    await page.waitForFunction(()=>document.querySelector('#tobeDesignGroup05 .tobe-design-time-summary')
      ?.textContent.includes('1,5 min menos'));
    await page.locator('#saveTobe').click();
    await json(page,()=>{state.activePage='comparacion';render();});
    // 2026-12-11 (D7): las cuatro puertas del trabajo interno daban el mismo mensaje en todos los
    // estados previos. Ahora un solo lector nombra el PRIMER eslabon que falta, asi que en DRAFT
    // la comparacion dice «El TO-BE sigue en borrador», no «TO-BE revisado requerido». Lo que esta
    // asercion fija es lo mismo: que DRAFT no abre PG12 y que la pantalla dice por que.
    assert.match(await page.locator('#content').innerText(),/El TO-BE sigue en borrador/,
      'DRAFT must not be accessible in PG12');
    await json(page,()=>{
      const e=currentEng(),p=latestTobe(e);
      const reasons=[
        'Identificar cada factura recibida y su estado.',
        'Registrar criterio y resultado de la comprobación de aprobación.',
        'Conservar la decisión humana y documentar su seguimiento.',
        'Registrar en ERP con validación y trazabilidad del archivo.'
      ];
      p.items.forEach((it,i)=>{
        it.transformation=i===1?'Se incorpora control':'Se modifica';
        it.problemResolved=reasons[i];
        it.automationAi=i===2?'Avisos por reglas; dirección decide.':
          'Seguimiento y controles por reglas sin sustituir decisiones humanas.';
        it.humanSupervision=i===2?'Manager aprueba o rechaza.':
          'Administración revisa excepciones y autorizaciones pendientes.';
        it.controlsRisk='Auditar responsables, decisiones, errores y permisos.';
      });
      const issue=tobeReviewReadiness(e,p);
      if(issue)throw Error('PG11 cannot hand off its completed TO-BE to PG12: '+issue);
      if(!advanceTobeStatus(e)||p.status!=='REVIEWED')
        throw Error('PG11 official DRAFT → REVIEWED gate did not succeed');
      state.activePage='comparacion';
      if(!saveState('UAT PG12 synthetic reviewed comparison'))throw Error('fixture did not persist');
      render();
    });
    await page.locator('.pg12-native-map .process-graph-board').waitFor();
    assert.equal(await page.locator('.pg12-native-map .process-graph-board').count(),1);
    assert.equal(await page.locator('.pg12-native-map .process-graph-cell').count(),6,
      'Canonical map has start, four real steps and end');
    const detail=page.locator('#pg12SelectedDetail');
    assert.match(await detail.innerText(),/1,5 min menos/);
    assert.match(await detail.innerText(),/Hipótesis de lectura automática con revisión manual/);
    assert.match(await page.locator('#pg12ChangesTable tbody tr').first().textContent(),/1,5 min menos/);
    const buttons=await json(page,()=>[...document.querySelectorAll('.pg12-view-selector [data-pg12-view]')]
      .map(b=>({mode:b.dataset.pg12View,align:getComputedStyle(b).alignItems,
        justify:getComputedStyle(b).justifyContent,
        textAlign:getComputedStyle(b).textAlign})));
    assert.deepEqual(buttons.map(x=>x.mode),['actual','proposed','comparison']);
    assert.ok(buttons.every(x=>x.align==='center'&&x.justify==='center'),
      'Mode buttons must be vertically and horizontally centered: '+JSON.stringify(buttons));
    const measure=()=>json(page,()=>{
      const board=document.querySelector('.pg12-native-map .process-graph-board'),
        svg=board.querySelector('.process-graph-lines'),
        originalEdges=JSON.parse(board.dataset.graphEdges||'[]'),
        futureEdges=JSON.parse(board.dataset.pg12FutureEdges||'[]');
      return {mode:board.dataset.pg12Mode,originalEdges,futureEdges,
        basePaths:svg.querySelectorAll('path.graph-path').length,
        baseLabels:[...svg.querySelectorAll('text')].map(el=>el.textContent.trim()),
        futurePaths:board.querySelector('.pg12-future-lines').querySelectorAll('path.graph-path').length,
        nodeCount:board.querySelectorAll('[data-graph-node]').length,
        cards:document.querySelectorAll('.pg12-native-map .process-graph-board').length,
        bodyScrollWidth:document.documentElement.scrollWidth,viewport:innerWidth,
        statuses:[...document.querySelectorAll('.pg12-diff-stats>div')]
          .map(x=>({value:Number(x.querySelector('strong').textContent),name:x.querySelector('span').textContent.trim()}))}
    });
    fs.mkdirSync(evidence,{recursive:true});
    for(const mode of ['actual','proposed','comparison']){
      await page.locator('.pg12-view-selector [data-pg12-view="'+mode+'"]').click();
      // The board is replaced synchronously, but its SVG paths are painted on the next frame.
      await page.waitForFunction(mode=>{
        const board=document.querySelector('.pg12-native-map .process-graph-board');
        return board?.dataset.pg12Mode===mode&&!!board.querySelector('.process-graph-lines path.graph-path');
      },mode,{timeout:5000});
      const m=await measure();
      assert.equal(m.cards,1,'one map in '+mode);
      assert.equal(m.nodeCount,6,'same original nodes in '+mode);
      assert.ok(m.basePaths>0,'native paths visible in '+mode);
      assert.ok(m.originalEdges.some(x=>x.from==='P2'&&x.to==='P3'&&x.label==='SÍ'));
      assert.ok(m.originalEdges.some(x=>x.from==='P2'&&x.to==='P4'&&x.label==='NO'));
      assert.ok(m.futureEdges.some(x=>x.from==='P2'&&x.to==='P4'&&x.label==='NO'),
        'TO-BE must preserve P2 NO route');
      assert.ok(m.baseLabels.includes('NO'),'NO route label must be drawn in '+mode);
      assert.ok(m.baseLabels.includes('SÍ'),'SÍ route label must be drawn in '+mode);
      assert.deepEqual(m.statuses.slice(0,4).map(s=>s.value),[0,4,0,0]);
      if(mode==='actual'){
        assert.equal(m.futurePaths,0,'no TO-BE geometry in Actual');
        assert.equal(await page.locator('.pg12-native-map [data-pg12-signals]').count()>0,true);
        assert.equal(await json(page,()=>getComputedStyle(document.querySelector('[data-pg12-signals]'),'::before').display),'none');
      }
      if(mode==='comparison'){
        assert.equal(m.futurePaths,0,'unchanged routes must not be overdrawn');
      }
      await page.screenshot({path:path.join(evidence,'pg12-'+mode+'.png'),fullPage:true});
      console.log('PG12_MODE_'+mode.toUpperCase()+'_PASS: one original native map, both routes, correct counters');
    }
    const audit=page.locator('.pg12-count-audit');
    await audit.locator('summary').click();
    assert.equal(await audit.locator('tbody tr').count(),4);
    const auditText=await audit.innerText();
    assert.match(auditText,/Fricciones AS-IS/);
    assert.match(auditText,/Bloqueos/);
    // The column header is uppercased by CSS (.data-table th), and innerText returns the rendered
    // text. Assert the content, not the letter case a stylesheet happens to impose.
    assert.match(auditText,/avisos pg11/i);
    const warningBalance=await json(page,()=>{
      const summary=[...document.querySelectorAll('.pg12-diff-stats>div')].find(x=>
        x.querySelector('span')?.textContent?.trim()==='Observaciones');
      const rows=[...document.querySelectorAll('.pg12-count-audit tbody tr')];
      return {total:Number(summary?.querySelector('strong')?.textContent),
        perStep:rows.map(r=>Number(r.querySelectorAll('td')[1]?.textContent)||0)};
    });
    assert.equal(warningBalance.perStep.reduce((n,v)=>n+v,0),warningBalance.total,
      'every summary warning must be traceable to an audit row');
    await page.locator('.pg12-native-map [data-pg12-source="P3"]').click();
    assert.match(await page.locator('#pg12SelectedDetail').innerText(),/Aprobar factura/);
    assert.equal(await page.locator('[data-pg12-source="P3"][data-pg12-selected="true"]').count(),1);
    await page.locator('.pg12-changes-disclosure summary').click();
    await page.locator('.pg12-changes-disclosure [data-pg12-source="P4"]').click();
    assert.match(await page.locator('#pg12SelectedDetail').innerText(),/Registrar en ERP/);
    const search=page.locator('[data-aunea-table-filter="pg12ChangesTable"]');
    assert.equal(await search.count(),1,'shared table search must be present');
    await search.fill('Aprobar factura');
    assert.equal(await page.locator('#pg12ChangesTable tbody tr:visible').count(),1);
    await search.fill('');
    assert.equal(await page.locator('#pg12ChangesTable tbody tr:visible').count(),4);
    await page.locator('#pg12SelectedDetail [data-pg12-open-design="P4"]').click();
    await page.waitForSelector('#tobeStepDesign');
    assert.equal(await page.evaluate(()=>tobeFlowItemId(tobeSelectedItem(currentEng(),latestTobe(currentEng())))),'P4');
    assert.equal(await page.evaluate(()=>tobeEditable(latestTobe(currentEng()))),false);
    await page.evaluate(()=>setPage('comparacion'));
    const diagnosticText=await json(page,()=>{
      const projection=currentDiagnosticOutput(currentEng())?.process_time_projection;
      return projection?[
        num(projection.annual_active_hours),num(projection.annual_wait_exposure_hours),
        num(projection.annual_rework_hours)
      ]:null;
    });
    const metricsText=await page.locator('.pg12-metrics').innerText();
    assert.match(metricsText,/No disponible con evidencia suficiente/);
    if(diagnosticText)for(const v of diagnosticText)
      assert.ok(metricsText.includes(String(v)),'backend metric must match '+v);
    // F2: missing estimates stay partial. All prices and TCO come from the server.
    const impact=page.waitForResponse(r=>r.url().endsWith('/design-economics'));
    await page.locator('#pg12Calculate').click();
    const projection=await (await impact).json();
    assert.equal(projection.delta_hours,null,JSON.stringify(projection).slice(0,200));
    assert.equal(projection.rows[0].delta_hours,48);
    await page.locator('#pg12ImpactTable').waitFor();
    assert.match(await page.locator('#pg12Impact').innerText(),/Comparación parcial/);
    await page.locator('.pg12-secondary [data-page="recomendacion"]').click();
    // 2026-12-16: el sembrador derivaba critical_trigger de impact===5 y daba por hecho
    // sensitive_or_high_impact, asi que este expediente salia R3 y PricingEngine bloqueaba TODA
    // cotizacion: ninguna de las tres opciones mostraba precio. Con las dos respuestas declaradas
    // tal cual, el riesgo residual es R2 y la cotizacion deja de estar bloqueada, asi que el
    // formulario de coste SI se ofrece. Lo que esta asercion fija sigue siendo lo mismo: que la
    // pantalla refleje el riesgo residual gobernado y que el formulario siga a ese veredicto.
    const recomendacion=await page.locator('#content').innerText();
    assert.doesNotMatch(recomendacion,/Riesgo crítico R3/,
      'el riesgo residual declarado es R2: no debe anunciarse riesgo critico');
    assert.equal(await page.locator('#costScope').count(),1,
      'sin riesgo critico, el coste de implantacion debe poder estimarse');
    await json(page,()=>setPage('comparacion'));
    const after=await json(page,()=>JSON.stringify(confirmedSnapshot(currentEng())));
    assert.equal(after,original,'PG12 must never change pinned AS-IS');
    const saved=await json(page,()=>JSON.stringify(latestTobe(currentEng())));
    await page.reload();
    await page.waitForFunction(()=>typeof currentEng==='function'&&currentEng()?.tobeProposals?.length);
    await json(page,()=>{state.activePage='comparacion';render();});
    await page.locator('.pg12-native-map .process-graph-board').waitFor();

    assert.equal(await json(page,()=>JSON.stringify(latestTobe(currentEng()))),saved,
      'read-only PG12 actions and reload must not modify reviewed TO-BE');
    assert.equal(await json(page,()=>JSON.stringify(confirmedSnapshot(currentEng()))),original);
    // Structural what-if is confined to the synthetic browser state.
    await json(page,()=>{
      const e=currentEng(),p=latestTobe(e);
      const added={id:'PN1',isAddition:true,sourceStepId:'P1',
        stepName:'Control documental',stepType:'ST02',transformation:'Se incorpora control',
        problemResolved:'Validar integridad documental',futureActor:'ADMIN',tool:'EMAIL',
        inputs:['PDF'],outputs:['DOCUMENT'],automationAi:'Reglas',humanSupervision:'Administración',
        controlsRisk:'Conservar evidencia'};
      p.flow.addedSteps=[added];
      p.flow.routes.P1.normal='PN1';p.flow.routes.PN1={normal:'P2',exception:''};
      state.activePage='comparacion';render();
    });
    const added=await measure();
    assert.equal(added.cards,1);
    assert.equal(added.statuses[2].value,1);
    assert.equal(await page.locator('.pg12-native-map [data-pg12-state="added"]').count(),1);
    await page.screenshot({path:path.join(evidence,'pg12-added.png'),fullPage:true});
    await json(page,()=>{
      const e=currentEng(),p=latestTobe(e);
      p.flow.addedSteps=[];
      p.flow.routes.P1.normal='P2';
      p.items.find(x=>x.sourceStepId==='P3').transformation='Se elimina';
      p.flow.routes.P2.normal='P4';
      state.activePage='comparacion';render();
    });
    const removed=await measure();
    assert.equal(removed.cards,1);
    assert.equal(removed.statuses[3].value,1);
    assert.equal(await page.locator('.pg12-native-map [data-pg12-state="removed"]').count(),1);
    await page.screenshot({path:path.join(evidence,'pg12-removed.png'),fullPage:true});
    await page.locator('.pg12-view-selector [data-pg12-view="actual"]').click();
    const originalRemovedStyle=await json(page,()=>{
      const cell=document.querySelector('.pg12-native-map [data-pg12-state="removed"]'),
        // Una aprobación con sus dos rutas declaradas se dibuja como bifurcación en línea,
        // igual que una decisión. Lo que se comprueba es su estilo, no de qué tipo es la tarjeta.
        card=cell?.querySelector('.graph-flow-step,.graph-decision-inline');
      if(!card)throw Error('original removed activity is missing');
      const style=getComputedStyle(card);
      return {opacity:style.opacity,decoration:style.textDecorationLine,
        outline:style.outlineStyle};
    });
    assert.equal(originalRemovedStyle.opacity,'1',
      'a removed future activity must look original in Actual');
    assert.equal(originalRemovedStyle.decoration,'none');
    await page.locator('.pg12-view-selector [data-pg12-view="comparison"]').click();
    await json(page,()=>{
      const e=currentEng(),p=latestTobe(e),
        next=structuredClone(confirmedSnapshot(e));
      next.version=Number(next.version)+1;
      next.processSteps[0].step_name='Recepción revisada tras la confirmación';
      e.confirmedSnapshots.push(next); // Synthetic mismatch, not a real client approval.
      state.activePage='comparacion';render();
    });
    assert.equal(await page.locator('.pg12-native-map .process-graph-board').count(),0,
      'stale PG12 must not compare revised source with an old reviewed TO-BE');
    assert.match(await page.locator('#content').innerText(),/contiene cambios reales/);
    // Independent four-step intake fixture. Preserve the critical-risk invoice gate above.
    await page.evaluate(require('./pg11-journey-fixture.cjs'),{kind:'intake',caso:'unified-requests',backend});
    await json(page,()=>{
      const e=currentEng(),p=latestTobe(e);
      p.items.forEach(it=>{it.transformation='Se mantiene'});
      Object.assign(p.items[0],{transformation:'Se modifica',futureTime:'4 min',
        futureTimeAssumption:'Hipótesis de piloto con formulario estructurado',
        problemResolved:'Evitar el registro duplicado de los datos de entrada.',
        controlsRisk:'Revisar la referencia de la petición antes de registrarla.'});
      if(!advanceTobeStatus(e))throw Error(tobeReviewReadiness(e,p));
      saveState('UAT F2 · solicitudes');setPage('comparacion');
    });
    const intakeResponse=page.waitForResponse(r=>r.url().endsWith('/design-economics'));
    await page.locator('#pg12Calculate').click();
    const intake=await (await intakeResponse).json();
    assert.equal(intake.delta_hours,44,JSON.stringify(intake.gaps));
    assert.equal(intake.rows[0].capacity_delta,1056);
    await page.locator('#pg12ImpactTable').waitFor();
    await page.locator('#toast.show').waitFor({state:'hidden'});
    await page.locator('#pg12Impact').screenshot({path:path.join(evidence,'pg12-annual.png')});
    const optimum=await json(page,()=>JSON.stringify(currentDiagnosticOutput(currentEng()).optimal_scenario));
    await page.locator('.pg12-secondary [data-page="recomendacion"]').click();
    const scope=page.locator('#costScope');
    await scope.waitFor({timeout:4000});
    // El esfuerzo se estima en HORAS a CFG-P02; 24 h son las 3 jornadas de antes (2026-12-18).
    for(const [field,value] of Object.entries({additional_effort_hours:24,external_one_off_eur:200,
        discount_or_credit_eur:100,support_monthly_eur:40,tool_cost_monthly_eur:10}))
      await scope.locator('[name="'+field+'"]').fill(String(value));
    for(const flag of await scope.locator('[type="checkbox"]').all())await flag.check();
    const response=page.waitForResponse(r=>r.url().endsWith('/implementation-cost'));
    await scope.locator('[type="submit"]').click();
    const preview=await (await response).json();
    assert.ok(preview.implementation,JSON.stringify(preview).slice(0,250));
    // 2026-12-18: 24 h x la tarifa por hora, mas los 200 EUR externos menos los 100 de credito.
    assert.equal(preview.quote.one_off_eur,preview.implementation.hourly_rate_eur*24+100);
    assert.equal(preview.quote.tco_12m_eur,preview.quote.one_off_eur+600);
    await page.locator('#costOutput details > summary').click();
    await page.locator('#costOutput .internal-only').screenshot({path:path.join(evidence,'pg13-cost.png')});
    await page.locator('#costOutput [data-cost-next]').click();
    await page.locator('#saveCostScenario').click();
    await page.getByText('Alternativa guardada.',{exact:true}).waitFor({timeout:5000});
    assert.equal(await json(page,()=>JSON.stringify(currentDiagnosticOutput(currentEng()).optimal_scenario)),optimum);
    await page.waitForFunction(()=>!/Calculando/.test(document.getElementById('content').innerText),null,{timeout:60000});
    const at=id=>json(page, // 2026-12-21: Escenarios cotiza solo; las posiciones se buscan por id
      i=>[currentDiagnosticOutput(currentEng()).optimal_scenario,...currentEng().scenarioResults].findIndex(s=>s.scenario_id===i),id);
    assert.ok(await at(preview.scenario_id)>0,'la alternativa guardada está en el estudio');
    await page.reload();
    await page.waitForFunction(()=>typeof currentEng==='function'&&currentEng()?.scenarioResults?.length);
    assert.equal(await json(page,i=>currentEng().scenarioResults.find(s=>s.scenario_id===i).implementation.commercial_scope.additional_effort_hours,preview.scenario_id),24);
    await page.evaluate(()=>setPage('escenarios'));
    await page.locator('#scenarioMore > summary').click();
    const matrix=page.locator('#scenarioMatrix');
    await matrix.locator('[data-simulate="'+await at(preview.scenario_id)+'"]').click();
    await page.locator('#scName').fill('Piloto de solicitudes');await page.locator('#scCash_0').fill('1560');
    await page.locator('#modalSave').click();
    await page.locator('#scError').getByText(/Explica el fundamento/).waitFor({timeout:3000});
    await page.locator('#scRationale_0').fill('Hipótesis de piloto. Retirar un contrato anual de 2160 € y descontar 600 € de gastos nuevos.');
    await page.locator('#modalSave').click();
    await page.waitForFunction(()=>currentEng().scenarioResults.some(s=>s.assumptions?.length),null,{timeout:10000});
    const sim=await json(page,()=>1+currentEng().scenarioResults.findIndex(s=>s.assumptions?.length));
    await matrix.locator('[data-scenario-select="'+sim+'"]').click({timeout:6000});
    const selected=await json(page,i=>currentEng().scenarioResults[i-1],sim);
    // 24 h x 100 EUR (CFG-P02) + 200 externos - 100 de credito = 2500; cifras del motor (2026-12-18).
    assert.equal(selected.quote.one_off_eur,2500);
    assert.equal(selected.payback_months,19.23);assert.equal(selected.quote.tco_36m_eur,4300);
    assert.equal(await json(page,()=>currentEng().selectedScenarioIndex),sim);
    assert.equal(await json(page,()=>JSON.stringify(currentDiagnosticOutput(currentEng()).optimal_scenario)),optimum);
    assert.match(await matrix.innerText(),/19,2 meses/);
    await page.locator('#toast.show').waitFor({state:'hidden'});
    await page.locator('#scenarioDecision').screenshot({path:path.join(evidence,'pg14-selection.png')});
    await page.locator('#scenarioDecision .table-wrap').evaluate(el=>el.scrollTop=el.scrollHeight);
    await matrix.locator('tbody tr:last-child td:nth-child(3) summary').click();
    await page.locator('#scenarioDecision .table-wrap').evaluate(el=>el.scrollTop=el.scrollHeight);
    await page.locator('#scenarioDecision').screenshot({path:path.join(evidence,'pg14-return.png')});
    await page.reload();
    await page.waitForFunction(i=>typeof currentEng==='function'&&currentEng()?.selectedScenarioIndex===i,sim);
    await page.evaluate(()=>setPage('quote'));
    assert.equal(await page.locator('#quoteScenario').inputValue(),String(sim));
    await page.evaluate(()=>setPage('escenarios'));await page.locator('#scenarioMore > summary').click();
    const antes=await json(page,()=>currentEng().scenarioResults.length);
    await page.locator('#keepCurrent').click();
    await page.waitForFunction(n=>currentEng().scenarioResults.length===n+1,antes,{timeout:5000});
    assert.equal(await json(page,()=>{const s=currentEng().scenarioResults.at(-1);return s.action_id+'|'+s.payback_months}),'ACT00|null');
    await matrix.locator('[data-scenario-select="0"]').click();
    assert.equal(await json(page,()=>currentEng().selectedScenarioIndex),0);
    await page.evaluate(()=>{const e=currentEng(),s=e.scenarioResults.find(x=>x.ai_level_id==='I1'); // formulario manual
      implementationTarget={key:currentImplementation(e).key,scenarioId:s.scenario_id};setPage('recomendacion');});
    assert.equal(await page.locator('#cost_additional_effort_hours').inputValue(),'45','la opción ya viene cotizada con las horas del TO-BE');
    assert.equal(await page.locator('#cost_ai_effort_hours').count(),0,'CFG-P09: el formulario ofrece un campo de horas de IA que el motor rechaza');
    for(const f of await page.locator('#costScope input[type=number]').all())await f.fill('0'); await page.locator('#cost_additional_effort_hours').fill('45');
    const pricing=page.waitForResponse(r=>r.url().endsWith('/implementation-cost'));
    await page.locator('#costScope [type=submit]').click();
    const assistedPreview=await (await pricing).json();
    assert.equal(assistedPreview.action_id,'ACT04',JSON.stringify(assistedPreview).slice(0,200));
    // 45 h x tarifa y el recargo sobre ese total; el porcentaje lo publica el desglose (CFG-P09).
    const imp=assistedPreview.implementation; assert.ok(imp.ai_uplift_pct>0,'la IA asistida lleva recargo');
    assert.equal(imp.hours,45); assert.equal(imp.effort_eur,imp.hourly_rate_eur*45); assert.equal(imp.ai_eur,Math.round(imp.effort_eur*imp.ai_uplift_pct)/100);
    assert.equal(assistedPreview.risk.status,'RISK_REASSESS_REQUIRED');
    assert.deepEqual(errors,[],'no uncaught runtime errors');
    console.log('PG12_CHROMIUM_ACCEPTANCE_PASS: native maps, SÍ/NO, selection, audit, backend metrics, immutable source, persistence, added/removed states');
    await context.close();
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1}).finally(()=>server.close());
// [AUNEA-UAT-PG12-CHROMIUM-495] END
