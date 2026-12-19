// [AUNEA-FE-ASIS-LAYERS-810] START — Capas del consultor: señales complementarias, preguntas y pendientes de revisión.
// S04 contextual evidence is a read-only projection of ProcessStep/Friction owners.
// Conditional findings still require explicit human confirmation in their canonical controls.
// FN-940238
function asIsComplementarySignals(e){
  const steps=activeSteps(e),frictions=activeFrictions(e),out=[];
  const stepName=s=>String(s?.step_name||s?.id||'Paso');
  const masterSteps=steps.filter(s=>normalizeArray(s.inputs).concat(normalizeArray(s.outputs)).includes('MASTER_DATA'));
  if(masterSteps.length)out.push({field:'DF048',message:'Datos maestros detectados en: '+masterSteps.map(stepName).join(' · ')+'. Identifica las referencias concretas sólo si se conocen; la categoría Dato maestro no especifica por sí sola cuáles son.'});
  const documents=processDocumentArtifacts(steps);
  if(documents.length)out.push({field:'DF049',message:'Artefactos documentales procedentes de los pasos: '+documents.map(v=>labelFrom('OS_ARTIFACT_TYPE',v)||v).join(' · ')+'. La confirmación se realiza en el campo derivado, sin una segunda captura.'});
  const confirmedReentries=typeof duplicateEntryRows==='function'?duplicateEntryRows(e.answers?.DF051):[];
  const confirmedDestinations=new Set(confirmedReentries.map(x=>String(x.to)));
  const dismissedReentry=new Set(normalizeArray(e.answerDetails?.DF051__dismissed).map(String));
  const incompleteReentry=(typeof duplicateEntryIncompleteSignals==='function'?duplicateEntryIncompleteSignals(e):[])
    .filter(x=>!confirmedDestinations.has(String(x.to))&&!dismissedReentry.has(String(x.id)));
  const actualReintroductions=(typeof duplicateEntryCandidates==='function'?duplicateEntryCandidates(e):[])
    .filter(x=>!confirmedReentries.some(y=>String(y.to)===String(x.to)&&String(y.from)===String(x.from))&&!dismissedReentry.has(String(x.id)));
  if(actualReintroductions.length)out.push({field:'DF051',message:'Reintroducciones identificadas en el flujo: '+actualReintroductions.map(x=>stepName(steps.find(s=>String(s.id)===String(x.from)))+' → '+stepName(steps.find(s=>String(s.id)===String(x.to)))+' ('+x.data+')').join(' · ')+'. Revisa y confirma únicamente estas relaciones registradas.'});
  if(incompleteReentry.length)out.push({field:'DF051',message:'Posible reintroducción pendiente de verificar en: '+incompleteReentry.map(x=>x.step+(x.frictions.length?' · '+x.frictions.join(', '):'')).join(' · ')+'. El origen y los datos reintroducidos no se infieren automáticamente.'});
  const qualityFrictions=frictions.filter(f=>['P02','P11','P13'].includes(String(f.friction_type))||/faltan?|ausente|incomplet|duplicad|incorrect|err[oó]ne/i.test(String(f.observable_signal||f.client_label||'')));
  if(qualityFrictions.length)out.push({field:'DF055',message:'Señales de calidad de datos en las fricciones: '+qualityFrictions.map(f=>String(f.observable_signal||f.client_label||f.id)).join(' · ')+'. Selecciona sólo problemas respaldados por estas señales; no se presuponen otras categorías.'});
  return out;
}
// FN-940239
function layerCanonicalQuestions(e,stageId){
  if(typeof renderStageFields!=='function')return '';
  const structuredOwners=new Set(['RT_PROCESS_STEP','RT_PAIN','RT_RISK','RT_ECONOMIC_INPUT']);
  const fields=(schema?.fields||[]).filter(f=>{
    if(f.Stage_ID!==stageId||typeof questionVisible!=='function'||!questionVisible(f,e))return false;
    const target=String(f.Write_Target||'').split('.')[0],mode=String(f.Ask_Mode||'');
    if(structuredOwners.has(target))return false;
    if(['CAPTURE_IN_PROCESS_STEP','CONDITIONAL_IN_STEP','CAPTURE_IN_FRICTION','CONDITIONAL_IN_FRICTION','CAPTURE_IN_RISK'].includes(mode))return false;
    if(stageId==='S06'&&f.Field_ID==='DF074'&&mode==='DERIVED')return false;
    return true;
  });
  if(!fields.length)return '';
  if(stageId==='S07'&&fields.length===1&&fields[0].Field_ID==='DF085'){
    const evidence=normalizeArray(typeof effectiveValue==='function'?effectiveValue(fields[0],e):[]).filter(Boolean);
    const labels=evidence.map(x=>typeof economicEvidenceLabel==='function'?economicEvidenceLabel(x):String(x));
    const counts=new Map();
    (e.economicInputs||[]).filter(x=>x.status!=='SUPERSEDED').forEach(x=>{
      const label=typeof economicEvidenceLabel==='function'?economicEvidenceLabel(x.evidence_type||''):String(x.evidence_type||'');
      counts.set(label||'Sin tipo indicado',(counts.get(label||'Sin tipo indicado')||0)+1);
    });
    const summary=[...counts].map(([label,count])=>count+' '+(count===1?'registro':'registros')+' · '+label).join(' | ');
    const onlyHypothesis=counts.size>0&&[...counts.keys()].every(label=>/hip[oó]tesis|supuesto/i.test(label));
    const explanation=onlyHypothesis
      ?'Los valores son supuestos. Aunque AUNEA pueda calcular resultados con ellos, no son costes comprobados del cliente.'
      :'El tipo de evidencia indica cómo se respalda cada dato, no si el cálculo es correcto ni si existe un ahorro. Comprueba los registros de origen antes de presentar los resultados como acreditados.';
    return section('Fiabilidad de los datos económicos','Qué respaldo tienen los costes y valores utilizados en los impactos.','<div class="impact-evidence-compact"><b>Procedencia de los datos</b><span>'+esc(summary||'Sin datos económicos registrados')+'</span><p>'+esc(explanation)+'</p><small>Se obtiene de los impactos registrados. No necesitas rellenarlo de nuevo.</small></div>');
  }
  const signals=stageId==='S04'?asIsComplementarySignals(e).filter(x=>fields.some(f=>f.Field_ID===x.field)):[];
  const master=signals.some(x=>x.field==='DF048')&&!normalizeArray(e.answers?.DF048).includes('MASTER_DATA');
  const quality=signals.some(x=>x.field==='DF055'&&/faltan?|ausente|incomplet|sin informaci[oó]n/i.test(x.message))&&!normalizeArray(e.answers?.DF055).includes('MISSING');
  const suggestions={};
  if(master)suggestions.DF048='<div class="field-help"><b>Dato maestro detectado en los pasos (sin confirmar).</b> <button type="button" class="btn btn-small btn-outline" data-confirm-as-is-suggestion="DF048" data-suggest-value="MASTER_DATA">Confirmar «Dato maestro»</button></div>';
  if(quality)suggestions.DF055='<div class="field-help"><b>Las fricciones describen información ausente o incompleta (sin confirmar).</b> <button type="button" class="btn btn-small btn-outline" data-confirm-as-is-suggestion="DF055" data-suggest-value="MISSING">Confirmar «Campos ausentes»</button></div>';
  const rendered=renderStageFields(fields,e);
  const withSuggestions=Object.entries(suggestions).reduce((html,[fid,hint])=>{
    const start=html.indexOf('data-field="'+fid+'"');
    if(start<0)return html;
    const end=html.indexOf('>',start);
    return end<0?html:html.slice(0,end+1)+hint+html.slice(end+1);
  },rendered);
  const block=section('Datos complementarios de la etapa','Valores derivados y confirmados se reutilizan; solo los hallazgos nuevos requieren confirmación.',`<div class="form-grid">${withSuggestions}</div>`);
  return stageId==='S06'?'<div class="risk-stage-complementary">'+block+'</div>':block;
}
// FN-940240
function processPage(){
  const e=currentEng();if(!e)return pageTop('Mapa AS-IS','Abre un estudio para ver su proceso.');
  const steps=activeSteps(e),fr=activeFrictions(e);
  // The client-first editor is the existing consultant-owned surface, not the read-only #session projection.
  if(typeof isProcessEditorWindow==='function'&&isProcessEditorWindow())return clientProcessView(e,steps,fr,e.processTab||'cliente');
  const locked=typeof isAsisConsoleLocked==='function'&&isAsisConsoleLocked(e);
  const top=(typeof canReturnToPg10FromAsis==='function'&&canReturnToPg10FromAsis(e)
    ?'<button class="btn btn-outline" id="returnFromAsisToPg10">Volver a revisión del diagnóstico</button>':'')+
    '<button class="btn btn-primary" id="openSessionDisplayFromProcess">'+(locked?'Vista con cliente abierta ↗':'Vista con cliente ↗')+'</button>';
  return pageTop('Mapa AS-IS','Lo que sabemos del proceso actual, todo en un mismo mapa.',top)
    +(typeof asisConsoleLockNotice==='function'?asisConsoleLockNotice():'')+asisMapPage(e,steps,fr);
}
// FN-940241
function impactLayerReviewSummary(e,integrity=[]){
  const rows=e?.economicInputs||[];
  const withEvidence=rows.filter(x=>!!x.evidence_type).length;
  const incomplete=rows.filter((x,i)=>typeof economicRecordCompletenessIssues==='function'&&economicRecordCompletenessIssues(x,i).length).length;
  const issueCount=integrity.length;
  return '<div class="impact-layer-review-summary grid g3">'
    +'<div class="notice '+(rows.length?'good':'info')+'"><b>Impactos registrados</b><br>'+rows.length+'</div>'
    +'<div class="notice '+(withEvidence===rows.length&&rows.length?'good':'info')+'"><b>Con evidencia</b><br>'+withEvidence+' de '+rows.length+'</div>'
    +'<div class="notice '+(issueCount?'warn':'good')+'"><b>Comprobación</b><br>'+(issueCount?issueCount+' pendiente(s)':'Sin inconsistencias pendientes')+'</div>'
    +(incomplete?'<div class="notice warn"><b>Registros incompletos</b><br>'+incomplete+' impacto(s) necesitan completar los campos aplicables a su concepto.</div>':'')
    +'</div>';
}

// FN-940242
function asisLayerConfirmBar(layer,done,integrity=[]){
  const labels={map:'Pasos',frictions:'Fricciones',risks:'Riesgos',impact:'Impacto'};
  const next={map:['fricciones','Continuar a Fricciones →'],frictions:['riesgos','Continuar a Riesgos →'],risks:['impacto','Continuar a Impacto →'],impact:['S09','Continuar a Validación y cierre →']}[layer];
  const issues=integrity.length>0;
  const explanation=issues?'<div class="flow-confirm-issues">'+integrity.map(x=>'<span>'+esc(x.message||x.label||String(x))+'</span>').join('')+'</div>'
    :'<div class="field-help">'+(done?'La revisión está confirmada. Puedes avanzar.':'Confirma esta capa para poder continuar.')+'</div>';
  return '<div class="flow-confirm'+(issues?' flow-confirm-needs-review':'')+'"><div><b>'+(done?'Revisión confirmada':issues?'Revisión necesaria':'Revisión pendiente')+'</b>'+explanation+'</div><div class="row-actions">'
    +'<button type="button" class="btn '+(done?'btn-outline':'btn-primary')+'" data-confirm-process-layer="'+layer+'"'+(done?' data-undo-confirmed-layer="1"':'')+(issues?' disabled aria-disabled="true"':'')+'>'+(done?'Deshacer confirmación':layer==='map'?'Confirmar mapa revisado':'Confirmar '+labels[layer])+'</button>'
    +(next?'<button type="button" class="btn btn-primary" '+(layer==='impact'?'data-stage-nav':'data-page')+'="'+next[0]+'"'+(!done?' disabled aria-disabled="true" title="Confirma '+labels[layer]+' antes de avanzar"':'')+'>'+next[1]+'</button>':'')
    +'</div></div>';
}
// FN-940243
function consultantLayerPage(title,intro,body,layer,stageId,{questionsFirst=false}={}){
  const e=currentEng();if(!e)return pageTop(title,'Abre primero un estudio.');
  const integrity=typeof processLayerIntegrityIssues==='function'?processLayerIntegrityIssues(e,layer):[],done=!!processLayerState(e)[layer]&&!integrity.length,tabs={map:'Mapa AS-IS',frictions:'Fricciones',risks:'Riesgos',impact:'Impacto'};
  // [AUNEA-FE-RISKS-RECONCILE-111] START — Check completion from risk owner.
  const incompleteRisks=layer==='risks'?(e.risks||[]).filter(r=>typeof riskIncompleteFields==='function'&&riskIncompleteFields(r).length).length:0;
  const reviewCopy=integrity.length?(layer==='risks'
    ?'<div class="field-help">'+(incompleteRisks?('Quedan '+incompleteRisks+' riesgo'+(incompleteRisks===1?'':'s')+' por completar. Revisa los campos pendientes en '+(incompleteRisks===1?'su ficha':'sus fichas')+' antes de confirmar.'):'Quedan datos complementarios de la etapa por revisar antes de confirmar.')+'</div>'
    :'<div class="flow-confirm-issues">'+integrity.map(x=>'<span>'+esc(x.message)+'</span>').join('')+'</div>')
    :'<div class="field-help">'+(done?'La capa está validada.':'Puedes guardar y continuar sin confirmar todavía.')+'</div>';
  // [AUNEA-FE-RISKS-RECONCILE-111] END
  const disabled=integrity.length?' disabled aria-disabled="true" title="Completa los elementos pendientes antes de confirmar"':'';
  // [AUNEA-FE-ASIS-LAYER-PROGRESSION-108] START — Next layer requires current confirmation.
  const next={frictions:{page:'riesgos',label:'Continuar a Riesgos →'},risks:{page:'impacto',label:'Continuar a Impacto →'}}[layer];
  const nextButton=next?'<button type="button" class="btn btn-primary" data-page="'+next.page+'"'+(done?'':' disabled aria-disabled="true" title="Confirma '+tabs[layer]+' antes de avanzar"')+'>'+next.label+'</button>':'';
  // [AUNEA-FE-ASIS-LAYER-PROGRESSION-108] END
  const confirm=asisLayerConfirmBar(layer,done,integrity);
  // [AUNEA-FE-RISKS-SOURCE-110] START — Derived approval and decision context only.
  const riskSources=layer==='risks'?activeSteps(e):[];
  const approvalSources=riskSources.filter(step=>step.step_type==='ST05'||normalizeArray(step.decision_criteria).length);
  // Context is already shown in the relevant derivative fields and risk cards.
  // Avoid a second, contradictory summary of the same AS-IS approvals.
  const riskSuggestions='';
  // [AUNEA-FE-RISKS-SOURCE-110] END
  // [AUNEA-FE-RISKS-RECONCILE-112] START — Incomplete derived sources trigger a notice.
  const sourceGaps=layer==='risks'&&typeof riskDerivedSourceGaps==='function'
    ?[...riskDerivedSourceGaps('DF066',e),...riskDerivedSourceGaps('DF067',e)]:[];
  const sensitivePending=layer==='risks'&&!done&&!normalizeArray(e.answers?.DF073).length;
  const gapsNotice=(sourceGaps.length?'<div class="notice warn"><b>Información incompleta en el mapa</b><p>'+sourceGaps.map(esc).join(' · ')+'</p><small>Completa esos datos en el paso original. Esta página no crea una segunda captura.</small></div>':'')
    +(sensitivePending?'<div class="field-help">Datos sensibles: no hay declaración registrada. Selecciona los tipos acreditados o confirma «Ninguno» cuando corresponda; no se deduce del formato de los documentos.</div>':'');
  // [AUNEA-FE-RISKS-RECONCILE-112] END
  const questions=stageId?((layer==='risks'&&done)
    ?section('Datos complementarios de la etapa','Valores reutilizados de la versión confirmada. Deshaz la confirmación para editar.',
      '<div class="pg05-locked-risk-data">'+(schema?.fields||[]).filter(f=>f.Stage_ID==='S06'&&typeof questionVisible==='function'&&questionVisible(f,e)&&!['RT_RISK','RT_PROCESS_STEP'].includes(String(f.Write_Target||'').split('.')[0])&&!['CAPTURE_IN_RISK','DERIVED'].includes(String(f.Ask_Mode||''))).map(f=>{
        const value=f.Field_ID==='DF074'&&typeof derivedRiskIrreversibility==='function'?derivedRiskIrreversibility(e):(typeof effectiveValue==='function'?effectiveValue(f,e):e.answers?.[f.Field_ID]);
        const shown=typeof formatContextValue==='function'?formatContextValue(f,value):normalizeArray(value).join(' · ');
        return '<div class="pg05-step-io"><b>'+esc(f.Pregunta_o_etiqueta_ES||f.Field_ID)+'</b><span>'+esc(shown||'No consta')+'</span></div>';
      }).join('')+'</div>')
    :layerCanonicalQuestions(e,stageId)+riskSuggestions):'';
  const content=layer==='risks'?(questionsFirst?questions+body+gapsNotice:body+gapsNotice+questions):(questionsFirst?questions+body:body+questions);
  const layerSummary=layer==='impact'?impactLayerReviewSummary(e,integrity):'';
  return pageTop(title,intro,done?'':'<button class="btn btn-outline" data-page="proceso">← Ver mapa AS-IS</button>')+(typeof asisConsoleLockNotice==='function'?asisConsoleLockNotice():'')+asisTemporalBar(e)+'<div class="asis-layer-content'+(done?' asis-layer-confirmed':'')+'">'+content+layerSummary+'</div>'+confirm;
}
let __auneaPg05ExpandedStepId='';
// [AUNEA-FE-PG05-REVIEW-PERSIST-099] START — Retain UI expansion state across renders.
let __auneaPg05OpenFinding=''; // UI only: retain the expanded owner while capture triggers rerender.
// [AUNEA-FE-PG05-REVIEW-PERSIST-099] END
// PG05 review gate: confirmation of the map cannot bypass unresolved visible findings.
// FN-940244
function pg05PendingReviewIssues(e){
  if(!e)return ['No hay estudio activo'];
  const d=e.answerDetails||{},a=e.answers||{},issues=[];
  // Each derived block can be confirmed independently. Global sign-off waits for all
  // applicable partial confirmations; no prescribed confirmation order.
  for(const fid of ['DF046','DF047','DF049','DF050']){
    const field=(schema?.fields||[]).find(x=>x.Field_ID===fid);
    if(!field||typeof questionVisible==='function'&&!questionVisible(field,e))continue;
    const source=typeof reusedValue==='function'?reusedValue(fid,e):undefined;
    if(valuePresent(source)&&!(typeof isDerivedConfirmed==='function'&&isDerivedConfirmed(field,e,source)))
      issues.push('Confirma la información recuperada: '+String(field.Pregunta_o_etiqueta_ES||fid)+'.');
  }
  for(const fid of ['DF048','DF052','DF053','DF054','DF055']){
    const f=(schema?.fields||[]).find(x=>x.Field_ID===fid);
    if(!f||typeof questionVisible==='function'&&!questionVisible(f,e))continue;
    const values=a[fid],selected=normalizeArray(values);
    const optionalEmpty=!selected.length&&!valuePresent(values);
    if(optionalEmpty&&!d[fid+'__no_review_needed']){
      // Optional, unrecorded findings do not block the map.
      continue;
    }
    if(optionalEmpty)continue;
    const fingerprint=JSON.stringify(fid==='DF055'?{values,steps:normalizeArray(d.DF055__steps)}:values);
    if(d[fid+'__finding_confirmation']?.fingerprint!==fingerprint)
      issues.push('Confirma la selección de '+String(f.Pregunta_o_etiqueta_ES||fid)+'.');
    if(fid==='DF055'&&!normalizeArray(d.DF055__steps).length)
      issues.push('Asocia los problemas de calidad a uno o más pasos.');
  }
  const duplicates=typeof duplicateEntryRows==='function'?duplicateEntryRows(a.DF051):[];
  const drafts=typeof duplicateEntryDraftRows==='function'?duplicateEntryDraftRows(e,'DF051',a.DF051):[];
  if(drafts.length)issues.push('Resuelve los borradores de reintroducción pendientes.');
  if(duplicates.length){
    const steps=typeof activeSteps==='function'?activeSteps(e):[];
    const frictions=typeof activeFrictions==='function'?activeFrictions(e):[];
    const fingerprint=JSON.stringify({steps:steps.map(x=>[x.id,x.status,x.inputs,x.outputs,x.manual_actions]),frictions:frictions.map(x=>[x.id,x.status,x.friction_type,x.affected_steps,x.observable_signal]),confirmed:duplicates,drafts,dismissed:d.DF051__dismissed||[]});
    if(d.DF051__section_confirmation?.fingerprint!==fingerprint)issues.push('Valida el hallazgo de reintroducción.');
  }
  return issues;
}
// [AUNEA-FE-ASIS-LAYERS-810] END
