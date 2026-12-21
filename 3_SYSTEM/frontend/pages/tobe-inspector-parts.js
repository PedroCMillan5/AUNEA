// [AUNEA-FE-TOBE-FICHA-PARTS-968] START — Piezas de la ficha de una actividad del TO-BE.
// PURPOSE: que la ficha diga de un vistazo cómo es hoy la actividad y muestre exactamente los
//          campos que exige lo que cambia; el resto vive en un único «Más detalle».
// SOURCE: decisión del propietario 2026-12-21 («Simplificar la ficha»). Los campos obligatorios
//         salen de tobeRequiredFields, la misma regla que la puerta de revisión: no hay otra lista.
// INPUTS: estudio, propuesta TO-BE y actividad seleccionada. OUTPUTS: HTML de la ficha.
// SIDE_EFFECTS: ninguno. CHANGE_RISK: MEDIUM.
// Orden de lectura de los campos de diseño, después de «Qué cambia».
const TOBE_DESIGN_ORDER=Object.freeze(['problemResolved','futureActor','tool','inputs','outputs',
  'controlsRisk','automationAi','humanSupervision']);
// FN-941007
function tobeTodayHtml(e,p,item){
  if(item.isAddition)return '<p class="tobe-today"><b>Hoy</b><span>No existe: actividad nueva, vinculada a «'+
    esc(item.sourceStepName||'su paso de origen')+'».</span></p>';
  const s=tobeProposalSourceSteps(e,p).find(x=>String(x.id)===String(item.sourceStepId));
  if(!s)return '<p class="tobe-today"><b>Hoy</b><span>El paso de origen no está en el AS-IS confirmado.</span></p>';
  const name=(table,v)=>v===null||v===undefined||v===''?'':
    (typeof labelFrom==='function'&&labelFrom(table,v))||String(v);
  const minutes=v=>v===null||v===undefined||v===''?'':String(v)+' min';
  const parts=[name('OS_ACTOR_ROLE',s.actor),name('OS_TOOL_CATEGORY',s.tool),
    minutes(s.active_time)&&minutes(s.active_time)+' de trabajo',
    minutes(s.wait_time)&&minutes(s.wait_time)+' de espera'].filter(Boolean);
  return '<p class="tobe-today"><b>Hoy</b><span>'+esc(parts.join(' · ')||'Sin datos registrados')+'</span></p>';
}
// Lo que decide si la ficha hay que volver a pintar: el supuesto del tiempo se marca en vivo
// (refreshTobeTimeReview) porque nace al teclear y repintar ahí robaría el cursor.
// FN-941008
function tobeRequiredSetKey(item){
  return tobeRequiredFields(item).filter(k=>k!=='futureTimeAssumption').join(',');
}
// Un campo de diseño, con su ayuda y la indicación IA de siempre.
// FN-941009
function tobeDesignFieldHtml(e,p,item,key,editable,sourceStep){
  const ro=!editable,withAi=html=>tobeWithAiHint(e,p,item,key,html);
  if(key==='problemResolved')return withAi(tobeField(item,key,
    tobeTransformationRationaleLabel(item.transformation),item.problemResolved,'textarea',ro));
  if(key==='futureActor')return withAi(tobeCatalogField(item,key,'Responsable futuro','OS_ACTOR_ROLE',ro));
  if(key==='tool')return withAi(tobeCatalogField(item,key,'Herramienta / arquitectura','OS_TOOL_CATEGORY',ro));
  if(key==='inputs'||key==='outputs')return '<div class="tobe-data-pair">'+withAi(tobeArtifactField(item,key,
    key==='inputs'?'Datos de entrada':'Datos de salida',ro,sourceStep))+'</div>';
  const labels={controlsRisk:'Control / riesgo',automationAi:'Automatización e IA',humanSupervision:'Supervisión humana'};
  return withAi(tobeField(item,key,labels[key],item[key],'textarea',ro));
}
// FN-941010
function tobeArtifactLegendHtml(){
  return '<div class="tobe-artifact-origin-legend" aria-label="Origen de los datos de entrada y salida">'+
    '<span class="tobe-artifact-origin-sample is-asis">Del estudio AS-IS</span>'+
    '<span class="tobe-artifact-origin-sample is-improvement">Nuevo en TO-BE</span>'+
    '<span class="tobe-artifact-origin-sample is-removed">Original retirado del TO-BE</span>'+
    '<span class="tobe-artifact-origin-note">Los colores identifican procedencia, no aprobación.</span></div>';
}
// Los campos de diseño partidos en dos: los que esta transformación exige y los demás.
// FN-941011
function tobeDesignFieldsSplit(e,p,item,editable,sourceStep){
  const required=new Set(tobeRequiredFields(item));
  const html=keys=>{
    if(!keys.length)return '';
    const legend=keys.some(k=>k==='inputs'||k==='outputs')?tobeArtifactLegendHtml():'';
    return legend+'<div class="form-grid tobe-design-fields">'+
      keys.map(k=>tobeDesignFieldHtml(e,p,item,k,editable,sourceStep)).join('')+'</div>';
  };
  return {required:html(TOBE_DESIGN_ORDER.filter(k=>required.has(k))),
    optional:html(TOBE_DESIGN_ORDER.filter(k=>!required.has(k)))};
}
// El único desplegable de la ficha. Conserva su estado mientras se siga en la misma actividad.
// FN-941012
function tobeMoreDetailHtml(item,sections){
  const open=auneaUiDisclosureOpen('tobeMoreDetail',item.sourceStepId,false);
  return '<details class="tobe-more-detail" id="tobeMoreDetail" data-source-step-id="'+
    attr(item.sourceStepId)+'"'+(open?' open':'')+'><summary>Más detalle'+
    '<span class="tobe-muted">El AS-IS completo, opciones de mejora, análisis IA, campos opcionales e impacto en el flujo</span>'+
    '</summary><div class="tobe-more-detail-body">'+
    sections.filter(([,body])=>body).map(([title,body,id])=>'<section class="tobe-more-section"'+
      (id?' id="'+attr(id)+'"':'')+'><h4>'+esc(title)+'</h4>'+body+'</section>').join('')+
    '</div></details>';
}
// [AUNEA-FE-TOBE-FICHA-PARTS-968] END
