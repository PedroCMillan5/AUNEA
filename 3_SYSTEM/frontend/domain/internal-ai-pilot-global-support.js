// [AUNEA-FE-INTERNAL-AI-PILOT-GLOBAL-SUPPORT-814] START — Apoyo de la IA global del TO-BE: avisos, fusión, resumen y llamadas al backend.
// [AUNEA-FE-PG11-GLOBAL-AI-285] START — independent process-wide inference.
// Uses the same verified local provider and versioned TO-BE owner as activity IA;
// Explicit restart clears the current global brief before inference, even if Ollama fails.
// Never runs automatically, edits fields or approves any AI recommendation.
const __auneaGlobalAiFeedback=new Map();
// FN-940272
function internalAiGlobalWorking(e){
  const key=internalAiPilotKey(e);return !!key&&__auneaAiWorking.has(key)&&__auneaGlobalAiFeedback.get(key)?.working===true;
}
// FN-940273
function internalAiGlobalMessage(e){
  const key=internalAiPilotKey(e);return key?__auneaGlobalAiFeedback.get(key)||null:null;
}
// FN-940274
function internalAiGlobalRefresh(e){
  if(!e||currentEng()?.id!==e.id)return;
  const target=document.getElementById('tobeGlobalAnalysis');
  if(target&&typeof tobeGlobalOverviewHtml==='function')
    target.outerHTML=tobeGlobalOverviewHtml(currentEng(),latestTobe(currentEng()));
  // Rebuild only the read-only opportunity workbench, not the consultant's
  // input controls. Current global IA sources are grouped by confirmed links;
  // unlinked narrative is never attached to a made-up friction or risk.
  const opportunities=document.getElementById('tobeOpportunityWorkbench');
  if(opportunities&&typeof tobeAlternativesHtml==='function'&&
     typeof tobeSelectedItem==='function'){
    const live=currentEng(),draft=latestTobe(live),
      selected=tobeSelectedItem(live,draft),
      html=tobeAlternativesHtml(live,draft,selected);
    if(html)opportunities.outerHTML=html;
    // Replace the whole outer block, never the inner history: the summary
    // renders the history itself, so swapping only the inner node nested a
    // new copy on every progress tick.
    const sourceSummary=document.querySelector('#tobeStepDesign .tobe-decision-context');
    if(sourceSummary&&typeof tobeDecisionSourceSummaryHtml==='function'){
      const wasOpen=!!sourceSummary.querySelector('.tobe-decision-context-compact')?.open;
      sourceSummary.outerHTML=tobeDecisionSourceSummaryHtml(live,draft,selected);
      const updated=document.querySelector('#tobeStepDesign .tobe-decision-context .tobe-decision-context-compact');
      if(updated)updated.open=wasOpen;
    }
  }
  internalAiUpdateProgress(e);
  internalAiSyncButtons(e);
}
// Source inventory and recommendations belong to one versioned TO-BE DRAFT;
// small Ollama requests are deliberately serial to avoid CPU/RAM saturation.
// FN-940275
function tobeGlobalMerge(items,candidate){
  // Only exact normalized actions are duplicates. Semantic overlap can still
  // represent a distinct intervention: retain it for consultant review.
  const norm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .toLocaleLowerCase('es').replace(/[^a-z0-9]+/g,' ').trim();
  const at=items.findIndex(x=>norm(x.how)===norm(candidate.how));
  if(at<0){items.push(candidate);return true;}
  const main=items[at];
  main.source_refs=[...new Set([...(main.source_refs||[]),
    ...(candidate.source_refs||[])])];
  // Distinct supporting explanations are preserved without duplicating actions.
  if(norm(main.why)!==norm(candidate.why)||
     norm(main.constraints)!==norm(candidate.constraints)){
    if(!(main.related||[]).some(x=>norm(x.how)===norm(candidate.how)&&
       norm(x.why)===norm(candidate.why)&&
       norm(x.constraints)===norm(candidate.constraints)))
      main.related=[...(main.related||[]),candidate];
  }
  return false;
}
// FN-940276
function tobeGlobalSummary(items,completed=0,total=0){
  const count=items.length;
  if(count)return 'El análisis de las fuentes confirmadas identifica '+count+
    (count===1?' intervención para revisión del consultor.':
      ' intervenciones para revisión del consultor.');
  if(total>completed)return 'Análisis parcial: aún no hay intervenciones guardadas. '+
    'Quedan '+(total-completed)+' fuentes por completar.';
  return 'No se han identificado intervenciones justificadas en las fuentes revisadas.';
}
// La llamada al backend de la IA global, con sus mensajes de error. Solo depende de la clave del borrador.
// FN-940277
function internalAiGlobalCall(key){
  return async(url,body)=>{
    let response;
    try{
      response=await internalAiFetch(key,state.backendUrl+'/v1/internal-ai/'+url,{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    }catch(error){
      if(internalAiCancelled(key,error))throw error;
      const failed=Error('Se interrumpió la conexión con el backend 8010. '+
        'Comprueba que siga ejecutándose y revisa sus errores y los de Ollama 11434. '+
        'Las fuentes completadas se mantienen guardadas.');
      failed.status=0;failed.network=true;throw failed;
    }
    if(!response.ok){
      const error=await response.json().catch(()=>null);
      const message=response.status===404?
        'El backend 8010 no tiene la ruta de análisis por bloques. Reinicia el backend '+
        'con el código de la rama actual y recarga la página.':
        typeof error?.detail==='string'?error.detail:
        typeof error?.detail?.message==='string'?error.detail.message:'Respuesta IA no válida.';
      const failure=Error('HTTP '+response.status+': '+message);
      failure.status=response.status;throw failure;
    }
    return response.json();
  };
}
// Reintenta una sola vez el mismo lote cuando Ollama devuelve un texto incompleto.
// FN-940278
function internalAiGlobalScopedCall(key,call){
  return async body=>{
    // A valid JSON object can still contain a sentence truncated by Ollama.
    // Retry only that same block, keeping all previously saved results.
    // Exactly one repair request: a smaller JSON payload is less likely
    // to saturate local Ollama while preserving unlimited source batches.
    for(let attempt=0;attempt<2;attempt++){
      internalAiAssertActive(key);
      if(attempt){
        const run=__auneaAiRuns.get(key);
        if(run)run.detail='Reintentando solo este lote con una propuesta breve · intento 2 de 2';
        internalAiGlobalRefresh(currentEng());
      }
      try{return await call('tobe-global',attempt===0?body:
        {...body,retry_incomplete:true,retry_compact:true});}
      catch(error){
        if(attempt===1||error.status!==409||
           !/texto incompleto|objetivo en c[oó]digo/i.test(String(error.message||'')))
          throw error;
      }
    }
  };
}
// [AUNEA-FE-PG11-GLOBAL-AI-285] END
// [AUNEA-FE-INTERNAL-AI-PILOT-GLOBAL-SUPPORT-814] END
