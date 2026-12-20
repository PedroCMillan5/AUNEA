// [AUNEA-FE-PERSISTENCE-SYNC-865] START — Reconciliación a tres bandas del mismo estudio entre ventanas.
// [AUNEA-FE-PERSIST-SYNC-051] START — Same-study three-way reconciliation.
// DEC-050/065: localStorage is shared, but an open editor keeps its own unsaved draft.
// Compare each edit with the last accepted state; never select an entire Engagement by timestamp.
const RECOVERY_TAB_LOCAL=['activePage','activeEngagementId','uiMode','returnTo','selectedCompanyId','selectedContactId','companyTab','companySearch','companyFilters','contactSearch','contactFilters','interactionFilters','opportunityFilters','companyInspectorTab','backendOnline','crmTab'];
const recoveryClone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
const recoverySame=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
/* Stable visual-data fingerprint for incoming storage events. Saving in the second
   window can update audit/recovery metadata without changing the mapped process.
   In that case keep the existing SVG, scroll position, and modal DOM intact. */
// FN-940811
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
// FN-940812
function recoveryShared(x){
  const result=recoveryClone(x);
  for(const k of [...RECOVERY_TAB_LOCAL,'dirty','audit','recoveryMeta'])delete result[k];
  // A selected process layer is per-window navigation, not a shared business edit.
  (result.engagements||[]).forEach(e=>{delete e.processTab});
  return result;
}
// FN-940813
function recoveryIds(x){
  return Array.isArray(x)&&x.every(v=>v&&typeof v==='object'&&!Array.isArray(v)&&typeof v.id==='string')}
// FN-940814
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
// FN-940815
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
// FN-940816
function recoveryModalOpen(){return typeof isProcessEditorWindow==='function'&&isProcessEditorWindow()&&!!document.querySelector('#modalRoot .modal')}
// FN-940817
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
// FN-940818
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
// [AUNEA-FE-PERSISTENCE-SYNC-865] END
