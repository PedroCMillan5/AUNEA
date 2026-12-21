// [AUNEA-FE-RESULTS-OFFICIAL-PAGES-410] START — recommendation, compared scenarios and governed quotation views.
// PROJECT_RULES regla 13: estas tres etiquetas las lee el consultor y el cliente, y los
// catálogos canónicos están sólo en inglés («Existing-tool optimization», «Exceptions»,
// «Rules / no AI»). El mapa español ya existe congelado en core/i18n.js; se consulta
// primero y el nombre del catálogo se conserva como respaldo, igual que antes.
// businessEngineLabel devuelve el PROPIO id cuando no hay traducción y el respaldo va
// vacío (core/i18n.js: `return fallback||key`), así que se le pasa el nombre del catálogo
// como respaldo y su respuesta sólo se acepta si no es el código crudo. Si no, un id que
// el mapa aún no cubra imprimiría «A1» donde antes se leía el nombre del catálogo.
// FN-940790
function businessLabel(rows,idField,id,category){
  const hit=(rows||[]).find(x=>String(x[idField])===String(id));const catalogo=hit?.Name||'';const es=category&&typeof businessEngineLabel==='function'?businessEngineLabel(category,id,catalogo):'';if(es&&es!==String(id))return es;if(catalogo)return catalogo;return state.uiMode==='INTERNAL'?(id||'—'):'No disponible'}
// FN-940791
function actionLabel(id){return businessLabel(schema.tables.REF_ACTION,'Action_ID',id,'action')}
// FN-940792
function funcLevelLabel(id){return businessLabel(schema.tables.REF_LEVEL_FUNC,'Functional_Level_ID',id,'functional_level')}
// FN-940793
function aiLevelLabel(id){return businessLabel(schema.tables.REF_LEVEL_AI,'AI_Level_ID',id,'ai_level')}
// FN-940794
function codedField(label,rawId,resolved){return `<div class="notice"><b>${esc(label)}</b><br>${esc(resolved)}${rawId?`<span class="internal-tag">${esc(rawId)}</span>`:''}</div>`}


// FN-940795
function recommendationPage(){
  const e=currentEng();if(!e)return noOfficial('Recomendación','La recomendación oficial sólo se muestra después de ejecutar el backend.');const o=currentDiagnosticOutput(e);if(!o)return noOfficial('Recomendación','El diagnóstico no existe o ya no corresponde al snapshot confirmado actual. Recalcula antes de continuar.');const r=o.recommendation||{},q=o.quote||{},record=typeof engagementOfRecord==='function'?engagementOfRecord(e):e,hot=(record.frictions||[]).filter(x=>x.status!=='SUPERSEDED').sort((a,b)=>Number(b.impact||0)-Number(a.impact||0)).slice(0,5);return pageTop('Recomendación','Recap de la reunión + recomendación estructurada del backend.',`<button class="btn" data-page="resultados">Ver resultados</button>`)+section('Recomendación óptima','La acción óptima no se sobrescribe; las alternativas se crean como escenarios.',`<div class="grid g4">${codedField('Acción',r.action_id,actionLabel(r.action_id))}${codedField('Nivel funcional',r.functional_level_id,funcLevelLabel(r.functional_level_id))}${codedField('IA',r.ai_level_id,aiLevelLabel(r.ai_level_id))}<div class="notice"><b>Precio base</b><br>${businessCaseRecommendedPrice(e)||(q.status==='BLOCKED'?'Sin precio autorizado':scenarioMissingEffort(q)?scenarioMissingEffortLabel(q):q.one_off_eur==null?'No disponible':eur(q.one_off_eur))}${businessCaseRecommendedPrice(e)?'':quoteBlockReasons(q)}</div></div>${informativeCapacityNotice(o)}${state.uiMode==='INTERNAL'?`<div class="notice info aunea-ui-mt-12"><strong>Racional interno:</strong> ${(r.rationale||[]).map(esc).join(' · ')||'Sin racional adicional.'}</div>`:''}`)+businessCasePanel(e,o)+implementationEditor(e,o)+section('Puntos calientes','Se muestran desde las fricciones capturadas.',`<div class="result-list">${hot.map(x=>`<div class="result-item"><b>${esc(labelFrom('OS_FRICTION_TYPE',x.friction_type))}</b><p>${esc(x.observable_signal)} · Impacto ${esc(x.impact||'—')}/5</p></div>`).join('')||auneaEmptyMessage('Sin fricciones priorizadas.')}</div>`)+section('Resumen final de la reunión','Texto de devolución editable para cerrar la conversación sin perder el hilo.',`<textarea id="meetingRecap" class="aunea-ui-recap-input">${esc(e.meetingRecap||buildRecap(e,o))}</textarea>`,`<button class="btn btn-outline" id="saveRecap">Guardar resumen</button>`)}
// FN-940796
function buildRecap(e,o){
  const record=typeof engagementOfRecord==='function'?engagementOfRecord(e):e,c=companyById(e.companyId),fs=(record.frictions||[]).filter(x=>x.status!=='SUPERSEDED').slice(0,4).map(x=>labelFrom('OS_FRICTION_TYPE',x.friction_type)).join(', ');return `Hemos revisado con ${c?.name||'el cliente'} el proceso ${record.answers?.DF011||e.title}. El flujo actual se ha estructurado en ${(record.processSteps||[]).filter(x=>x.status!=='SUPERSEDED').length} pasos y las principales fricciones identificadas son: ${fs||'pendientes de priorizar'}. La recomendación del motor es ${actionLabel(o.recommendation?.action_id)}, con nivel ${funcLevelLabel(o.recommendation?.functional_level_id)} e inteligencia ${aiLevelLabel(o.recommendation?.ai_level_id)}. Antes de cerrar propuesta deben revisarse las evidencias y gaps indicados.`}
// FN-940797
function noOfficial(title,msg){return pageTop(title,msg,`<button class="btn" data-page="diagnostico">Volver al diagnóstico</button>`)+auneaEmptyState('Resultado oficial pendiente','Conecta AUNEA Backend y calcula el diagnóstico. La interfaz no reproduce reglas de negocio en JavaScript.')}

// __AUNEA_PG11_MODEL_MODULE__
// __AUNEA_PG11_WORKSPACE_MODULE__
// FN-940798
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
    +'Calcula el diagnóstico y vuelve para comparar las opciones de verdad.</p></div>'
    // [AUNEA-FE-SCENARIOS-GATE-739] END
    +section('Puntos críticos y oportunidades','Basado únicamente en el snapshot confirmado.',asisPointCardsHtml(asisAnalysisSource(e)))
    +section('Tres alternativas a contrastar','Sin cálculos futuros ni precios mientras no existan supuestos y propuesta canónica.',asisDirectionCardsHtml(e));

  // 2026-12-19: el catalogo se filtra por el nivel funcional del diagnostico, porque
  // REF_PRODUCT_OPTION dice desde que nivel se ofrece cada grado de IA.
  const options=pricedSolutionOptions(o);
  const pending=options.filter(x=>!solutionOptionResult(e,o,x)).length;
  // Sin motor las tarjetas decían «Pendiente de calcular» y el único aviso era un toast de 2,6 s:
  // al desaparecer, la pantalla quedaba igual que antes de pulsar. Es el último estado medido
  // de la sonda, que corre al arrancar y cada 5 s, así que puede ir por detrás; pulsar el botón
  // vuelve a sondear y a pintar. El distintivo de la cabecera es el indicador vivo. 2026-12-15.
  const sinMotor=state.backendOnline===false;
  // Nada se calcula al entrar: el consultor pide la comparación cuando la quiere.
  const action=pending
    ?`<button class="btn btn-primary" id="compareOptions">Comparar las ${numeroEnLetra(options.length)} opciones</button>`
    :`<button class="btn btn-outline" id="compareOptions">Ver comparación</button>`;

  return pageTop('Escenarios','Qué resuelve, qué exige, qué riesgo deja y qué cuesta cada forma de resolverlo.',
      action+`<button class="btn" id="newScenario">Crear alternativa a medida</button>`)
    +scenarioReadinessPanel(e,o)
    +businessCasePanel(e,o)
    +implementationScenario(e)
    +scenarioDecision(e,o)
    +section('Las formas de resolverlo',
      'El mismo alcance funcional con distintos grados de IA. Cobertura, riesgo y precio los calcula el motor sobre el snapshot confirmado; la interfaz no estima nada.',
      `<div class="option-grid">${options.map(x=>solutionOptionColumn(e,o,x)).join('')}</div>`
      +(pending?`<p class="field-help aunea-ui-mt-12">${pending===options.length?'Todavía no se ha calculado ninguna opción.':`Faltan ${pending} por calcular.`} ${sinMotor
        ?'El motor no está conectado y es quien calcula cobertura, riesgo y precio: aquí no puede aparecer nada hasta que responda. Pulsa «Comparar» para reintentar la conexión.'
        :'Pulsa «Comparar las opciones».'}</p>`:'')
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
// FN-940799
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
// FN-940800
function conCentimos(x){
  return typeof x==='number'&&Number.isFinite(x)
    ?x.toLocaleString('es-ES',{style:'currency',currency:'EUR',minimumFractionDigits:2,maximumFractionDigits:2})
    :'';
}


// FN-940801
function numeroEnLetra(n){return {2:'dos',3:'tres',4:'cuatro'}[n]||String(n);}
// FN-940802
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

// FN-940803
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
// FN-940804
function libraryHtml(){
  const products=schema.tables.REF_PRODUCT||[],levels=schema.tables.REF_LEVEL_FUNC||[],ais=schema.tables.REF_LEVEL_AI||[];return `<div class="internal-only"><div class="grid g3"><div><b>Productos</b><div class="field-help">${products.map(x=>esc(x.Product_Name)).join('<br>')}</div></div><div><b>Niveles funcionales</b><div class="field-help">${levels.map(x=>esc(x.Name)).join('<br>')}</div></div><div><b>Inteligencia</b><div class="field-help">${ais.map(x=>esc(x.Name)).join('<br>')}</div></div></div></div>`}
// [AUNEA-FE-RESULTS-OFFICIAL-PAGES-410] END
