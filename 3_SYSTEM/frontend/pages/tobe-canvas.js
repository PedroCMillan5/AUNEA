// __AUNEA_PG11_FUTURE_FLOW_MODULE__
// [AUNEA-FE-PG11-FREE-CANVAS-248] START — persisted visual positions
// are separate from flow.routes. The confirmed AS-IS is never mutated.
// FN-940092
function tobeCanvasHtml(e,p){
  const steps=tobeFutureSteps(e,p);
  if(typeof processGraphData!=='function')
    return auneaNoticeMessage('warn','No está disponible el mapa; no se modificaron datos.');
  const graph=processGraphData(e,steps),selected=tobeSelectedItem(e,p),
    flow=tobeFlowOwner(e,p),editable=tobeEditable(p);
  const placements=graph.nodes.map(n=>{
    const pos=graph.positions.get(n.id);
    if(!pos)return null;
    const saved=flow.positions?.[String(n.id)];
    const x=saved&&Number.isFinite(Number(saved.x))?Number(saved.x):24+Math.max(0,pos.col-1)*272;
    const y=saved&&Number.isFinite(Number(saved.y))?Number(saved.y):40+Math.max(0,pos.row-1)*325;
    return {node:n,x:Math.max(0,Math.min(10000,Math.round(x))),
      y:Math.max(0,Math.min(10000,Math.round(y)))};
  }).filter(Boolean);
  const boardWidth=Math.max(850,...placements.map(p=>p.x+252));
  const boardHeight=Math.max(380,...placements.map(p=>p.y+320));
  const cells=placements.map(({node:n,x,y})=>{
    const step=n.kind==='step'?steps.find(s=>String(s.id)===String(n.id)):null;
    const item=step?tobeFlowItem(e,p,String(step.id)):null;
    let content='';
    if(n.kind==='start'||n.kind==='end'){
      content='<div class="tobe-boundary flow-boundary"><b>'+
        (n.kind==='start'?'Inicio del proceso':'Fin del proceso')+
        '</b><small>TO-BE</small></div>';
    }else if(n.kind==='pending'){
      content='<div class="graph-route-pending"><b>'+esc(n.route||'Ruta')+
        '</b><span>Conexión pendiente</span></div>';
    }else if(item){
      const id=attr(step.id),isSelected=tobeFlowItemId(selected)===String(step.id),
        // Una APROBACION tambien se bifurca: puede no autorizarse. Comparar el tipo a mano
        // dejaba sin boton «Ruta NO» a las aprobaciones heredadas del AS-IS (llegan como
        // ST05 porque tobeFutureSteps hace {...source}), mientras el panel de rutas de al
        // lado si las pedia, porque usa processDecisionStep. El mapa pasa a usar la misma
        // regla que el panel: ST04, ST05 y cualquier paso con criterios declarados.
        // Las actividades añadidas traen su step_type ya resuelto (ST04 o ST02). 2026-12-14.
        decision=processDecisionStep(step);
      content='<button type="button" class="graph-flow-step tobe-graph-node'+
        (isSelected?' is-selected':'')+
        '" data-tobe-select="'+id+'" draggable="false" aria-pressed="'+String(isSelected)+
        '" aria-label="Seleccionar y mover actividad '+attr(tobeFlowItemName(item))+'">'+
        '<span class="tobe-node-count">Actividad '+(steps.indexOf(step)+1)+'</span>'+
        '<span class="tobe-node-icon">'+processNodeIconSvg(processNodeIconName(step))+'</span>'+
        '<strong>'+esc(tobeFlowItemName(item))+'</strong>'+
        auneaUiStatusLabel(item.transformation||'Pendiente de diseño','tobe-node-status')+
        '<small>'+esc((typeof labelFrom==='function'?labelFrom('OS_ACTOR_ROLE',item.futureActor):'')||
          item.futureActor||'Responsable pendiente')+'</small></button>'+
        (editable?'<div class="tobe-node-tools" aria-label="Acciones de actividad">'+
          '<button type="button" class="btn btn-outline btn-small" data-tobe-move="'+id+'" title="Mover tarjeta por el mapa">Mover</button>'+
          '<button type="button" class="btn btn-outline btn-small" data-tobe-connect="'+id+'" data-tobe-kind="normal" title="Selecciona después la actividad de destino">Conectar</button>'+
          (decision?'<button type="button" class="btn btn-outline btn-small" data-tobe-connect="'+id+'" data-tobe-kind="exception" title="Conectar ruta NO">Ruta NO</button>':'')+
          (item.isAddition?'<button type="button" class="btn btn-outline btn-small" data-tobe-discard-added="'+id+'" title="Descartar sólo esta actividad nueva">Eliminar</button>':
           '<button type="button" class="btn btn-outline btn-small" data-tobe-remove-original="'+id+'" title="Retirar sólo del proceso futuro, sin alterar el AS-IS">Retirar</button>')+
          '</div>':'');
    }
    return '<div class="process-graph-cell" style="left:'+x+'px;top:'+y+
      'px" data-graph-node="'+attr(n.id)+'">'+content+'</div>';
  }).join('');
  const routes=graph.edges.some(x=>x.label==='NO')?
    '<div class="process-graph-legend"><span class="legend-main"><i></i>Ruta SÍ / principal</span><span class="legend-alt"><i></i>Ruta NO / alternativa</span></div>':'';
  return auneaUiRegionStart('diagram',{className:'tobe-canvas-viewport',
      ariaLabel:'Editor de posiciones y rutas del proceso futuro'})+
    '<div class="flow-canvas process-graph-canvas tobe-process-canvas">'+routes+
    '<div class="process-graph-board tobe-free-board" style="width:'+boardWidth+
      'px;height:'+boardHeight+'px" data-graph-edges="'+attr(JSON.stringify(graph.edges))+
      '" data-graph-branches="'+attr(JSON.stringify(graph.branchLayouts))+'">'+
    '<svg class="process-graph-lines" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"></svg>'+
    cells+'</div></div>'+auneaUiRegionEnd('diagram')+
    ((p.items||[]).some(it=>it.transformation==='Se elimina')?
      '<div class="tobe-removed-list"><b>Actividades originales propuestas para eliminar (AS-IS conservado)</b>'+
      p.items.filter(it=>it.transformation==='Se elimina').map(it=>
        '<button type="button" class="btn btn-outline" data-tobe-select="'+attr(it.sourceStepId)+'">'+
        esc(tobeFlowItemName(it))+'</button>').join('')+'</div>':'');
}
// [AUNEA-FE-PG11-FREE-CANVAS-248] END
// [AUNEA-FE-PG11-READABLE-CODES-209] START — display-only translation for inherited source codes.
// FN-940091
function tobeSourceDataExplanation(raw){
  const dictionary={EMAIL:'Correo electrónico',PDF:'Documento PDF',
    DOC:'Documento',RECORD:'Registro'};
  const codes=String(raw||'').split(',').map(x=>x.trim()).filter(Boolean);
  if(!codes.length||!codes.every(x=>Object.prototype.hasOwnProperty.call(dictionary,x)))return '';
  return '<p class="tobe-data-explanation">Significado de los códigos: '+
    esc(codes.map(x=>dictionary[x]).join(' · '))+
    '. Esta explicación no modifica los datos.</p>';
}
// [AUNEA-FE-PG11-READABLE-CODES-209] END
// __AUNEA_PG11_TRANSACTIONS_MODULE__
