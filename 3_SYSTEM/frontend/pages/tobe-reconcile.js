// [AUNEA-FE-TOBE-RECONCILE-761] START
// PURPOSE: Reconciliar el borrador con la versión de origen
// SOURCE: DEC-034/050/052/055
// INPUTS: Estado del estudio y selección actual
// OUTPUTS: Proyección de la vista o validación
// SIDE_EFFECTS: Estado de sesión según la acción
// CHANGE_RISK: HIGH
// [AUNEA-FE-PG11-SOURCE-RECONCILE-466] START
// SOURCE: PG11 CANONICAL, DEC-050/055/075. Preserve AS-IS and prior DRAFT;
// migrate matched activities only, require renewed human choice for changed steps.
// FN-940101
function tobeReconcileSource(e){
  const old=latestTobe(e),from=old&&tobeProposalSnapshot(e,old),to=confirmedSnapshot(e);
  if(!old||!from||!to)throw Error('El AS-IS anterior o el borrador no está disponible.');
  if(tobeAsisCompatibility(e,old).compatible)throw Error('El origen ya es compatible.');
  const oldSteps=new Map((from.processSteps||[]).filter(x=>x.status!=='SUPERSEDED')
    .map(x=>[String(x.id),x]));
  const current=(to.processSteps||[]).filter(x=>x.status!=='SUPERSEDED');
  const ids=new Set(current.map(x=>String(x.id)));
  const unchanged=new Set(current.filter(x=>oldSteps.has(String(x.id))&&
    tobeSnapshotContentSignature({processSteps:[x]})===
    tobeSnapshotContentSignature({processSteps:[oldSteps.get(String(x.id))]}))
    .map(x=>String(x.id)));
  const oldItems=new Map((old.items||[]).map(x=>[String(x.sourceStepId),x]));
  const oldFlow=tobeFlowOwner(e,old),oldAdded=tobeAddedSteps(old);
  const h=tobeHistory(e),count=h.length,draft=createTobeDraft(e);
  if(!draft)throw Error('No se ha podido crear la nueva versión.');
  try{
    const review=new Set(),kept=[];
    draft.items=draft.items.map(item=>{
      const id=String(item.sourceStepId),prior=oldItems.get(id);
      if(!prior){review.add(id);return item;}
      kept.push(id);
      const cloned={...JSON.parse(JSON.stringify(prior)),id:item.id,
        sourceStepId:item.sourceStepId,sourceStepName:item.sourceStepName};
      if(!unchanged.has(id)){cloned.transformation='';review.add(id);}
      return cloned;
    });
    const aliases=new Map(),flow=draft.flow;
    oldAdded.forEach((x,i)=>{
      if(!ids.has(String(x.sourceStepId)))return;
      const id='TOBE-ADD-'+draft.version+'-M'+(i+1);
      aliases.set(String(x.id),id);
      const added={...JSON.parse(JSON.stringify(x)),id};
      if(!unchanged.has(String(x.sourceStepId))){added.transformation='';review.add(id);}
      flow.addedSteps.push(added);
    });
    const allowed=new Set([...ids,...flow.addedSteps.map(x=>String(x.id))]);
    const convert=x=>aliases.get(String(x))||String(x||'__PENDING__');
    const dest=x=>{const id=convert(x);return allowed.has(id)||id==='__END__'?id:'__PENDING__';};
    for(const [key,route] of Object.entries(oldFlow.routes||{})){
      const added=oldAdded.find(x=>String(x.id)===key),sourceId=String(added?.sourceStepId||key),
        mapped=convert(key);
      if(!allowed.has(mapped)||!unchanged.has(sourceId))continue;
      flow.routes[mapped]={normal:dest(route.normal),exception:route.exception?dest(route.exception):''};
      if(Object.values(flow.routes[mapped]).includes('__PENDING__'))review.add(mapped);
    }
    if(allowed.has(convert(oldFlow.startStepId)))flow.startStepId=convert(oldFlow.startStepId);
    for(const [key,value] of Object.entries(oldFlow.decisionCriteria||{})){
      const added=oldAdded.find(x=>String(x.id)===key),id=convert(key);
      if(allowed.has(id)&&unchanged.has(String(added?.sourceStepId||key)))
        flow.decisionCriteria[id]=value;
    }
    for(const [key,value] of Object.entries(oldFlow.positions||{})){
      const id=convert(key);if(allowed.has(id))flow.positions[id]=JSON.parse(JSON.stringify(value));
    }
    draft.sourceReconciliation={fromVersion:old.version,fromAsis:from.version,toAsis:to.version,
      reviewStepIds:[...review],retainedStepIds:kept,
      omittedOriginals:(old.items||[]).filter(x=>!ids.has(String(x.sourceStepId)))
        .map(x=>String(x.sourceStepId)),
      omittedAdditions:oldAdded.filter(x=>!ids.has(String(x.sourceStepId)))
        .map(x=>String(x.id))};
    markDirty('Conciliación AS-IS v'+from.version+' a v'+to.version+
      ' con '+review.size+' revisiones pendientes');
    return draft;
  }catch(error){h.splice(count);throw error;}
}
// [AUNEA-FE-PG11-SOURCE-RECONCILE-466] END
// FN-940100
function createNextTobeVersion(e){
  const previous=latestTobe(e),snap=confirmedSnapshot(e);
  if(!previous||previous.status==='DRAFT'||!snap||previous.sourceSnapshotVersion!==snap.version)return false;
  const h=tobeHistory(e),version=h.length+1;
  const items=previous.items.map((it,i)=>({...JSON.parse(JSON.stringify(it)),id:'TOBE-'+version+'-'+(i+1)}));
  h.push({version,status:'DRAFT',sourceSnapshotVersion:snap.version,createdAt:now(),
    updatedAt:now(),items,flow:JSON.parse(JSON.stringify(tobeFlowOwner(e,previous)))});
  __auneaTobeSelection={engagementId:'',version:0,stepId:''};
  markDirty('Nueva versión TO-BE '+version+' desde versión revisada '+previous.version);
  return true;
}
// [AUNEA-FE-TOBE-RECONCILE-761] END
