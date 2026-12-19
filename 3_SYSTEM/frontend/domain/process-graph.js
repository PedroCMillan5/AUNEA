// [AUNEA-FE-PROC-GRAPH-DATA-807] START — Proyección del grafo del AS-IS: nodos, iconos y tarjetas.
/* [AUNEA-FE-PROC-GRAPH-035] START — Owner-safe graph projection with explicit decision convergence.
   Reads DF042 normal_next_step and DF043 exception_path.destination_step; the gateway, SÍ/NO lanes
   and solid merge point are presentation-only and never introduce a second routing owner. */
// FN-940222
function processGraphData(e,steps){
  const byId=new Map(steps.map(s=>[s.id,s])),nodes=[{id:'__START__',kind:'start'}],edges=[];
  // DF042 permits an implicit next step only for a fully linear, ordered map.
  // Once any gateway exists, never manufacture an edge absent from ProcessStep.
  const allowPositionalNext=!steps.some(processDecisionStep);
  const addNode=(id,kind='step',parent='',route='')=>{
    if(!nodes.some(n=>n.id===id))nodes.push({id,kind,parent,route});return id;
  };
  const valid=id=>!!id&&byId.has(id),edge=(from,to,label='')=>edges.push({from,to,label});
  steps.forEach(s=>addNode(s.id));
  if(!steps.length)edge('__START__',addNode('__END__','end'));
  else edge('__START__',steps[0].id);
  steps.forEach((step,i)=>{
    if(processDecisionStep(step)){
      const yes=step.normal_next_step==='__END__'?addNode('__END__','end'):(valid(step.normal_next_step)?step.normal_next_step:addNode('__YES__'+step.id,'pending',step.id,'SÍ'));
      const no=step.exception_path?.destination_step==='__END__'?addNode('__END__','end'):(valid(step.exception_path?.destination_step)?step.exception_path.destination_step:addNode('__NO__'+step.id,'pending',step.id,'NO'));
      edge(step.id,yes,'SÍ');edge(step.id,no,'NO');
    }else{
      const next=step.normal_next_step==='__END__'?addNode('__END__','end'):valid(step.normal_next_step)?step.normal_next_step:
        (step.normal_next_step?addNode('__NEXT__'+step.id,'pending',step.id,'SIGUIENTE'):(allowPositionalNext?(steps[i+1]?.id||addNode('__END__','end')):addNode('__NEXT__'+step.id,'pending',step.id,'SIGUIENTE')));
      edge(step.id,next);
    }
  });

  // The SÍ/normal route is the permanent horizontal lane. A NO route temporarily occupies
  // one lower lane and must reconverge before another decision can be created.
  const main=['__START__'],seenMain=new Set(main);let cur='__START__',guard=0;
  while(guard++<nodes.length+4){
    const outgoing=edges.filter(x=>x.from===cur);
    const chosen=outgoing.find(x=>x.label==='SÍ')||outgoing.find(x=>!x.label)||outgoing[0];
    if(!chosen||seenMain.has(chosen.to))break;
    main.push(chosen.to);seenMain.add(chosen.to);
    if(chosen.to==='__END__'||String(chosen.to).startsWith('__YES__')||String(chosen.to).startsWith('__NEXT__'))break;
    cur=chosen.to;
  }
  const mainIndex=new Map(main.map((id,i)=>[id,i])),branchLayouts=[];
  main.forEach((id,i)=>{
    const step=byId.get(id);if(!step||!processDecisionStep(step))return;
    const yesEdge=edges.find(x=>x.from===id&&x.label==='SÍ');
    const noEdge=edges.find(x=>x.from===id&&x.label==='NO');if(!noEdge)return;
    const yesStart=yesEdge?.to||'';
    const noStart=noEdge.to||'';
    const alt=[],seen=new Set([id]);let target=noStart,branchGuard=0;
    while(target&&target!=='__END__'&&!mainIndex.has(target)&&!seen.has(target)&&branchGuard++<nodes.length+2){
      alt.push(target);seen.add(target);
      if(String(target).startsWith('__NO__')||String(target).startsWith('__NEXT__'))break;
      const outgoing=edges.filter(x=>x.from===target);
      const chosen=outgoing.find(x=>x.label==='SÍ')||outgoing.find(x=>!x.label)||outgoing[0];
      if(!chosen)break;target=chosen.to;
    }
    const merge=mainIndex.has(target)?target:(target==='__END__'?'__END__':null);
    branchLayouts.push({decisionId:id,decisionIndex:i,yesStart,noStart,alt,merge});
  });

  // Projection-only branch metadata: preserve DF042/DF043 as the owners while making
  // the NO lane visually continuous and giving each real reconvergence one solid join point.
  branchLayouts.forEach(b=>{
    const mergeIndex=b.merge!=null?mainIndex.get(b.merge):null;
    b.yesSteps=mergeIndex!=null&&mergeIndex>b.decisionIndex?main.slice(b.decisionIndex+1,mergeIndex):[];
    b.yesPred=b.yesSteps.length?b.yesSteps[b.yesSteps.length-1]:b.decisionId;
    b.noPred=b.alt.length?b.alt[b.alt.length-1]:b.decisionId;
    const noChain=[b.decisionId,...b.alt,b.merge].filter(Boolean);
    for(let i=0;i<noChain.length-1;i++){
      const routeEdge=edges.find(x=>x.from===noChain[i]&&x.to===noChain[i+1]);
      if(routeEdge)routeEdge.route='NO';
    }
  });

  const gaps=Array(Math.max(0,main.length-1)).fill(1);
  branchLayouts.forEach(b=>{
    const mi=b.merge!=null?mainIndex.get(b.merge):null;
    if(mi==null||mi<=b.decisionIndex)return;
    const available=Math.max(0,mi-b.decisionIndex-1),extra=Math.max(0,b.alt.length-available);
    gaps[b.decisionIndex]=(gaps[b.decisionIndex]||1)+extra;
  });
  const positions=new Map();let col=1;
  main.forEach((id,i)=>{positions.set(id,{row:1,col});if(i<gaps.length)col+=gaps[i]});
  branchLayouts.forEach(b=>{
    const origin=positions.get(b.decisionId);if(!origin)return;
    b.alt.forEach((id,i)=>positions.set(id,{row:2,col:origin.col+i+1}));
  });

  let maxCol=Math.max(1,...Array.from(positions.values(),p=>p.col)),unplaced=0;
  nodes.forEach(n=>{
    if(positions.has(n.id))return;
    if(n.id==='__END__'){positions.set(n.id,{row:1,col:++maxCol});return}
    positions.set(n.id,{row:3,col:++maxCol});unplaced++;
  });
  const rows=unplaced?3:(branchLayouts.some(b=>b.alt.length)?2:1);
  const maxCols=Math.max(1,...Array.from(positions.values(),p=>p.col));
  return {nodes,edges,cols:maxCols,rows,positions,branchLayouts};
}
// FN-940223
function processNodeIconName(s){
  const type=String(s?.step_type||''),manual=normalizeArray(s?.manual_actions).map(String),inputs=normalizeArray(s?.inputs).map(String),outputs=normalizeArray(s?.outputs).map(String),tool=String(s?.tool||'');
  if(type==='ST04')return 'decision';
  if(type==='ST05')return 'approval';
  if(type==='ST03')return 'system';
  if(type==='ST06')return 'wait';
  if(type==='ST07')return 'handoff';
  if(type==='ST08')return 'subprocess';
  if(type==='ST01')return 'start';
  if(type==='ST09')return 'end';
  if(manual.includes('REKEY')||manual.includes('UPLOAD')||manual.includes('UPDATE_STATUS')||outputs.includes('RECORD')&&tool==='ERP')return 'record';
  if(manual.includes('COMPARE'))return 'compare';
  if(manual.includes('CHECK'))return 'check';
  if(inputs.includes('EMAIL')||inputs.includes('PDF')||tool==='EMAIL')return 'document';
  return 'task';
}
// FN-940224
function processNodeIconSvg(name){
  const icons={
    start:'<path d="M8 5v14l11-7z"/>',
    end:'<path d="M6 4v16M7 5h10l-2.5 4L17 13H7"/>',
    document:'<path d="M7 3h7l4 4v14H7zM14 3v5h5M9.5 12h6M9.5 16h6"/>',
    check:'<path d="M6 4h12v16H6zM9 9h6M9 13l2 2 4-5"/>',
    compare:'<path d="M5 7h11M13 4l3 3-3 3M19 17H8M11 14l-3 3 3 3"/>',
    decision:'<path d="M12 3l8 9-8 9-8-9zM8.5 12h7M12 8.5V15.5"/>',
    approval:'<path d="M12 3l7 3v5c0 4.5-2.7 8-7 10-4.3-2-7-5.5-7-10V6zM8.5 12l2.2 2.2 4.8-5"/>',
    system:'<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>',
    record:'<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',
    wait:'<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
    handoff:'<path d="M4 8h13M14 5l3 3-3 3M20 16H7M10 13l-3 3 3 3"/>',
    subprocess:'<rect x="4" y="6" width="16" height="12" rx="2"/><path d="M8 10h8M8 14h8"/>',
    task:'<path d="M6 5h12v14H6zM9 9h6M9 13h6"/>'
  };
  return '<span class="process-node-icon process-node-icon-'+attr(name)+'" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false">'+(icons[name]||icons.task)+'</svg></span>';
}
// FN-940225
function graphNodeCard(e,s,i,fr,tab='cliente',readonly=false){
  const decision=processDecisionStep(s),steps=activeSteps(e),iconName=processNodeIconName(s),typeClass='step-type-'+String(s.step_type||'generic').toLowerCase();
  const frOn=fr.filter(f=>processRefIncludes(f.affected_steps,s.id));
  const risks=(e.risks||[]),riskOn=risks.filter(r=>processRefIncludes(r.step_ids,s.id));
  const economics=e.economicInputs||[],money=economics.filter(x=>processRefIncludes(x.step_ids,s.id));
  const dest=id=>id==='__END__'?'Fin del proceso':(steps.find(x=>x.id===id)?.step_name||'Destino pendiente');
  const actions=readonly?'':'<div class="flow-step-tools">'
    +'<button type="button" data-move-step-up="'+attr(s.id)+'" '+(i===0?'disabled':'')+'>←</button>'
    +'<button type="button" data-move-step-down="'+attr(s.id)+'" '+(i===steps.length-1?'disabled':'')+'>→</button>'
    +'<button type="button" data-edit-step="'+attr(s.id)+'">Editar</button>'
    +'<button type="button" class="danger-text" data-delete-step="'+attr(s.id)+'">Eliminar</button></div>';
  const route=decision?'<div class="graph-route-controls">'
    +'<button type="button" class="route-yes" data-graph-edit-route="'+attr(s.id)+'" data-graph-route-kind="yes"><b>SÍ</b><span>→ '+esc(dest(s.normal_next_step))+'</span></button>'
    +'<button type="button" class="route-no" data-graph-edit-route="'+attr(s.id)+'" data-graph-route-kind="no"><b>NO</b><span>→ '+esc(dest(s.exception_path?.destination_step))+'</span></button></div>':'';
  const layerAction=readonly?'':tab==='fricciones'?'<button type="button" data-add-friction-step="'+attr(s.id)+'">+ Añadir fricción</button>':
    tab==='riesgos'?'<button type="button" data-add-risk-step="'+attr(s.id)+'">+ Añadir riesgo</button>':
    tab==='impacto'?'<button type="button" data-add-economic-step="'+attr(s.id)+'">+ Añadir impacto</button>':'';
  const badge=(kind,label,editAttr)=>readonly
    ?'<span class="'+kind+'-badge" title="'+attr(label)+'"><span class="process-node-link-text">'+esc(label)+'</span></span>'
    :'<button type="button" class="'+kind+'-badge" '+editAttr+' title="'+attr(label)+'"><span class="process-node-link-text">'+esc(label)+'</span></button>';
  const linkItems=
    frOn.map(x=>{const label='Fricción · '+labelFrom('OS_FRICTION_TYPE',x.friction_type);return badge('friction',label,'data-edit-friction="'+attr(x.id)+'"')}).join('')
    +riskOn.map(x=>{const label='Riesgo · '+(x.description||x.category);return badge('risk',label,'data-edit-risk-index="'+risks.indexOf(x)+'"')}).join('')
    +money.map(x=>{const label='Impacto · '+(typeof econDriverLabel==='function'?econDriverLabel(x.driver_id):x.driver_id);return badge('economic',label,'data-edit-economic-index="'+economics.indexOf(x)+'"')}).join('');
  const compactBadge=(kind,shortLabel,fullLabel,editAttr)=>readonly
    ?'<span class="'+kind+'-badge decision-link-chip" title="'+attr(fullLabel)+'"><span>'+esc(shortLabel)+'</span></span>'
    :'<button type="button" class="'+kind+'-badge decision-link-chip" '+editAttr+' title="'+attr(fullLabel)+'" aria-label="'+attr(fullLabel)+'"><span>'+esc(shortLabel)+'</span></button>';
  const decisionLinkItems=
    frOn.map(x=>{const n=fr.indexOf(x)+1,full='Fricción '+n+' · '+labelFrom('OS_FRICTION_TYPE',x.friction_type);return compactBadge('friction','F'+n,full,'data-edit-friction="'+attr(x.id)+'"')}).join('')
    +riskOn.map(x=>{const n=risks.indexOf(x)+1,full='Riesgo '+n+' · '+(x.description||x.category);return compactBadge('risk','R'+n,full,'data-edit-risk-index="'+risks.indexOf(x)+'"')}).join('')
    +money.map(x=>{const n=economics.indexOf(x)+1,full='Impacto '+n+' · '+(typeof econDriverLabel==='function'?econDriverLabel(x.driver_id):x.driver_id);return compactBadge('economic','I'+n,full,'data-edit-economic-index="'+economics.indexOf(x)+'"')}).join('');
  const linkCount=frOn.length+riskOn.length+money.length;
  const links=linkCount?'<div class="process-node-links">'+(decision?decisionLinkItems:linkItems)+'</div>':'';
  const layerActionHtml=layerAction?'<div class="process-node-actions">'+layerAction+'</div>':'';
  const stack=links||layerActionHtml?'<div class="process-node-stack">'+links+layerActionHtml+'</div>':'';
  if(decision){
    return '<div class="graph-decision-inline '+(linkCount?'has-node-links ':'')+(layerAction?'has-layer-action ':'')+(processLayerState(e).map?'confirmed':'')+'" '+(readonly?'':'data-drag-step="'+attr(s.id)+'"')+'>'
      +actions+layerActionHtml+links
      +'<div class="graph-decision-gateway" aria-hidden="true"><div class="graph-decision-gateway-icon">'+processNodeIconSvg('decision')+'</div></div>'
      +'<div class="graph-decision-copy"><span class="boundary-kicker">Paso '+(i+1)+' · Decisión</span><h4 title="'+attr(s.step_name||'Decisión sin nombre')+'">'+esc(s.step_name||'Decisión sin nombre')+'</h4>'
      +'<p class="process-node-meta" title="'+attr((labelFrom('OS_ACTOR_ROLE',s.actor)||'—')+' · '+(labelFrom('OS_TOOL_CATEGORY',s.tool)||'—'))+'">'+esc(labelFrom('OS_ACTOR_ROLE',s.actor)||'—')+' · '+esc(labelFrom('OS_TOOL_CATEGORY',s.tool)||'—')+'</p>'
      +(num(s.active_time)?'<p>'+num(s.active_time)+' min trabajo</p>':'')+'</div></div>';
  }
  return '<div class="flow-step graph-flow-step '+typeClass+' '+(processLayerState(e).map?'confirmed':'')+'" '+(readonly?'':'data-drag-step="'+attr(s.id)+'"')+'>'
    +actions+'<div class="process-node-heading">'+processNodeIconSvg(iconName)+'<div class="process-node-title"><span class="boundary-kicker">Paso '+(i+1)+'</span><h4 title="'+attr(s.step_name||'Paso sin nombre')+'">'+esc(s.step_name||'Paso sin nombre')+'</h4></div></div>'
    +'<p class="process-node-meta" title="'+attr((labelFrom('OS_ACTOR_ROLE',s.actor)||'—')+' · '+(labelFrom('OS_TOOL_CATEGORY',s.tool)||'—'))+'">'+esc(labelFrom('OS_ACTOR_ROLE',s.actor)||'—')+' · '+esc(labelFrom('OS_TOOL_CATEGORY',s.tool)||'—')+'</p>'
    +(num(s.active_time)?'<p>'+num(s.active_time)+' min trabajo</p>':'')
    +stack+'</div>';
}
// FN-940226
function processGraphHtml(e,steps,fr,start,finish,tab='cliente',readonly=false){
  const model=processGraphData(e,steps),risks=e.risks||[],economics=e.economicInputs||[];
  const linkCountForStep=s=>processDecisionStep(s)?0:fr.filter(f=>processRefIncludes(f.affected_steps,s.id)).length
    +risks.filter(r=>processRefIncludes(r.step_ids,s.id)).length
    +economics.filter(x=>processRefIncludes(x.step_ids,s.id)).length;
  const maxLinkCount=steps.reduce((max,s)=>Math.max(max,linkCountForStep(s)),0);
  const hasLayerAction=['fricciones','riesgos','impacto'].includes(tab);
  const graphCardHeight=286+Math.max(0,maxLinkCount-1)*42+(hasLayerAction?34:0);
  const yesBranchIds=new Set(model.branchLayouts.flatMap(b=>b.yesSteps||[])),cell=n=>{
    const p=model.positions.get(n.id),step=n.kind==='step'?steps.find(x=>x.id===n.id):null,isDecision=!!step&&processDecisionStep(step),isYesBranch=yesBranchIds.has(n.id);
    const style='style="grid-row:'+p.row+';grid-column:'+p.col+'"',id='data-graph-node="'+attr(n.id)+'"';
    let html='';
    if(n.kind==='start')html=flowBoundaryNode('start',start);
    else if(n.kind==='end')html=flowBoundaryNode('end',finish);
    else if(n.kind==='pending')html=readonly?'<div class="graph-route-pending"><b>'+esc(n.route)+'</b><span>→ Destino pendiente</span></div>':'<button type="button" class="graph-route-pending" data-graph-edit-route="'+attr(n.parent)+'" data-graph-route-kind="'+(n.route==='NO'?'no':'yes')+'"><b>'+esc(n.route)+'</b><span>→ Definir destino</span></button>';
    else html=graphNodeCard(e,step,steps.indexOf(step),fr,tab,readonly);
    return '<div class="process-graph-cell '+(isDecision?'process-graph-decision-cell ':'')+(isYesBranch?'process-graph-yes-branch-cell':'')+'" '+style+' '+id+'>'+html+'</div>';
  };
  const hasBranch=model.edges.some(x=>x.label==='NO');
  const legend=hasBranch?'<div class="process-graph-legend" aria-label="Leyenda de rutas"><span class="legend-main"><i></i>Ruta SÍ / principal</span><span class="legend-alt"><i></i>Ruta NO / alternativa</span></div>':'';
  return '<div class="flow-canvas client-process-canvas process-graph-canvas '+(readonly?'process-graph-readonly':'')+'">'+legend+'<div class="process-graph-board" style="--graph-cols:'+model.cols+';--graph-rows:'+model.rows+';--graph-card-height:'+graphCardHeight+'px" data-graph-edges="'+attr(JSON.stringify(model.edges))+'" data-graph-branches="'+attr(JSON.stringify(model.branchLayouts))+'">'
    +'<svg class="process-graph-lines" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"></svg>'
    +model.nodes.map(cell).join('')+'</div></div>';
}
/* [AUNEA-FE-PROC-GRAPH-035] END */
// [AUNEA-FE-PROC-GRAPH-DATA-807] END
