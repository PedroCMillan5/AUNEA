// [AUNEA-FE-PAGE-PROJECTS-010] START — Delivery and learning surface
// PURPOSE: Operate Project-owned actuals/outcomes and review backend specifications before handoff.
// SOURCE: DEC-023/025/054/055; Architecture Contract v1.3 P06/SPEC.
// INPUTS: linked Project sources and SolutionSpecification backend response.
// OUTPUTS: Spanish project forms, historical references, specification review and measured comparisons.
// SIDE_EFFECTS: DOM, audit, optional specification endpoint; never recalculates diagnostic engines.
// CHANGE_RISK: HIGH.
function projectsPage(){
  return pageTop('Proyectos','Ejecución y resultados reales vinculados al estudio y a la decisión aprobada.')+(state.projects.length?state.projects.map(p=>{
    const src=projectSource(p),r=src.review;
    const actuals=(p.actuals||[]).map(a=>auneaUiTableRow([a.phase,a.hours??'—',a.costEur??'—',a.evidence],[],[1,2])).join('');
    const outcomes=projectLearning(p).map(o=>auneaUiTableRow([PROJECT_OUTCOME_FIELDS.find(f=>f[0]===o.field)?.[1]||o.field,o.estimate??'No disponible',o.value,o.delta??'No disponible',o.unit,o.period,o.evidence],[],[1,2,3])).join('');
    return auneaUiLegacySection(esc(p.name),`${esc(companyById(p.companyId)?.name||'Empresa no disponible')} · ${esc(p.status)}`,`<p><b>Área:</b> ${esc(labelFrom('REF_DOMAIN',p.businessAreaId)||'—')}</p><p>Contactos: ${esc((p.contactIds||[]).map(contactById).filter(Boolean).map(contactFullName).join(', ')||'Sin contactos vinculados')}</p><p>Estudio: ${esc(src.engagement?.title||'No disponible')} · Escenario: ${esc(r?.sources.scenario.scenario_name||'Referencia histórica pendiente')} · TO-BE: ${p.tobeRef?.version??'—'} · Especificación: ${p.solutionSpecificationRef?.version??'—'}</p><button class="btn" data-open-eng="${attr(p.engagementId)}" data-open-eng-page="resultados">Abrir estudio origen</button><button class="btn" data-project-actual="${attr(p.id)}">Registrar ejecución real</button><button class="btn" data-project-outcome="${attr(p.id)}">Registrar resultado medido</button><h3>Ejecución real</h3>${auneaUiDataTable(['Fase','Horas','Coste EUR','Evidencia'],actuals,{emptyHtml:'<tr><td colspan="4">Sin registros reales todavía.</td></tr>',numericColumns:[1,2]})}<h3>Estimado frente a real</h3><p>La diferencia exige una estimación anual equivalente del escenario aprobado. Las horas recuperables y las pérdidas evitables son reducciones. El coste actual de herramientas es una referencia de partida.</p>${auneaUiDataTable(['Medición','Estimado','Real','Diferencia','Unidad','Periodo','Evidencia'],outcomes,{emptyHtml:'<tr><td colspan="7">Sin mediciones. No se generan valores por defecto.</td></tr>',numericColumns:[1,2,3]})}`);
  }).join(''):auneaEmptyState('Aún no hay proyectos','Registra la decisión de implementación desde Trabajo interno después de presentar los resultados.'));
}
function projectActualModal(projectId){auneaUiOpenModal('Registrar ejecución real',`<div class="form-grid"><div class="field"><label>Fase realizada</label><input id="actualPhase"></div><div class="field"><label>Horas reales</label><input type="number" min="0" step="any" id="actualHours"></div><div class="field"><label>Coste real (EUR)</label><input type="number" min="0" step="any" id="actualCost"></div><div class="field full"><label>Evidencia / referencia</label><textarea id="actualEvidence"></textarea></div></div>`,()=>{const val=k=>document.getElementById(k).value,r=addProjectActual(projectId,{phase:val('actualPhase'),hours:val('actualHours'),cost:val('actualCost'),evidence:val('actualEvidence')});if(!r.ok)return toast(r.error);auneaUiCloseModal();render()})}
function projectOutcomeModal(projectId){auneaUiOpenModal('Registrar resultado medido',`<div class="form-grid"><div class="field full"><label>Medición existente en el escenario</label>${auneaUiNamedSelect('Medición existente en el escenario','outcomeField',PROJECT_OUTCOME_FIELDS.map(f=>({value:f[0],label:`${f[1]} (${f[2]})`})),PROJECT_OUTCOME_FIELDS[0]?.[0]||'')}</div><div class="field"><label>Valor anual medido</label><input type="number" min="0" step="any" id="outcomeValue"></div><div class="field"><label>Periodo de medición</label><input id="outcomePeriod" placeholder="Ej. septiembre 2026 – agosto 2027"></div><div class="field full"><label>Evidencia / fuente de la medición</label><textarea id="outcomeEvidence"></textarea></div></div>`,()=>{const val=k=>document.getElementById(k).value,r=addProjectOutcome(projectId,{field:val('outcomeField'),value:val('outcomeValue'),period:val('outcomePeriod'),evidence:val('outcomeEvidence')});if(!r.ok)return toast(r.error);auneaUiCloseModal();render()})}
function currentSpecification(e){const review=approvedOutputReview(e);return [...(e?.solutionSpecifications||[])].reverse().find(s=>s.sourceReviewId===review?.id)||null}
async function generateProjectSpecification(e,targetPlatform=''){
  const review=approvedOutputReview(e);if(!review)return toast('Aprueba primero los resultados de esta versión.');
  try{
    await requestProjectSpecification(e,review,targetPlatform);
    render();
  }catch(err){toast('No se pudo generar la especificación: '+err.message)}
}
function advanceSpecification(e){const s=currentSpecification(e);if(!specificationMatchesReview(e,s,approvedOutputReview(e))||s.data.status==='BLOCKED_SCENARIO')return false;const next={DRAFT:'REVIEWED',REVIEWED:'APPROVED_FOR_CLIENT'}[s.status];if(!next)return false;s.status=next;s.reviewedAt=now();markDirty('Revisión humana de especificación: '+next);return true}
function implementationPage(){
  const e=currentEng(),review=approvedOutputReview(e),s=currentSpecification(e),ready=projectDecisionReadiness(e),labels={DRAFT:'Borrador',REVIEWED:'Revisado',APPROVED_FOR_CLIENT:'Aprobado para cliente',PUBLISHED:'Publicado'};
  // Una página con puerta dice por qué está cerrada dentro de la superficie, como hace Modo
  // Resultados. Dejarla en blanco con el motivo escondido en el subtítulo parecía un fallo.
  if(!review)return pageTop('Decisión e implementación',
    trabajoInternoFaltaTexto(e)||'Aprueba los resultados antes de preparar la implementación.',
    trabajoInternoFaltaBoton(e)||'<button class="btn" data-page="revision">Revisión humana</button>')
    +auneaEmptyState('Falta aprobar los resultados',
      'El proyecto nace de una decisión sobre resultados aprobados. Aprueba la revisión humana de esta versión y vuelve aquí para generar la especificación y registrar la decisión.');
  const actions=`<button class="btn" data-page="modoresultados">Presentar resultados</button>${ready.ok?'<button class="btn btn-primary" id="decideImplementation">Registrar decisión de implementar y crear proyecto en preparación</button>':''}`;
  return pageTop('Decisión e implementación','El proyecto referencia el escenario, el TO-BE y la especificación aprobados.',actions)+auneaUiLegacySection('Especificación de solución','El proyecto comienza en preparación. Aprobar la especificación para el cliente no autoriza el precio ni certifica que esté lista para construir.',`${auneaUiStructureStart('field',{className:'field'})}<label>Plataforma de implementación acordada (opcional)</label><input id="specPlatform">${auneaUiStructureEnd('field')}<button class="btn" id="generateSpecification">Generar versión de especificación</button>${s?`<h3>Versión ${s.version} · ${labels[s.status]}</h3><p>${s.data.status==='BLOCKED_NOT_SYSTEM'?'El escenario no requiere una implementación System. Se conserva la referencia del backend.':s.data.status==='READY_FOR_BUILD'?'Preparación técnica completa.':s.data.status==='BLOCKED_SCENARIO'?'Escenario bloqueado por el backend.':'Existen datos de implementación pendientes; no está lista para construir.'}</p><p>${esc(s.data.objective||'')}</p><p>Requisitos pendientes: ${(s.data.missing_information||[]).length}. Revisa el documento completo antes de aprobar.</p><button class="btn" id="downloadSpecification">Descargar especificación completa</button>${['DRAFT','REVIEWED'].includes(s.status)&&s.data.status!=='BLOCKED_SCENARIO'?`<button class="btn" id="approveSpecification">${s.status==='DRAFT'?'Marcar especificación revisada':'Aprobar especificación para cliente'}</button>`:''}`:'<p>No hay especificación generada.</p>'}`)+systemBuildPanelHtml(e)+(!ready.ok?`<div class="notice">${esc(ready.error)}</div>`:'');
}
// [AUNEA-FE-SYSBUILD-PANEL-711] START — S6 · El plan de ingeniería, presentado en la página de decisión
// PURPOSE: Enseñar lo que devuelve el System Builder sin reinterpretarlo: su estado, sus
//          decisiones de componente y sus tareas por fases.
// SOURCE: system_builder.py 79-97; system_builder_models.py BuildTask/SystemBuildPlan.
// INPUTS: estudio activo. OUTPUTS: HTML del panel. SIDE_EFFECTS: ninguno. CHANGE_RISK: LOW.
const SYSBUILD_FASES={DESIGN:'Diseñar',BUILD:'Construir',INTEGRATE:'Integrar',
  TEST:'Probar',DEPLOY:'Desplegar',HANDOVER:'Traspasar'};
const SYSBUILD_DECISION={REUSE_CANDIDATE:'reutilizar',ADAPT_CANDIDATE:'adaptar',CREATE_NEW:'crear nuevo'};

function systemBuildStatusHtml(plan){
  // El estado lo decide el motor, no la pantalla. Aquí sólo se traduce.
  if(plan.status==='BLOCKED_NOT_SYSTEM')return '<div class="notice warn">El escenario seleccionado no es una implementación de sistema. El generador ha producido igualmente el detalle de abajo, pero no es el plan de este estudio y no debe entregarse a ingeniería.</div>';
  if(plan.status==='DRAFT_SPEC_NOT_READY')return '<div class="notice warn">La especificación todavía no está lista para construir, así que el plan es provisional. Falta por confirmar:</div>'
    +specificationGapsHtml(plan.__gaps||[]);
  return '<div class="notice good">Plan listo para ingeniería.</div>';
}

function specificationGapsHtml(pendientes){
  const lista=pendientes.map(x=>engineRationaleEs('specification',x)).filter(Boolean);
  if(!lista.length)return '';
  return `<ul class="field-help">${lista.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;
}

function systemBuildTasksHtml(tareas){
  if(!tareas.length)return '';
  const porFase=Object.keys(SYSBUILD_FASES).map(f=>[f,tareas.filter(t=>t.phase===f)]).filter(([,t])=>t.length);
  return porFase.map(([f,t])=>`<h4>${esc(SYSBUILD_FASES[f])} · ${t.length}</h4>`
    +t.map(x=>`<div class="audit-line"><b>${esc(x.title||'')}</b>${x.status==='BLOCKED'?' · bloqueada':''}<br><small>${esc(x.description||'')}</small></div>`).join('')).join('');
}

function systemBuildPanelHtml(e){
  const spec=currentSpecification(e);
  if(!spec)return '';
  const guardado=typeof systemBuildPlanForSpec==='function'?systemBuildPlanForSpec(e):null;
  const acciones=`<button class="btn" id="generateBuildPlan">${guardado?'Volver a generar el plan de ingeniería':'Generar plan de ingeniería'}</button>`
    +(guardado&&!guardado.stale&&guardado.data?.status==='READY_FOR_ENGINEERING'
      ?'<button class="btn" id="downloadBuildPackage">Descargar el paquete completo</button>':'');
  let cuerpo;
  if(!guardado)cuerpo='<div class="notice">Sin generar. El backend convierte esta especificación en decisiones de componente, tareas por fases, un prompt de construcción, un runbook y ficheros de andamiaje.</div>';
  else{
    const plan={...guardado.data,__gaps:normalizeArray(spec.data?.missing_information)},
      dec=plan.component_decisions||[],tareas=plan.tasks||[];
    const recuento=Object.entries(SYSBUILD_DECISION)
      .map(([k,v])=>[v,dec.filter(d=>d.decision===k).length]).filter(([,n])=>n>0)
      .map(([v,n])=>`${n} a ${v}`).join(' · ');
    cuerpo=(guardado.stale?`<div class="notice warn">Este plan se generó con la versión ${esc(String(guardado.specificationVersion))} de la especificación y ya no es la vigente. Vuelve a generarlo.</div>`:'')
      +systemBuildStatusHtml(plan)
      +`<p><b>Plataforma:</b> ${esc(plan.target_platform||'no acordada')} · <b>Componentes:</b> ${esc(recuento||'ninguno')} · <b>Tareas:</b> ${esc(String(tareas.length))} · <b>Pruebas de aceptación:</b> ${esc(String((plan.acceptance_test_ids||[]).length))}</p>`
      +((plan.implementation_constraints||[]).length?`<p><b>Restricciones:</b> ${esc(plan.implementation_constraints.join(' · '))}</p>`:'')
      +systemBuildTasksHtml(tareas);
  }
  return auneaUiLegacySection('Plan de ingeniería','Lo que se le entrega a quien construya la solución. Lo calcula el backend a partir de la especificación.',cuerpo,acciones);
}

async function generateSystemBuildPlan(e){
  try{
    const r=await requestSystemBuildPlan(e);
    if(!r.ok)return toast(r.error);
    saveState('Plan de ingeniería generado');render();
    toast('Plan de ingeniería generado.');
  }catch(err){toast(String(err.message||err));}
}

function downloadSystemBuildPackage(e){
  requestSystemBuildPackage(e).then(r=>{
    if(!r.ok)return toast(r.error);
    const url=URL.createObjectURL(new Blob([JSON.stringify(r.package,null,2)],{type:'application/json'})),
      a=document.createElement('a');
    a.href=url;a.download=`AUNEA_PaqueteConstruccion_${r.package.package_id||'plan'}.json`;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),500);
    toast('Paquete descargado.');
  }).catch(err=>toast(String(err.message||err)));
}
// [AUNEA-FE-SYSBUILD-PANEL-711] END

function downloadProjectSpecification(e){const s=currentSpecification(e);if(!s)return;const url=URL.createObjectURL(new Blob([JSON.stringify(s.data,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=`AUNEA_Especificacion_v${s.version}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),500)}
function bindProjectPages(){
  const by=id=>document.getElementById(id),e=currentEng();
  document.querySelectorAll('[data-project-actual]').forEach(b=>b.onclick=()=>projectActualModal(b.dataset.projectActual));document.querySelectorAll('[data-project-outcome]').forEach(b=>b.onclick=()=>projectOutcomeModal(b.dataset.projectOutcome));
  if(by('generateSpecification'))by('generateSpecification').onclick=()=>generateProjectSpecification(e,by('specPlatform').value.trim());
  if(by('approveSpecification'))by('approveSpecification').onclick=()=>{if(advanceSpecification(e))render()};
  if(by('downloadSpecification'))by('downloadSpecification').onclick=()=>downloadProjectSpecification(e);
  if(by('decideImplementation'))by('decideImplementation').onclick=createProjectFromEngagement;
  if(by('generateBuildPlan'))by('generateBuildPlan').onclick=()=>generateSystemBuildPlan(e);
  if(by('downloadBuildPackage'))by('downloadBuildPackage').onclick=()=>downloadSystemBuildPackage(e);
}
// [AUNEA-FE-PAGE-PROJECTS-010] END
