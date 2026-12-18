// [AUNEA-FE-RESULTS-OFFICIAL-PAGES-410] START — recommendation, compared scenarios and governed quotation views.
// PROJECT_RULES regla 13: estas tres etiquetas las lee el consultor y el cliente, y los
// catálogos canónicos están sólo en inglés («Existing-tool optimization», «Exceptions»,
// «Rules / no AI»). El mapa español ya existe congelado en core/i18n.js; se consulta
// primero y el nombre del catálogo se conserva como respaldo, igual que antes.
// businessEngineLabel devuelve el PROPIO id cuando no hay traducción y el respaldo va
// vacío (core/i18n.js: `return fallback||key`), así que se le pasa el nombre del catálogo
// como respaldo y su respuesta sólo se acepta si no es el código crudo. Si no, un id que
// el mapa aún no cubra imprimiría «A1» donde antes se leía el nombre del catálogo.
function businessLabel(rows,idField,id,category){const hit=(rows||[]).find(x=>String(x[idField])===String(id));const catalogo=hit?.Name||'';const es=category&&typeof businessEngineLabel==='function'?businessEngineLabel(category,id,catalogo):'';if(es&&es!==String(id))return es;if(catalogo)return catalogo;return state.uiMode==='INTERNAL'?(id||'—'):'No disponible'}
function actionLabel(id){return businessLabel(schema.tables.REF_ACTION,'Action_ID',id,'action')}
function funcLevelLabel(id){return businessLabel(schema.tables.REF_LEVEL_FUNC,'Functional_Level_ID',id,'functional_level')}
function aiLevelLabel(id){return businessLabel(schema.tables.REF_LEVEL_AI,'AI_Level_ID',id,'ai_level')}
function codedField(label,rawId,resolved){return `<div class="notice"><b>${esc(label)}</b><br>${esc(resolved)}${rawId?`<span class="internal-tag">${esc(rawId)}</span>`:''}</div>`}

// [AUNEA-FE-PG13-IMPLEMENTATION-625] START — Scope editor and explicit PG14 handoff.
// SOURCE: DEC-026/034/052, Architecture PG13/14. INPUTS: governed CommercialScope controls.
// OUTPUTS: internal server quote preview, optional saved alternative. SIDE_EFFECTS: writes only
// on explicit save in Escenarios. No selection, publication, or change to the optimal scenario.
// CHANGE_RISK: HIGH.
let implementationPreview=null,implementationTarget=null;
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
function tarifaHoraVigente(){
  const c=currentImplementation(currentEng())?.saved?.implementation
    ||currentImplementation(currentEng())?.draft?.result?.implementation;
  return typeof c?.hourly_rate_eur==='number'?c.hourly_rate_eur:null;
}
function jornadaComercialVigente(){
  const c=currentImplementation(currentEng())?.saved?.implementation
    ||currentImplementation(currentEng())?.draft?.result?.implementation;
  return typeof c?.hours_per_commercial_day==='number'&&c.hours_per_commercial_day>0
    ?c.hours_per_commercial_day:null;
}
// 2026-12-18: en esta misma pantalla conviven dos euros por hora distintos — el precio de
// implantacion de AUNEA y el coste operativo por hora de los roles del cliente — y ninguno decia
// de quien era. Aqui se nombra siempre el primero.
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
function equivalenciaJornadas(horas,porJornada){
  const h=Number(horas);
  if(!Number.isFinite(h)||h<=0||!porJornada)return '';
  const j=h/porJornada;
  if(j<1)return ' · menos de una jornada comercial';
  const redondeado=Math.round(j*100)/100;
  return ' · equivale a '+num(redondeado)+(redondeado===1?' jornada':' jornadas');
}
function esfuerzoEnHoras(horas,c){
  const h=Number(horas)||0;
  return num(h)+' h × '+eur(c.hourly_rate_eur)+
    equivalenciaJornadas(h,c.hours_per_commercial_day);
}
// [AUNEA-FE-EFFORT-HOURS-746] END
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
    ['Base del servicio',q.product_id==='PROD-A-P2'?'Se valora por horas estimadas':'Catálogo vigente',c.base_eur],
    ['Trabajo de implantación',esfuerzoEnHoras(scope.additional_effort_hours,c),c.effort_eur],
    ...(s.ai_level_id==='I1'?[['Configuración y evaluación de IA',esfuerzoEnHoras(scope.ai_effort_hours,c),c.ai_eur]]:[]),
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
      field('additional_effort_hours',product==='PROD-A-P2'?'Horas de optimización':'Horas adicionales a la base',ayudaHoras())+
      (target.ai_level_id==='I1'?field('ai_effort_hours','Horas específicas de IA',ayudaHoras()):'')+
      // [AUNEA-FE-EFFORT-HOURS-746] END
      field('external_one_off_eur','Gastos externos iniciales (€)')+field('discount_or_credit_eur','Descuento o crédito (€)')+
      field('support_monthly_eur','Soporte (€/mes)')+field('tool_cost_monthly_eur','Herramientas (€/mes)')+
      '</div><p class="field-help">Marca solo lo que hayas comprobado. Las condiciones restantes quedarán pendientes.</p>'+
      '<div class="form-grid">'+flag('scope_bounded','Alcance delimitado')+flag('integrations_known','Integraciones identificadas')+
      flag('data_migration_bounded','Migración acotada o innecesaria')+flag('tool_tco_current','Coste de herramientas actualizado')+'</div>'+
      '<button class="btn btn-primary aunea-ui-mt-12" type="submit">Calcular implantación</button></form>'+
      '<div id="costOutput" aria-live="polite">'+(previous?costBreakdown(previous)+costNextAction():'')+'</div>');
}
function costNextAction(){
  return '<button type="button" class="btn btn-outline aunea-ui-mt-12" data-cost-next>Continuar a escenarios</button>';
}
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
      const scope={ai_effort_hours:0};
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

function recommendationPage(){const e=currentEng();if(!e)return noOfficial('Recomendación','La recomendación oficial sólo se muestra después de ejecutar el backend.');const o=currentDiagnosticOutput(e);if(!o)return noOfficial('Recomendación','El diagnóstico no existe o ya no corresponde al snapshot confirmado actual. Recalcula antes de continuar.');const r=o.recommendation||{},q=o.quote||{},record=typeof engagementOfRecord==='function'?engagementOfRecord(e):e,hot=(record.frictions||[]).filter(x=>x.status!=='SUPERSEDED').sort((a,b)=>Number(b.impact||0)-Number(a.impact||0)).slice(0,5);return pageTop('Recomendación','Recap de la reunión + recomendación estructurada del backend.',`<button class="btn" data-page="resultados">Ver resultados</button>`)+section('Recomendación óptima','La acción óptima no se sobrescribe; las alternativas se crean como escenarios.',`<div class="grid g4">${codedField('Acción',r.action_id,actionLabel(r.action_id))}${codedField('Nivel funcional',r.functional_level_id,funcLevelLabel(r.functional_level_id))}${codedField('IA',r.ai_level_id,aiLevelLabel(r.ai_level_id))}<div class="notice"><b>Precio base</b><br>${q.status==='BLOCKED'?'Sin precio autorizado':scenarioMissingEffort(q)?scenarioMissingEffortLabel(q):q.one_off_eur==null?'No disponible':eur(q.one_off_eur)}${quoteBlockReasons(q)}</div></div>${informativeCapacityNotice(o)}${state.uiMode==='INTERNAL'?`<div class="notice info aunea-ui-mt-12"><strong>Racional interno:</strong> ${(r.rationale||[]).map(esc).join(' · ')||'Sin racional adicional.'}</div>`:''}`)+implementationEditor(e,o)+section('Puntos calientes','Se muestran desde las fricciones capturadas.',`<div class="result-list">${hot.map(x=>`<div class="result-item"><b>${esc(labelFrom('OS_FRICTION_TYPE',x.friction_type))}</b><p>${esc(x.observable_signal)} · Impacto ${esc(x.impact||'—')}/5</p></div>`).join('')||auneaEmptyMessage('Sin fricciones priorizadas.')}</div>`)+section('Resumen final de la reunión','Texto de devolución editable para cerrar la conversación sin perder el hilo.',`<textarea id="meetingRecap" class="aunea-ui-recap-input">${esc(e.meetingRecap||buildRecap(e,o))}</textarea>`,`<button class="btn btn-outline" id="saveRecap">Guardar resumen</button>`)}
function buildRecap(e,o){const record=typeof engagementOfRecord==='function'?engagementOfRecord(e):e,c=companyById(e.companyId),fs=(record.frictions||[]).filter(x=>x.status!=='SUPERSEDED').slice(0,4).map(x=>labelFrom('OS_FRICTION_TYPE',x.friction_type)).join(', ');return `Hemos revisado con ${c?.name||'el cliente'} el proceso ${record.answers?.DF011||e.title}. El flujo actual se ha estructurado en ${(record.processSteps||[]).filter(x=>x.status!=='SUPERSEDED').length} pasos y las principales fricciones identificadas son: ${fs||'pendientes de priorizar'}. La recomendación del motor es ${actionLabel(o.recommendation?.action_id)}, con nivel ${funcLevelLabel(o.recommendation?.functional_level_id)} e inteligencia ${aiLevelLabel(o.recommendation?.ai_level_id)}. Antes de cerrar propuesta deben revisarse las evidencias y gaps indicados.`}
function noOfficial(title,msg){return pageTop(title,msg,`<button class="btn" data-page="diagnostico">Volver al diagnóstico</button>`)+auneaEmptyState('Resultado oficial pendiente','Conecta AUNEA Backend y calcula el diagnóstico. La interfaz no reproduce reglas de negocio en JavaScript.')}

// __AUNEA_PG11_MODEL_MODULE__
// __AUNEA_PG11_WORKSPACE_MODULE__
function scenariosPage(){
  const e=currentEng();
  if(!e)return noOfficial('Escenarios','Se necesita una recomendación óptima calculada antes de comparar alternativas.');
  const o=currentDiagnosticOutput(e);
  // [AUNEA-FE-SCENARIOS-GATE-739] START
  // Sin diagnóstico vigente esta página pintaba 4.568 caracteres explorables y el aviso iba en el
  // subtítulo: una línea pequeña bajo el título, no una puerta, así que la pantalla parecía
  // completa. El contenido sí es legítimo —sale del snapshot confirmado— y por eso no se retira:
  // lo que faltaba era decir arriba, y sin poder pasarlo por alto, que nada de esto es la
  // comparación oficial. Medido el 11/12 (D8).
  if(!o)return pageTop('Escenarios','Explora alternativas condicionadas; la cotización y los ahorros oficiales exigen diagnóstico vigente.',
      `<button class="btn btn-primary" data-page="resultados">Calcular el diagnóstico</button>`)
    +'<div class="notice warn"><b>Esto todavía no es la comparación de escenarios</b>'
    +'<p class="field-help">Sin el diagnóstico calculado no hay cobertura, ni riesgo residual, ni precio: '
    +'lo que viene debajo son puntos del AS-IS confirmado y direcciones a contrastar, no alternativas valoradas. '
    +'Calcula el diagnóstico y vuelve para comparar las tres opciones de verdad.</p></div>'
    // [AUNEA-FE-SCENARIOS-GATE-739] END
    +section('Puntos críticos y oportunidades','Basado únicamente en el snapshot confirmado.',asisPointCardsHtml(asisAnalysisSource(e)))
    +section('Tres alternativas a contrastar','Sin cálculos futuros ni precios mientras no existan supuestos y propuesta canónica.',asisDirectionCardsHtml(e));

  const options=solutionOptionCatalogue();
  const pending=options.filter(x=>!solutionOptionResult(e,o,x)).length;
  // Sin motor las tarjetas decían «Pendiente de calcular» y el único aviso era un toast de 2,6 s:
  // al desaparecer, la pantalla quedaba igual que antes de pulsar. Es el último estado medido
  // de la sonda, que corre al arrancar y cada 5 s, así que puede ir por detrás; pulsar el botón
  // vuelve a sondear y a pintar. El distintivo de la cabecera es el indicador vivo. 2026-12-15.
  const sinMotor=state.backendOnline===false;
  // Nada se calcula al entrar: el consultor pide la comparación cuando la quiere.
  const action=pending
    ?`<button class="btn btn-primary" id="compareOptions">Comparar las tres opciones</button>`
    :`<button class="btn btn-outline" id="compareOptions">Ver comparación</button>`;

  return pageTop('Escenarios','Qué resuelve, qué exige, qué riesgo deja y qué cuesta cada forma de resolverlo.',
      action+`<button class="btn" id="newScenario">Crear alternativa a medida</button>`)
    +implementationScenario(e)
    +scenarioDecision(e,o)
    +section('Las tres formas de resolverlo',
      'El mismo alcance funcional, tres niveles de inteligencia. Cobertura, riesgo y precio los calcula el motor sobre el snapshot confirmado; la interfaz no estima nada.',
      `<div class="option-grid">${options.map(x=>solutionOptionColumn(e,o,x)).join('')}</div>`
      +(pending?`<p class="field-help aunea-ui-mt-12">${pending===options.length?'Todavía no se ha calculado ninguna opción.':`Faltan ${pending} por calcular.`} ${sinMotor
        ?'El motor no está conectado y es quien calcula cobertura, riesgo y precio: aquí no puede aparecer nada hasta que responda. Pulsa «Comparar las tres opciones» para reintentar la conexión.'
        :'Pulsa «Comparar las tres opciones».'}</p>`:'')
      +aiLevelsEquivalentNotice(e,o)
      +sameBasePriceNotice(e,o)
      +informativeCapacityNotice(o))
    +auneaUiLegacySection('Detalle de los cálculos',
      'Consulta el desglose de las alternativas y las condiciones pendientes de revisar.',
      `<details class="step-group"><summary><span>Alternativas calculadas</span><span class="conditional-tag">${(e.scenarioResults||[]).length}</span></summary>`
      +`<div class="scenario-grid">${(e.scenarioResults||[]).map((x,i)=>`<div class="card scenario-card"><h3>${esc(x.scenario_name||'Alternativa '+(i+1))}</h3>${scenarioBody(x)}</div>`).join('')||'<p class="field-help">Aún no hay alternativas a medida.</p>'}</div></details>`)
    +`<div class="internal-only">${section('Biblioteca interna','Consulta de productos, niveles y acciones; la cotización final sigue el backend.',libraryHtml())}</div>`;
}
// Por qué Pricing no autoriza el precio. El motor lo explica en quote.notes (engines.py
// 509-561) y hasta hoy no lo leía nadie: las tres pantallas decían sólo «Sin precio
// autorizado» y el consultor no sabía qué le faltaba. Se enseña siempre que haya notas, no
// sólo con BLOCKED: un precio provisional también trae su motivo. La traducción vive en
// i18n; una nota que no esté traducida sale tal cual, nunca se oculta. 2026-12-15.
function quoteBlockReasons(q){
  const notas=normalizeArray(q?.notes).map(n=>engineRationaleEs('quote',n)).filter(Boolean);
  if(!notas.length)return '';
  return `<ul class="field-help quote-reasons">${notas.map(n=>`<li>${esc(n)}</li>`).join('')}</ul>`;
}
// Qué se sabe del dinero cuando el business case oficial sale vacío.
// El motor de economía sólo agrega filas declaradas y tiene prohibido derivar de los tiempos del
// proceso (engines.py: «never derives a formula from process-step times», DEC-034/065/068), así que
// sin horas declaradas no hay capacidad oficial, ni retorno, ni business case: ni en Recomendación
// ni en ninguno de los escenarios. A la vez, el MISMO diagnóstico ya trae una valoración orientativa
// del proceso actual, que PG10 y la sección 5 del informe de cliente llevan tiempo enseñando. Esto
// la trae también aquí, donde sólo había un hueco, con tres marcas que no se pueden quitar sin que
// la prueba muera: que es orientativa, que es del proceso de HOY y no la mejora de ningún escenario,
// y que no es un ahorro. La frase de la nota la escribe el backend, no esta página. 2026-12-15.
// eur() redondea a euros enteros a propósito, que es lo correcto para un importe anual como 17.408 €
// pero no para un valor por caso: 9,07 € saldría como «9 €» y perdería el sentido. PG10 resuelve lo
// mismo con su propio formateador de céntimos (pages/results-analysis.js), que es local y no se
// puede reutilizar desde aquí.
function conCentimos(x){
  return typeof x==='number'&&Number.isFinite(x)
    ?x.toLocaleString('es-ES',{style:'currency',currency:'EUR',minimumFractionDigits:2,maximumFractionDigits:2})
    :'';
}

// [AUNEA-FE-PRICE-SAME-BASE-720] START — Por qué las tres opciones comparten precio
// PURPOSE: Las tres opciones salían con la misma cifra y ninguna explicación, así que parecía un
//          fallo del catálogo. No lo es: la base del catálogo depende del NIVEL FUNCIONAL, no del
//          grado de IA, y lo que separaría a las tres son horas estimadas de forma explícita
//          (CFG-P02, sin recargo porcentual) que el motor sólo admite para la recomendación
//          vigente (engines.py 664: «El alcance corresponde a otra recomendación»).
// SOURCE: REF_PRICING, cuyos arquetipos System son N1..N4; CFG-P02/CFG-P03; engines.py 645-673.
// INPUTS: diagnóstico y opciones calculadas. OUTPUTS: una nota, sólo cuando hay algo que explicar.
// SIDE_EFFECTS: ninguno. CHANGE_RISK: LOW.
// No se escribe aquí ninguna tarifa: la cifra por hora la publica el backend en el desglose de
// implantación y sólo se enseña allí.
// [AUNEA-FE-OPTION-AUTHORITY-733] START — Decir cuando dos opciones son la misma para el motor
// PURPOSE: _caps_for (engines.py 585-596) sólo bloquea capacidades de IA cuando el nivel es I0.
//          Entre «asistida por IA» y «con agente acotado» no hay ni una línea de diferencia: mismas
//          capacidades, misma cobertura y, con el mismo nivel funcional, mismo precio. El consultor
//          estaba comparando dos columnas que el motor trata como una, y nadie se lo decía.
// SOURCE: capability_delta.included de cada escenario calculado; REF_LEVEL_AI.Decision_Authority.
// INPUTS: los escenarios ya calculados. No se calcula nada aquí.
// OUTPUTS: una nota, sólo cuando los dos conjuntos de capacidades coinciden de verdad.
// CHANGE_RISK: LOW.
function aiLevelsEquivalentNotice(e,o){
  const conIa=solutionOptionCatalogue().filter(x=>x.aiId==='I1'||x.aiId==='I2');
  if(conIa.length<2)return '';
  const caps=conIa.map(x=>{
    const r=solutionOptionResult(e,o,x);
    return r?normalizeArray(r.capability_delta?.included).map(String).sort():null;
  });
  // Sin las dos calculadas no hay nada que afirmar, y un conjunto vacío no demuestra igualdad.
  if(caps.some(c=>!c||!c.length))return '';
  if(caps[0].join('|')!==caps[1].join('|'))return '';
  const nombres=conIa.map(x=>solutionOptionLabel(x.aiId));
  return `<div class="notice info aunea-ui-mt-12 ai-levels-equivalent">`
    +`<b>Para el motor, ${esc(nombres[0])} y ${esc(nombres[1])} acreditan las mismas capacidades</b>`
    +`<p class="field-help">Las ${caps[0].length} capacidades son idénticas en las dos, así que la cobertura y el riesgo también salen iguales. No es un fallo del cálculo: el nivel de inteligencia no cambia qué capacidades se acreditan.</p>`
    +`<p class="field-help">Lo que de verdad las separa es <b>qué puede decidir cada una</b>, en la fila de arriba: una sólo asiste y la otra actúa dentro de límites, con registro y control humano. Elige por autoridad y controles, no por lo que el sistema puede hacer.</p>`
    +`</div>`;
}
// [AUNEA-FE-OPTION-AUTHORITY-733] END
function sameBasePriceNotice(e,o){
  const calculadas=(e?.scenarioResults||[]).filter(s=>solutionOptionCatalogue()
    .some(x=>x.aiId===s.ai_level_id&&x.actionId===s.action_id));
  const precios=calculadas.map(s=>s.quote?.one_off_eur).filter(v=>typeof v==='number'&&v>0);
  // Sólo se explica un empate real entre al menos dos opciones calculadas.
  if(precios.length<2||new Set(precios).size!==1)return '';
  const niveles=new Set(calculadas.map(s=>s.functional_level_id).filter(Boolean));
  if(niveles.size!==1)return '';
  const nivel=[...niveles][0];
  const rec=o?.recommendation||null;
  const recomendada=rec?`${actionLabel(rec.action_id)} · ${aiLevelLabel(rec.ai_level_id)}`:null;
  const esUnaDeLasTres=rec&&calculadas.some(s=>s.action_id===rec.action_id&&s.ai_level_id===rec.ai_level_id);
  return `<div class="notice info aunea-ui-mt-12 same-base-price"><b>Las ${precios.length===2?'dos':'tres'} comparten precio porque comparten nivel funcional: ${esc(funcLevelLabel(nivel))}</b>`
    +`<p class="field-help">El catálogo fija la base por <b>nivel funcional</b>, no por grado de IA. Con el mismo nivel, la base es la misma aunque cambie la inteligencia.</p>`
    +`<p class="field-help">Lo que las separa son <b>horas estimadas de forma explícita</b>, no un recargo porcentual. El motor sólo admite esa estimación para la opción recomendada${recomendada?`, que ahora es <b>${esc(recomendada)}</b>`:''}: para una alternativa devuelve la base del catálogo sin precio autorizado.</p>`
    +(esUnaDeLasTres
      ?`<button type="button" class="btn btn-outline" data-page="recomendacion">Estimar las horas en Recomendación</button>`
      :`<p class="field-help">La recomendación vigente no es ninguna de estas tres, así que ninguna puede cotizarse con horas mientras siga siéndolo.</p>`)
    +`</div>`;
}
// [AUNEA-FE-PRICE-SAME-BASE-720] END

function informativeCapacityNotice(o){
  const cap=typeof informativeLaborCapacity==='function'?informativeLaborCapacity(o):null;
  if(!cap||cap.valueEur==null)return '';
  const econ=o?.economic_result||null;
  const faltanHoras=!econ||econ.annual_active_hours==null;
  const titulo=cap.isSubtotal
    ? `Capacidad del proceso actual: ${eur(cap.valueEur)}/año (subtotal)`
    : `Capacidad del proceso actual: ${eur(cap.valueEur)}/año (orientativo)`;
  const alcance=cap.isSubtotal
    ? `<p class="field-help">Es un <b>subtotal</b>, no el total: ${cap.hours!=null&&cap.totalActiveHours!=null?'cubre '+num(cap.hours)+' de '+num(cap.totalActiveHours)+' horas y ':'cubre '}${num(cap.stepsValued)} de ${num(cap.stepCount)} actividades.${cap.pending.length?'<br>Sin valorar: '+esc(cap.pending.join(' · '))+'.':''}</p>`
    : (cap.perCaseEur!=null?`<p class="field-help">Equivale a ${conCentimos(cap.perCaseEur)} por caso.</p>`:'');
  const autorrelleno=typeof economicAutoFilledDriversText==='function'?economicAutoFilledDriversText():'';
  const encargo=faltanHoras
    ? `<p class="field-help">El business case oficial sigue vacío por otra cosa: falta una <b>fila de impacto con horas anuales</b>. Esta cifra no lo sustituye ni lo alimenta.</p>`
      +`<p class="field-help"><b>No hace falta que inventes ninguna hora.</b> En la etapa 7, elige los pasos y el impacto ${autorrelleno?esc(autorrelleno):'de trabajo activo'}: las horas anuales entran solas desde el mapa que ya capturaste. Tú declaras la tarifa por hora y la evidencia.</p>`
      +`<button type="button" class="btn btn-outline" data-stage-nav="S07">Declarar economía en la etapa 7</button>`
    : '';
  return `<div class="notice info aunea-ui-mt-12 econ-informative"><b>${esc(titulo)}</b>`
    +`<p class="field-help">Es el <b>coste operativo del proceso</b>: lo que hoy ocupa, valorado con los <b>costes por hora que declara el cliente</b> para cada rol. No es la mejora de ningún escenario, ni un ahorro de caja, ni tiene relación con nuestro precio de implantación.</p>`
    +alcance
    +(cap.note?`<p class="field-help">${esc(cap.note)}</p>`:'')
    +encargo
    +`</div>`;
}

function scenarioBody(s){
  if(s?.implementation)return costBreakdown(s);
  if(!s)return'<p>—</p>';
  const econ=s.economics||{},assumptions=s.assumptions||[],econReady=econ.status&&econ.status!=='NOT_CALCULATED'&&assumptions.length>0;
  const has=(...keys)=>assumptions.some(a=>keys.some(k=>a[k]!==null&&a[k]!==undefined));
  const hrs=(field,...keys)=>has(...keys)&&econ[field]!=null?num(econ[field])+' h/año':'Sin hipótesis';
  const money=(field,...keys)=>has(...keys)&&econ[field]!=null?eur(econ[field]):'Sin hipótesis';
  const econHtml=econReady?`
    <div class="scenario-kpi"><small>Horas activas recuperables estimadas</small><b>${hrs('annual_active_hours','future_active_hours','explicit_reduction_factor')}</b></div>
    <div class="scenario-kpi"><small>Espera reducible estimada</small><b>${hrs('annual_wait_hours','future_wait_hours')}</b></div>
    <div class="scenario-kpi"><small>Valor de capacidad</small><b>${econ.capacity_value_eur_annual==null?'No calculado':eur(econ.capacity_value_eur_annual)}</b><span>no es ahorro de caja</span></div>
    <div class="scenario-kpi"><small>Pérdida directa evitable</small><b>${money('direct_loss_eur_annual','preventable_loss_fraction')}</b></div>
    <div class="scenario-kpi"><small>Ahorro de caja declarado</small><b>${money('realized_cash_saving_eur_annual','realized_cash_saving_eur_annual')}</b></div>
    <div class="scenario-kpi"><small>Payback</small><b>${s.payback_months==null?'No calculado':num(s.payback_months)+' meses'}</b></div>`
    :`<div class="scenario-kpi"><small>Mejora económica del escenario</small><b>No calculada</b><span>Sin hipótesis futura cuantificada; ningún cero indica tiempo TO-BE.</span></div>`;
  const price=s.quote?.status==='BLOCKED'?'Sin precio autorizado':scenarioMissingEffort(s.quote)?scenarioMissingEffortLabel(s.quote):s.quote?.one_off_eur==null?'No disponible':eur(s.quote.one_off_eur);
  return `<div class="scenario-kpis"><div class="scenario-kpi"><small>Acción</small><b>${esc(actionLabel(s.action_id))}</b><span class="internal-tag">${esc(s.action_id||'—')}</span></div><div class="scenario-kpi"><small>Nivel</small><b>${esc(funcLevelLabel(s.functional_level_id))} / ${esc(aiLevelLabel(s.ai_level_id))}</b><span class="internal-tag">${esc(s.functional_level_id||'—')} / ${esc(s.ai_level_id||'—')}</span></div><div class="scenario-kpi"><small>Precio</small><b>${price}</b>${quoteBlockReasons(s.quote)}</div><div class="scenario-kpi"><small>Riesgo</small><b>${s.risk?.residual_level?esc(engineLabel('risk_level',s.risk.residual_level)):'—'}</b></div>${econHtml}</div>`;
}
function libraryHtml(){const products=schema.tables.REF_PRODUCT||[],levels=schema.tables.REF_LEVEL_FUNC||[],ais=schema.tables.REF_LEVEL_AI||[];return `<div class="internal-only"><div class="grid g3"><div><b>Productos</b><div class="field-help">${products.map(x=>esc(x.Product_Name)).join('<br>')}</div></div><div><b>Niveles funcionales</b><div class="field-help">${levels.map(x=>esc(x.Name)).join('<br>')}</div></div><div><b>Inteligencia</b><div class="field-help">${ais.map(x=>esc(x.Name)).join('<br>')}</div></div></div></div>`}
// [AUNEA-FE-SCENARIO-OPTIONS-520] START — Las tres opciones gobernadas, calculadas por el motor
// PURPOSE: Poner delante del consultor las opciones de solución que el catálogo define —sin IA,
//          asistida por IA y agente acotado— con lo que cada una resuelve, exige, arriesga y cuesta,
//          sin que haya que teclear nada para verlas.
// SOURCE: REF_LEVEL_AI (I0/I1/I2; I3 es FUTURE_ONLY y no se ofrece); REF_ACTION ACT03/ACT04/ACT05;
//         ASIS_CONDITIONAL_DIRECTIONS; /v1/scenarios/compare. DEC-034: la interfaz no calcula negocio.
// INPUTS: snapshot confirmado y diagnóstico vigente.
// OUTPUTS: comparación de las tres opciones y selección de una.
// SIDE_EFFECTS: llamadas al motor; resultados guardados en el engagement.
// CHANGE_RISK: HIGH.

// Una sola puerta hacia el motor de escenarios, compartida por la comparación y por la alternativa
// manual: mismo snapshot, misma comprobación de coherencia, un solo cliente HTTP.
async function requestScenario(e,o,scenario){
  const version=e.lastEngineSnapshotVersion;
  const r=await fetch(`${state.backendUrl}/v1/scenarios/compare`,{method:'POST',headers:{'Content-Type':'application/json',...(typeof studySync!=='undefined'?studySync.writerHeaders(e.id):{})},redirect:'error',body:JSON.stringify({engagement:buildBackendPayload(e),diagnostic:o,scenario})});
  if(r.status===409){
    const detail=await r.json().catch(()=>({}));
    throw new Error(typeof detail.detail==='string'&&!detail.detail.startsWith('diagnostic ')?detail.detail:
      'El diagnóstico ha cambiado. Recalcula antes de comparar.');
  }
  if(!r.ok)throw new Error(await r.text());
  const j=await r.json();
  if(j.input_snapshot_hash!==o.input_snapshot_hash||j.rule_bundle_version!==o.rule_bundle_version)
    throw new Error('El backend devolvió un escenario asociado a otro snapshot.');
  const live=currentEng();
  const current=currentDiagnosticOutput(live);
  if(live?.id!==e.id || !current || current.input_snapshot_hash!==o.input_snapshot_hash ||
     current.rule_bundle_version!==o.rule_bundle_version || live.lastEngineSnapshotVersion!==version)
    throw new Error('Cambió el estudio o su diagnóstico durante la comparación. Revisa las opciones.');
  return j.compared;
}
// El resultado ya calculado para una opción, mirando primero la óptima del motor y después las
// alternativas guardadas. Nunca se fabrica uno: si no está, la columna lo dice.
// La acción tiene que coincidir, no sólo el nivel de IA: ACT02 optimiza una herramienta que el
// cliente ya tiene y ACT03 construye un sistema. Son líneas comerciales distintas, así que colar
// el resultado de una en la columna de la otra mostraría su cobertura y su precio bajo una
// promesa que no es la suya. Si falta, se calcula; nunca se sustituye.
function solutionOptionResult(e,o,option){
  const all=[o?.optimal_scenario,...(e?.scenarioResults||[])].filter(Boolean);
  const n=o?.recommendation?.functional_level_id;
  return all.find(s=>!s.implementation&&!s.assumptions?.length&&(!n||!s.functional_level_id||s.functional_level_id===n)&&
    s.ai_level_id===option.aiId&&s.action_id===option.actionId)||null;
}
// Las tres se calculan al mismo nivel funcional que recomienda el motor, para que la comparación sea
// entre inteligencias y no entre alcances distintos. Si no hay recomendación, se deja que decida el
// motor en vez de fijar un nivel aquí.
async function compareSolutionOptions(){
  let e=currentEng();const o=currentDiagnosticOutput(e);
  if(!o)return toast('Recalcula el diagnóstico vigente antes de comparar opciones.');
  // El resto de la aplicación vuelve a sondear antes de rendirse (engine-adapter.js 344 y 367);
  // aquí se daba por caído el motor con una bandera que puede llevar hasta 5 s caducada, así que
  // pedía conectar un backend que ya estaba levantado. Se repinta para que la pantalla refleje
  // lo recién medido en vez de dejar sólo un aviso que se va. 2026-12-15.
  if(!state.backendOnline&&!(await checkBackend())){render();return toast('Conecta el backend para comparar opciones.')}
  const level=o.recommendation?.functional_level_id||null;
  if(solutionOptionCatalogue().every(x=>solutionOptionResult(e,o,x)))
    return document.getElementById('scenarioDecision')?.scrollIntoView({block:'start'});
  const btn=document.getElementById('compareOptions');
  if(btn){btn.disabled=true;btn.textContent='Comparando…'}
  const failed=[];
  for(const option of solutionOptionCatalogue()){
    if(solutionOptionResult(e,o,option))continue;
    try{
      const result=await requestScenario(e,o,{
        scenario_name:option.name,action_id:option.actionId,
        functional_level_id:level,ai_level_id:option.aiId,assumptions:[],
        commercial_scope:null
      });
      e=currentEng();storeAlternative(e,result);
    }catch(err){failed.push(`${solutionOptionLabel(option.aiId)}: ${err.message}`)}
  }

  render();
  if(failed.length)toast('No se han podido calcular todas las opciones. '+failed[0]);
}

// Un escenario se llama igual en todas las pantallas. Si corresponde a una de las tres opciones
// gobernadas, lleva su nombre; elegir «Asistida por IA» en Escenarios y leer «Alternativa 2» en la
// cotización rompe el hilo entre decidir y poner precio. Las alternativas a medida sí se numeran,
// porque no tienen nombre propio en el catálogo.
function quoteScenarioName(scenario,index){
  if(scenario?.action_id==='ACT00')return 'Mantener el proceso actual';
  if(scenario?.implementation||scenario?.assumptions?.length)return scenario.scenario_name+' · '+(index+1);
  const option=solutionOptionCatalogue().find(x=>
    x.aiId===scenario?.ai_level_id&&x.actionId===scenario?.action_id);
  return option?solutionOptionLabel(option.aiId):`Alternativa ${index+1}`;
}
function solutionOptionColumn(e,o,option){
  const r=solutionOptionResult(e,o,option);
  const chosen=r&&(e.scenarioResults||[]).indexOf(r)+1===(e.selectedScenarioIndex??0);
  const row=(label,value)=>`<div class="option-row"><small>${esc(label)}</small><div>${value}</div></div>`;
  const list=items=>items&&items.length?`<ul class="plain-list">${items.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'<span class="field-help">—</span>';
  // Cobertura y capacidades vienen del motor; si no hay resultado, se dice, no se rellena.
  const solves=r?(()=>{
    const coverage=scenarioCoverage(r);
    return coverage.length?list(coverage):'Sin hallazgos aplicables';
  })():'<span class="field-help">Pendiente de calcular</span>';
  const caps=r?.capability_delta?.included||[];
  const adds=!r?'<span class="field-help">Pendiente de calcular</span>'
    :caps.length?list(caps.map(id=>businessEngineLabel('capability',id))):'Sin capacidades acreditadas';
  const risk=r?.risk?.status==='RISK_REASSESS_REQUIRED'?'Reevaluar los controles':r?.risk?.residual_level?esc(engineLabel('risk_level',r.risk.residual_level)):'<span class="field-help">Pendiente de calcular</span>';
  // Precio sólo si lo da el motor. Ni estimaciones ni ceros.
  const price=!r?'<span class="field-help">Pendiente de calcular</span>'
    :r.quote?.status==='BLOCKED'?'<span class="field-help">Sin precio autorizado</span>'
    :scenarioMissingEffort(r.quote)?'<span class="field-help">'+esc(scenarioMissingEffortLabel(r.quote))+'</span>'
    :r.quote?.one_off_eur==null?'<span class="field-help">No disponible</span>'
    :`<b>${eur(r.quote.one_off_eur)}</b>${r.quote.status==='PROVISIONAL'?'<span class="field-help"> Provisional</span>':''}${r.payback_months!=null?`<span class="field-help">Retorno en ${num(r.payback_months)} meses</span>`:''}`;
  const priceWhy=r?quoteBlockReasons(r.quote):'';
  // [AUNEA-FE-OPTION-AUTHORITY-733] START — Qué puede decidir cada nivel, del catálogo gobernado
  // SOURCE: REF_LEVEL_AI.Decision_Authority. Es el único campo que distingue I1 de I2: _caps_for
  // (engines.py 585-596) sólo bloquea capacidades de IA cuando el nivel es I0, así que asistida y
  // agente acotado incluyen exactamente las mismas. Si el catálogo no trae el campo, no hay fila.
  const autoridadCruda=(schema?.tables?.REF_LEVEL_AI||[])
    .find(x=>x.AI_Level_ID===option.aiId)?.Decision_Authority||'';
  const autoridad=autoridadCruda
    ?businessEngineLabel('decision_authority',option.aiId,autoridadCruda):'';
  // [AUNEA-FE-OPTION-AUTHORITY-733] END
  const pick=r?`<button class="btn btn-small ${chosen?'btn-primary':'btn-outline'}" data-pick-option="${attr(option.aiId)}">${chosen?'Opción elegida':'Elegir esta opción'}</button>`:'';
  return `<div class="card option-card${chosen?' is-chosen':''}" data-option="${attr(option.aiId)}">
    <header class="option-head"><span class="tobe-eyebrow">${esc(option.aiId)}</span>
      <h3>${esc(solutionOptionLabel(option.aiId))}</h3>
      <p class="field-help">${esc(option.approach)}</p></header>
    ${autoridad?row('Qué puede decidir','<span class="field-help">'+esc(autoridad)+'</span>'):''}
    ${row('Cuándo aplica','<span class="field-help">'+esc(option.condition)+'</span>')}
    ${row('Qué resuelve',solves)}
    ${row('Qué aporta',adds)}
    ${row('Qué exige',list(option.dependencies))}
    ${row('Qué hay que vigilar','<span class="field-help">'+esc(option.drawback)+'</span>')}
    ${row('Riesgo que queda',risk)}
    ${row('Qué cuesta',price+priceWhy)}
    <div class="option-foot">${pick}</div>
  </div>`;
}

// [AUNEA-FE-SCENARIO-OPTIONS-520] END

// [AUNEA-FE-SCENARIO-DECISION-627] START — Decision on the saved scenario relation.
// SOURCE: Simulator §39, SG-02/03/08, DELTA-01…11, DEC-034/050/052/055.
// INPUTS: ScenarioResult, current PG11 design and scope reference. OUTPUT: PG14 comparison.
// SIDE_EFFECTS: store the selected index on explicit choice only. CHANGE_RISK: HIGH.
function scenarioIsCurrent(e,s){
  const bound=s?.implementation?.source;
  if(!bound)return !!s;
  const source=designCostSource(e);
  return !!source&&Object.entries(source).every(([key,v])=>bound[key]===v);
}
function scenarioMissingEffort(q){
  return q?.missing_effort||(q?.product_id==='PROD-A-P2'&&q.status==='PROVISIONAL'&&!q.one_off_eur?'IMPLEMENTATION':null);
}
// [AUNEA-FE-MISSING-EFFORT-742] START
// SOURCE: Quote.missing_effort (backend/aunea_backend/engines.py:559-561). El motor distingue si
// lo que falta son horas de IMPLANTACION o de IA, y las seis celdas que lo presentaban decian
// «Faltan horas» a secas: en la tabla de Escenarios salian cinco filas con la misma frase en
// dos columnas distintas por dos motivos distintos, sin decir cual ni donde se declara.
function scenarioMissingEffortLabel(q){
  const falta=scenarioMissingEffort(q);
  if(!falta)return '';
  if(falta==='AI')return 'Faltan horas de IA';
  if(falta==='IMPLEMENTATION')return 'Faltan horas de implantación';
  return 'Faltan horas';
}
// [AUNEA-FE-MISSING-EFFORT-742] END
function scenarioTitle(s,index){
  if(index===0)return 'Óptimo';
  if(s.action_id==='ACT00')return 'Mantener el proceso actual';
  return quoteScenarioName(s,index-1);
}
function scenarioCoverage(s){
  const labels={RESOLVED:'Cubierto',PARTIAL:'Parcial',UNRESOLVED:'Sin resolver'};
  return Object.entries(s.coverage_by_pain||{}).filter(([,v])=>labels[v])
    .map(([id,v])=>businessEngineLabel('pain',id)+' · '+labels[v]);
}
function scenarioChanges(e,s){
  if(s.action_id==='ACT00')return 'Se mantiene el AS-IS';
  if(!s.implementation)return 'Sin versión de diseño vinculada';
  if(!scenarioIsCurrent(e,s))return 'Versión anterior. Vuelve a estimar en PG13.';
  const changes=designEconomicsInput(e).activities.filter(a=>a.added||a.transformation!=='Se mantiene'||a.time_entered);
  return '<details><summary>TO-BE v'+s.implementation.source.tobe_version+' · Ver cambios</summary>'+
    (changes.map(a=>'<p>'+esc(a.name)+' · '+esc(a.added?'Nueva actividad':a.transformation)+
      (a.future_minutes!=null?' · '+esc(num(a.future_minutes))+' min':'')+'</p>').join('')||'Sin cambios de actividad')+
    '<button class="btn btn-small" data-page="comparacion">Abrir comparación</button></details>';
}
function scenarioBasis(s){
  const labels=[['future_active_hours','Trabajo futuro','h/año'],['future_wait_hours','Espera futura','h/año'],
    ['explicit_reduction_factor','Factor de reducción',''],['preventable_loss_fraction','Fracción evitable',''],
    ['realized_cash_saving_eur_annual','Caja','€/año']];
  const items=(s.assumptions||[]).map(a=>{
    const counted=['RESOLVED','PARTIAL'].includes(s.coverage_by_pain?.[a.pain_id]);
    return '<p><b>'+esc(businessEngineLabel('pain',a.pain_id))+'</b> · '+esc(engineLabel('evidence_quality',a.confidence_type))+
      (counted?'':' · Excluido por falta de cobertura')+'<br>'+
      labels.filter(([k])=>a[k]!=null).map(([k,l,u])=>l+' · '+esc(num(a[k]))+' '+u).join('<br>')+
      '<br>'+esc(a.rationale||'Sin fundamento documentado')+'</p>';
  });
  return items.length?'<details><summary>Ver supuestos y fuentes</summary>'+items.join('')+'</details>':'Sin supuestos';
}
function scenarioDecision(e,o){
  if(state.uiMode!=='INTERNAL'||!o.optimal_scenario?.scenario_id)return '';
  const all=[o.optimal_scenario,...(e.scenarioResults||[])],selected=e.selectedScenarioIndex??0;
  const order=[...new Set([0,selected,...all.map((s,i)=>i).reverse()])].filter(i=>all[i]);
  const entries=order.map(i=>({s:all[i],i,current:scenarioIsCurrent(e,all[i])}));
  const row=(title,fn)=>auneaUiTableRow([title,...entries.map(({s,i,current})=>fn(s,i,current))],entries.map((_,i)=>i+1));
  const pending='<span class="field-help">Sin calcular</span>';
  const list=(values,label)=>values.length?'<details><summary>'+label+' ('+values.length+')</summary>'+
    values.map(v=>'<p>'+esc(v)+'</p>').join('')+'</details>':'—';
  const caps=(s,k)=>(s.capability_delta?.[k]||[]).map(id=>businessEngineLabel('capability',id));
  const cost=k=>(s,i,live)=>{
    const q=s.quote;
    if(!live)return 'Versión anterior';
    if(s.action_id==='ACT00')return 'Sin implantación';
    if(q?.status==='BLOCKED')return 'Bloqueada';
    if(scenarioMissingEffort(q))return scenarioMissingEffortLabel(q);
    if(q?.[k]==null)return pending;
    const d=s.delta_vs_optimal?.[k];
    return '<b>'+esc(eur(q[k]))+'</b>'+(d==null||!i?'':'<div class="field-help">'+
      (d===0?'Igual al óptimo':esc(eur(Math.abs(d)))+(d>0?' más':' menos')+' que el óptimo')+'</div>');
  };
  const benefit=(key,fmt)=>(s,i,live)=>!live||s.economics?.[key]==null?pending:esc(fmt(s.economics[key]));
  const hours=v=>num(v)+' h';
  const choice=(s,i,live)=>{
    if(!live)return 'Versión anterior';
    const choose=i===selected?'<strong class="conditional-tag">Seleccionado</strong>':
      '<button class="btn btn-small btn-outline" data-scenario-select="'+i+'">Seleccionar</button>';
    const simulate=s.implementation?'<button class="btn btn-small" data-simulate="'+i+'">Simular recuperación</button>':'';
    const price=!s.implementation&&s.quote?.status!=='BLOCKED'&&['PROD-S-GEN','PROD-A-P2'].includes(s.quote?.product_id)&&
      (i===0||solutionOptionCatalogue().some(x=>solutionOptionResult(e,o,x)===s))&&designCostSource(e);
    return choose+simulate+(price?'<button class="btn btn-small" data-estimate="'+i+'">Estimar implantación</button>':'');
  };
  const rows=row('Decisión',choice)+row('Solución',s=>esc(actionLabel(s.action_id)))+
    row('Proceso',(s,i,live)=>scenarioChanges(e,s))+
    row('Alcance e IA',s=>s.action_id==='ACT00'?'Sin cambios':esc([funcLevelLabel(s.functional_level_id),aiLevelLabel(s.ai_level_id)].join(' · ')))+
    row('Hallazgos',s=>list(scenarioCoverage(s),'Ver cobertura'))+
    row('Capacidades',s=>[['included','Incluidas'],['added','Añadidas frente al óptimo'],['removed','Retiradas frente al óptimo'],['blocked','Bloqueadas']]
      .filter(([k])=>caps(s,k).length).map(([k,label])=>list(caps(s,k),label)).join('')||'—')+
    row('Riesgo y controles',s=>s.risk?.status==='RISK_REASSESS_REQUIRED'?'Reevaluar los controles':
      esc(engineLabel('risk_level',s.risk?.residual_level||'UNKNOWN'))+' · '+esc(engineLabel('risk_status',s.risk?.status||'UNKNOWN'))) +
    row('Cotización',s=>s.action_id==='ACT00'?'No aplica':esc(engineLabel('quote_status',s.quote?.status||'PROVISIONAL')))+
    row('Inversión inicial',cost('one_off_eur'))+row('Soporte al mes',cost('recurring_monthly_eur'))+
    row('Herramientas al mes',cost('tool_cost_monthly_eur'))+row('Coste a 12 meses',cost('tco_12m_eur'))+
    row('Coste a 36 meses',cost('tco_36m_eur'))+
    row('Trabajo recuperable al año',benefit('annual_active_hours',hours))+
    row('Espera reducible al año',benefit('annual_wait_hours',hours))+
    row('Capacidad anual',benefit('capacity_value_eur_annual',eur))+
    row('Pérdida evitable al año',benefit('direct_loss_eur_annual',eur))+
    row('Ahorro de caja anual',benefit('realized_cash_saving_eur_annual',eur))+
    row('Recuperación',(s,i,live)=>{
      if(!live||s.action_id==='ACT00')return 'No aplica';
      if(s.payback_months!=null)return '<b>'+esc(num(s.payback_months))+' meses</b><div class="field-help">Según caja anual declarada</div>';
      if(['BLOCKED','MANUAL_REVIEW'].includes(s.quote?.status))return 'Revisar cotización';
      if(scenarioMissingEffort(s.quote))return scenarioMissingEffortLabel(s.quote);
      return s.economics?.realized_cash_saving_eur_annual>0?pending:'Falta ahorro de caja positivo';
    })+row('Evidencia',scenarioBasis);
  return section('Comparación y decisión','El óptimo sigue siendo la referencia. La selección se usa en Cotización y Revisión humana.',
    '<div id="scenarioDecision">'+auneaUiDataTable(['Criterio',...entries.map(({s,i})=>scenarioTitle(s,i))],rows,{id:'scenarioMatrix'})+
    '<p class="field-help">La recuperación divide la inversión por el ahorro mensual de caja. Las horas liberadas y las pérdidas evitables se muestran por separado. Los importes provisionales dependen de la validación del alcance.</p>'+
    // [AUNEA-FE-MISSING-EFFORT-742] START
    // Donde se declaran las horas que faltan: el formulario «Coste de implantación» de
    // Recomendación / pricing, que es el unico escritor de commercial_scope del producto.
    faltanHorasNota(entries)+
    // [AUNEA-FE-MISSING-EFFORT-742] END
    '<button class="btn btn-outline" data-page="quote">Ver cotización</button> <button class="btn btn-outline" data-page="revision">Revisión humana</button>'+
    (!all.some(s=>s.action_id==='ACT00')?'<button class="btn" id="keepCurrent">Comparar con el proceso actual</button>':'')+'</div>');
}
// [AUNEA-FE-MISSING-EFFORT-742] START
function faltanHorasNota(entries){
  const falta=new Set(entries.map(({s})=>scenarioMissingEffort(s.quote)).filter(Boolean));
  if(!falta.size)return '';
  const cuales=[falta.has('IMPLEMENTATION')?'las de implantación':null,
                falta.has('AI')?'las de IA':null].filter(Boolean).join(' y ');
  return '<p class="field-help"><b>Las columnas sin importe esperan horas estimadas</b> —'+
    esc(cuales)+'—. Se declaran en «Coste de implantación», dentro de Recomendación / pricing, '+
    'sobre la recomendación óptima. '+
    '<button class="btn btn-small btn-outline" data-page="recomendacion">Estimar las horas</button></p>';
}
// [AUNEA-FE-MISSING-EFFORT-742] END
function storeAlternative(e,result){
  const previous=e.scenarioResults||[];
  if(previous.some(x=>x.scenario_id===result.scenario_id))return false;
  e.scenarioResults=[...previous,result];
  if(typeof saveState==='function'&&!saveState('Guardar alternativa en el estudio')){
    e.scenarioResults=previous;
    throw Error('No se pudo guardar la alternativa en este navegador.');
  }
  return true;
}
function bindScenarioDecision(panel){
  const e=currentEng(),o=currentDiagnosticOutput(e),all=[o.optimal_scenario,...(e.scenarioResults||[])];
  panel.onclick=async ev=>{
    const b=ev.target.closest('button');
    if(!b||b.dataset.page)return;
    const index=Number(b.dataset.scenarioSelect??b.dataset.simulate??b.dataset.estimate);
    const s=all[index];
    if(b.id==='keepCurrent'){
      b.disabled=true;
      try{
        const result=await requestScenario(e,o,{action_id:'ACT00',scenario_name:'Mantener el proceso actual'});
        storeAlternative(currentEng(),result);render();
      }catch(err){b.disabled=false;toast(err.message);}
      return;
    }
    if(!s||!scenarioIsCurrent(e,s))return toast('Revisa la versión de la alternativa.');
    if(b.dataset.simulate!=null)return createScenario(null,s);
    if(b.dataset.estimate!=null){
      implementationTarget={key:currentImplementation(e).key,scenarioId:s.scenario_id};
      setPage('recomendacion');
      document.getElementById('costScope')?.scrollIntoView({block:'center'});
      return;
    }
    chooseScenario(index);
  };
}
// [AUNEA-FE-SCENARIO-DECISION-627] END

async function createScenario(presetIndex=null,basis=null){
  // [AUNEA-FE-SCENARIO-PRESETS-152] START — Canonical options, never assumed savings or automatic approval
  const preset=Number.isInteger(presetIndex)&&typeof ASIS_CONDITIONAL_DIRECTIONS!=='undefined'
    ?ASIS_CONDITIONAL_DIRECTIONS[presetIndex]||null:null;
  // [AUNEA-FE-SCENARIO-PRESETS-152] END
  const e=currentEng(),o=currentDiagnosticOutput(e);
  if(!o)return toast('Recalcula el diagnóstico vigente antes de comparar escenarios.');
  if(!state.backendOnline)return toast('Conecta el backend para comparar escenarios.');
  const source=typeof engagementOfRecord==='function'?engagementOfRecord(e):e;
  const rows=typeof normalizeEconomicInputs==='function'?normalizeEconomicInputs(source):[];
  const coverage=(basis||o.optimal_scenario)?.coverage_by_pain||{};
  const painIds=Object.keys(coverage).filter(id=>['RESOLVED','PARTIAL'].includes(coverage[id]));
  const assumptionCards=painIds.map((pid,i)=>{
    const prior=basis?.assumptions?.find(a=>a.pain_id===pid)||{};
    const inputs=rows.filter(r=>r.pain_id===pid);
    const input=(key,id,label,max='')=>`<div class="field"><label for="${id}_${i}">${label}</label>
      <input type="number" min="0" ${max} step="any" id="${id}_${i}" value="${attr(prior[key]??'')}" placeholder="Opcional"></div>`;
    return `<div class="card card-pad aunea-ui-mt-12"><h3>${esc(businessEngineLabel('pain',pid))}</h3>
      <div class="form-grid">
      ${inputs.some(r=>r.annual_active_hours!=null)?input('future_active_hours','scFutureActive','Horas activas futuras al año')+
        input('explicit_reduction_factor','scReduction','O bien, reducción (0–1)','max="1"'):''}
      ${inputs.some(r=>r.annual_wait_hours!=null)?input('future_wait_hours','scFutureWait','Horas de espera futuras al año'):''}
      ${inputs.some(r=>r.direct_loss_eur_annual!=null)?input('preventable_loss_fraction','scLossFraction','Fracción de pérdida evitable (0–1)','max="1"'):''}
      ${input('realized_cash_saving_eur_annual','scCash','Ahorro de caja realizable (€/año)')}
      <div class="field"><label>Tipo de evidencia</label>${auneaSelectControl('scConfidence_'+i,
        ['HYPOTHESIS','AUNEA_ESTIMATE','CLIENT_DECLARED','MEASURED'].map(value=>({value,label:engineLabel('evidence_quality',value)})),
        prior.confidence_type||'HYPOTHESIS',{placeholder:'Selecciona…'})}</div>
      <div class="field span-2"><label for="scRationale_${i}">Fundamento y fuente del supuesto</label>
      <textarea id="scRationale_${i}" placeholder="Explica el cambio, qué gasto desaparece y cómo lo has comprobado.">${esc(prior.rationale||'')}</textarea></div>
      </div></div>`;
  }).join('');
  const choose=(id,label,rows,key,fn,value)=>'<div class="field"><label>'+label+'</label>'+
    auneaSelectControl(id,[{value:'',label:'Mantener recomendación'},...(rows||[]).map(x=>({value:x[key],label:fn(x[key])}))],
      value||'',{placeholder:'Mantener recomendación'})+'</div>';
  const context=basis?'<div class="notice info">'+esc(actionLabel(basis.action_id))+' · '+esc(eur(basis.quote.one_off_eur))+
    ' de inversión · '+esc(eur(basis.implementation.monthly_eur))+' al mes · TO-BE v'+basis.implementation.source.tobe_version+'</div>':'';
  const name=basis?'Simulación '+(e.scenarioResults.length+1)+' · '+actionLabel(basis.action_id):preset?.name||'Alternativa '+(e.scenarioResults.length+1);
  const fields=basis?'':choose('scAction','Acción',schema.tables.REF_ACTION,'Action_ID',actionLabel,preset?.actionId)+
    choose('scN','Nivel funcional',schema.tables.REF_LEVEL_FUNC,'Functional_Level_ID',funcLevelLabel)+
    choose('scI','Nivel IA',(schema.tables.REF_LEVEL_AI||[]).filter(x=>x.AI_Level_ID!=='I3'),'AI_Level_ID',aiLevelLabel,preset?.aiId);
  openModal(basis?'Simular recuperación':'Crear escenario alternativo',context+
    '<div class="form-grid"><div class="field"><label for="scName">Nombre de la alternativa</label><input id="scName" value="'+attr(name)+'"></div>'+fields+'</div>'+
    (painIds.length?'<p class="field-help">Introduce solo importes justificables. Usa el ahorro anual después de los nuevos gastos recurrentes. Evita contar el mismo ahorro en dos hallazgos. Las horas liberadas se valoran por separado.</p>':
      '<p class="notice warn">El diagnóstico no identifica hallazgos cubiertos para estimar la recuperación.</p>')+
    assumptionCards+'<p class="field-help" role="alert" id="scError"></p>',async()=>{
    const field=id=>document.getElementById(id);
    const button=field('modalSave');
    if(button?.disabled)return;
    const number=(id,max=null)=>{
      const el=field(id);
      if(!el)return null;
      if(el.validity?.badInput)throw Error('Revisa el formato de los números.');
      if(el.value==='')return null;
      const n=Number(el.value);
      if(!Number.isFinite(n)||n<0||(max!==null&&n>max))throw Error('Revisa los importes y las fracciones entre 0 y 1.');
      return n;
    };
    try{
      const assumptions=[];
      painIds.forEach((pid,i)=>{
        const values={future_active_hours:number('scFutureActive_'+i),future_wait_hours:number('scFutureWait_'+i),
          explicit_reduction_factor:number('scReduction_'+i,1),preventable_loss_fraction:number('scLossFraction_'+i,1),
          realized_cash_saving_eur_annual:number('scCash_'+i)};
        if(!Object.values(values).some(v=>v!=null))return;
        if(values.future_active_hours!=null&&values.explicit_reduction_factor!=null)
          throw Error('Indica las horas futuras o el factor de reducción para cada hallazgo.');
        const rationale=field('scRationale_'+i).value.trim();
        if(!rationale)throw Error('Explica el fundamento de '+businessEngineLabel('pain',pid)+'.');
        assumptions.push({pain_id:pid,...values,rationale,confidence_type:field('scConfidence_'+i).value,
          source_or_rule_id:'RULE_SCENARIO_ECONOMICS'});
      });
      const scenario_name=field('scName').value.trim();
      if(!scenario_name)throw Error('Indica un nombre para la alternativa.');
      if(basis&&!assumptions.length)throw Error('Introduce un supuesto antes de simular.');
      if(basis&&!scenarioIsCurrent(currentEng(),basis))throw Error('La implantación ya no corresponde al diseño.');
      const scenario=basis?{scenario_name,assumptions,action_id:basis.action_id,
        functional_level_id:basis.functional_level_id,ai_level_id:basis.ai_level_id,
        commercial_scope:basis.implementation.commercial_scope,cost_source:basis.implementation.source}:
        {scenario_name,assumptions,action_id:field('scAction').value||null,functional_level_id:field('scN').value||null,
          ai_level_id:field('scI').value||null,commercial_scope:null};
      if(scenario.action_id==='ACT00'&&assumptions.length)throw Error('Mantener el proceso actual no genera ahorros de implantación.');
      if(button)button.disabled=true;
      const result=await requestScenario(e,o,scenario);
      if(button&&!button.isConnected)return;
      if(basis&&(!scenarioIsCurrent(currentEng(),result)||JSON.stringify(result.quote)!==JSON.stringify(basis.quote)))
        throw Error('La inversión cambió. Vuelve a estimar la implantación.');
      const created=storeAlternative(currentEng(),result);
      closeModal();render();
      if(!created)toast('Ya existe una alternativa con los mismos datos. Se conserva la original.');
    }catch(err){
      const error=field('scError');
      if(error){error.textContent=err.message;error.scrollIntoView({block:'nearest'});}
      else toast(err.message);
    }finally{if(button)button.disabled=false;}
  },'Calcular y guardar');
}
async function downloadQuotePdf(){
  const e=currentEng(),review=approvedOutputReview(e);
  if(!review)return toast('Aprueba los resultados en Revisión humana antes de generar un entregable para cliente.');
  if(!state.backendOnline)return toast('Conecta el backend para generar el PDF.');
  const source=review.sources;
  if(!review.approval||!buildResultsProjection(e))return toast('La versión aprobada ha cambiado. Revisa los resultados antes de generar el PDF.');
  const request=reviewRequest(review);
  const btn=document.getElementById('printQuote');
  if(btn){btn.disabled=true;btn.textContent='Generando…'}
  try{
    await checkReviewIntegrity(review);
    const response=await fetch(state.backendUrl+'/v1/deliverables/pdf',{method:'POST',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({diagnostic:source.output,request})});
    if(!response.ok)throw new Error((await response.json()).detail||'Revisa el diagnóstico y la opción seleccionada.');
    const blob=await response.blob(),live=approvedOutputReview(currentEng());
    if(live?.id!==review.id||reviewPriceAuthorized(live)!==request.include_price||
        !buildResultsProjection(currentEng())||JSON.stringify(reviewRequest(live))!==JSON.stringify(request))
      throw new Error('La revisión cambió durante la generación. Vuelve a generar el documento.');
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    const raw=[request.client_name||'Cliente',request.process_name||'Diagnostico'].join('_')
      .normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9_-]+/g,'_').slice(0,80);
    a.href=url;a.download='AUNEA_'+raw+'_v'+review.version+'.pdf';document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),500);toast('PDF generado y descargado.');
  }catch(err){toast('No se pudo generar el PDF. '+err.message)}
  finally{if(btn){btn.disabled=false;btn.textContent='Descargar PDF'}}
}
function quotePage(){const e=currentEng();if(!e) return noOfficial('Cotización','La cotización consume el escenario seleccionado y Pricing Engine.');const o=currentDiagnosticOutput(e);if(!o)return noOfficial('Cotización','El diagnóstico no existe o ya no corresponde al snapshot confirmado actual. Recalcula antes de preparar cotización o entregables.');const scenarios=[{name:'Recomendación óptima',data:o.optimal_scenario},...(e.scenarioResults||[]).map((s,i)=>({name:quoteScenarioName(s,i),data:s}))],sel=e.selectedScenarioIndex??0,q=scenarios[sel]?.data?.quote||o.quote||{};
  // Pricing puede bloquear o simplemente no devolver importe. Un importe ausente mostrado como
  // 0 € afirma un precio que nadie ha autorizado, así que se dice con la misma fórmula que
  // Escenarios y Recomendación.
  if(sel&&!scenarioIsCurrent(e,scenarios[sel]?.data))return pageTop('Cotización','La alternativa corresponde a otra revisión del diseño.',
    '<button class="btn btn-primary" data-page="escenarios">Elegir escenario vigente</button>');
  const money=v=>q.status==='BLOCKED'?'Sin precio autorizado':scenarioMissingEffort(q)?scenarioMissingEffortLabel(q):v==null?'No disponible':eur(v);
  return pageTop('Cotización','Selecciona qué escenario cotizar. La recomendación óptima sigue siendo inmutable.',`<button class="btn" id="printQuote">Descargar PDF</button><button class="btn btn-primary" id="createProject">Crear proyecto</button>`)+section('Escenario a cotizar','Puedes usar la recomendación o una alternativa calculada.',`<div class="field">${auneaSelectControl('quoteScenario',scenarios.map((s,i)=>({value:String(i),label:s.name})),String(sel),{placeholder:'Selecciona escenario'})}</div><div class="grid g4 aunea-ui-mt-14"><div class="card metric"><small>Inversión inicial</small><strong>${money(q.one_off_eur)}</strong></div><div class="card metric"><small>Soporte mensual</small><strong>${q.status==='BLOCKED'||q.recurring_monthly_eur==null?money(q.recurring_monthly_eur):eur(q.recurring_monthly_eur)+'/m'}</strong></div><div class="card metric"><small>Coste a 12 meses</small><strong>${money(q.tco_12m_eur)}</strong></div><div class="card metric"><small>Estado</small><strong class="aunea-ui-metric-status">${q.status?esc(engineLabel('quote_status',q.status)):'—'}</strong></div></div>${quoteBlockReasons(q)}`)+`<div class="internal-only">${section('Biblioteca de productos y niveles','Consulta interna para preparar escenarios; no sustituye Pricing Engine.',libraryHtml())}</div>`}
// [AUNEA-FE-RESULTS-OFFICIAL-PAGES-410] END
