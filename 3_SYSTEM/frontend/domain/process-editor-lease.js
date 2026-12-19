// [AUNEA-FE-ASIS-CLIENT-EDITOR-074] START — Independent synchronized client-first editor + single-writer lease.
// PURPOSE: Open the consultant-owned client-first editor in a separate tab over the same Engagement, keep
//          Console and editor synchronized through the existing persistence layer, and prevent simultaneous
//          AS-IS edits from Console while that editor is alive.
// SOURCE: DEC-050/063; Master Index frontend contract; explicit UAT feedback 2026-10-01.
// INPUTS: current Engagement, localStorage lease, #process-editor window.
// OUTPUTS: one editable AS-IS surface at a time; Console remains readable but locked for AS-IS mutation.
// SIDE_EFFECTS: localStorage ephemeral lease, popup/tab lifecycle, DOM lock state.
// CHANGE_RISK: HIGH.
const PROCESS_EDITOR_LEASE_KEY='aunea_process_editor_lease_v1';
const PROCESS_EDITOR_LEASE_MS=6500;
let __auneaProcessEditorWindow=null,__auneaProcessEditorHeartbeat=null,__auneaProcessEditorMonitor=null;

// FN-940144
function readProcessEditorLease(){
  try{
    const raw=localStorage.getItem(PROCESS_EDITOR_LEASE_KEY);if(!raw)return null;
    const lease=JSON.parse(raw);
    if(!lease?.engagementId||!lease?.token||Number(lease.expiresAt)<=Date.now())return null;
    return lease;
  }catch(_err){return null}
}
// FN-940143
function writeProcessEditorLease(engagementId,token){
  const lease={engagementId,token,expiresAt:Date.now()+PROCESS_EDITOR_LEASE_MS};
  try{localStorage.setItem(PROCESS_EDITOR_LEASE_KEY,JSON.stringify(lease))}catch(_err){}
  return lease;
}
// FN-940142
function processEditorToken(){
  const q=new URLSearchParams(location.search);
  return q.get('editorToken')||'';
}
// FN-940141
function isAsisConsoleLocked(e=currentEng()){
  if(!e||(typeof isProcessEditorWindow==='function'&&isProcessEditorWindow()))return false;
  return readProcessEditorLease()?.engagementId===e.id;
}
// FN-940140
function guardAsisMutation(){
  if(!isAsisConsoleLocked())return false;
  toast('La Vista con cliente está abierta. Edita el AS-IS desde esa pestaña.');
  return true;
}
// FN-940139
function asisConsoleLockNotice(){
  return isAsisConsoleLocked()?'<div class="notice info asis-editor-lock-notice"><b>Vista con cliente abierta</b><p>La edición del mapa, fricciones, riesgos e impacto está bloqueada en esta consola. Realiza los cambios en la pestaña del cliente; aquí se sincronizarán automáticamente.</p></div>':'';
}
// FN-940138
function applyAsisConsoleEditLock(){
  if(typeof document==='undefined')return;
  const locked=isAsisConsoleLocked();
  document.body.classList.toggle('asis-console-locked',locked);
  const selectors=['#addStep','#addMultipleSteps','#addStepTemplate','#useProcessTemplate','#addFriction','#addRisk','#addEconomic','#confirmAsIs','[data-confirm-process-layer]','[data-edit-step]','[data-delete-step]','[data-move-step-up]','[data-move-step-down]','[data-add-friction-step]','[data-add-risk-step]','[data-add-economic-step]','[data-edit-friction]','[data-delete-friction]','[data-edit-risk-index]','[data-delete-risk-index]','[data-edit-economic-index]','[data-delete-economic-index]','[data-graph-edit-route]','[data-add-after]'];
  document.querySelectorAll(selectors.join(',')).forEach(el=>{
    if(locked){
      if(el.dataset.asisPreviousDisabled===undefined)el.dataset.asisPreviousDisabled=el.disabled?'1':'0';
      el.disabled=true;el.setAttribute('aria-disabled','true');el.title='Edita desde la Vista con cliente abierta';
    }else if(el.dataset.asisPreviousDisabled!==undefined){
      el.disabled=el.dataset.asisPreviousDisabled==='1';delete el.dataset.asisPreviousDisabled;el.removeAttribute('aria-disabled');el.removeAttribute('title');
    }
  });
}
// FN-940137
function releaseProcessEditorLease(token=processEditorToken()){
  const lease=readProcessEditorLease();
  if(!lease||!token||lease.token!==token)return;
  try{localStorage.removeItem(PROCESS_EDITOR_LEASE_KEY)}catch(_err){}
}
// FN-940136
function startProcessEditorLease(){
  if(!isProcessEditorWindow())return;
  const e=currentEng(),token=processEditorToken();if(!e||!token)return;
  writeProcessEditorLease(e.id,token);
  clearInterval(__auneaProcessEditorHeartbeat);
  __auneaProcessEditorHeartbeat=setInterval(()=>writeProcessEditorLease(e.id,token),2000);
  const release=()=>releaseProcessEditorLease(token);
  window.addEventListener('beforeunload',release,{once:true});
  window.addEventListener('pagehide',release,{once:true});
}
// FN-940135
function startProcessEditorLeaseMonitor(){
  if(typeof window==='undefined'||__auneaProcessEditorMonitor)return;
  let lastLocked=isAsisConsoleLocked();
  const refresh=()=>{
    const locked=isAsisConsoleLocked(),asisPage=['proceso','pasos','fricciones','riesgos','impacto'].includes(state.activePage);
    if(locked!==lastLocked&&asisPage){lastLocked=locked;render();return}
    lastLocked=locked;
    if(typeof applyAsisConsoleEditLock==='function')applyAsisConsoleEditLock();
  };
  __auneaProcessEditorMonitor=setInterval(refresh,1800);
  window.addEventListener('storage',ev=>{if(ev.key===PROCESS_EDITOR_LEASE_KEY)refresh()});
}
// FN-940134
function openProcessEditorWindow(){
  const e=currentEng();if(!e)return;
  if(typeof persistRecoverySnapshot==='function'&&!persistRecoverySnapshot('abrir vista con cliente'))return toast('Guarda o resuelve el cambio pendiente antes de abrir la Vista con cliente.');
  const current=readProcessEditorLease(),token=current?.engagementId===e.id?current.token:id('EDITOR');
  const url=new URL(location.href);url.hash='process-editor';url.searchParams.set('engagement',e.id);url.searchParams.set('editorToken',token);
  const name='aunea_process_editor_'+String(e.id).replace(/[^a-zA-Z0-9_-]/g,'_');
  const w=__auneaProcessEditorWindow&&!__auneaProcessEditorWindow.closed?__auneaProcessEditorWindow:window.open('',name);
  if(!w)return toast('El navegador ha bloqueado la pestaña. Permite ventanas emergentes para abrir la Vista con cliente.');
  __auneaProcessEditorWindow=w;
  writeProcessEditorLease(e.id,token);
  try{
    const same=w.location.hash==='#process-editor'&&new URLSearchParams(w.location.search).get('engagement')===e.id;
    if(!same)w.location.replace(url.toString());
  }catch(_err){w.location.replace(url.toString())}
  w.focus();
  render();
}
// FN-940133
function closeProcessEditorWindow(){
  if(!isProcessEditorWindow())return;
  releaseProcessEditorLease();
  window.close();
}
// [AUNEA-FE-ASIS-CLIENT-EDITOR-074] END
