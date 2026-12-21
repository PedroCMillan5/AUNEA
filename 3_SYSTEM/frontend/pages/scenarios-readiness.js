// [AUNEA-FE-SCENARIOS-READINESS-953] START — Qué falta para comparar con precio, y las horas en Escenarios.
// PURPOSE: Que Escenarios diga, arriba y una sola vez, qué le falta para enseñar el precio de cada
//          opción, y que las horas de construcción se puedan declarar aquí mismo en vez de sólo en
//          Cotización, que va después. Medido el 20/12: la tabla repetía «Faltan horas de
//          construcción» y «Sin versión de diseño vinculada» en todas las columnas sin decir dónde
//          se arreglaba.
// SOURCE: CFG-P02/CFG-P09 (precio por hora y recargo de IA, los aplica el backend);
//         REF_PRODUCT_OPTION (qué opciones se ofrecen a cada nivel); DEC-034 (la interfaz no calcula).
// INPUTS: diagnóstico vigente, TO-BE revisado (designCostSource) y las horas que declara el consultor.
// OUTPUTS: una alternativa con implantación por opción, calculada por /v1/scenarios/compare.
// SIDE_EFFECTS: llamadas al motor; alternativas guardadas en el estudio.
// CHANGE_RISK: MEDIUM.

// El nivel funcional al que se comparan las opciones. Si el óptimo no es un sistema (rediseño,
// gobernanza) no trae nivel propio, pero el motor sigue diciendo cuál exigen las capacidades
// (required_functional_level_id); sin él las opciones de sistema no tendrían tarifa.
// FN-940941
function solutionOptionLevel(o){
  const r=o?.recommendation;
  return r?.functional_level_id||r?.required_functional_level_id||null;
}
// Las opciones que llevan horas de construcción: todas las de sistema que se ofrecen a ese nivel.
// FN-940942
function pricedSolutionOptions(o){
  return solutionOptionCatalogue(solutionOptionLevel(o));
}
// Las horas con las que están calculadas hoy las opciones, si todas comparten las mismas.
// FN-940943
function scenarioDeclaredHours(e,o){
  const hours=pricedSolutionOptions(o).map(x=>solutionOptionResult(e,o,x)?.implementation?.commercial_scope?.additional_effort_hours);
  return hours.length&&hours.every(h=>typeof h==='number'&&h>0&&h===hours[0])?hours[0]:null;
}
// Cada requisito, hecho o pendiente, con el sitio donde se arregla. Nada se deduce de textos.
// FN-940944
function scenarioReadiness(e,o){
  const options=pricedSolutionOptions(o);
  const critical=o?.risk_result?.residual_level==='R3';
  const tobe=typeof latestTobe==='function'?latestTobe(e):null;
  // Mismo criterio que implementationScenario: sin el módulo de diseño no hay fuente de coste.
  const source=typeof designCostSource==='function'?designCostSource(e):null;
  const hours=scenarioDeclaredHours(e,o);
  const compared=options.length>0&&options.every(x=>solutionOptionResult(e,o,x));
  return [
    {id:'diagnostico',done:!!o,label:'Diagnóstico calculado',page:'resultados',
      todo:'Calcula el diagnóstico sobre el AS-IS confirmado.'},
    {id:'riesgo',done:!!o&&!critical,label:'Riesgo residual no crítico',page:'resultados',
      todo:'El riesgo residual es crítico (R3): con él el precio no se autoriza de forma automática. Revisa los controles en el diagnóstico.'},
    {id:'tobe',done:!!source,label:'TO-BE revisado',page:'tobe',
      todo:!tobe?'Todavía no hay TO-BE. Las horas se estiman sobre el proceso futuro revisado.'
        :'El TO-BE está en borrador o no corresponde al diagnóstico vigente. Márcalo como revisado.'},
    {id:'horas',done:hours!=null,label:'Horas de construcción',
      todo:'Declara abajo las horas de construcción del TO-BE revisado: el precio de cada opción sale de ellas.'},
    {id:'opciones',done:compared,label:'Opciones comparadas',
      todo:'Pulsa «Comparar» para que el motor calcule cobertura y riesgo de cada opción.'}
  ];
}
// FN-940945
function scenarioReadinessPanel(e,o){
  const items=scenarioReadiness(e,o);
  const pending=items.filter(x=>!x.done);
  const row=x=>`<p class="${x.done?'ok':'pending'}" data-readiness="${x.id}"><b>${x.done?'✓':'Pendiente ·'} ${esc(x.label)}</b>`
    +(x.done?'':`<span class="field-help"> ${esc(x.todo)}</span>`
      +(x.page?` <button type="button" class="btn btn-small btn-outline" data-page="${x.page}">Ir</button>`:''))+'</p>';
  return (typeof uatStaleNotice==='function'?uatStaleNotice(e):'')+section('Qué falta para comparar con precio',
    pending.length?`Faltan ${pending.length} de ${items.length} pasos. Lo demás de esta página depende de ellos.`
      :'Todo listo: cada opción tiene su precio calculado por el motor.',
    `<div class="scenario-readiness">${items.map(row).join('')}</div>`+scenarioHoursForm(e,o));
}
// Un solo campo. Las mismas horas para todas las opciones: lo que cambia entre ellas es el
// recargo de IA, y ese lo aplica el backend.
// FN-940946
function scenarioHoursForm(e,o){
  if(state.uiMode!=='INTERNAL')return '';
  const source=typeof designCostSource==='function'?designCostSource(e):null,hours=scenarioDeclaredHours(e,o);
  // Con riesgo crítico el motor bloquea toda cotización: pedir horas sólo devolvería errores.
  if(o?.risk_result?.residual_level==='R3')
    return '<p class="field-help">Las horas de construcción se declaran aquí cuando el riesgo residual deje de ser crítico.</p>';
  if(!source)return '<p class="field-help">Las horas de construcción se declaran aquí en cuanto el TO-BE esté revisado.</p>';
  return '<form id="scenarioHours" class="form-grid aunea-ui-mt-12">'
    +`<label>Horas de construcción del TO-BE revisado <input name="additional_effort_hours" type="number" min="1" step="1" required value="${hours??''}"></label>`
    +'<p class="field-help">Valen para todas las opciones. El precio lo calcula el motor: horas por la tarifa vigente, más el recargo de cada grado de IA.</p>'
    +`<button class="btn btn-primary" type="submit">${hours?'Recalcular precios':'Calcular precios'}</button></form>`
    +'<p id="scenarioHoursStatus" class="field-help" aria-live="polite"></p>';
}
// El alcance comercial que se envía. Si ya se guardó uno en Cotización se reutilizan sus importes y
// sus casillas comprobadas; si no, todo sin comprobar y a cero, que es lo que el consultor ha
// atestiguado. El motor exige el contrato completo.
// FN-940947
function scenarioHoursScope(e,hours){
  const saved=currentImplementation(e)?.saved?.implementation?.commercial_scope||{};
  return {scope_bounded:!!saved.scope_bounded,integrations_known:!!saved.integrations_known,
    data_migration_bounded:!!saved.data_migration_bounded,tool_tco_current:!!saved.tool_tco_current,
    support_monthly_eur:saved.support_monthly_eur||0,external_one_off_eur:saved.external_one_off_eur||0,
    tool_cost_monthly_eur:saved.tool_cost_monthly_eur||0,discount_or_credit_eur:saved.discount_or_credit_eur||0,
    additional_effort_hours:hours};
}
// Una petición por opción. Si una falla, las demás siguen y se dice cuál y por qué.
// FN-940948
async function priceSolutionOptions(hours){
  let e=currentEng();const o=currentDiagnosticOutput(e),source=designCostSource(e);
  if(!o||!source)throw Error('Revisa el TO-BE antes de calcular precios.');
  const failed=[];
  for(const option of pricedSolutionOptions(o)){
    try{
      const result=await requestScenario(e,o,{
        scenario_name:solutionOptionLabel(option.aiId)+' · TO-BE v'+source.tobe_version,
        action_id:option.actionId,functional_level_id:solutionOptionLevel(o),ai_level_id:option.aiId,
        assumptions:[],commercial_scope:scenarioHoursScope(e,hours),cost_source:source});
      e=currentEng();storeAlternative(e,result);
    }catch(err){failed.push(solutionOptionLabel(option.aiId)+': '+err.message)}
  }
  return failed;
}
// FN-940949
function bindScenarioReadiness(){
  const form=document.getElementById('scenarioHours'),status=document.getElementById('scenarioHoursStatus');
  if(!form)return;
  form.onsubmit=async ev=>{
    ev.preventDefault();
    const hours=form.querySelector('[name="additional_effort_hours"]').valueAsNumber;
    if(!(hours>0)){status.textContent='Indica cuántas horas de construcción lleva el TO-BE revisado.';return;}
    const button=form.querySelector('button[type="submit"]');
    button.disabled=true;status.textContent='Calculando el precio de cada opción…';
    try{
      const failed=await priceSolutionOptions(hours);
      render();
      if(failed.length)toast('No se han podido calcular todas las opciones. '+failed[0]);
    }catch(err){status.textContent=err.message;button.disabled=false;}
  };
}
// [AUNEA-FE-SCENARIOS-READINESS-953] END
