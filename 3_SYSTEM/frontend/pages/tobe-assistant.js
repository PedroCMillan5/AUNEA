// [AUNEA-FE-PG11-ASSISTANT-595] START — el asistente fijo de la página más densa del producto.
// La página mide 5.922 px (6,6 pantallas) para UNA actividad, y se recorre seis veces. El bloque
// de orientación decía qué hacer, pero se perdía al primer scroll, y el panel que resume el
// progreso vive a 5.600 px, en la última pantalla. Resultado: a mitad de página nadie sabe dónde
// está, qué lleva hecho ni qué toca.
// Esto no es una navegación nueva ni un segundo modelo de progreso: es el mismo bloque, pegado al
// viewport, leyendo de las mismas funciones que la puerta de revisión. Si tuviera lógica propia
// podría decir «ya está» mientras el botón sigue bloqueado, que es justo el fallo que arregla.
// El estado plegado vive en una variable de módulo, igual que __auneaTobeMode en esta misma
// página, en vez de abrir una quinta clave de localStorage para una preferencia de pantalla.
let __auneaTobeAssistantOpen=false;
// Las partes que cambian mientras se trabaja, en una sola función. La pinta el render y la
// vuelve a leer refreshTobeAssistant cada vez que el autoguardado vuelca, para que el asistente
// no se quede describiendo el minuto cero mientras el consultor cierra actividades.
// Mismas funciones que la puerta de revisión: no hay un segundo modelo de progreso.
// FN-940107
function tobeAssistantLive(e,p,blockers,editable){
  // Las actividades añadidas en el TO-BE cuentan igual que las heredadas del AS-IS: contar sólo
  // p.items hacía que el asistente dijera «3 de 6» con una séptima actividad sin configurar.
  const activityItems=[...(p.items||[]),...tobeAddedSteps(p)],items=activityItems;
  const list=Array.isArray(blockers)?blockers:[];
  const focused=tobeSelectedItem(e,p),focusedId=focused?String(tobeFlowItemId(focused)):'';
  const index=items.findIndex(x=>String(tobeFlowItemId(x))===focusedId);
  const hechas=items.filter(x=>!tobeActivityDesignIssue(x)).length;
  const where=focused
    ?'Actividad '+(index+1)+' de '+items.length+' · '+
      (focused.isAddition?focused.stepName||'Actividad nueva':focused.sourceStepName||'sin nombre')
    :'Sin actividad seleccionada';
  // Qué toca ahora, y cómo se hace. Se prioriza la actividad en pantalla: mandar a otra cuando la
  // que miras está incompleta sería moverte sin motivo.
  const mine=list.find(b=>String(b.id)===focusedId)||list[0]||null;
  const owner=mine?items.find(x=>String(tobeFlowItemId(x))===String(mine.id)):null;
  const pendingKey=owner?tobePendingFieldKey(owner):null;
  const nowHtml=!editable
    ?'Esta versión ya no se edita. Para cambiarla, crea una nueva versión del diseño.'
    :!mine
      ?'<b>No falta nada.</b> <button type="button" class="link-btn" data-tobe-advance="1">'+
        'Marcar el diseño como revisado</button>'
      :'<b>Ahora:</b> '+esc(mine.message)+' '+
        (String(mine.id)===focusedId
          ?'<button type="button" class="link-btn" data-tobe-jump="tobeStepDesign" data-tobe-pending="1">Ir al campo</button>'
          :tobePendingAction(mine,'Ir a '+mine.name));
  const howHtml=editable&&pendingKey
    ?'<b>Cómo se hace:</b> '+esc(tobeFieldHelp(pendingKey,owner))
    :'';
  const leftHtml=editable&&list.length
    ?'Quedan '+list.length+(list.length===1?' punto':' puntos')+
      ' por resolver. Lo que escribas se guarda solo.'
    :'';
  return {where,progress:hechas+' de '+items.length+' configuradas',nowHtml,howHtml,leftHtml};
}
// Estado de una actividad para la pestaña P1…P6 y para el refresco en vivo, en un solo sitio.
// FN-940106
function tobeAssistantActivityState(item){
  return tobeActivityDesignIssue(item)?'pendiente':'hecha';
}
// FN-940105
function tobeAssistantHtml(e,p,blockers,editable){
  const live=tobeAssistantLive(e,p,blockers,editable);
  // El detalle de lo que falta, actividad por actividad, es el panel [data-tobe-blockers]: ya
  // existía, lo refresca refreshTobePendingWork sin repintar y vivía en la guía, donde repetía
  // palabra por palabra lo que dice el asistente. Vive aquí y en un solo sitio; el estado de cada
  // actividad lo llevan además las pestañas P1…P6 con su ✓.
  const lista=editable
    ?'<div class="tobe-blockers tobe-assistant-blockers" role="status" data-tobe-blockers'+
      ((Array.isArray(blockers)?blockers:[]).length?'':' hidden')+'>'+tobeBlockersMarkup(blockers)+'</div>'
    :'';
  // Qué hace cada sección y cuál es la única que escribe. Vivía en la guía, que se perdía al
  // primer scroll; aquí queda a mano y se pliega cuando ya no hace falta.
  const secciones='<p class="tobe-assistant-sections">'+
    '<b>Hoy</b> cómo funciona ahora. · <b>Problemas y propuestas</b> lo que las reglas y la IA te proponen. · '+
    '<b>Diseño futuro</b> lo único que escribe en el TO-BE: sólo los datos que exige «Qué cambia». · '+
    '<b>Más detalle</b> el AS-IS completo, las opciones de mejora y los datos opcionales.</p>';
  const cierre='<p class="tobe-assistant-end">Las rutas de cada actividad se editan en su ficha, '+
    'bajo «Rutas». Cuando no falte nada, marca el diseño como revisado y apruébalo para '+
    'cliente. Eso abre «AS-IS vs TO-BE» y el resto del trabajo interno.</p>';
  // Los tres párrafos vivos se emiten siempre, vacíos y ocultos cuando no aplican: así el
  // refresco escribe dentro de nodos que ya existen y no tiene que insertar ni borrar elementos
  // bajo el cursor del consultor.
  const vivo=(cls,html)=>'<p class="'+cls+'" data-tobe-assistant-live'+(html?'':' hidden')+'>'+
    html+'</p>';
  return '<aside class="tobe-assistant" data-tobe-assistant'+
    (__auneaTobeAssistantOpen?'':' data-tobe-assistant-collapsed="1"')+
    ' aria-label="Asistente del diseño TO-BE">'+
    '<div class="tobe-assistant-head">'+
      '<span class="tobe-assistant-where">'+esc(live.where)+'</span>'+
      '<span class="tobe-assistant-progress">'+esc(live.progress)+'</span>'+
      '<button type="button" class="link-btn" data-tobe-assistant-toggle="1" aria-expanded="'+
        (__auneaTobeAssistantOpen?'true':'false')+'">'+
        (__auneaTobeAssistantOpen?'Ocultar ayuda':'Mostrar ayuda')+'</button>'+
    '</div>'+
    vivo('tobe-assistant-now',live.nowHtml)+
    '<div class="tobe-assistant-body">'+
      vivo('tobe-assistant-how',live.howHtml)+
      vivo('tobe-assistant-left',live.leftHtml)+
      lista+secciones+cierre+
    '</div>'+
  '</aside>';
}
// [AUNEA-FE-PG11-ASSISTANT-595] END
