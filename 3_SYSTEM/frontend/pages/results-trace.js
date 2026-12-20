// [AUNEA-FE-RESULTS-TRACE-849] START — Traza de decisiones de los motores, navegación del mapa y revisión de salidas.

// [AUNEA-FE-RESULT-GATE-TRACE-151] START — Display the reviewed technical inputs that produced PG10
// SOURCE: DEC-034/041/052/053 and the existing ENGINE_GATE_CONTRACT, snapshot and consultant audit.
// OUTPUT: read-only provenance; not a new diagnostic question or a second rules engine.
// FN-940682
function diagnosisEngineDecisionTraceHtml(e){
  const snap=typeof confirmedSnapshot==='function'?confirmedSnapshot(e):null;
  const review=e?.engineGateReview;
  const contracts=typeof ENGINE_GATE_CONTRACT!=='undefined'?ENGINE_GATE_CONTRACT:[];
  if(!snap||!review||review.snapshotVersion!==snap.version)return auneaNoticeMessage('warn','Las decisiones técnicas de este diagnóstico requieren revisión para el AS-IS vigente.');
  const decisions=review.decisions||{};
  const rows=contracts.map(c=>{
    const v=decisions[c.key],actual=e?.engineGates?.[c.key];
    if(!v||v.answer!==actual||!['YES','NO'].includes(actual))return '';
    const title=typeof ENGINE_GATE_GUIDE!=='undefined'?ENGINE_GATE_GUIDE[c.key]?.title:c.label;
    const basis=v.basis==='CONSULTANT_ASSERTION'
      ?'Criterio del consultor; la captura no acredita por sí sola esta conclusión'
      :v.basis==='PROPOSAL'
        ?(v.answer===v.suggestion?'Propuesta de AUNEA aceptada por el consultor; su evidencia conserva las limitaciones declaradas':'Decisión del consultor distinta de la propuesta de AUNEA; contrastar su fundamento')
        :'Decisión del consultor apoyada en información contextual del AS-IS, no necesariamente acreditada';
    return '<div class="result-item"><b>'+esc(title||c.label)+'</b><p>Respuesta utilizada: '+(actual==='YES'?'Sí':'No')+' · '+esc(basis)+'</p></div>';
  }).filter(Boolean);
  return rows.length===contracts.length&&contracts.length===5
    ?'<p>Estas son las cinco respuestas técnicas utilizadas por el backend, vinculadas al AS-IS confirmado v'+esc(snap.version)+'. Son decisiones internas; no sustituyen las evidencias del cliente.</p><div class="result-list">'+rows.join('')+'</div>'
    :auneaNoticeMessage('warn','Falta la trazabilidad completa de las decisiones técnicas. Revisa las cinco respuestas antes de continuar.');
}
// [AUNEA-FE-RESULT-GATE-TRACE-151] END

// FN-940683
function num(x){return Number(x||0).toLocaleString('es-ES',{maximumFractionDigits:1})}
// FN-940684
function eur(x){return Number(x||0).toLocaleString('es-ES',{style:'currency',currency:'EUR',maximumFractionDigits:0})}
// __AUNEA_RESULTS_OFFICIAL_PAGES_MODULE__
// [AUNEA-FE-PG10-MAP-NAV-160] START — Read-only map nodes open source-bound diagnostic point details.
// SOURCE: Simulator CANONICAL PG10; DEC-050/065. No mutations to the confirmed AS-IS.
// FN-940685
function bindDiagnosticMapPointNavigation(){
  if(state.activePage!=='resultados'||typeof document==='undefined')return;
  // Single interaction owner for both map nodes and source-linked evidence anchors.
  function focusDiagnosticEvidence(target){
    document.querySelectorAll('.asis-opportunity-point.is-selected').forEach(x=>x.classList.remove('is-selected'));
    document.querySelectorAll('.asis-opportunity-point .asis-point-review').forEach(x=>{x.open=false;});
    const parent=target.closest?.('.pg10-critical-points');
    if(parent)parent.open=true;
    target.classList.add('is-selected');
    const details=target.querySelector('.asis-point-review');
    if(details)details.open=true;
    target.scrollIntoView?.({block:'start',behavior:'smooth'});
  }
  document.querySelectorAll('.process-graph-readonly [data-graph-node]').forEach(node=>{
    const id=String(node.dataset.graphNode||'');
    const target=document.getElementById('asis-source-step-'+id);
    if(!target)return; // Boundaries and steps without an analysis card are not actionable.
    const heading=target.querySelector('.asis-opportunity-head>b')?.textContent||'paso del proceso';
    const open=()=>focusDiagnosticEvidence(target);
    node.setAttribute('role','button');
    node.setAttribute('tabindex','0');
    node.setAttribute('aria-label','Consultar análisis: '+heading);
    node.setAttribute('title','Consultar las evidencias y relaciones de este paso');
    node.classList.add('diagnosis-map-selectable');
    node.addEventListener('click',open);
    node.addEventListener('keydown',event=>{
      if(event.key==='Enter'||event.key===' '){event.preventDefault();open();}
    });
  });
  // A shared friction can name a different time owner. Following that link opens
  // the existing owner's diagnostic card, never an editor or a second data record.
  document.querySelectorAll('.asis-point-review a[href^="#asis-source-step-"], .diagnosis-finding a[href^="#asis-source-step-"], .pg10-conclusion-source[href^="#asis-source-step-"], .pg10-time-source[href^="#asis-source-step-"]').forEach(link=>{
    link.addEventListener('click',event=>{
      const href=link.getAttribute('href')||'';
      const dest=document.getElementById(href.slice(1));
      if(!dest)return;
      event.preventDefault();
      focusDiagnosticEvidence(dest);
    });
  });
  // Manual expansion uses the same one-step-at-a-time rule; source details remain read-only.
  document.querySelectorAll('.asis-opportunity-point .asis-point-review').forEach(details=>{
    details.addEventListener('toggle',()=>{
      if(!details.open)return;
      document.querySelectorAll('.asis-opportunity-point .asis-point-review').forEach(other=>{
        if(other!==details)other.open=false;
      });
    });
  });
}
// [AUNEA-FE-PG10-MAP-NAV-160] END

// __AUNEA_INTERNAL_WORK_EVENTS_MODULE__
// FN-940686
function outputReviewPage(){
  const e=currentEng(),r=currentOutputReview(e),sources=reviewSources(e);
  const last=[...(e?.outputReviews||[])].reverse().find(x=>x.authorizedView&&x.approval);
  const history=last?`<details class="card card-pad"><summary>Consultar revisión autorizada v${esc(last.version)} · Solo lectura</summary>
    <p>Esta copia conserva lo aprobado. Consultarla no publica resultados ni cambia la alternativa seleccionada.</p>
    ${resultsModePage(last.publishedView||{...last.authorizedView,publishedAt:last.approvedAt},true)}</details>`:'';
  if(!sources)return pageTop('Revisión humana',
    trabajoInternoFaltaTexto(e)||'Aprueba el TO-BE de la versión vigente antes de revisar resultados.',
    trabajoInternoFaltaBoton(e))+history;
  const priceReady=reviewPriceAuthorized({sources,includePrice:true});
  const priceControl=priceReady
    ?'<label><input type="checkbox" id="authorizeResultsPrice"> Autorizar el precio en la vista cliente y el PDF</label>'
    :'<p>Precio oculto hasta que la cotización esté lista.</p>';
  const labels={DRAFT:'Borrador',REVIEWED:'Revisado',APPROVED_FOR_CLIENT:'Aprobado para cliente',PUBLISHED:'Publicado'};
  const actions=!r?'<button class="btn btn-primary" id="createOutputReview">Crear revisión</button>':
    ['DRAFT','REVIEWED'].includes(r.status)?
      `<button class="btn btn-primary" id="advanceOutputReview" data-review-id="${attr(r.id)}">${r.status==='DRAFT'?'Marcar como revisado':'Aprobar resultados para cliente'}</button>`:
      '<button class="btn" id="renewOutputReview">Nueva revisión</button>'+
      (buildResultsProjection(e)?'<button class="btn btn-primary" data-page="modoresultados">Presentar resultados</button>':'');
  const notice=r?.approval?(buildResultsProjection(e)?
    `<p>Revisión v${esc(r.version)} · ${reviewPriceAuthorized(r)?'Precio autorizado':'Precio oculto'} en Sesión 2 y PDF.</p>`:
    '<p class="notice warn">Los resultados ya no coinciden con la aprobación. Crea una nueva revisión antes de compartirlos.</p>'):'';
  return pageTop('Revisión humana',r?`Versión ${r.version} · ${labels[r.status]}`:'Revisión pendiente',actions)+auneaUiLegacySection('Fuentes de la devolución',`AS-IS v${sources.snapshotVersion} · TO-BE v${sources.tobeVersion}. Cambiar las fuentes exige una nueva revisión.`,scenarioBody(sources.scenario))+auneaUiLegacySection('Contenido que se aprueba','Revisa hallazgos, riesgos, impacto, recomendación y escenario antes de autorizar su presentación.',`<button class="btn" data-page="resultados">Revisar diagnóstico</button><button class="btn" data-page="comparacion">Revisar comparación</button><button class="btn" data-page="escenarios">Revisar escenarios</button>${r?.status==='REVIEWED'?priceControl:''}`)+notice+history;
}
// [AUNEA-FE-RESULTS-TRACE-849] END
