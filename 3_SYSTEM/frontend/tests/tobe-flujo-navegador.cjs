// [AUNEA-UAT-TOBE-FLOW-BROWSER-967] START — comprobaciones de navegador del TO-BE como flujo + ficha.
'use strict';
// PURPOSE: insertar una actividad desde «+» y abrir el panel de contexto, como lo haría el consultor.
// SOURCE: decisión del propietario 2026-12-21 («Flujo vertical + ficha»). SIDE_EFFECTS: sólo el estudio de prueba.
const assert=require('node:assert/strict');
// FN-941005
async function insertarYComprobar(page,id){
  const antes=await page.evaluate(x=>tobeFlowOwner(currentEng(),latestTobe(currentEng())).routes?.[x]?.normal,id);
  await page.locator('.tobe-process-flow [data-tobe-insert-after="'+id+'"]').click();
  const r=await page.evaluate(x=>{
    const e=currentEng(),p=latestTobe(e),f=tobeFlowOwner(e,p),added=f.addedSteps?.at(-1);
    return {from:f.routes?.[x]?.normal,to:f.routes?.[added?.id]?.normal,added:added?.id,
      selected:document.querySelector('.tobe-process-flow [aria-pressed="true"]')?.dataset.tobeSelect,
      integrity:tobeFlowIntegrity(e,p)};
  },id);
  assert.equal(r.from,r.added,'«+» connects the previous activity to the new one');
  assert.equal(r.to,antes,'the new activity continues where the previous one went');
  assert.equal(r.selected,r.added,'the inserted activity opens in the ficha');
  // Conectada de punta a punta: lo único que el flujo pide ahora es el nombre de la actividad nueva.
  assert.match(String(r.integrity),/^Asigna un nombre a la actividad añadida/,
    'inserting keeps the future flow connected; only the new activity name is pending');
  return r;
}
// El análisis global vive en el panel de contexto, plegado por defecto: se abre como lo haría el
// consultor, y debe seguir abierto tras los repintados.
// FN-941006
async function abrirPanelDeContexto(page){
  assert.equal(await page.locator('#tobeContextPanel').evaluate(el=>el.open),false,
    'context and global analysis start collapsed so the flow and the ficha lead the page');
  await page.locator('#tobeContextPanel > summary').click();
  await page.evaluate(()=>render());
  assert.equal(await page.locator('#tobeContextPanel').evaluate(el=>el.open),true,
    'the opened context panel survives live renders');
}
module.exports={insertarYComprobar,abrirPanelDeContexto};
// [AUNEA-UAT-TOBE-FLOW-BROWSER-967] END
