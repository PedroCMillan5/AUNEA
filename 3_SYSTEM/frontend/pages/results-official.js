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
let implementationPreview=null;
function currentImplementation(e){
  const source=designCostSource(e);
  if(!source||state.uiMode!=='INTERNAL')return null;
  const key=JSON.stringify([e.id,state.backendUrl,designEconomicsInput(e)]);
  const saved=(e.scenarioResults||[]).findLast(s=>s.implementation&&
    Object.entries(source).every(([k,v])=>s.implementation.source[k]===v));
  return {source,key,saved,draft:implementationPreview?.key===key?implementationPreview:null};
}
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
    ['Base del servicio',q.product_id==='PROD-A-P2'?'Se valora por jornadas':'Catálogo vigente',c.base_eur],
    ['Trabajo de implantación',num(scope.additional_effort_days)+(scope.additional_effort_days===1?' jornada':' jornadas')+' × '+eur(c.daily_rate_eur),c.effort_eur],
    ...(s.ai_level_id==='I1'?[['Configuración y evaluación de IA',num(scope.ai_effort_days)+(scope.ai_effort_days===1?' jornada':' jornadas')+' × '+eur(c.daily_rate_eur),c.ai_eur]]:[]),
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
  const product=o.quote?.product_id;
  if(o.quote?.status==='BLOCKED')return section('Coste de implantación',
    o.risk_result?.residual_level==='R3'?'Riesgo crítico R3. La cotización automática está bloqueada. Revisa los controles con el responsable antes de presupuestar.':
    'Cotización bloqueada. Revisa la recomendación y la configuración de precios.',
    '<button class="btn btn-outline" data-page="comparacion">Consultar impacto operativo</button>');
  if(!['PROD-S-GEN','PROD-A-P2'].includes(product))
    return section('Coste de implantación','La recomendación vigente no dispone de una implantación cotizable.',
      '<button class="btn btn-outline" data-page="escenarios">Consultar alternativas</button>');
  const previous=ctx.draft?.result||ctx.saved;
  const values=previous?.implementation?.commercial_scope||e.commercialScope||{};
  const field=(key,label)=>'<div class="field"><label for="cost_'+key+'">'+label+'</label>'+
    '<input id="cost_'+key+'" name="'+key+'" type="number" step="0.01" min="0" required placeholder="Pendiente" value="'+attr(values[key]??'')+'"></div>';
  const flag=(key,title)=>'<label class="check"><input name="'+key+'" type="checkbox"'+(values[key]===true?' checked':'')+'> '+title+'</label>';
  return section('Coste de implantación','TO-BE v'+ctx.source.tobe_version+' · Incluye solo los importes de la solución propuesta. Indica 0 cuando hayas comprobado que un concepto no aplica.',
    '<form id="costScope" class="internal-only"><div class="form-grid">'+
      field('additional_effort_days',product==='PROD-A-P2'?'Jornadas de optimización':'Jornadas adicionales a la base')+
      (o.recommendation.ai_level_id==='I1'?field('ai_effort_days','Jornadas específicas de IA'):'')+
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
  return section('Implantación del diseño revisado','Estimación de la recomendación actual. Guardarla conserva el óptimo y la selección anterior.',
    costBreakdown(ctx.draft.result)+(saved?'<p role="status">Alternativa guardada.</p>':
    '<button class="btn btn-primary" id="saveCostScenario">Guardar como alternativa</button>')+
    ' <button class="btn btn-outline" data-page="recomendacion">Ajustar alcance</button>');
}
function bindImplementationCost(){
  const form=document.getElementById('costScope'),output=document.getElementById('costOutput');
  if(form){
    const original=currentImplementation(currentEng());
    let revision=0;
    form.oninput=()=>{revision++;implementationPreview=null;output.textContent='Vuelve a calcular para actualizar los importes.';};
    output.onclick=ev=>{if(ev.target.closest('[data-cost-next]'))setPage('escenarios');};
    form.onsubmit=async ev=>{
      ev.preventDefault();
      const seq=++revision,button=form.querySelector('button[type="submit"]');
      const e=currentEng(),ctx=currentImplementation(e);
      if(!ctx||ctx.key!==original.key){output.textContent='El diseño ha cambiado. Abre de nuevo la recomendación.';return;}
      const scope={ai_effort_days:0};
      for(const field of form.querySelectorAll('input[name]'))
        scope[field.name]=field.type==='checkbox'?field.checked:field.valueAsNumber;
      const request={scenario_name:'Implantación · TO-BE v'+ctx.source.tobe_version,
        commercial_scope:scope,cost_source:ctx.source};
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
      const previous=live.scenarioResults||[];
      if(!previous.some(s=>s.scenario_id===result.scenario_id)){
        live.scenarioResults=[...previous,result];
        if(!saveState('Guardar alternativa de implantación')){
          live.scenarioResults=previous;
          throw Error('No se pudo guardar la alternativa en el estudio.');
        }
      }
      render();
    }catch(err){toast(err.message);save.disabled=false;}
  };
}
// [AUNEA-FE-PG13-IMPLEMENTATION-625] END

function recommendationPage(){const e=currentEng();if(!e)return noOfficial('Recomendación','La recomendación oficial sólo se muestra después de ejecutar el backend.');const o=currentDiagnosticOutput(e);if(!o)return noOfficial('Recomendación','El diagnóstico no existe o ya no corresponde al snapshot confirmado actual. Recalcula antes de continuar.');const r=o.recommendation||{},q=o.quote||{},record=typeof engagementOfRecord==='function'?engagementOfRecord(e):e,hot=(record.frictions||[]).filter(x=>x.status!=='SUPERSEDED').sort((a,b)=>Number(b.impact||0)-Number(a.impact||0)).slice(0,5);return pageTop('Recomendación','Recap de la reunión + recomendación estructurada del backend.',`<button class="btn" data-page="resultados">Ver resultados</button>`)+section('Recomendación óptima','La acción óptima no se sobrescribe; las alternativas se crean como escenarios.',`<div class="grid g4">${codedField('Acción',r.action_id,actionLabel(r.action_id))}${codedField('Nivel funcional',r.functional_level_id,funcLevelLabel(r.functional_level_id))}${codedField('IA',r.ai_level_id,aiLevelLabel(r.ai_level_id))}<div class="notice"><b>Precio base</b><br>${q.status==='BLOCKED'?'Sin precio autorizado':q.product_id==='PROD-A-P2'&&q.status==='PROVISIONAL'&&!q.one_off_eur?'Faltan jornadas':q.one_off_eur==null?'No disponible':eur(q.one_off_eur)}${quoteBlockReasons(q)}</div></div>${informativeCapacityNotice(o)}${state.uiMode==='INTERNAL'?`<div class="notice info aunea-ui-mt-12"><strong>Racional interno:</strong> ${(r.rationale||[]).map(esc).join(' · ')||'Sin racional adicional.'}</div>`:''}`)+implementationEditor(e,o)+section('Puntos calientes','Se muestran desde las fricciones capturadas.',`<div class="result-list">${hot.map(x=>`<div class="result-item"><b>${esc(labelFrom('OS_FRICTION_TYPE',x.friction_type))}</b><p>${esc(x.observable_signal)} · Impacto ${esc(x.impact||'—')}/5</p></div>`).join('')||auneaEmptyMessage('Sin fricciones priorizadas.')}</div>`)+section('Resumen final de la reunión','Texto de devolución editable para cerrar la conversación sin perder el hilo.',`<textarea id="meetingRecap" class="aunea-ui-recap-input">${esc(e.meetingRecap||buildRecap(e,o))}</textarea>`,`<button class="btn btn-outline" id="saveRecap">Guardar resumen</button>`)}
function buildRecap(e,o){const record=typeof engagementOfRecord==='function'?engagementOfRecord(e):e,c=companyById(e.companyId),fs=(record.frictions||[]).filter(x=>x.status!=='SUPERSEDED').slice(0,4).map(x=>labelFrom('OS_FRICTION_TYPE',x.friction_type)).join(', ');return `Hemos revisado con ${c?.name||'el cliente'} el proceso ${record.answers?.DF011||e.title}. El flujo actual se ha estructurado en ${(record.processSteps||[]).filter(x=>x.status!=='SUPERSEDED').length} pasos y las principales fricciones identificadas son: ${fs||'pendientes de priorizar'}. La recomendación del motor es ${actionLabel(o.recommendation?.action_id)}, con nivel ${funcLevelLabel(o.recommendation?.functional_level_id)} e inteligencia ${aiLevelLabel(o.recommendation?.ai_level_id)}. Antes de cerrar propuesta deben revisarse las evidencias y gaps indicados.`}
function noOfficial(title,msg){return pageTop(title,msg,`<button class="btn" data-page="diagnostico">Volver al diagnóstico</button>`)+auneaEmptyState('Resultado oficial pendiente','Conecta AUNEA Backend y calcula el diagnóstico. La interfaz no reproduce reglas de negocio en JavaScript.')}

// __AUNEA_PG11_MODEL_MODULE__
// __AUNEA_PG11_WORKSPACE_MODULE__
function scenariosPage(){
  const e=currentEng();
  if(!e)return noOfficial('Escenarios','Se necesita una recomendación óptima calculada antes de comparar alternativas.');
  const o=currentDiagnosticOutput(e);
  if(!o)return pageTop('Escenarios','Explora alternativas condicionadas; la cotización y los ahorros oficiales exigen diagnóstico vigente.',
      `<button class="btn" data-page="resultados">Consultar análisis AS-IS</button>`)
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
    :`<button class="btn btn-outline" id="compareOptions">Recalcular opciones</button>`;

  return pageTop('Escenarios','Qué resuelve, qué exige, qué riesgo deja y qué cuesta cada forma de resolverlo.',
      action+`<button class="btn" id="newScenario">Crear alternativa a medida</button>`)
    +implementationScenario(e)
    +section('Las tres formas de resolverlo',
      'El mismo alcance funcional, tres niveles de inteligencia. Cobertura, riesgo y precio los calcula el motor sobre el snapshot confirmado; la interfaz no estima nada.',
      `<div class="option-grid">${options.map(x=>solutionOptionColumn(e,o,x)).join('')}</div>`
      +(pending?`<p class="field-help aunea-ui-mt-12">${pending===options.length?'Todavía no se ha calculado ninguna opción.':`Faltan ${pending} por calcular.`} ${sinMotor
        ?'El motor no está conectado y es quien calcula cobertura, riesgo y precio: aquí no puede aparecer nada hasta que responda. Pulsa «Comparar las tres opciones» para reintentar la conexión.'
        :'Pulsa «Comparar las tres opciones».'}</p>`:'')
      +sameBasePriceNotice(e,o)
      +informativeCapacityNotice(o))
    +auneaUiLegacySection('Afinar una opción',
      'Opcional. Los supuestos futuros no hacen falta para ver la comparación: sirven para refinar una opción que ya está delante.',
      `<details class="step-group"><summary><span>Alternativas calculadas con supuestos propios</span><span class="conditional-tag">${(e.scenarioResults||[]).length}</span></summary>`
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
//          grado de IA, y lo que separaría a las tres son jornadas estimadas de forma explícita
//          (CFG-P02, sin recargo porcentual) que el motor sólo admite para la recomendación
//          vigente (engines.py 664: «El alcance corresponde a otra recomendación»).
// SOURCE: REF_PRICING, cuyos arquetipos System son N1..N4; CFG-P02/CFG-P03; engines.py 645-673.
// INPUTS: diagnóstico y opciones calculadas. OUTPUTS: una nota, sólo cuando hay algo que explicar.
// SIDE_EFFECTS: ninguno. CHANGE_RISK: LOW.
// No se escribe aquí ninguna tarifa: la cifra por jornada la publica el backend en el desglose de
// implantación y sólo se enseña allí.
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
    +`<p class="field-help">Lo que las separa son <b>jornadas estimadas de forma explícita</b>, no un recargo porcentual. El motor sólo admite esa estimación para la opción recomendada${recomendada?`, que ahora es <b>${esc(recomendada)}</b>`:''}: para una alternativa devuelve la base del catálogo sin precio autorizado.</p>`
    +(esUnaDeLasTres
      ?`<button type="button" class="btn btn-outline" data-page="recomendacion">Estimar las jornadas en Recomendación</button>`
      :`<p class="field-help">La recomendación vigente no es ninguna de estas tres, así que ninguna puede cotizarse con jornadas mientras siga siéndolo.</p>`)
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
  const encargo=faltanHoras
    ? `<p class="field-help">El business case oficial sigue vacío por otra cosa: hace falta declarar <b>horas anuales por rol</b> en un driver de trabajo activo (ED01–ED08). Esta cifra no lo sustituye ni lo alimenta.</p>`
      +`<button type="button" class="btn btn-outline" data-stage-nav="S07">Declarar economía en la etapa 7</button>`
    : '';
  return `<div class="notice info aunea-ui-mt-12 econ-informative"><b>${esc(titulo)}</b>`
    +`<p class="field-help">Es lo que hoy ocupa el proceso: <b>no es la mejora de ningún escenario</b> ni un ahorro de caja.</p>`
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
  const price=s.quote?.status==='BLOCKED'?'Sin precio autorizado':s.quote?.product_id==='PROD-A-P2'&&s.quote.status==='PROVISIONAL'&&!s.quote.one_off_eur?'Faltan jornadas':s.quote?.one_off_eur==null?'No disponible':eur(s.quote.one_off_eur);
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
  if(r.status===409)throw new Error('El diagnóstico ya no coincide con los inputs actuales. Recalcula antes de comparar.');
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
  return all.find(s=>!s.implementation&&s.ai_level_id===option.aiId&&s.action_id===option.actionId)||null;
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
  const btn=document.getElementById('compareOptions');
  if(btn){btn.disabled=true;btn.textContent='Comparando…'}
  const failed=[];
  for(const option of solutionOptionCatalogue()){
    if(solutionOptionResult(e,o,option))continue;
    try{
      const result=await requestScenario(e,o,{
        scenario_name:option.name,action_id:option.actionId,
        functional_level_id:level,ai_level_id:option.aiId,assumptions:[],
        commercial_scope:e.commercialScope||null
      });
      e=currentEng();e.scenarioResults.push(result);
    }catch(err){failed.push(`${solutionOptionLabel(option.aiId)}: ${err.message}`)}
  }
  markDirty('Opciones de solución comparadas sobre el snapshot vigente');
  render();
  if(failed.length)toast('No se han podido calcular todas las opciones. '+failed[0]);
}

// Un escenario se llama igual en todas las pantallas. Si corresponde a una de las tres opciones
// gobernadas, lleva su nombre; elegir «Asistida por IA» en Escenarios y leer «Alternativa 2» en la
// cotización rompe el hilo entre decidir y poner precio. Las alternativas a medida sí se numeran,
// porque no tienen nombre propio en el catálogo.
function quoteScenarioName(scenario,index){
  if(scenario?.implementation)return scenario.scenario_name+' · '+(index+1);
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
    const covered=Object.entries(r.coverage_by_pain||{}).filter(([,v])=>String(v).toUpperCase()!=='NOT_COVERED');
    return covered.length?`${covered.length} de ${Object.keys(r.coverage_by_pain||{}).length} problemas cubiertos`:'Ninguno de los problemas registrados';
  })():'<span class="field-help">Pendiente de calcular</span>';
  const caps=r?[...new Set([].concat(...Object.values(r.capability_delta||{})))]:[];
  // No hay catálogo gobernado que traduzca CAP* a lenguaje de negocio, así que no se inventa el
  // nombre: se dice cuántas capacidades añade y el código queda detrás del modo interno.
  const adds=!r?'<span class="field-help">Pendiente de calcular</span>'
    :caps.length?`${caps.length} capacidad${caps.length===1?'':'es'} que hoy no existe${caps.length===1?'':'n'}`
      +`<div class="internal-only"><span class="internal-tag">${esc(caps.join(' · '))}</span></div>`
    :'<span class="field-help">Ninguna capacidad nueva</span>';
  const risk=r?.risk?.residual_level?esc(engineLabel('risk_level',r.risk.residual_level)):'<span class="field-help">Pendiente de calcular</span>';
  // Precio sólo si lo da el motor. Ni estimaciones ni ceros.
  const price=!r?'<span class="field-help">Pendiente de calcular</span>'
    :r.quote?.status==='BLOCKED'?'<span class="field-help">Sin precio autorizado</span>'
    :r.quote?.product_id==='PROD-A-P2'&&r.quote.status==='PROVISIONAL'&&!r.quote.one_off_eur?'<span class="field-help">Faltan jornadas</span>'
    :r.quote?.one_off_eur==null?'<span class="field-help">No disponible</span>'
    :`<b>${eur(r.quote.one_off_eur)}</b>${r.payback_months!=null?`<span class="field-help">Retorno en ${num(r.payback_months)} meses</span>`:''}`;
  const priceWhy=r?quoteBlockReasons(r.quote):'';
  const pick=r?`<button class="btn btn-small ${chosen?'btn-primary':'btn-outline'}" data-pick-option="${attr(option.aiId)}">${chosen?'Opción elegida':'Elegir esta opción'}</button>`:'';
  return `<div class="card option-card${chosen?' is-chosen':''}" data-option="${attr(option.aiId)}">
    <header class="option-head"><span class="tobe-eyebrow">${esc(option.aiId)}</span>
      <h3>${esc(solutionOptionLabel(option.aiId))}</h3>
      <p class="field-help">${esc(option.approach)}</p></header>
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

async function createScenario(presetIndex=null){
  // [AUNEA-FE-SCENARIO-PRESETS-152] START — Canonical options, never assumed savings or automatic approval
  const preset=Number.isInteger(presetIndex)&&typeof ASIS_CONDITIONAL_DIRECTIONS!=='undefined'
    ?ASIS_CONDITIONAL_DIRECTIONS[presetIndex]||null:null;
  // [AUNEA-FE-SCENARIO-PRESETS-152] END
  const e=currentEng(),o=currentDiagnosticOutput(e);
  if(!o)return toast('Recalcula el diagnóstico vigente antes de comparar escenarios.');
  if(!state.backendOnline)return toast('Conecta el backend para comparar escenarios.');
  const econRows=typeof normalizeEconomicInputs==='function'?normalizeEconomicInputs(e):[];
  const painIds=[...new Set(econRows.map(x=>x.pain_id).filter(Boolean))];
  const assumptionCards=painIds.length?painIds.map((pid,i)=>`<div class="card card-pad aunea-ui-mt-12"><h3>Supuesto futuro · ${esc(pid)}</h3><p class="field-help">Introduce únicamente valores que puedas justificar. El backend calcula la recuperación; la interfaz no aplica porcentajes por defecto.</p><div class="form-grid">
    <div class="field"><label>Horas activas futuras/año</label><input type="number" min="0" step="0.01" id="scFutureActive_${i}" placeholder="Opcional"></div>
    <div class="field"><label>Horas de espera futuras/año</label><input type="number" min="0" step="0.01" id="scFutureWait_${i}" placeholder="Opcional"></div>
    <div class="field"><label>Reducción explícita (0–1)</label><input type="number" min="0" max="1" step="0.01" id="scReduction_${i}" placeholder="Opcional"></div>
    <div class="field"><label>Fracción de pérdida evitable (0–1)</label><input type="number" min="0" max="1" step="0.01" id="scLossFraction_${i}" placeholder="Opcional"></div>
    <div class="field"><label>Ahorro de caja realizable €/año</label><input type="number" min="0" step="0.01" id="scCash_${i}" placeholder="Opcional"></div>
    <div class="field"><label>Tipo de evidencia</label>${auneaSelectControl('scConfidence_'+i,[{value:'HYPOTHESIS',label:'Hipótesis'},{value:'AUNEA_ESTIMATE',label:'Estimación AUNEA'},{value:'CLIENT_DECLARED',label:'Declarado por cliente'},{value:'MEASURED',label:'Medido'}],'HYPOTHESIS',{placeholder:'Selecciona…'})}</div>
    <div class="field span-2"><label>Fundamento / fuente del supuesto</label><textarea id="scRationale_${i}" placeholder="Por qué este valor es defendible; referencia a TO-BE, evidencia o validación."></textarea></div>
  </div></div>`).join(''):`<div class="notice info aunea-ui-mt-12">No hay impactos económicos vinculados a un Pain. El escenario puede comparar solución, nivel y riesgo, pero no calcular recuperación económica hasta que exista una base económica trazable.</div>`;
  openModal('Crear escenario alternativo',`<div class="form-grid"><div class="field"><label>Nombre</label><input id="scName" value="${attr(preset?.name||'Alternativa '+(e.scenarioResults.length+1))}"></div><div class="field"><label>Acción</label>${auneaSelectControl('scAction',[{value:'',label:'Mantener óptima'},...(schema.tables.REF_ACTION||[]).map(x=>({value:x.Action_ID,label:x.Name||x.Action_ID}))],preset?.actionId||'',{placeholder:'Mantener óptima'})}</div><div class="field"><label>Nivel funcional</label>${auneaSelectControl('scN',[{value:'',label:'Mantener'},...(schema.tables.REF_LEVEL_FUNC||[]).map(x=>({value:x.Functional_Level_ID,label:x.Name||x.Functional_Level_ID}))],'',{placeholder:'Mantener'})}</div><div class="field"><label>Nivel IA</label>${auneaSelectControl('scI',[{value:'',label:'Mantener'},...(schema.tables.REF_LEVEL_AI||[]).map(x=>({value:x.AI_Level_ID,label:x.Name||x.AI_Level_ID}))],preset?.aiId||'',{placeholder:'Mantener'})}</div></div><div class="notice aunea-ui-mt-14"><b>Economía futura</b><br>Los supuestos siguientes son internos y explícitos. No se derivan automáticamente del nivel N/I ni de la cobertura del Pain.</div>${assumptionCards}`,async()=>{
    const optionalNumber=(id,min=0,max=null)=>{
      const raw=document.getElementById(id)?.value;
      if(raw===undefined||raw===null||raw==='')return null;
      const n=Number(raw);
      if(!Number.isFinite(n)||n<min||(max!==null&&n>max))throw new Error(`Valor no válido en ${id}.`);
      return n;
    };
    const assumptions=[];
    painIds.forEach((pid,i)=>{
      const future_active_hours=optionalNumber('scFutureActive_'+i);
      const future_wait_hours=optionalNumber('scFutureWait_'+i);
      const explicit_reduction_factor=optionalNumber('scReduction_'+i,0,1);
      const preventable_loss_fraction=optionalNumber('scLossFraction_'+i,0,1);
      const realized_cash_saving_eur_annual=optionalNumber('scCash_'+i);
      const hasValue=[future_active_hours,future_wait_hours,explicit_reduction_factor,preventable_loss_fraction,realized_cash_saving_eur_annual].some(v=>v!==null);
      if(!hasValue)return;
      const rationale=(document.getElementById('scRationale_'+i)?.value||'').trim();
      if(!rationale)throw new Error(`Explica el fundamento del supuesto económico para ${pid}.`);
      assumptions.push({
        pain_id:pid,future_active_hours,future_wait_hours,explicit_reduction_factor,
        preventable_loss_fraction,realized_cash_saving_eur_annual,
        confidence_type:document.getElementById('scConfidence_'+i)?.value||'HYPOTHESIS',
        rationale,source_or_rule_id:'RULE_SCENARIO_ECONOMICS'
      });
    });
    const scenario={scenario_name:document.getElementById('scName').value,action_id:document.getElementById('scAction').value||null,functional_level_id:document.getElementById('scN').value||null,ai_level_id:document.getElementById('scI').value||null,assumptions,commercial_scope:null};
    try{
      const result=await requestScenario(e,o,scenario);
      currentEng().scenarioResults.push(result);
      markDirty('Escenario alternativo calculado sobre el snapshot vigente y supuestos futuros explícitos');closeModal();render()
    }catch(err){toast(err.message)}
  })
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
  const money=v=>q.status==='BLOCKED'?'Sin precio autorizado':q.product_id==='PROD-A-P2'&&q.status==='PROVISIONAL'&&!q.one_off_eur?'Faltan jornadas':v==null?'No disponible':eur(v);
  return pageTop('Cotización','Selecciona qué escenario cotizar. La recomendación óptima sigue siendo inmutable.',`<button class="btn" id="printQuote">Descargar PDF</button><button class="btn btn-primary" id="createProject">Crear proyecto</button>`)+section('Escenario a cotizar','Puedes usar la recomendación o una alternativa calculada.',`<div class="field">${auneaSelectControl('quoteScenario',scenarios.map((s,i)=>({value:String(i),label:s.name})),String(sel),{placeholder:'Selecciona escenario'})}</div><div class="grid g4 aunea-ui-mt-14"><div class="card metric"><small>One-off</small><strong>${money(q.one_off_eur)}</strong></div><div class="card metric"><small>Recurrente</small><strong>${q.status==='BLOCKED'||q.recurring_monthly_eur==null?money(q.recurring_monthly_eur):eur(q.recurring_monthly_eur)+'/m'}</strong></div><div class="card metric"><small>TCO 12m</small><strong>${money(q.tco_12m_eur)}</strong></div><div class="card metric"><small>Estado</small><strong class="aunea-ui-metric-status">${q.status?esc(engineLabel('quote_status',q.status)):'—'}</strong></div></div>${quoteBlockReasons(q)}`)+`<div class="internal-only">${section('Biblioteca de productos y niveles','Consulta interna para preparar escenarios; no sustituye Pricing Engine.',libraryHtml())}</div>`}
// [AUNEA-FE-RESULTS-OFFICIAL-PAGES-410] END
