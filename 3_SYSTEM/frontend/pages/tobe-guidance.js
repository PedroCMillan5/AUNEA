// [AUNEA-FE-PG11-FIELD-GUIDANCE-246] START — field help never persists as data.
const TOBE_FIELD_HELP={
 transformation:'Es el primer campo: lo que elijas aquí decide qué más te va a pedir esta actividad.',
 stepName:'Nombra la actividad futura con una acción y un resultado claros.',
 problemResolved:'Explica qué problema diagnosticado resuelve esta decisión, por qué y con qué evidencia.',
 futureActor:'Indica el rol responsable en el proceso futuro; no inventes nombres ni responsables.',
 tool:'Indica la herramienta o sistema sólo si existe decisión o evidencia que lo respalde.',
 inputs:'Describe qué datos o documentos entran en este paso y de dónde proceden.',
 outputs:'Describe qué resultado, documento o registro produce este paso y su destinatario.',
 automationAi:'Distingue qué se automatiza con reglas y qué requiere IA, si corresponde.',
 humanSupervision:'Indica quién valida, autoriza o atiende excepciones y en qué momento.',
 controlsRisk:'Describe los riesgos aplicables, controles previstos y pruebas de cumplimiento.',
 futureTime:'Escribe los minutos de trabajo previstos para una ejecución. Deja el campo vacío si careces de una estimación.',
 futureTimeAssumption:'Si indicas un tiempo, explica qué cambia y en qué observación o supuesto te basas.'
};
// [AUNEA-FE-PG11-TRANSFORMATION-UX-258] START
// Same persisted field in every state; only its visible label, guidance and
// validation vary. Switching transformation must never clear a draft value.
// FN-940079
function tobeTransformationRationaleLabel(transformation){
  switch(String(transformation||'')){
    case 'Se mantiene':return 'Motivo para conservar la actividad';
    case 'Se elimina':return 'Motivo para retirar la actividad del TO-BE';
    case 'Se modifica':return 'Motivo de la modificación y problema que resuelve';
    case 'Se automatiza':return 'Problema que resuelve la automatización';
    case 'Se asiste con IA':return 'Problema que resuelve la asistencia con IA';
    case 'Requiere decisión humana':return 'Motivo de la decisión humana';
    case 'Se incorpora control':return 'Riesgo o problema que resuelve el control';
    default:return 'Motivo del diseño futuro';
  }
}
// FN-940078
function tobeMeaningfulRationale(value){
  return !!String(value??'').trim()&&
    !/^(?:no|n\/a|ninguno|sin definir|pendiente|—)$/i.test(String(value).trim());
}
// [AUNEA-FE-PG11-TRANSFORMATION-UX-258] END
// FN-940077
function tobeFieldHelp(key,item){
 if(key==='problemResolved'&&item?.transformation==='Se mantiene')
   return 'Explica por qué debe mantenerse la actividad sin rediseño, con qué evidencia y cómo se controlan sus hallazgos.';
 if(key==='problemResolved'&&item?.transformation==='Se elimina')
   return 'Justifica por qué se elimina la actividad y cómo se mantienen sus controles, datos y obligaciones.';
 if(key==='problemResolved'&&item?.transformation==='Se modifica')
   return 'Describe qué cambia respecto al AS-IS, qué problema documentado atiende y cuál es la justificación.';
 if(key==='problemResolved'&&item?.transformation==='Se automatiza')
   return 'Indica qué tarea manual se automatizaría, la necesidad diagnosticada y la evidencia disponible.';
 if(key==='problemResolved'&&item?.transformation==='Se asiste con IA')
   return 'Indica qué tarea necesita asistencia de IA y qué problema documentado atiende.';
 if(key==='problemResolved'&&item?.transformation==='Requiere decisión humana')
   return 'Explica por qué se necesita una decisión humana y qué riesgo o excepción debe atender.';
 if(key==='problemResolved'&&item?.transformation==='Se incorpora control')
   return 'Indica el riesgo detectado y el control que se propone incorporar.';
 return TOBE_FIELD_HELP[key]||'Describe la información solicitada y su justificación.';
}
// FN-940076
function tobeField(item,key,label,value,type='text',disabled=false){
 const help=tobeFieldHelp(key,item),raw=String(value??'');
 const suspect=/^(no|n\/a|ninguno)$/i.test(raw.trim())&&['problemResolved','automationAi','humanSupervision','controlsRisk'].includes(key);
 const warning=suspect?'<p class="field-help">Valor heredado sin explicación («'+esc(raw)+'»). Revísalo: no equivale a una justificación.</p>':'';
 const shown=raw; // Never silently discard legacy consultant/AI text while editing.
 const required=tobeFieldRequired(item,key),aria=required?' aria-required="true"':'';
 // La ayuda vivía sólo en el placeholder, así que desaparecía al empezar a escribir, que es
 // cuando se necesita. Se queda también ahí para el campo vacío, y además se ve siempre.
 // Estaba sólo en el placeholder y desaparecía al empezar a escribir, que es cuando se necesita.
 // Pasa a verse siempre bajo la etiqueta, y SALE del placeholder: una sola copia, no dos.
 const guidance=help?'<p class="field-help">'+esc(help)+'</p>':'';
 return '<div class="field"'+(key==='problemResolved'?' data-tobe-rationale-wrapper="1"':'')+
   (required?' data-tobe-required="1"':'')+
   '><label'+(key==='problemResolved'?' data-tobe-rationale-label="1"':'')+'>'+esc(label)+
   tobeRequiredMark(item,key)+'</label>'+guidance+
 (type==='textarea'?'<textarea data-tobe-item="'+attr(item.id)+'" data-tobe-field="'+attr(key)+'"'+aria+' '+(disabled?'disabled':'')+'>'+esc(shown)+'</textarea>':
 '<input data-tobe-item="'+attr(item.id)+'" data-tobe-field="'+attr(key)+'" value="'+attr(shown)+'"'+aria+' '+(disabled?'disabled':'')+'>')+
   warning+'</div>';
}
// [AUNEA-FE-PG11-FIELD-GUIDANCE-246] END
