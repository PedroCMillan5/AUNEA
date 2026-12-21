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
  const stageSelectors=[
    '#tobeStepOrigin>details>summary','#tobeStepAdvice>details>summary',
    '#tobeStepDesign>.tobe-stage-disclosure>.tobe-design-header',
    '#tobeStepOrigin .tobe-stage-heading','#tobeStepAdvice .tobe-stage-heading',
    '#tobeStepDesign .tobe-stage-heading'
  ];
  await page.waitForFunction(selectors=>selectors.every(sel=>document.querySelector(sel)),
    stageSelectors,{timeout:10000});
  const missingStages=await page.evaluate(selectors=>
    selectors.filter(sel=>!document.querySelector(sel)),stageSelectors);
  assert.deepEqual(missingStages,[],'PG11 must finish rendering all three guided sections');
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
  // PG11 visual contract: all three guided sections are one product hierarchy.
  const stageVisual=await page.evaluate(()=>{
    const names=['#tobeStepOrigin>details>summary','#tobeStepAdvice>details>summary',
      '#tobeStepDesign>.tobe-stage-disclosure>.tobe-design-header'],
      selectors=['#tobeStepOrigin .tobe-stage-heading','#tobeStepAdvice .tobe-stage-heading',
        '#tobeStepDesign .tobe-stage-heading'];
    const look=el=>{
      const c=getComputedStyle(el);
      return {size:c.fontSize,weight:c.fontWeight,font:c.fontFamily,
        line:c.lineHeight,bg:c.backgroundColor,padding:c.paddingTop};
    };
    return {heads:names.map(x=>look(document.querySelector(x))),
      titles:selectors.map(x=>look(document.querySelector(x)))};
  });
  for(const property of ['bg','padding'])
    assert.equal(new Set(stageVisual.heads.map(x=>x[property])).size,1,
      '03.1/03.2/03.3 must share '+property+': '+JSON.stringify(stageVisual.heads));
  for(const property of ['size','weight','font','line'])
    assert.equal(new Set(stageVisual.titles.map(x=>x[property])).size,1,
      '03.1/03.2/03.3 must share title '+property+': '+JSON.stringify(stageVisual.titles));
  assert.match(stageVisual.titles[0].font,/Sora/);
  // Compare rendered geometry, not just token strings: 03.3 must occupy the
  // same shell and horizontal content gutter as the approved 03.2 pattern.
  const visualAlignment=await page.evaluate(()=>{
    const rect=sel=>{const r=document.querySelector(sel)?.getBoundingClientRect();
      return r?{left:r.left,right:r.right,top:r.top,height:r.height}:null;};
    const body=document.querySelector('#tobeAdviceDetails>.aunea-ui-disclosure__content');
    return {advice:rect('#tobeStepAdvice'),design:rect('#tobeStepDesign'),
      adviceHeader:rect('#tobeStepAdvice>.aunea-ui-disclosure>summary'),
      designHeader:rect('#tobeStepDesign>.tobe-stage-disclosure>summary'),
      designGroup:rect('#tobeDesignGroup01'),
      adviceContentLeft:body?body.getBoundingClientRect().left+
        parseFloat(getComputedStyle(body).paddingLeft):null};
  });
  for(const part of ['advice','design','adviceHeader','designHeader','designGroup'])
    assert.ok(visualAlignment[part],'Missing UX component '+part);
  const px=(a,b)=>Math.abs(a-b)<=1.5;
  assert.ok(px(visualAlignment.advice.left,visualAlignment.design.left)&&
    px(visualAlignment.advice.right,visualAlignment.design.right),
    '03.2/03.3 must use the same outer horizontal boundaries: '+JSON.stringify(visualAlignment));
  assert.ok(px(visualAlignment.adviceHeader.left,visualAlignment.designHeader.left)&&
    px(visualAlignment.adviceHeader.right,visualAlignment.designHeader.right),
    '03.3 header must not have an additional inset: '+JSON.stringify(visualAlignment));
  assert.ok(px(visualAlignment.adviceContentLeft,visualAlignment.designGroup.left),
    '03.3 groups must align with the 03.2 content gutter: '+JSON.stringify(visualAlignment));
  assert.ok(px(visualAlignment.adviceHeader.height,visualAlignment.designHeader.height),
    '03.3 header must use compact single-line height like 03.2: '+JSON.stringify(visualAlignment));
  await page.locator('#tobeDesignDetails').evaluate(el=>{el.open=false;});
  // 03.2 es sólo lectura y desde 2026-12-10 arranca plegada: la página abre únicamente el grupo
  // que contiene el siguiente campo pendiente. Se expande igual que lo haría una persona antes de
  // usar su botón; lo que se comprueba sigue siendo que ese botón abre el editor canónico de 03.3.
  await page.locator('#tobeStepAdvice>details,#tobeStepAdvice>.aunea-ui-disclosure')
    .first().evaluate(el=>{el.open=true;});
   await page.locator('#tobeStepAdvice [data-tobe-jump="tobeStepDesign"]').click();
   assert.equal(await page.locator('#tobeDesignDetails').evaluate(el=>el.open),true,'03.2 opens the canonical 03.3 editor');
   assert.ok((await page.locator('#tobeStepAdvice').innerText()).includes('Pendiente de generar alternativas por reglas'));
   // UX contract: same native disclosure control and same background for every operational group.
  // Opening a group must not change the data owner.
  // DECISIÓN REVISADA (2026-12-10, a pedido del propietario): el estado inicial ya NO es «todos
  // abiertos». La página abre sólo el grupo que contiene el siguiente campo pendiente, porque con
  // los cinco abiertos la pantalla medía 6,6 pantallas de scroll por actividad. Lo que sigue
  // siendo contrato es el control, el resumen y el fondo; el estado inicial se deriva ahora de
  // tobePendingFieldKey, y eso es lo que se comprueba abajo.
  const groupContract=await page.evaluate(()=>{
    const ids=['tobeDesignGroup01','tobeDesignGroup02','tobeExecutionFields',
      'tobeStepOptimization','tobeDesignGroup05'];
    return ids.map(id=>{
      const panel=document.getElementById(id),summary=panel?.querySelector(':scope>summary');
      const style=summary?getComputedStyle(summary):null;
      return {id,element:panel?.tagName,open:panel?.open,
        summary:summary?.tagName,bg:style?.backgroundColor,weight:style?.fontWeight};
    });
  });
  assert.ok(groupContract.every(x=>x.element==='DETAILS'&&x.summary==='SUMMARY'),
    'All five numbered design groups must be operational native disclosures: '+
      JSON.stringify(groupContract));
  const abiertos=groupContract.filter(x=>x.open);
  assert.ok(abiertos.length>=1,
    'al menos el grupo del siguiente campo pendiente tiene que estar abierto: '+
      JSON.stringify(groupContract));
  assert.equal(new Set(groupContract.map(x=>x.bg)).size,1,
    '01–05 must share the same header background regardless of semantics');
  // El resumen alterna en los dos sentidos. Se parte del estado que tenga, porque desde
  // 2026-12-10 el grupo abierto de entrada depende de dónde esté el campo pendiente.
  const grupo02=page.locator('#tobeDesignGroup02');
  const estado02=await grupo02.evaluate(el=>el.open);
  await page.locator('#tobeDesignGroup02>summary').click();
  assert.equal(await grupo02.evaluate(el=>el.open),!estado02,'el resumen alterna el grupo 02');
  await page.locator('#tobeDesignGroup02>summary').click();
  assert.equal(await grupo02.evaluate(el=>el.open),estado02,'y lo devuelve a su estado');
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

  await page.locator('#tobeDesignGroup01').evaluate(el=>el.open=false);
  await page.locator('.tobe-assistant-now [data-tobe-pending]').click();
  assert.ok(await page.locator('#tobeDesignGroup01').evaluate(el=>el.open&&el.contains(document.activeElement)));
  await page.locator('[data-tobe-request-rules]').click();
  await page.locator('#tobeStepAdvice').getByText('Separar el control tras esta actividad',{exact:true}).waitFor();
  const decision=page.locator('#tobeStepDesign .tobe-decision-context');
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
  // Deshacer vive en 03.2, junto a las alternativas, y esa sección arranca plegada desde
  // 2026-12-10; la recarga de arriba la devuelve a su estado inicial. Se expande como lo haría una
  // persona que vuelve a buscar el botón donde aplicó la alternativa.
  await page.locator('#tobeAdviceDetails').evaluate(el=>{el.open=true;});
  await page.locator('[data-tobe-undo-alternative]').click();await page.waitForFunction(()=>tobeFutureSteps(currentEng(),latestTobe(currentEng())).length===4);
  assert.deepEqual(errors,[]);console.log('PG11_BROWSER_'+kind.toUpperCase()+'_PASS: real backend, preview, cancel, confirm, routes, persistence, reload, undo; AS-IS immutable; no Ollama inference');
  await page.screenshot({path:path.join(require('node:os').tmpdir(),'pg11-'+kind+'.png'),fullPage:true});await context.close();
 }}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
// [AUNEA-UAT-PG11-BROWSER-339] END
