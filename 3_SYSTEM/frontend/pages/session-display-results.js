// [AUNEA-FE-SESSION-DISPLAY-RESULTS-846] START — Modo Resultados: proyección aprobada para el cliente.

// C06 · Modo Resultados. Projection is created in the Console from confirmed/approved sources and then
// stored as plain client-safe data. The second window never recalculates, edits or opens discovery.
// FN-940644
function approvedTobeForClient(e){
  const h=e?.tobeProposals||[];return [...h].reverse().find(x=>x.status==='APPROVED_FOR_CLIENT'||x.status==='PUBLISHED')||null}
// PROJECT_RULES regla 13: toda superficie visible para consultor o cliente va en español.
// REF_PAIN sólo trae Pain_Pattern en inglés —no tiene Pain_Name ni Label_ES—, así que el
// cliente leía «Missing / incomplete information» en la §2 mientras la §3 llamaba a lo
// mismo «Información incompleta». El mapa español ya existe congelado en core/i18n.js;
// el patrón inglés del catálogo queda sólo como respaldo si algún día aparece un pain
// nuevo que el mapa aún no cubra.
// FN-940645
function painLabelForClient(p){
  const ref=(schema?.tables?.REF_PAIN||[]).find(x=>String(x.Pain_ID)===String(p?.pain_id));
  const catalogo=ref?.Pain_Name||ref?.Label_ES||ref?.Pain_Pattern||'';
  if(typeof businessEngineLabel==='function'){
    // Mismo cuidado que en results-official: la función devuelve el propio id cuando no
    // hay traducción ni respaldo, y aquí el cliente nunca debe leer un «P07».
    const es=businessEngineLabel('pain',p?.pain_id,catalogo);
    if(es&&es!==String(p?.pain_id||''))return es;
  }
  return catalogo||'Hallazgo confirmado';
}
// El motor llama «Optimal» al escenario óptimo, y eso es lo que leía el cliente en la §9.
// Dos caminos, y ninguno inventa nombre:
//  - Si el escenario es una de las tres opciones comparables, se usa el mismo nombre que
//    Cotización desde el bloque D02 («Sin IA», «Asistida por IA», «Con agente acotado»),
//    para que el documento y la cotización no llamen de dos maneras a lo mismo.
//  - Si no lo es, se nombra por su acción y su nivel de IA del catálogo. Esto no es raro:
//    solutionOptionCatalogue() excluye ACT02 a propósito, así que una recomendación de
//    optimizar herramientas existentes nunca resuelve por ahí. Queda «Optimización de
//    herramientas existentes · Reglas / sin IA», que es justo lo que ya dice la §8.
// FN-940646
function clientScenarioName(e,selected){
  if(!selected)return 'Escenario seleccionado';
  if(typeof quoteScenarioName==='function'){
    const lista=[currentDiagnosticOutput(e)?.optimal_scenario,...(e.scenarioResults||[])];
    const i=lista.findIndex(x=>x&&x.scenario_id===selected.scenario_id);
    const nombre=quoteScenarioName(selected,(i<0?0:i)-1);
    if(nombre&&!/^Alternativa /.test(nombre))return nombre;
  }
  // Si el nombre lo puso el consultor al pedir una alternativa, se respeta. El motor sólo
  // pone nombre él mismo en el escenario óptimo, y entonces es el literal «Optimal»
  // (engines.py: name='Optimal', scenario_type='OPTIMAL'); eso se reconoce por el tipo, no
  // comparando cadenas, y se sustituye por sus etiquetas gobernadas.
  const esDelMotor=String(selected.scenario_type||'').toUpperCase()==='OPTIMAL';
  if(!esDelMotor&&selected.scenario_name)return selected.scenario_name;
  const partes=[
    typeof actionLabel==='function'?actionLabel(selected.action_id):'',
    typeof aiLevelLabel==='function'?aiLevelLabel(selected.ai_level_id):''
  ].filter(x=>x&&x!=='No disponible');
  if(partes.length)return partes.join(' · ');
  return selected.scenario_name||'Escenario seleccionado';
}
// El EconomicResult vale cero por diseño gobernado: su propia cabecera dice que agrega
// filas EconomicInput declaradas y «never derives a formula from process-step times»
// (DEC-034/065/068). Los casos no declaran filas de tiempo, así que la §5 imprimía un 0
// como si fuera una medición, mientras el MISMO diagnóstico ya traía la cuantificación
// gobernada en process_time_projection (1.920 casos/año, 848 h activas, 10.560 caso-horas
// de espera en Levante) y la valoración de DEC-032/033 en process_labor_capacity.
// Esto no calcula nada: presenta lo que los engines ya calcularon, con sus propias notas.
// Se resuelve al publicar porque la ventana #results no carga el Diagnostic Master.
// FN-940647
function clientProcessImpact(o){
  const pt=o?.process_time_projection||null,plc=pt?.process_labor_capacity||null;
  const cifra=(valor,calculado)=>calculado&&valor!==null&&valor!==undefined?Number(valor):null;
  const ok=pt?.status==='CALCULATED';
  return {process:pt?{
    calculated:ok,
    annualCases:cifra(pt.annual_cases,ok),
    activeHours:cifra(pt.annual_total_active_hours??pt.annual_active_hours,ok),
    waitExposureHours:cifra(pt.annual_wait_exposure_hours,ok),
    reworkHours:cifra(pt.annual_rework_hours,ok),
    note:pt.note||''
  }:null,
  capacity:plc?{
    status:plc.status||'',
    total:plc.annual_labor_capacity_value_eur??null,
    perCase:plc.capacity_value_eur_per_case??null,
    coveredValue:plc.covered_value_eur??null,
    coveredHours:plc.covered_hours??null,
    stepsValued:plc.steps_valued??null,
    stepCount:plc.step_count??null,
    reworkValue:plc.rework_separate_value_eur??null,
    note:plc.note||''
  }:null};
}
// FN-940648
function buildResultsProjection(e){
  const snap=confirmedSnapshot(e),tobe=approvedTobeForClient(e),review=approvedOutputReview(e),o=review?.sources.output;
  if(!snap||!tobe||!o||!review)return null;
  const content=reviewClientContent(e,review);
  if(review.approval&&JSON.stringify(content)!==JSON.stringify(review.authorizedView))return null;
  // A separately approved specification is an annex. Freeze it at first publication.
  const spec=typeof approvedSpecification==='function'?approvedSpecification(e,review):null;
  const annex=spec?{version:spec.version,objective:spec.data.objective||'',outputs:spec.data.outputs||[]}:null;
  if(review.publishedView){
    const {publishedAt,solutionSpecification,...previous}=review.publishedView;
    if(JSON.stringify(previous)!==JSON.stringify(content))return null;
    if(solutionSpecification&&JSON.stringify(solutionSpecification)!==JSON.stringify(annex))return null;
    return review.publishedView;
  }
  return {...content,solutionSpecification:annex};
}
// FN-940649
function reviewClientContent(e,review){
  const {snapshot:snap,design:tobe,output:o,scenario:selected}=review.sources;
  const rec=o.recommendation||{},econ=o.economic_result||{},risk=o.risk_result||{},showPrice=reviewPriceAuthorized(review);
  return {version:2,reviewId:review.id,reviewVersion:review.version,snapshotVersion:review.sources.snapshotVersion,tobeVersion:review.sources.tobeVersion,company:review.sources.company,process:review.sources.process,asis:{steps:(snap.processSteps||[]).filter(x=>x.status!=='SUPERSEDED').map((s,i)=>({n:i+1,name:s.name||s.step_name||`Paso ${i+1}`,actor:labelFrom('OS_ACTOR_ROLE',s.actor)||'',tool:labelFrom('OS_TOOL_CATEGORY',s.tool)||''})),frictions:(snap.frictions||[]).filter(x=>x.status!=='SUPERSEDED').map(f=>({label:labelFrom('OS_FRICTION_TYPE',f.friction_type)||'Fricción',signal:f.observable_signal||''})),risks:(snap.risks||[]).map(r=>({label:labelFrom('OS_RISK_CATEGORY',r.category)||r.category||'Riesgo',description:r.description||''}))},findings:(o.pain_results||[]).filter(x=>x.state==='CONFIRMED').map(p=>({label:painLabelForClient(p),confidence:p.confidence?engineLabel('confidence',p.confidence):''})),impact:{activeHours:econ.annual_active_hours??null,waitHours:econ.annual_wait_hours??null,capacityValue:econ.capacity_value_eur_annual??null,directLoss:econ.direct_loss_eur_annual??null,residualRisk:risk.residual_level?engineLabel('risk_level',risk.residual_level):null,...clientProcessImpact(o)},tobe:clientSafeTobeLabels(tobeIntegrationProjection(e,tobe)),recommendation:{action:actionLabel(rec.action_id),functionalLevel:funcLevelLabel(rec.functional_level_id),aiLevel:aiLevelLabel(rec.ai_level_id)},businessCase:selected?{scenario:clientScenarioName(e,selected),oneOff:showPrice?(selected.quote?.one_off_eur??null):null,recurring:showPrice?(selected.quote?.recurring_monthly_eur??null):null,tco12:showPrice?(selected.quote?.tco_12m_eur??null):null,priceAuthorized:showPrice,
    freedHours:review.sources.option?.saving?.hours??null,freedValue:review.sources.option?.saving?.eur??null,
    payback:showPrice?(review.sources.option?.payback_months??null):null}:null,nextStep:snap.answers?.DF098||''};
}
// FN-940650
function publishResultsProjection(e){
  const projection=buildResultsProjection(e);
  if(!projection)return {ok:false,error:'Falta snapshot confirmado, TO-BE aprobado o diagnóstico oficial con revisión aprobada para el escenario vigente.'};
  const review=approvedOutputReview(e);
  const view=review.publishedView||frozenCopy({...projection,publishedAt:now()});
  try{localStorage.setItem(RESULTS_DISPLAY_KEY,JSON.stringify(view))}
  catch{return {ok:false,error:'No se pudo guardar la vista de resultados en este navegador.'}}
  review.status='PUBLISHED';
  review.publishedAt=view.publishedAt;
  review.publishedView=view;
  return {ok:true,projection:view};
}
// FN-940651
function readResultsProjection(){
  try{
    const p=JSON.parse(localStorage.getItem(RESULTS_DISPLAY_KEY)||'null');
    if(p?.version!==2||!p.reviewId||!p.reviewVersion||!p.publishedAt)return null;
    const c=p.businessCase;
    if(c&&c.priceAuthorized!==true&&[c.oneOff,c.recurring,c.tco12].some(x=>x!=null))return null;
    return p;
  }catch{return null}
}
// FN-940652
function resultsMoney(v){return v===null||v===undefined?'No disponible':Number(v).toLocaleString('es-ES',{style:'currency',currency:'EUR',maximumFractionDigits:0})}
// La ventana de cliente (#results) no carga el Diagnostic Master, así que labelFrom allí
// devuelve el código crudo: el cliente leía «ADMIN» en la columna actual y «Administración»
// en la futura, en la misma fila de la tabla AS-IS vs TO-BE. Las etiquetas se resuelven aquí,
// al publicar, donde el catálogo está cargado, igual que ya se hacía con asis.steps. Se usan
// los mismos conjuntos que la Comparación interna (comparison.js); el texto libre que escribe
// el consultor no está en ningún catálogo y pasa tal cual.
// FN-940653
function clientSafeTobeLabels(projection){
  const etiqueta=(conjunto,valor)=>{
    const v=String(valor||'').trim();
    if(!v)return '';
    return (typeof labelFrom==='function'?labelFrom(conjunto,v):'')||v;
  };
  return {...projection,items:(projection.items||[]).map(x=>({...x,
    currentActor:etiqueta('OS_ACTOR_ROLE',x.currentActor),
    futureActor:etiqueta('OS_ACTOR_ROLE',x.futureActor),
    currentTool:etiqueta('OS_TOOL_CATEGORY',x.currentTool),
    tool:etiqueta('OS_TOOL_CATEGORY',x.tool)}))};
}
// La §5 nunca imprime un número que el motor no haya calculado, y nunca un 0 como si
// fuera una medición: donde no hay cifra dice «No cuantificado». Las notas que acompañan
// a cada bloque son las que escriben los propios engines, no texto nuestro: la espera es
// exposición por actividad y no ciclo completo, el trabajo activo no equivale a ahorro, y
// el valor de capacidad es orientativo y no es gasto de caja. Si la valoración está en
// PARTIAL se dice cuánto cubre y sobre cuántas actividades, en vez de dar un total que el
// motor se niega a dar.
// FN-940654
function impactoCliente(p){
  // useGrouping explícito: por defecto Intl se salta el separador en enteros de cuatro
  // cifras, así que 1920 casos salía como «1920» junto a «10.560» caso-horas.
  const horas=v=>v===null||v===undefined?'No cuantificado'
    :Number(v).toLocaleString('es-ES',{maximumFractionDigits:1,useGrouping:true});
  const pt=p.impact.process,cap=p.impact.capacity;
  const tarjeta=(titulo,valor,pie)=>'<div class="notice"><b>'+esc(titulo)+'</b><br>'+valor+
    (pie?'<br><small>'+esc(pie)+'</small>':'')+'</div>';
  if(!pt||!pt.calculated){
    return '<div class="grid g3 aunea-ui-mt-12">'+
      tarjeta('Trabajo activo anual','No cuantificado','El diagnóstico no trae una proyección de tiempo vigente.')+
      tarjeta('Espera anual','No cuantificado')+
      tarjeta('Valor de capacidad ocupada','No cuantificado')+'</div>';
  }
  const bloques=[
    tarjeta('Trabajo activo anual',horas(pt.activeHours)+' h',
      pt.annualCases!==null?horas(pt.annualCases)+' casos al año':''),
    tarjeta('Espera anual',horas(pt.waitExposureHours)+' caso-horas'),
    tarjeta('Retrabajo anual',horas(pt.reworkHours)+' h')
  ];
  if(cap){
    const completo=cap.total!==null&&cap.total!==undefined;
    bloques.push(tarjeta('Valor de capacidad ocupada',
      completo?resultsMoney(cap.total):resultsMoney(cap.coveredValue),
      completo
        ?(cap.perCase!==null&&cap.perCase!==undefined?resultsMoney(cap.perCase)+' por caso':'')
        :'Parcial: cubre '+horas(cap.coveredHours)+' de '+horas(pt.activeHours)+
          ' horas y '+horas(cap.stepsValued)+' de '+horas(cap.stepCount)+' actividades.'));
  }
  // 2026-12-18: esta cifra se calcula con los costes por hora que el propio cliente declara por
  // cada rol. Decirlo evita que se lea como un precio nuestro, y deja claro que no la inventamos.
  const origen=cap?'Calculado con los costes por hora facilitados por vuestro equipo para cada rol.':'';
  const notas=[pt.note,cap&&cap.note,origen].filter(Boolean)
    .map(x=>'<p class="ins-note">'+esc(x)+'</p>').join('');
  return '<div class="grid g3 aunea-ui-mt-12">'+bloques.join('')+'</div>'+notas;
}
// FN-940655
function resultsModePage(p=readResultsProjection(),historical=false){
  if(!p)return `<div class="empty session-idle"><h2>Resultados todavía no publicados</h2><p>El consultor debe aprobar y compartir los resultados desde AUNEA Internal.</p></div>`;
  const head=`<div class="session-display-head"><div><div class="screen-id">MODO RESULTADOS · SESIÓN 2 · REVISIÓN ${esc(p.reviewVersion)} · AS-IS v${esc(p.snapshotVersion)} · TO-BE v${esc(p.tobeVersion)}</div><h1>${esc(p.process||'Resultados')}</h1><p class="subtitle">${esc(p.company||'')}</p></div><div class="session-sync"><span class="badge ok">${historical?'Histórico':'Publicado'} ${esc(formatDateEs(p.publishedAt))}</span></div></div>`;
  const asis=`<div class="flow-canvas"><div class="flow-track">${(p.asis.steps||[]).map((s,i)=>`${i?'<div class="flow-connector"></div>':''}<div class="flow-step confirmed"><h4>${s.n}. ${esc(s.name)}</h4><p>${esc([s.actor,s.tool].filter(Boolean).join(' · ')||'—')}</p></div>`).join('')}</div></div>`;
  const findings=(p.findings||[]).map(x=>`<div class="result-item"><b>${esc(x.label)}</b><p>${x.confidence?`Confianza: ${esc(x.confidence)}`:''}</p></div>`).join('')||'<div class="empty"><p>Sin hallazgos adicionales publicados.</p></div>';
  const frictions=(p.asis.frictions||[]).map(x=>`<div class="result-item"><b>${esc(x.label)}</b>${x.signal?`<p>${esc(x.signal)}</p>`:''}</div>`).join('');
  // Desde 2026-12-10 una actividad que se mantiene no exige motivo escrito. Sin esta línea, el
  // cliente vería la actividad empezando por el responsable, sin que nada le diga que sigue igual.
  const motivoCliente=x=>String(x.problemResolved||'').trim()||
    (x.transformation==='Se mantiene'?'Sin cambios respecto al AS-IS.':'');
  const tobe=(p.tobe.items||[]).map((x,i)=>`<div class="result-item"><b>${i+1}. ${esc(x.step)} · ${esc(x.transformation)}</b><p>${esc([motivoCliente(x),x.futureActor,x.tool,x.automationAi,x.humanSupervision,x.controlsRisk].filter(Boolean).join(' · '))}</p></div>`).join('');
  // Las etiquetas llegan ya resueltas en la proyección: la ventana de cliente no carga el
  // catálogo gobernado, así que aquí labelFrom devolvería el código crudo.
  const comparison=(p.tobe.items||[]).map(x=>`<tr><td>${esc(x.step)}</td><td>${esc(x.transformation||'—')}</td><td>${esc(x.currentActor||'No disponible')}</td><td>${esc(x.futureActor||'No disponible')}</td><td>${esc(x.currentTool||'No disponible')}</td><td>${esc(x.tool||'No disponible')}</td><td>${esc(x.automationAi||'No disponible')}</td></tr>`).join('');
  const business=p.businessCase?`<div class="grid g3"><div class="notice"><b>Escenario</b><br>${esc(p.businessCase.scenario)}</div>${p.businessCase.priceAuthorized?`<div class="notice"><b>Inversión inicial</b><br>${resultsMoney(p.businessCase.oneOff)}</div><div class="notice"><b>TCO 12 meses</b><br>${resultsMoney(p.businessCase.tco12)}</div>`:''}${p.businessCase.freedHours!=null?`<div class="notice"><b>Trabajo liberado</b><br>${num(p.businessCase.freedHours)} h/año${p.businessCase.freedValue!=null?' · '+resultsMoney(p.businessCase.freedValue)+' de capacidad':''}<br><small>Capacidad de trabajo, no ahorro de caja.</small></div>`:''}${p.businessCase.payback!=null?`<div class="notice"><b>Amortización</b><br>${num(p.businessCase.payback)} meses</div>`:''}</div>`:'<div class="notice">Business case no disponible.</div>';
  return head+section('1. AS-IS confirmado','El proceso que validamos juntos.',`<div class="card card-pad">${asis}</div>`)+section('2. Qué detectamos y por qué','Hallazgos, fricciones, riesgos e impacto publicados.',`<div class="result-list">${findings}</div>`)+section('3. Fricciones','Fricciones confirmadas en el AS-IS.',`<div class="result-list">${frictions}</div>`)+section('4. Riesgos','Riesgos confirmados durante el diagnóstico.',`<div class="result-list">${p.asis.risks.map(r=>`<div class="result-item"><b>${esc(r.label)}</b><p>${esc(r.description)}</p></div>`).join('')||'Sin riesgos registrados.'}</div>`)+section('5. Impacto','Trabajo activo y espera se mantienen separados.',impactoCliente(p)+`<div class="grid g3 aunea-ui-mt-12"><div class="notice"><b>Riesgo residual</b><br>${esc(p.impact.residualRisk||'No disponible')}</div></div>`)+section('6. TO-BE aprobado','Cómo proponemos que funcione el proceso.',`<div class="result-list">${tobe}</div>`)+section('7. AS-IS vs TO-BE','Qué cambia, sin abrir una nueva captura.',`<div class="table-wrap"><table class="data-table"><thead><tr><th>Paso</th><th>Cambio</th><th>Responsable actual</th><th>Responsable futuro</th><th>Herramienta actual</th><th>Herramienta propuesta</th><th>Automatización / IA</th></tr></thead><tbody>${comparison}</tbody></table></div>`)+section('8. Solución recomendada','Salida de los engines canónicos aprobada para esta devolución.',`<div class="grid g3"><div class="notice"><b>Acción</b><br>${esc(p.recommendation.action||'No disponible')}</div><div class="notice"><b>Nivel funcional</b><br>${esc(p.recommendation.functionalLevel||'No disponible')}</div><div class="notice"><b>IA</b><br>${esc(p.recommendation.aiLevel||'No disponible')}</div></div>${p.solutionSpecification?`<h3>Especificación de solución aprobada · v${p.solutionSpecification.version}</h3><p>${esc(p.solutionSpecification.objective)}</p><p>${p.solutionSpecification.outputs.map(esc).join(' · ')}</p>`:''}`)+section('9. Escenario y business case','Datos procedentes del escenario seleccionado y Pricing Engine.',business)+section('10. Siguientes pasos','Cierre de la devolución.',`<div class="notice good"><b>Siguiente paso acordado</b><br>${esc(p.nextStep||'Pendiente de acordar')}</div>`);
}
// FN-940656
function renderResultsMode(){const host=document.getElementById('content');if(host)host.innerHTML=resultsModePage()}
// FN-940657
function bootResultsMode(){
  removeConsoleChrome();document.body.classList.add('session-display');renderResultsMode();window.addEventListener('storage',ev=>{if(ev.key===RESULTS_DISPLAY_KEY)renderResultsMode()})}
// FN-940658
async function openResultsMode(){
  if(CLIENT_DISPLAY_PAUSED)return toast(CLIENT_DISPLAY_PAUSE_REASON);
  const target=currentEng();
  if(!['Listo para resultados','Sesión 2','Cerrado'].includes(engagementStatus(target)))
    return toast('Aprueba los resultados antes de iniciar la segunda sesión.');
  const button=document.getElementById('openResultsMode');
  if(button)button.disabled=true;
  try{
    const e=await verifyReviewedOutput(target);
    const review=approvedOutputReview(e),previous=localStorage.getItem(RESULTS_DISPLAY_KEY);
    const before={status:review.status,publishedAt:review.publishedAt,publishedView:review.publishedView};
    const res=publishResultsProjection(e);
    if(!res.ok)return toast(res.error);
    const priorStage={status:e.status,lifecycleLog:e.lifecycleLog,updatedAt:e.updatedAt};
    advanceEngagementTo(e,'Sesión 2','apertura de Modo Resultados');
    if(!saveState('Modo Resultados publicado para Session 2')){
      Object.assign(e,priorStage);
      Object.assign(review,before);
      if(previous)localStorage.setItem(RESULTS_DISPLAY_KEY,previous);
      else localStorage.removeItem(RESULTS_DISPLAY_KEY);
      return toast('No se pudo guardar la publicación. Se conserva la vista anterior.');
    }
    const w=window.open(`${location.pathname}#results`,'aunea_results_mode');
    if(!w)toast('El navegador ha bloqueado la ventana. Permite ventanas emergentes para mostrar resultados.');
  }catch(err){toast(err.message)}
  finally{if(button)button.disabled=false}
}
// FN-940659
function resultsModeLauncherPage(){if(CLIENT_DISPLAY_PAUSED)return pageTop('Modo Resultados','Acceso temporalmente bloqueado durante la revisión del flujo.')+section('Vista cliente en pausa',esc(CLIENT_DISPLAY_PAUSE_REASON),'');const e=currentEng(),ready=!!buildResultsProjection(e);return pageTop('Modo Resultados','Superficie separada y de sólo lectura para la segunda sesión con cliente.',ready?'<button class="btn btn-primary" id="openResultsMode">Abrir Modo Resultados</button>':'<button class="btn" data-page="revision">Revisar resultados</button>')+section('Aprobación y publicación','La vista cliente sólo consume snapshot confirmado + outputs aprobados.',`<div class="notice ${ready?'good':'warn'}">${ready?'Listo para Sesión 2. No se recalculará nada al abrir la vista.':esc(trabajoInternoFaltaTexto(e)||'Falta la revisión humana de los resultados de esta versión.')}</div>`)}
// FN-940660
function registerResultsModeLauncher(){
  if(typeof pages==='undefined'||registerResultsModeLauncher.done)return;registerResultsModeLauncher.done=true;pages.modoresultados=resultsModeLauncherPage;const originalPostBind=postBind;postBind=function(){originalPostBind();const b=document.getElementById('openResultsMode');if(b)b.onclick=openResultsMode}}
// [AUNEA-FE-SESSION-DISPLAY-RESULTS-846] END
