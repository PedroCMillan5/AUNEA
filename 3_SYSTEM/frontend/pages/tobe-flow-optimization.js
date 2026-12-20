// [AUNEA-FE-TOBE-FLOW-OPTIMIZATION-854] START — Comprobación de optimización y restricciones del TO-BE.
// [AUNEA-FE-PG11-OPTIMIZATION-CHECK-313] START
// SOURCE: CANONICAL PG11, ProcessStep DF035/036/041–043, friction and
// restriction snapshot; DEC-050/052/055. INPUTS: immutable AS-IS and
// consultant-owned TO-BE DRAFT. OUTPUTS: deterministic, source-linked checks.
// SIDE EFFECTS: none. Never alters routes, approves IA, or invents savings.
// CHANGE RISK: MEDIUM. Works on any service process, without sector heuristics.
// [AUNEA-FE-PG11-CONSTRAINT-ASSESSMENT-382] START
// PURPOSE: Assess client-confirmed restrictions once for 03.3 and 04.
// SOURCE: DF075/DF087/DF088/DF089/DF090; DEC-050/075; simulator canonical.
// INPUTS: pinned AS-IS snapshot and consultant-owned activity; OUTPUT: findings.
// SIDE_EFFECTS: none. Compatibility of text is not certification of an integration.
// CHANGE_RISK: HIGH — shared check and global review gate.
// FN-940730
function tobeConstraintAssessments(e,p,item,sourceStep){
  if(!e||!p||!item)return [];
  const answers=tobeProposalSnapshot(e,p)?.answers||{},
    selected=(field,code)=>Array.isArray(answers[field])&&answers[field].some(x=>x===code),
    original=sourceStep||tobeProposalSourceSteps(e,p).find(x=>
      String(x.id)===String(item.sourceStepId)),
    transformation=String(item.transformation||''),
    automation=String(item.automationAi||'').trim(),
    supervision=String(item.humanSupervision||'').trim(),
    hasAutomation=!!automation&&!/^(no|n\/a|ninguno|sin definir|pendiente|—)$/i.test(automation),
    results=[],
    add=(severity,code,message)=>results.push({severity,code,message,related:[]});
  const humanRequired=['FINAL_DECISION','FINANCIAL_ACTION'].some(code=>
    selected('DF075',code)||selected('DF088',code))||
    ['HUMAN_DECISION','APPROVAL'].some(code=>selected('DF087',code));
  if(humanRequired&&['ST04','ST05'].includes(String(original?.step_type||original?.stepType||''))){
    const automatic=/(?:aprob\w*|autoriz\w*|decisi[oó]n financiera).{0,40}autom[aá]tic\w*/i.test(automation),
      negated=/(?:\bno\b|\bnunca\b).{0,40}(?:aprob\w*|autoriz\w*|decisi[oó]n financiera).{0,40}autom[aá]tic\w*/i.test(automation),
      bypass=/\bsin (?:supervisi[oó]n|intervenci[oó]n|aprobaci[oó]n) humana\b/i.test(automation),
      humanDecision=/(?:aprob\w*|rechaz\w*|autoriz\w*|decid\w*|decisi[oó]n)/i.test(supervision)&&
        /(?:human\w*|person\w*|responsable|direcci[oó]n|manager|finanzas|administraci[oó]n)/i.test(supervision);
    if((automatic&&!negated)||bypass)
      add('BLOCK','HUMAN_APPROVAL','Incompatible · DF075/DF087/DF088: la propuesta sustituye una decisión o autorización humana obligatoria.');
    else if(transformation==='Se elimina'&&String(original?.step_type||original?.stepType)==='ST05')
      add('BLOCK','HUMAN_APPROVAL','Incompatible · DF075/DF087/DF088: se elimina la actividad de aprobación humana sin acreditar una sustitución autorizada.');
    else if(humanDecision&&String(item.futureActor||'').trim())
      add('COMPATIBLE','HUMAN_APPROVAL','Compatible con el diseño declarado · DF075/DF087/DF088: la decisión se mantiene bajo responsabilidad humana. La ejecución no está certificada.');
    else
      add('REVIEW','HUMAN_APPROVAL','Pendiente · DF075/DF087/DF088: documenta quién autoriza y cómo se gestionan las decisiones y excepciones.');
  }
  if((selected('DF089','KEEP_EXISTING')||selected('DF089','CRM_NATIVE'))&&transformation!=='Se elimina'){
    const normalize=v=>typeof tobeFutureCatalogValue==='function'?
        String(tobeFutureCatalogValue('OS_TOOL_CATEGORY',v)||v||'').trim():String(v||'').trim(),
      oldTool=normalize(original?.tool),newTool=normalize(item.tool);
    if(oldTool&&newTool&&oldTool!==newTool)
      add('REVIEW','PLATFORM_COMPATIBILITY','Pendiente · DF089: la herramienta futura cambia pese a la preferencia del cliente por conservar sistemas o utilizar funciones nativas. Justifica y valida el cambio.');
    else if(hasAutomation)
      add('REVIEW','PLATFORM_COMPATIBILITY','Pendiente · DF089: mantener la herramienta actual no demuestra que soporte el registro, los avisos o la integración propuestos.');
    else if(oldTool&&newTool)
      add('COMPATIBLE','PLATFORM_COMPATIBILITY','Compatible con el diseño declarado · DF089: se mantiene la herramienta existente sin automatización adicional.');
    else
      add('REVIEW','PLATFORM_COMPATIBILITY','Pendiente · DF089: no se ha identificado una herramienta futura verificable.');
  }
  const security=['RBAC','AUDIT_LOG','MFA'].filter(code=>selected('DF090',code));
  if(security.length&&!['Se mantiene','Se elimina'].includes(transformation))
    add('REVIEW','SECURITY_EVIDENCE','Pendiente · DF090: acreditar '+
      security.map(code=>({RBAC:'roles y permisos',AUDIT_LOG:'auditoría',MFA:'autenticación multifactor'}[code])).join(', ')+
      '. El texto del TO-BE no demuestra que la plataforma implemente esos controles.');
  return results;
}
// [AUNEA-FE-PG11-CONSTRAINT-ASSESSMENT-382] END

// FN-940731
function tobeOptimizationFindings(e,p,item){
  if(!e||!p||!item)return [];
  const future=tobeFutureSteps(e,p),flow=tobeFlowOwner(e,p),
    source=tobeProposalSourceSteps(e,p),
    sourceStep=source.find(x=>String(x.id)===String(item.sourceStepId)),
    id=tobeFlowItemId(item),
    owner=future.find(x=>String(x.id)===id),
    futureMap=new Map(future.map(x=>[String(x.id),x])),
    predecessors=future.filter(step=>String(step.normal_next_step)===id||
      String(step.exception_path?.destination_step)===id),
    successors=owner?[owner.normal_next_step,owner.exception_path?.destination_step]
      .map(x=>futureMap.get(String(x||''))).filter(Boolean):[],
    set=value=>new Set(tobeFutureArtifacts(value).map(x=>String(x).trim().toUpperCase())),
    diff=(a,b)=>[...a].filter(x=>!b.has(x)),
    beforeInput=set(sourceStep?.inputs||[]),afterInput=set(item.inputs||[]),
    beforeOutput=set(sourceStep?.outputs||[]),afterOutput=set(item.outputs||[]),
    newInputs=diff(afterInput,beforeInput),
    newOutputs=diff(afterOutput,beforeOutput),
    droppedOutputs=diff(beforeOutput,afterOutput),
    results=[],
    add=(severity,code,message,related=[])=>results.push({
      severity,code,message,related:related.map(x=>String(x.step_name||x.stepName||x.id||x))
    }),
    names=steps=>steps.map(x=>x.step_name||x.stepName||String(x.id)).join(', ');
  if(item.transformation==='Se elimina'){
    add('REVIEW','REMOVED_ACTIVITY','La actividad se propone eliminar. Revisa quién asume su trabajo, entradas y salidas y redirige las conexiones en Mapa TO-BE.',successors);
    results.push(...tobeConstraintAssessments(e,p,item,sourceStep));
    return results;
  }
  if(!owner){
    add('REVIEW','MISSING_NODE','La actividad no está conectada en el grafo futuro. Comprueba su inclusión y rutas en Mapa TO-BE.');
    results.push(...tobeConstraintAssessments(e,p,item,sourceStep));
    return results;
  }
  if(newInputs.length){
    const supplied=new Set(predecessors.flatMap(s=>[...set(s.outputs)]));
    const notLinked=newInputs.filter(x=>!supplied.has(x));
    if(notLinked.length)add('REVIEW','INPUT_SOURCE',
      'Entradas incorporadas ('+notLinked.join(', ')+
      '): confirma el paso proveedor o la fuente externa. No consta su suministro en las salidas de los pasos anteriores conectados.',
      predecessors);
  }
  if(droppedOutputs.length){
    const consumers=successors.filter(x=>droppedOutputs.some(code=>set(x.inputs).has(code)));
    if(consumers.length)add('REVIEW','OUTPUT_CONSUMER',
      'Una categoría de salida retirada coincide con una categoría de entrada posterior. Comprueba si es el mismo documento o dato antes de concluir que falta suministro; documenta su fuente.',
      consumers);
  }
  if(newOutputs.length&&!successors.some(x=>newOutputs.some(code=>set(x.inputs).has(code)))){
    add('CHECK','OUTPUT_DESTINATION',
      'Salidas nuevas ('+newOutputs.join(', ')+
      '): confirma si alimentan otra actividad, se entregan fuera del proceso o constituyen el resultado final.',
      successors);
  }
  const automation=String(item.automationAi||'').trim(),
    hasAutomation=!!automation&&!/^(no|n\/a|ninguno|sin definir|pendiente|—)$/i.test(automation);
  if(hasAutomation&&['Se mantiene','Se elimina'].includes(item.transformation)){
    add('REVIEW','INACTIVE_AUTOMATION_DETAIL',
      'La actividad figura como «'+item.transformation+'» pero conserva texto en Automatización/IA. '+
      'Aclara si es información histórica o una intervención futura antes de validar el TO-BE.');
  }
  if(hasAutomation&&!['Se mantiene','Se elimina'].includes(item.transformation)&&
     !String(item.humanSupervision||'').trim())
    add('REVIEW','HUMAN_SUPERVISION',
      'La intervención incorpora automatización, pero falta registrar quién revisa las excepciones.');
  if(sourceStep&&processDecisionStep(sourceStep)){
    const route=flow.routes[id]||{},
      changed=String(route.normal||'')!==String(sourceStep.normal_next_step||'')||
        String(route.exception||'')!==String(sourceStep.exception_path?.destination_step||'')||
        !!String(flow.decisionCriteria?.[id]||'').trim();
    if(changed)add('REVIEW','DECISION_BRANCH',
      'Se ha cambiado la condición o alguna ruta de esta decisión. Comprueba ambos destinos, el responsable de autorizar y las condiciones obligatorias.',
      successors);
  }
  const originalFrictions=(tobeProposalSnapshot(e,p)?.frictions||[]).filter(f=>
    f.status!=='SUPERSEDED'&&
    (f.affected_steps||f.step_ids||[]).map(String).includes(String(item.sourceStepId)));
  const relatedRisks=(tobeProposalSnapshot(e,p)?.risks||[]).filter(f=>
    f.status!=='SUPERSEDED'&&(f.step_ids||[]).map(String).includes(String(item.sourceStepId)));
  if((originalFrictions.length||relatedRisks.length)&&!String(item.problemResolved||'').trim())
    add('REVIEW','UNJUSTIFIED_CHANGE',
      'Hay hallazgos vinculados al paso, pero falta justificar qué problema resuelve el diseño futuro.');
  results.push(...tobeConstraintAssessments(e,p,item,sourceStep));
  return results;
}
// FN-940732
function tobeOptimizationPanelHtml(e,p,item){
  const results=tobeOptimizationFindings(e,p,item),
    id=tobeFlowItemId(item),future=tobeFutureSteps(e,p),
    owner=future.find(s=>String(s.id)===id),
    predecessors=future.filter(s=>String(s.normal_next_step)===id||
      String(s.exception_path?.destination_step)===id),
    successorIds=owner?[owner.normal_next_step,owner.exception_path?.destination_step]:[],
    successors=successorIds.map(id=>future.find(s=>String(s.id)===String(id))).filter(Boolean),
    names=steps=>steps.map(x=>x.step_name).join(' · ')||'Sin actividad conectada en esta dirección',
    pending=results.filter(x=>x.severity==='REVIEW').length,
    incompatible=results.filter(x=>x.severity==='BLOCK').length,
    compatible=results.filter(x=>x.severity==='COMPATIBLE').length,
    issues=pending+incompatible,
    block=tobeFlowIntegrity(e,p),
    prior=typeof document!=='undefined'?document.querySelector('#tobeStepOptimization .tobe-optimization-details'):null,
    open=!!block||!!prior?.open,
    rows=results.map(x=>'<li class="tobe-optimization-finding" data-optimization-code="'+attr(x.code)+'">'+
      '<span class="tobe-optimization-severity">'+
        (x.severity==='BLOCK'?'Incompatible':x.severity==='COMPATIBLE'?'Compatible':x.severity==='REVIEW'?'Pendiente':'Comprobar')+'</span>'+
      '<p>'+esc(x.message)+'</p>'+
      (x.related.length?'<small>Actividades relacionadas: '+esc(x.related.join(' · '))+'</small>':'')+
    '</li>').join('');
  return auneaUiDisclosureStart({id:'tobeStepOptimization',sourceId:item.sourceStepId,
    variant:'group',className:'tobe-design-group tobe-optimization-panel',
    number:'04',title:'Impacto del cambio sobre el flujo',
    description:'Revisión de rutas y dependencias; no modifica conexiones ni acepta propuestas.',
    // Se abre sólo cuando tiene algo que decir. Abrirlo siempre costaba ~300 px en una página de
    // 6,6 pantallas; cerrarlo siempre escondería UNJUSTIFIED_CHANGE, el aviso que sostiene la
    // decisión de 2026-12-10 de no exigir motivo al conservar una actividad. Con hallazgos
    // pendientes o incompatibles, abierto; sin ellos, plegado y a un clic.
    open:auneaUiDisclosureOpen('tobeStepOptimization',item.sourceStepId,issues>0),
    ariaLabel:'Comprobación de dependencias del flujo'})+
    '<div class="tobe-optimization-body">'+
      '<div class="tobe-optimization-connections">'+
        '<div><b>Pasos anteriores</b><span>'+esc(names(predecessors))+'</span></div>'+
        '<div><b>Actividad revisada</b><span>'+esc(tobeFlowItemName(item))+'</span></div>'+
        '<div><b>Pasos siguientes</b><span>'+esc(names(successors))+'</span></div>'+
      '</div>'+
      '<details class="tobe-optimization-details"'+(open?' open':'')+'>'+
        '<summary>'+(block?'Bloqueo de integridad detectado':
          issues?issues+' '+(issues===1?'observación pendiente':'observaciones pendientes')+
            (compatible?' · '+compatible+' compatible'+(compatible===1?'':'s'):''):
          compatible?compatible+' comprobación'+(compatible===1?'':'es')+' compatible'+(compatible===1?'':'s'):
          'Sin incompatibilidades evidentes · Ver comprobaciones')+'</summary>'+
        (block?'<p class="notice warn"><b>Integridad del flujo:</b> '+esc(block)+'</p>':'')+
        (results.length?'<p class="tobe-optimization-summary">'+
          (incompatible?incompatible+' incompatibilidades; ':'')+
          pending+' comprobaciones pendientes de acreditar'+
          (compatible?'; '+compatible+' compatibles con el diseño declarado':'')+'.</p>'+
          '<ul class="tobe-optimization-findings">'+rows+'</ul>':
          '<p class="tobe-optimization-empty">No se han identificado incompatibilidades evidentes entre los datos declarados de este paso y sus conexiones.</p>')+
        '<p class="field-help">Las comprobaciones no acreditan por sí solas viabilidad ni ahorro. '+
          'Dos actividades con una categoría documental común no necesariamente comparten el mismo archivo.</p>'+
      '</details>'+
      (tobeEditable(p)?'<button type="button" class="btn btn-outline" data-tobe-recheck-optimization="1">'+
        'Guardar y actualizar comprobaciones</button>':'')+
    '</div>'+auneaUiDisclosureEnd();
}
// [AUNEA-FE-PG11-OPTIMIZATION-CHECK-313] END
// [AUNEA-FE-TOBE-FLOW-OPTIMIZATION-854] END
