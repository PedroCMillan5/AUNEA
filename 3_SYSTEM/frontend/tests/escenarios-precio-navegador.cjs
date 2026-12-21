// Escenarios en Chromium: horas declaradas y precio de cada opción.
// PURPOSE: Comprobar en el navegador, contra el motor real, que al declarar las horas en Escenarios
//          cada opción sale con su precio y en la proporción del recargo de su grado de IA, o que
//          con riesgo crítico el recuadro lo dice y no pide horas. Lo llama three-cases-end-to-end.
// SOURCE: CFG-P02/CFG-P09 (recargos I1 20 %, I2 30 %, I3 50 %, decisión del propietario 2026-12-19).
// INPUTS: página Playwright con el estudio en Escenarios y el TO-BE revisado. OUTPUTS: aserciones.
// SIDE_EFFECTS: alternativas guardadas en el estudio de prueba; captura del caso de facturas.
// CHANGE_RISK: LOW.
'use strict';
const assert=require('node:assert/strict');
module.exports=async function preciosEnEscenarios(page,caso){
  // 4b · Las horas se declaran en el propio Escenarios y cada opción sale con su precio,
  // calculado por el motor: horas × tarifa × (1 + recargo de su grado de IA). 2026-12-21.
  // Con riesgo residual crítico el motor no autoriza ningún precio: el recuadro lo dice y no
  // ofrece el campo de horas. Es lo que pasa en el caso de peticiones unificadas.
  const critico=await page.evaluate(()=>currentDiagnosticOutput(currentEng()).risk_result?.residual_level==='R3');
  if(critico){
    assert.equal(await page.locator('#scenarioHours').count(),0,caso+': con R3 no se piden horas');
    assert.match(await page.locator('[data-readiness="riesgo"]').innerText(),/Pendiente.*crítico \(R3\)/s,
      caso+': el recuadro dice que el riesgo crítico impide el precio');
  }else{
  // 2026-12-21: no se teclea ninguna hora. Salen del TO-BE (una cifra automática por actividad que
  // cambia) y el servidor devuelve, por opción, horas, coste, trabajo liberado y amortización.
  // 2026-12-21: sin botón. Al entrar en Escenarios el cálculo arranca solo.
  await page.waitForFunction(()=>{const e=currentEng(),d=currentBusinessCase(e);
    return d&&d.options.filter(x=>x.quote).every(x=>(e.scenarioResults||[]).some(s=>s.action_id===x.action_id&&
      (s.ai_level_id||'I0')===(x.ai_level_id||'I0')&&s.implementation));},null,{timeout:90000});
  const caso_=JSON.parse(await page.evaluate(()=>JSON.stringify(currentBusinessCase(currentEng()))));
  const recargo={I0:0,I1:20,I2:30,I3:50};
  assert.equal(caso_.options.filter(x=>x.recommended).length,1,caso+': una sola recomendada');
  for(const x of caso_.options.filter(x=>x.quote)){
    assert.ok(x.hours>0,caso+': cada opción con precio lleva horas '+JSON.stringify(x));
    const pct=x.action_id==='ACT02'?0:recargo[x.ai_level_id||'I0'];
    assert.ok(Math.abs(x.quote.one_off_eur-x.hours*100*(1+pct/100))<0.01,caso+': precio = horas × 100 € × recargo '+JSON.stringify(x));
    assert.ok(x.saving&&x.saving.hours!=null,caso+': cada opción dice el trabajo que libera '+JSON.stringify(x));
  }
  const rec=caso_.options.find(x=>x.recommended);
  assert.ok(rec.quote,caso+': la recomendada tiene precio '+JSON.stringify(rec));
  await page.waitForFunction(()=>!/Calculando/.test(document.querySelector('#scenarioComparison')?.closest('.section')?.innerText||'Calculando'),null,{timeout:60000});
  assert.equal(await page.locator('#scenarioComparison th.is-recommended').count(),1,caso+': la tabla marca la recomendada');
  const filas=await page.locator('#scenarioComparison tr[data-comparison-row]').evaluateAll(t=>t.map(x=>x.dataset.comparisonRow));
  assert.deepEqual(filas,['what','solves','hours','cost','freed','value','payback','risk','pick'],caso+': una tabla con lo que hay que decidir');
  assert.match(await page.locator('#scenarioComparison tr[data-comparison-row="payback"]').innerText(),/meses|No se amortiza/,caso+': se ve la amortización');
  const listo=await page.locator('#content').innerText();
  assert.doesNotMatch(listo,/Qué falta para comparar con precio/,caso+': con todo calculado el recuadro de pendientes desaparece');
  assert.match(listo,/Recomendada: /,caso+': el resumen nombra la recomendada');
  if(caso==='invoices')await page.screenshot({path:'tests/browser-evidence/escenarios-con-precio.png',fullPage:true});
  // Recomendación y Cotización enseñan el precio de la recomendada sin pedir nada más.
  const eurRec=await page.evaluate(v=>eur(v),rec.quote.one_off_eur);
  await page.evaluate(()=>{state.activePage='recomendacion';render();});
  const recText=await page.locator('#content').innerText();
  assert.ok(recText.includes(eurRec)&&!/Faltan horas/.test(recText.split('Coste, ahorro')[0]),caso+': Recomendación con precio '+eurRec);
  if(caso==='invoices')await page.screenshot({path:'tests/browser-evidence/recomendacion-con-precio.png',fullPage:true});
  await page.evaluate(()=>{state.activePage='quote';render();});
  const quoteText=await page.locator('#content').innerText();
  assert.ok(quoteText.includes(eurRec),caso+': Cotización parte de la recomendada con precio '+eurRec+' :: '+quoteText.slice(0,400));
  if(caso==='invoices')await page.screenshot({path:'tests/browser-evidence/cotizacion-con-precio.png',fullPage:true});
  await page.evaluate(()=>{state.activePage='escenarios';render();});
  }
};
// El TO-BE de la UAT, rellenado dentro de la página (se pasa a page.evaluate).
module.exports.rellenarTobe=function rellenarTobe(){
  const e=currentEng(),p=latestTobe(e);
  const artefactos=fieldOptions('OS_ARTIFACT_TYPE').filter(o=>!/otro/i.test(o.label||o.value||''));
  const artefacto=artefactos[0].value;
  // Datos de la UAT: el responsable futuro es el de hoy (su tarifa la declaró el cliente) y la
  // primera actividad se automatiza con la mitad de su tiempo activo, para que haya ahorro y precio.
  const fuente=tobeProposalSourceSteps(e,p);
  p.items.forEach((item,i)=>{
    const paso=fuente.find(s=>String(s.id)===String(item.sourceStepId))||{};
    item.futureActor=paso.actor||'Responsable del proceso';
    if(i===0){
      item.transformation='Se automatiza';
      item.problemResolved='La automatización retira la reintroducción manual que hoy duplica el trabajo.';
      item.tool='Herramienta existente del cliente';
      item.inputs=[artefacto];item.outputs=[artefacto];
      item.controlsRisk='Revisión del responsable antes de registrar.';
      item.automationAi='El sistema registra y el responsable confirma.';
      item.humanSupervision='El responsable valida cada registro antes de darlo por bueno.';
      item.futureTime=Math.max(1,Math.round((Number(paso.active_time)||2)/2))+' min';
      item.futureTimeAssumption='Estimación de la UAT: el sistema registra y el responsable confirma.';
    }else{
      item.transformation='Se mantiene';
      item.problemResolved='Se mantiene la actividad existente mientras no se acredite una mejora.';
    }
  });
  markDirty('UAT tres casos');
  return JSON.stringify(tobeReviewBlockers(e,p).map(b=>b.name+': '+b.message));
};
// El TO-BE en borrador: la actividad que cambia muestra sus horas automáticas, calculadas por el servidor.
module.exports.horasEnElTobe=async function horasEnElTobe(page,caso){
  await page.evaluate(()=>{state.activePage='tobe';render();});
  await page.waitForFunction(()=>/Automática: [0-9]/.test(document.querySelector('[data-tobe-hours-note]')?.textContent||''),
    null,{timeout:30000});
  const nota=await page.locator('[data-tobe-hours-note]').first().innerText();
  assert.match(nota,/Automática: [0-9.,]+ h\. Reparto de las [0-9]+ h de referencia del nivel N[1-4]/,caso+': nota de horas '+nota);
  if(caso==='invoices'){
    await page.locator('[data-tobe-hours]').first().scrollIntoViewIfNeeded();
    await page.screenshot({path:'tests/browser-evidence/tobe-horas.png'});
  }
};
