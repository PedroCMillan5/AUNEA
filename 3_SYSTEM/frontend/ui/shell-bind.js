// [AUNEA-FE-SHELL-BIND-841] START — Paneles de sistema, enlace tras cada render y acciones del CRM.
// [AUNEA-FE-SYSTEM-PANELS-701] START — S0 · Admin enseña lo que tiene cargado el servidor
// SOURCE: DEC-041/055. INPUTS: sondas de sistema. OUTPUTS: registro de reglas, traza y
// aceptación del servidor. SIDE_EFFECTS: ninguno (presenta lo ya leído). CHANGE_RISK: LOW.
// FN-940585
function systemGateRegistryHtml(e){
  const r=typeof auneaSystemProbe!=='undefined'?auneaSystemProbe.registry:null;
  if(!r)return '<div class="notice">Sin consultar. El servidor es quien carga las reglas: hasta que lo preguntes, aquí sólo se ve lo que tiene este navegador.</div>';
  if(!r.ok)return `<div class="notice bad">${esc(r.reason)}</div>`;
  const d=r.data||{};
  const calculado=e?.diagnosticOutput?.rule_bundle_version||null;
  const servidor=d.version?String(d.version):null;
  let cotejo;
  if(!calculado)cotejo='<div class="notice">Todavía no hay diagnóstico calculado con el que comparar.</div>';
  else if(servidor&&calculado===servidor)cotejo=`<div class="notice good">El diagnóstico se calculó con <b>${esc(calculado)}</b>, las mismas reglas que el servidor tiene cargadas ahora.</div>`;
  else cotejo=`<div class="notice bad">El diagnóstico se calculó con <b>${esc(calculado)}</b> y el servidor tiene cargado <b>${esc(servidor||'una versión que no declara')}</b>: vuelve a calcularlo antes de enseñar nada.</div>`;
  return `<div class="notice good"><b>Reglas del servidor: ${esc(servidor||'sin versión')}</b>`
    +`<p class="field-help">${esc(String(d.tables??'?'))} tablas y ${esc(String(d.rows??'?'))} filas cargadas en el servidor. No son comparables con las de este navegador, que carga una proyección recortada del modelo: una diferencia de recuento no significa que algo falte.</p></div>`
    +cotejo;
}

// FN-940586
function systemGateRunsHtml(){
  const r=typeof auneaSystemProbe!=='undefined'?auneaSystemProbe.runs:null;
  if(!r)return '<div class="notice">Sin consultar. Es la traza que guarda el servidor de cada cálculo de motor, distinta de la auditoría local de abajo.</div>';
  if(!r.ok)return `<div class="notice bad">${esc(r.reason)}</div>`;
  const filas=Array.isArray(r.data)?r.data:[];
  if(!filas.length)return '<div class="notice">El servidor no ha registrado ningún cálculo para este estudio.</div>';
  const cuantos=filas.length.toLocaleString('es-ES');
  return `<div class="notice good"><b>${esc(cuantos)} ${filas.length===1?'cálculo registrado':'cálculos registrados'} en el servidor</b>`
    +(filas.length>40?'<p class="field-help">Se muestran los 40 últimos.</p>':'')+`</div>`
    +filas.slice(-40).reverse().map(f=>`<div class="audit-line"><b>${esc(fmtDate(f.created_at))}</b> · ${esc(f.engine||'motor sin nombre')} · ${esc(f.status||'')}<br><small>entrada ${esc(String(f.input_hash||'').slice(0,12))} → salida ${esc(String(f.output_hash||'').slice(0,12))}</small></div>`).join('');
}

// FN-940587
function systemGateAcceptanceHtml(){
  const r=typeof auneaSystemProbe!=='undefined'?auneaSystemProbe.acceptance:null;
  if(!r)return '<div class="notice">Sin ejecutar. Comprueba los motores del servidor contra los casos canónicos, aislados de este navegador.</div>';
  if(!r.ok)return `<div class="notice bad">${esc(r.reason)}</div>`;
  const d=r.data||{};
  const fallos=(Array.isArray(d.fixtures)?d.fixtures:[]).filter(f=>!f.pass);
  const clase=d.pass?'good':'bad';
  return `<div class="notice ${clase}"><b>${esc(d.pass?'Aceptación superada':'Aceptación fallida')}: ${esc(String(d.pass_count??0))} de ${esc(String(d.assertion_count??0))} comprobaciones</b>`
    +`<p class="field-help">Suite ${esc(String(d.suite||'canónica'))} sobre ${esc(String(d.fixture_count??0))} casos. La ejecuta el servidor, no el navegador.</p></div>`
    +fallos.map(f=>`<div class="audit-line"><b>${esc(f.test_id||'')}</b> · ${esc(f.title||'')}</div>`).join('');
}

// FN-940588
function systemGatesSection(e){
  return section('Lo que tiene cargado el servidor','Estaba construido y ninguna pantalla lo llamaba.',
    `<h3 class="aunea-ui-mt-12">Reglas cargadas</h3>${systemGateRegistryHtml(e)}`
    +`<h3 class="aunea-ui-mt-12">Traza de cálculos del servidor</h3>${systemGateRunsHtml()}`,
    `<button type="button" class="btn btn-outline" data-system-gate="registry">Leer reglas del servidor</button>`
    +`<button type="button" class="btn btn-outline" data-system-gate="runs">Leer la traza</button>`)
}

// FN-940589
function serverAcceptanceSection(){
  return section('Aceptación de los motores en el servidor','La de arriba recorre el navegador; ésta comprueba los motores, aislada de él.',
    systemGateAcceptanceHtml(),
    `<button type="button" class="btn btn-outline" data-system-gate="acceptance">Ejecutar la aceptación del servidor</button>`)
}
// [AUNEA-FE-SYSTEM-PANELS-701] END

// FN-940590
function bindRailContextActions(){
  document.querySelectorAll('[data-open-context]').forEach(b=>b.onclick=()=>{const e=state.engagements.find(x=>x.id===b.dataset.openContext)||currentEng();if(!e)return;state.activeEngagementId=e.id;state.activePage='diagnostico';render()});
  document.querySelectorAll('[data-change-context]').forEach(b=>b.onclick=()=>{state.activeEngagementId=null;state.activePage='estudios';render()});
  document.querySelectorAll('[data-clear-context]').forEach(b=>b.onclick=()=>{state.activeEngagementId=null;state.activePage='inicio';render()});
}
// FN-940591
function postBind(){
  bindRailContextActions();
  bindProjectPages();
  const by=id=>document.getElementById(id);
  if(by('newStudy'))by('newStudy').onclick=newStudy;if(by('homeNewContact'))by('homeNewContact').onclick=addContact;
  document.querySelectorAll('[data-study-page]').forEach(el=>el.onclick=e=>{e.preventDefault();e.stopPropagation();if(el.disabled)return;state.studyPage=Math.max(1,Number(el.dataset.studyPage)||1);render()});
  if(by('addCompanyBtn'))by('addCompanyBtn').onclick=addCompany;if(by('addContactBtn'))by('addContactBtn').onclick=addContact;
  if(by('openSessionDisplay'))by('openSessionDisplay').onclick=openSessionDisplay;
  if(by('addInteractionBtn'))by('addInteractionBtn').onclick=addInteraction;if(by('addOpportunityBtn'))by('addOpportunityBtn').onclick=addOpportunity;
  bindCrm();
  if(by('addStep'))by('addStep').onclick=()=>openStepModal();if(by('addMultipleSteps'))by('addMultipleSteps').onclick=addMultipleSteps;if(by('addFriction'))by('addFriction').onclick=()=>openFrictionModal();if(by('confirmAsIs'))by('confirmAsIs').onclick=confirmAsIs;
  if(by('addRisk'))by('addRisk').onclick=addRisk;if(by('addEconomic'))by('addEconomic').onclick=addEconomic;if(by('runDiag'))by('runDiag').onclick=runDiagnosis;if(by('runDiagHeader'))by('runDiagHeader').onclick=runDiagnosis;if(by('reviewEngineGates'))by('reviewEngineGates').onclick=openEngineGateReview;
  if(by('pg10OpenAsisSources'))by('pg10OpenAsisSources').onclick=openPg10Sources;
  if(by('returnFromAsisToPg10'))by('returnFromAsisToPg10').onclick=returnFromAsisToPg10;
  if(by('checkRecommendationReadiness'))by('checkRecommendationReadiness').onclick=()=>{
    const panel=by('pg10RecommendationStatus');if(!panel)return;
    panel.open=true;panel.scrollIntoView?.({block:'nearest',behavior:'smooth'});
  };
  if(by('prevStage'))by('prevStage').onclick=()=>{const e=currentEng(),i=schema.flow.findIndex(x=>x.Stage_ID===e.stageId);if(i>0){e.stageId=schema.flow[i-1].Stage_ID;markDirty();render()}};
  if(by('nextStage'))by('nextStage').onclick=()=>{const e=currentEng(),i=schema.flow.findIndex(x=>x.Stage_ID===e.stageId);if(typeof blockStageAdvance==='function'&&blockStageAdvance(e))return;if(i<schema.flow.length-1){e.stageId=schema.flow[i+1].Stage_ID;markDirty();render()}};
  if(by('saveRecap'))by('saveRecap').onclick=()=>{currentEng().meetingRecap=by('meetingRecap').value;markDirty('Resumen final de reunión actualizado');toast('Resumen guardado en el estudio.')};
  if(by('costScope')||by('saveCostScenario'))bindImplementationCost();
  if(by('scenarioDecision'))bindScenarioDecision(by('scenarioDecision'));
  if(by('newScenario'))by('newScenario').onclick=()=>createScenario();
  if(by('compareOptions'))by('compareOptions').onclick=compareSolutionOptions;
  if(state.activePage==='escenarios'&&typeof bindScenarioComparison==='function')bindScenarioComparison();
  if(state.activePage==='tobe'&&state.backendOnline)requestTobeHoursSuggestion(currentEng());
  // Elegir una opción fija el escenario que se cotiza: el mismo índice que Cotización ya gobierna.
  document.querySelectorAll('[data-pick-option]').forEach(b=>b.onclick=()=>{
    const e=currentEng(),o=currentDiagnosticOutput(e);
    const option=solutionOptionCatalogue().find(x=>x.aiId===b.dataset.pickOption);
    const result=option&&solutionOptionResult(e,o,option);
    if(!result)return toast('Calcula esa opción antes de elegirla.');
    const index=[o?.optimal_scenario,...(e.scenarioResults||[])].indexOf(result);
    if(index<0)return toast('Esa opción ya no corresponde al diagnóstico vigente.');
    markDirty('Opción de solución elegida: '+solutionOptionLabel(option.aiId));
    chooseScenario(index);
  });
  if(by('quoteScenario'))by('quoteScenario').onchange=()=>chooseScenario(+by('quoteScenario').value);
  if(by('printQuote'))by('printQuote').onclick=downloadQuotePdf;if(by('createProject'))by('createProject').onclick=createProjectFromEngagement;
  if(by('checkBackend'))by('checkBackend').onclick=async()=>{await checkBackend();render();toast(state.backendOnline?'Backend disponible.':'Backend no disponible en '+state.backendUrl)};
  document.querySelectorAll('[data-system-gate]').forEach(b=>b.onclick=async()=>{
    const cual=b.getAttribute('data-system-gate'),original=b.textContent;
    b.disabled=true;b.textContent='Leyendo…';
    // El botón se bloquea porque la aceptación del servidor tarda: sin esto parece colgado.
    try{
      if(cual==='registry')await readBackendRegistry();
      else if(cual==='runs')await readBackendAuditRuns(currentEng()?.id||null);
      else if(cual==='acceptance')await runBackendAcceptance();
    }finally{
      b.disabled=false;b.textContent=original;
      render();
    }
  });
  if(by('returnToStage'))by('returnToStage').onclick=returnToStage;
  if(by('createRecoveryCopy')){bindRecoveryCopy();if(typeof studySync!=='undefined')studySync.bind()}
  if(by('clearLocal'))by('clearLocal').onclick=()=>{if(confirm(`¿Eliminar toda la base local de AUNEA Internal v${AUNEA_PRODUCT_VERSION} ${AUNEA_PRODUCT_STATUS} de este navegador?`)){if(typeof studySync!=='undefined')studySync.detach();localStorage.removeItem(STORAGE_KEY);state=blankState();__auneaSyncedState=recoveryClone(state);render();toast('Datos locales eliminados.')}};
}

// FN-940592
function closeOtherAuneaSelects(target){
  if(typeof document==='undefined')return;
  const inside=target?.closest?.('details.aunea-select')||null;
  document.querySelectorAll('details.aunea-select[open]').forEach(box=>{if(box!==inside)box.open=false});
}
if(typeof window!=='undefined'&&!window.__auneaSelectDismissBound){
  window.__auneaSelectDismissBound=true;
  document.addEventListener('click',e=>closeOtherAuneaSelects(e.target),true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('details.aunea-select[open]').forEach(box=>box.open=false)});
}

// CRM interactions. Selection is state, not DOM: the inspector always shows the selected record and
// never keeps a second copy of it (DEC-050).
// FN-940593
function bindCrm(){
  const on=(sel,fn)=>document.querySelectorAll(sel).forEach(el=>el.onclick=e=>{e.stopPropagation();fn(el)});
  const live=(sel,fn)=>document.querySelectorAll(sel).forEach(el=>el.onchange=()=>fn(el));

  document.querySelectorAll('[data-company-tab]').forEach(b=>b.onclick=()=>{state.companyTab=b.dataset.companyTab;state.selectedCompanyId=null;render()});
  document.querySelectorAll('[data-select-company]').forEach(r=>r.onclick=()=>{state.selectedCompanyId=r.dataset.selectCompany;render()});
  on('[data-edit-company]',el=>editCompany(el.dataset.editCompany));
  document.querySelectorAll('[data-company-ins-tab]').forEach(b=>b.onclick=()=>{state.companyInspectorTab=b.dataset.companyInsTab;render()});
  live('[data-company-filter]',el=>{state.companyFilters={...state.companyFilters,[el.dataset.companyFilter]:el.value};render()});
  if(document.getElementById('includeArchivedCompanies'))document.getElementById('includeArchivedCompanies').onchange=e=>{state.companyFilters={...state.companyFilters,includeArchived:e.target.checked};state.companyPage=1;state.selectedCompanyId=null;render()};
  if(document.getElementById('clearCompanyFilters'))document.getElementById('clearCompanyFilters').onclick=()=>{state.companyFilters={sector:'',size:'',status:'',includeArchived:false};state.companySearch='';state.companyPage=1;state.selectedCompanyId=null;render()};
  const cs=document.getElementById('companySearch');if(cs)cs.oninput=()=>{state.companySearch=cs.value;state.companyPage=1;state.selectedCompanyId=null;clearTimeout(window.__companySearch);window.__companySearch=setTimeout(render,220)};
  on('[data-company-contacts]',el=>{state.selectedCompanyId=el.dataset.companyContacts;setPage('contactos')});
  on('[data-company-contact-new]',el=>{state.selectedCompanyId=el.dataset.companyContactNew;addContact()});
  on('[data-company-opportunity]',el=>{state.selectedCompanyId=el.dataset.companyOpportunity;addOpportunity()});
  on('[data-company-interaction]',el=>{state.selectedCompanyId=el.dataset.companyInteraction;addInteraction()});

  document.querySelectorAll('[data-select-contact]').forEach(r=>r.onclick=()=>{state.selectedContactId=r.dataset.selectContact;render()});
  on('[data-edit-contact]',el=>editContact(el.dataset.editContact));
  on('[data-inactivate-contact]',el=>{if(inactivateContact(el.dataset.inactivateContact))render()});
  on('[data-reactivate-contact]',el=>{if(reactivateContact(el.dataset.reactivateContact))render()});
  // The star writes through to Company.primaryContactId — it never sets a field on the contact.
  on('[data-primary-contact]',el=>{const ct=contactById(el.dataset.primaryContact);if(ct){setPrimaryContact(ct.companyId,ct.id);render()}});
  on('[data-contact-history]',el=>{state.selectedContactId=el.dataset.contactHistory;setPage('interacciones')});
  on('[data-contact-interaction]',el=>{const ct=contactById(el.dataset.contactInteraction);if(ct)addInteraction({companyId:ct.companyId,contactIds:[ct.id]})});
  document.querySelectorAll('[data-contact-filter-option]').forEach(el=>el.onclick=e=>{e.stopPropagation();const key=el.dataset.contactFilterOption,val=el.dataset.value||'';state.contactFilters={...state.contactFilters,[key]:val};if(key==='status'&&val==='Inactivo')state.contactFilters.includeInactive=true;state.contactPage=1;state.selectedContactId=null;render()});
  if(document.getElementById('includeInactiveContacts'))document.getElementById('includeInactiveContacts').onchange=e=>{state.contactFilters={...state.contactFilters,includeInactive:e.target.checked};if(!e.target.checked&&state.contactFilters.status==='Inactivo')state.contactFilters.status='';state.contactPage=1;state.selectedContactId=null;render()};
  if(document.getElementById('clearContactFilters'))document.getElementById('clearContactFilters').onclick=()=>{state.contactFilters={role:'',status:'',includeInactive:false};state.contactSearch='';state.contactPage=1;state.selectedContactId=null;render()};
  const ks=document.getElementById('contactSearch');if(ks)ks.oninput=()=>{state.contactSearch=ks.value;state.contactPage=1;state.selectedContactId=null;clearTimeout(window.__contactSearch);window.__contactSearch=setTimeout(render,220)};
  document.querySelectorAll('[data-contact-company-option]').forEach(el=>el.onclick=e=>{e.stopPropagation();state.selectedCompanyId=el.dataset.contactCompanyOption||null;state.selectedContactId=null;state.contactPage=1;render()});
  if(document.getElementById('clearContactCompany'))document.getElementById('clearContactCompany').onclick=()=>{state.selectedCompanyId=null;state.selectedContactId=null;state.contactPage=1;render()};
  document.querySelectorAll('[data-contact-page]').forEach(el=>el.onclick=e=>{e.preventDefault();e.stopPropagation();if(el.disabled)return;state.contactPage=Math.max(1,Number(el.dataset.contactPage)||1);state.selectedContactId=null;render()});

  document.querySelectorAll('[data-interaction-filter-option]').forEach(el=>el.onclick=e=>{
    e.stopPropagation();const key=el.dataset.interactionFilterOption,val=el.dataset.value||'';
    state.interactionFilters={...state.interactionFilters,[key]:val};
    if(key==='companyId')state.interactionFilters.contactId='';
    state.interactionPage=1;
    render();
  });
  if(document.getElementById('clearInteractionFilters'))document.getElementById('clearInteractionFilters').onclick=()=>{state.interactionFilters={companyId:'',contactId:''};state.interactionPage=1;render()};
  document.querySelectorAll('[data-interaction-page]').forEach(el=>el.onclick=e=>{e.preventDefault();e.stopPropagation();if(el.disabled)return;state.interactionPage=Math.max(1,Number(el.dataset.interactionPage)||1);render()});
  document.querySelectorAll('[data-opportunity-filter-option]').forEach(el=>el.onclick=e=>{
    e.stopPropagation();const key=el.dataset.opportunityFilterOption,val=el.dataset.value||'';
    state.opportunityFilters={...state.opportunityFilters,[key]:val};
    if(key==='companyId')state.opportunityFilters.contactId='';
    state.opportunityPage=1;
    render();
  });
  if(document.getElementById('clearOpportunityFilters'))document.getElementById('clearOpportunityFilters').onclick=()=>{state.opportunityFilters={companyId:'',contactId:''};state.opportunityPage=1;render()};
  document.querySelectorAll('[data-opportunity-page]').forEach(el=>el.onclick=e=>{e.preventDefault();e.stopPropagation();if(el.disabled)return;state.opportunityPage=Math.max(1,Number(el.dataset.opportunityPage)||1);render()});

  on('[data-edit-interaction]',el=>editInteraction(el.dataset.editInteraction));
  on('[data-delete-interaction]',el=>deleteInteraction(el.dataset.deleteInteraction));
  on('[data-edit-opportunity]',el=>editOpportunity(el.dataset.editOpportunity));
  on('[data-opportunity-study]',el=>createStudyFromOpportunity(el.dataset.opportunityStudy));
}
// [AUNEA-FE-SHELL-BIND-841] END
