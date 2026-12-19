// [AUNEA-FE-PG11-GUIDED-NAV-266] START — navigation derives from selected owner.
// FN-940104
function tobeGuidedNavHtml(e,p){
  const guidedItems=[...(p.items||[]),...tobeAddedSteps(p)],
    focused=tobeSelectedItem(e,p),selectedId=tobeFlowItemId(focused),
    focusedIndex=Math.max(0,guidedItems.findIndex(x=>tobeFlowItemId(x)===selectedId));
  const modeButton=(mode,label)=>auneaUiModeButton(
    'data-tobe-mode-switch',mode,label,__auneaTobeMode===mode);
  return '<nav class="tobe-guided-nav" aria-label="Navegación del diseño TO-BE">'+
    '<div class="tobe-guided-modes">'+modeButton('guided','Revisión por actividad')+
    modeButton('map','Mapa TO-BE')+'</div>'+
    '<div class="tobe-guided-tabs" aria-label="Actividades del proceso">'+
    // La pestaña dice si esa actividad está configurada. Antes sólo señalaba cuál estabas
    // mirando, así que para saber cuántas te faltaban había que bajar a la última pantalla.
    // El estado sale de tobeActivityDesignIssue, la misma que cuenta «N de M configuradas».
    guidedItems.map((step,i)=>{
      const lista=tobeAssistantActivityState(step)==='hecha';
      return '<button type="button" class="btn btn-outline btn-small '+
      (tobeFlowItemId(step)===selectedId?'is-selected':'')+'" data-tobe-select="'+
      attr(tobeFlowItemId(step))+'" aria-pressed="'+String(tobeFlowItemId(step)===selectedId)+'"'+
      ' data-tobe-activity-state="'+(lista?'hecha':'pendiente')+'"'+
      // title y no un texto oculto: no existe una clase de sólo-lectores en el sistema y crearla
      // movería su línea base por un adorno. El título es nativo y lo leen las ayudas técnicas.
      ' title="'+attr(tobeFlowItemName(step))+' · '+(lista?'configurada':'pendiente')+'">'+
      '<b>P'+(i+1)+'</b> '+esc(tobeFlowItemName(step).split(/\s+/).slice(0,3).join(' '))+
      // El ✓ se emite siempre, vacío mientras está pendiente: el refresco en vivo cambia sólo su
      // texto y nunca crea ni borra nodos dentro de un botón que puede tener el foco.
      '<span class="tobe-activity-state" aria-hidden="true">'+(lista?'✓':'')+'</span>'+
      '</button>';}).join('')+'</div>'+
    '<div class="tobe-guided-switch"><span class="tobe-muted">Actividad '+
      (focusedIndex+1)+' de '+guidedItems.length+'</span>'+
    '</div></nav>';}
// [AUNEA-FE-PG11-GUIDED-NAV-266] END
