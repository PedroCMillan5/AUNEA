// [AUNEA-FE-SHELL-NAV-010] START — Pantallas y eventos
// PURPOSE: Pantallas y eventos.
// SOURCE: v1.0.4 aceptada como baseline técnica; Diagnostic Master v1.2; DEC-034/038/040/043.
// INPUTS: schema canónico, estado de engagement y acciones del usuario.
// OUTPUTS: estado y vistas de captura/revisión.
// SIDE_EFFECTS: DOM, almacenamiento local y solicitudes HTTP según responsabilidad.
// CHANGE_RISK: HIGH.

// [AUNEA-FE-PAGE-STUDIES-010] START — P05 Estudios
// PURPOSE: List Engagement records with 10-row paging and the same floating three-dot action menu used by the finalized CRM pages.
// SOURCE: DEC-042/050/051/055/066; Architecture Contract P05; user review 2026-09-22.
// INPUTS: state.engagements plus referenced Company/Contact masters.
// OUTPUTS: Estudios page markup; existing governed actions remain data-open-eng / data-advance-eng.
// SIDE_EFFECTS: studyPage navigation state plus temporary floating menu DOM; lifecycle/navigation actions remain governed.
// CHANGE_RISK: CRITICAL once FROZEN.
const STUDY_PAGE_SIZE=10;
function studyPagination(rows){
  const totalPages=Math.max(1,Math.ceil(rows.length/STUDY_PAGE_SIZE));
  const page=Math.min(Math.max(1,Number(state.studyPage)||1),totalPages);
  state.studyPage=page;
  const start=(page-1)*STUDY_PAGE_SIZE;
  return {page,totalPages,rows:rows.slice(start,start+STUDY_PAGE_SIZE)};
}
function studyWorkAvailable(eng){
  return !!eng && engagementAtLeast(eng,'Trabajo interno') && hasConfirmedSnapshot(eng);
}
function studyCanAdvanceToInternal(eng){
  return !!eng && engagementStatus(eng)==='Sesión 1' && hasConfirmedSnapshot(eng)
    && typeof allProcessLayersConfirmed==='function' && allProcessLayersConfirmed(eng);
}
function studyContactNames(eng){
  return (eng?.contactIds||[]).map(contactById).filter(c=>c && c.companyId===eng.companyId)
    .map(contactFullName).filter(Boolean).join(', ') || '—';
}
function closeStudyFloatingMenu(){document.getElementById('studyFloatingMenu')?.remove()}
function openStudyActionMenu(button,engagementId){
  closeStudyFloatingMenu();
  const eng=(state.engagements||[]).find(x=>x.id===engagementId);if(!eng)return;
  const canWork=studyWorkAvailable(eng),canAdvance=studyCanAdvanceToInternal(eng);
  const menu=document.createElement('div');menu.id='studyFloatingMenu';menu.className='row-menu-popover company-floating-menu';
  menu.innerHTML=`<button type="button" data-study-menu-open="${attr(eng.id)}">Abrir estudio</button>
    ${canWork?`<button type="button" data-study-menu-work="${attr(eng.id)}">Trabajo interno</button>`:''}
    ${canAdvance?`<button type="button" data-study-menu-advance="${attr(eng.id)}">Avanzar a Trabajo interno</button>`:''}`;
  document.body.appendChild(menu);
  const r=button.getBoundingClientRect(),gap=6;
  let left=Math.min(window.innerWidth-menu.offsetWidth-8,Math.max(8,r.right-menu.offsetWidth));
  let top=r.bottom+gap;
  if(top+menu.offsetHeight>window.innerHeight-8)top=Math.max(8,r.top-menu.offsetHeight-gap);
  menu.style.left=`${left}px`;menu.style.top=`${top}px`;
}
function studyActionMenu(e){
  const canWork=studyWorkAvailable(e),canAdvance=studyCanAdvanceToInternal(e);
  return `<div class="study-action-cell"><button type="button" class="kebab-btn" data-study-actions="${attr(e.id)}" aria-label="Acciones de ${attr(e.title||'estudio')}">•••</button><span class="hidden" aria-hidden="true"><button type="button" data-open-eng="${attr(e.id)}">Abrir estudio</button>${canWork?`<button type="button" data-open-eng="${attr(e.id)}" data-open-eng-page="resultados">Trabajo interno</button>`:''}${canAdvance?`<button type="button" data-advance-eng="${attr(e.id)}">Avanzar a Trabajo interno</button>`:''}</span></div>`;
}

if(!window.__auneaStudyActionsBound){
  window.__auneaStudyActionsBound=true;
  document.addEventListener('click',ev=>{
    const trigger=ev.target.closest('[data-study-actions]');
    if(trigger){ev.preventDefault();ev.stopPropagation();openStudyActionMenu(trigger,trigger.dataset.studyActions);return}
    if(!ev.target.closest('#studyFloatingMenu'))closeStudyFloatingMenu();
    const action=ev.target.closest('[data-study-menu-open],[data-study-menu-work],[data-study-menu-advance]');if(!action)return;
    ev.preventDefault();ev.stopPropagation();closeStudyFloatingMenu();
    const eid=action.dataset.studyMenuOpen||action.dataset.studyMenuWork||action.dataset.studyMenuAdvance;
    const eng=(state.engagements||[]).find(x=>x.id===eid);if(!eng)return;
    if(action.dataset.studyMenuWork!==undefined && !studyWorkAvailable(eng))return;
    if(action.dataset.studyMenuAdvance!==undefined && !studyCanAdvanceToInternal(eng))return;
    state.activeEngagementId=eng.id;
    if(action.dataset.studyMenuOpen!==undefined){state.activePage='diagnostico';render();return}
    if(action.dataset.studyMenuWork!==undefined){state.activePage='resultados';render();return}
    if(action.dataset.studyMenuAdvance!==undefined){const next='Trabajo interno';if(advanceEngagementTo(eng,next,'avance manual desde Estudios')){state.activePage='resultados';render()}}
  },true);
}
function studiesPage(){
  const all=state.engagements||[],paged=studyPagination(all),rows=paged.rows;
  const body=all.length?`<div class="table-wrap"><table class="data-table studies-table"><thead><tr><th>Empresa</th><th>Estudio</th><th>Área</th><th>Contacto</th><th>Proceso</th><th>Ciclo de vida</th><th>Actualizado</th><th>Acciones</th></tr></thead><tbody>${rows.map(e=>`<tr><td>${esc(companyById(e.companyId)?.name||'—')}</td><td><b>${esc(e.title)}</b></td><td>${esc(labelFrom('REF_DOMAIN',e.businessAreaId)||'—')}</td><td>${esc(studyContactNames(e))}</td><td>${esc(e.answers?.DF011||'Pendiente')}</td><td>${statusBadge(engagementStatus(e))}</td><td>${fmtDate(e.updatedAt)}</td><td>${studyActionMenu(e)}</td></tr>`).join('')}</tbody></table></div>
    <div class="table-foot studies-table-foot"><span>Mostrando ${rows.length} de ${all.length} estudios</span>${paged.totalPages>1?`<nav class="crm-pagination studies-pagination" aria-label="Páginas de estudios"><button type="button" data-study-page="${paged.page-1}" ${paged.page<=1?'disabled':''} aria-label="Página anterior">‹</button>${Array.from({length:paged.totalPages},(_,i)=>i+1).map(n=>`<button type="button" class="${n===paged.page?'active':''}" data-study-page="${n}" aria-current="${n===paged.page?'page':'false'}">${n}</button>`).join('')}<button type="button" data-study-page="${paged.page+1}" ${paged.page>=paged.totalPages?'disabled':''} aria-label="Página siguiente">›</button></nav>`:''}</div>`
    :'<div class="empty"><h2>No hay estudios</h2><p>Crea uno desde un contacto para mantener trazabilidad de la relación.</p></div>';
  return `<span class="studies-screen-marker" hidden></span>`+pageTop('Estudios','Biblioteca histórica de engagements. Un contacto puede tener varios estudios y proyectos.',`<button class="btn btn-primary" id="newStudy">Nuevo estudio</button>`)+section('Histórico',`${all.length} estudio(s) guardados en este navegador.`,body);
}
// [AUNEA-FE-PAGE-STUDIES-010] END

// [AUNEA-FE-PAGE-HOME-010] START — CRM Inicio
// PURPOSE: Render the CRM landing page without introducing its own business rules.
// SOURCE: CRM shell baseline; DEC-050/051/066; explicit user closure 2026-09-22.
// INPUTS: CRM/Engagement/Project collection counts and current Engagement context.
// OUTPUTS: Inicio page markup only.
// SIDE_EFFECTS: none; existing navigation handlers own all actions.
// CHANGE_RISK: CRITICAL once FROZEN.
function homePage(){
  const active=currentEng();
  return `<span class="home-screen-marker" hidden></span>`+pageTop('Cockpit de consultoría','Punto de entrada limpio a CRM, estudios y diagnóstico. No se cargan datos ficticios automáticamente.',`<button class="btn btn-primary" id="newStudy">+ Nuevo estudio</button>`) + `<div class="hero-actions"><button class="hero-action primary" id="homeNewContact"><b>Nuevo contacto</b><p>Registra persona + empresa y conserva la relación a lo largo del tiempo.</p><span class="arrow">→</span></button><button class="hero-action" data-page="estudios"><b>Abrir estudios</b><p>Consulta diagnósticos históricos y continúa desde el punto guardado.</p><span class="arrow">→</span></button><button class="hero-action" data-page="diagnostico"><b>${active?'Retomar contexto activo':'Continuar diagnóstico'}</b><p>${active?'Retoma '+esc(active.title)+'. Continúa desde el contexto activo.':'Abre primero un estudio.'}</p><span class="arrow">→</span></button></div><div class="grid g4 section"><div class="card metric"><small>Empresas</small><strong>${state.companies.length}</strong></div><div class="card metric"><small>Contactos</small><strong>${state.contacts.length}</strong></div><div class="card metric"><small>Estudios</small><strong>${state.engagements.length}</strong></div><div class="card metric"><small>Proyectos</small><strong>${state.projects.length}</strong></div></div>`+section('Cómo funciona','El mismo Engagement Record acompaña todo el recorrido.',`<div class="grid g4"><div class="notice"><b>1. Relación</b><br>Empresa → contacto → oportunidad</div><div class="notice"><b>2. Diagnóstico</b><br>Contexto → AS-IS → fricciones → evidencia</div><div class="notice"><b>3. Decisión</b><br>Economics → riesgo → recomendación → escenarios</div><div class="notice"><b>4. Salida</b><br>Quote → entregables → proyecto</div></div>`);
}
// [AUNEA-FE-PAGE-HOME-010] END

// [AUNEA-FE-USER-COPY-150] START — Hide stored technical references only when displaying audit text.
// SOURCE: Diagnostic Master field labels and simulator page titles; code IDs in state and logs never change.
// INPUT: audit message string; OUTPUT: consultant-facing wording. No state mutations.
const AUDIT_PAGE_NAMES=Object.freeze({
  PG01:'Contexto y objetivo',PG02:'Alcance del proceso',PG03:'Demanda, volumen y servicio',
  PG04:'Estado objetivo y restricciones',PG05:'Mapa del proceso',PG06:'Fricciones',
  PG07:'Riesgos',PG08:'Impacto económico',PG09:'Validación y cierre'
});
// FN-940603
function readableAuditMessage(message){
  return String(message||'')
    .replace(/\bDF\d{3}\b/g,id=>(schema?.fields||[]).find(f=>f.Field_ID===id)?.Pregunta_o_etiqueta_ES||'dato del diagnóstico')
    .replace(/\bPG\d{2}\b/g,id=>AUDIT_PAGE_NAMES[id]||'etapa del diagnóstico')
    .replace(/\bS0[1-9]\b/g,id=>(schema?.flow||[]).find(s=>s.Stage_ID===id)?.Stage_ES||'etapa del diagnóstico')
    .replace(/\b(?:I90-\d{2}(?:-\d{2})?|C90-\d{2})\b/g,'pantalla del estudio')
    .replace(/\b(?:RT_[A-Z_]+|OS_[A-Z_]+|BR-[A-Z_]+|DEC-\d+)\b/g,'regla interna del sistema');
}
// [AUNEA-FE-USER-COPY-150] END


const pages={
  inicio:homePage,
  empresas:companiesPage,contactos:contactsPage,interacciones:interactionsPage,oportunidades:opportunitiesPage,
  estudios:studiesPage,
  proyectos:projectsPage,implementacion:implementationPage,
  diagnostico:stagePage,proceso:processPage,
  pasos(){return consultantStepsPage()},fricciones(){return consultantFrictionsPage()},
  riesgos(){return consultantRisksPage()},impacto(){return consultantImpactPage()},
  resultados:resultsPage,recomendacion:recommendationPage,escenarios:scenariosPage,quote:quotePage,
  admin(){const e=currentEng();return pageTop('Admin / Auditoría','Estado del frontend, fuente canónica, persistencia y trazabilidad de cambios.',`<button class="btn" id="checkBackend">Comprobar backend</button><button class="btn btn-danger" id="clearLocal">Limpiar datos locales</button>`) + `<div class="grid g4"><div class="card metric"><small>Frontend</small><strong>v${esc(AUNEA_PRODUCT_VERSION)}</strong><span>${esc(AUNEA_PRODUCT_STATUS)}${auneaBuildLabel()?' · '+esc(auneaBuildLabel()):''}</span></div><div class="card metric"><small>Diagnostic Master</small><strong>100</strong><span>campos canónicos</span></div><div class="card metric"><small>Option sets</small><strong>${Object.keys(schema.option_sets).length}</strong><span>${Object.values(schema.option_sets).reduce((n,s)=>n+(s.options?.length||0),0)} opciones</span></div><div class="card metric"><small>Backend</small><strong>${state.backendOnline?'OK':'—'}</strong><span>${esc(state.backendVersion||'no conectado')}</span></div></div>`+(typeof studySync!=='undefined'?studySync.panel():'')+recoveryCopyPanel()+section('Qué versión estás viendo','El sello cambia en cuanto cambia cualquier módulo del frontend.',`<div class="notice"><b>Sello ${esc(auneaBuildLabel()||'no disponible')}</b><br>Es la huella del código que este navegador está ejecutando ahora mismo, y sale también en el título de la pestaña. Si después de traer cambios el sello es el mismo de antes, el navegador te está sirviendo una copia anterior: recarga forzando con Ctrl+Shift+R. Si cambia, estás viendo código distinto.</div>`)+section('Fuente canónica','La UI no gobierna reglas.',`<div class="notice good"><strong>Modelo de diagnóstico vigente</strong><br>100/100 campos con controles, objetivos, validaciones, ejemplos y trazabilidad de origen y destino.</div>`)+systemGatesSection(e)
    +section('Auditoría local','Últimos cambios en esta sesión.',state.audit.length?state.audit.slice(0,40).map(a=>`<div class="audit-line"><b>${fmtDate(a.ts)}</b> · ${esc(readableAuditMessage(a.message))}</div>`).join(''):'<div class="empty"><p>Sin cambios registrados todavía.</p></div>')}
};

if(typeof document!=='undefined'&&typeof document.addEventListener==='function'&&!document.__auneaContextDelegatedBound){
  document.__auneaContextDelegatedBound=true;
  document.addEventListener('click',ev=>{
    const open=ev.target.closest?.('[data-open-context]');
    if(open){
      ev.preventDefault();ev.stopPropagation();
      const e=state.engagements.find(x=>x.id===open.dataset.openContext)||currentEng();
      if(!e)return;
      state.activeEngagementId=e.id;setPage('diagnostico');return;
    }
    const change=ev.target.closest?.('[data-change-context]');
    if(change){ev.preventDefault();ev.stopPropagation();state.activeEngagementId=null;setPage('estudios');return}
    const clear=ev.target.closest?.('[data-clear-context]');
    if(clear){ev.preventDefault();ev.stopPropagation();state.activeEngagementId=null;setPage('inicio')}
  });
}
// [AUNEA-FE-SHELL-NAV-010] END
// [AUNEA-FE-SCENARIO-SELECTION-628] START — PG14 / Cotización
// SOURCE: DEC-050/055. INPUT: selected position. OUTPUT: stored scenario relation.
// SIDE_EFFECTS: local save with rollback. CHANGE_RISK: HIGH.
// FN-940604
function chooseScenario(index){
  const e=currentEng(),o=currentDiagnosticOutput(e);
  const s=[o?.optimal_scenario,...(e.scenarioResults||[])][index];
  if(!o||!scenarioIsCurrent(e,s)){render();return toast('La alternativa ya no está vigente. Revisa la implantación.');}
  const before=e.selectedScenarioIndex;
  e.selectedScenarioIndex=index;
  if(!saveState('Seleccionar '+scenarioTitle(s,index)))e.selectedScenarioIndex=before;
  render();
}
// [AUNEA-FE-SCENARIO-SELECTION-628] END
