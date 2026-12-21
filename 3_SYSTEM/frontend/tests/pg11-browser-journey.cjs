// [AUNEA-UAT-PG11-BROWSER-339] START — real browser + HTTP + canonical persistence, synthetic data.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');const root=path.resolve(__dirname,'..');
const backend=process.env.AUNEA_UAT_BACKEND||'http://127.0.0.1:8017';
const server=http.createServer((req,res)=>{const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));
 if(!file.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(file,(err,data)=>{if(err)return res.writeHead(404).end();res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json'})[path.extname(file)]||'application/octet-stream');res.end(data);});});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browserChannel=process.env.AUNEA_BROWSER_CHANNEL||'';
 const browser=await chromium.launch({headless:true,...(browserChannel?{channel:browserChannel}:{executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)}),args:['--no-sandbox']});
 try{for(const kind of ['invoice','logistics']){
  const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/index.html');await page.waitForFunction(()=>typeof uat3Seed==='function'&&typeof schema!=='undefined'&&schema?.fields?.length);
  await page.evaluate(require('./pg11-journey-fixture.cjs'),{kind,backend});
  const immutable=await page.evaluate(()=>JSON.stringify(confirmedSnapshot(currentEng())));
  // Wait for the real rendered stage, not only the async fixture/HTTP completion.
  // The following style checks must fail explicitly if any section is missing.
  // Desde 2026-12-21 («Simplificar la ficha») la ficha se lee de arriba abajo: Hoy, problemas y
  // propuestas, diseño futuro, rutas y un único «Más detalle» con el AS-IS completo y las opciones.
  const stageSelectors=['#tobeInspector .tobe-today','#tobeInspector .tobe-decision-context',
    '#tobeStepDesign>.tobe-ficha-heading','#tobeStepRoutes','#tobeMoreDetail>summary',
    '#tobeMoreDetail #tobeStepOrigin','#tobeMoreDetail #tobeStepAdvice'];
  await page.waitForFunction(selectors=>selectors.every(sel=>document.querySelector(sel)),
    stageSelectors,{timeout:10000});
  const missingStages=await page.evaluate(selectors=>
    selectors.filter(sel=>!document.querySelector(sel)),stageSelectors);
  assert.deepEqual(missingStages,[],'PG11 must finish rendering every part of the ficha');
  // Desde 2026-12-21 («Flujo vertical + ficha», decisión del propietario) el TO-BE se diseña en
  // dos columnas: el proceso futuro a la izquierda y la ficha de la actividad a la derecha. Las
  // secciones 01/02 viven en un único desplegable de contexto, y ya no hay pestañas P1…P6 ni un
  // modo «Mapa» aparte: el proceso está siempre a la vista.
  const layout=await page.evaluate(()=>{
    const flow=document.querySelector('.tobe-design-layout>.tobe-process-flow'),
      inspector=document.querySelector('.tobe-design-layout>#tobeInspector'),
      rect=el=>el?.getBoundingClientRect();
    return {flow:!!flow,inspector:!!inspector,
      sideBySide:!!flow&&!!inspector&&rect(flow).right<=rect(inspector).left+1,
      rows:document.querySelectorAll('.tobe-process-flow .tobe-pf-step').length,
      future:tobeFutureSteps(currentEng(),latestTobe(currentEng())).length,
      oldNav:!!document.querySelector('.tobe-guided-nav,.tobe-map-area,[data-tobe-mode-switch]'),
      context:document.querySelector('#tobeContextPanel')?.open,
      contextHas:['.tobe-context','.tobe-global-analysis'].every(x=>document.querySelector('#tobeContextPanel '+x))};
  });
  assert.equal(layout.flow&&layout.inspector,true,'El proceso futuro y la ficha deben estar en la página');
  assert.equal(layout.sideBySide,true,'A 1440 px el proceso va a la izquierda de la ficha');
  assert.equal(layout.rows,layout.future,'El proceso enseña todas las actividades futuras');
  assert.equal(layout.oldNav,false,'No quedan pestañas ni modo mapa aparte');
  assert.equal(layout.context,false,'El contexto y el análisis global empiezan plegados');
  assert.equal(layout.contextHas,true,'01 y 02 siguen disponibles dentro del contexto');
  await page.locator('#tobeContextPanel>summary').click();
  assert.equal(await page.locator('#tobeContextPanel').evaluate(el=>el.open),true);
  for(const sel of ['.tobe-context-details','.tobe-global-monitoring']){
    const detail=page.locator(sel),initial=await detail.evaluate(el=>el.open);
    await detail.locator(':scope>summary').click();
    assert.equal(await detail.evaluate(el=>el.open),!initial,'Inline disclosure must toggle '+sel);
    await detail.locator(':scope>summary').click();
    assert.equal(await detail.evaluate(el=>el.open),initial,'Inline disclosure must restore '+sel);
  }
  await page.locator('#tobeContextPanel>summary').click();
  // La ficha en su orden de lectura, en una sola columna, y sin desplegables en el diseño.
  const ficha=await page.evaluate(()=>{
    const order=['.tobe-today','.tobe-decision-context','#tobeStepDesign','#tobeStepRoutes','#tobeMoreDetail']
      .map(sel=>document.querySelector('#tobeInspector '+sel));
    const r=el=>el.getBoundingClientRect();
    const item=tobeSelectedItem(currentEng(),latestTobe(currentEng()));
    const keys=['problemResolved','futureActor','tool','inputs','outputs','controlsRisk','automationAi','humanSupervision'];
    const shown=[...document.querySelectorAll('#tobeStepDesign [data-tobe-field],#tobeStepDesign [data-tobe-catalog-field],#tobeStepDesign [data-tobe-multi-key]')]
      .map(x=>x.dataset.tobeField||x.dataset.tobeCatalogField||x.dataset.tobeMultiKey).filter(k=>keys.includes(k));
    return {ordered:order.every((el,i)=>i===0||!!(order[i-1].compareDocumentPosition(el)&Node.DOCUMENT_POSITION_FOLLOWING)),
      sameColumn:order.every(el=>Math.abs(r(el).left-r(order[0]).left)<=17&&Math.abs(r(el).right-r(order[0]).right)<=17),
      designDisclosures:document.querySelectorAll('#tobeStepDesign details:not(.aunea-select)').length,
      moreOpen:document.getElementById('tobeMoreDetail').open,
      shown:[...new Set(shown)].sort(),required:tobeRequiredFields(item).filter(k=>keys.includes(k)).sort(),
      font:getComputedStyle(document.querySelector('#tobeStepDesign>.tobe-ficha-heading')).fontFamily};
  });
  assert.equal(ficha.ordered,true,'Hoy, problemas, diseño, rutas y «Más detalle», en ese orden');
  assert.equal(ficha.sameColumn,true,'every part of the ficha shares one column');
  assert.equal(ficha.designDisclosures,0,'the future design shows its fields without disclosures');
  assert.equal(ficha.moreOpen,false,'«Más detalle» starts collapsed');
  assert.deepEqual(ficha.shown,ficha.required,'the design shows exactly the fields its transformation requires');
  assert.match(ficha.font,/Sora/);
  // «Ver opciones» abre «Más detalle» donde viven las alternativas; desde ellas se vuelve al diseño.
  await page.locator('#tobeInspector .tobe-decision-context [data-tobe-jump="tobeStepAdvice"]:not([data-tobe-request-rules])').first().click();
  assert.equal(await page.locator('#tobeMoreDetail').evaluate(el=>el.open),true,'«Ver opciones» opens «Más detalle»');
  assert.equal(await page.locator('#tobeStepAdvice').isVisible(),true);
  assert.ok((await page.locator('#tobeStepAdvice').innerText()).includes('Pendiente de generar alternativas por reglas'));
  await page.locator('#tobeStepAdvice [data-tobe-jump="tobeStepDesign"]').first().click();
  assert.equal(await page.locator('#tobeStepDesign').isVisible(),true,'the options lead back to the one design editor');
  // El único desplegable alterna en los dos sentidos.
  await page.locator('#tobeMoreDetail>summary').click();
  assert.equal(await page.locator('#tobeMoreDetail').evaluate(el=>el.open),false,'«Más detalle» closes');
  await page.locator('#tobeMoreDetail>summary').click();
  assert.equal(await page.locator('#tobeMoreDetail').evaluate(el=>el.open),true,'and opens again');
  await page.locator('#tobeMoreDetail>summary').click();
  // F1: the PG11 caption uses the common DS-003 typography, with local margin only. The second
  // caption (cabecera de la sección 03) se retiró con el diseño en dos columnas del 2026-12-21.
  const captionVisual=await page.evaluate(()=>[
    '.tobe-context-head .aunea-ui-section-caption'
  ].map(sel=>{
    const el=document.querySelector(sel);
    if(!el)return null;
    const c=getComputedStyle(el);
    return {size:c.fontSize,font:c.fontFamily,weight:c.fontWeight,
      lineHeight:c.lineHeight,color:c.color,margin:c.marginTop};
  }));
  assert.ok(captionVisual.every(Boolean),'The shared PG11 caption must exist');
  for(const property of ['size','font','weight','lineHeight','color','margin'])
    assert.equal(new Set(captionVisual.map(x=>x[property])).size,1,
      'PG11 captions must share computed '+property+': '+JSON.stringify(captionVisual));
  assert.equal(captionVisual[0].margin,'0px','Page-local spacing only; typography stays shared');

  await page.locator('.tobe-assistant-now [data-tobe-pending]').click();
  assert.ok(await page.locator('#tobeStepDesign').evaluate(el=>el.contains(document.activeElement)),
    'the pending field is focused inside the always-visible design');
  await page.locator('[data-tobe-request-rules]').click();
  await page.locator('#tobeStepAdvice').getByText('Separar el control tras esta actividad',{exact:true}).waitFor();
  const decision=page.locator('#tobeInspector .tobe-decision-context');
  assert.match(await decision.innerText(),/Separar el control tras esta actividad/);
  await decision.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await decision.screenshot({path:path.join(require('node:os').tmpdir(),'pg11-decision-'+kind+'.png')});
  const control=page.locator('.tobe-alternative').filter({hasText:'Separar el control tras esta actividad'});
  await control.getByRole('button',{name:'Revisar y previsualizar'}).click();
  await page.locator('#tobeAlternativeDialog').waitFor();
  const previewVisual=await page.evaluate(()=>{
    const selectors=['.tobe-preview-comparison>h3','.tobe-preview-validation>h3',
      '.tobe-preview-scoped-checks>h3','.tobe-preview-consultant>h3',
      '.tobe-preview-map>summary','.tobe-preview-conditions>summary',
      '.tobe-subdetails>summary'];
    return selectors.map(sel=>{
      const el=document.querySelector('#tobeAlternativeDialog '+sel),
        css=el?getComputedStyle(el):null;
      return {sel,size:css?.fontSize,weight:css?.fontWeight,font:css?.fontFamily};
    });
  });
  for(const property of ['size','weight','font'])
    assert.equal(new Set(previewVisual.map(x=>x[property])).size,1,
      'all preview section headings need the same '+property+': '+JSON.stringify(previewVisual));
  assert.match(previewVisual[0].font,/Sora/);
  assert.equal(await page.evaluate(()=>tobeFutureSteps(currentEng(),latestTobe(currentEng())).length),4);
  assert.equal(await page.locator('#tobeAlternativeDialog .tobe-graph-node').count(),5);
  await page.locator('[data-tobe-cancel-alternative]').click();
  assert.equal(await page.evaluate(()=>tobeFutureSteps(currentEng(),latestTobe(currentEng())).length),4);
  await control.getByRole('button',{name:'Revisar y previsualizar'}).click();
  const approve=page.locator('#tobeAlternativeDialog [data-tobe-confirm-alternative]');
  assert.equal(await approve.isDisabled(),false,
    'confirmation stays operable so it can explain pending conditions');
  assert.equal(await approve.getAttribute('data-tobe-confirm-ready'),'0');
  await approve.click();
  assert.match(await page.locator('#tobePreviewActionFeedback').innerText(),/Antes de confirmar:/);
  assert.equal(await page.evaluate(()=>tobeFutureSteps(currentEng(),latestTobe(currentEng())).length),4,
    'a click without acknowledgement must never mutate the TO-BE');
  const acceptance=page.locator('#tobeAlternativeDialog [data-tobe-preview-ack]');
  await acceptance.check();
  assert.equal(await approve.getAttribute('data-tobe-confirm-ready'),'1');
  await page.evaluate(()=>{latestTobe(currentEng()).items[1].humanSupervision='Revisión humana externa conservada';});
  await approve.click();
  assert.match(await page.locator('#tobePreviewActionFeedback').innerText(),/actualizado la comparación/);
  assert.equal(await page.evaluate(()=>tobeFutureSteps(currentEng(),latestTobe(currentEng())).length),4);
  await approve.click();
  await page.waitForFunction(()=>tobeFutureSteps(currentEng(),latestTobe(currentEng())).length===5);
  assert.equal(await page.evaluate(()=>tobeFlowIntegrity(currentEng(),latestTobe(currentEng()))),null);
  await page.reload();await page.waitForFunction(()=>typeof currentEng==='function'&&currentEng()?.tobeProposals?.length);
  await page.evaluate(()=>{state.activePage='tobe';render();});
  assert.equal(await page.evaluate(()=>tobeFutureSteps(currentEng(),latestTobe(currentEng())).length),5);
  const route=await page.evaluate(()=>latestTobe(currentEng()).flow.routes.P2);assert.equal(route.normal,'P3');assert.equal(route.exception,'P4');
  assert.equal(await page.evaluate(()=>JSON.stringify(confirmedSnapshot(currentEng()))),immutable);
  // Deshacer vive junto a las alternativas, en «Más detalle», que la recarga deja plegado. Se abre
  // como lo haría una persona que vuelve a buscar el botón donde aplicó la alternativa.
  await page.locator('#tobeMoreDetail>summary').click();
  await page.locator('[data-tobe-undo-alternative]').click();await page.waitForFunction(()=>tobeFutureSteps(currentEng(),latestTobe(currentEng())).length===4);
  assert.deepEqual(errors,[]);console.log('PG11_BROWSER_'+kind.toUpperCase()+'_PASS: real backend, preview, cancel, confirm, routes, persistence, reload, undo; AS-IS immutable; no Ollama inference');
  await page.screenshot({path:path.join(require('node:os').tmpdir(),'pg11-'+kind+'.png'),fullPage:true});await context.close();
 }}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
// [AUNEA-UAT-PG11-BROWSER-339] END
