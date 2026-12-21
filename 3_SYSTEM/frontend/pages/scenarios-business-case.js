// [AUNEA-FE-SCENARIOS-BUSINESS-CASE-960] START — Coste, trabajo liberado y amortización por opción.
// PURPOSE: enseñar, para la opción recomendada y para cada opción de sistema, qué tipo de trabajo es,
//          cuántas horas lleva, cuánto cuesta, cuánto trabajo libera al año y en cuánto se amortiza.
//          Las horas salen del TO-BE (una cifra por actividad que cambia); el cálculo lo hace el
//          servidor (/options-business-case). La interfaz solo presenta.
// SOURCE: CFG-P10, CFG-P02/P09, PROJECT_RULES regla 7 (la capacidad liberada no es caja), DEC-034.
// INPUTS: el diseño revisado (designEconomicsInput) y el alcance comercial guardado en Cotización.
// OUTPUTS: e.businessCase, ligado a la versión exacta del diseño, y las alternativas cotizadas.
// SIDE_EFFECTS: llamadas al servidor al pulsar «Calcular»; alternativas guardadas en el estudio.
// CHANGE_RISK: HIGH (es la cifra del cliente).
// FN-940976
function businessCaseKey(e){
  try{return JSON.stringify(designEconomicsInput(e));}catch(_){return null;}
}
// FN-940977
function currentBusinessCase(e){
  const key=businessCaseKey(e);
  return key&&e?.businessCase?.key===key?e.businessCase.data:null;
}
// FN-940978
function businessCaseOptionName(x){
  return ['ACT03','ACT04','ACT05','ACT07'].includes(x.action_id)?solutionOptionLabel(x.ai_level_id||'I0')
    :businessEngineLabel('action',x.action_id,x.action_id);
}
// FN-940979
function businessCaseScope(e){
  const scope=scenarioHoursScope(e,0);delete scope.additional_effort_hours;return scope;
}
// FN-940980
async function requestBusinessCase(e){
  const key=businessCaseKey(e);
  if(!key)throw Error('Revisa el TO-BE antes de calcular el caso de negocio.');
  const r=await fetch(state.backendUrl+'/v1/engagements/'+encodeURIComponent(e.id)+'/options-business-case',
    {method:'POST',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({...JSON.parse(key),commercial_scope:{...businessCaseScope(e),additional_effort_hours:0}})});
  const data=await r.json().catch(()=>null);
  if(!r.ok||!data)throw Error(typeof data?.detail==='string'?data.detail:'No se pudo calcular el caso de negocio.');
  const live=currentEng();
  if(live?.id!==e.id||businessCaseKey(live)!==key)throw Error('Cambió el diseño durante el cálculo. Vuelve a calcular.');
  live.businessCase={key,data,at:new Date().toISOString()};
  return data;
}
// Cada opción con horas se cotiza también como alternativa guardada: así Cotización y la tabla de
// decisión usan exactamente el mismo importe. La recomendada queda elegida si no había otra.
// FN-940981
async function priceBusinessCaseOptions(e,data){
  const o=currentDiagnosticOutput(e),source=designCostSource(e),failed=[];
  for(const x of data.options.filter(x=>x.quote&&x.hours)){
    try{
      const result=await requestScenario(currentEng(),o,{
        scenario_name:businessCaseOptionName(x)+' · TO-BE v'+source.tobe_version,
        action_id:x.action_id,functional_level_id:x.functional_level_id,ai_level_id:x.ai_level_id,
        assumptions:[],commercial_scope:scenarioHoursScope(currentEng(),x.hours),cost_source:source});
      storeAlternative(currentEng(),result);
      // Guardar puede rehacer el estudio en memoria: se vuelve a leer antes de elegir.
      const live=currentEng();
      if(x.recommended&&!(Number(live.selectedScenarioIndex)>0)){
        live.selectedScenarioIndex=(live.scenarioResults||[]).findIndex(s=>s.scenario_id===result.scenario_id)+1;
        saveState('Cotizar la opción recomendada');
      }
    }catch(err){failed.push(businessCaseOptionName(x)+': '+err.message)}
  }
  return failed;
}
// FN-940982
function businessCaseMoney(v){return v==null?'—':eur(v);}
// FN-940983
function businessCaseRow(x){
  const s=x.saving||{},q=x.quote;
  const cost=q?businessCaseMoney(q.one_off_eur)+(q.ai_uplift_pct?' <span class="field-help">(+'+num(q.ai_uplift_pct)+' % IA)</span>':''):
    '<span class="field-help">'+esc(x.missing||'Sin precio')+'</span>';
  const freed=s.hours==null?'—':num(s.hours)+' h/año'+(s.complete===false?' <span class="field-help">(parcial)</span>':'');
  const payback=x.payback_months==null?(s.eur!=null&&s.eur<=0?'No se amortiza con el trabajo liberado':'—'):num(x.payback_months)+' meses';
  return '<tr'+(x.recommended?' class="recommended" data-business-case-recommended="1"':'')+' data-business-case-option="'+
    attr(x.action_id+'-'+(x.ai_level_id||'I0'))+'"><th>'+esc(businessCaseOptionName(x))+(x.recommended?' <b>· Recomendada</b>':'')+
    '</th><td>'+(x.hours==null?'Precio fijo':num(x.hours)+' h')+'</td><td>'+cost+'</td><td>'+freed+'</td><td>'+
    businessCaseMoney(s.eur)+'</td><td>'+payback+'</td></tr>';
}
// FN-940984
function businessCaseTable(data){
  const gaps=[...new Set(data.options.flatMap(x=>x.saving?.complete===false?x.saving.gaps||[]:[]))];
  return '<div class="table-wrap"><table class="business-case" data-business-case="1"><thead><tr><th>Opción</th><th>Horas</th>'+
    '<th>Coste de implantación</th><th>Trabajo liberado</th><th>Valor del trabajo liberado al año</th><th>Amortización</th></tr></thead><tbody>'+
    data.options.map(businessCaseRow).join('')+'</tbody></table></div>'+
    '<p class="field-help">'+esc(data.note)+' La espera no se valora en euros.</p>'+
    (gaps.length?'<p class="field-help">Ahorro parcial: '+gaps.map(esc).join(' ')+'</p>':'');
}
// FN-940985
function businessCasePanel(e,o){
  const data=currentBusinessCase(e),source=typeof designCostSource==='function'?designCostSource(e):null;
  const button=state.uiMode==='INTERNAL'&&source&&o?.risk_result?.residual_level!=='R3'?
    '<form id="scenarioHours" class="aunea-ui-mt-12"><button class="btn btn-primary" type="submit">'+
    (data?'Recalcular':'Calcular')+' coste, ahorro y amortización</button></form>'+
    '<p id="scenarioHoursStatus" class="field-help" aria-live="polite"></p>':'';
  const why=o?.risk_result?.residual_level==='R3'?'El riesgo residual es crítico: el precio no se autoriza hasta revisar los controles.':
    !source?'Se calcula en cuanto el TO-BE esté revisado. Las horas salen de cada actividad que cambia.':
    'Las horas salen del TO-BE: cada actividad que cambia lleva las suyas, automáticas o ajustadas por ti.';
  return section('Coste, ahorro y amortización por opción',why,
    (data?businessCaseTable(data):'')+button+(source?' <button type="button" class="btn btn-small btn-outline" data-page="tobe">Ajustar horas en el TO-BE</button>':''));
}
// El precio de la recomendada, con sus horas, para la cabecera de Recomendación.
// FN-940987
function businessCaseRecommendedPrice(e){
  const x=(currentBusinessCase(e)?.options||[]).find(o=>o.recommended&&o.quote);
  return x?eur(x.quote.one_off_eur)+(x.hours!=null?' · '+num(x.hours)+' h':''):null;
}
// FN-940986
function bindBusinessCase(){
  const form=document.getElementById('scenarioHours'),status=document.getElementById('scenarioHoursStatus');
  if(!form)return;
  form.onsubmit=async ev=>{
    ev.preventDefault();
    const button=form.querySelector('button[type="submit"]');
    button.disabled=true;status.textContent='Calculando coste, ahorro y amortización de cada opción…';
    try{
      const data=await requestBusinessCase(currentEng());
      const failed=await priceBusinessCaseOptions(currentEng(),data);
      markDirty('Caso de negocio por opción calculado');render();
      if(failed.length)toast('No se han podido cotizar todas las opciones. '+failed[0]);
    }catch(err){status.textContent=err.message;button.disabled=false;}
  };
}
// [AUNEA-FE-SCENARIOS-BUSINESS-CASE-960] END
