// C04 · PG11/PG12 — TO-BE is a versioned AUNEA proposal, never a second discovery flow.
const TOBE_TRANSFORMATIONS=Object.freeze(['Se mantiene','Se modifica','Se elimina','Se automatiza','Se asiste con IA','Requiere decisión humana','Se incorpora control']);
const TOBE_PUBLICATION_STATES=Object.freeze(['DRAFT','REVIEWED','APPROVED_FOR_CLIENT','PUBLISHED']);
function tobeHistory(e){return e.tobeProposals||(e.tobeProposals=[])}
function latestTobe(e){const h=e?.tobeProposals||[];return h[h.length-1]||null}

// [AUNEA-FE-GATE-FIRST-MISSING-738] START
// Las puertas del trabajo interno daban el MISMO mensaje en todos los estados previos: Comparación
// decía «El TO-BE revisado es necesario» incluso sin un solo paso capturado, y lo mismo en Revisión
// humana, Modo Resultados y Decisión. El consultor leía que le falta el eslabón final cuando lo que
// le falta es el primero. Un solo lector que recorre la cadena en orden y devuelve el PRIMER
// eslabón que falta, en vez de cuatro mensajes repetidos en cuatro páginas. Medido el 11/12 (D7).
function trabajoInternoPrimerFalta(e){
  const snap=typeof confirmedSnapshot==='function'?confirmedSnapshot(e):null;
  const pasos=(e?.processSteps||[]).length;
  if(!pasos)return {que:'No hay ningún paso capturado todavía.',
    hacer:'Captura el proceso en el diagnóstico de 90 minutos.',ruta:'diagnostico',boton:'Ir al diagnóstico'};
  if(!snap)return {que:'El AS-IS no está confirmado.',
    hacer:'Ciérralo en el diagnóstico para sellar la versión que alimenta el trabajo interno.',
    ruta:'diagnostico',boton:'Confirmar el AS-IS'};
  if(!(typeof currentDiagnosticOutput==='function'?currentDiagnosticOutput(e):null))
    return {que:'El diagnóstico no está calculado sobre ese AS-IS.',
      hacer:'Calcúlalo en Diagnóstico: el TO-BE y la comparación parten de él.',
      ruta:'resultados',boton:'Ir a Diagnóstico'};
  const p=latestTobe(e);
  if(!p)return {que:'No existe ningún TO-BE.',hacer:'Crea el borrador del proceso futuro.',
    ruta:'tobe',boton:'Crear el TO-BE'};
  if(p.status==='DRAFT')return {que:'El TO-BE sigue en borrador.',
    hacer:'Configura las actividades pendientes y márcalo como revisado.',ruta:'tobe',boton:'Volver al TO-BE'};
  if(!['REVIEWED','APPROVED_FOR_CLIENT','PUBLISHED'].includes(p.status))
    return {que:'El TO-BE está en un estado que no habilita el siguiente paso: '+String(p.status)+'.',
      hacer:'Revísalo en la página del TO-BE.',ruta:'tobe',boton:'Volver al TO-BE'};
  return null;
}
// Lo que las páginas pintan: una frase con qué falta y qué hacer, y un botón que lleva allí.
function trabajoInternoFaltaTexto(e){
  const f=trabajoInternoPrimerFalta(e);
  return f?f.que+' '+f.hacer:'';
}
function trabajoInternoFaltaBoton(e){
  const f=trabajoInternoPrimerFalta(e);
  return f?'<button class="btn" data-page="'+attr(f.ruta)+'">'+esc(f.boton)+'</button>':'';
}
// [AUNEA-FE-GATE-FIRST-MISSING-738] END
function tobeEditable(p){return !!p&&p.status==='DRAFT'}
function tobeSourceSteps(e){const snap=typeof confirmedSnapshot==='function'?confirmedSnapshot(e):null;return (snap?.processSteps||[]).filter(x=>x.status!=='SUPERSEDED')}
function createTobeDraft(e){const snap=typeof confirmedSnapshot==='function'?confirmedSnapshot(e):null;if(!e||!snap)return null;const h=tobeHistory(e),p={version:h.length+1,status:'DRAFT',sourceSnapshotVersion:snap.version,createdAt:now(),updatedAt:now(),items:tobeSourceSteps(e).map((s,i)=>({id:`TOBE-${h.length+1}-${i+1}`,sourceStepId:s.id||'',sourceStepName:s.name||s.step_name||`Paso ${i+1}`,transformation:'',problemResolved:'',futureActor:labelFrom('OS_ACTOR_ROLE',s.actor)||'',tool:labelFrom('OS_TOOL_CATEGORY',s.tool)||'',inputs:Array.isArray(s.inputs)?[...s.inputs]:(s.inputs||[]),outputs:Array.isArray(s.outputs)?[...s.outputs]:(s.outputs||[]),
  _details:{inputs:String(s._details?.inputs||''),outputs:String(s._details?.outputs||'')},automationAi:'',humanSupervision:'',controlsRisk:'',futureTime:'',futureTimeAssumption:''}))};p.flow=tobeFlowOwner(e,p);h.push(p);markDirty(`TO-BE v${p.version} creado como DRAFT desde snapshot confirmado v${snap.version}`);return p}
function nextTobeStatus(p){const i=TOBE_PUBLICATION_STATES.indexOf(p?.status);return i>=0&&i<TOBE_PUBLICATION_STATES.length-1?TOBE_PUBLICATION_STATES[i+1]:null}
// [AUNEA-FE-PG11-REVIEW-GATE-199] START — only canonical source/field readiness, not engine approval.
// SOURCE: Simulator CANONICAL PG11; DEC-034/050/052/055.
// INPUTS: versioned TO-BE DRAFT and confirmed AS-IS; OUTPUT: missing-field reason.
// SIDE_EFFECTS: none. Does not score AI quality or approve for client.
// [AUNEA-FE-PG11-SINGLE-DECISION-356] START
// The sole final decision is TO-BE DRAFT → REVIEWED. Before that,
// a change is authorized only by the existing preview-and-confirm transaction
// or by consultant editing the single owned form. Never copy IA automatically.
// No new questionnaire field, parallel write owner, or changed AS-IS.
// [AUNEA-FE-PG11-REVIEW-GATE-199] Shared semantic presence check for both
// activity preview and publication readiness. No change to accepted values.
function tobeMeaningfulDesignValue(v){
  return !!String(v||'').trim()&&
    !/^(?:no|n\/a|ninguno|sin definir|pendiente|—)$/i.test(String(v).trim());
}
function tobeActivityDesignIssue(item){
  const name=String(item?.sourceStepName||item?.stepName||item?.sourceStepId||'actividad');
  if(item?.isAddition&&!String(item.stepName||'').trim())return 'Indica el nombre de la actividad nueva.';
  if(!TOBE_TRANSFORMATIONS.includes(item?.transformation)||
    (item.isAddition&&['Se mantiene','Se elimina'].includes(item.transformation)))
    return 'Selecciona la transformación futura de '+name+'.';
  if(item.transformation!=='Se elimina'&&!String(item.futureActor||'').trim())
    return 'Indica el responsable futuro de '+name+'.';
  if(item.transformation!=='Se mantiene'&&!tobeMeaningfulRationale(item.problemResolved))
    return 'Explica el motivo del diseño futuro de '+name+'.';
  if(!['Se mantiene','Se elimina'].includes(item.transformation)){
    if(!tobeMeaningfulDesignValue(item.tool)||!tobeMeaningfulDesignValue(item.controlsRisk)||
       ['inputs','outputs'].some(k=>!tobeArtifactValues(item[k]).resolved.length))
      return 'Completa herramienta, entradas, salidas y controles de '+name+'.';
  }
  if(['Se automatiza','Se asiste con IA'].includes(item.transformation)&&
     (!tobeMeaningfulDesignValue(item.automationAi)||!tobeMeaningfulDesignValue(item.humanSupervision)))
    return 'Describe la automatización y la supervisión humana de '+name+'.';
  if(item.transformation==='Se incorpora control'&&!tobeMeaningfulDesignValue(item.controlsRisk))
    return 'Describe el control y el riesgo que atiende en '+name+'.';
  if(item.transformation==='Requiere decisión humana'&&!tobeMeaningfulDesignValue(item.humanSupervision))
    return 'Define qué debe decidir la persona responsable en '+name+'.';
  if(tobeTimeNeedsSource(item))return 'Explica el supuesto del tiempo futuro de '+name+'.';
  return null;
}
// [AUNEA-FE-PG11-SINGLE-DECISION-356] END

// [AUNEA-FE-PG11-REQUIRED-FIELDS-590] START — qué campos exige la transformación elegida.
// La puerta de revisión ya sabe qué falta, pero sólo lo dice cuando intentas avanzar, y los tres
// campos del mínimo están repartidos en dos grupos distintos de la pantalla. Esto nombra los
// campos exigibles para que el formulario pueda marcarlos ANTES de rellenarlo.
// Deriva de las mismas condiciones que tobeReviewBlockers aplica; una prueba afirma que no pueden
// divergir, en lugar de mantener dos listas a mano.
const TOBE_AI_TRANSFORMATIONS=Object.freeze(['Se automatiza','Se asiste con IA']);
const TOBE_DESIGNLESS_TRANSFORMATIONS=Object.freeze(['Se mantiene','Se elimina']);
function tobeRequiredFields(item){
  const t=String(item?.transformation||'');
  const out=['transformation'];
  // Decisión del propietario de 2026-12-10: conservar una actividad tal cual no es un cambio que
  // haya que defender, así que no se le exige motivo escrito. Mientras no se elija transformación
  // el motivo sigue contando como exigible, para no prometer un mínimo más barato del que será.
  if(t!=='Se mantiene')out.push('problemResolved');
  if(t!=='Se elimina')out.push('futureActor');
  if(!TOBE_DESIGNLESS_TRANSFORMATIONS.includes(t)&&TOBE_TRANSFORMATIONS.includes(t))
    out.push('tool','inputs','outputs','controlsRisk');
  if(TOBE_AI_TRANSFORMATIONS.includes(t))out.push('automationAi','humanSupervision');
  if(t==='Requiere decisión humana'&&!out.includes('humanSupervision'))out.push('humanSupervision');
  // El supuesto sólo se exige si hay un tiempo futuro escrito: no es obligatorio de entrada.
  if(String(item?.futureTime??'').trim())out.push('futureTimeAssumption');
  return Object.freeze(out);
}
// [AUNEA-FE-PG11-REQUIRED-FIELDS-590] END

// [AUNEA-FE-PG11-TIME-COMPARISON-600] START — si la estimación futura es comparable, y cuánto cambia.
// SOURCE: DEC-050/052/055; PG11 CANONICAL. La regla vivía dentro de un constructor de HTML
// (tobeFutureTimeReviewHtml), fuera del catálogo y sin prueba propia; ahí su expresión regular
// escapaba de más (\\d en vez de \d) y NUNCA podía coincidir, así que la comparación estaba muerta.
// INPUTS: el elemento TO-BE y su paso del AS-IS confirmado.
// OUTPUTS: linea base, duración futura, si son comparables y la diferencia. No decide ahorro.
// SIDE_EFFECTS: ninguno. No estima, no monetiza, no toca el expediente.
function tobeFutureTimeComparison(item,sourceStep){
  const v=sourceStep?.active_time, baseline=Number(v);
  const hasBaseline=(typeof v==='number'||(typeof v==='string'&&v.trim()!==''))&&
    Number.isFinite(baseline)&&baseline>=0;
  const escrito=String(item?.futureTime??'').trim();
  const m=escrito.match(/^(\d+(?:[.,]\d+)?)\s*(?:min|mins|minuto|minutos)$/i);
  const future=m?Number(m[1].replace(',','.')):NaN;
  const comparable=hasBaseline&&Number.isFinite(future)&&future>=0;
  return {hasBaseline,baseline:hasBaseline?baseline:null,escrito,
    future:Number.isFinite(future)?future:null,comparable,
    delta:comparable?baseline-future:null};
}
function tobeTimeNeedsSource(item){
  return !!String(item?.futureTime??'').trim()&&!String(item?.futureTimeAssumption||'').trim();
}
// A typed number inherits the unit printed on the control. Never rewrite a legacy value on load.
function tobeMinutesInput(value){
  const text=String(value??'').trim();
  return /^\d+(?:[.,]\d+)?$/.test(text)?text+' min':text;
}
// PG11 and PG12 present the same hypothesis per execution. No inference from graph changes.
function tobeDocumentedTime(item,sourceStep){
  const c=tobeFutureTimeComparison(item,item.isAddition?null:sourceStep);
  const assumption=String(item.futureTimeAssumption||'').trim();
  const removed=item.transformation==='Se elimina';
  const reason=removed?'Actividad retirada':!c.escrito?'Sin estimación':
    c.future===null?'Revisa la duración en minutos':!assumption?'Falta justificar el tiempo futuro':
    item.isAddition?'Actividad nueva':!c.hasBaseline?'Sin tiempo activo de origen':'';
  return {baseline:c.baseline,estimated:removed||!assumption?null:c.future,
    delta:reason?null:c.delta,reason,assumption,raw:c.escrito};
}
function tobeTimeLabels(item,sourceStep){
  const t=tobeDocumentedTime(item,sourceStep);
  const minutes=n=>n.toLocaleString('es-ES',{maximumFractionDigits:8})+' min';
  return {current:t.baseline===null?'Sin referencia':minutes(t.baseline),
    future:t.estimated===null?t.reason:minutes(t.estimated),
    change:t.delta===null?t.reason:t.delta===0?'Sin cambio':
      minutes(Math.abs(t.delta))+(t.delta>0?' menos':' más'),
    comparable:t.delta!==null,assumption:t.assumption,raw:t.raw};
}
// [AUNEA-FE-PG11-TIME-COMPARISON-600] END

// [AUNEA-FE-PG11-PENDING-FIELD-594] START — qué campo concreto falta, para poder decir cómo se hace.
// El asistente no puede explicar «cómo se rellena» si sólo sabe que la actividad está incompleta:
// necesita el campo. tobeReviewBlockers devuelve el mensaje, no la clave, así que aquí se nombra
// la clave aplicando los mismos criterios de «vacío» que usa cada puerta, en un solo sitio.
// Una prueba afirma que coincide con tobeActivityDesignIssue en las siete transformaciones: si una
// actividad está bloqueada, hay campo pendiente, y si no lo está, no lo hay.
function tobeFieldSatisfied(item,key){
  if(key==='transformation')return TOBE_TRANSFORMATIONS.includes(item?.transformation);
  if(key==='problemResolved')return tobeMeaningfulRationale(item?.problemResolved);
  if(key==='futureActor'||key==='futureTimeAssumption')
    return !!String(item?.[key]||'').trim();
  if(key==='inputs'||key==='outputs')
    return tobeArtifactValues(item?.[key]).resolved.length>0;
  return tobeMeaningfulDesignValue(item?.[key]);
}
function tobePendingFieldKey(item){
  if(item?.isAddition&&!String(item.stepName||'').trim())return 'stepName';
  if(item?.isAddition&&['Se mantiene','Se elimina'].includes(item.transformation))return 'transformation';
  return tobeRequiredFields(item).find(key=>!tobeFieldSatisfied(item,key))||null;
}
// [AUNEA-FE-PG11-PENDING-FIELD-594] END
// Todas las razones por las que el TO-BE no puede ir a revisión, no sólo la primera. La pantalla
// necesita la lista entera: enseñarlas de una en una obligaba a descubrir ocho bloqueos a base de
// pulsar y leer un aviso fugaz. Una línea por actividad, en el orden del flujo.
// tobeReviewReadiness conserva su contrato y sigue devolviendo la primera.
function tobeReviewBlockers(e,p,report=null){
  const out=[],add=(id,name,message)=>{if(!out.some(x=>x.id===id))out.push({id,name,message})};
  const source=tobeAsisCompatibility(e,p);
  if(!source.compatible)return [{id:'__source__',name:'Fuente',message:source.message}];
  const originals=tobeSourceSteps(e);
  if(!Array.isArray(p?.items)||p.items.length!==originals.length||
      new Set(p.items.map(x=>String(x.sourceStepId))).size!==p.items.length||
      p.items.some(x=>!originals.some(y=>String(y.id)===String(x.sourceStepId))))
    return [{id:'__steps__',name:'Pasos',
      message:'Los pasos del TO-BE no coinciden con el AS-IS confirmado; no se puede enviar a revisión.'}];
  for(const item of p.items){
    const id=String(item.sourceStepId),name=item.sourceStepName||item.sourceStepId||'actividad sin identificar';
    if(!TOBE_TRANSFORMATIONS.includes(item.transformation))
      {add(id,name,'Selecciona una transformación válida para '+name+'.');continue}
    if(item.transformation!=='Se elimina'&&!String(item.futureActor||'').trim())
      {add(id,name,'Indica el responsable futuro de '+name+' antes de enviar a revisión.');continue}
    // «Se mantiene» queda exenta por decisión del propietario de 2026-12-10; el resto no.
    if(item.transformation!=='Se mantiene'&&!tobeMeaningfulRationale(item.problemResolved))
      {add(id,name,'Completa «'+tobeTransformationRationaleLabel(item.transformation)+
        '» en '+name+' con una justificación concreta; «NO» no es suficiente.');continue}
    if(tobeTimeNeedsSource(item))
      {add(id,name,'El tiempo futuro de '+name+' requiere un supuesto trazable.');continue}
    if(item.transformation!=='Se elimina'&&['inputs','outputs'].some(k=>
      selectedOtherMissingDetail(fieldOptions('OS_ARTIFACT_TYPE'),
        tobeArtifactValues(item[k]).resolved,item._details?.[k])))
      {add(id,name,'Completa la descripción de «Otro» en las entradas o salidas de '+name+'.');continue}
  }
  // [AUNEA-FE-PG11-HUMAN-GATE-225] START — SINGLE DECISION OWNER.
  // No mandatory vote on IA proposals: design is decided only through
  // versioned TO-BE fields, preview/confirm operations and final REVIEWED gate.
  // Historical aiDraft.humanReview is retained as evidence, never used as a
  // prerequisite or as an override of current consultant-owned values.
  for(const item of p.items){
    const id=String(item.sourceStepId),name=item.sourceStepName||item.sourceStepId||'actividad';
    if(!['Se mantiene','Se elimina'].includes(item.transformation)&&
       (['tool','controlsRisk'].some(k=>!tobeMeaningfulDesignValue(item[k]))||
        ['inputs','outputs'].some(k=>!tobeArtifactValues(item[k]).resolved.length)))
      {add(id,name,'Completa herramienta, entradas, salidas y controles de '+name+'.');continue}
    if(['Se automatiza','Se asiste con IA'].includes(item.transformation)&&
       (!tobeMeaningfulDesignValue(item.automationAi)||!tobeMeaningfulDesignValue(item.humanSupervision)))
      {add(id,name,'Describe automatización y supervisión humana de '+name+'.');continue}
    if(item.transformation==='Requiere decisión humana'&&!tobeMeaningfulDesignValue(item.humanSupervision))
      {add(id,name,'Define qué debe decidir la persona responsable en '+name+'.');continue}
  }
  // [AUNEA-FE-PG11-HUMAN-GATE-225] END
  for(const added of tobeAddedSteps(p)){
    const id=String(added.id),name=tobeFlowItemName(added);
    if(!TOBE_TRANSFORMATIONS.includes(added.transformation)||
       ['Se mantiene','Se elimina'].includes(added.transformation))
      {add(id,name,'Selecciona una transformación aplicable a la actividad nueva '+name+'.');continue}
    if(!String(added.stepName||'').trim()||
       !String(added.futureActor||'').trim()||
       !tobeMeaningfulRationale(added.problemResolved))
      {add(id,name,'Completa nombre, responsable y motivo de la actividad nueva '+name+'.');continue}
    const issue=tobeActivityDesignIssue(added);
    if(issue)add(id,name,issue);
  }
  const flowIssue=tobeFlowIntegrity(e,p);
  if(flowIssue)add('__flow__','Flujo',flowIssue);
  // Semantic design constraints complement source and route readiness.
  const findings=typeof tobeCoherenceFindings==='function'?tobeCoherenceFindings(e,p):[];
  // Share the scan with the live summary. The gate always recomputes from the current proposal.
  if(report){report.findings=findings;report.integrity=flowIssue;}
  const blocking=findings.find(x=>x.severity==='BLOCKING');
  if(blocking)add('__coherence__','Coherencia','Coherencia de '+blocking.name+': '+blocking.message);
  return out;
}
function tobeReviewReadiness(e,p){
  const blockers=tobeReviewBlockers(e,p);
  return blockers.length?blockers[0].message:null;
}
function advanceTobeStatus(e){
  const p=latestTobe(e),next=nextTobeStatus(p);
  if(!p||!next||next==='PUBLISHED')return false;
  const source=tobeAsisCompatibility(e,p);
  if(!source.compatible){toast(source.message);return false;}
  if(typeof currentDiagnosticOutput==='function'&&!currentDiagnosticOutput(e)){
    toast('El diagnóstico ya no está vigente. Revisa PG10 antes de aprobar TO-BE.');
    return false;
  }
  if(p.status==='DRAFT'){
    const issue=tobeReviewReadiness(e,p);
    if(issue){toast(issue);return false}
  }
  p.status=next;
  p.updatedAt=now();
  markDirty(`TO-BE v${p.version}: ${next}`);
  return true;
}
// [AUNEA-FE-PG11-REVIEW-GATE-199] END

// [AUNEA-FE-DESIGN-LINK-616] START — S4 · Diseño consumido por publicación y ejecución
// SOURCE: DEC-041/054/075. INPUTS: captura y diseño. OUTPUTS: versión y proyección de notas.
// SIDE_EFFECTS: none. CHANGE_RISK: HIGH.
async function reviewedDesignReference(e,review){
  const {snapshot,design}=review.sources;
  const ref=studyReferences(e,snapshot);
  if(design.sourceSnapshotVersion!==ref.source_snapshot_version||design.version!==review.sources.tobeVersion)
    throw Error('La versión del diseño no coincide con la captura aprobada.');
  return {...ref,version:design.version,notes_digest:await reviewDigest(specificationNotes(e,design))};
}
function specificationNotes(e,tobe){
  return [`Propuesta TO-BE aprobada v${tobe.version}; AS-IS v${tobe.sourceSnapshotVersion}`,...tobeIntegrationProjection(e,tobe).items.map(i=>`${i.step}: ${i.transformation}. ${[i.problemResolved,i.futureActor,i.tool,i.automationAi,i.humanSupervision,i.controlsRisk].filter(Boolean).join(' · ')}`)];
}
// [AUNEA-FE-DESIGN-LINK-616] END
