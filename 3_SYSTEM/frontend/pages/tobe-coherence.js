// [AUNEA-FE-PG11-COHERENCE-239] START — deterministic constraints over
// consultant-owned TO-BE design. Complements (never replaces) the Ollama reviewer.
// SOURCE: Simulator CANONICAL PG11; DEC-034/050/052/055.
// No invented future economics, actors, time metrics, or automatic authorization.
// FN-940090
function tobeCoherenceFindings(e,p){
  const findings=[],items=[...(p?.items||[]),...tobeAddedSteps(p)];
  const add=(item,severity,message)=>findings.push({
    stepId:tobeFlowItemId(item),severity,message,
    name:tobeFlowItemName(item)
  });
  for(const item of items){
    const t=String(item.transformation||''),name=tobeFlowItemName(item),
      auto=String(item.automationAi||'').trim(),
      supervisor=String(item.humanSupervision||'').trim(),
      control=String(item.controlsRisk||'').trim();
    if(['Se automatiza','Se asiste con IA'].includes(t)){
      if(!auto||/^(no|n\/a|ninguno|sin definir|pendiente)$/i.test(auto))
        add(item,'BLOCKING','Describe qué ejecutará el sistema y qué parte corresponde a automatización por reglas o IA.');
      if(!supervisor||/^(no|n\/a|ninguno|sin definir|pendiente)$/i.test(supervisor))
        add(item,'BLOCKING','Indica la supervisión humana y qué sucede ante errores o excepciones.');
    }
    if(t==='Requiere decisión humana'&&!supervisor)
      add(item,'BLOCKING','El responsable o punto de decisión humana debe estar explícito.');
    if(t==='Se incorpora control'&&(!control||/^(no|n\/a|ninguno|sin definir|pendiente)$/i.test(control)))
      add(item,'BLOCKING','Describe el control que se incorpora y el riesgo que atiende.');
    if(t==='Se mantiene'&&/^(automatizar|modificar|eliminar|implementar|integrar|rediseñar)\b/i.test(auto))
      add(item,'BLOCKING','«Se mantiene» contradice la intervención indicada en automatización/IA.');
    if(item.isAddition&&['Se mantiene','Se elimina'].includes(t))
      add(item,'BLOCKING','Una actividad nueva debe justificar su incorporación o descartarse; no se clasifica como existente o eliminada.');
    if(t==='Se elimina'&&item.futureTime)
      add(item,'WARNING','Se propone eliminar la actividad pero conserva un tiempo futuro; confirma si pertenece a otro paso.');
    if(['Se automatiza','Se asiste con IA'].includes(t)&&
       /\b(sin supervisi[oó]n|aprueba autom[aá]ticamente|sin intervenci[oó]n humana)\b/i.test(auto))
      add(item,'BLOCKING','La intervención describe autonomía sin un control humano explícito.');
    // «Se mantiene» exenta por decisión del propietario de 2026-12-10, igual que en la puerta de
    // revisión; si divergieran, el panel marcaría en rojo una actividad que el botón ya acepta.
    if(TOBE_TRANSFORMATIONS.includes(t)&&t!=='Se mantiene'&&
       !tobeMeaningfulRationale(item.problemResolved))
      add(item,'BLOCKING','Completa «'+tobeTransformationRationaleLabel(t)+
        '»; un campo vacío o «NO» no justifica esta decisión.');
    if(item.futureTime&&item.futureTimeAssumption)
      add(item,'WARNING','El tiempo futuro es un supuesto; no equivale a medición ni autoriza un ahorro.');
  }
  // [AUNEA-FE-PG11-SOURCE-CONSTRAINTS-336] START — only explicit step references block.
  if(!e)return findings;
  const constraints=tobeProposalSnapshot(e,p)?.answers||{};
  const linked=(value,id)=>Array.isArray(value)?value.some(x=>typeof x==='string'?x===id:
    x&&typeof x==='object'&&(String(x.step_id||x.stepId||'')===id||x.step_ids?.map(String).includes(id))):value===id;
  for(const item of items){
    const id=String(item.sourceStepId);
    if(linked(constraints.DF075,id)&&item.transformation==='Se elimina')
      add(item,'BLOCKING','El AS-IS exige aprobación humana en esta actividad. Conserva la aprobación y su ruta antes de aprobar el TO-BE.');
    if(linked(constraints.DF088,id)&&['Se automatiza','Se asiste con IA'].includes(item.transformation))
      add(item,'BLOCKING','La actividad está referenciada expresamente en las restricciones de automatización/IA. Mantén su ejecución permitida.');
    // Same assessment owner as 03.3: compatible claims are informational,
    // pending evidence remains a warning, explicit contradictions block review.
    for(const finding of tobeOptimizationFindings(e,p,item)){
      if(finding.severity==='COMPATIBLE')continue;
      add(item,finding.severity==='BLOCK'?'BLOCKING':'WARNING',
        finding.message+(finding.related.length?' Actividades: '+finding.related.join(' · '):''));
    }
  }
  // [AUNEA-FE-PG11-SOURCE-CONSTRAINTS-336] END
  return findings;
}
// [AUNEA-FE-PG11-GLOBAL-SCAN-280] START — One-pass QA summary; complete issues remain expandable.
// FN-940089
function tobeActivityDecisionRecorded(e,p,item){
  // Legacy function identifier retained for existing callers; the state is now
  // derived solely from the actual single-owner TO-BE design, not a second
  // ACCEPT/MODIFY/DISCARD approval of the entire IA response.
  return !tobeActivityDesignIssue(item);
}
// FN-940088
function tobeCoherencePanel(e,p,report={}){
  const findings=report.findings||tobeCoherenceFindings(e,p),
    steps=[...(p?.items||[]),...tobeAddedSteps(p)],
    reviewed=steps.filter(x=>tobeActivityDecisionRecorded(e,p,x)).length,
    added=tobeAddedSteps(p).length,
    integrity=report.findings?report.integrity:tobeFlowIntegrity(e,p),
    blocked=findings.filter(x=>x.severity==='BLOCKING'),
    notes=findings.filter(x=>x.severity!=='BLOCKING'),
    errors=blocked.length+(integrity?1:0),
    items=[...(integrity?[{stepId:'',severity:'BLOCKING',message:integrity,name:'Mapa futuro'}]:[]),...findings],
    ready=errors===0&&reviewed===steps.length,
    compatibleChecks=[...(p?.items||[]),...tobeAddedSteps(p)].reduce((n,item)=>
      n+tobeOptimizationFindings(e,p,item).filter(x=>x.severity==='COMPATIBLE').length,0),
    headline=ready?(p.status==='DRAFT'?'Diseño configurado sin bloqueos detectados. Comprueba los requisitos antes de marcarlo como revisado.':
      'Diseño revisado sin bloqueos detectados.'):
      errors===1?'Hay un bloqueo pendiente de resolver':
      errors?'Se han detectado '+errors+' bloqueos que deben resolverse':
      steps.length-reviewed===1?'Queda 1 actividad por configurar':
      'Quedan '+(steps.length-reviewed)+' actividades por configurar';
  return '<div class="tobe-coherence">'+
    '<div class="tobe-global-indicators" role="status">'+
      '<div><strong>'+reviewed+' / '+steps.length+'</strong><span>Actividades configuradas</span></div>'+
      '<div><strong>'+errors+'</strong><span>Bloqueos</span></div>'+
      '<div><strong>'+notes.length+'</strong><span>Observaciones</span></div>'+
      '<div><strong>'+added+'</strong><span>Actividades nuevas</span></div>'+
    '</div>'+
    '<p class="tobe-global-headline">'+esc(headline)+'</p>'+
    (compatibleChecks?'<p class="tobe-muted">'+compatibleChecks+
      ' comprobaciones compatibles con el diseño declarado (no equivalen a verificación técnica).</p>':'')+
    '<details class="tobe-global-evidence"><summary>Ver comprobaciones y acciones pendientes'+
      (items.length?' ('+items.length+')':'')+'</summary>'+
      (items.length?'<ul class="tobe-coherence-list">'+items.map(x=>
        '<li><span class="tobe-coherence-severity">'+
        (x.severity==='BLOCKING'?'Bloqueo':'Observación')+'</span>'+
        '<span>'+esc(x.name)+': '+esc(x.message)+'</span>'+
        (x.stepId?'<button type="button" class="btn btn-outline btn-small" data-tobe-select="'+
          attr(x.stepId)+'">Revisar actividad</button>':'')+'</li>').join('')+'</ul>':
        '<p>Sin contradicciones detectadas por las reglas disponibles.</p>')+
      '<p class="tobe-muted">Las comprobaciones estructurales no certifican viabilidad técnica ni ahorros. Valida las fuentes y los supuestos con el cliente.</p>'+
    '</details></div>';
}
// [AUNEA-FE-PG11-GLOBAL-SCAN-280] END
// [AUNEA-FE-PG11-COHERENCE-239] END
