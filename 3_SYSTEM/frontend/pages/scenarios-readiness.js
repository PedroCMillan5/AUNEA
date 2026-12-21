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
// Cada requisito, hecho o pendiente, con el sitio donde se arregla. Nada se deduce de textos.
// FN-940944
function scenarioReadiness(e,o){
  const options=pricedSolutionOptions(o);
  const critical=o?.risk_result?.residual_level==='R3';
  const tobe=typeof latestTobe==='function'?latestTobe(e):null;
  // Mismo criterio que implementationScenario: sin el módulo de diseño no hay fuente de coste.
  const source=typeof designCostSource==='function'?designCostSource(e):null;
  const business=typeof currentBusinessCase==='function'?currentBusinessCase(e):null;
  const compared=options.length>0&&options.every(x=>solutionOptionResult(e,o,x));
  return [
    {id:'diagnostico',done:!!o,label:'Diagnóstico calculado',page:'resultados',
      todo:'Calcula el diagnóstico sobre el AS-IS confirmado.'},
    {id:'riesgo',done:!!o&&!critical,label:'Riesgo residual no crítico',page:'resultados',
      todo:'El riesgo residual es crítico (R3): con él el precio no se autoriza de forma automática. Revisa los controles en el diagnóstico.'},
    {id:'tobe',done:!!source,label:'TO-BE revisado',page:'tobe',
      todo:!tobe?'Todavía no hay TO-BE. Las horas se estiman sobre el proceso futuro revisado.'
        :'El TO-BE está en borrador o no corresponde al diagnóstico vigente. Márcalo como revisado.'},
    {id:'horas',done:!!business,label:'Coste, ahorro y amortización por opción',
      todo:'Se calcula solo al abrir Escenarios con el servidor conectado. Las horas salen de cada actividad del TO-BE que cambia.'},
    {id:'opciones',done:compared,label:'Opciones comparadas',
      todo:'Se calcula a la vez que el coste: el motor da la cobertura y el riesgo de cada opción.'}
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
    `<div class="scenario-readiness">${items.map(row).join('')}</div>`);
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
// [AUNEA-FE-SCENARIOS-READINESS-953] END
