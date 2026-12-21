// [AUNEA-FE-COMPARISON-IMPACT-843] START — Impacto económico interno y eventos del mapa superpuesto.

// [AUNEA-FE-PG12-IMPACT-624] START — Internal annual comparison.
// SOURCE: DEC-034/050/052/075. INPUTS: pinned AS-IS and reviewed PG11.
// OUTPUTS: server-derived time and capacity. SIDE_EFFECTS: read-only POST. CHANGE_RISK: HIGH.
// FN-940608
function designCostSource(e){
  const p=latestTobe(e),o=currentDiagnosticOutput(e);
  if(!p||!o?.input_snapshot_hash||!['REVIEWED','APPROVED_FOR_CLIENT','PUBLISHED'].includes(p.status)||
      !tobeAsisCompatibility(e,p).compatible)return null;
  return {source_snapshot_version:Number(p.sourceSnapshotVersion),tobe_version:Number(p.version),
    input_snapshot_hash:o.input_snapshot_hash};
}
// FN-940609
function designEconomicsInput(e){
  const source=designCostSource(e);
  if(!source)throw Error('Revisa el diagnóstico y la versión de TO-BE antes de calcular.');
  const p=latestTobe(e),flow=tobeFlowOwner(e,p);
  const items=[...p.items,...tobeAddedSteps(p)];
  return {...source,status:p.status,start_step_id:flow.startStepId,activities:items.map(item=>{
    const id=tobeFlowItemId(item),route=flow.routes[id]||{};
    const time=tobeDocumentedTime(item,null);
    return {step_id:id,name:tobeFlowItemName(item),added:!!item.isAddition,
      transformation:item.transformation,future_minutes:time.estimated,time_entered:!!time.raw,rationale:time.assumption,
      future_actor:tobeFutureCatalogValue('OS_ACTOR_ROLE',item.futureActor),
      normal:route.normal||'',exception:route.exception||'',criterion:flow.decisionCriteria[id]||'',
      implementation_hours:tobeHoursValue(item.implementationHours)};
  })};
}
// FN-940610
async function internalProjection(e,operation,payload){
  const original=JSON.stringify(designEconomicsInput(e)),server=state.backendUrl;
  if(state.uiMode!=='INTERNAL')throw Error('Disponible solo en trabajo interno.');
  const r=await fetch(server+'/v1/engagements/'+encodeURIComponent(e.id)+'/'+operation,
    {method:'POST',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(payload)});
  const data=await r.json().catch(()=>null);
  if(!r.ok||!data)throw Error(typeof data?.detail==='string'?data.detail:
    'No se pudo calcular. Revisa la versión del servidor y los datos del estudio.');
  const live=currentEng(),ref=data.source||data.implementation?.source;
  if(!live||live.id!==e.id||server!==state.backendUrl||state.uiMode!=='INTERNAL'||
      original!==JSON.stringify(designEconomicsInput(live))||
      Object.entries(designCostSource(live)).some(([key,value])=>ref?.[key]!==value))
    throw Error('Cambió el diagnóstico o el diseño. Vuelve a calcular sobre la versión actual.');
  return data;
}
// FN-940611
function pg12ImpactHtml(result){
  const missing='No disponible con evidencia suficiente';
  const unit=(n,suffix)=>n==null?'Pendiente':n.toLocaleString('es-ES',{maximumFractionDigits:4})+' '+suffix;
  const money=n=>n==null?'Pendiente':eur(n);
  const signed=(n,suffix)=>n==null?'Pendiente':unit(Math.abs(n),suffix)+(n>0?' menos':n<0?' más':'');
  const metrics=[
    ['Trabajo actual',unit(result.current_hours,'h/año'),unit(result.annual_cases,'casos/año')],
    ['Trabajo propuesto',unit(result.proposed_hours,'h/año'),'Estimación con los tiempos revisados'],
    ['Cambio de carga',signed(result.delta_hours,'h/año'),'Solo trabajo activo comparable'],
    ['Valor de capacidad actual',money(result.current_value),'Por año, según tarifas de PG08'],
    ['Valor de capacidad futura',money(result.proposed_value),'Por año, según rol futuro'],
    ['Diferencia de capacidad',signed(result.capacity_delta,'€/año'),'Valor del trabajo, sin efecto de caja acreditado'],
    ['Espera actual',unit(result.wait_exposure,'caso-horas/año'),'Exposición, sin monetizar'],
    ['Retrabajo actual',unit(result.rework_hours,'h/año'),'Se informa por separado'],
    ['Ahorro de caja',result.cash_saving==null?missing:money(result.cash_saving),'Requiere un supuesto financiero explícito'],
    ['Pérdida directa actual',money(result.direct_loss),'Anual, sin recuperación presupuesta'],
    ['Herramientas actuales',money(result.current_tool_cost),'Coste anual declarado en el diagnóstico'],
    ['Riesgo residual futuro',missing,'Pendiente de verificar los controles']
  ];
  const rows=result.rows.map(row=>{
    const button='<button type="button" class="btn btn-small btn-outline" data-pg12-source="'+attr(row.step_id)+'">'+esc(row.name)+'</button>';
    const factor=row.applies_to?.mode?.toUpperCase()==='PERCENT'?unit(row.applies_to.value,'%'):
      row.applies_to?.mode==='ALL'||row.applies_to==='ALL'?'Todos los casos':'Frecuencia pendiente';
    const rate=(v,ev)=>v==null?'Tarifa pendiente':unit(v,'€/h')+' · '+(ev||[]).map(economicEvidenceLabel).join(', ');
    const from=rate(row.current_rate,row.evidence),to=rate(row.future_rate,row.future_evidence);
    const note=[row.issue,row.assumption,row.occurrences!=null?factor+' · '+unit(row.occurrences,row.occurrences===1?'vez por caso':'veces por caso'):null,
      row.current_rate!=null||row.future_rate!=null?(from===to?from:from+' → '+to):null].filter(Boolean).join(' · ');
    return auneaUiTableRow([button,unit(row.current_hours,'h'),unit(row.proposed_hours,'h'),
      signed(row.delta_hours,'h'),signed(row.capacity_delta,'€'),note],[0],[1,2,3,4]);
  }).join('');
  return (result.gaps.length?'<div class="notice warn"><b>Comparación parcial</b><ul>'+
    result.gaps.map(g=>'<li>'+esc(g)+'</li>').join('')+'</ul></div>':'')+
    '<div class="pg12-metrics aunea-ui-mt-12">'+metrics.map(m=>auneaUiMetric(...m)).join('')+'</div>'+
    '<h3 class="aunea-ui-mt-12">Detalle anual por actividad</h3><p class="field-help">Se mantienen el volumen y la frecuencia del AS-IS para comparar el trabajo de cada paso. Selecciona una actividad para consultar su diseño.</p>'+
    auneaUiDataTable(['Actividad','Actual','Propuesto','Carga','Capacidad','Datos y supuestos'],rows,{id:'pg12ImpactTable'});
}
// FN-940612
async function loadPg12Impact(button){
  const panel=document.getElementById('pg12Impact');
  if(!panel||button.disabled)return;
  button.disabled=true;button.textContent='Calculando…';
  try{
    const e=currentEng(),data=await internalProjection(e,'design-economics',designEconomicsInput(e));
    if(panel.isConnected)panel.innerHTML=pg12ImpactHtml(data);
  }catch(err){
    panel.innerHTML=auneaUiFeedbackMessage('warn',esc(err instanceof TypeError?
      'No se pudo consultar la proyección. Comprueba el servidor y vuelve a intentarlo.':err.message));
  }finally{button.disabled=false;button.textContent='Recalcular impacto anual';}
}
// [AUNEA-FE-PG12-IMPACT-624] END

// [AUNEA-FE-PG12-OVERLAY-EVENTS-471] START
// PURPOSE: Render both route layers in the same SVG, react to mode and selection.
// SOURCE: reviewed PG11 flow and original AS-IS. No mutations or duplicate graph.
// INPUTS: rendered graph cells; OUTPUTS: SVG connectors and selected detail.
// SIDE_EFFECTS: DOM-only. CHANGE_RISK: HIGH; browser visual QA required.
// FN-940613
function pg12DrawOverlay(){
  if(typeof document==='undefined')return;
  const board=document.querySelector('.pg12-native-map .process-graph-board');
  if(!board||typeof drawProcessGraph!=='function')return;
  const base=board.querySelector('.process-graph-lines'),
    future=board.querySelector('.pg12-future-lines');
  if(!base||!future)return;
  const sourceEdges=board.dataset.graphEdges||'[]',
    sourceBranches=board.dataset.graphBranches||'[]',
    mode=board.dataset.pg12Mode||'comparison';
  let original=[],proposed=[];
  try{
    original=JSON.parse(sourceEdges);
    proposed=JSON.parse(board.dataset.pg12FutureEdges||'[]');
  }catch(_){return}
  const changes=!pg12RouteSetsEqual(original,proposed);
  // One geometry owner for ALL three modes. The board and original AS-IS cards
  // never change; drawProcessGraph renders either route set into its normal SVG.
  if(mode==='actual'||mode==='comparison'){
    drawProcessGraph(board);
  }else if(mode==='proposed'){
    board.dataset.graphEdges=board.dataset.pg12FutureEdges||'[]';
    board.dataset.graphBranches=board.dataset.pg12FutureBranches||'[]';
    try{drawProcessGraph(board)}finally{
      board.dataset.graphEdges=sourceEdges;
      board.dataset.graphBranches=sourceBranches;
    }
  }
  future.innerHTML='';
  if(mode!=='comparison'||!changes)return;
  // Re-use the SAME shared graph renderer for the future layer. No hand-made
  // connector projection: decision NO and reconvergence take their real shape.
  // Native AS-IS HTML, dimensions, DOM node cells and original paths stay intact.
  board.dataset.graphEdges=board.dataset.pg12FutureEdges||'[]';
  board.dataset.graphBranches=board.dataset.pg12FutureBranches||'[]';
  base.classList.remove('process-graph-lines');
  future.classList.add('process-graph-lines');
  try{drawProcessGraph(board)}finally{
    future.classList.remove('process-graph-lines');
    base.classList.add('process-graph-lines');
    board.dataset.graphEdges=sourceEdges;
    board.dataset.graphBranches=sourceBranches;
  }
  // Native drawProcessGraph uses SVG marker IDs. Keep them unique across layers.
  if(future.innerHTML)
    future.innerHTML=future.innerHTML.replaceAll('auneaGraphArrowMain','pg12FutureArrowMain')
      .replaceAll('auneaGraphArrowAlt','pg12FutureArrowAlt');
}
// FN-940614
function pg12RouteSetsEqual(original,proposed){
  const normalize=edges=>edges.map(pg12EdgeKey).sort();
  return JSON.stringify(normalize(original))===JSON.stringify(normalize(proposed));
}
// FN-940615
function registerPg12Interactions(){
  document.addEventListener('input',event=>{
    if(state.activePage!=='comparacion')return;
    const filter=event.target?.closest?.('[data-aunea-table-filter]');
    if(!filter||filter.dataset.auneaTableFilter!=='pg12ChangesTable')return;
    __auneaPg12TableQuery=filter.value;
    auneaUiFilterTable(document.getElementById('pg12ChangesTable'),__auneaPg12TableQuery);
  },true);
  document.addEventListener('click',event=>{
    if(state.activePage!=='comparacion')return;
    const impact=event.target?.closest?.('#pg12Calculate');
    if(impact){loadPg12Impact(impact);return;}
    const design=event.target?.closest?.('[data-pg12-open-design]');
    if(design){
      const e=currentEng(),p=latestTobe(e),stepId=design.dataset.pg12OpenDesign;
      if(!p||!tobeFlowItem(e,p,stepId)||!tobeAsisCompatibility(e,p).compatible)return;
      __auneaTobeSelection={engagementId:e.id,version:p.version,stepId};
      __auneaTobeMode='guided';
      setPage('tobe');
      const details=document.getElementById('tobeDesignDetails');
      if(details){details.open=true;details.scrollIntoView?.({block:'start'});}
      return;
    }
    const view=event.target?.closest?.('[data-pg12-view]'),
      node=event.target?.closest?.('[data-pg12-source]');
    if(!view&&!node)return;
    event.preventDefault();
    if(view){
      const next=view.getAttribute('data-pg12-view');
      if(!['actual','proposed','comparison'].includes(next))return;
      __auneaPg12View=next;render();return;
    }
    const id=String(node.getAttribute('data-pg12-source')||''),
      e=currentEng(),p=latestTobe(e);
    if(!tobeFlowItem(e,p,id))return;
    __auneaPg12SelectedSource=id;
    const detail=document.getElementById('pg12SelectedDetail');
    if(detail)detail.innerHTML=tobeComparisonDetail(e,p,id);
    if(node.closest('#pg12ImpactTable'))detail?.scrollIntoView?.({block:'center'});
    document.querySelectorAll('.pg12-native-map [data-pg12-source]').forEach(el=>{
      const selected=el.getAttribute('data-pg12-source')===id;
      el.classList.toggle('pg12-node-selected',selected);
      if(selected)el.setAttribute('data-pg12-selected','true');
      else el.removeAttribute('data-pg12-selected');
    });
  },true);
  document.addEventListener('keydown',event=>{
    if(state.activePage!=='comparacion'||!['Enter',' '].includes(event.key))return;
    const node=event.target?.closest?.('.pg12-native-map [data-pg12-source][role="button"]');
    if(node){event.preventDefault();node.click();}
  },true);
  if(typeof window!=='undefined')
    window.addEventListener('resize',()=>{
      if(state.activePage==='comparacion'&&typeof requestAnimationFrame==='function')
        requestAnimationFrame(pg12DrawOverlay);
    });
}
// FN-940616
function pg12AfterBind(){
  if(state.activePage==='comparacion'&&__auneaPg12TableQuery)
    auneaUiFilterTable(document.getElementById('pg12ChangesTable'),__auneaPg12TableQuery);
  if(state.activePage==='comparacion'&&typeof requestAnimationFrame==='function')
    requestAnimationFrame(pg12DrawOverlay);
}
// [AUNEA-FE-PG12-OVERLAY-EVENTS-471] END
// [AUNEA-FE-COMPARISON-IMPACT-843] END
