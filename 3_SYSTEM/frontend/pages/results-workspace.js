// [AUNEA-FE-RESULTS-WORKSPACE-848] START — Preparación del flujo de trabajo y espacio de PG10.
// [AUNEA-FE-WORKFLOW-READINESS-153] START — Read-only continuity of the internal review
// PURPOSE: Make PG10–PG15 and the client publication gate legible from existing versioned sources.
// SOURCE: DEC-034/050/052/053/055; Simulator CANONICAL PG10–PG15; end-to-end contract REVIEW 2026-10-23.
// INPUTS: confirmed snapshot, optional AS-IS analysis, official engine output, TO-BE, scenarios, output review.
// OUTPUTS: navigation/readiness labels only; no state transitions, price or time calculation.
// SIDE_EFFECTS: none.
// CHANGE_RISK: LOW. No new DF, data owner, gate or approval decision.
// FN-940677
function workbenchContinuityModel(e){
  const snap=typeof confirmedSnapshot==='function'?confirmedSnapshot(e):null;
  if(!snap||!e?.confirmedAsIs)return [];
  const official=currentDiagnosticOutput(e);
  const analysis=typeof asisAnalysisResult==='function'?asisAnalysisResult(e):null;
  const candidate=typeof latestTobe==='function'?latestTobe(e):null;
  const tobe=candidate&&candidate.sourceSnapshotVersion===snap.version?candidate:null;
  const reviewedTobe=!!tobe&&['REVIEWED','APPROVED_FOR_CLIENT','PUBLISHED'].includes(tobe.status);
  const reviewed=typeof currentOutputReview==='function'?currentOutputReview(e):null;
  const approved=typeof approvedOutputReview==='function'?approvedOutputReview(e):null;
  const alternativeCount=official?Number((e.scenarioResults||[]).length):0;
  return [
    {title:'Diagnóstico',status:official?'Resultado oficial vigente':analysis?'AS-IS analizado · solución pendiente':'Análisis disponible · ejecutar backend',page:'resultados'},
    {title:'Diseño TO-BE',status:tobe?(tobe.status==='DRAFT'?'Borrador sin aprobar':tobe.status==='REVIEWED'?'Revisado':tobe.status==='PUBLISHED'?'Publicado':'Aprobado para cliente'):'Propuesta pendiente',page:'tobe'},
    {title:'Comparación',status:reviewedTobe?'Vista de cambios disponible':'Necesita TO-BE revisado',page:'comparacion'},
    {title:'Solución',status:official?'Recomendación de backend disponible':'Recomendación oficial pendiente',page:'recomendacion'},
    {title:'Escenarios',status:official?.optimal_scenario?'Óptimo calculado · '+alternativeCount+' alternativa(s) registradas':'Simulación oficial pendiente',page:'escenarios'},
    {title:'Aprobación',status:approved?'Aprobado para cliente':reviewed?(reviewed.status==='REVIEWED'?'Revisado · falta autorización':reviewed.status==='DRAFT'?'Borrador · falta revisión': 'Pendiente de autorización'):'Sin paquete aprobado',page:'revision'}
  ];
}
// FN-940678
function workbenchContinuityHtml(e){
  const stages=workbenchContinuityModel(e);
  if(!stages.length)return auneaNoticeMessage('warn','Confirma el AS-IS antes de comenzar el trabajo interno.');
  const approved=typeof approvedOutputReview==='function'?approvedOutputReview(e):null;
  return '<div class="grid g3">'+stages.map((s,i)=>
    '<div class="notice"><small>Etapa '+(i+1)+'</small><br><b>'+esc(s.title)+'</b><br><small>'+esc(s.status)+'</small><div class="aunea-ui-mt-8"><button class="btn btn-outline" data-page="'+s.page+'">Abrir etapa</button></div></div>'
  ).join('')+'</div><div class="notice info aunea-ui-mt-12"><b>Presentación al cliente</b><br>'+
    (approved?'Existe una revisión autorizada para el snapshot y escenario vigentes.':'Todavía no hay una revisión vigente aprobada para cliente. El análisis interno no se publica automáticamente.')+
    (approved?' <button class="btn" data-page="modoresultados">Ver Modo Resultados</button>':'')+
    '<small class="client-presentation-note aunea-ui-block aunea-ui-mt-8">Los tiempos futuros, la inversión y el ahorro solo aparecen cuando los motores los calculan a partir de supuestos y alcance válidos.</small></div>';
}
// [AUNEA-FE-WORKFLOW-READINESS-153] END

// [AUNEA-FE-PG10-WORKSPACE-167] START — One six-section diagnosis for all engine states.
// SOURCE: Simulator CANONICAL PG10–PG15; DEC-034/050/052/055/068/074.
// INPUT: PG09 sealed snapshot, capture validators, ASIS_ONLY/official backend results.
// OUTPUT: context → integrity → diagnosis → evidence-bound conclusions → human review.
// SIDE EFFECTS: none. No new approval state, ranking, calculation or price.
// CHANGE RISK: HIGH. Keep server-owned outputs and existing navigation/actions.
// FN-940679
function pg10SynthesisHtml(record,data){
  if(!data||data.status==='INPUT_GAPS')
    return auneaNoticeMessage('info','Todavía no existe un análisis de problemas vigente. Ejecuta el análisis AS-IS para obtener conclusiones basadas en los datos confirmados.');
  // Server-owned findings and time contributions are read only. Step proximity is
  // contextual; it is never a proof of cause, a priority score, or a cash saving.
  const pains=Array.isArray(data.pain_results)?data.pain_results:[];
  const detected=pains.filter(p=>p.state==='CONFIRMED'||p.state==='INDICATED');
  const needingEvidence=pains.filter(p=>p.state==='INSUFFICIENT_EVIDENCE').length;
  const pTime=data.process_time_projection||{};
  const extras=Array.isArray(pTime.additional_friction_breakdown)?pTime.additional_friction_breakdown:[];
  const timeSteps=Array.isArray(pTime.step_breakdown)?pTime.step_breakdown:[];
  const chosen=normalizeArray(record?.answers?.DF096).map(String);
  const known=chosen.length>0;
  const yearly=x=>typeof x==='number'&&Number.isFinite(x)?num(x)+' h/año':'Sin cálculo';
  // [AUNEA-FE-PG10-NO-MEASURE-WHY-736] START
  // El hallazgo sin magnitud decía qué NO hay y se quedaba ahí, sin decir qué lo cuantificaría.
  // Las tres fuentes son exactamente las que se consultan abajo para construir `measures`:
  // horas adicionales de la fricción enlazada, y espera o retrabajo en sus pasos. No se añade
  // ninguna fuente nueva ni se estima nada: se nombra lo que el propio cálculo busca.
  const sinMagnitudQue=()=>'Lo cuantificaría declarar tiempo adicional en la fricción enlazada, '+
    'o que sus pasos registren espera o retrabajo en el mapa.';
  // [AUNEA-FE-PG10-NO-MEASURE-WHY-736] END

  const items=detected.map(p=>{
    const trace=diagnosisTrace(record,p);
    const frictionIds=new Set(trace.frictions.map(f=>String(f.id)));
    const stepIds=new Set(trace.stepIds.map(String));
    const priority=known&&trace.frictions.some(f=>chosen.includes(String(f.id)));
    const steps=trace.stepIds.map(id=>diagnosisStepName(record,id)).filter(Boolean);
    const labels=[...new Set(trace.frictions.map(f=>f.client_label||labelFrom('OS_FRICTION_TYPE',f.friction_type)).filter(Boolean))];
    const qualities=[...new Set(trace.frictions.map(f=>f.evidence_type
      ?engineLabel('evidence_quality',evidenceTypeBackend(f.evidence_type))
      :'Sin evidencia clasificada'))];
    const signals=[...new Set(trace.frictions.map(f=>f.observable_signal).filter(Boolean))];
    const relatedRisks=[...new Set(trace.risks.map(r=>r.description||labelFrom('OS_RISK_CATEGORY',r.category)).filter(Boolean))];
    const ownedExtra=extras.filter(x=>frictionIds.has(String(x.friction_id))&&x.mode==='ADDITIONAL');
    const relatedWait=timeSteps.filter(x=>stepIds.has(String(x.step_id))&&
      Number.isFinite(x.annual_wait_exposure_hours)&&x.annual_wait_exposure_hours>0);
    const relatedRework=timeSteps.filter(x=>stepIds.has(String(x.step_id))&&
      Number.isFinite(x.annual_rework_hours)&&x.annual_rework_hours>0);
    const measures=[];
    if(ownedExtra.length)measures.push('Trabajo adicional de fricciones enlazadas: '+
      ownedExtra.map(x=>yearly(x.annual_additional_hours)).join(' · ')+'. Ya incluido en el diagnóstico económico; no es un ahorro.');
    if(relatedWait.length)measures.push('Espera en pasos relacionados: '+
      relatedWait.map(x=>diagnosisStepName(record,x.step_id)+' ('+yearly(x.annual_wait_exposure_hours)+')').join(' · ')+
      '. Exposición contextual, no atribuida como causa exclusiva de este hallazgo ni valorada como trabajo.');
    if(relatedRework.length)measures.push('Retrabajo en pasos relacionados: '+
      relatedRework.map(x=>diagnosisStepName(record,x.step_id)+' ('+yearly(x.annual_rework_hours)+')').join(' · ')+
      '. Puede solaparse con otras actividades; no equivale a ahorro.');
    const observation=signals.length?signals.join(' · '):labels.length?labels.join(' · '):
      'Sin descripción de una señal enlazada; revisar el origen.';
    const confidence=p.confidence?engineLabel('confidence',p.confidence):'Sin determinar';
    const state=p.state?engineLabel('pain_state',p.state):'Sin clasificación';
    const need=p.state==='CONFIRMED'
      ?'Comprobar que la evidencia sigue vigente para este proceso.'
      :'Contrastar el mecanismo observado y aportar evidencia suficiente antes de confirmar el hallazgo.';
    const source=trace.stepIds[0]
      ?'<a class="pg10-conclusion-source" href="#asis-source-step-'+attr(String(trace.stepIds[0]))+'">Consultar paso y evidencias de origen</a>'
      :'<span class="pg10-conclusion-source-unavailable">Falta vincular un paso: revisar trazabilidad del AS-IS.</span>';
    return '<li class="pg10-conclusion-item"><b>'+esc(diagnosisPainLabel(p.pain_id))+'</b>'+
      '<span>Estado del motor: '+esc(state)+' · Confianza de la evidencia: '+esc(confidence)+
        (priority?' · Prioridad señalada por el cliente':'')+'</span>'+
      '<small><b>Dónde:</b> '+esc(steps.length?steps.join(' · '):'Sin paso vinculado')+'</small>'+
      '<small><b>Qué consta:</b> '+esc(observation)+'</small>'+
      '<small><b>Calidad de evidencia:</b> '+esc(qualities.join(' · ')||'No registrada')+'</small>'+ 
      (relatedRisks.length?'<small><b>Riesgos en los mismos pasos:</b> '+esc(relatedRisks.join(' · '))+'. Relación contextual, no causal.</small>':'')+
      (measures.length?'<div class="pg10-conclusion-measures"><b>Magnitudes relacionadas</b>'+
        measures.map(x=>'<p>'+esc(x)+'</p>').join('')+'</div>':
        '<small>Impacto específico no cuantificado en las fuentes relacionadas; no se estima ni se asigna uno nuevo. '+
        esc(sinMagnitudQue())+'</small>')+
      '<small><b>Qué comprobar:</b> '+esc(need)+'</small>'+source+'</li>';
  });
  const client=known
    ?'Se han registrado '+chosen.length+' prioridades del cliente. Solo se señalan en los hallazgos vinculados a ellas.'
    :'El cliente no ha señalado prioridades de problemas en el AS-IS. Esto no impide revisar el diagnóstico.';
  return '<div class="pg10-conclusions"><p>'+esc(client)+'</p>'+
    (items.length?'<ul class="pg10-conclusion-list">'+items.join('')+'</ul>':
      auneaNoticeMessage('info','No hay hallazgos confirmados o indicados en el análisis actual. Esto no equivale a demostrar que el proceso no tenga problemas.'))+
    (needingEvidence?'<p class="field-help">'+(needingEvidence===1?'Hay 1 señal sin evidencia suficiente para considerarla un hallazgo.':'Hay '+needingEvidence+' señales sin evidencia suficiente para considerarlas hallazgos.')+' Consulta el diagnóstico y sus fuentes antes de confirmar estos casos.</p>':'')+
    '<p class="field-help">Estos hallazgos no constituyen un ranking ni una prioridad analítica calculada. Pueden compartir pasos y magnitudes: las cifras mostradas proceden del diagnóstico existente y no deben sumarse entre tarjetas.</p>'+
    '<div class="pg10-conclusion-boundaries"><b>Alcance del diagnóstico actual</b>'+
      '<p>Se describe la situación AS-IS y su evidencia. La proximidad de datos no demuestra una causa raíz ni un incumplimiento; cualquier comparación con objetivos o referencias necesita medidas y periodos compatibles.</p>'+
      '<p>El diseño del TO-BE, la comparación de mejoras y la valoración de alternativas y ahorros corresponden a las fases siguientes.</p></div></div>';
}
// FN-940680
function pg10ReviewHtml(e,official,analysis,miss,unresolved,freshness,recommendationReady){
  const available=!!official||analysis?.status==='ANALYZED';
  const msg=miss.length?'Existen '+miss.length+' datos obligatorios pendientes en la captura.':'Sin datos obligatorios pendientes en la captura.';
  const analyzed=available?'El análisis AS-IS está disponible para consultar.':'El AS-IS necesita un análisis vigente para mostrar sus conclusiones.';
  const pending=unresolved.length?'Quedan '+unresolved.length+' decisiones técnicas internas para preparar una recomendación oficial.':'No constan decisiones técnicas internas pendientes.';
  const ready=!!official||recommendationReady;
  // One primary action, defined by gate state. No new validation rules or side effects:
  // the existing reviewEngineGates, runDiag and data-page=tobe handlers retain ownership.
  const main=official
    ?'<button class="btn btn-primary" data-page="tobe">Continuar al diseño TO-BE</button>'
    :recommendationReady
      ?'<button class="btn btn-primary" id="runDiag">Calcular recomendación oficial</button>'
      :miss.length
        ?'<button class="btn btn-primary" id="pg10OpenAsisSources">Revisar los datos obligatorios del AS-IS</button>'
        :'<button class="btn btn-primary" id="reviewEngineGates">Revisar las cinco decisiones técnicas</button>';
  const next=official?'':'<button class="btn btn-outline" data-page="tobe">Consultar TO-BE preliminar</button>';
  const readiness=!official&&!recommendationReady
    ?'<details class="pg10-recommendation-check" id="pg10RecommendationStatus">'+
      '<summary>Ver condiciones para generar la recomendación</summary>'+
      '<p>'+(miss.length?'Faltan '+miss.length+' datos obligatorios de captura.':
        'La captura no tiene datos obligatorios pendientes.')+'</p>'+
      '<p>'+(unresolved.length?'Quedan '+unresolved.length+' decisiones técnicas del consultor sin confirmar para el AS-IS vigente.':
        'Las cinco decisiones técnicas están confirmadas.')+'</p>'+
      '<p>Las cinco decisiones son del consultor, no preguntas pendientes del cliente. AUNEA recupera los fundamentos disponibles y señala lo que falta verificar. Debes confirmar cada respuesta; una propuesta no se aprueba automáticamente.</p>'+
      '<p>Primero revisa y confirma las decisiones técnicas. Después se calculará la recomendación oficial, si se cumplen sus condiciones. Esta consulta no modifica el estudio.</p></details>'
    :'';
  const audit='<details class="pg10-review-support"><summary>Consultar fuentes y opciones de revisión</summary>'+
    '<div class="pg10-review-support-actions">'+
      (!official&&!recommendationReady&&miss.length?'':'<button class="btn btn-outline" id="pg10OpenAsisSources">Consultar fuentes AS-IS</button>')+
      (ready||miss.length?'<button class="btn btn-outline" id="reviewEngineGates">Revisar decisiones técnicas</button>':'')+
      (official?'<button class="btn btn-outline" id="runDiag">Recalcular resultado oficial</button>':'')+
    '</div></details>';
  return '<div class="pg10-review-summary"><p>'+esc(msg)+' '+esc(analyzed)+'</p>'+
    (freshness?.status==='OBSOLETE'?auneaNoticeMessage('warn','Existe un resultado oficial anterior no vigente: recalcula antes de utilizarlo.'):'')+
    '<p>'+esc(pending)+' No son errores de captura ni equivalen a hallazgos confirmados; condicionan la recomendación y la edición del TO-BE, no la consulta del diagnóstico.</p>'+
    '<p class="field-help">Para corregir un hallazgo, modifica únicamente su fuente en el AS-IS y vuelve a calcular. No hay una segunda aprobación ni publicación automática de resultados.</p>'+
    (!official?'<p class="field-help">La vista TO-BE preliminar solo permite explorar problemas y posibles vías de intervención. No crea ni aprueba el proceso futuro, y no calcula ahorros.</p>':'')+
    (official?auneaWorkDisclosure('pg10-decision-trace','Consultar decisiones utilizadas por el resultado oficial',diagnosisEngineDecisionTraceHtml(e)):'')+
    '<div class="pg10-review-actions">'+main+next+'</div>'+readiness+audit+'</div>';
}
// FN-940681
function resultsPage(){
  const e=currentEng();
  if(!e) return pageTop('Diagnóstico interno','Confirma Validación y cierre antes de iniciar el análisis.','<button class="btn" data-page="diagnostico">Volver a Sesión 1</button>')+'<div class="empty">AS-IS confirmado requerido.</div>';
  if(!hasConfirmedEngagementSnapshot(e)) return pageTop('Diagnóstico interno','Confirma Validación y cierre antes de iniciar el análisis.','<button class="btn" data-page="diagnostico">Volver a Sesión 1</button>')+
      auneaEmptyState('AS-IS confirmado requerido','Trabajo Interno consume el snapshot de PG09.');
  const snap=typeof confirmedSnapshot==='function'?confirmedSnapshot(e):null;
  const record=typeof engagementOfRecord==='function'?engagementOfRecord(e):e;
  const steps=(record.processSteps||[]).filter(x=>x.status!=='SUPERSEDED');
  const fr=(record.frictions||[]).filter(x=>x.status!=='SUPERSEDED');
  const risks=(record.risks||[]).filter(x=>x.status!=='SUPERSEDED');
  const econ=(record.economicInputs||[]).filter(x=>x.status!=='SUPERSEDED');
  const official=currentDiagnosticOutput(e);
  const asis=typeof asisAnalysisResult==='function'?asisAnalysisResult(e):null;
  const data=official||asis;
  const freshness=diagnosticOutputFreshness(e);
  const missing=missingRequired(e);
  const unresolved=typeof unresolvedEngineGates==='function'?unresolvedEngineGates(e):[];
  const analyzed=!!official||asis?.status==='ANALYZED';
  const recommendationReady=!!snap&&missing.length===0&&unresolved.length===0;
  const confirmedCount=Array.isArray(data?.pain_results)?data.pain_results.filter(p=>p.state==='CONFIRMED').length:0;
  const heading='<div class="grid g4 diagnosis-readiness pg10-overview-metrics">'+
    auneaUiMetric('AS-IS confirmado','v'+(snap?.version||'—'),'Fuente del diagnóstico','overview')+
    auneaUiMetric('Pasos activos',steps.length,fr.length+' fricciones · '+risks.length+' riesgos','overview')+
    auneaUiMetric('Entradas económicas',econ.length,'Registros, no ahorro estimado','overview')+
    auneaUiMetric(analyzed?'Hallazgos confirmados':'Estado del análisis',analyzed?confirmedCount:'Pendiente',
      data?.status==='INPUT_GAPS'?'Revisar fuentes y relaciones':
      official?'Resultado oficial vigente':analyzed?'AS-IS analizado':'Análisis sin calcular','overview')+
    '</div>'+
    auneaWorkDisclosure('pg10-stage-nav','Consultar las etapas del Trabajo Interno',workbenchContinuityHtml(e));
  const reference='<div class="grid g3 diagnosis-reference-grid">'+
    '<div class="notice diagnosis-reference-card"><b>Duración end-to-end actual</b><div class="diagnosis-reference-value">'+esc(asisSourceBoundary(record,'DF026'))+'</div><p class="diagnosis-reference-note">Duración declarada; conciliación independiente.</p></div>'+
    '<div class="notice diagnosis-reference-card"><b>SLA del servicio</b><div class="diagnosis-reference-value">'+esc(asisSourceBoundary(record,'DF025'))+'</div><p class="diagnosis-reference-note">Compromiso de servicio, no objetivo de reducción.</p></div>'+
    '<div class="notice diagnosis-reference-card"><b>Objetivos del negocio</b><div class="diagnosis-reference-value">'+esc(normalizeArray(record.answers?.DF086).map(x=>labelFrom('OS_FUTURE_OUTCOME',x)||x).join(' · ')||'No declarados')+'</div><p class="diagnosis-reference-note">Sin tiempo futuro supuesto.</p></div></div>';
  const map=diagnosisReadonlyMap(e,record)+
    auneaWorkDisclosure('pg10-critical-points','Consultar fichas y evidencias de los puntos críticos',asisPointCardsHtml(record));
  const coverage=asisCoverageHtml(e,official?{status:'ANALYZED',input_coverage:official.input_coverage}:asis);
  const diagnostic=official
    ?auneaNoticeMessage('good','Resultados vinculados al snapshot confirmado. La solución técnica se evalúa en las páginas posteriores.')+
      '<div class="pg10-diagnostic-parts">'+
      '<section><h3>Línea base temporal</h3>'+diagnosisProcessBaselineHtml(official.process_time_projection,record)+'</section>'+
      '<section><h3>Problemas y evidencias</h3>'+diagnosisFindingsHtml(record,official.pain_results||[])+'</section>'+
      '<section><h3>Línea base económica del proceso</h3>'+diagnosisEconomicsHtml(official.economic_result||{},record,official.process_time_projection)+'</section>'+
      '<section><h3>Riesgos y controles</h3>'+diagnosisRisksHtml(official.risk_result||{},record)+'</section></div>'
    :asisBaselineHtml(e);
  // Contract: every internal-work page shows its forward action in the header, not buried in a
  // section. The gate is the same one section 6 already owns — an official diagnosis exists — so this
  // surfaces that decision, it does not add a second rule.
  const forward=official?'<button class="btn btn-primary" data-page="tobe">Continuar al diseño TO-BE</button>':'';
  return pageTop('Diagnóstico interno','Diagnóstico del proceso confirmado: problemas, causas, impactos y evidencias. Las soluciones se definen en las etapas siguientes.',
    '<button class="btn" data-page="diagnostico">Volver a Sesión 1</button><button class="btn btn-outline" data-page="proceso">Revisar AS-IS</button>'+forward)+
    auneaUiLegacySection('1. Resumen del estudio','Snapshot confirmado y navegación por etapas.',heading)+
    auneaUiLegacySection('2. Estado actual y mapa AS-IS','Los tiempos declarados y el mapa permiten localizar el origen de cada problema.',reference+map)+
    auneaUiLegacySection('3. Integridad de datos y gaps','Cobertura, coherencia y evidencias, sin nueva captura de datos.',coverage)+
    auneaUiLegacySection('4. Diagnóstico calculado','Problemas, tiempos, impactos y riesgos a partir de las fuentes confirmadas.',diagnostic)+
    auneaUiLegacySection('5. Conclusiones y prioridades','Hallazgos, evidencia y magnitudes ya calculadas, sin atribuir causas ni inventar un ranking.',pg10SynthesisHtml(record,data))+
    '<div id="pg10-review-section">'+auneaUiLegacySection('6. Revisión y continuación','Revisar el diagnóstico, corregir únicamente en origen y continuar al TO-BE sin una aprobación nueva.',pg10ReviewHtml(e,official,asis,missing,unresolved,freshness,recommendationReady))+'</div>';
}
// [AUNEA-FE-PG10-WORKSPACE-167] END
// [AUNEA-FE-RESULTS-WORKSPACE-848] END
