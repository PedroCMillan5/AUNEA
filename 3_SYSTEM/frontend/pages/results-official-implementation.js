// [AUNEA-FE-RESULTS-OFFICIAL-IMPLEMENTATION-856] START — Coste de implantación: horas, recargo de IA, desglose y formulario.
// [AUNEA-FE-PG13-IMPLEMENTATION-625] START — Scope editor and explicit PG14 handoff.
// SOURCE: DEC-026/034/052, Architecture PG13/14. INPUTS: governed CommercialScope controls.
// OUTPUTS: internal server quote preview, optional saved alternative. SIDE_EFFECTS: writes only
// on explicit save in Escenarios. No selection, publication, or change to the optimal scenario.
// CHANGE_RISK: HIGH.
let implementationPreview=null,implementationTarget=null;
// FN-940759
function currentImplementation(e){
  const source=designCostSource(e);
  if(!source||state.uiMode!=='INTERNAL')return null;
  const key=JSON.stringify([e.id,state.backendUrl,designEconomicsInput(e)]);
  const o=currentDiagnosticOutput(e);
  const target=(implementationTarget?.key===key&&
    (e.scenarioResults||[]).find(s=>s.scenario_id===implementationTarget.scenarioId))||o.optimal_scenario;
  if(!target)return null;
  const matches=s=>s.action_id===target.action_id&&s.ai_level_id===target.ai_level_id&&
    s.functional_level_id===target.functional_level_id;
  const saved=(e.scenarioResults||[]).findLast(s=>s.implementation&&matches(s)&&scenarioIsCurrent(e,s));
  const draft=implementationPreview?.key===key&&matches(implementationPreview.result)?implementationPreview:null;
  return {source,key,saved,draft,target};
}
// [AUNEA-FE-EFFORT-HOURS-746] START
// SOURCE: CFG-P02 (tarifa por hora) y CFG-P03 (jornada comercial), que el backend publica en el
// desglose como hourly_rate_eur y hours_per_commercial_day. Aqui no se escribe ninguna cifra.
// Un solo lector para las dos cosas que la pantalla dice del esfuerzo: como se mide y a cuantas
// jornadas equivale. Antes el esfuerzo se pedia y se presentaba en jornadas a 400 EUR; desde el
// 18/12/2026 se estima en horas a la tarifa que el propietario fijo en CFG-P02.
// FN-940760
function tarifaHoraVigente(){
  const c=currentImplementation(currentEng())?.saved?.implementation
    ||currentImplementation(currentEng())?.draft?.result?.implementation;
  return typeof c?.hourly_rate_eur==='number'?c.hourly_rate_eur:null;
}
// FN-940761
function jornadaComercialVigente(){
  const c=currentImplementation(currentEng())?.saved?.implementation
    ||currentImplementation(currentEng())?.draft?.result?.implementation;
  return typeof c?.hours_per_commercial_day==='number'&&c.hours_per_commercial_day>0
    ?c.hours_per_commercial_day:null;
}
// 2026-12-18: en esta misma pantalla conviven dos euros por hora distintos — el precio de
// implantacion de AUNEA y el coste operativo por hora de los roles del cliente — y ninguno decia
// de quien era. Aqui se nombra siempre el primero.
// FN-940762
function ayudaHoras(){
  const tarifa=tarifaHoraVigente(),jornada=jornadaComercialVigente();
  const quien=' Es el precio de implantación de AUNEA, no un coste del cliente.';
  if(tarifa==null&&jornada==null)
    return 'En horas de trabajo nuestro. El precio por hora aparece en el desglose al calcular.'+quien;
  return 'En horas de trabajo nuestro'+(tarifa!=null?', a '+esc(eur(tarifa))+' cada una':'')+'.'+
    (jornada!=null?' '+esc(num(jornada))+' horas equivalen a una jornada comercial.':'')+quien;
}
// Equivalencia en jornadas de un esfuerzo en horas. Devuelve '' cuando no hay jornada declarada o
// el esfuerzo es cero: no se dice «0 jornadas», que seria falso para una hora suelta.
// FN-940763
function equivalenciaJornadas(horas,porJornada){
  const h=Number(horas);
  if(!Number.isFinite(h)||h<=0||!porJornada)return '';
  const j=h/porJornada;
  if(j<1)return ' · menos de una jornada comercial';
  const redondeado=Math.round(j*100)/100;
  return ' · equivale a '+num(redondeado)+(redondeado===1?' jornada':' jornadas');
}
// 2026-12-19 (CFG-P09): el grado de IA no se cotiza con horas propias, sino con un recargo sobre
// TODAS las horas del trabajo. El porcentaje lo publica el backend desde REF_LEVEL_AI; aqui no se
// escribe ninguno, porque el dia que el propietario lo cambie la pantalla tiene que seguirlo sola.
// FN-940764
function recargoIa(c){
  const pct=Number(c?.ai_uplift_pct)||0,h=Number(c?.hours)||0;
  if(!pct)return '';
  return '+'+num(pct)+' % sobre '+(h>0?num(h)+(h===1?' hora':' horas'):'las horas')+' del trabajo';
}
// FN-940765
function esfuerzoEnHoras(horas,c){
  const h=Number(horas)||0;
  return num(h)+' h × '+eur(c.hourly_rate_eur)+
    equivalenciaJornadas(h,c.hours_per_commercial_day);
}
// [AUNEA-FE-EFFORT-HOURS-746] END
// FN-940766
function costBreakdown(s){
  if(!s?.implementation||state.uiMode!=='INTERNAL')return '';
  const c=s.implementation,q=s.quote,scope=c.commercial_scope;
  if(!q||q.status==='BLOCKED')return auneaUiFeedbackMessage('warn','Cotización bloqueada.');
  const metrics=[
    ['Inversión inicial',q.one_off_eur,'Incluye los gastos externos y el crédito declarado'],
    ['Coste mensual',c.monthly_eur,'Soporte y herramientas'],
    ['Coste a 12 meses',q.tco_12m_eur,'Implantación y primer año'],
    ['Coste a 36 meses',q.tco_36m_eur,'Implantación y tres años']
  ];
  const lines=[
    // Desde CFG-P09 el System build no parte de una base: la base solo existe donde el catalogo
    // fija un precio cerrado (diagnostico y roadmap). Anunciar «Base del servicio: 0 €» confundia.
    ...(c.base_eur?[['Base del servicio','Catálogo vigente',c.base_eur]]:[]),
    ['Trabajo de implantación',esfuerzoEnHoras(scope.additional_effort_hours,c),c.effort_eur],
    ...(c.ai_uplift_pct?[['Recargo por grado de IA',recargoIa(c),c.ai_eur]]:[]),
    ['Gastos externos','Pago único',scope.external_one_off_eur],
    ['Descuento o crédito','Se descuenta de la inversión',-scope.discount_or_credit_eur||0],
    ['Soporte','Mensual',scope.support_monthly_eur],
    ['Herramientas','Mensual',scope.tool_cost_monthly_eur]
  ];
  const pending=[
    !scope.scope_bounded&&'Delimitar el alcance y los criterios de aceptación.',
    !scope.data_migration_bounded&&'Acotar la migración de datos.',
    !scope.integrations_known&&'Revisar las integraciones.',
    !scope.tool_tco_current&&'Comprobar el coste vigente de las herramientas.',
    q.status==='MANUAL_REVIEW'&&'Revisar el riesgo y las condiciones comerciales.'
  ].filter(Boolean);
  return '<div class="internal-only"><h3>'+esc(s.scenario_name)+'</h3>'+
    '<p class="field-help">'+esc(({READY:'Calculado',PROVISIONAL:'Provisional',MANUAL_REVIEW:'Revisión manual'})[q.status]||'Pendiente')+
    ' · Estimación interna del coste para el cliente. La publicación del precio requiere autorización.</p>'+
    '<div class="grid g4">'+metrics.map(([label,value,note])=>auneaUiMetric(label,value==null?'Pendiente':eur(value),note,'overview')).join('')+'</div>'+
    (pending.length?'<p class="notice warn">'+pending.map(esc).join(' ')+'</p>':'')+
    '<details class="step-group aunea-ui-mt-12"><summary>Desglose de la inversión y los gastos mensuales</summary>'+
    auneaUiDataTable(['Concepto','Base de cálculo','Importe'],lines.map(([label,basis,value])=>
      auneaUiTableRow([label,basis,eur(value)],[],[2])).join(''))+'</details></div>';
}
// FN-940767
function implementationEditor(e,o){
  if(state.uiMode!=='INTERNAL'||typeof designCostSource!=='function')return '';
  const ctx=currentImplementation(e);
  if(!ctx)return section('Coste de implantación','Requiere un diseño revisado y un diagnóstico vigente.',
    '<button class="btn btn-outline" data-page="tobe">Revisar TO-BE</button>');
  const target=ctx.target,product=target.quote?.product_id;
  if(target.quote?.status==='BLOCKED')return section('Coste de implantación',
    o.risk_result?.residual_level==='R3'?'Riesgo crítico R3. La cotización automática está bloqueada. Revisa los controles con el responsable antes de presupuestar.':
    'Cotización bloqueada. Revisa la recomendación y la configuración de precios.',
    '<button class="btn btn-outline" data-page="comparacion">Consultar impacto operativo</button>');
  if(!['PROD-S-GEN','PROD-A-P2'].includes(product))
    return section('Coste de implantación','La recomendación vigente no dispone de una implantación cotizable.',
      '<button class="btn btn-outline" data-page="escenarios">Consultar alternativas</button>');
  const previous=ctx.draft?.result||ctx.saved;
  const variant=target.scenario_id!==o.optimal_scenario.scenario_id;
  const values=previous?.implementation?.commercial_scope||{};
  const field=(key,label,ayuda)=>'<div class="field"><label for="cost_'+key+'">'+label+'</label>'+
    '<input id="cost_'+key+'" name="'+key+'" type="number" step="0.01" min="0" required placeholder="Pendiente" value="'+attr(values[key]??'')+'">'+
    (ayuda?'<div class="field-help">'+ayuda+'</div>':'')+'</div>';
  const flag=(key,title)=>'<label class="check"><input name="'+key+'" type="checkbox"'+(values[key]===true?' checked':'')+'> '+title+'</label>';
  return section('Coste de implantación',esc(actionLabel(target.action_id))+' · '+esc(aiLevelLabel(target.ai_level_id))+' · TO-BE v'+ctx.source.tobe_version+' · Incluye solo los importes de la solución propuesta. Son horas de trabajo nuestro a nuestro precio: nada que ver con las horas ni con los costes por hora del proceso del cliente. Indica 0 cuando hayas comprobado que un concepto no aplica.',
    (variant?'<button class="btn btn-small" id="costOptimal">Volver a la recomendación óptima</button>':'')+
    '<form id="costScope" class="internal-only"><div class="form-grid">'+
      // [AUNEA-FE-EFFORT-HOURS-746] START
      // El esfuerzo se estima en HORAS: CFG-P02 es la tarifa por hora. La ayuda no escribe ninguna
      // cifra: la tarifa y la jornada comercial salen del desglose que publica el backend.
      // 2026-12-19 (CFG-P09): ya no se piden «horas de IA» aparte. El motor RECHAZA un alcance que
      // las declare, porque el grado de IA es un recargo sobre todas las horas: pedirlas aqui
      // rompia la cotizacion en cuanto alguien rellenaba el campo.
      field('additional_effort_hours',product==='PROD-A-P2'?'Horas de optimización':'Horas de construcción',ayudaHoras())+
      // [AUNEA-FE-EFFORT-HOURS-746] END
      field('external_one_off_eur','Gastos externos iniciales (€)')+field('discount_or_credit_eur','Descuento o crédito (€)')+
      field('support_monthly_eur','Soporte (€/mes)')+field('tool_cost_monthly_eur','Herramientas (€/mes)')+
      '</div><p class="field-help">Marca solo lo que hayas comprobado. Las condiciones restantes quedarán pendientes.</p>'+
      '<div class="form-grid">'+flag('scope_bounded','Alcance delimitado')+flag('integrations_known','Integraciones identificadas')+
      flag('data_migration_bounded','Migración acotada o innecesaria')+flag('tool_tco_current','Coste de herramientas actualizado')+'</div>'+
      '<button class="btn btn-primary aunea-ui-mt-12" type="submit">Calcular implantación</button></form>'+
      '<div id="costOutput" aria-live="polite">'+(previous?costBreakdown(previous)+costNextAction():'')+'</div>');
}
// FN-940768
function costNextAction(){
  return '<button type="button" class="btn btn-outline aunea-ui-mt-12" data-cost-next>Continuar a escenarios</button>';
}
// FN-940769
function implementationScenario(e){
  if(state.uiMode!=='INTERNAL'||typeof designCostSource!=='function')return '';
  const ctx=currentImplementation(e);
  if(!ctx?.draft)return '';
  const saved=(e.scenarioResults||[]).some(s=>s.scenario_id===ctx.draft.result.scenario_id);
  if(saved)return '<p role="status" class="notice ok">Alternativa guardada.</p>';
  return section('Implantación del diseño revisado','Guarda esta estimación para simular su recuperación y elegirla en la comparación.',
    costBreakdown(ctx.draft.result)+
    '<button class="btn btn-primary" id="saveCostScenario">Guardar como alternativa</button>'+
    ' <button class="btn btn-outline" data-page="recomendacion">Ajustar alcance</button>');
}
// FN-940770
function bindImplementationCost(){
  const form=document.getElementById('costScope'),output=document.getElementById('costOutput');
  const reset=document.getElementById('costOptimal');
  if(reset)reset.onclick=()=>{implementationTarget=null;render();};
  if(form){
    const original=currentImplementation(currentEng());
    let revision=0;
    form.oninput=()=>{revision++;implementationPreview=null;output.textContent='Vuelve a calcular para actualizar los importes.';};
    output.onclick=ev=>{if(ev.target.closest('[data-cost-next]'))setPage('escenarios');};
    form.onsubmit=async ev=>{
      ev.preventDefault();
      const seq=++revision,button=form.querySelector('button[type="submit"]');
      const e=currentEng(),ctx=currentImplementation(e);
      if(!ctx||ctx.key!==original.key||ctx.target.scenario_id!==original.target.scenario_id){output.textContent='El diseño ha cambiado. Abre de nuevo la recomendación.';return;}
      const scope={};
      for(const field of form.querySelectorAll('input[name]'))
        scope[field.name]=field.type==='checkbox'?field.checked:field.valueAsNumber;
      const {action_id,functional_level_id,ai_level_id}=ctx.target;
      const request={scenario_name:actionLabel(action_id)+' · TO-BE v'+ctx.source.tobe_version,
        action_id,functional_level_id,ai_level_id,commercial_scope:scope,cost_source:ctx.source};
      button.disabled=true;implementationPreview=null;output.textContent='Calculando implantación…';
      try{
        const result=await internalProjection(e,'implementation-cost',request);
        if(!form.isConnected||seq!==revision)return;
        implementationPreview={key:ctx.key,result,request};
        output.innerHTML=costBreakdown(result)+costNextAction();
        output.scrollIntoView?.({block:'nearest'});
      }catch(err){
        if(seq===revision)output.textContent=err instanceof TypeError?'Comprueba la conexión al servidor.':err.message;
      }finally{button.disabled=false;}
    };
  }
  const save=document.getElementById('saveCostScenario');
  if(save)save.onclick=async()=>{
    const e=currentEng(),draft=currentImplementation(e)?.draft;
    if(!draft||save.disabled)return;
    save.disabled=true;
    try{
      const result=await requestScenario(e,currentDiagnosticOutput(e),draft.request);
      const live=currentEng();
      if(currentImplementation(live)?.draft!==draft||result.scenario_id!==draft.result.scenario_id||
          JSON.stringify(result.quote)!==JSON.stringify(draft.result.quote))
        throw Error('La estimación cambió. Recalcula la implantación.');
      storeAlternative(live,result);
      render();
    }catch(err){toast(err.message);save.disabled=false;}
  };
}
// [AUNEA-FE-PG13-IMPLEMENTATION-625] END
// [AUNEA-FE-RESULTS-OFFICIAL-IMPLEMENTATION-856] END
