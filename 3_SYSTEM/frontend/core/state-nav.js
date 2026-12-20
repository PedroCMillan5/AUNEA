// [AUNEA-FE-STATE-NAV-834] START — Navegación: raíl, render, cambio de página y retorno a PG10.
// [AUNEA-FE-SHELL-CONTEXT-090] START — Brand stays in rail; existing Engagement owner stays in header.
// Switching/removing/opening a context writes through the existing actions and never duplicates study state.
// FN-940456
function renderRailHead(){
  const brand=document.getElementById('railHead');
  if(brand)brand.innerHTML='<div class="brand"><img class="aunea-brand-logo" src="./assets/brand/Logo.png" alt="AUNEA System"></div>';
  const host=document.getElementById('topbarActiveStudy');if(!host)return;
  const e=currentEng(),c=e?companyById(e.companyId):null;
  if(!e){host.innerHTML='<div class="topbar-no-study">Sin estudio seleccionado</div>';return;}
  host.innerHTML=`<div class="topbar-study">
    <div class="topbar-study-main" title="${esc(c?.name||'Empresa')} · ${esc(e.title||e.processName||'Diagnóstico')}">
      <small>Contexto activo</small>
      <b>${esc(c?.name||'Empresa')}</b>
      <span>${esc(e.title||e.processName||'Diagnóstico')}</span>
    </div>
    <details class="topbar-study-disclosure">
      <summary aria-label="Acciones del estudio activo">Gestionar <span aria-hidden="true">⌄</span></summary>
      <div class="topbar-study-menu">
        <div class="topbar-study-menu-status">${statusBadge(engagementStatus(e))}</div>
        <button type="button" class="btn btn-small btn-primary" data-open-context="${esc(e.id)}">Abrir / Continuar</button>
        <button type="button" class="btn btn-small" data-change-context="1">Cambiar estudio</button>
        <button type="button" class="btn btn-small" data-clear-context="1">Quitar selección</button>
      </div>
    </details>
  </div>`;
}
// [AUNEA-FE-SHELL-CONTEXT-090] END

// FN-940457
function firstForwardSessionBlocker(e,targetId){
  if(!e)return null;
  const flow=stageList(),from=currentStageIndex(),to=flow.findIndex(x=>x.Stage_ID===targetId);
  if(from<0||to<=from||typeof stageAdvanceProblem!=='function')return null;
  // The sidebar must not bypass an invalid earlier stage merely because a later one
  // was prefilled by an import. Backward navigation remains freely available.
  for(let i=from;i<to;i++){
    const issue=stageAdvanceProblem(e,flow[i].Stage_ID);
    if(issue)return {stageId:flow[i].Stage_ID,...issue};
  }
  return null;
}
// FN-940458
function renderNav(){
  const n=document.getElementById('nav');if(!n)return;
  const e=currentEng(),flow=stageList(),active=currentStageIndex();
  const out=[];
  for(const x of contextualNav()){
    if(x[0]==='__STAGES__'||x[0]==='__CLOSURE__'){
      // Keep context and closure in canonical order; AS-IS stages have one shared menu group.
      flow.forEach((s,i)=>{
        if(['S04','S05','S06','S07'].includes(s.Stage_ID))return;
        if((s.Stage_ID==='S09')!==(x[0]==='__CLOSURE__'))return;
        const on=e&&state.activePage==='diagnostico'&&i===active;
        const reviewed=!!e&&typeof completionStageReviewed==='function'&&completionStageReviewed(s,e);
        const available=!!e&&(i<=active||(!firstForwardSessionBlocker(e,s.Stage_ID)&&(reviewed||(s.Stage_ID==='S09'&&((typeof allProcessLayersConfirmed==='function'&&allProcessLayersConfirmed(e))||e.confirmedAsIs)))));
        const locked=!!e&&!available;
        out.push(`<button class="nav-item nav-step ${on?'active':''} ${reviewed?'done':''} ${locked?'locked':''}" data-stage-nav="${s.Stage_ID}" ${locked?'disabled aria-disabled="true"':''}><span class="nav-num">${i+1}</span>${esc(s.Stage_ES)}</button>`);
      });
      continue;
    }
    out.push(x.length===1
      ? `<div class="nav-group">${esc(x[0])}</div>`
      : `<button class="nav-item ${['pasos','fricciones','riesgos','impacto'].includes(x[0])?'asis-private-nav':''} ${state.activePage===x[0]?'active':''}" data-page="${x[0]}"><span class="nav-icon">${x[1]}</span>${esc(x[2])}</button>`);
  }
  n.innerHTML=out.join('');
}
// [AUNEA-FE-PROC-VIEWPORT-052] START — Keep AS-IS viewport through in-place redraws.
// FN-940459
function render(){
  // The approved client-first workspace reuses the current Engagement and existing CRUD modals.
  // Its fullscreen chrome is presentation-only; the read-only #session is unaffected.
  document.body.classList.toggle('mode-process-editor',isProcessEditorWindow());
  const previousCanvas=document.querySelector('.flow-canvas');
  const previousProcessMain=document.querySelector('.client-process-main');
  const previousWorkspace=document.querySelector('[data-process-engagement]');
  const sameProcess=state.activePage==='proceso'&&previousCanvas&&previousWorkspace?.dataset.processEngagement===currentEng()?.id;
  const previousViewport=sameProcess?{
    left:previousCanvas.scrollLeft,
    top:previousCanvas.scrollTop,
    mainTop:previousProcessMain?.scrollTop||0,
    windowX:typeof window!=='undefined'?window.scrollX:0,
    windowY:typeof window!=='undefined'?window.scrollY:0
  }:null;
  const companiesViewport=state.activePage==='empresas';
  document.documentElement.classList.toggle('page-companies',companiesViewport);
  document.body.classList.toggle('page-companies',companiesViewport);
  renderNav();updateHeader();
  const fn=pages[state.activePage]||pages.inicio;
  document.getElementById('content').innerHTML=fn();
  bindCommon();postBind();
  // DEC-074: read-only time projection updates only its own node after render.
  if(typeof bindAsisTemporalBars==='function')bindAsisTemporalBars();
  // Defensive runtime guard: each private AS-IS layer must expose exactly one confirmation bar.
  // This removes any duplicate legacy/runtime insertion without changing the layer model or confirmation state.
  if(typeof dedupeProcessLayerConfirmations==='function')dedupeProcessLayerConfirmations();
  if(typeof watchProcessLayerConfirmations==='function')watchProcessLayerConfirmations();
  if(typeof applyAsisConsoleEditLock==='function')applyAsisConsoleEditLock();
  if(previousViewport){
    // The routed graph is measured/drawn in a requestAnimationFrame by process.js.
    // Restoring before that frame can be clamped to x=0 when Impact replaces the layout.
    const restore=()=>{
      if(state.activePage!=='proceso'||currentEng()?.id!==previousWorkspace.dataset.processEngagement)return;
      const canvas=document.querySelector('.flow-canvas');
      const processMain=document.querySelector('.client-process-main');
      if(canvas){
        canvas.scrollLeft=previousViewport.left;
        canvas.scrollTop=previousViewport.top;
      }
      if(processMain)processMain.scrollTop=previousViewport.mainTop;
      if(typeof window!=='undefined'&&typeof window.scrollTo==='function'&&!isProcessEditorWindow()){
        window.scrollTo(previousViewport.windowX,previousViewport.windowY);
      }
    };
    if(typeof requestAnimationFrame==='function')requestAnimationFrame(()=>requestAnimationFrame(restore));
    else restore();
  }
  // [AUNEA-FE-PROC-VIEWPORT-052] END
  // Republish the client-safe projection on every render. Navigating between stages changes what the
  // client should be seeing but never goes through markDirty, so relying on autosave alone left the
  // shared window frozen on whichever stage it was opened at. The spec is explicit that a manual
  // refresh must not be the pattern of use (90MIN UI SPEC §3.3).
  if(typeof publishSessionSnapshot==='function')publishSessionSnapshot(currentEng());
}
let __auneaProcessLayerConfirmObserver=null;
// FN-940460
function dedupeProcessLayerConfirmations(){
  if(typeof document==='undefined'||!['pasos','fricciones','riesgos','impacto'].includes(state.activePage))return;
  const layer={pasos:'map',fricciones:'frictions',riesgos:'risks',impacto:'impact'}[state.activePage];
  const buttons=[...document.querySelectorAll('[data-confirm-process-layer="'+layer+'"]')];
  buttons.slice(1).forEach(button=>{
    const bar=button.closest('.flow-confirm');
    if(bar)bar.remove();else button.remove();
  });
}
// FN-940461
function watchProcessLayerConfirmations(){
  if(typeof MutationObserver==='undefined'||typeof document==='undefined'||!document.body)return;
  if(__auneaProcessLayerConfirmObserver)__auneaProcessLayerConfirmObserver.disconnect();
  __auneaProcessLayerConfirmObserver=new MutationObserver(()=>dedupeProcessLayerConfirmations());
  __auneaProcessLayerConfirmObserver.observe(document.body,{childList:true,subtree:true});
}
// FN-940462
function setPage(page){
  // All navigation surfaces obey the same AS-IS layer confirmation gate.
  const asisSequence=['pasos','fricciones','riesgos','impacto'];
  const target=asisSequence.indexOf(page),current=asisSequence.indexOf(state.activePage);
  if(target>0){
    const e=currentEng(),conf=e&&(typeof processLayerState==='function'?processLayerState(e):(e.layerConfirmations||{}));
    const keys=['map','frictions','risks','impact'];
    const firstMissing=keys.slice(0,target).find(key=>!conf?.[key]||(typeof processLayerIntegrityIssues==='function'&&processLayerIntegrityIssues(e,key).length)||(key==='map'&&typeof pg05PendingReviewIssues==='function'&&pg05PendingReviewIssues(e).length));
    if(firstMissing){
      const labels={map:'Pasos',frictions:'Fricciones',risks:'Riesgos'};
      if(typeof toast==='function')toast('Confirma '+(labels[firstMissing]||firstMissing)+' antes de avanzar.');
      return;
    }
  }
  if(['diagnostico','proceso','pasos','fricciones','riesgos','impacto','resultados','tobe','comparacion','revision','modoresultados','implementacion','recomendacion','escenarios','quote'].includes(page)&&!currentEng()){toast('Abre o crea un estudio antes.');state.activePage='estudios';render();return}const e=currentEng(),previousPage=state.activePage;if(page==='diagnostico'&&e&&typeof advanceEngagementTo==='function')advanceEngagementTo(e,'Sesión 1','apertura de la primera sesión');if(page==='proceso'&&e&&!['cliente','fricciones','riesgos','impacto'].includes(e.processTab))e.processTab='cliente';if(previousPage==='proceso'&&page!=='proceso')__pg10SourceOrigin=null;state.activePage=page;render()}
// [AUNEA-FE-PG10-SOURCE-RETURN-178] START — UI-only origin for PG10 source consultation.
// Does not mutate Engagement, stage, snapshot, confirmation or persistent navigation.
let __pg10SourceOrigin=null;
// FN-940463
function openPg10Sources(){
  const e=currentEng();if(!e)return;
  __pg10SourceOrigin={
    engagementId:e.id,
    scrollY:typeof window!=='undefined'?window.scrollY:0,
    supportOpen:!!document.querySelector('.pg10-review-support')?.open
  };
  setPage('proceso');
}
// FN-940464
function canReturnToPg10FromAsis(e){
  return !!(e&&__pg10SourceOrigin?.engagementId===e.id);
}
// FN-940465
function returnFromAsisToPg10(){
  const e=currentEng(),origin=__pg10SourceOrigin;
  if(!canReturnToPg10FromAsis(e)){setPage('resultados');return}
  __pg10SourceOrigin=null;
  setPage('resultados');
  const restore=()=>{
    if(state.activePage!=='resultados'||currentEng()?.id!==origin.engagementId)return;
    const section=document.getElementById('pg10-review-section');
    const support=document.querySelector('.pg10-review-support');
    if(support&&origin.supportOpen)support.open=true;
    if(typeof window!=='undefined'&&typeof window.scrollTo==='function'){
      try{window.scrollTo(0,origin.scrollY);return}catch(_e){}
    }
    section?.scrollIntoView?.({block:'start'});
  };
  if(typeof requestAnimationFrame==='function')
    requestAnimationFrame(()=>requestAnimationFrame(restore));
  else restore();
}
// [AUNEA-FE-PG10-SOURCE-RETURN-178] END
// FN-940466
function goToProcessFromStage(){const e=currentEng();if(e){state.returnTo={page:'diagnostico',stageId:e.stageId};e.processTab='cliente'}setPage('proceso')}
// FN-940467
function returnToStage(){const e=currentEng(),rt=state.returnTo;if(e&&rt)e.stageId=rt.stageId;state.returnTo=null;setPage('diagnostico')}
// screenId is the approved reference a screen must reproduce (e.g. "I90-00-01"). It is internal
// traceability shown above the title, exactly as the references do, and carries no business meaning.
// FN-940468
function pageTop(title,subtitle,actions='',screenId=''){return `<div class="page-head"><div><h1>${esc(title)}</h1><p class="subtitle">${subtitle}</p></div><div class="head-actions">${actions}</div></div>`}
// Main column plus persistent inspector, and the sticky action bar. Both come from the reference set:
// every approved screen is built from these two shapes.
// FN-940469
function workspace(main,inspector,opts={}){return `<div class="workspace${opts.wide?' wide-inspector':''}"><div>${main}</div><aside class="inspector">${inspector}</aside></div>`}
// FN-940470
function insCard(title,body,opts={}){return `<div class="ins-card${opts.accent?' accent':''}">${title?`<div class="ins-head"><h3>${opts.icon?`${opts.icon} `:''}${esc(title)}</h3>${opts.action||''}</div>`:''}${body}</div>`}
// FN-940471
function kvRows(rows){
  return `<dl class="kv">${rows.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`}
// FN-940472
function actionBar(left,right){return `<div class="action-bar">${left||''}<div class="ab-right">${right||''}</div></div>`}
// Provenance chip for a value that was reused instead of re-asked (DEC-040/050).
// FN-940473
function prefillChip(source){return source?`<span class="prefill-chip">Prerrellenado desde ${esc(source)}</span>`:''}
// FN-940474
function section(title,sub,body,actions=''){return `<div class="card card-pad section"><div class="section-title"><div><h2>${esc(title)}</h2>${sub?`<p>${sub}</p>`:''}</div><div class="section-actions">${actions}</div></div>${body}</div>`}
// [AUNEA-FE-STATE-NAV-834] END
