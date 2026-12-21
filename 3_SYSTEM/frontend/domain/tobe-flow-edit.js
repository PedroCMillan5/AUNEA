// [AUNEA-FE-TOBE-FLOW-EDIT-962] START — Diseñar el proceso futuro: orden, insertar, retirar, juntar y mover.
// PURPOSE: operaciones del flujo TO-BE que la página ofrece sobre el proceso entero. Antes sólo
//          había insertar sin conectar y retirar dejando rutas pendientes; juntar y mover no existían.
// SOURCE: Simulator CANONICAL PG11, DEC-050/055 (el AS-IS confirmado no se toca; cada actividad
//          nueva enlaza con un paso AS-IS). Decisión del propietario 2026-12-21: «Flujo vertical + ficha».
// INPUTS: estudio y borrador TO-BE editable. OUTPUTS: flujo y actividades del borrador modificados.
// SIDE_EFFECTS: muta p.flow y p.items del borrador; no guarda (lo hace quien llama con saveState).
// CHANGE_RISK: HIGH — reescribe rutas. tobeFlowIntegrity sigue siendo la única puerta de validez.
// Rutas completas: un flujo guardado antes de que existiera una actividad puede no traer su ruta.
// FN-940988
function tobeEditFlow(e,p){
  const f=tobeMutableFlow(e,p),owner=tobeFlowOwner(e,p);
  for(const [id,route] of Object.entries(owner.routes))if(!f.routes[id])f.routes[id]={...route};
  if(!f.mergedInto||typeof f.mergedInto!=='object')f.mergedInto={};
  return f;
}
// FN-940989
function tobeFlowIsDecision(e,p,id){
  const s=tobeFutureSteps(e,p).find(x=>String(x.id)===String(id));
  return !!s&&processDecisionStep(s);
}
// Quién apunta a una actividad: [{from,kind:'normal'|'exception'}], sólo entre actividades vivas.
// FN-940990
function tobeFlowIncoming(e,p,id){
  const f=tobeFlowOwner(e,p),live=new Set(tobeFutureSteps(e,p).map(x=>String(x.id))),out=[];
  for(const [from,route] of Object.entries(f.routes)){
    if(!live.has(from))continue;
    if(String(route?.normal)===String(id))out.push({from,kind:'normal'});
    if(String(route?.exception)===String(id))out.push({from,kind:'exception'});
  }
  return out;
}
// Orden de lectura: desde el inicio, la ruta normal (SÍ) primero y luego la de excepción (NO).
// Cada actividad aparece una vez; las que no se alcanzan van al final marcadas. Las retiradas se
// colocan tras la actividad que las precedía en el AS-IS, para verlas tachadas en su sitio.
// OUTPUTS: [{id,branch:null|'SÍ'|'NO',from,reachable,retired}]
// FN-940991
function tobeFlowOrder(e,p){
  const f=tobeFlowOwner(e,p),steps=tobeFutureSteps(e,p),byId=new Map(steps.map(s=>[String(s.id),s]));
  const seen=new Set(),out=[];
  const visit=(id,branch,from)=>{
    id=String(id||'');
    if(!byId.has(id)||seen.has(id))return;
    seen.add(id);out.push({id,branch,from,reachable:true,retired:false});
    const s=byId.get(id),decision=processDecisionStep(s),r=f.routes[id]||{};
    visit(r.normal,decision?'SÍ':null,id);
    if(decision)visit(r.exception,'NO',id);
  };
  visit(f.startStepId,null,null);
  for(const s of steps)if(!seen.has(String(s.id))){seen.add(String(s.id));
    out.push({id:String(s.id),branch:null,from:null,reachable:false,retired:false});}
  const original=tobeProposalSourceSteps(e,p);
  for(const item of p?.items||[]){
    if(item.transformation!=='Se elimina')continue;
    const id=String(item.sourceStepId),i=original.findIndex(x=>String(x.id)===id);
    let at=out.length;
    for(let k=i-1;k>=0;k--){const j=out.findIndex(x=>x.id===String(original[k].id));if(j>=0){at=j+1;break;}}
    out.splice(at,0,{id,branch:null,from:null,reachable:false,retired:true});
  }
  return out;
}
// Inserta una actividad nueva YA conectada: A → nueva → lo que seguía a A (ruta normal / SÍ).
// El origen AS-IS es el de A, como exige DEC-055 para toda actividad nueva.
// FN-940992
function tobeInsertAfter(e,p,afterId){
  const f=tobeEditFlow(e,p),after=tobeFlowItem(e,p,afterId);
  if(!after)return {ok:false,reason:'No se encuentra la actividad tras la que insertar.'};
  const sourceId=String(after.sourceStepId),
    source=tobeProposalSourceSteps(e,p).find(x=>String(x.id)===sourceId);
  if(!source)return {ok:false,reason:'La actividad no tiene origen AS-IS confirmado.'};
  let seq=f.addedSteps.length+1,id='TOBE-ADD-'+p.version+'-'+seq;
  while(f.addedSteps.some(x=>x.id===id))id='TOBE-ADD-'+p.version+'-'+(++seq);
  f.addedSteps.push({id,isAddition:true,sourceStepId:sourceId,
    sourceStepName:String(source.step_name||source.name||source.id),
    stepName:'',stepType:'ST02',status:'DRAFT',transformation:'',problemResolved:'',
    futureActor:'',tool:'',inputs:'',outputs:'',automationAi:'',
    humanSupervision:'',controlsRisk:'',futureTime:'',futureTimeAssumption:''});
  const key=String(afterId),r=f.routes[key]||(f.routes[key]={normal:'__PENDING__',exception:''});
  f.routes[id]={normal:String(r.normal||'__PENDING__'),exception:''};
  r.normal=id;
  return {ok:true,id};
}
// Saca una actividad del flujo vivo y reconecta lo que apuntaba a ella con lo que la seguía,
// si la seguía una sola ruta. Si era una decisión, sus entradas quedan pendientes: elegir por el
// consultor la rama que sobrevive sería inventar una regla.
// FN-940993
function tobeDetach(e,p,id){
  const f=tobeEditFlow(e,p),key=String(id),r=f.routes[key]||{},
    next=tobeFlowIsDecision(e,p,key)?'__PENDING__':String(r.normal||'__PENDING__');
  for(const route of Object.values(f.routes)){
    if(route?.normal===key)route.normal=next;
    if(route?.exception===key)route.exception=next;
  }
  return next;
}
// FN-940994
function tobeRetire(e,p,id){
  const key=String(id),item=tobeFlowItem(e,p,key);
  if(!item)return {ok:false,reason:'La actividad ya no está en el TO-BE.'};
  const f=tobeEditFlow(e,p),next=tobeDetach(e,p,key);
  if(item.isAddition){item.status='SUPERSEDED';item.updatedAt=now();delete f.routes[key];delete f.positions?.[key];}
  else item.transformation='Se elimina';
  delete f.mergedInto[key];
  if(String(f.startStepId)===key)f.startStepId=next!=='__PENDING__'&&next!=='__END__'?next:
    String(tobeFutureSteps(e,p)[0]?.id||'');
  return {ok:true,next};
}
// Juntar con la siguiente: sólo en un tramo lineal, A → B → C sin decisiones ni otras entradas a B.
// FN-940995
function tobeCanMerge(e,p,id){
  const key=String(id),r=tobeFlowOwner(e,p).routes[key]||{},next=String(r.normal||'');
  if(tobeFlowIsDecision(e,p,key))return {ok:false,reason:'Una decisión no se junta: tiene dos salidas.'};
  if(!next||next==='__END__'||next==='__PENDING__')return {ok:false,reason:'No tiene una actividad siguiente conectada.'};
  if(tobeFlowIsDecision(e,p,next))return {ok:false,reason:'La siguiente es una decisión; no se puede juntar.'};
  if(tobeFlowIncoming(e,p,next).length>1)return {ok:false,reason:'A la siguiente llegan otras rutas; juntarla las rompería.'};
  return {ok:true,next};
}
// FN-940996
function tobeMerge(e,p,id){
  const can=tobeCanMerge(e,p,id);
  if(!can.ok)return can;
  const a=tobeFlowItem(e,p,id),b=tobeFlowItem(e,p,can.next),f=tobeEditFlow(e,p);
  const res=tobeRetire(e,p,can.next);
  if(!res.ok)return res;
  if(!b.isAddition)b.problemResolved='Se junta con «'+tobeFlowItemName(a)+'».';
  f.mergedInto[String(can.next)]=String(id);
  if(!a.transformation||a.transformation==='Se mantiene')a.transformation='Se modifica';
  const note='Asume «'+tobeFlowItemName(b)+'».';
  if(!String(a.problemResolved||'').includes(note))a.problemResolved=[String(a.problemResolved||'').trim(),note].filter(Boolean).join(' ');
  return {ok:true,merged:String(can.next)};
}
// Mover arriba: X → P → A → N pasa a X → A → P → N. Sólo en tramos lineales: si P o A deciden,
// o a cualquiera de ellos llega más de una ruta, el orden lo dictan las ramas, no la posición.
// FN-940997
function tobeCanMoveUp(e,p,id){
  const key=String(id),inA=tobeFlowIncoming(e,p,key);
  if(inA.length!==1||inA[0].kind!=='normal')return {ok:false,reason:'Le llega más de una ruta o ninguna.'};
  const prev=inA[0].from,inP=tobeFlowIncoming(e,p,prev),start=String(tobeFlowOwner(e,p).startStepId);
  if(tobeFlowIsDecision(e,p,key)||tobeFlowIsDecision(e,p,prev))return {ok:false,reason:'Junto a una decisión el orden lo marcan sus ramas.'};
  if(inP.length>1||(inP.length===0&&start!==prev))return {ok:false,reason:'A la anterior llegan varias rutas.'};
  return {ok:true,prev};
}
// FN-940998
function tobeMoveUp(e,p,id){
  const can=tobeCanMoveUp(e,p,id);
  if(!can.ok)return can;
  const f=tobeEditFlow(e,p),key=String(id),prev=can.prev,
    into=tobeFlowIncoming(e,p,prev)[0],next=String(f.routes[key]?.normal||'__PENDING__');
  if(into)f.routes[into.from][into.kind]=key;
  if(String(f.startStepId)===prev)f.startStepId=key;
  f.routes[key].normal=prev;f.routes[prev].normal=next;
  return {ok:true};
}
// FN-940999
function tobeCanMoveDown(e,p,id){
  const next=String(tobeFlowOwner(e,p).routes[String(id)]?.normal||'');
  if(!next||next==='__END__'||next==='__PENDING__')return {ok:false,reason:'Es la última de su tramo.'};
  const can=tobeCanMoveUp(e,p,next);
  return can.ok?{ok:true,next}:can;
}
// FN-941000
function tobeMoveDown(e,p,id){
  const can=tobeCanMoveDown(e,p,id);
  return can.ok?tobeMoveUp(e,p,can.next):can;
}
// [AUNEA-FE-TOBE-FLOW-EDIT-962] END
