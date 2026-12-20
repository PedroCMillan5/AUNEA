// [AUNEA-FE-CORE-STATE-020] START — Estado, CRM y navegación
// PURPOSE: Estado, CRM y navegación, incluyendo invalidación única de outputs derivados cuando cambia captura.
// SOURCE: v1.0.4 aceptada; Diagnostic Master v1.2; DEC-034/040/041/043/048/051/052; B01 VR-02.
// INPUTS: schema canónico, estado de engagement y acciones del usuario.
// OUTPUTS: estado y vistas de captura/revisión.
// SIDE_EFFECTS: DOM y almacenamiento local según responsabilidad.
// CHANGE_RISK: HIGH.
const AUNEA_PRODUCT_VERSION='2.0.0';
const AUNEA_PRODUCT_STATUS='REVIEW';
const STORAGE_SCHEMA_VERSION='1';
const STORAGE_KEY = 'aunea_internal_v1'; // clave histórica conservada para no perder snapshots locales existentes
const API_DEFAULT = 'http://localhost:8000';
// VR-02: derive the rail context from the current page, not from a second persisted state or lifecycle.
// Keep the existing destinations and labels. Session steps still come only from Diagnostic Master.
const HOME_NAV = ['inicio','⌂','Inicio'];
const CRM_NAV = [
  HOME_NAV,
  ['CRM'],
  ['empresas','▦','Empresas'],['contactos','◉','Contactos'],['interacciones','◷','Interacciones'],['oportunidades','◈','Oportunidades'],['estudios','▤','Estudios'],['proyectos','▣','Proyectos']
];
// Session navigation is the Console capture context; the client reads a separate projection.
const SESSION_CONTEXT_NAV = [
  HOME_NAV,
  ['Diagnóstico 90 min'],
  ['__STAGES__'],
  ['proceso','⇢','Mapa AS-IS'],
  ['pasos','·','Pasos'],['fricciones','·','Fricciones'],['riesgos','·','Riesgos'],['impacto','·','Impacto'],
  ['__CLOSURE__']
];
const INTERNAL_WORK_NAV = [
  HOME_NAV,
  ['diagnostico','◎','Diagnóstico 90 min'],
  ['Trabajo interno'],
  ['resultados','▥','Diagnóstico'],
  ['tobe','⇢','TO-BE'],
  ['comparacion','⇄','AS-IS vs TO-BE'],
  ['escenarios','▦','Escenarios'],
  ['recomendacion','≋','Recomendación / pricing'],
  ['revision','✓','Revisión humana'],
  ['quote','▧','Cotización / entregables'],
  ['modoresultados','▤','Modo Resultados'],
  ['implementacion','✓','Decisión e implementación']
];
const SYSTEM_NAV = [
  ['Sistema'],
  ['admin','⚙','Configuración']
];

let schema = null;
// FN-940497
function isClientDisplay(){return typeof location!=='undefined'&&['#session','#results'].includes(location.hash)}
// FN-940498
function isProcessEditorWindow(){return typeof location!=='undefined'&&location.hash==='#process-editor'}
let state = isClientDisplay()?blankState():loadState();
state.uiMode='INTERNAL';

// FN-940499
function blankState(){
  return {
    version:AUNEA_PRODUCT_VERSION,productVersion:AUNEA_PRODUCT_VERSION,productStatus:AUNEA_PRODUCT_STATUS,storageSchemaVersion:STORAGE_SCHEMA_VERSION,
    activePage:'inicio',activeEngagementId:null,dirty:false,
    backendUrl:API_DEFAULT,backendOnline:false,returnTo:null,
    selectedCompanyId:null,selectedContactId:null,
    companyTab:'Todas',companySearch:'',companyFilters:{sector:'',size:'',status:''},
    contactSearch:'',contactFilters:{role:'',status:'',includeInactive:false},
    interactionFilters:{companyId:'',contactId:''},opportunityFilters:{companyId:'',contactId:''},
    companyInspectorTab:'Resumen',
    companies:[],contacts:[],interactions:[],opportunities:[],engagements:[],projects:[],audit:[]
  };
}
// FN-940500
function loadState(){
  let raw;
  try{raw=JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}')}catch(e){return blankState()}
  const defaults=blankState();
  const s={...defaults,...raw,productVersion:AUNEA_PRODUCT_VERSION,productStatus:AUNEA_PRODUCT_STATUS,storageSchemaVersion:STORAGE_SCHEMA_VERSION};
  // UI filters are transient. Inactive contacts are excluded from ordinary lists by default
  // even when a previous browser session was closed with "Incluir inactivos" enabled.
  s.contactFilters={...defaults.contactFilters,...(raw.contactFilters||{}),includeInactive:false};
  if(s.contactFilters.status==='Inactivo')s.contactFilters.status='';
  if(!Array.isArray(s.interactions))s.interactions=[];
  if(!Array.isArray(s.opportunities))s.opportunities=[];
  return s;
}
// Records captured before the CRM contracts closed are upgraded in place rather than discarded. This
// cannot run inside loadState: state is built by the first module, and each migration lives with the
// entity that owns its schema, several modules later. Boot calls it once everything is defined.
// FN-940501
function migrateLoadedState(){
  if(typeof reconcileUat3Annotations==='function')reconcileUat3Annotations(state.engagements);
  const moved={companies:migrateCompaniesToCrmRecord(state.companies),contacts:migrateContactsToCurrentContract(state.contacts),engagements:migrateEngagementsToLifecycle(state.engagements),process:typeof migrateProcessCaptureIntegrity==='function'?migrateProcessCaptureIntegrity(state.engagements):0,risks:typeof migrateRiskCaptureIntegrity==='function'?migrateRiskCaptureIntegrity(state.engagements):0,df074:typeof migrateDf074ToRiskDerived==='function'?migrateDf074ToRiskDerived(state.engagements):0,economics:typeof migrateEconomicInputsToDriverShape==='function'?migrateEconomicInputsToDriverShape(state.engagements):0,pg09:typeof migrateLegacyPrematureClosures==='function'?migrateLegacyPrematureClosures(state.engagements):0};
  if(moved.companies||moved.contacts||moved.engagements||moved.process||moved.risks||moved.df074||moved.economics||moved.pg09)audit(`Migración de almacenamiento: ${moved.companies} empresa(s), ${moved.contacts} contacto(s), ${moved.engagements} estudio(s), ${moved.process} estudio(s) con fricciones normalizadas, ${moved.risks} estudio(s) con riesgos legacy pendientes de revisión, ${moved.df074} estudio(s) con DF074 convertido en proyección derivada de riesgos, ${moved.economics} estudio(s) con impactos normalizados y ${moved.pg09} cierre(s) PG09 legacy reabiertos para confirmación final explícita`);
  return moved;
}
// [AUNEA-FE-PERSISTENCE-STATUS-138] START — Browser storage acknowledgement, never infer saved from nonempty fields.
// SOURCE: Simulator CANONICAL 24.4; existing localStorage owner and state.dirty.
// INPUTS: current in-memory state; OUTPUTS: saved / pending / error UI. No new business fields.
// SIDE EFFECTS: synchronous localStorage write; no optimistic success on failure. REVIEW.
let saveStateFailure=false;
let __auneaPendingFieldId=null;
// FN-940502
function saveState(reason='Guardado manual'){
  if(isClientDisplay())return false;
  try{
    localStorage.setItem(STORAGE_KEY,JSON.stringify({...state,dirty:false}));
    state.dirty=false;saveStateFailure=false;__auneaPendingFieldId=null;
    audit(reason);updateHeader();toast('Guardado localmente en este navegador.');
    return true;
  }catch(error){
    state.dirty=true;saveStateFailure=true;
    audit('No se pudo guardar localmente el estudio');
    updateHeader();toast('No se pudo guardar. Los cambios siguen pendientes en este navegador.');
    return false;
  }
}
// FN-940503
function markDirty(reason){state.dirty=true;saveStateFailure=false;if(reason)audit(reason);updateHeader()}
// [AUNEA-FE-PERSISTENCE-STATUS-138] END
// FN-940504
function audit(message){state.audit.unshift({ts:new Date().toISOString(),message});state.audit=state.audit.slice(0,250)}
// FN-940505
function id(prefix){return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2,7)}`}
// FN-940506
function now(){return new Date().toISOString()}
// FN-940507
function esc(v){
  return String(v??'').replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]))}
// FN-940508
function attr(v){return esc(v).replace(/'/g,'&#39;')}
// [AUNEA-FE-FIELD-STATUS-136] START — Compact, accessible saved/reused indicators (visual only).
// Source names are descriptive labels; icons do not change No-Reask, ownership or confirmation.
// FN-940509
function fieldSavedPresentation(){
  if(saveStateFailure)return {kind:'error',label:'No se pudo guardar. Hay cambios pendientes.'};
  if(state.dirty)return {kind:'pending',label:'Cambios pendientes de guardar en el estudio'};
  return {kind:'saved',label:'Valor guardado en el estudio'};
}
// FN-940510
function fieldStatusDrawing(kind){
  if(kind==='reused')return '<path d="M4 6h10a3 3 0 0 1 3 3v4"/><path d="m13 10 4 4 4-4"/><path d="M4 18h7"/>';
  if(kind==='pending')return '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>';
  if(kind==='error')return '<circle cx="12" cy="12" r="9"/><path d="M12 7v7"/><path d="M12 17v.01"/>';
  return '<path d="m4.5 12.5 5 5 10-11"/>';
}
// FN-940511
function fieldStatusIcon(kind,source=''){
  const status=kind==='reused'?{kind:'reused',label:'Autocompletado desde '+String(source||'la fuente original')}:fieldSavedPresentation();
  return '<span class="field-status-icon field-status-'+status.kind+'" data-field-save-icon="'+(kind==='saved'?'1':'0')+'" role="img" tabindex="0" aria-label="'+attr(status.label)+'" data-tooltip="'+attr(status.label)+'"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+fieldStatusDrawing(status.kind)+'</svg></span>';
}
// FN-940512
function refreshFieldSaveIcons(){
  if(typeof document==='undefined'||!document.querySelectorAll)return;
  document.querySelectorAll('[data-field-save-icon="1"]').forEach(icon=>{
    const owner=icon.closest('[data-field]');
    const fieldId=owner?.dataset?.field||'';
    const p=state.dirty&&fieldId&&fieldId!==__auneaPendingFieldId?{kind:'saved',label:'Último valor guardado de este campo; hay cambios pendientes en otro campo'}:fieldSavedPresentation();
    icon.classList.remove('field-status-saved','field-status-pending','field-status-error');
    icon.classList.add('field-status-'+p.kind);
    icon.setAttribute('aria-label',p.label);
    icon.setAttribute('data-tooltip',p.label);
    const svg=icon.querySelector('svg');if(svg)svg.innerHTML=fieldStatusDrawing(p.kind);
  });
}
// [AUNEA-FE-FIELD-STATUS-136] END
// FN-940513
function requiredMark(){return '<span class="required-mark" tabindex="0" title="Campo obligatorio" aria-label="Campo obligatorio">*</span>'}
// [AUNEA-FE-CORE-STATE-020] END
