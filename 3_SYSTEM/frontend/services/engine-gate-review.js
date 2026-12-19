// [AUNEA-FE-ENGINE-GATE-ASSIST-151] START — Evidence-aware, consultant-owned decisions.
// SOURCE: MAP_QUESTION_ENGINE_INPUT v0.9.2 (IN-R-02/09/11/12/13), unchanged ENGINE_GATE_CONTRACT,
// RULE_RECOMMENDATION RR-03/RR-04 and DEC-034/052/065. Only source-owned data can be reused.
// ProcessStep, Friction. Never infer a negative from missing facts.
// A proposal is not an automatic answer, nor a verified client measurement.
const ENGINE_GATE_GUIDE=Object.freeze({
  process_design_first:{
    title:'¿Es necesario rediseñar el proceso antes de automatizar?',
    help:'Marca Sí solo si hay que modificar responsabilidades, reglas o controles antes de automatizar. Una regla pendiente de confirmar no demuestra por sí sola que haga falta rediseño.',
    missing:'Verificar el criterio real de aprobación y comprobar si requiere cambios en el proceso o solo documentar una regla existente.'
  },
  existing_tool_can_close:{
    title:'¿Las herramientas actuales pueden resolver el problema?',
    help:'Valora si las capacidades necesarias están disponibles mediante configuración o adopción, sin asumirlo solo porque exista un ERP o correo.',
    missing:'Comprobar las funciones, licencias y posibilidades reales de configuración o integración de las herramientas actuales.'
  },
  unstructured_interpretation_need:{
    title:'¿Se necesita IA para interpretar o elaborar información?',
    help:'Distingue tareas con interpretación de documentos o lenguaje de aquellas que se resuelven mediante reglas conocidas.',
    missing:'Determinar si alguna tarea requiere interpretar contenido variable y por qué las reglas convencionales no serían suficientes.'
  },
  bounded_action_space:{
    title:'¿Hace falta un agente que proponga o ejecute acciones controladas?',
    help:'Una aprobación o bifurcación no implica por sí misma la necesidad de un agente. Comprueba los límites, permisos y decisiones humanas.',
    missing:'Precisar qué acción delegable existe, dentro de qué límites y qué aprobación debe seguir siendo humana.'
  },
  management_visibility_need:{
    title:'¿Hace falta mejorar el seguimiento y control del proceso?',
    help:'Valora si se necesitan estados, alertas o indicadores para controlar carga, esperas, excepciones y rendimiento.',
    missing:'Contrastar con el cliente qué seguimiento necesita y qué problemas concretos pretende resolver.'
  }
});
// FN-940155
function engineGateReviewEvidence(contract,e){
  // Use only the sealed snapshot. Structured values are formatted or resolved to
  // their owners; never stringify an object or surface raw internal step identifiers.
  const record=typeof engagementOfRecord==='function'?engagementOfRecord(e):e;
  const key=contract.key,steps=activeSteps(record),fr=activeFrictions(record);
  const ans=record.answers||{},sources=[];
  const add=(label,source)=>{
    const text=String(label||'').trim();
    if(text&&!sources.some(x=>x.label===text))sources.push({label:text,source});
  };
  const stepName=(s)=>String(s.step_name||'Paso del proceso');
  const stepLabel=(s)=>'Paso '+(steps.indexOf(s)+1)+' — '+stepName(s);
  const stepFromId=(id)=>steps.find(s=>String(s.id)===String(id));
  const frName=(f)=>String(f.client_label||f.observable_signal||labelFrom('OS_FRICTION_TYPE',f.friction_type)||'Problema registrado');
  const hasDecision=s=>s.step_type==='ST05'||s.step_type==='ST04'||normalizeArray(s.decision_criteria).length>0||s._ui?.has_decision===true;
  const decisionSteps=steps.filter(hasDecision);
  const tools=[...new Set(steps.map(s=>String(s.tool||'').trim()).filter(Boolean))];
  const citeSteps=(items,description)=>{if(items.length)add(description+': '+items.slice(0,4).map(stepLabel).join(' · ')+(items.length>4?' · …':''),'ProcessStep')};
  const asLabel=(fid,v)=>{
    if(v===null||v===undefined||v==='')return '';
    if(Array.isArray(v))return v.map(x=>asLabel(fid,x)).filter(Boolean).join(' · ');
    if(v&&typeof v==='object'){
      // Quantities in DF027/DF081 are structured; absence of a unit is not
      // permission to invent one. Never expose "[object Object]" to a user.
      if(Object.prototype.hasOwnProperty.call(v,'value')&&v.value!==null&&v.value!==''){
        const numeric=typeof v.value==='number'||(typeof v.value==='string'&&v.value.trim()!==''&&!Number.isNaN(Number(v.value)));
        const value=numeric?Number(v.value).toLocaleString('es-ES'):String(v.value);
        const unit=({min:'min',h:'h',hour:'h',hours:'h',cases:'casos',case:'casos',percent:'%',eur:'€'})[String(v.unit||'').toLowerCase()]||(fid==='DF027'?'casos':'');
        const period=({case:'caso',day:'día',week:'semana',month:'mes',year:'año'})[String(v.period||'').toLowerCase()]||'';
        return value+(unit?' '+unit:'')+(period?'/'+period:'');
      }
      // Unknown object shapes are not interpreted without a source contract.
      return '';
    }
    const str=String(v).trim();
    const step=stepFromId(str);
    if(step)return stepLabel(step);
    if(str.startsWith('pair:')){
      const ids=str.slice(5).split(':');
      const a=stepFromId(ids[0]),b=stepFromId(ids[1]);
      return a&&b?stepLabel(a)+' → '+stepLabel(b):'';
    }
    const f=(schema?.fields||[]).find(x=>x.Field_ID===fid);
    return String(labelFrom(f?.Option_Set_ID,str)||str);
  };
  const listAnswer=(fid,title,limit=3)=>{
    const f=(schema?.fields||[]).find(x=>x.Field_ID===fid);
    const raw=f&&typeof effectiveValue==='function'?effectiveValue(f,record):ans[fid];
    const values=normalizeArray(raw).map(v=>asLabel(fid,v)).filter(Boolean);
    const uniqueValues=[...new Set(values)];
    if(uniqueValues.length)add(title+': '+uniqueValues.slice(0,limit).join(' · ')+(uniqueValues.length>limit?' · …':''),fid);
    return uniqueValues;
  };
  const approvalCriteria=(s)=>{
    if(typeof approvalCriteriaSource==='function')return approvalCriteriaSource(s,steps);
    const direct=String(s._details?.decision_criteria||'').trim()||normalizeArray(s.decision_criteria).map(v=>labelFrom('OS_DECISION_CRITERIA',v)||v).filter(Boolean).join(', ');
    return direct?{criteria:direct,source:null}:null;
  };
  const summariseCriterion=(s,source)=>{
    const rule=String(source.criteria||'').trim();
    const simulation=/simulaci[oó]n|no es una pol[ií]tica real validada/i.test(rule);
    const first=rule.split(/[.;]/)[0].trim();
    const example=rule.replace(/^(S[ÓO]LO\s+)?SIMULACI[ÓO]N\s+QA\s*:\s*/i,'').split(/No es una pol[ií]tica real validada/i)[0].trim().replace(/[.;\s]+$/,'');
    return 'Criterio en '+stepLabel(s)+': '+(simulation
      ?'simulación QA, no política validada'+(example?': '+example.slice(0,150)+(example.length>150?'…':''):'')
      :first.slice(0,140)+(first.length>140?'…':''));
  };
  let suggestion='',status='INSUFFICIENT',reason='';
  switch(key){
    case 'process_design_first':{
      citeSteps(decisionSteps,'Decisiones y aprobaciones registradas');
      const missing=decisionSteps.filter(s=>!approvalCriteria(s));
      if(missing.length)add('Criterio de decisión pendiente: '+missing.map(stepLabel).join(' · '),'ProcessStep');
      const approved=decisionSteps.filter(s=>approvalCriteria(s));
      approved.filter(s=>!approvalCriteria(s).source).slice(0,2)
        .forEach(s=>add(summariseCriterion(s,approvalCriteria(s)),'DF041 / DF067'));
      approved.filter(s=>approvalCriteria(s).source).slice(0,2)
        .forEach(s=>add(stepLabel(s)+' hereda el criterio de '+stepLabel(approvalCriteria(s).source),'DF041 / DF067'));
      const types=new Set(fr.map(f=>String(f.friction_type)));
      if(types.has('P04')||types.has('P10')){
        suggestion='YES';status='REVIEW';
        fr.filter(f=>['P04','P10'].includes(String(f.friction_type))).slice(0,2).forEach(f=>add('Problema relacionado: '+frName(f),'Friction'));
        reason='Hay señales de posibles cambios, pero no prueban que el rediseño sea imprescindible.';
      }else if(sources.length){
        status='REVIEW';
        reason='Las decisiones y reglas registradas permiten revisar el proceso; no demuestran por sí solas que necesite rediseño.';
      }
      break;
    }
    case 'existing_tool_can_close':{
      if(tools.length)add('Herramientas actuales: '+tools.slice(0,5).map(t=>labelFrom('OS_TOOL_CATEGORY',t)||t).join(' · '),'DF034 / DF046');
      listAnswer('DF054','Intercambios entre herramientas que requieren revisión');
      listAnswer('DF089','Preferencias o restricciones tecnológicas');
      if(sources.length){status='REVIEW';reason='Conocemos el entorno técnico declarado, pero no está verificado que las funciones y licencias actuales resuelvan el problema.';}
      break;
    }
    case 'unstructured_interpretation_need':{
      const doc=steps.filter(s=>normalizeArray(s.inputs).concat(normalizeArray(s.outputs)).some(v=>/PDF|EMAIL|DOCUMENT|TEXT|WORD|FILE/i.test(String(v))));
      citeSteps(doc,'Pasos que reciben o generan documentos');
      listAnswer('DF049','Documentos y plantillas');
      listAnswer('DF050','Comunicaciones');
      listAnswer('DF086','Resultados esperados');
      if(sources.length){status='REVIEW';reason='Existen documentos y comunicaciones, pero su presencia no demuestra que se necesite IA en lugar de reglas.';}
      break;
    }
    case 'bounded_action_space':{
      citeSteps(decisionSteps,'Decisiones y aprobaciones registradas');
      listAnswer('DF043','Rutas de excepción');
      listAnswer('DF074','Reversibilidad de los riesgos');
      listAnswer('DF075','Acciones que requieren aprobación humana');
      listAnswer('DF088','Acciones que no deben automatizarse');
      if(sources.length){status='REVIEW';reason='Existen decisiones o límites de actuación, pero todavía no se ha demostrado una acción que requiera un agente.';}
      break;
    }
    case 'management_visibility_need':{
      const targets=normalizeArray(ans.DF086).map(String);
      const signals=fr.filter(f=>['P09','P14','P17'].includes(String(f.friction_type)));
      signals.slice(0,3).forEach(f=>add('Fricción relacionada con seguimiento: '+frName(f),'Friction'));
      listAnswer('DF027','Cola de trabajo declarada');
      listAnswer('DF053','Pasos donde se busca información o estado');
      listAnswer('DF081','Tiempo dedicado a reporting');
      listAnswer('DF086','Resultados esperados');
      if(targets.includes('VISIBILITY'))add('La visibilidad figura expresamente entre los resultados deseados','DF086');
      if(signals.length||targets.includes('VISIBILITY')){
        suggestion='YES';status='PROPOSAL';
        reason='Las fricciones de visibilidad o los objetivos registrados justifican proponer seguimiento, sin convertir los datos declarados en evidencias verificadas.';
      }else if(sources.length){
        status='REVIEW';
        reason='Existen datos de carga o reporting, pero no bastan para demostrar que haga falta una nueva capa de seguimiento.';
      }
      break;
    }
  }
  return {key,status,suggestion,sources,reason,missing:ENGINE_GATE_GUIDE[key].missing};
}
// FN-940154
function inferGateSuggestion(contract,e){
  return engineGateReviewEvidence(contract,e).suggestion;
}
// The five inputs belong to a single human-confirmed decision bundle for the
// sealed snapshot. A prefilled YES/NO without that attestation is not approval.
// FN-940153
function engineGateDecisionConfirmed(e,c,version=confirmedSnapshot(e)?.version||null){
  const review=e?.engineGateReview,answer=e?.engineGates?.[c.key];
  return !!(version!=null&&review?.snapshotVersion===version
    &&gateResolved(answer)&&review?.decisions?.[c.key]?.answer===answer);
}
// FN-940152
function unresolvedEngineGates(e){
  const version=confirmedSnapshot(e)?.version||null;
  return ENGINE_GATE_CONTRACT.filter(c=>!engineGateDecisionConfirmed(e,c,version));
}
// FN-940151
function engineGateCard(c,e){
  const info=engineGateReviewEvidence(c,e),guide=ENGINE_GATE_GUIDE[c.key];
  const decisionNumber=ENGINE_GATE_CONTRACT.findIndex(item=>item.key===c.key)+1;
  const version=confirmedSnapshot(e)?.version||null;
  const stale=!!(e.engineGateReview?.snapshotVersion&&version!==e.engineGateReview.snapshotVersion);
  const saved=stale?'':(engineGates(e)[c.key]||'');
  const confirmed=!stale&&engineGateDecisionConfirmed(e,c,version);
  const stateText=confirmed?'Confirmada por el consultor'
    :info.status==='PROPOSAL'?'Propuesta para contrastar'
    :info.status==='REVIEW'?'Decisión pendiente de comprobar':'Información insuficiente';
  const chip=confirmed?'confirmed':info.status==='PROPOSAL'?'candidate':'review';
  const provenance=info.sources.length
    ?'<ul class="engine-review-sources">'+info.sources.map(s=>'<li>'+esc(s.label)+'</li>').join('')+'</ul>'
    :'<p class="engine-review-empty">No hay un dato suficiente en el diagnóstico para resolver esta decisión.</p>';
  const proposed=info.suggestion
    ?'<p><b>Propuesta de AUNEA: '+(info.suggestion==='YES'?'Sí':'No')+'.</b> '+esc(info.reason)+'</p>'
    :'<p><b>Evaluación provisional:</b> '+esc(info.reason||'Los datos disponibles no permiten establecer una respuesta técnica.')+'</p>';
  const basis=confirmed?e.engineGateReview.decisions[c.key].basis:'';
  const savedNote=stale
    ?'<p class="engine-review-saved">El AS-IS confirmado ha cambiado. Vuelve a revisar esta decisión para el nuevo snapshot.</p>'
    :confirmed?'<p class="engine-review-saved">Respuesta confirmada por el consultor para este AS-IS: '+(saved==='YES'?'Sí':'No')+'. '+(basis==='CONSULTANT_ASSERTION'?'No consta fundamento suficiente en la captura; esta respuesta es criterio del consultor, no un dato acreditado.':'El fundamento disponible sigue sujeto a su tipo de evidencia.')+'</p>'
    :saved?'<p class="engine-review-saved">Existe una selección anterior sin confirmación válida para este AS-IS. Debes revisar las cinco decisiones.</p>':'';
  return '<section class="engine-review-card" data-engine-review-card="'+attr(c.key)+'">'
    +'<header class="engine-review-header"><div><small class="engine-review-number">Decisión '+decisionNumber+' de '+ENGINE_GATE_CONTRACT.length+'</small><h3>'+esc(guide.title)+'</h3><p>'+esc(guide.help)+'</p></div>'
    +'<span class="engine-review-status '+chip+'">'+esc(stateText)+'</span></header>'
    +'<div class="engine-review-detail"><div><b>Información recuperada</b>'+provenance+'</div>'
    +'<div class="engine-review-judgement">'+proposed+'<p><b>Qué comprobar:</b> '+esc(info.missing)+'</p></div></div>'
    +'<div class="engine-review-choice"><label for="engine_gate_'+attr(c.key)+'">Tu decisión</label>'
    +auneaSelectControl('engine_gate_'+c.key,[{value:'',label:'Pendiente de confirmar'},{value:'YES',label:'Sí'},{value:'NO',label:'No'}],saved,
      {extra:'data-engine-gate="'+attr(c.key)+'"',placeholder:'Pendiente de confirmar',searchable:false})
    +savedNote+'<small>Confirma Sí o No solo cuando dispongas de fundamento. Pendiente no equivale a No.</small></div></section>';
}
// FN-940150
function openEngineGateReview(){
  const opened=currentEng();if(!opened)return;
  const openedSnapshotVersion=confirmedSnapshot(opened)?.version||null,openedGates=engineGateFingerprint(opened);
  const repair=typeof invoiceUatReclosure==='function'?invoiceUatReclosure(opened):null;
  const reviewed=repair?repair.review:opened;
  const notice=repair?'<div class="engine-review-intro"><p><b>El cierre anterior de esta UAT omitió el rechazo de Dirección.</b></p>'+
    '<p>Si Dirección aprueba, la factura pasa a «'+esc(repair.register)+'». Si la rechaza, vuelve a Finanzas para «'+esc(repair.validate)+'».</p>'+
    '<p>Al confirmar, se guardará un nuevo cierre AS-IS con las dos rutas. Se conserva la versión anterior. Revisa las cinco respuestas antes de calcular.</p></div>':'';
  const body=notice+'<div class="engine-review-intro"><p><b>Decisiones técnicas del consultor — '+ENGINE_GATE_CONTRACT.length+' preguntas.</b> No son campos pendientes del cliente ni nuevas preguntas de captura.</p>'+
    '<p><b>Cómo completarlas:</b> revisa la información recuperada, comprueba lo que falta y selecciona Sí o No únicamente cuando tengas un fundamento. AUNEA recupera los datos del AS-IS confirmado y puede proponer una respuesta, pero no la marca por ti. Una propuesta no es una respuesta confirmada.</p>'
    +'<p>Si falta información, deja la decisión pendiente. Una decisión que el consultor asuma sin evidencia capturada se conservará como criterio propio, no como hecho verificado. No se ejecutarán los motores ni se guardarán respuestas parciales como confirmadas.</p></div>'
    +'<div class="engine-review-list">'+ENGINE_GATE_CONTRACT.map(c=>engineGateCard(c,reviewed)).join('')+'</div>';
  openModal(repair?'Confirmar las dos rutas de aprobación':'Decisiones del consultor',body,async()=>{
    const staged={},missing=[];
    document.querySelectorAll('[data-engine-gate]').forEach(x=>{
      const key=x.dataset.engineGate;
      staged[key]=x.value;
    });
    ENGINE_GATE_CONTRACT.forEach(c=>{if(!gateResolved(staged[c.key]))missing.push(c)});
    if(missing.length){
      toast('Quedan '+missing.length+' decisiones pendientes. Revisa su fundamento antes de calcular.');
      const first=document.querySelector('[data-engine-review-card="'+missing[0].key+'"]');
      if(first&&typeof first.scrollIntoView==='function')first.scrollIntoView({block:'center',behavior:'smooth'});
      return;
    }
    if(repair&&repair.review._sessionTimeProjection?.requestKey&&
      repair.review._sessionTimeProjection.requestKey!==JSON.stringify(economicTimeRequest(repair.review))){
      // El mapa de PG08 puede tener aún los tiempos del circuito sin rechazo.
      const save=document.getElementById('modalSave');
      save.disabled=true;
      try{await economicTimeProjection(repair.review)}
      catch{toast('No se pudieron actualizar los tiempos del mapa. Revisa la conexión y vuelve a confirmar.');return}
      finally{save.disabled=false}
      if(!save.isConnected)return;
    }
    let e=currentEng(),current=e&&confirmedSnapshot(e);
    if(!current||e.id!==opened.id||current.version!==openedSnapshotVersion||engineGateFingerprint(e)!==openedGates){
      toast('El AS-IS ha cambiado desde que abriste la revisión. Ábrela de nuevo para decidir sobre el snapshot vigente.');
      closeModal();return;
    }
    if(repair){
      closeModal();
      if(!confirmInvoiceUatReclosure(e,repair))return;
      e=currentEng();current=e&&confirmedSnapshot(e);
      if(!current||e.id!==opened.id||current.version!==repair.preview.version||
        captureIntegrityIssues(engagementOfRecord(e)).length){
        toast('Revisa el nuevo cierre del AS-IS antes de calcular.');return;
      }
    }
    // Each decision retains whether it came from a source-backed proposal,
    // a contextual review or a consultant assertion without sufficient capture evidence.
    const previous={gates:{...e.engineGates},review:e.engineGateReview,updatedAt:e.updatedAt,dirty:state.dirty,audit:[...(state.audit||[])]};
    e.engineGates={...(e.engineGates||{}),...staged};
    e.engineGateReview={
      snapshotVersion:current.version,
      confirmedAt:now(),
      decisions:Object.fromEntries(ENGINE_GATE_CONTRACT.map(c=>{
        const v=engineGateReviewEvidence(c,e);
        return [c.key,{answer:staged[c.key],basis:v.status==='INSUFFICIENT'?'CONSULTANT_ASSERTION':v.status,sources:v.sources.map(s=>s.source),suggestion:v.suggestion}];
      }))
    };
    e.updatedAt=now();markDirty('Cinco decisiones técnicas confirmadas por el consultor');
    if(typeof persistRecoverySnapshot==='function'&&!persistRecoverySnapshot('inputs internos del diagnóstico')){
      e.engineGates=previous.gates;e.engineGateReview=previous.review;e.updatedAt=previous.updatedAt;
      state.dirty=previous.dirty;state.audit=previous.audit;
      toast('No se pudo guardar la confirmación. No se ejecutará el diagnóstico.');render();return;
    }
    closeModal();runDiagnosis();
  },repair?'Confirmar y calcular recomendación':'Confirmar decisiones y calcular recomendación');
}
// [AUNEA-FE-ENGINE-GATE-ASSIST-151] END
