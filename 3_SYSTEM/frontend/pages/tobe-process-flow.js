// [AUNEA-FE-TOBE-PROCESS-FLOW-964] START — El proceso futuro de arriba abajo, con sus ramas y acciones.
// PURPOSE: la columna izquierda del TO-BE. Sustituye a las pestañas P1…P6, al conmutador
//          «Revisión por actividad / Mapa TO-BE» y al lienzo libre: el proceso se ve y se diseña
//          en el mismo sitio donde se elige la actividad que se detalla a la derecha.
// SOURCE: decisión del propietario 2026-12-21 «Flujo vertical + ficha»; domain/tobe-flow-edit.js.
// INPUTS: estudio y borrador TO-BE. OUTPUTS: HTML. SIDE_EFFECTS: ninguno. CHANGE_RISK: MEDIUM.
// El panel de contexto se queda como lo dejó el consultor entre repintados (preferencia de pantalla).
let __auneaTobeContextOpen=false;
// FN-941001
function tobeProcessFlowRouteName(e,p,id,labels){
  const key=String(id||'__PENDING__');
  if(key==='__END__')return 'Fin del proceso';
  if(key==='__PENDING__')return 'Sin conectar';
  return (labels.get(key)?labels.get(key)+' · ':'')+tobeFlowItemName(tobeFlowItem(e,p,key));
}
// FN-941002
function tobeProcessFlowHtml(e,p){
  const editable=tobeEditable(p),order=tobeFlowOrder(e,p),f=tobeFlowOwner(e,p),
    selectedId=tobeFlowItemId(tobeSelectedItem(e,p)),integrity=tobeFlowIntegrity(e,p),
    labels=new Map(),live=order.filter(x=>!x.retired);
  live.forEach((x,i)=>labels.set(x.id,'P'+(i+1)));
  const plus=id=>editable?'<button type="button" class="tobe-pf-insert" data-tobe-insert-after="'+attr(id)+
    '" title="Insertar una actividad nueva aquí" aria-label="Insertar una actividad después de '+
    attr(tobeFlowItemName(tobeFlowItem(e,p,id)))+'">+</button>':'';
  const rows=order.map(row=>{
    const item=tobeFlowItem(e,p,row.id);
    if(!item)return '';
    const name=tobeFlowItemName(item);
    if(row.retired){
      const into=f.mergedInto?.[row.id];
      return '<li class="tobe-pf-row is-retired"><span class="tobe-pf-name">'+esc(name)+'</span>'+
        '<span class="tobe-pf-tag">'+(into?'✕ se junta con '+esc(labels.get(String(into))||tobeFlowItemName(tobeFlowItem(e,p,into))):'✕ retirada')+'</span></li>';
    }
    const issue=tobeActivityDesignIssue(item),decision=tobeFlowIsDecision(e,p,row.id),r=f.routes[row.id]||{};
    const branches=decision?'<ul class="tobe-pf-branches">'+
      '<li data-tobe-flow-route="normal"><b>SÍ</b> → '+esc(tobeProcessFlowRouteName(e,p,r.normal,labels))+'</li>'+
      '<li data-tobe-flow-route="exception"><b>NO</b> → '+esc(tobeProcessFlowRouteName(e,p,r.exception,labels))+'</li></ul>':'';
    return '<li class="tobe-pf-row'+(row.id===selectedId?' is-selected':'')+(row.reachable?'':' is-orphan')+'">'+
      (row.branch?'<span class="tobe-pf-branch">Si la respuesta es '+row.branch+'</span>':'')+
      '<button type="button" class="tobe-pf-step" data-tobe-select="'+attr(row.id)+'" aria-pressed="'+(row.id===selectedId)+'">'+
        '<b>'+esc(labels.get(row.id))+'</b> <span class="tobe-pf-name">'+esc(name)+'</span>'+
        '<span class="tobe-pf-tag">'+(decision?'◇ ':'')+esc(item.transformation||'Sin decidir')+'</span>'+
        '<span class="tobe-pf-state" data-tobe-activity-state="'+(issue?'pendiente':'hecha')+'">'+
          (issue?'falta':'✓')+'</span>'+
        (row.reachable?'':'<span class="tobe-pf-warn">Desconectada del inicio</span>')+
      '</button>'+branches+(decision?'':plus(row.id))+'</li>';
  }).join('');
  return '<section class="tobe-process-flow" aria-label="Proceso futuro">'+
    '<h2>Proceso futuro</h2>'+(typeof tobeHoursTotalHtml==='function'?tobeHoursTotalHtml(p):'')+
    '<p class="tobe-muted">Pulsa una actividad para diseñarla a la derecha. Con «+» insertas una nueva en ese punto.</p>'+
    (integrity?'<p class="notice warn" role="status">'+esc(integrity)+'</p>':'')+
    '<ol class="tobe-pf-list"><li class="tobe-pf-boundary">● Inicio</li>'+rows+
    '<li class="tobe-pf-boundary">● Fin</li></ol></section>';
}
// Acciones sobre el proceso de la actividad seleccionada. Desactivadas dicen por qué.
// FN-941003
function tobeFlowActionsHtml(e,p,item){
  if(!tobeEditable(p)||!item||item.transformation==='Se elimina')return '';
  const id=tobeFlowItemId(item),btn=(attrName,label,can)=>
    '<button type="button" class="btn btn-outline btn-small" '+attrName+'="'+attr(id)+'"'+
      (can.ok?'':' disabled title="'+attr(can.reason)+'"')+'>'+label+'</button>';
  const ok={ok:true};
  return '<div class="tobe-flow-edit-actions" aria-label="Cambiar el proceso">'+
    btn('data-tobe-move-up','↑ Subir',tobeCanMoveUp(e,p,id))+
    btn('data-tobe-move-down','↓ Bajar',tobeCanMoveDown(e,p,id))+
    btn('data-tobe-merge','Juntar con la siguiente',tobeCanMerge(e,p,id))+
    btn('data-tobe-retire','Retirar del TO-BE',ok)+'</div>';
}
// [AUNEA-FE-TOBE-PROCESS-FLOW-964] END
