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
  await page.locator('#scenarioHours input[name="additional_effort_hours"]').fill('40');
  await page.locator('#scenarioHours button[type="submit"]').click();
  await page.waitForFunction(()=>{const e=currentEng(),o=currentDiagnosticOutput(e);
    return pricedSolutionOptions(o).every(x=>solutionOptionResult(e,o,x)?.implementation);},null,{timeout:60000});
  const precios=JSON.parse(await page.evaluate(()=>{const e=currentEng(),o=currentDiagnosticOutput(e);
    return JSON.stringify(pricedSolutionOptions(o).map(x=>({ai:x.aiId,eur:solutionOptionResult(e,o,x).quote.one_off_eur})));}));
  const base=precios.find(x=>x.ai==='I0')?.eur;
  assert.ok(base>0,caso+': sin IA debe tener precio: '+JSON.stringify(precios));
  const recargo={I0:1,I1:1.2,I2:1.3,I3:1.5};
  for(const x of precios)
    assert.ok(Math.abs(x.eur/base-recargo[x.ai])<1e-9,caso+': proporción de '+x.ai+' '+JSON.stringify(precios));
  const listo=await page.locator('#content').innerText();
  assert.match(listo,/Todo listo: cada opción tiene su precio/,caso+': el recuadro debe dar por cerrados los pasos');
  if(caso==='invoices')await page.screenshot({path:'tests/browser-evidence/escenarios-con-precio.png',fullPage:true});
  }
};
