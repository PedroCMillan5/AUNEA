// [AUNEA-FE-TOBE-REVIEW-INLINE-855] START — Pistas de la IA en línea, contexto del cliente y decisiones por fila.

// [AUNEA-FE-PG11-FIELD-INLINE-263] START — existing input controls remain sole owners.
// SOURCE: Simulator CANONICAL PG11; DEC-050, DEC-056; IA versioned proposal.
// INPUT: existing TO-BE item and source-linked IA; OUTPUT: read-only, field-adjacent advice.
// SIDE EFFECTS: none. An explicit existing human decision gates any apply action.
// FN-940750
function tobeAiInlineHint(e,p,item,key){
  if(item.isAddition)return '';
  const currentData=typeof internalAiSavedDraft==='function'?internalAiSavedDraft(e):null;
  const id=String(item.sourceStepId),
    keyForAi=typeof internalAiPilotKey==='function'?internalAiPilotKey(e):null,
    partial=!currentData&&keyForAi&&typeof internalAiPendingSteps==='function'?
      internalAiPendingSteps(e,keyForAi)?.items?.get(id):null,
    history=!currentData&&!partial&&typeof internalAiHistoricalDraft==='function'?
      internalAiHistoricalDraft(e):null;
  const data=currentData||history?.proposal;
  const ai=partial||data?.items?.find(x=>String(x.source_step_id)===id);
  if(!ai||!Array.isArray(ai.source_refs)||
     !ai.source_refs.map(String).includes(id))return '';
  if((history&&!currentData)||partial){
    const info=TOBE_AI_REVIEW_FIELDS.find(x=>x[1]===key);
    if(!info)return '';
    const raw=String(ai[info[0]]??'').trim();
    const options=info[3].startsWith('OS_')?fieldOptions(info[3]):[];
    const parts=info[3]==='OS_ARTIFACT_TYPE'?raw.split(/[,;|]/):[raw];
    const display=raw&&options.length?parts.filter(Boolean).map(v=>{
      const value=v.trim(),found=options.find(x=>String(x.value)===value||
        String(x.label||'').trim().toLowerCase()===value.toLowerCase());
      return String(found?.label||value);
    }).join(' · '):raw;
    const narrative=typeof internalAiPilotNarrative==='function'?
      internalAiPilotNarrative(ai.rationale):{reason:''};
    return '<div class="tobe-ai-inline" data-tobe-ai-field-key="'+attr(key)+'">'+
      '<p class="field-help"><b>'+(partial?'IA · Propuesta individual pendiente':
        'IA histórica · v'+esc(history.version))+
      ':</b> '+esc(display||'Sin valor propuesto')+'</p>'+
      '<p class="field-help tobe-ia-provenance">'+(partial?
        'Sólo consulta hasta completar las actividades y comprobar coherencia.':
        'Solo lectura · borrador actual v'+esc(p.version)+'.')+'</p>'+
      (raw?'<details class="tobe-subdetails"><summary>Fundamento y fuentes de la propuesta IA</summary>'+
        '<p><b>Justificación general de la actividad:</b> '+esc(narrative.reason||'Sin justificación adicional')+'</p>'+
        '<p><b>Referencias de origen:</b> '+esc(tobeHumanReadableRefs(e,ai.source_refs))+'</p>'+
        '<p><b>Condiciones pendientes:</b> '+esc(ai.limitations||'No declaradas')+'</p>'+
        '</details>':'')+
      '</div>';
  }
  const diff=tobeAiReviewDiff(e,p,item.sourceStepId),
    matched=diff.allFields.find(x=>x.key===key),
    skipped=diff.skipped.find(x=>x.key===key),
    field=TOBE_AI_REVIEW_FIELDS.find(x=>x[1]===key);
  if(!field)return '';
  const decision=tobeHumanReviewRecord(e,p)?.decisions?.[String(item.sourceStepId)],
    legacyDiscard=decision?.status==='DISCARD',
    refs=tobeHumanReadableRefs(e,ai.source_refs),
    pending=String(ai.limitations||'').trim(),
    value=matched?.display||skipped?.raw||'';
  const lastChoice=(p.aiDraft?.applyHistory||[]).filter(x=>
    String(x.sourceStepId)===String(item.sourceStepId)&&
    Array.isArray(x.fields)&&x.fields.includes(key)&&
    x.proposalFingerprint===tobeCandidateFingerprint(p)).slice(-1)[0];
  const kept=lastChoice?.action==='KEEP';
  const applied=lastChoice?.action==='APPLY'&&!!matched&&!matched.changed;
  // A narrative can describe automation without producing a field candidate.
  // Explain the gap but never populate the consultant-owned field implicitly.
  const narrative=typeof internalAiPilotNarrative==='function'?
    internalAiPilotNarrative(ai.rationale):{action:''};
  const missingAutomationCandidate=key==='automationAi'&&!matched&&!skipped&&
    /automatiz|autom[aá]tic/i.test(String(narrative.action||''));
  const structuredIssue=(!matched&&!skipped)?(data?.review?.issues||[]).find(issue=>
    issue.category==='BLOCKING'&&String(issue.step_id)===id&&
    String(issue.evidence||'').split(/[^a-z_]/i).includes(field[0])):null;
  // Do not fill the design with nine repetitions of "no candidate".
  // The count remains in the traceability drawer; only actionable evidence
  // and known deficiencies appear next to the unique consultant-owned editor.
  if(!matched&&!skipped&&!structuredIssue&&!missingAutomationCandidate&&!lastChoice)return '';
  return '<div class="tobe-ai-inline'+(!matched&&!skipped?' tobe-ai-no-candidate':'')+
    '" data-tobe-ai-field-key="'+attr(key)+'">'+
    '<p class="field-help"><b>'+(!matched&&!skipped?'IA: sin candidato estructurado para este campo':'IA propone:')+'</b> '+esc(value)+
    (skipped?' · <b>Revisión manual necesaria</b>':
      matched&&!matched.changed?' · Coincide con el TO-BE':'')+'</p>'+
    (skipped?'<p class="field-help">'+esc(skipped.reason)+'</p>':'')+
    (structuredIssue?
      '<p class="field-help tobe-ai-candidate-gap" role="alert"><b>Por qué no se puede aplicar:</b> '+
        esc(structuredIssue.issue||'La propuesta IA no contiene un valor estructurado válido.')+
        ' <b>Siguiente paso:</b> corrige la propuesta en las opciones de mejora o conserva el valor TO-BE. No vuelvas a preguntar al cliente un dato ya capturado.</p>':
      missingAutomationCandidate?
      '<p class="field-help tobe-ai-candidate-gap"><b>La propuesta está incompleta:</b> en las opciones de mejora se menciona automatización, pero no se especifica una acción utilizable en este campo. '+
      'Indica si se ejecutaría con reglas o con IA, con qué condiciones y quién revisaría excepciones. No se habilita aplicar hasta disponer de esa definición.</p>':'')+
    ((matched||skipped)?'<details class="tobe-subdetails"><summary>Fuentes y condiciones del campo</summary>'+
      '<p><b>Referencias de origen:</b> '+esc(refs||'No identificadas')+'</p>'+
      (pending?'<p><b>Por verificar:</b> '+esc(pending)+'</p>':'')+
    '</details>':'')+
    (kept?'<p class="field-help"><b>Estado del campo:</b> mantener el valor TO-BE guardado.</p>':
      applied?'<p class="field-help"><b>Estado del campo:</b> sugerencia IA aplicada y guardada.</p>':
      lastChoice?.action==='EDIT'?'<p class="field-help"><b>Estado del campo:</b> alternativa editada por el consultor.</p>':'')+
    (legacyDiscard?'<p class="field-help">Consta un descarte de la propuesta completa en el historial anterior. '+
      'Este registro no bloquea las decisiones individuales del diseño futuro.</p>':
      skipped?'<p class="field-help">Valor no aplicable: revísalo en el control original.</p>':'')+
    '</div>';
}
// [AUNEA-FE-PG11-CLIENT-CONTEXT-269] START — Read-only evidence and conditions.
// The IA limitations are proposals to verify, NEVER confirmed client claims.
// FN-940751
function tobeAiOperationalContextHtml(e,item){
  if(item.isAddition)return '';
  const saved=typeof internalAiSavedDraft==='function'?internalAiSavedDraft(e):null;
  const id=String(item.sourceStepId),
    keyForAi=typeof internalAiPilotKey==='function'?internalAiPilotKey(e):null,
    partial=!saved&&keyForAi&&typeof internalAiPendingSteps==='function'?
      internalAiPendingSteps(e,keyForAi)?.items?.get(id):null,
    history=!saved&&!partial&&typeof internalAiHistoricalDraft==='function'?
      internalAiHistoricalDraft(e):null;
  const proposal=saved||history?.proposal;
  const ai=partial||proposal?.items?.find(x=>String(x.source_step_id)===id);
  if(!ai)return '<p class="tobe-ai-operational-context tobe-muted">Sin propuesta IA vigente para esta actividad. El diseño debe basarse en el AS-IS y las evidencias confirmadas.</p>';
  const limitations=String(ai.limitations||'').trim();
  const refs=typeof tobeHumanReadableRefs==='function'?tobeHumanReadableRefs(e,ai.source_refs):
    (typeof internalAiReadableRefs==='function'?internalAiReadableRefs(e,ai.source_refs):
    (Array.isArray(ai.source_refs)?ai.source_refs:[]).join(' · '));
  const historical=!!history;
  return '<details class="tobe-ai-operational-context" role="note">'+
    '<summary>Limitaciones sugeridas por IA · '+(limitations?'Contrastar con datos declarados':'Sin detalle específico')+
      (historical?' · Histórica v'+esc(history.version):
        partial?' · Sin consolidar':'')+'</summary>'+
    '<div class="tobe-ai-operational-body">'+
      '<p><b>Texto generado por IA, pendiente de contrastar:</b> '+esc(limitations||'La IA no ha detallado restricciones para esta actividad.')+'</p>'+
      '<p><b>Referencias de origen:</b> '+esc(refs||'Sin referencias identificadas')+'</p>'+
      '<p><b>Criterio:</b> una limitación propuesta por IA no es una restricción confirmada. Los tiempos, frecuencias y condiciones que consten en el AS-IS siguen siendo datos declarados por el cliente. '+
      'La IA no puede considerarlos hipotéticos sólo porque no haya reconocido su fuente. Contrasta cualquier contradicción con el dato original antes de concluir que está pendiente.</p>'+
      (historical?'<p>Propuesta anterior: sólo lectura, no aplicable a esta versión.</p>':
        partial?'<p>Propuesta guardada sin consolidar: no se puede aplicar todavía.</p>':'')+
    '</div></details>';
}
// [AUNEA-FE-PG11-CLIENT-CONTEXT-269] END
// [AUNEA-FE-PG11-APPROVED-ROW-ACTIONS-273] START — Only the current
// version's reviewed IA can be applied. All values remain consultant-owned.
// [AUNEA-FE-PG11-ROW-DECISION-278] START — Consultant-owned actions; historical IA is never imported automatically.
// FN-940752
function tobeAiRowActions(e,p,item,key){
  if(item.isAddition||!tobeEditable(p))return '';
  const id=String(item.sourceStepId),
    isCurrent=typeof internalAiSavedDraft==='function'&&
      internalAiSavedDraft(e)?.items?.some(x=>String(x.source_step_id)===id),
    diff=isCurrent?tobeAiReviewDiff(e,p,id):null,
    candidate=diff?.allFields?.find(x=>x.key===key),
    incompatible=diff?.skipped?.find(x=>x.key===key),
    canApply=!!candidate?.changed&&!diff.issue,
    history=(p.aiDraft?.applyHistory||[]).filter(x=>String(x.sourceStepId)===id&&
      !x.undoneAt&&x.provenance!=='RULES'&&Array.isArray(x.fields)&&x.fields.includes(key)&&
      x.proposalFingerprint===tobeCandidateFingerprint(p)).slice(-1)[0],
    applied=history?.action==='APPLY'&&!!candidate&&!candidate.changed;
  const action=(label,attribute,active=null,title='')=>
    auneaUiFieldDecisionButton(label,attribute,active,title);
  if(!candidate&&!incompatible)return '';
  return '<div class="tobe-ai-row-actions aunea-ui-button-row" aria-label="Decisión sobre la propuesta IA de '+esc(
    TOBE_AI_REVIEW_FIELDS.find(x=>x[1]===key)?.[2]||'este campo')+'">'+
    (canApply?
      action('Aplicar IA',
        'data-tobe-ai-use-field="'+attr(key)+'" data-tobe-ai-action-source="'+attr(id)+'"',
        null,'Aplicar sugerencia IA autorizada'):
      applied?'<span class="field-help" role="status">IA aplicada</span>':'')+
    action('Mantener','data-tobe-ai-keep-field="'+attr(key)+
      '" data-tobe-ai-action-source="'+attr(id)+'"',history?.action==='KEEP',
      'Conservar mi valor TO-BE; no aplicar la alternativa IA')+
    action('Editar','data-tobe-ai-edit-field="'+attr(key)+
      '" data-tobe-ai-action-source="'+attr(id)+'"',null,
      'Abrir el editor único del campo del borrador TO-BE')+'</div>';
}
// [AUNEA-FE-PG11-ROW-DECISION-278] END
// [AUNEA-FE-PG11-APPROVED-ROW-ACTIONS-273] END
// FN-940753
function tobeWithAiHint(e,p,item,key,html){
  // [AUNEA-FE-PG11-GUIDED-FIELD-267] START — The existing field keeps sole edit
  // ownership; the suggestion is a read-only sibling, not another control.
  if(item.isAddition)return html;
  const applied=(p?.aiDraft?.applyHistory||[]).findLast(x=>x.transaction&&!x.undoneAt&&x.sourceStepId===String(item.sourceStepId)&&x.fields?.includes(key));
  const patch=applied?.transaction?.changes?.find(x=>x.path[0]==='items'&&x.path.at(-1)===key);
  const ruleHint=applied?.provenance==='RULES'?'<p class="field-help"><b>Procedencia:</b> '+
    (patch&&JSON.stringify(item[key])===JSON.stringify(patch.after)?
      (applied.consultantModified?'Reglas ajustadas y confirmadas por el consultor.':'Reglas confirmadas por el consultor.'):
      'Edición del consultor posterior a la propuesta por reglas.')+'</p>':'';
  const advice=tobeAiInlineHint(e,p,item,key)+ruleHint;
  const original=typeof tobeProposalSourceSteps==='function'?tobeProposalSourceSteps(e,p).find(x=>String(x.id)===String(item.sourceStepId)):null;
  const sourceKey=({futureActor:'actor',tool:'tool',inputs:'inputs',outputs:'outputs'})[key];
  const sourceValue=original&&sourceKey?original[sourceKey]:null;
  const category=key==='futureActor'?'OS_ACTOR_ROLE':key==='tool'?'OS_TOOL_CATEGORY':'OS_ARTIFACT_TYPE';
  const readable=x=>String((typeof labelFrom==='function'&&labelFrom(category,x))||x);
  const sourceLabel=sourceValue===null||sourceValue===undefined||sourceValue===''?'':(
    Array.isArray(sourceValue)?sourceValue.map(readable).join(' · '):readable(sourceValue));
  return '<div class="tobe-ai-field-row'+(advice?' has-ai-review':' is-without-proposal')+
    '" data-tobe-row-key="'+attr(key)+'">'+
    '<div class="tobe-ai-field-control">'+
      (sourceLabel?'<p class="tobe-ai-source-value"><b>Origen AS-IS:</b> '+esc(sourceLabel)+'</p>':'')+
      html+'</div>'+
    (advice?'<div class="tobe-ai-field-review">'+
      advice+tobeAiRowActions(e,p,item,key)+'</div>':'')+'</div>';
}
// [AUNEA-FE-PG11-GUIDED-FIELD-267] END
// [AUNEA-FE-PG11-FIELD-INLINE-263] END
// [AUNEA-FE-TOBE-REVIEW-INLINE-855] END
