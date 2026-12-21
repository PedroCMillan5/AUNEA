// [AUNEA-FE-TOBE-FLOW-EDIT-EVENTS-965] START — Insertar, retirar, juntar y mover desde la página.
// PURPOSE: conectar los botones del proceso futuro con domain/tobe-flow-edit.js. Primero se guarda
//          lo escrito; si el cambio no se puede guardar, el flujo vuelve a como estaba.
// SOURCE: decisión del propietario 2026-12-21; patrón de FLOW-ACTIONS-229 (guardar, cambiar, guardar).
// INPUTS: clics en [data-tobe-insert-after|retire|merge|move-up|move-down]. OUTPUTS: borrador guardado.
// SIDE_EFFECTS: estado del estudio, selección y repintado. CHANGE_RISK: HIGH.
// FN-941004
function internalWorkEventsFlowEdit(){
  const ACTIONS=[
    ['data-tobe-insert-after',(e,p,id)=>tobeInsertAfter(e,p,id),'Actividad nueva insertada',
      r=>r.id,'Actividad insertada. Ponle nombre y decide qué hace.'],
    ['data-tobe-retire',(e,p,id)=>tobeRetire(e,p,id),'Actividad retirada del TO-BE',
      r=>r.next&&!String(r.next).startsWith('__')?r.next:null,'Actividad retirada. Sigue en el AS-IS.'],
    ['data-tobe-merge',(e,p,id)=>tobeMerge(e,p,id),'Actividades juntadas en el TO-BE',
      ()=>null,'Actividades juntadas. Revisa el tiempo futuro de la que queda.'],
    ['data-tobe-move-up',(e,p,id)=>tobeMoveUp(e,p,id),'Actividad movida arriba',()=>null,'Actividad movida.'],
    ['data-tobe-move-down',(e,p,id)=>tobeMoveDown(e,p,id),'Actividad movida abajo',()=>null,'Actividad movida.']
  ];
  document.addEventListener('toggle',event=>{
    if(event.target?.id==='tobeContextPanel')__auneaTobeContextOpen=!!event.target.open;
  },true);
  document.addEventListener('click',event=>{
    if(state.activePage!=='tobe')return;
    let hit=null,btn=null;
    for(const a of ACTIONS){btn=event.target?.closest?.('['+a[0]+']');if(btn){hit=a;break;}}
    if(!hit)return;
    event.preventDefault();
    const [attrName,run,reason,select,message]=hit,id=String(btn.getAttribute(attrName)||'');
    const e=currentEng(),p=latestTobe(e);
    if(!e||!tobeEditable(p))return;
    if(!saveTobeFromDom(e)||!saveState('Conservar borrador antes de cambiar el proceso'))
      return toast('No se guardó el borrador. El proceso no ha cambiado.');
    const live=currentEng(),draft=latestTobe(live),
      before=JSON.stringify({flow:draft.flow||null,items:draft.items});
    const res=run(live,draft,id);
    if(!res?.ok)return toast(res?.reason||'No se pudo cambiar el proceso.');
    markDirty(reason+' '+id);
    if(!saveState(reason)){
      const prev=JSON.parse(before);draft.flow=prev.flow||undefined;draft.items=prev.items;
      return toast('No se guardó el cambio; el proceso vuelve a como estaba.');
    }
    const next=currentEng(),np=latestTobe(next),focus=select(res);
    __auneaTobeSelection={engagementId:next.id,version:np.version,
      stepId:String(focus||(tobeFlowItem(next,np,id)?.transformation==='Se elimina'?
        tobeFutureSteps(next,np)[0]?.id:id)||'')};
    render();
    toast(message);
  },true);
}
// [AUNEA-FE-TOBE-FLOW-EDIT-EVENTS-965] END
