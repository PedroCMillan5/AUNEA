// [AUNEA-FE-INTERNAL-AI-PILOT-193] START — PG11 preview of optional backend AI suggestions
// SOURCE: DEC-034/050/052/055; Simulator CANONICAL PG11; REVIEW contract 2026-10-29.
// INPUTS: current confirmed snapshot and official diagnostic; OUTPUTS: DRAFT suggestions.
// SIDE_EFFECTS: external provider only after click, local DRAFT updates only after acceptance.
// CHANGE_RISK: HIGH. Never auto-approve, invent numerical benefits, or alter engine results.
const __auneaPg11ReviewProtocol='PG11_REVIEW_20261111_5'; // Technical backend/UI compatibility; no business owner.
const __auneaAiPreview=new Map();
const __auneaAiFeedback=new Map();
const __auneaAiCompletedSteps=new Map(); // Transient, keyed by confirmed snapshot; no partial approval.
const __auneaAiWorking=new Set();
// [AUNEA-FE-PG11-AI-CANCEL-287] START — cancellable serial IA tasks.
const __auneaAiRuns=new Map();
// [AUNEA-FE-PG11-REAL-PROGRESS-291] START — coverage, never estimated time left.
// FN-940308
function internalAiProgressHtml(e,mode){
  const key=e&&internalAiPilotKey(e),run=__auneaAiRuns.get(key);
  const active=run?.mode===mode;
  const stored=mode==='global'&&typeof tobeGlobalStored==='function'?
    tobeGlobalStored(e,latestTobe(e))?.progress:null;
  const stepIds=mode==='steps'?(latestTobe(e)?.items||[]).map(x=>String(x.sourceStepId)):[];
  const pending=mode==='steps'&&key?internalAiPendingSteps(e,key):null;
  const saved=mode==='steps'?internalAiSavedDraft(e):null;
  const done=mode==='global'?Math.max(0,stored?.focus_done?.length??stored?.completed??0):
    Math.min(stepIds.length,active?(pending?.items?.size||0):
      Math.max(pending?.items?.size||0,saved?.items?.length||0));
  const total=mode==='global'?Math.max(0,stored?.total||run?.total||0):stepIds.length;
  if(!active&&!stored&&mode==='global')return '';
  if(!active&&!done&&mode==='steps')return '';
  const percent=total?Math.min(100,Math.round(done*100/total)):0;
  const detail=active?(run.detail||'Preparando solicitud al proveedor IA…'):
    (mode==='global'&&stored?.failed?'Hay fuentes pendientes de reintento.':
      'Propuestas IA analizadas y guardadas. La cobertura no acredita viabilidad ni aprobación del consultor.');
  return '<div class="pg11-ai-progress" data-pg11-progress="'+mode+'" role="status" aria-live="polite">'+
    '<div class="pg11-ai-progress-top"><strong>'+done+' de '+(total||'—')+
    (mode==='global'?' fuentes analizadas':' actividades analizadas por IA')+'</strong>'+
    '<span>'+percent+' % de cobertura</span></div>'+
    '<div class="pg11-ai-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+percent+
    '" aria-label="Cobertura de análisis IA"><span style="width:'+percent+'%"></span></div>'+
    '<p>'+(active?'<span class="pg11-ai-working-dot" aria-hidden="true"></span>':'')+
    esc(detail)+'</p>'+
    (active?'<small>Tiempo transcurrido: <span data-pg11-elapsed>'+Math.floor((Date.now()-run.startedAt)/1000)+
       ' s</span> · La barra indica cobertura, no tiempo restante.</small>':
       '<small>La barra indica cobertura, no tiempo restante.</small>')+
    '</div>';
}
// FN-940309
function internalAiUpdateProgress(e){
  if(!e||currentEng()?.id!==e.id)return;
  for(const mode of ['global','steps']){
    const node=document.querySelector('[data-pg11-progress="'+mode+'"]');
    const html=internalAiProgressHtml(e,mode);
    if(node){
      if(html){const host=document.createElement('div');host.innerHTML=html;
        if(host.firstElementChild)node.replaceWith(host.firstElementChild);}
      else node.remove();
    }else if(html&&mode==='steps'){
      // Insert without rerendering the editable inspector or losing manual field edits.
      document.getElementById('tobeStepAiProgress')?.insertAdjacentHTML('afterend',html);
    }
  }
}
// [AUNEA-FE-PG11-REAL-PROGRESS-291] END
// FN-940310
function internalAiStart(key,mode){
  const run={controller:new AbortController(),mode,cancelled:false,
    startedAt:Date.now(),detail:'Comprobando servicio IA…',total:0};
  run.timer=setInterval(()=>{
    const current=__auneaAiRuns.get(key);
    if(current!==run){clearInterval(run.timer);return;}
    document.querySelectorAll('[data-pg11-progress="'+mode+'"] [data-pg11-elapsed]')
      .forEach(el=>{el.textContent=Math.floor((Date.now()-run.startedAt)/1000)+' s';});
  },1000);
  __auneaAiRuns.set(key,run);
  __auneaAiWorking.add(key);
  internalAiUpdateProgress(currentEng());
  internalAiSyncButtons(currentEng());
}
// FN-940311
function internalAiCancelled(key,error){
  return __auneaAiRuns.get(key)?.cancelled||error?.name==='AbortError'||error?.message==='PG11_AI_CANCELLED';
}
// FN-940312
function internalAiAssertActive(key){
  if(__auneaAiRuns.get(key)?.cancelled)throw Error('PG11_AI_CANCELLED');
}
// FN-940313
function internalAiFetch(key,url,options={}){
  internalAiAssertActive(key);
  const run=__auneaAiRuns.get(key);
  return fetch(url,{...options,...(run?{signal:run.controller.signal}:{})});
}
// FN-940314
function internalAiStop(key){
  const run=__auneaAiRuns.get(key);
  if(run?.timer)clearInterval(run.timer);
  __auneaAiRuns.delete(key);
  __auneaAiWorking.delete(key);
  internalAiUpdateProgress(currentEng());
  internalAiSyncButtons(currentEng());
}
// FN-940315
function internalAiCancel(e){
  const key=e&&internalAiPilotKey(e),run=__auneaAiRuns.get(key);
  if(!run||run.cancelled)return;
  run.cancelled=true;
  run.controller.abort();
  if(run.mode==='global'){
    __auneaGlobalAiFeedback.set(key,{working:true,type:'info',message:'Cancelando análisis. Los avances guardados se conservan…'});
    internalAiGlobalRefresh(e);
  }else internalAiPilotFeedback(e,'Cancelando análisis. Se conservan las actividades verificadas…');
  internalAiSyncButtons(e);
}
// [AUNEA-FE-PG11-AI-CANCEL-287] END
// [AUNEA-FE-PG11-AI-LOCK-286] START — one active PG11 IA operation per draft.
// PURPOSE: Reflect the existing shared execution guard in every IA trigger;
// keep consultant-owned editors and saved proposals intact during generation.
// FN-940316
function internalAiSyncButtons(e){
  if(!e||currentEng()?.id!==e.id)return;
  const busy=__auneaAiWorking.has(internalAiPilotKey(e));
  const run=__auneaAiRuns.get(internalAiPilotKey(e));
  document.querySelectorAll(
    '#analyzeTobeGlobal, #retryTobeGlobal, #generateTobeAiPilot, '+
    '#regenerateTobeAiPilot, #retryTobeAiReview, '+
    '[data-tobe-generate-selected], [data-tobe-generate-all-remaining]'
  ).forEach(button=>{
    if(busy){
      if(button.dataset.auneaAiWasDisabled===undefined)
        button.dataset.auneaAiWasDisabled=(button.disabled&&button.getAttribute('aria-busy')!=='true')?'1':'0';
      button.disabled=true;
      button.title='Hay un análisis en curso. Finaliza antes de iniciar otro.';
    }else if(button.dataset.auneaAiWasDisabled!==undefined){
      button.disabled=button.dataset.auneaAiWasDisabled==='1';
      delete button.dataset.auneaAiWasDisabled;
      button.removeAttribute('title');
    }
  });
  document.querySelectorAll('[data-aunea-cancel-ai]').forEach(el=>el.remove());
  if(busy&&run){
    const anchor=run.mode==='global'?
      document.querySelector('#tobeGlobalAnalysis .tobe-global-head-actions'):
      (document.querySelector('[data-tobe-generate-selected]')||
       document.getElementById('tobeAiPilotStatus'));
    if(anchor){
      const button=document.createElement('button');
      button.type='button';
      button.className='btn btn-outline';
      button.setAttribute('data-aunea-cancel-ai','');
      button.textContent=run.cancelled?'Cancelando…':'Cancelar análisis';
      button.disabled=run.cancelled;
      if(run.mode==='global')anchor.append(button);
      else anchor.insertAdjacentElement('afterend',button);
    }
  }
}
// [AUNEA-FE-PG11-AI-LOCK-286] END
// [AUNEA-FE-PG11-AI-PROGRESS-281] START — Keep per-step Ollama errors/progress visible outside full audit.
// FN-940317
function internalAiPilotFeedback(e,message,type='info'){
  const key=internalAiPilotKey(e);
  if(key)__auneaAiFeedback.set(key,{message,type});
  const node=document.getElementById('tobeAiPilotStatus');
  if(currentEng()?.id!==e?.id||internalAiPilotKey(e)!==key)return;
  // Keep real per-step progress/errors visible even when the long IA audit is closed.
  const live=document.querySelector('.tobe-ia-guide-summary p');
  if(live)live.textContent=String(message||'');
  const step=document.getElementById('tobeStepAiProgress');
  if(step)step.textContent=String(message||'');
  if(node){if(!String(node.className||'').includes('pg11-ai-panel'))node.className='notice '+(type==='warn'?'warn':'info');const label=document.getElementById('tobeAiProgress');if(label)label.textContent=message;else node.textContent=message}
  internalAiUpdateProgress(e);
  internalAiSyncButtons(e);
}
// [AUNEA-FE-PG11-AI-PROGRESS-281] END
// FN-940318
function internalAiPilotRefreshPanel(e){
  const headline=document.querySelector('.tobe-ia-guide-summary');
  if(headline&&typeof internalAiSavedDraft==='function'){
    const current=internalAiSavedDraft(e),
      partial=!current&&typeof internalAiPendingSteps==='function'?
        internalAiPendingSteps(e,internalAiPilotKey(e)):null,
      total=latestTobe(e)?.items?.length||0,
      existing=partial?.items?.size||0;
    const title=headline.querySelector('strong'),body=headline.querySelector('p');
    if(title)title.textContent=current?'Propuesta IA vigente':
      existing?'Generación IA parcial · '+existing+'/'+total:'Propuesta IA pendiente';
    if(body)body.textContent=current?'Ya puedes revisar y decidir por campo, comprobando bloqueos y condiciones.':
      existing?'Las recomendaciones completadas están guardadas. Continúa con el resto antes de aplicar propuestas.':
      'Genera una propuesta actual para obtener valores IA aplicables.';
  }
  const panel=document.getElementById('tobeAiPilotStatus');
  if(panel)panel.outerHTML=internalAiPilotPanel(e);
  internalAiSyncButtons(e);
  const recommendation=document.getElementById('tobeAiRecommendation');
  if(recommendation&&typeof tobeSelectedItem==='function'&&typeof tobeAiAdviceHtml==='function'){
    const selected=tobeSelectedItem(e,latestTobe(e)),p=latestTobe(e);
    if(selected){
      recommendation.innerHTML=tobeAiAdviceHtml(e,selected,false);
      // A verified checkpoint must be readable immediately, even before global
      // review. Both disclosure layers belong to existing inspector components.
      const sid=String(selected.sourceStepId||''),
        currentForStep=typeof internalAiSavedDraft==='function'&&
          internalAiSavedDraft(e)?.items?.some(x=>String(x.source_step_id)===sid),
        partialForStep=typeof internalAiPendingSteps==='function'&&
          internalAiPendingSteps(e,internalAiPilotKey(e))?.items?.has(sid);
      if((currentForStep||partialForStep)&&
         !(typeof tobeHumanReviewRecord==='function'&&
           tobeHumanReviewRecord(e,p)?.decisions?.[sid]?.status)){
        const detail=document.querySelector('#tobeStepAdvice > details');
        if(detail)detail.open=true;
      }
      // Update only read-only suggestions; never replace consultant controls
      // while Ollama is working and the user may be editing a textarea.
      const inspector=document.getElementById('tobeInspector');
      if(inspector&&!selected.isAddition&&typeof tobeAiInlineHint==='function'){
        inspector.querySelectorAll('[data-tobe-row-key]').forEach(row=>{
          const key=row.getAttribute('data-tobe-row-key'),
            slot=row.querySelector('.tobe-ai-inline'),
            hint=tobeAiInlineHint(e,p,selected,key);
          if(slot&&hint)slot.outerHTML=hint;
          const controls=row.querySelector('.tobe-ai-row-actions');
          if(controls&&typeof tobeAiRowActions==='function')
            controls.outerHTML=tobeAiRowActions(e,p,selected,key);
        });
        const trigger=inspector.querySelector('[data-tobe-generate-selected]');
        if(trigger)trigger.textContent=internalAiSavedDraft(e)?
          'Regenerar IA de esta actividad':'Analizar solo esta actividad con IA';
        const conditions=inspector.querySelector('.tobe-ai-operational-context');
        if(conditions&&typeof tobeAiOperationalContextHtml==='function')
          conditions.outerHTML=tobeAiOperationalContextHtml(e,selected);
        const current=internalAiSavedDraft(e);
        if(current?.items?.some(x=>String(x.source_step_id)===String(selected.sourceStepId))&&
           !inspector.querySelector('.tobe-human-review-shell')&&
           typeof tobeHumanReviewHtml==='function'){
          const advice=inspector.querySelector('#tobeStepAdvice > details');
          if(advice)advice.insertAdjacentHTML('beforeend',
            '<details class="tobe-human-review-shell" open>'+
            '<summary>Decisión sobre la propuesta IA · Pendiente de decisión</summary>'+
            tobeHumanReviewHtml(e,selected,false)+'</details>');
        }
      }
    }
  }
}
// [AUNEA-FE-INTERNAL-AI-PILOT-193] END
