// [AUNEA-FE-INTERNAL-AI-PILOT-GLOBAL-815] START — Análisis global del TO-BE con la IA local.
// FN-940279
async function generateTobeGlobal(e,options={}){
  const resume=options.resume===true,key=internalAiPilotKey(e),p=latestTobe(e);
  if(!key||!tobeEditable(p)||(typeof isClientDisplay==='function'&&isClientDisplay()))
    return toast('Se necesita un TO-BE en borrador, con AS-IS y diagnóstico vigentes.');
  if(__auneaAiWorking.has(key))
    return toast('Hay otro análisis IA en curso. Termina antes de iniciar el global.');
  if(!saveTobeFromDom(e)||!saveState('Conservar borrador antes de IA global'))
    return toast('No se pudo guardar el trabajo actual. No se inició la IA.');
  const liveBefore=currentEng(),draftBefore=latestTobe(liveBefore);
  if(!liveBefore||liveBefore.id!==e.id||!tobeEditable(draftBefore)||
     draftBefore.version!==p.version||internalAiPilotKey(liveBefore)!==key)
    return toast('El borrador o el diagnóstico cambiaron. Revisa el estudio.');
  // Check the backend strategy BEFORE invalidating any saved global proposal.
  // An out-of-date local Uvicorn process must never erase valid draft content.
  internalAiStart(key,'global');
  __auneaGlobalAiFeedback.set(key,{working:true,type:'info',
    phase:resume?'RESUME_PREFLIGHT':'PREFLIGHT',
    message:resume?'Comprobando el borrador antes de reintentar fuentes pendientes…':
      'Comprobando versión del backend antes de preparar el inventario…'});
  internalAiGlobalRefresh(e);
  let processed=0,total=0,failures=[];
  try{
    if(!state.backendOnline&&!(await checkBackend()))
      throw Error('El backend no está conectado.');
    const statusResponse=await internalAiFetch(key,state.backendUrl+'/v1/internal-ai/status',{cache:'no-store'});
    if(!statusResponse.ok)throw Error('No se pudo consultar la disponibilidad de IA.');
    const status=await statusResponse.json();
    if(status.status!=='AVAILABLE'||status.provider!=='ollama')
      throw Error(String(status.reason||'Ollama local no está disponible o autorizado.'));
    if(status.pg11_review_protocol!==__auneaPg11ReviewProtocol)
      throw Error('El backend de PG11 no coincide. Reinicia el backend y actualiza la página.');
    if(status.pg11_global_strategy!=='SCOPED_V2')
      throw Error('El backend 8010 utiliza una versión anterior de la IA global. '+
        'Reinicia el backend actualizado: falta la estrategia por bloques. '+
        'La propuesta anterior no se ha borrado.');
    if(status.pg11_global_recovery!=='COMPACT_2_ATTEMPTS_20261107')
      throw Error('El backend 8010 sigue ejecutando una versión anterior del motor IA. '+
        'Reinícialo después de actualizar Git para activar la recuperación actual. '+
        'Las fuentes y propuestas guardadas se conservan.');
    const source=currentEng(),snap=confirmedSnapshot(source),diagnostic=currentDiagnosticOutput(source),
      payload={engagement:buildBackendPayload(source),diagnostic,
        confirmed_as_is:source.confirmedAsIs===true,snapshot_version:snap.version};
    const call=internalAiGlobalCall(key);
    const callScoped=internalAiGlobalScopedCall(key,call);
    const plan=await call('tobe-global-plan',payload);
    if(plan.engagement_id!==e.id||plan.snapshot_version!==snap.version||
       !plan.input_hash||!Array.isArray(plan.focus)||
       plan.focus.some(x=>!x.source_id||typeof x.source_id!=='string'))
      throw Error('Inventario de oportunidades no corresponde al AS-IS vigente.');
    // Plan exists and is compatible. Only now make the explicit reanalysis
    // durable: all old cards disappear before any call to Ollama.
    const preflightLive=currentEng(),preflightDraft=latestTobe(preflightLive);
    if(!preflightLive||preflightLive.id!==e.id||!tobeEditable(preflightDraft)||
       preflightDraft.version!==p.version||internalAiPilotKey(preflightLive)!==key||
       confirmedSnapshot(preflightLive)?.version!==snap.version||
       currentDiagnosticOutput(preflightLive)?.input_snapshot_hash!==diagnostic.input_snapshot_hash)
      throw Error('El estudio cambió durante la verificación del backend.');
    const previousGlobal=preflightDraft.aiGlobal,previousResult=previousGlobal?.result;
    const canResume=resume&&previousGlobal?.tobeVersion===preflightDraft.version&&
      previousGlobal.sourceSnapshotVersion===snap.version&&
      previousGlobal.diagnosticInputHash===diagnostic.input_snapshot_hash&&
      previousResult?.status==='DRAFT'&&previousResult.engagement_id===e.id&&
      previousResult.snapshot_version===snap.version&&
      previousResult.input_hash===plan.input_hash&&previousResult.complete===false&&
      Array.isArray(previousResult.opportunities)&&
      Array.isArray(previousResult.progress?.focus_done)&&
      plan.focus.some(unit=>!previousResult.progress.focus_done.includes(unit.source_id));
    if(resume&&!canResume)
      throw Error('No hay fuentes pendientes recuperables para este AS-IS y borrador. '+
        'El análisis anterior permanece intacto; revisa su versión o vuelve a analizar.');
    if(!resume){
      delete preflightDraft.aiGlobal;
      markDirty('PG11: iniciar nuevo análisis global por fuentes confirmadas');
      let resetSaved=false;
      try{resetSaved=saveState('Guardar reinicio del análisis global v'+preflightDraft.version);}
      catch(_error){resetSaved=false;}
      if(!resetSaved){
        if(previousGlobal===undefined)delete preflightDraft.aiGlobal;
        else preflightDraft.aiGlobal=previousGlobal;
        throw Error('No se pudo guardar el reinicio del análisis global. Se ha restaurado el borrador previo.');
      }
    }
    total=plan.focus.length;
    if(__auneaAiRuns.get(key))__auneaAiRuns.get(key).total=total;
    const items=resume?JSON.parse(JSON.stringify(previousResult.opportunities)):[],
      validIds=new Set(plan.focus.map(x=>x.source_id)),
      doneSources=resume?[...new Set(previousResult.progress.focus_done)]
        .filter(id=>validIds.has(id)):[],
      sourceBatches=resume?JSON.parse(JSON.stringify(previousResult.progress.source_batches||{})):{};
    processed=resume?doneSources.length:0;
    const verifiedOwner=()=>{
      const live=currentEng(),draft=latestTobe(live),currentSnap=confirmedSnapshot(live);
      if(!live||live.id!==e.id||internalAiPilotKey(live)!==key||
         !tobeEditable(draft)||draft.version!==p.version||
         currentSnap?.version!==snap.version||
         currentDiagnosticOutput(live)?.input_snapshot_hash!==diagnostic.input_snapshot_hash)
        throw Error('El AS-IS, diagnóstico o borrador cambiaron durante el análisis.');
      return draft;
    };
    const persist=(complete)=>{
      const owner=verifiedOwner(),previous=owner.aiGlobal;
      owner.aiGlobal={tobeVersion:owner.version,
        sourceSnapshotVersion:owner.sourceSnapshotVersion,
        diagnosticInputHash:diagnostic.input_snapshot_hash,savedAt:now(),
        result:{status:'DRAFT',engagement_id:e.id,snapshot_version:snap.version,
          input_hash:plan.input_hash,model:status.model||previousResult?.model||'',
          summary:tobeGlobalSummary(items,doneSources.length,total),
          opportunities:items.map(x=>JSON.parse(JSON.stringify(x))),complete,
          progress:{completed:doneSources.length,attempted:processed,total,
            pending:total-doneSources.length,failed:failures.length,
            focus_done:[...doneSources],source_batches:JSON.parse(JSON.stringify(sourceBatches)),
            failures:failures.map(x=>({...x}))}}};
      markDirty('PG11: guardar avance del análisis global por bloques');
      let saved=false;
      try{saved=saveState('Guardar progreso IA global '+doneSources.length+'/'+total);}
      catch(_error){saved=false;}
      if(saved&&typeof localStorage!=='undefined'&&typeof STORAGE_KEY!=='undefined'){
        try{
          const disk=JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');
          const stored=(disk?.engagements||[]).find(x=>x.id===e.id)
            ?.tobeProposals?.find(x=>x.version===owner.version)?.aiGlobal;
          const expected=owner.aiGlobal;
          saved=!!stored&&stored.tobeVersion===expected.tobeVersion&&
            stored.sourceSnapshotVersion===expected.sourceSnapshotVersion&&
            stored.diagnosticInputHash===expected.diagnosticInputHash&&
            JSON.stringify(stored.result)===JSON.stringify(expected.result);
        }catch(_error){saved=false;}
      }
      if(!saved){
        if(previous===undefined)delete owner.aiGlobal;
        else owner.aiGlobal=previous;
        throw Error('No se pudo verificar el guardado del progreso del análisis IA. '+
          'Conserva esta pestaña y comprueba el almacenamiento antes de continuar.');
      }
    };
    if(!resume)persist(total===0);
    for(const unit of plan.focus){
      internalAiAssertActive(key);
      verifiedOwner();
      if(doneSources.includes(unit.source_id))continue;
      const seenForSource=Array.isArray(sourceBatches[unit.source_id])?
        [...sourceBatches[unit.source_id]]:
        items.flatMap(x=>[x,...(x.related||[])])
          .filter(x=>(x.source_refs||[]).includes(unit.source_id)).map(x=>String(x.how));
      let hasMore=true,batch=0;
      try{
        while(hasMore){
          internalAiAssertActive(key);
          verifiedOwner();
          if(__auneaAiRuns.get(key))__auneaAiRuns.get(key).detail=
            'Fuente '+(processed+1)+' de '+total+' · Lote '+(batch+1)+': '+String(unit.label||unit.source_id).slice(0,80);
          __auneaGlobalAiFeedback.set(key,{working:true,type:'info',
            message:'Analizando fuente '+(processed+1)+' de '+total+
              ' · Lote '+(batch+1)+': '+String(unit.label||unit.source_id).slice(0,80)});
          internalAiGlobalRefresh(currentEng());
          const data=await callScoped({
            ...payload,focus_source_id:unit.source_id,
            seen_interventions:[...seenForSource]});
          internalAiAssertActive(key);
          verifiedOwner();
          if(data?.status!=='DRAFT'||data.engagement_id!==e.id||
             data.snapshot_version!==snap.version||
             data.input_hash!==plan.input_hash||
             data.focus_source_id!==unit.source_id||
             typeof data.has_more!=='boolean'||
             !Array.isArray(data.opportunities)||
             data.opportunities.some(x=>!x.objective||!x.how||!x.why||
               !Array.isArray(x.source_refs)||!x.source_refs.includes(unit.source_id)))
            throw Error('La respuesta del lote no corresponde a la fuente confirmada.');
          let novel=0;
          for(const item of data.opportunities){
            const proposed={objective:String(item.objective),how:String(item.how),
              why:String(item.why),constraints:String(item.constraints||''),
              source_refs:item.source_refs.map(String),
              review:item.review||{status:'CONDITIONED',
                reason:'Requiere revisión de viabilidad.',conflicts:[]},
              quality:item.quality||{status:'REVIEW',basis:'NOT_EVALUATED',
                issues:[{message:'No consta evaluación de coherencia de la intervención.'}]}};
            // Keep the actual action for continuation even when it is grouped
            // with another recommendation in the visible consolidation.
            const duplicate=seenForSource.some(h=>
              h.normalize('NFD').toLocaleLowerCase('es')===
              proposed.how.normalize('NFD').toLocaleLowerCase('es'));
            if(duplicate)continue;
            seenForSource.push(proposed.how);
            if(proposed.review.status==='INCOMPATIBLE'){
              __auneaGlobalAiFeedback.set(key,{working:true,type:'info',
                message:'Buscando alternativa compatible para '+unit.source_id+'…'});
              internalAiGlobalRefresh(currentEng());
              try{
                const alternative=await callScoped({
                  ...payload,focus_source_id:unit.source_id,
                  blocked_action:proposed.how,
                  blocked_constraints:proposed.constraints});
                verifiedOwner();
                if(alternative?.status!=='DRAFT'||alternative.engagement_id!==e.id||
                   alternative.snapshot_version!==snap.version||
                   alternative.input_hash!==plan.input_hash||
                   alternative.focus_source_id!==unit.source_id||
                   !Array.isArray(alternative.opportunities))
                  throw Error('La alternativa no corresponde a la fuente ni al diagnóstico vigentes.');
                const valid=alternative.opportunities.find(x=>
                  x.review?.status==='CONDITIONED'&&
                  Array.isArray(x.review.conflicts)&&x.review.conflicts.length===0&&
                  x.source_refs?.includes(unit.source_id)&&
                  typeof x.how==='string'&&x.how.trim()&&
                  typeof x.why==='string'&&x.why.trim());
                if(valid){
                  proposed.alternative={
                    objective:String(valid.objective||''),
                    how:String(valid.how),why:String(valid.why),
                    constraints:String(valid.constraints||''),
                    source_refs:(valid.source_refs||[]).map(String),
                    review:valid.review};
                }else proposed.alternative_note=
                  'No se identificó una alternativa verificable; requiere revisión.';
              }catch(error){
                if(internalAiCancelled(key,error))throw error;
                proposed.alternative_note='La alternativa no pudo evaluarse: '+
                  String(error.message||error).slice(0,180);
              }
            }
            if(tobeGlobalMerge(items,proposed))novel++;
          }
          batch++;
          hasMore=data.has_more;
          // A model claiming more work without supplying any distinct
          // intervention must not loop indefinitely or mark the source complete.
          if(hasMore&&novel===0)
            throw Error('Ollama repitió intervenciones sin aportar otra mejora distinta. '+
              'Se ha conservado el análisis parcial para revisar la fuente.');
          sourceBatches[unit.source_id]=[...seenForSource];
          persist(false);
        }
        doneSources.push(unit.source_id);
      }catch(error){
        if(internalAiCancelled(key,error))throw error;
        if(/No se pudo (?:guardar|verificar el guardado) del progreso del análisis IA/.test(String(error.message||'')))
          throw error;
        failures.push({source_id:unit.source_id,
          reason:String(error.message||error).slice(0,240)});
        if(error.status===503||/conexi[oó]n|backend|no pudo guardar/i.test(String(error.message||''))){
          processed++;
          persist(false);
          break;
        }
      }
      processed++;
      persist(false);
      internalAiGlobalRefresh(currentEng());
    }
    internalAiAssertActive(key);
    const complete=doneSources.length===total&&failures.length===0;
    persist(complete);
    __auneaGlobalAiFeedback.set(key,{working:false,
      type:complete?'info':'warn',
      message:complete?'Análisis por fuentes completado: '+items.length+
        (items.length===1?' recomendación guardada.':' recomendaciones guardadas.')+
        ' Pendiente de revisión humana.':
        'Análisis parcial: '+doneSources.length+' de '+total+
        ' fuentes procesadas. '+failures.length+
        ' incidencias. '+(failures[0]?.reason||'Consulta el detalle antes de revisar.')});
  }catch(error){
    __auneaGlobalAiFeedback.set(key,{working:false,type:'warn',
      message:internalAiCancelled(key,error)?
        'Análisis cancelado. Los bloques guardados se conservan.':
        'No se completó el análisis global. '+String(error.message||error)});
    console.error('PG11: fallo al analizar proceso por bloques',error);
  }finally{
    internalAiStop(key);
    internalAiGlobalRefresh(currentEng());
  }
}
// [AUNEA-FE-INTERNAL-AI-PILOT-GLOBAL-815] END
