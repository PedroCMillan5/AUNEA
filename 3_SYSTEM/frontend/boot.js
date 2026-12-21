// [AUNEA-FE-BOOT-INIT-010] START — Arranque único
// PURPOSE: Iniciar los módulos cargados en orden por index.html usando el Diagnostic Master canónico vigente.
// SOURCE: AUNEA Internal v1.0.4 aceptada; Diagnostic Master v1.2 CANONICAL; PROJECT_RULES.md; DEC-053.
// INPUTS: módulos, DOM y adapter AUNEA-DATA-DIAG-ADAPTER-010 listos.
// NOTE: la migración de almacenamiento corre aquí, no en loadState, porque cada migración vive en el
// módulo dueño de su schema y ésos se cargan después del estado.
// OUTPUTS: Console interna o una de las superficies cliente independientes.
// SIDE_EFFECTS: carga de schema canónico efectivo y comprobación HTTP sólo en Console.
// CHANGE_RISK: HIGH.
// El título de la pestaña lleva la huella del frontend que se está sirviendo. Es el único
// sitio visible desde cualquier superficie que no entra en las capturas de las nueve páginas
// congeladas, así que no re-bendice ninguna huella de píxel. Sirve para lo que el propietario
// pedía: abrir la aplicación y saber si está viendo el código recién traído o una copia
// anterior del navegador. La fecha es la del último cambio real del frontend.
// El sello acompaña a la versión del producto, no la sustituye: runtime.test.cjs vigila que
// v2.0.0 REVIEW no desaparezca del título, y el detalle completo vive en Admin / Auditoría.
// Limitación: una pestaña estrecha recorta el final, así que el sello se lee al pasar el ratón
// por encima o en Admin. 2026-12-15.
if(typeof auneaBuildLabel==='function'&&auneaBuildLabel())
  document.title=`AUNEA Internal v${AUNEA_PRODUCT_VERSION} ${AUNEA_PRODUCT_STATUS} · ${auneaBuildLabel()}`;

// Shared windows deliberately do not boot the Console.
if((location.hash==='#session'||location.hash==='#results')&&CLIENT_DISPLAY_PAUSED){bootPausedClientDisplay();}
else if(location.hash==='#session'){bootSessionDisplay();}
else if(location.hash==='#results'){bootResultsMode();}
else{
  document.body.classList.add(isProcessEditorWindow()?'mode-process-editor':'mode-internal');
  if(typeof registerInternalWorkPages==='function')registerInternalWorkPages();
  if(typeof registerResultsModeLauncher==='function')registerResultsModeLauncher();
  migrateLoadedState();
  if(typeof reconcileLoadedUat3InvoiceFlow==='function'&&reconcileLoadedUat3InvoiceFlow()){
    if(typeof persistRecoverySnapshot==='function')persistRecoverySnapshot('uat3-invoice-flow-reconciled');
  }
  if(isProcessEditorWindow()){
    const requested=new URLSearchParams(location.search).get('engagement');
    if(requested&&state.engagements.some(e=>e.id===requested))state.activeEngagementId=requested;
    state.activePage='proceso';state.uiMode='CLIENT_EDITOR';
    if(typeof startProcessEditorLease==='function')startProcessEditorLease();
  }else if(typeof startProcessEditorLeaseMonitor==='function')startProcessEditorLeaseMonitor();
  initCanonicalV12();
  // Una sola lectura del caso de prueba al arrancar: si el expediente cargado es de una versión
  // anterior, UAT / QA y Escenarios lo avisan. 2026-12-21.
  if(typeof checkUatFixtureFreshness==='function')checkUatFixtureFreshness();

}
// [AUNEA-FE-BOOT-INIT-010] END
