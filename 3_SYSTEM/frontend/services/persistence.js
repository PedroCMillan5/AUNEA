// [AUNEA-FE-PERSIST-050] START — Persistencia y recuperación
// PURPOSE: Recover AUNEA Internal state after close/reopen and provide explicit JSON backup/restore without mixing QA/UAT responsibilities.
// SOURCE: REQ-CRM-002; REQ-ENG-001; DEC-040/042/043.
// INPUTS: shared application state and canonical schema metadata.
// OUTPUTS: recovery snapshot and JSON backup/restore.
// SIDE_EFFECTS: localStorage recovery snapshot; optional JSON download/upload.
// CHANGE_RISK: HIGH.
const RECOVERY_FORMAT_VERSION='AUNEA_INTERNAL_STATE_V1';
const LEGACY_RECOVERY_FORMAT_VERSION='AUNEA_INTERNAL_V1';
function normalizeRecoveredState(raw){
  const base=blankState(),out={...base,...(raw||{})};
  ['companies','contacts','opportunities','engagements','projects','audit'].forEach(k=>{if(!Array.isArray(out[k]))out[k]=[]});
  out.engagements.forEach(e=>{
    e.answers=e.answers||{};e.answerDetails=e.answerDetails||{};
    e.processSteps=Array.isArray(e.processSteps)?e.processSteps:[];
    e.frictions=Array.isArray(e.frictions)?e.frictions:[];
    e.risks=Array.isArray(e.risks)?e.risks:[];
    e.economicInputs=Array.isArray(e.economicInputs)?e.economicInputs:[];
    e.scenarioResults=Array.isArray(e.scenarioResults)?e.scenarioResults:[];
  });
  return out;
}
// [AUNEA-FE-PERSIST-SYNC-051] START — Same-study three-way reconciliation.
// DEC-050/065: localStorage is shared, but an open editor keeps its own unsaved draft.
// Compare each edit with the last accepted state; never select an entire Engagement by timestamp.
const RECOVERY_TAB_LOCAL=['activePage','activeEngagementId','uiMode','returnTo','selectedCompanyId','selectedContactId','companyTab','companySearch','companyFilters','contactSearch','contactFilters','interactionFilters','opportunityFilters','companyInspectorTab','backendOnline','crmTab'];
const recoveryClone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
const recoverySame=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
/* Stable visual-data fingerprint for incoming storage events. Saving in the second
   window can update audit/recovery metadata without changing the mapped process.
   In that case keep the existing SVG, scroll position, and modal DOM intact. */
function recoveryVisibleFingerprint(snapshot,activeId,activePage){
  if(activePage==='proceso'&&activeId){
    const e=recoveryClone((snapshot?.engagements||[]).find(x=>x.id===activeId)||null);
    if(e){delete e.updatedAt;delete e.processTab}
    const company=recoveryClone((snapshot?.companies||[]).find(x=>x.id===e?.companyId)||null);
    return JSON.stringify({e,company});
  }
  const v=recoveryShared(snapshot);
  for(const e of v.engagements||[])delete e.updatedAt;
  return JSON.stringify(v);
}

let __auneaSyncedState=null,__auneaConflictNotified=false;
function recoveryShared(x){
  const result=recoveryClone(x);
  for(const k of [...RECOVERY_TAB_LOCAL,'dirty','audit','recoveryMeta'])delete result[k];
  // A selected process layer is per-window navigation, not a shared business edit.
  (result.engagements||[]).forEach(e=>{delete e.processTab});
  return result;
}
function recoveryIds(x){return Array.isArray(x)&&x.every(v=>v&&typeof v==='object'&&!Array.isArray(v)&&typeof v.id==='string')}
function preserveMissingProcessSteps(incoming,baseline){
  if(!incoming||!baseline)return incoming;
  const baseByEng=new Map((baseline.engagements||[]).map(e=>[e.id,e]));
  (incoming.engagements||[]).forEach(e=>{
    const b=baseByEng.get(e.id);if(!b)return;
    const current=Array.isArray(e.processSteps)?e.processSteps:[];
    const seen=new Set(current.map(s=>s?.id).filter(Boolean));
    const missing=(b.processSteps||[]).filter(s=>s?.id&&!seen.has(s.id));
    if(missing.length)e.processSteps=[...current,...recoveryClone(missing)];
  });
  return incoming;
}
function recoveryReconcile(base,local,remote,path,conflicts){
  if(recoverySame(local,remote))return recoveryClone(local);
  if(recoverySame(local,base))return recoveryClone(remote);
  if(recoverySame(remote,base))return recoveryClone(local);
  if(recoveryIds(base)&&recoveryIds(local)&&recoveryIds(remote)){
    const byId=x=>new Map(x.map(v=>[v.id,v]));
    const [b,l,r]=[base,local,remote].map(byId);
    return [...new Set([...r.keys(),...l.keys(),...b.keys()])]
      .map(id=>recoveryReconcile(b.get(id),l.get(id),r.get(id),path+'/'+id,conflicts))
      .filter(v=>v!==undefined);
  }
  if([base,local,remote].every(v=>v===undefined||(v!==null&&typeof v==='object'&&!Array.isArray(v)))){
    const value={};
    for(const k of new Set([...Object.keys(base||{}),...Object.keys(local||{}),...Object.keys(remote||{})])){
      const next=recoveryReconcile(base?.[k],local?.[k],remote?.[k],path+'/'+k,conflicts);
      if(next!==undefined)value[k]=next;
    }
    return value;
  }
  // A timestamp is metadata, never grounds for dropping a business edit.
  if(path.endsWith('/updatedAt'))return recoveryClone(remote);
  conflicts.push(path);
  return recoveryClone(local);
}
function recoveryModalOpen(){return typeof isProcessEditorWindow==='function'&&isProcessEditorWindow()&&!!document.querySelector('#modalRoot .modal')}
function reconcileRecoveryWithDisk(){
  const disk=localStorage.getItem(STORAGE_KEY);
  const remote=disk?preserveMissingProcessSteps(normalizeRecoveredState(JSON.parse(disk)),__auneaSyncedState):recoveryClone(__auneaSyncedState);
  const conflicts=[];
  const shared=recoveryReconcile(recoveryShared(__auneaSyncedState),recoveryShared(state),recoveryShared(remote),'',conflicts);
  if(conflicts.length)return {conflicts};
  const merged={...remote,...shared};
  for(const key of RECOVERY_TAB_LOCAL)merged[key]=state[key];
  for(const e of merged.engagements||[]){
    const local=(state.engagements||[]).find(x=>x.id===e.id);
    if(local&&local.processTab)e.processTab=local.processTab;
  }
  merged.audit=[...new Map([...(remote.audit||[]),...(state.audit||[])].map(x=>[x.ts+'|'+x.message,x])).values()].slice(-250);
  return {merged,conflicts};
}
// The storage listener never replaces a draft under an open modal; its save reconciles it
// against the latest disk state before the shared and client-safe projections are published.
// An explicit, validated ProcessStep commit may persist while its own modal remains open.
// Autosave/storage reconciliation still cannot replace an unfinished draft.
function persistRecoverySnapshot(reason='recovery',options={}){
  if(typeof isClientDisplay==='function'&&isClientDisplay())return false;
  if(recoveryModalOpen()&&options?.allowStepCommit!==true)return false;
  try{
    const result=reconcileRecoveryWithDisk();
    if(result.conflicts.length){
      if(!__auneaConflictNotified){
        __auneaConflictNotified=true;
        toast('Dos ventanas han modificado el mismo dato. No se ha sobrescrito ningún cambio; revisa ambos formularios.');
      }
      return false;
    }
    __auneaConflictNotified=false;
    const next=result.merged;
    next.dirty=false;
    next.recoveryMeta={format:RECOVERY_FORMAT_VERSION,productVersion:typeof AUNEA_PRODUCT_VERSION!=='undefined'?AUNEA_PRODUCT_VERSION:null,schemaVersion:typeof STORAGE_SCHEMA_VERSION!=='undefined'?STORAGE_SCHEMA_VERSION:null,diagnosticSchema:schema?.version||'1.1',savedAt:now(),reason};
    localStorage.setItem(STORAGE_KEY,JSON.stringify(next));
    state=next;
    __auneaSyncedState=recoveryClone(state);
    // A results window must not keep displaying a superseded review.
    if(typeof RESULTS_DISPLAY_KEY!=='undefined'&&typeof approvedOutputReview==='function'){
      const published=localStorage.getItem(RESULTS_DISPLAY_KEY);
      if(published){
        let ref;
        try{ref=JSON.parse(published)?.reviewId}catch{ref=null}
        const owner=ref&&state.engagements.find(e=>e.outputReviews?.some(r=>r.id===ref));
        const active=owner&&approvedOutputReview(owner);
        if(!active||active.id!==ref||JSON.stringify(active.publishedView)!==published)
          localStorage.removeItem(RESULTS_DISPLAY_KEY);
      }
    }
    if(typeof studySync!=='undefined')studySync.saved();
    if(typeof publishSessionSnapshot==='function')publishSessionSnapshot(currentEng());
    updateHeader();
    return true;
  }catch(err){state.dirty=true;saveStateFailure=true;console.error('AUNEA_RECOVERY_WRITE_ERROR',err);return false}
}
let __auneaRecoveryTimer=null;
const __auneaMarkDirtyPersistBase=markDirty;
markDirty=function(reason){
  __auneaMarkDirtyPersistBase(reason);
  clearTimeout(__auneaRecoveryTimer);
  __auneaRecoveryTimer=setTimeout(()=>persistRecoverySnapshot('autosave'),350);
};
const __auneaSaveStatePersistBase=saveState;
saveState=function(reason='Guardado manual'){
  if(!persistRecoverySnapshot(reason))return false;
  const result=__auneaSaveStatePersistBase(reason);
  __auneaSyncedState=recoveryClone(state);
  return result;
};
window.addEventListener('beforeunload',()=>persistRecoverySnapshot('beforeunload'));
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')persistRecoverySnapshot('visibility-hidden')});
window.addEventListener('storage',ev=>{
  if(ev.key!==STORAGE_KEY||!ev.newValue||isClientDisplay())return;
  try{
    // Do not replace a modal's captured Engagement object, or redraw an unsaved form.
    // Reconcile the complete incoming state during the following explicit/autosave write.
    if(recoveryModalOpen()||state.dirty)return;
    const latest=localStorage.getItem(STORAGE_KEY);
    if(latest&&latest!==ev.newValue)return; // A queued older storage event is not current state.
    const incoming=preserveMissingProcessSteps(normalizeRecoveredState(JSON.parse(ev.newValue)),__auneaSyncedState);
    const localUi=Object.fromEntries(RECOVERY_TAB_LOCAL.map(k=>[k,state[k]]));
    const flowCanvas=document.querySelector('.flow-canvas');
    const processMain=document.querySelector('.client-process-main');
    const viewport=flowCanvas?{
      left:flowCanvas.scrollLeft,
      top:flowCanvas.scrollTop,
      mainTop:processMain?.scrollTop||0
    }:null;
    // Metadata-only saves from the other tab must not reconstruct the AS-IS map.
    // Compare only shared business data; navigation, audit and autosave timestamps
    // remain local or are not graph changes.
    const sharedBefore=recoveryVisibleFingerprint(state,state.activeEngagementId,state.activePage);
    const sharedAfter=recoveryVisibleFingerprint(incoming,state.activeEngagementId,state.activePage);
    // Store the actual accepted remote baseline before applying per-window navigation.
    __auneaSyncedState=recoveryClone(incoming);
    const selectedEngagement=(state.engagements||[]).find(e=>e.id===state.activeEngagementId);
    const localProcessTab=selectedEngagement?.processTab;
    state={...incoming,...localUi};
    const incomingActive=(state.engagements||[]).find(e=>e.id===state.activeEngagementId);
    if(incomingActive&&localProcessTab)incomingActive.processTab=localProcessTab;
    if(isProcessEditorWindow())state.activePage='proceso';
    if(sharedBefore===sharedAfter){updateHeader();return}
    render();
    const restoreViewport=()=>{
      const next=document.querySelector('.flow-canvas');
      const nextMain=document.querySelector('.client-process-main');
      if(next){next.scrollLeft=viewport.left;next.scrollTop=viewport.top}
      if(nextMain)nextMain.scrollTop=viewport.mainTop;
    };
    if(viewport){
      if(typeof requestAnimationFrame==='function')
        requestAnimationFrame(()=>requestAnimationFrame(restoreViewport));
      else restoreViewport();
    }
  }catch(err){console.error('AUNEA_CROSS_TAB_SYNC_ERROR',err)}
});
// [AUNEA-FE-PERSIST-SYNC-051] END
// [AUNEA-FE-RECOVERY-COPY-603] START — Cifrado y recuperación entre navegadores
// PURPOSE: conservar versiones y referencias sin sustituir el CRM operativo.
// SOURCE: DEC-041/055, Phase 1. INPUTS: estado local conciliado o archivo de recuperación.
// OUTPUTS: localizador y clave solo en el archivo descargado. SIDE_EFFECTS: HTTP y almacenamiento local.
// CHANGE_RISK: HIGH.
const recoveryCollections=['companies','contacts','interactions','opportunities','engagements','projects','audit'];
function recoveryCopyPanel(){
  return section('Recuperación entre navegadores',
    'La copia manual incluye todos los estudios y registros de este navegador. Se cifra antes de guardarse en el servidor conectado.',
    '<p>Conserva el archivo de clave en privado. Para recuperar la copia, abre una consola vacía conectada al mismo servidor y selecciona el archivo. Los cambios posteriores requieren otra copia.</p>'+
    '<button class="btn" id="createRecoveryCopy">Guardar copia cifrada y descargar clave</button> '+
    '<button class="btn" id="loadRecoveryCopy">Recuperar con archivo de clave</button>'+
    '<p id="recoveryCopyStatus" role="status" aria-live="polite"></p>');
}
function recoveryEndpoint(){
  if(isClientDisplay()||!state.backendOnline)throw Error('Conecta el servidor desde la consola interna.');
  if(!globalThis.crypto?.subtle)throw Error('Abre la consola mediante HTTPS o localhost para poder cifrar.');
  return state.backendUrl+'/v1/recovery/copies';
}
async function createRecoveryCopy(){
  const url=recoveryEndpoint();
  if(!persistRecoverySnapshot('Copia cifrada'))throw Error('No se pudo conciliar el guardado local. Revisa las otras ventanas.');
  const records=Object.fromEntries(recoveryCollections.map(k=>[k,state[k]]));
  const data=JSON.stringify({schema:STORAGE_SCHEMA_VERSION,activeEngagementId:state.activeEngagementId,records});
  const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(data));
  const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/octet-stream'},
    body:new Blob([iv,encrypted]),redirect:'error'});
  if(!response.ok)throw Error('No se pudo guardar la copia en el servidor. Se conserva el estado local.');
  const {locator}=await response.json();
  if(!/^[a-f0-9]{64}$/.test(locator))throw Error('El servidor no confirmó el guardado de la copia.');
  const keyData=await crypto.subtle.exportKey('raw',key);
  const ticket={format:'AUNEA-AES-GCM-1',locator,key:Array.from(new Uint8Array(keyData))};
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify(ticket)],{type:'application/json'}));
  link.download='AUNEA_clave_'+new Date().toISOString().replace(/[:.]/g,'-')+'.auneakey';
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  return 'Copia guardada. Comprueba que has descargado la clave antes de cerrar esta ventana.';
}
function requireEmptyWorkspace(){
  const disk=JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}');
  if(state.dirty||recoveryCollections.some(k=>k!=='audit'&&(state[k]?.length||disk[k]?.length)))
    throw Error('Hay datos locales. Abre un perfil de navegador vacío para recuperar la copia sin sobrescribirlos.');
}
async function loadRecoveryCopy(file){
  const url=recoveryEndpoint();
  requireEmptyWorkspace();
  const ticket=JSON.parse(await file.text());
  if(ticket.format!=='AUNEA-AES-GCM-1'||!/^[a-f0-9]{64}$/.test(ticket.locator)||
     !Array.isArray(ticket.key)||ticket.key.length!==32)throw Error('Archivo de clave incorrecto.');
  const response=await fetch(url+'/'+ticket.locator,{cache:'no-store',redirect:'error'});
  if(!response.ok)throw Error('No se encontró esta copia. Comprueba el servidor conectado.');
  const bytes=new Uint8Array(await response.arrayBuffer());
  const key=await crypto.subtle.importKey('raw',new Uint8Array(ticket.key),'AES-GCM',false,['decrypt']);
  let copy;
  try{
    const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12));
    copy=JSON.parse(new TextDecoder().decode(clear));
  }catch{throw Error('No se pudo validar la copia con esta clave. Se conservan los datos locales.')}
  if(copy.schema!==STORAGE_SCHEMA_VERSION||!recoveryCollections.every(k=>Array.isArray(copy.records?.[k])))
    throw Error('La versión de la copia no es compatible con esta consola.');
  if(url!==recoveryEndpoint())throw Error('Cambió el servidor conectado. Vuelve a seleccionar la clave.');
  requireEmptyWorkspace();
  const next=normalizeRecoveredState({...state,activeEngagementId:copy.activeEngagementId,dirty:false,
    ...Object.fromEntries(recoveryCollections.map(k=>[k,copy.records[k]]))});
  // Write before exposing the restored state. A quota error must leave memory intact.
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify(next))}
  catch{throw Error('No hay espacio local suficiente para recuperar esta copia.')}
  clearTimeout(__auneaRecoveryTimer);
  if(typeof studySync!=='undefined')studySync.detach(next);
  state=next;__auneaSyncedState=recoveryClone(next);
  render();
  return 'Copia recuperada. Estudios recuperados · '+state.engagements.length;
}
function bindRecoveryCopy(){
  const create=document.getElementById('createRecoveryCopy'),load=document.getElementById('loadRecoveryCopy');
  if(!create||!load)return;
  async function perform(task){
    create.disabled=load.disabled=true;
    let message;
    try{message=await task()}
    catch(err){message=err instanceof SyntaxError?'El archivo de clave no es válido.':
      err instanceof TypeError?'No se pudo completar la operación. Comprueba el servidor.':err.message}
    finally{create.disabled=load.disabled=false}
    const status=document.getElementById('recoveryCopyStatus');
    if(status)status.textContent=message;
    else toast(message);
  }
  create.onclick=()=>perform(createRecoveryCopy);
  load.onclick=()=>{
    const input=document.createElement('input');input.type='file';input.accept='.auneakey';
    input.onchange=()=>{if(input.files?.[0])perform(()=>loadRecoveryCopy(input.files[0]))};
    input.click();
  };
}
// [AUNEA-FE-RECOVERY-COPY-603] END

function exportStateBackup(){
  if(!persistRecoverySnapshot('backup'))return;
  const payload={format:RECOVERY_FORMAT_VERSION,productVersion:typeof AUNEA_PRODUCT_VERSION!=='undefined'?AUNEA_PRODUCT_VERSION:null,exportedAt:now(),schemaSource:schema?.source||null,state};
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=`AUNEA_Internal_Backup_${new Date().toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),500);audit('Backup JSON exportado')
}
function importStateBackup(){
  const inp=document.createElement('input');inp.type='file';inp.accept='.json,application/json';
  inp.onchange=async()=>{
    const file=inp.files?.[0];if(!file)return;
    try{
      const parsed=JSON.parse(await file.text()),raw=parsed.state||parsed;
      if(parsed.format&&![RECOVERY_FORMAT_VERSION,LEGACY_RECOVERY_FORMAT_VERSION].includes(parsed.format))throw new Error('Formato de backup no reconocido');
      const recovered=normalizeRecoveredState(raw);
      if(!confirm(`Restaurar backup con ${recovered.companies.length} empresas y ${recovered.engagements.length} estudios?`))return;
      if(typeof studySync!=='undefined')studySync.detach(recovered);
      state=recovered;__auneaSyncedState=recoveryClone(normalizeRecoveredState(JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}')));if(!persistRecoverySnapshot('import'))return;audit('Backup JSON restaurado');render();toast('Backup restaurado correctamente.');
    }catch(err){toast('No se pudo restaurar el backup: '+err.message)}
  };
  inp.click()
}
state=normalizeRecoveredState(state);
__auneaSyncedState=recoveryClone(state);
// Opening a second window reads existing storage; it must not republish a stale copy.
// [AUNEA-FE-PERSIST-050] END
