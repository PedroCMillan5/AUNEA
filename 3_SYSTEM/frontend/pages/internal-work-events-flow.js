// [AUNEA-FE-INTERNAL-WORK-EVENTS-FLOW-863] START — Lienzo del TO-BE: selección de actividad, añadir y sustituir, y arrastre de nodos.
// FN-940808
function internalWorkEventsFlow({focusTobePendingField,refreshTobePendingWork,refreshTobeAssistantNow}){
  // [AUNEA-FE-PG11-SELECT-206] START — retain unsaved consultant data before switching inspector.
  document.addEventListener('click',event=>{
    const selected=event.target?.closest?.('[data-tobe-select]');
    if(!selected||state.activePage!=='tobe')return;
    const e=currentEng(),p=latestTobe(e),sourceId=selected.getAttribute('data-tobe-select');
    if(!e||!p||!tobeFlowItem(e,p,sourceId))return;
    if(__auneaTobeMovedClick){
      event.preventDefault();event.stopImmediatePropagation();
      __auneaTobeMovedClick=false;return;
    }
    if(selected.dataset.tobePending){
      __auneaTobeLink=null;
      document.querySelector('.tobe-free-board')?.classList.remove('tobe-connect-active');
      document.querySelector('[data-tobe-mode-switch="guided"]')?.click();
    }
    if(__auneaTobeLink){
      event.preventDefault();
      const {from,kind}=__auneaTobeLink;
      __auneaTobeLink=null;
      document.querySelector('.tobe-free-board')?.classList.remove('tobe-connect-active');
      if(!tobeEditable(p)||!tobeFlowItem(e,p,from)||from===String(sourceId))
        return toast('Selecciona otra actividad futura válida para conectar.');
      if(!saveTobeFromDom(e)||!saveState('Guardar campos antes de conectar el proceso'))
        return toast('No se guardaron los campos actuales; la ruta no ha cambiado.');
      const live=currentEng(),draft=latestTobe(live),flow=tobeMutableFlow(live,draft),
        previous=JSON.parse(JSON.stringify(flow));
      if(!flow.routes[from])flow.routes[from]={normal:'__PENDING__',exception:''};
      flow.routes[from][kind]=String(sourceId);
      markDirty('Ruta '+kind+' del TO-BE '+from+' hacia '+sourceId);
      if(!saveState('Guardar conexión editada TO-BE')){
        draft.flow=previous;return toast('No se guardó la conexión; se restauró el flujo.');
      }
      render();toast('Conexión guardada. Comprueba las rutas y la coherencia antes de revisar.');
      return;
    }
    event.preventDefault();
    if(tobeEditable(p)&&(!saveTobeFromDom(e)||!saveState('Guardar edición TO-BE antes de cambiar actividad'))){
      toast('No se ha guardado la edición. Mantén la actividad actual abierta.');
      return;
    }
    const fromGlobal=selected.hasAttribute('data-tobe-global-link');
    __auneaTobeSelection={engagementId:e.id,version:p.version,stepId:String(sourceId)};
    const inspector=document.getElementById('tobeInspector');
    const savedEngagement=currentEng(),savedProposal=latestTobe(savedEngagement);
    if(inspector&&savedEngagement&&savedProposal)inspector.innerHTML=tobeInspectorHtml(savedEngagement,savedProposal);
    const processFlow=document.querySelector('.tobe-process-flow');
    if(processFlow&&savedEngagement&&savedProposal)
      processFlow.outerHTML=tobeProcessFlowHtml(savedEngagement,savedProposal);
    const viewport=document.querySelector('.tobe-canvas-viewport'),
      left=viewport?.scrollLeft||0,top=viewport?.scrollTop||0;
    if(viewport&&savedEngagement&&savedProposal){
      viewport.outerHTML=tobeCanvasHtml(savedEngagement,savedProposal);
      const next=document.querySelector('.tobe-canvas-viewport');
      if(next){next.scrollLeft=left;next.scrollTop=top;}
      if(typeof drawProcessGraph==='function'&&typeof requestAnimationFrame==='function')
        requestAnimationFrame(drawProcessGraph);
    }
    document.querySelectorAll('[data-tobe-select]').forEach(node=>{
      const active=node.getAttribute('data-tobe-select')===String(sourceId);
      node.classList.toggle('is-selected',active);node.setAttribute('aria-pressed',String(active));
    });
    if(tobeEditable(savedProposal))refreshTobePendingWork();
    else refreshTobeAssistantNow();
    if(selected.dataset.tobePending)focusTobePendingField();
    // A global card is above the activity inspector. Navigate to the actual
    // review only when this selection originated from a global recommendation.
    if(fromGlobal)document.getElementById('tobeInspector')?.
      scrollIntoView?.({behavior:'smooth',block:'start'});
  },true);
  // [AUNEA-FE-PG11-SELECT-206] END
  // [AUNEA-FE-PG11-FLOW-ACTIONS-229] START — explicit future-only additions and supersession.
  // SOURCE: Simulator CANONICAL PG11, DEC-050/055. Every new activity links to an AS-IS step.
  document.addEventListener('click',event=>{
    const add=event.target?.closest?.('#addTobeStep');
    const discard=event.target?.closest?.('[data-tobe-discard-added]');
    const removeOriginal=event.target?.closest?.('[data-tobe-remove-original]');
    if((!add&&!discard&&!removeOriginal)||state.activePage!=='tobe')return;
    event.preventDefault();
    const e=currentEng(),p=latestTobe(e);
    if(!e||!tobeEditable(p))return;
    if(!saveTobeFromDom(e)||!saveState('Conservar borrador antes de editar flujo TO-BE'))
      return toast('No se guardó el borrador. No se ha modificado el flujo.');
    const live=currentEng(),draft=latestTobe(live),flow=tobeMutableFlow(live,draft);
    if(add){
      const selected=tobeSelectedItem(live,draft),
        source=tobeSourceSteps(live).find(x=>String(x.id)===String(selected?.sourceStepId));
      if(!source)return toast('Selecciona primero una actividad AS-IS como origen de la nueva actividad.');
      const seq=flow.addedSteps.length+1,id='TOBE-ADD-'+draft.version+'-'+seq;
      if(flow.addedSteps.some(x=>x.id===id))return toast('Identificador duplicado; revisa la versión.');
      flow.addedSteps.push({
        id,isAddition:true,sourceStepId:String(source.id),
        sourceStepName:String(source.step_name||source.name||source.id),
        stepName:'',stepType:'ST02',status:'DRAFT',transformation:'',problemResolved:'',
        futureActor:'',tool:'',inputs:'',outputs:'',automationAi:'',
        humanSupervision:'',controlsRisk:'',futureTime:'',futureTimeAssumption:''
      });
      flow.routes[id]={normal:'__PENDING__',exception:''};
      markDirty('Actividad TO-BE incorporada como borrador con origen AS-IS '+source.id);
      if(!saveState('Guardar actividad TO-BE incorporada'))
        return toast('La actividad no se ha guardado. Conserva el estudio abierto.');
      __auneaTobeSelection={engagementId:live.id,version:draft.version,stepId:id};
      render();
      toast('Actividad vinculada al AS-IS. Define nombre, intervención, responsable y rutas.');
      return;
    }
    if(removeOriginal){
      const id=String(removeOriginal.getAttribute('data-tobe-remove-original')||''),
        original=draft.items.find(x=>String(x.sourceStepId)===id);
      if(!original||original.transformation==='Se elimina')
        return toast('La actividad ya está retirada del TO-BE.');
      const previousFlow=JSON.parse(JSON.stringify(flow)),previousTransformation=original.transformation;
      original.transformation='Se elimina';
      // Never invent replacement routes when a confirmed source activity is removed.
      for(const route of Object.values(flow.routes)){
        if(route?.normal===id)route.normal='__PENDING__';
        if(route?.exception===id)route.exception='__PENDING__';
      }
      if(flow.startStepId===id)flow.startStepId=String(draft.items.find(x=>
        x.transformation!=='Se elimina')?.sourceStepId||'');
      markDirty('Retirada de actividad original únicamente del TO-BE '+id);
      if(!saveState('Retirar actividad heredada del proceso futuro')){
        draft.flow=previousFlow;original.transformation=previousTransformation;
        return toast('No se pudo guardar la retirada; se ha recuperado la actividad.');
      }
      __auneaTobeSelection={engagementId:live.id,version:draft.version,stepId:id};
      render();
      toast('Actividad retirada del TO-BE. Permanece en el AS-IS; revisa las conexiones pendientes.');
      return;
    }
    const id=discard?.getAttribute('data-tobe-discard-added'),
      item=flow.addedSteps.find(x=>x.id===id&&x.status!=='SUPERSEDED');
    if(!item)return toast('La actividad ya no se encuentra en el TO-BE.');
    const previousFlow=JSON.parse(JSON.stringify(flow));
    item.status='SUPERSEDED';item.updatedAt=now();
    delete flow.routes[id];
    delete flow.positions?.[id];
    for(const route of Object.values(flow.routes)){
      if(route?.normal===id)route.normal='__PENDING__';
      if(route?.exception===id)route.exception='__PENDING__';
    }
    if(flow.startStepId===id)flow.startStepId=String(draft.items.find(x=>x.transformation!=='Se elimina')?.sourceStepId||'');
    markDirty('Actividad TO-BE incorporada descartada sin borrar el historial');
    if(!saveState('Descartar actividad TO-BE')){
      draft.flow=previousFlow;
      return toast('No se guardó el descarte; se restauró el flujo anterior.');
    }
    const latest=currentEng(),next=latestTobe(latest);
    __auneaTobeSelection={engagementId:latest.id,version:next.version,
      stepId:String(next.items[0]?.sourceStepId||'')};
    render();
    toast('Actividad retirada del flujo futuro. Comprueba sus conexiones entrantes.');
  },true);
  // [AUNEA-FE-PG11-FLOW-ACTIONS-229] END
  // [AUNEA-FE-PG11-FLOW-DRAG-247] START — move free-layout nodes by pointer.
  // Movement changes only flow.positions. Connection changes only flow.routes.
  let tobePointer=null, redrawQueued=false;
  const tobeRedraw=board=>{
    if(redrawQueued||typeof requestAnimationFrame!=='function')return;
    redrawQueued=true;
    requestAnimationFrame(()=>{redrawQueued=false;if(board.isConnected&&typeof drawProcessGraph==='function')drawProcessGraph(board);});
  };
  document.addEventListener('pointerdown',event=>{
    const target=event.target?.closest?.('.tobe-free-board .tobe-graph-node,.tobe-free-board [data-tobe-move]');
    if(!target||state.activePage!=='tobe'||event.button!==0)return;
    if(!tobeEditable(latestTobe(currentEng()))||__auneaTobeLink)return;
    const cell=target.closest('.process-graph-cell'),board=target.closest('.tobe-free-board');
    if(!cell||!board)return;
    const id=String(cell.dataset.graphNode||'');
    if(!tobeFlowItem(currentEng(),latestTobe(currentEng()),id))return;
    tobePointer={id,cell,board,pointerId:event.pointerId,startX:event.clientX,
      startY:event.clientY,x:parseFloat(cell.style.left)||0,y:parseFloat(cell.style.top)||0,moved:false};
  },true);
  document.addEventListener('pointermove',event=>{
    const d=tobePointer;
    if(!d||event.pointerId!==d.pointerId||state.activePage!=='tobe')return;
    const dx=event.clientX-d.startX,dy=event.clientY-d.startY;
    if(!d.moved&&Math.hypot(dx,dy)<5)return;
    d.moved=true;event.preventDefault();
    const x=Math.max(0,Math.min(10000,Math.round(d.x+dx))),
      y=Math.max(0,Math.min(10000,Math.round(d.y+dy)));
    d.cell.style.left=x+'px';d.cell.style.top=y+'px';
    d.cell.classList.add('tobe-move-active');
    d.board.style.width=Math.max(d.board.offsetWidth,x+252)+'px';
    d.board.style.height=Math.max(d.board.offsetHeight,y+320)+'px';
    tobeRedraw(d.board);
  },true);
  document.addEventListener('pointerup',event=>{
    const d=tobePointer;
    if(!d||event.pointerId!==d.pointerId)return;
    tobePointer=null;d.cell.classList.remove('tobe-move-active');
    if(!d.moved)return;
    __auneaTobeMovedClick=true;
    if(typeof setTimeout==='function')setTimeout(()=>{__auneaTobeMovedClick=false;},0);
    const e=currentEng(),p=latestTobe(e);
    if(!e||!tobeEditable(p))return;
    const point={x:parseInt(d.cell.style.left,10),y:parseInt(d.cell.style.top,10)};
    if(!saveTobeFromDom(e)||!saveState('Guardar campos antes de mover actividad')){
      render();return toast('No se guardaron los campos; el movimiento no se ha confirmado.');
    }
    const live=currentEng(),draft=latestTobe(live),flow=tobeMutableFlow(live,draft),
      previous=JSON.parse(JSON.stringify(flow));
    flow.positions[d.id]=point;
    markDirty('Posición de actividad TO-BE '+d.id);
    if(!saveState('Guardar posición visual TO-BE')){
      draft.flow=previous;render();
      return toast('No se guardó la nueva posición; se restauró la anterior.');
    }
    const viewport=document.querySelector('.tobe-canvas-viewport');
    const left=viewport?.scrollLeft||0,top=viewport?.scrollTop||0;
    render();
    const restored=document.querySelector('.tobe-canvas-viewport');
    if(restored){restored.scrollLeft=left;restored.scrollTop=top;}
    if(typeof drawProcessGraph==='function'&&typeof requestAnimationFrame==='function')
      requestAnimationFrame(drawProcessGraph);
    toast('Posición guardada en el borrador TO-BE.');
  },true);
  document.addEventListener('pointercancel',()=>{if(tobePointer){tobePointer=null;render();}},true);
  document.addEventListener('click',event=>{
    const connect=event.target?.closest?.('[data-tobe-connect]');
    if(!connect||state.activePage!=='tobe')return;
    event.preventDefault();
    const e=currentEng(),p=latestTobe(e);
    const from=String(connect.dataset.tobeConnect||''),kind=String(connect.dataset.tobeKind||'normal');
    if(!e||!tobeEditable(p)||!tobeFlowItem(e,p,from)||!['normal','exception'].includes(kind))return;
    const item=tobeFlowItem(e,p,from);
    const isDecision=item.isAddition?item.stepType==='ST04':
      processDecisionStep(tobeProposalSourceSteps(e,p).find(x=>String(x.id)===from));
    if(kind==='exception'&&!isDecision)return;
    __auneaTobeLink={from,kind};
    document.querySelector('.tobe-free-board')?.classList.add('tobe-connect-active');
    const status=document.getElementById('tobeFlowModeStatus');
    if(status)status.textContent='Conectando '+tobeFlowItemName(item)+
      ' · Ruta '+(kind==='exception'?'NO':'principal / SÍ')+
      ': selecciona la tarjeta de destino o pulsa Esc para cancelar.';
    toast('Selecciona ahora la tarjeta de destino para la ruta '+(kind==='exception'?'NO':'principal / SÍ')+'.');
  },true);
  // [AUNEA-FE-PG11-FLOW-DRAG-247] END
}
// [AUNEA-FE-INTERNAL-WORK-EVENTS-FLOW-863] END
