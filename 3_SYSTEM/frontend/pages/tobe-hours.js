// [AUNEA-FE-TOBE-HOURS-959] START — «Horas para implantarlo» en cada actividad del TO-BE que cambia.
// PURPOSE: que cada actividad que cambia lleve las horas de construirla, ya rellenas por el servidor
//          (CFG-P10: horas de referencia del nivel repartidas por el tiempo que hoy ocupa cada una) y
//          corregibles por el consultor. La cifra ajustada manda; la automática nunca se escribe sola.
// SOURCE: CFG-P10, REF_PRICING.Reference_Hours, decisión del propietario del 21/12/2026.
// INPUTS: el TO-BE vigente y la respuesta de /implementation-hours. OUTPUTS: el campo y su nota.
// SIDE_EFFECTS: una lectura al servidor tras abrir o editar el TO-BE, solo con el servidor conectado.
// CHANGE_RISK: MEDIUM (de estas horas sale el precio).
// La sugerencia del servidor vive en memoria: nunca se escribe dentro del TO-BE versionado.
let __auneaTobeHoursSuggestion=null;
// FN-940968
function tobeHoursKey(p){
  return JSON.stringify([state.activeEngagementId,p?.version,[...(p?.items||[]),...tobeAddedSteps(p||{})].map(x=>[tobeFlowItemId(x),
    x.transformation||'',!!x.isAddition,String(x.futureTime||'')])]);
}
// FN-940969
function tobeHoursValue(value){
  const text=String(value??'').trim().replace(',','.');
  return /^\d+(?:\.\d+)?$/.test(text)?Number(text):null;
}
// FN-940970
function tobeHoursActivities(p){
  return [...(p.items||[]),...tobeAddedSteps(p)].map(item=>({step_id:tobeFlowItemId(item),
    transformation:item.transformation||'Se mantiene',added:!!item.isAddition,
    future_minutes:tobeDocumentedTime(item,null).estimated??null,
    implementation_hours:tobeHoursValue(item.implementationHours)}));
}
// FN-940971
function tobeHoursSuggested(p,item){
  const s=__auneaTobeHoursSuggestion;
  if(!s||s.key!==tobeHoursKey(p))return null;
  return s.byId?.[tobeFlowItemId(item)]??null;
}
// FN-940972
function tobeHoursNote(p,item){
  const auto=tobeHoursSuggested(p,item),own=tobeHoursValue(item.implementationHours);
  const s=__auneaTobeHoursSuggestion?.key===tobeHoursKey(p)?__auneaTobeHoursSuggestion:null;
  const basis=s?.reference_hours!=null?' Reparto de las '+num(s.reference_hours)+' h de referencia del nivel '+esc(s.level||'')+
    ' según el tiempo que hoy ocupa cada actividad.':'';
  if(own!=null)return 'Ajustada por ti.'+(auto!=null?' La automática era '+num(auto)+' h.':'');
  if(auto!=null)return 'Automática: '+num(auto)+' h.'+basis+' Escribe otra cifra si la estimas distinta.';
  if(s?.missing)return esc(s.missing);
  return 'Se rellena sola al conectar con el servidor. Puedes escribirla tú.';
}
// FN-940973
function tobeImplementationHoursHtml(p,item,editable){
  if((item.transformation||'Se mantiene')==='Se mantiene')return '';
  const auto=tobeHoursSuggested(p,item),own=tobeHoursValue(item.implementationHours);
  const note='<p class="field-help" data-tobe-hours-note="'+attr(item.id)+'">'+tobeHoursNote(p,item)+'</p>';
  if(!editable)return '<div class="tobe-time-readout"><p>Horas para implantarlo · '+
    esc(own!=null?num(own)+' h (ajustada)':auto!=null?num(auto)+' h (automática)':'Sin calcular')+'</p></div>';
  return '<div class="field" data-tobe-hours="'+attr(item.id)+'"><label>Horas para implantarlo</label>'+note+
    '<input data-tobe-item="'+attr(item.id)+'" data-tobe-field="implementationHours" inputmode="decimal" value="'+
    attr(own!=null?String(item.implementationHours):'')+'" placeholder="'+attr(auto!=null?num(auto)+' h':'')+'"></div>';
}
// FN-940974
function refreshTobeHoursField(p){
  [...(p.items||[]),...tobeAddedSteps(p)].forEach(item=>{
    const note=document.querySelector('[data-tobe-hours-note="'+CSS.escape(String(item.id))+'"]');
    if(note)note.innerHTML=tobeHoursNote(p,item);
    const input=document.querySelector('[data-tobe-hours="'+CSS.escape(String(item.id))+'"] input');
    const auto=tobeHoursSuggested(p,item);
    if(input)input.placeholder=auto!=null?num(auto)+' h':'';
  });
}
// Solo con el servidor conectado, y solo si el diseño cambió desde la última respuesta.
// FN-940975
async function requestTobeHoursSuggestion(e){
  const p=latestTobe(e);
  if(!state.backendOnline||!e||!p||!tobeEditable(p)||!currentDiagnosticOutput(e)||__auneaTobeHoursSuggestion?.key===tobeHoursKey(p))return;
  const key=tobeHoursKey(p);
  try{
    const r=await fetch(state.backendUrl+'/v1/engagements/'+encodeURIComponent(e.id)+'/implementation-hours',
      {method:'POST',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({activities:tobeHoursActivities(p)})});
    const data=await r.json().catch(()=>null);
    if(!r.ok||!data||key!==tobeHoursKey(latestTobe(e)))return;
    __auneaTobeHoursSuggestion={key,level:data.level,reference_hours:data.reference_hours,missing:data.missing,
      byId:Object.fromEntries((data.activities||[]).map(a=>[a.step_id,a.suggested_hours]))};
    if(state.activePage==='tobe')refreshTobeHoursField(p);
  }catch(_){/* Sin servidor el campo se queda manual; nada que reintentar aquí. */}
}
// [AUNEA-FE-TOBE-HOURS-959] END
