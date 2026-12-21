// [AUNEA-UAT-THREE-CASES-580] START — los tres expedientes sintéticos hasta el final.
// PURPOSE: hasta ahora sólo facturas recorría el trabajo interno, y lo hacía sobre una forma
//   sintética de cuatro actividades. Esto lleva los TRES casos sobre su mapa REAL de seis pasos,
//   de AS-IS sellado a proyecto con resultados medidos, con el motor de verdad detrás.
// SOURCE: uat/cases/*.json; domain/tobe-model.js (puertas); domain/output-review.js; domain/project.js.
// INPUTS: Chromium headless + backend vivo en :8017; expedientes sintéticos sin recortar.
// OUTPUTS: por caso, assertions sobre las puertas del TO-BE, la comparación, el escenario elegido
//   que se cotiza y referencia el proyecto, y la desviación estimado/real.
// BOUNDARY: no es un cliente real; no afirma que las cifras del motor sean las correctas, sólo que
//   el recorrido se completa sobre cada mapa y que lo elegido es lo que llega al final.
// CHANGE_RISK: MEDIUM.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');const root=path.resolve(__dirname,'..');
const backend=process.env.AUNEA_UAT_BACKEND||'http://127.0.0.1:8017';
const TIPOS={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
  const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));
  if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
  fs.readFile(file,(err,data)=>{if(err)return res.writeHead(404).end();
    res.setHeader('Content-Type',TIPOS[path.extname(file)]||'application/octet-stream');res.end(data);});});

const CASOS=['invoices','unified-requests','email-orders'];

// Rellena el TO-BE con valores tomados de los catálogos gobernados, no inventados: la primera
// actividad cambia de verdad para que la comparación tenga contenido, el resto se mantiene.
function rellenarTobe(){
  const e=currentEng(),p=latestTobe(e);
  const artefactos=fieldOptions('OS_ARTIFACT_TYPE').filter(o=>!/otro/i.test(o.label||o.value||''));
  const artefacto=artefactos[0].value;
  p.items.forEach((item,i)=>{
    if(i===0){
      item.transformation='Se asiste con IA';
      item.futureActor='Responsable del proceso';
      item.problemResolved='La asistencia retira la reintroducción manual que hoy duplica el trabajo.';
      item.tool='Herramienta existente del cliente';
      item.inputs=[artefacto];item.outputs=[artefacto];
      item.controlsRisk='Revisión del responsable antes de registrar.';
      item.automationAi='La asistencia propone y el responsable confirma.';
      item.humanSupervision='El responsable valida cada propuesta antes de darla por buena.';
    }else{
      item.transformation='Se mantiene';
      item.futureActor='Responsable del proceso';
      item.problemResolved='Se mantiene la actividad existente mientras no se acredite una mejora.';
    }
  });
  markDirty('UAT tres casos');
  return JSON.stringify(tobeReviewBlockers(e,p).map(b=>b.name+': '+b.message));
}

(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+server.address().port;
  const canal=process.env.AUNEA_BROWSER_CHANNEL||'';
  const browser=await chromium.launch({headless:true,
    ...(canal?{channel:canal}:{executablePath:process.env.CHROMIUM_PATH||
      (fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)}),args:['--no-sandbox']});
  try{
    for(const caso of CASOS){
      const context=await browser.newContext({viewport:{width:1440,height:1000}});
      const page=await context.newPage(),errores=[];
      page.on('pageerror',e=>errores.push(e.message));
      await page.addInitScript(url=>localStorage.setItem('aunea_internal_v1',JSON.stringify({backendUrl:url})),backend);
      await page.goto(origin+'/index.html');
      await page.waitForFunction(()=>typeof uat3Seed==='function'&&schema?.fields?.length);
      await page.evaluate(require('./pg11-journey-fixture.cjs'),{kind:'invoice',backend,caso,pasos:'todos',runId:require('node:crypto').randomUUID()});

      // 1 · El mapa que se prueba es el del expediente, sin recortar.
      const mapa=await page.evaluate(()=>{const e=currentEng(),s=confirmedSnapshot(e);
        return {pasosSellados:s.processSteps.length,
          itemsTobe:latestTobe(e).items.length,
          incidencias:processLayerIntegrityIssues(e,'process').length};});
      assert.equal(mapa.pasosSellados,6,caso+': el snapshot sellado conserva los seis pasos reales');
      assert.equal(mapa.itemsTobe,6,caso+': el TO-BE nace con una actividad por paso real');
      assert.equal(mapa.incidencias,0,caso+': el AS-IS sellado no deja incidencias de integridad');

      // 2 · Las puertas del TO-BE se cumplen rellenando, no saltándolas.
      const bloqueosAntes=await page.evaluate(()=>JSON.stringify(
        tobeReviewBlockers(currentEng(),latestTobe(currentEng())).length));
      assert.ok(Number(bloqueosAntes)>0,caso+': un TO-BE recién nacido no puede ir a revisión');
      const pendientes=JSON.parse(await page.evaluate(rellenarTobe));
      assert.deepEqual(pendientes,[],caso+': quedan pendientes tras rellenar: '+pendientes.join(' | '));

      const estados=await page.evaluate(()=>{const e=currentEng();
        advanceTobeStatus(e,'REVIEWED');const revisado=latestTobe(e).status;
        advanceTobeStatus(e,'APPROVED_FOR_CLIENT');
        return JSON.stringify([revisado,latestTobe(e).status]);});
      assert.deepEqual(JSON.parse(estados),['REVIEWED','APPROVED_FOR_CLIENT'],
        caso+': el TO-BE recorre sus dos puertas');

      // 3 · La comparación se deriva del snapshot sellado, no de datos nuevos.
      const sellado=await page.evaluate(()=>JSON.stringify(confirmedSnapshot(currentEng())));
      await page.evaluate(()=>{state.activePage='comparacion';render();});
      await page.locator('.pg12-workspace').waitFor();
      const comparacion=await page.evaluate(()=>({
        texto:document.getElementById('content').textContent.length,
        fuente:tobeProposalSnapshot(currentEng(),latestTobe(currentEng())).version,
        actual:confirmedSnapshot(currentEng()).version}));
      assert.ok(comparacion.texto>400,caso+': la comparación pinta contenido');
      assert.equal(comparacion.fuente,comparacion.actual,
        caso+': la comparación se deriva del snapshot confirmado vigente');
      assert.equal(await page.evaluate(()=>JSON.stringify(confirmedSnapshot(currentEng()))),sellado,
        caso+': abrir la comparación no toca el AS-IS sellado');

      // 4 · Escenarios: las tres opciones se calculan con el motor y se elige una que NO es la
      // óptima, para que lo elegido tenga que demostrarse hasta el final.
      await page.evaluate(()=>{state.activePage='escenarios';render();});
      await page.locator('#compareOptions').click();
      await page.waitForFunction(()=>solutionOptionCatalogue().every(o=>solutionOptionResult(currentEng(),currentDiagnosticOutput(currentEng()),o)),null,{timeout:30000});
      const opciones=await page.evaluate(()=>JSON.stringify(
        solutionOptionCatalogue().map(o=>({ai:o.aiId,
          calculada:!!solutionOptionResult(currentEng(),currentDiagnosticOutput(currentEng()),o)}))));
      const calculadas=JSON.parse(opciones).filter(o=>o.calculada);
      assert.ok(calculadas.length===JSON.parse(opciones).length,caso+': el motor no devolvió todas las opciones ofrecibles (cuantas hay lo dice REF_PRODUCT_OPTION): '+opciones);
      await require('./escenarios-precio-navegador.cjs')(page,caso); // 4b · horas y precio de cada opción
      const elegida=calculadas[calculadas.length-1].ai;
      await page.locator(`[data-pick-option="${elegida}"]`).click();
      const indice=await page.evaluate(()=>currentEng().selectedScenarioIndex);
      assert.ok(indice>0,caso+': la opción elegida debe ser una alternativa, no la óptima');
      const nombreElegido=await page.evaluate(()=>{const e=currentEng();
        return quoteScenarioName([currentDiagnosticOutput(e)?.optimal_scenario,
          ...(e.scenarioResults||[])][e.selectedScenarioIndex],e.selectedScenarioIndex-1);});

      // 5 · La cotización nombra la opción elegida, no «Alternativa N».
      await page.evaluate(()=>{state.activePage='quote';render();});
      const cotizacion=await page.locator('#content').innerText();
      assert.match(cotizacion,new RegExp(nombreElegido.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')),
        caso+': la cotización no nombra la opción elegida «'+nombreElegido+'»');

      // 6 · Revisión humana, especificación del backend y decisión: el proyecto nace de ahí.
      await page.evaluate(()=>{state.activePage='revision';render()});
      await page.locator('#createOutputReview').click();
      await page.locator('#advanceOutputReview').click();
      const confirmation=page.waitForResponse(r=>r.url().endsWith('/output-reviews/approve')&&r.request().method()==='POST',{timeout:8000});
      await page.locator('#advanceOutputReview').click();
      const approval=await confirmation;
      assert.equal(approval.status(),200,await approval.text());
      await page.waitForFunction(()=>approvedOutputReview(currentEng())?.approval,null,{timeout:5000});
      const rev=await page.evaluate(()=>{const r=approvedOutputReview(currentEng());
        return {id:r.id,escenario:r.sources.scenario.scenario_id}});
      const repeated=await page.request.post(approval.url(),{data:approval.request().postDataJSON()});
      assert.equal(repeated.status(),200);
      assert.deepEqual(await repeated.json(),await approval.json());
      await page.evaluate(()=>{state.activePage='modoresultados';render()});
      const popup=page.waitForEvent('popup',{timeout:9000});
      await page.locator('#openResultsMode').click();
      const client=await popup;
      await client.waitForSelector('.session-display-head',{timeout:5000});
      const published=await client.evaluate(()=>readResultsProjection());
      assert.equal(published.reviewId,rev.id);
      assert.equal(published.businessCase.priceAuthorized,false);
      await client.close();
      assert.ok(rev.id,caso+': la revisión humana no llega a aprobada');

      await page.evaluate(()=>{state.activePage='implementacion';render();});
      await page.locator('#generateSpecification').click();
      await page.waitForFunction(()=>!!currentSpecification(currentEng()),null,{timeout:30000});
      await page.evaluate(()=>{const e=currentEng();
        advanceSpecification(e);advanceSpecification(e);render();});
      assert.equal(await page.evaluate(()=>currentSpecification(currentEng()).status),
        'APPROVED_FOR_CLIENT',caso+': la especificación necesita sus dos aprobaciones humanas');

      assert.equal(await page.evaluate(()=>engagementStatus(currentEng())),'Sesión 2');
      const confirmationProject=page.waitForResponse(r=>r.url().endsWith('/implementation-decisions')&&
        r.request().method()==='POST',{timeout:10000});
      await page.locator('#decideImplementation').click();
      const decision=await confirmationProject;
      assert.equal(decision.status(),200,await decision.text());
      const receipt=await decision.json();
      await page.waitForFunction(id=>state.projects.some(p=>p.id===id),receipt.project_id,{timeout:8000});
      const proyecto=await page.evaluate(()=>{const e=currentEng();
        const r=recordImplementationDecision(e);
        return JSON.stringify({ok:r.ok,error:r.error||'',
          escenario:r.project&&r.project.scenarioRef&&r.project.scenarioRef.scenarioId,
          revision:r.project&&r.project.scenarioRef&&r.project.scenarioRef.reviewId,
          tobe:r.project&&r.project.tobeRef&&r.project.tobeRef.version,
          spec:r.project&&r.project.solutionSpecificationRef&&r.project.solutionSpecificationRef.id,
          id:r.project&&r.project.id,
          estudio:engagementStatus(e)});});
      const prj=JSON.parse(proyecto);
      assert.equal(prj.id,receipt.project_id);
      if(caso==='invoices'){
        const data=decision.request().postDataJSON();
        const retry=await page.request.post(decision.url(),{data});
        assert.equal(retry.status(),200);
        assert.deepEqual(await retry.json(),receipt,'Un reintento debe recuperar el proyecto original');
        const wrong=structuredClone(data);
        wrong.design.crm.company_id+='-otra';
        assert.equal((await page.request.post(decision.url(),{data:wrong})).status(),409);
        const changed=structuredClone(data);
        changed.specification.objective='Cambio posterior a la aprobación';
        assert.equal((await page.request.post(decision.url(),{data:changed})).status(),409);
        console.log('FACTURAS · decisión única y rechazo de referencias y especificación ajenas · PASS');
      }
      assert.equal(prj.ok,true,caso+': la decisión de implementación falla: '+prj.error);
      assert.equal(prj.escenario,rev.escenario,
        caso+': el proyecto referencia un escenario distinto del elegido');
      assert.equal(prj.revision,rev.id,caso+': el proyecto no referencia su revisión aprobada');
      assert.ok(prj.tobe,caso+': el proyecto no referencia el TO-BE aprobado');
      assert.ok(prj.spec,caso+': el proyecto no referencia su especificación aprobada');
      assert.equal(prj.estudio,'Cerrado',caso+': el estudio queda cerrado al decidir');

      // 7 · Ejecución real y resultados medidos: la comparación da su desviación.
      const aprendizaje=await page.evaluate(id=>{
        const actual=addProjectActual(id,{phase:'Implantación',hours:10,cost:0,evidence:'Registro sintético de implantación'});
        // El resultado medido exige periodo y evidencia: el dominio no acepta un número suelto.
        const medido=addProjectOutcome(id,{field:PROJECT_OUTCOME_FIELDS[0][0],value:8,
          period:'2026',evidence:'Medición sintética de UAT, no cliente real'});
        render();
        return JSON.stringify({actual:actual&&actual.ok,medido:medido.ok,
          error:medido.error||'',filas:projectLearning(projectById(id))});},prj.id);
      const medicion=JSON.parse(aprendizaje);
      assert.equal(medicion.actual,true,caso+' · ejecución real');
      assert.equal(medicion.medido,true,caso+': no se registra el resultado medido: '+medicion.error);
      assert.ok(medicion.filas.length>=1,caso+': no hay comparación estimado/real');
      assert.equal(medicion.filas[0].value,8);
      assert.equal(medicion.filas[0].estimate,null,'Una reducción sin calcular no estima el trabajo anual');
      assert.equal(medicion.filas[0].delta,null,'La falta de estimación no puede producir una desviación');
      if(caso==='invoices'){
        const source=await page.evaluate(()=>{
          const e=currentEng(),r=approvedOutputReview(e),d=r.sources.output;
          return [d.economic_result.contract_version,d.economic_result.current_tool_cost_eur_annual,
            d.process_time_projection.annual_active_hours,d.economic_result.status,
            d.economic_result.annual_active_hours,d.economic_result.capacity_value_eur_annual,
            r.sources.scenario.economics.status,buildResultsProjection(e).businessCase.priceAuthorized];
        });
        // 2026-12-16: el expediente declara ahora sus HORAS (ED01 848 h/año, ED13 10.560 h/año),
        // que son las del propio mapa, no una estimación nueva. Por eso el motor pasa de PARTIAL
        // a COMPLETE y annual_active_hours deja de ser null. Lo que NO cambia, y es el punto:
        // capacity_value_eur_annual sigue null porque esas filas no llevan tarifa, y sólo FINANCE
        // tiene una declarada. Declarar horas no autoriza un total en euros que nadie ha dado.
        assert.deepEqual(source,[2,4800,848,'COMPLETE',848,null,'NOT_CALCULATED',false]);
        const pdfRequest=page.waitForRequest(r=>r.url().endsWith('/v1/deliverables/pdf')&&r.method()==='POST');
        const download=page.waitForEvent('download',{timeout:8000});
        await page.evaluate(()=>downloadQuotePdf());
        const pdf=await download;
        assert.equal(fs.readFileSync(await pdf.path()).subarray(0,5).toString(),'%PDF-');

        const request=await pdfRequest,body=request.postDataJSON();
        assert.equal(body.request.review_id,prj.revision);
        assert.equal(body.request.include_price,false);
        assert.equal(body.request.review_version,published.reviewVersion);
        assert.equal(body.request.snapshot_version,published.snapshotVersion);
        assert.equal(body.request.tobe_version,published.tobeVersion);
        const changed=await page.request.post(request.url(),{data:{...body,request:{...body.request,tobe_version:body.request.tobe_version+1}}});
        assert.equal(changed.status(),409,'La versión de diseño debe coincidir con la aprobada');
        body.request.selected_scenario.scenario_name+=' (modificado)';
        const rejected=await page.request.post(request.url(),{data:body});
        assert.equal(rejected.status(),409,'La versión modificada no puede reutilizar la revisión');

        await page.evaluate(()=>{state.activePage='admin';render()});
        const key=page.waitForEvent('download',{timeout:8000});
        await page.locator('#createRecoveryCopy').click();
        const keyFile=await (await key).path();
        const fresh=await browser.newContext(),other=await fresh.newPage();
        await other.addInitScript(url=>{
          if(!localStorage.getItem('aunea_internal_v1'))localStorage.setItem('aunea_internal_v1',JSON.stringify({backendUrl:url}));
        },backend);
        await other.goto(origin+'/index.html');
        await other.waitForFunction(()=>typeof uat3Seed==='function'&&schema?.fields?.length);
        await other.waitForFunction(url=>state.backendOnline&&state.backendUrl===url,backend);
        await other.evaluate(()=>{state.activePage='admin';render()});
        const picker=other.waitForEvent('filechooser');
        await other.locator('#loadRecoveryCopy').click();
        await (await picker).setFiles(keyFile);
        await other.waitForFunction(()=>state.projects.length===1,null,{timeout:8000});
        await other.reload();
        await other.waitForFunction(()=>typeof uat3Seed==='function'&&schema?.fields?.length);
        const restored=await other.evaluate(()=>{const e=currentEng(),r=approvedOutputReview(e);
          const again=recordImplementationDecision(e);
          return [r?.id,r?.sources.scenario.scenario_id,again.project?.id,state.projects.length,
            projectLearning(again.project)[0].delta,confirmedSnapshot(e).version,approvedTobeForClient(e).version];});
        assert.deepEqual(restored,[prj.revision,prj.escenario,prj.id,1,null,comparacion.actual,prj.tobe]);
        await other.waitForFunction(()=>state.backendOnline);
        const savedView=await other.evaluate(async()=>{
          const e=await verifyReviewedOutput(currentEng());
          return buildResultsProjection(e);
        });
        assert.deepEqual(savedView,published,'La recuperación debe conservar exactamente la vista publicada');
        const blocked=await other.evaluate(()=>{
          const e=currentEng(),r=approvedOutputReview(e);
          e.selectedScenarioIndex=0;
          const result=publishResultsProjection(e);
          return [result.ok,approvedOutputReview(e),r.publishedView.reviewId,
            outputReviewPage().includes('Consultar revisión autorizada')];
        });
        assert.deepEqual(blocked,[false,null,rev.id,true],'La revisión anterior queda disponible solo para consulta');
        await fresh.close();

        // Phase 3 uses the same invoice and a single study key across subsequent revisions.
        const backup=page.waitForEvent('download',{timeout:8000});
        await page.locator('#backupStudy').click();
        const exported=JSON.parse(fs.readFileSync(await (await backup).path(),'utf8'));
        assert.equal(exported.state.engagements.length,1);
        assert.equal(exported.state.projects[0].id,prj.id);
        const ticket=page.waitForEvent('download',{timeout:8000});
        await page.locator('#startStudySync').click();
        const file=await (await ticket).path();
        const oldWriter=await page.evaluate(()=>studySync.writerHeaders(currentEng().id));
        assert.ok(oldWriter['X-Aunea-Writer']);
        const addCost=()=>{const p=state.projects[0];
          const added=addProjectActual(p.id,{phase:'Entrega',hours:2,evidence:'Registro sintético'});
          return added.ok&&saveState('Entrega de prueba')};
        assert.equal(await page.evaluate(addCost),true);
        await page.waitForFunction(()=>studySync.summary(currentEng().id)==='Sincronizado · v2',null,{timeout:8000});
        const nextContext=await browser.newContext(),target=await nextContext.newPage();
        await target.addInitScript(url=>{
          if(!localStorage.getItem('aunea_internal_v1'))
            localStorage.setItem('aunea_internal_v1',JSON.stringify({backendUrl:url}));
        },backend);
        await target.goto(origin+'/index.html');
        await target.waitForFunction(url=>state.backendOnline&&state.backendUrl===url&&schema?.fields?.length,backend);
        await target.evaluate(()=>{state.activePage='admin';render()});
        const select=target.waitForEvent('filechooser');
        await target.locator('#openStudyKey').click();
        await (await select).setFiles(file);
        await target.locator('#takeStudySync').waitFor({state:'visible',timeout:8000});
        assert.equal(await target.evaluate(()=>state.engagements.length),0,'La vista previa no importa datos');
        await target.locator('#takeStudySync').click();
        await target.waitForFunction(()=>state.projects.length===1,null,{timeout:8000});
        await target.reload();
        await target.waitForFunction(()=>state.backendOnline&&schema?.fields?.length);
        const after=await target.evaluate(async()=>{
          const e=await verifyReviewedOutput(currentEng()),p=recordImplementationDecision(e).project;
          return [p.id,approvedOutputReview(e).id,state.projects.length,p.outcomes[0].value,
            p.actuals.at(-1).hours,state.opportunities.length,state.interactions.length,buildResultsProjection(e)]});
        assert.deepEqual(after,[prj.id,rev.id,1,8,2,1,1,published]);
        const prior=await page.request.post(approval.url(),{headers:oldWriter,data:approval.request().postDataJSON()});
        assert.equal(prior.status(),409,'La anterior sesión no puede registrar una aprobación');
        const replay=await page.request.post(decision.url(),{headers:oldWriter,data:decision.request().postDataJSON()});
        assert.equal(replay.status(),409,'La sesión anterior no puede confirmar la decisión');
        const owner=await target.evaluate(()=>studySync.writerHeaders(currentEng().id));
        const active=await target.request.post(decision.url(),{headers:owner,data:decision.request().postDataJSON()});
        assert.deepEqual(await active.json(),receipt,'La nueva sesión recupera la misma decisión');
        assert.equal(await page.evaluate(addCost),true);
        await page.waitForFunction(()=>studySync.summary(currentEng().id)==='Revisar versión',null,{timeout:8000});
        assert.equal(await target.evaluate(addCost),true);
        await target.waitForFunction(()=>studySync.summary(currentEng().id)==='Sincronizado · v4',null,{timeout:8000});
        await nextContext.close();
        console.log('FACTURAS · traslado cifrado, guardado automático y exclusión de la sesión anterior · PASS');
        console.log('FACTURAS · PDF y recuperación en segundo navegador sin duplicar proyecto · PASS');
      }

      await page.evaluate(()=>{state.activePage='proyectos';render();});
      assert.ok((await page.locator('#content').innerText()).length>400,
        caso+': la página Proyectos no pinta el proyecto creado');

      assert.deepEqual(errores,[],caso+': errores de JavaScript: '+errores.join(' / '));
      console.log('TRES_CASOS_'+caso.toUpperCase()+'_PASS: 6 pasos, TO-BE, comparación, opción elegida, cotización, proyecto y resultados');
      await context.close();
    }
    process.stdout.write('TRES_CASOS_PASS: '+CASOS.length+' expedientes sobre su mapa real.\n');
  }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(err=>{console.error('TRES_CASOS_FAIL:',err.stack||err);process.exitCode=1});
// [AUNEA-UAT-THREE-CASES-580] END
