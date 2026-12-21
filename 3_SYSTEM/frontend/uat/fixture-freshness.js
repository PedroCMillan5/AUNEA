// [AUNEA-FE-UAT-FIXTURE-FRESHNESS-954] START — Avisar de que el expediente de prueba es de una versión anterior.
// PURPOSE: Un estudio de prueba cargado antes de que cambie uat/cases/invoices.json sigue en el
//          navegador con los datos viejos, y el consultor ve resultados que ya no corresponden al
//          caso (medido el 20/12: tarifas sin declarar y un riesgo crítico corregido el 18/12).
//          El producto lo dice y ofrece volver a cargarlo, en UAT / QA y en Escenarios.
// SOURCE: uat/cases/invoices.json; uat3Seed (estampa la huella al sembrar).
// INPUTS: la huella guardada en el estudio y la del caso del repositorio.
// OUTPUTS: un aviso con botón; nunca cambia el estudio por su cuenta.
// SIDE_EFFECTS: una lectura del caso por sesión.
// CHANGE_RISK: LOW.

// Huella FNV-1a de 32 bits del caso tal y como se sembró. No es seguridad: sólo detecta cambios.
// FN-940950
function uatFixtureFingerprint(fixture){
  const text=JSON.stringify(fixture);
  let h=0x811c9dc5;
  for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0;}
  return h.toString(16).padStart(8,'0');
}
// undefined: sin leer todavía · null: no se pudo leer · texto: huella del caso del repositorio.
let uatRepoFingerprint;
// FN-940951
async function readUatRepoFingerprint(){
  if(uatRepoFingerprint!==undefined)return uatRepoFingerprint;
  uatRepoFingerprint=null;
  try{
    const r=await fetch(new URL('uat/cases/invoices.json',document.baseURI).href,{cache:'no-store'});
    if(r.ok)uatRepoFingerprint=uatFixtureFingerprint(await r.json());
  }catch(_){uatRepoFingerprint=null}
  return uatRepoFingerprint;
}
// Sólo el expediente integral de facturas se compara: es el que carga UAT / QA. Un estudio sin
// huella se sembró antes de que existiera, así que también es anterior.
// FN-940952
function uatFixtureStale(e){
  if(!e||typeof uat3Id!=='function'||e.id!==uat3Id('INVOICE','ENG')||!uatRepoFingerprint)return false;
  return e.uatFixtureFingerprint!==uatRepoFingerprint;
}
// FN-940953
function uatStaleNotice(e){
  if(!uatFixtureStale(e))return '';
  return '<div class="notice warn" data-uat-stale><b>Este expediente de prueba se cargó con una versión anterior del caso.</b>'
    +'<p class="field-help">Desde entonces el caso de facturas ha cambiado, así que lo que ves aquí puede no corresponder a sus datos actuales. '
    +'Vuelve a cargarlo: se sustituye sólo el expediente de prueba.</p>'
    +'<button class="btn btn-small btn-primary" data-uat-reload>Volver a cargar el expediente de prueba</button></div>';
}
// Se llama una vez desde boot.js, nunca al pintar: una lectura por repintado dejaba trabajo en
// segundo plano vivo tras cada pantalla.
// FN-940954
async function checkUatFixtureFreshness(){
  if(typeof singleUatEngagement!=='function'||!singleUatEngagement())return;
  await readUatRepoFingerprint();
  if(uatFixtureStale(singleUatEngagement())&&['uat','escenarios'].includes(state.activePage))render();
}
const __uatFreshnessPostBindBase=postBind;
postBind=function(){
  __uatFreshnessPostBindBase();
  document.querySelectorAll('[data-uat-reload]').forEach(b=>b.onclick=()=>loadSingleUat());
};
// [AUNEA-FE-UAT-FIXTURE-FRESHNESS-954] END
