// [AUNEA-FE-NO-REASK-RENDER-830] START — Pintar una pregunta y enlazar los formularios.
// FN-940389
function renderQuestion(f,e){
  const val=effectiveValue(f,e),opts=fieldOptions(f.Option_Set_ID),required=f.Requiredness==='REQUIRED_90M',mode=String(f.Ask_Mode||'');
  // A Control_UI starting with "DERIVED" (e.g. DERIVED_OR_CONDITIONAL) only means system-generated when
  // Ask_Mode itself says so. DF080/DF081 are Ask_Mode:CONDITIONAL_ASK — the canonical contract is
  // "derive when possible, otherwise ask" — so the broad prefix match must not force them read-only:
  // that silently made a genuinely askable field permanently unanswerable.
  const systemOnly=['DERIVED','SYSTEM_GENERATED'].includes(mode)||(String(f.Control_UI).startsWith('DERIVED')&&!['CONDITIONAL_ASK','DERIVE_AND_CONFIRM'].includes(mode))||(String(f.Control_UI).startsWith('SYSTEM_GENERATED')&&mode!=='DERIVE_AND_CONFIRM');
  // The references put the requiredness mark and the provenance chip beside the label, and show no
  // Field_ID on the field itself — coverage is stated once, in the stage inspector.
  const source=f.Reuse_From?reuseSourceInfo(f):null,reuse=reusedValue(f.Field_ID,e);
  const chip=(source&&valuePresent(reuse)&&typeof fieldStatusIcon==='function')?fieldStatusIcon('reused',source.label):'';
  const saved=valuePresent(e.answers?.[f.Field_ID])&&!systemOnly&&typeof fieldStatusIcon==='function'?fieldStatusIcon('saved'):'';
  const meta=`${required?requiredMark():''}${f.Requiredness==='CONDITIONAL_90M'?'<span class="conditional-tag">condicional</span>':''}${chip}${saved}`;
  let body='';
  if(mode==='DERIVE_AND_CONFIRM'){
    const src=reuseSourceInfo(f),confirmed=isDerivedConfirmed(f,e,reuse),derivedText=valuePresent(reuse)?formatContextValue(f,reuse):'Sin elementos derivados';
    const riskDerived=['DF066','DF067'].includes(f.Field_ID);
    const sourceGaps=riskDerived?riskDerivedSourceGaps(f.Field_ID,e):[];
    const confirmUi=confirmed
      ?'<span class="status '+(sourceGaps.length?'amber':'green')+'">'+(sourceGaps.length?'✓ Revisión confirmada · origen incompleto':riskDerived?'✓ Confirmado':'Derivación confirmada')+'</span>'
      :`<button type="button" class="btn btn-small btn-primary" data-confirm-derived="${f.Field_ID}">${riskDerived?'Confirmar información':'Confirmar valor'}</button>`;
    const editUi=src.page?`<button type="button" class="btn btn-small" data-goto-source="${attr(src.page)}">Revisar en ${esc(pageLabelEs(src.page))}</button>`:'';
    const structured=structuredRiskDerivedReviewHtml(f.Field_ID,e);
    body=structured
      ?`<div class="reuse-context reuse-context-structured"><div><small>Derivado de: ${esc(src.label)}</small>${structured}</div><div class="row-actions">${confirmUi}${editUi}</div></div>`
      :`<div class="reuse-context"><div><strong>${esc(derivedText)}</strong><small>Derivado de: ${esc(src.label)}</small></div><div class="row-actions">${confirmUi}${editUi}</div></div>`;
  }
  else if(systemOnly&&['DF094','DF095'].includes(f.Field_ID))body=renderControl(f,val,opts,e);
  else if(systemOnly)body=`<div class="readonly-box">${esc(formatContextValue(f,val)||'Se completará automáticamente cuando existan datos suficientes.')}</div>`;
  else if(f.Field_ID==='DF007')body=renderControl(f,val,opts,e);
  else if(contextOnly(f,e,val)){
    if(!f.Reuse_From){
      // Reask_Policy=NO_REASK only means "don't re-ask this session" — it does NOT mean the value
      // came from elsewhere (Reuse_From is empty: this is the field's own first-hand answer). Collapsing
      // it to a "Tomado de" box invented a source that doesn't exist and hid a control that, for
      // multi-step compound fields like DF098, needs 3 separate interactions to complete — the very
      // next unrelated render() made it vanish behind a small "Editar aquí" link. Keep it fully
      // editable; just mark visibly that it already has a value.
      body=`<div class="answered-inline">${renderControl(f,val,opts,e)}</div>`;
    } else {
      const src=reuseSourceInfo(f),needsConfirm=requiresDerivedConfirmation(f),confirmed=needsConfirm&&isDerivedConfirmed(f,e);
      const confirmUi=needsConfirm?(confirmed?'<span class="status green">Derivación confirmada</span>':`<button type="button" class="btn btn-small btn-primary" data-confirm-derived="${f.Field_ID}">Confirmar valor</button>`):'';
      if(writeThroughTarget(f)){
        // The references render a prefilled value as an ordinary filled control carrying a provenance
        // chip, not a read-only panel. Editing it writes through to the owning record, so this is a
        // single owner being edited from a second surface — not a parallel copy (DEC-050).
        body=`${renderControl(f,val,opts,e)}${confirmUi?`<div class="detail-wrap">${confirmUi}</div>`:''}`;
      } else {
        const editBtn=src.page
          ?`<button type="button" class="btn btn-small" data-goto-source="${attr(src.page)}">Editar en ${esc(pageLabelEs(src.page))}</button>`
          :`<button type="button" class="btn btn-small" data-edit-context="${f.Field_ID}">Editar aquí</button>`;
        // No unambiguous owner attribute to write through to, so the only DEC-050-safe correction is
        // to navigate to the owner.
        body=`<div class="reuse-context"><div><strong>${esc(formatContextValue(f,val))}</strong><small>Tomado de: ${esc(src.label)}</small></div><div class="row-actions">${confirmUi}${editBtn}</div></div>`;
      }
    }
  }
  else body=`${renderControl(f,val,opts,e)}${explicitReaskAllowed(f.Field_ID,e)?`<div class="field-help"><button type="button" class="link-btn" data-close-context="${f.Field_ID}">Cerrar edición y volver a reutilizar el dato</button></div>`:''}`;
  const clarification=FIELD_CLARIFICATION_ES[f.Field_ID];
  const s08DuplicationWhy=S08_DUPLICATION_WHY[f.Field_ID]||'';
  const consistencyNote=f.Field_ID==='DF028'?globalFailureReview(e):'';
  const economicNote=economicConditionalTimeContext(f.Field_ID,e);
  // Example and validation stay available — they are canonical guidance — but behind the existing
  // discreet help popover, because the reference shows a single explanatory line under the control.
  const detail=[f.Objetivo_concreto?`<div><b>Para qué sirve:</b> ${esc(f.Objetivo_concreto)}</div>`:'',f.Ejemplo_ES?`<div><b>Ejemplo:</b> ${esc(f.Ejemplo_ES)}</div>`:'',
                f.Validation?`<div><b>Validación:</b> ${esc(f.Validation)}</div>`:'',
                `<div class="internal-only"><b>${esc(f.Field_ID)}</b> · ${esc(f.Write_Target||'—')}</div>`,
                f.Reuse_From?`<div class="internal-only technical-provenance"><b>Reuse_From:</b> ${esc(f.Reuse_From)} · <b>Reask_Policy:</b> ${esc(f.Reask_Policy||'—')}</div>`:''].join('');
  const popId=`help_${f.Field_ID}`;
  const help=detail?`<button type="button" class="help-icon" data-help-toggle="${attr(popId)}" aria-expanded="false" aria-controls="${attr(popId)}" title="Ayuda">?</button><div class="help-popover" id="${attr(popId)}" role="tooltip">${detail}</div>`:'';
  // [AUNEA-FE-BOUNDARY-PREVIEW-140] START — Full-length source value is available without editing.
  // Reuses the sole RT_PROCESS boundary answer; read-only expansion never duplicates capture.
  const longBoundary=['DF014','DF015'].includes(f.Field_ID)&&String(val??'').length>54
    ?`<details class="boundary-full-preview" data-boundary-preview="${attr(f.Field_ID)}"><summary>Ver límite completo</summary><p>${esc(String(val))}</p></details>`:'';
  // [AUNEA-FE-BOUNDARY-PREVIEW-140] END
  const wide=['DF024','DF094','DF095'].includes(f.Field_ID)||['TEXT_LONG_INTERNAL','MULTISELECT','MULTISELECT_WITH_OTHER','MULTISELECT_WITH_DETAIL','MULTISELECT_WITH_PRIORITY','MULTISELECT_WITH_STEP_LINK','MULTISELECT_WITH_STEP_REFERENCE','STEP_MULTISELECT_WITH_FRICTION','SYSTEM_GENERATED_MULTISELECT','DERIVED_ARTIFACT_LIST','FRICTION_MULTISELECT_PRIORITY','RISK_BUILDER','CLIENT_CONFIRMATION_WITH_INLINE_EDIT','STEP_PAIR_SELECTOR','STEP_PAIR_LIST_SELECTOR','STEP_SYSTEM_PAIR_SELECTOR','DROPDOWN_WITH_OWNER_DATE','BOOLEAN_UNKNOWN_WITH_SCOPE'].includes(String(f.Control_UI));
  const clarificationUnderLabel=['DF020','DF029'].includes(f.Field_ID)&&clarification;
  return `<div class="field${wide?' full':''}" data-field="${attr(f.Field_ID)}"><label>${esc(f.Pregunta_o_etiqueta_ES)}${meta}${help}</label>${s08DuplicationWhy?`<div class="field-help s08-duplication-why">${esc(s08DuplicationWhy)}</div>`:''}${clarificationUnderLabel?`<div class="field-help clarification-note">${esc(clarification)}</div>`:''}${body}${longBoundary}<div class="field-help">${esc(f.Objetivo_concreto||'')}</div>${clarification&&!clarificationUnderLabel?`<div class="field-help clarification-note">${esc(clarification)}</div>`:''}${consistencyNote?`<div class="field-help clarification-note" data-global-failure-review="DF028">${esc(consistencyNote)}</div>`:''}${economicNote?`<div class="field-help clarification-note" data-economic-overlap-review="${f.Field_ID}">${esc(economicNote)}</div>`:''}</div>`;
}

// FN-940390
function bindNoReask(){
  document.querySelectorAll('[data-edit-context]').forEach(b=>b.onclick=()=>{const e=currentEng();reaskState(e)[b.dataset.editContext]=true;markDirty(`Edición explícita habilitada ${b.dataset.editContext}`);render()});
  document.querySelectorAll('[data-close-context]').forEach(b=>b.onclick=()=>{const e=currentEng();delete reaskState(e)[b.dataset.closeContext];markDirty(`Edición explícita cerrada ${b.dataset.closeContext}`);render()});
  document.querySelectorAll('[data-goto-source]').forEach(b=>b.onclick=()=>setPage(b.dataset.gotoSource));
  document.querySelectorAll('[data-confirm-derived]').forEach(b=>b.onclick=()=>confirmDerivedValue(b.dataset.confirmDerived));
  document.querySelectorAll('[data-undo-derived]').forEach(b=>b.onclick=()=>undoDerivedConfirmation(b.dataset.undoDerived));
  if(typeof bindHelpToggles==='function')bindHelpToggles();
}
const __auneaRendererBindForms=bindForms;
bindForms=function(){__auneaRendererBindForms();bindNoReask();};

// addCompany moved to domain/company.js: creating a Company is Company's responsibility, not
// No-Reask's. The reference-driven form there captures the full CRM record.
// [AUNEA-FE-NO-REASK-RENDER-830] END
