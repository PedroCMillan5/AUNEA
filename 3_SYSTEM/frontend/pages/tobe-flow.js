// [AUNEA-FE-PG11-FUTURE-FLOW-228] START — version-owned future routing overlay.
// SOURCE: Simulator CANONICAL PG11/PG12; DEC-050/052/055.
// The AS-IS snapshot remains immutable. Added steps are linked to an existing AS-IS
// step, stored only within this TO-BE version, and cannot be auto-approved.
// No new DF question, pricing assumption, or deterministic engine calculation.
// [AUNEA-FE-PG11-ASIS-VERSION-465] START
// SOURCE: DEC-041/050/075, Simulator CANONICAL PG11.
// PURPOSE: Resolve an immutable version-pinned source and distinguish an
// equivalent PG09 re-seal from a genuinely changed confirmed AS-IS.
// INPUT: Engagement snapshot history, TO-BE version. OUTPUT: compatibility.
// SIDE EFFECTS: none. CHANGE RISK: HIGH; no automatic source reassignment.
// FN-940733
function tobeSnapshotVersionSame(a,b){
  return a!=null&&b!=null&&String(a).trim()!==''&&
    String(a).trim()===String(b).trim();
}
// FN-940734
function tobeProposalSnapshot(e,p){
  if(p?.sourceSnapshotVersion==null)return null;
  const pinned=(e?.confirmedSnapshots||[]).find(s=>
    tobeSnapshotVersionSame(s?.version,p.sourceSnapshotVersion));
  if(pinned)return pinned;
  // Legacy/test engagements without an array may expose the exact same
  // sealed version through the authoritative closure accessor. Never
  // substitute a newer snapshot for a pinned historical source.
  const current=typeof confirmedSnapshot==='function'?confirmedSnapshot(e):null;
  return current&&tobeSnapshotVersionSame(current.version,p.sourceSnapshotVersion)?
    current:null;
}
// FN-940735
function tobeSnapshotContentSignature(snapshot){
  const stable=value=>{
    if(Array.isArray(value))return value.map(stable);
    if(value&&typeof value==='object')return Object.fromEntries(
      Object.keys(value).sort().map(k=>[k,stable(value[k])]));
    return value;
  };
  const content=Object.fromEntries(Object.keys(snapshot||{}).filter(k=>
    !['version','sealedAt','asIsConfirmedAt'].includes(k)).map(k=>[k,snapshot[k]]));
  return JSON.stringify(stable(content));
}
// FN-940736
function tobeAsisCompatibility(e,p){
  if(!e||!p)return {compatible:false,message:'No existe un borrador TO-BE vigente.'};
  const source=tobeProposalSnapshot(e,p);
  if(!source)return {compatible:false,message:'No se encuentra el AS-IS v'+
    String(p.sourceSnapshotVersion??'?')+' que originó este borrador. No se modifica el TO-BE.'};
  const current=typeof confirmedSnapshot==='function'?confirmedSnapshot(e):null;
  if(!current)return {compatible:false,message:'El AS-IS ya no está confirmado en PG09. '+
    'No se puede aplicar una intervención hasta recuperar una confirmación válida.'};
  if(tobeSnapshotVersionSame(source.version,current.version))
    return {compatible:true,source,current,equivalent:false};
  if(tobeSnapshotContentSignature(source)===tobeSnapshotContentSignature(current))
    return {compatible:true,source,current,equivalent:true};
  return {compatible:false,source,current,message:'El borrador TO-BE utiliza el AS-IS v'+
    String(source.version)+', pero la última confirmación es v'+String(current.version)+
    ' y contiene cambios reales. No se ha aplicado nada. Revisa la nueva versión del AS-IS '+
    'antes de crear un nuevo borrador TO-BE.'};
}
// [AUNEA-FE-PG11-ASIS-VERSION-465] END
// FN-940737
function tobeProposalSourceSteps(e,p){
  return (tobeProposalSnapshot(e,p)?.processSteps||[]).filter(x=>x.status!=='SUPERSEDED');
}
// FN-940738
function tobeFlowOwner(e,p){
  const original=tobeProposalSourceSteps(e,p),branching=original.some(s=>processDecisionStep(s));
  const routes={};
  original.forEach((s,i)=>{
    const id=String(s.id);
    routes[id]={
      normal:String(s.normal_next_step||(!branching?(original[i+1]?.id||'__END__'):'__PENDING__')),
      exception:processDecisionStep(s)?String(s.exception_path?.destination_step||'__PENDING__'):''
    };
  });
  const stored=p?.flow;
  return {
    startStepId:String(stored?.startStepId||original[0]?.id||''),
    routes:{...routes,...(stored?.routes||{})},
    addedSteps:Array.isArray(stored?.addedSteps)?stored.addedSteps:[],
    decisionCriteria:stored?.decisionCriteria&&typeof stored.decisionCriteria==='object'?
      {...stored.decisionCriteria}:{},
    positions:stored?.positions&&typeof stored.positions==='object'?{...stored.positions}:{},
    mergedInto:stored?.mergedInto&&typeof stored.mergedInto==='object'?{...stored.mergedInto}:{}
  };
}
// FN-940739
function tobeMutableFlow(e,p){
  if(!p.flow)p.flow=tobeFlowOwner(e,p);
  if(!p.flow.positions)p.flow.positions={};
  if(!p.flow.decisionCriteria)p.flow.decisionCriteria={};
  return p.flow;
}
// FN-940740
function tobeAddedSteps(p,includeSuperseded=false){
  return Array.isArray(p?.flow?.addedSteps)?
    p.flow.addedSteps.filter(x=>includeSuperseded||x.status!=='SUPERSEDED'):[];
}
// FN-940741
function tobeFlowItemId(item){return String(item?.isAddition?item.id:item?.sourceStepId||'')}
// FN-940742
function tobeFlowItem(e,p,stepId){
  return [...(p?.items||[]),...tobeAddedSteps(p)].find(x=>tobeFlowItemId(x)===String(stepId))||null;
}
// FN-940743
function tobeFlowItemName(item){
  return String((item?.isAddition?item.stepName:item?.sourceStepName)||'Actividad sin nombre');
}
// [AUNEA-FE-PG11-FUTURE-PROJECTION-314] START
// Source: confirmed ProcessStep and TO-BE DRAFT (DEC-050/055).
// No second owner: derives the graph's operative attributes from p.items.
// FN-940744
function tobeFutureCatalogValue(setId,raw){
  const value=String(raw||''),opts=typeof fieldOptions==='function'?fieldOptions(setId):[];
  const found=opts.find(x=>String(x.value)===value||
    String(x.label||'').trim().toLowerCase()===value.trim().toLowerCase());
  return String(found?.value??value);
}
// FN-940745
function tobeFutureArtifacts(raw){
  if(typeof tobeArtifactValues==='function'){
    const v=tobeArtifactValues(raw);
    return [...v.resolved,...v.unknown];
  }
  return Array.isArray(raw)?[...raw]:String(raw||'').split(',').map(x=>x.trim()).filter(Boolean);
}
// FN-940746
function tobeFutureStepDetails(source,item){
  return {...(source?._details||{}),inputs:String(item._details?.inputs||''),
    outputs:String(item._details?.outputs||'')};
}
// [AUNEA-FE-PG11-FUTURE-PROJECTION-314] END
// FN-940747
function tobeFutureSteps(e,p){
  const original=tobeProposalSourceSteps(e,p),byId=new Map(original.map(x=>[String(x.id),x]));
  const f=tobeFlowOwner(e,p);
  const existing=(p?.items||[]).filter(x=>x.transformation!=='Se elimina').map(item=>{
    const source=byId.get(String(item.sourceStepId));
    if(!source)return null;
    const route=f.routes[String(source.id)]||{};
    const decision=processDecisionStep(source);
    return {...source,id:String(source.id),step_name:tobeFlowItemName(item),
      actor:tobeFutureCatalogValue('OS_ACTOR_ROLE',item.futureActor),
      tool:tobeFutureCatalogValue('OS_TOOL_CATEGORY',item.tool),
      inputs:tobeFutureArtifacts(item.inputs),outputs:tobeFutureArtifacts(item.outputs),
      _details:tobeFutureStepDetails(source,item),
      tobe_transformation:item.transformation,
      tobe_automation_ai:item.automationAi||'',
      tobe_human_supervision:item.humanSupervision||'',
      tobe_controls_risk:item.controlsRisk||'',
      tobe_decision_criterion:String(f.decisionCriteria?.[String(source.id)]||''),
      normal_next_step:String(route.normal??'__PENDING__'),
      exception_path:decision?{...(source.exception_path||{}),
        destination_step:String(route.exception??'__PENDING__')}:undefined};
  }).filter(Boolean);
  const additions=tobeAddedSteps(p).map(item=>{
    const route=f.routes[String(item.id)]||{},
      isDecision=String(item.stepType||'ST02')==='ST04';
    return {id:String(item.id),step_name:tobeFlowItemName(item),
      step_type:isDecision?'ST04':'ST02',
      actor:tobeFutureCatalogValue('OS_ACTOR_ROLE',item.futureActor),
      tool:tobeFutureCatalogValue('OS_TOOL_CATEGORY',item.tool),
      inputs:tobeFutureArtifacts(item.inputs),outputs:tobeFutureArtifacts(item.outputs),
      _details:tobeFutureStepDetails(null,item),
      tobe_transformation:item.transformation,
      tobe_automation_ai:item.automationAi||'',
      tobe_human_supervision:item.humanSupervision||'',
      tobe_controls_risk:item.controlsRisk||'',
      tobe_decision_criterion:String(f.decisionCriteria?.[String(item.id)]||''),
      normal_next_step:String(route.normal??'__PENDING__'),
      exception_path:isDecision?{destination_step:String(route.exception||'__PENDING__')}:undefined};
  });
  const steps=[...existing,...additions];
  const first=steps.findIndex(x=>String(x.id)===f.startStepId);
  if(first>0)steps.unshift(steps.splice(first,1)[0]);
  return steps;
}
// FN-940748
function tobeFlowIntegrity(e,p){
  const f=tobeFlowOwner(e,p),steps=tobeFutureSteps(e,p),ids=new Set(steps.map(x=>String(x.id))),
    originals=new Map(tobeProposalSourceSteps(e,p).map(x=>[String(x.id),x]));
  if(!ids.size)return 'El TO-BE debe tener al menos una actividad futura.';
  if(!ids.has(String(f.startStepId)))return 'El inicio del TO-BE apunta a una actividad eliminada o inexistente. Selecciona un inicio válido.';
  for(const added of tobeAddedSteps(p)){
    if(String(added.stepType||'ST02')==='ST04'&&
       !String(f.decisionCriteria?.[String(added.id)]||'').trim())
      return 'La nueva decisión '+tobeFlowItemName(added)+
        ' necesita una condición futura explícita antes de conectar las rutas SÍ/NO.';
    if(!originals.has(String(added.sourceStepId)))
      return 'La actividad añadida '+tobeFlowItemName(added)+' no tiene origen AS-IS confirmado.';
    if(!['ST02','ST04'].includes(String(added.stepType||'ST02')))
      return 'El tipo de la nueva actividad '+tobeFlowItemName(added)+' no está permitido.';
    if(!String(added.stepName||'').trim())
      return 'Asigna un nombre a la actividad añadida vinculada a '+added.sourceStepName+'.';
    if(!TOBE_TRANSFORMATIONS.includes(added.transformation))
      return 'Selecciona una transformación válida para '+tobeFlowItemName(added)+'.';
    if(!String(added.problemResolved||'').trim())
      return 'Describe el problema u oportunidad diagnosticada que justifica la actividad '+tobeFlowItemName(added)+'.';
    if(!String(added.futureActor||'').trim())
      return 'Indica responsable futuro de '+tobeFlowItemName(added)+'.';
    if(tobeTimeNeedsSource(added))
      return 'El tiempo futuro de '+tobeFlowItemName(added)+' requiere un supuesto explícito.';
  }
  const outgoing=new Map();
  for(const s of steps){
    const route=f.routes[String(s.id)]||{},original=originals.get(String(s.id));
    const next=String(route.normal??s.normal_next_step??'__PENDING__');
    const exception=processDecisionStep(s)?
      String((route.exception??s.exception_path?.destination_step)||'__PENDING__'):'';
    const targets=[next,...(exception?[exception]:[])];
    for(const dest of targets)if(dest!=='__END__'&&!ids.has(dest))
      return 'La ruta de '+s.step_name+' apunta a una actividad eliminada o pendiente de conectar. Revisa sus destinos.';
    outgoing.set(String(s.id),targets);
  }
  const reachable=new Set(),queue=[String(f.startStepId)];
  while(queue.length){
    const id=queue.shift();if(reachable.has(id))continue;reachable.add(id);
    for(const next of outgoing.get(id)||[])if(next!=='__END__'&&!reachable.has(next))queue.push(next);
  }
  if(steps.some(s=>!reachable.has(String(s.id))))
    return 'Hay actividades futuras desconectadas del inicio. Revisa las rutas y los pasos añadidos.';
  const canEnd=new Set(['__END__']);let changed=true;
  while(changed){changed=false;
    for(const [id,links] of outgoing)if(!canEnd.has(id)&&links.some(dest=>canEnd.has(dest))){
      canEnd.add(id);changed=true;
    }
  }
  if(steps.some(s=>!canEnd.has(String(s.id))))
    return 'Existe una ruta futura sin camino hasta el final del proceso.';
  return null;
}
// FN-940749
function tobeFlowOptions(e,p,item){
  return [{value:'__PENDING__',label:'Pendiente de conectar'},
    ...tobeFutureSteps(e,p).filter(s=>String(s.id)!==tobeFlowItemId(item))
      .map(s=>({value:String(s.id),label:s.step_name})),
    {value:'__END__',label:'Fin del proceso'}];
}
// [AUNEA-FE-PG11-FUTURE-FLOW-228] END
