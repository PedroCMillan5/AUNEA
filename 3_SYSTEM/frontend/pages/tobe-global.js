// [AUNEA-FE-PG11-GLOBAL-OVERVIEW-284] START — read-only, version-bound global IA.
// SOURCE: Simulator CANONICAL v1.14 PG11; DEC-050/052/055; existing AUNEA System controls.
// The global source and per-step view share ONE version/snapshot/diagnosis gate.
// All links below are derived from the confirmed AS-IS, not from live edits.
// FN-940629
function tobeGlobalStored(e,p){
  const entry=p?.aiGlobal,diag=typeof currentDiagnosticOutput==='function'?
    currentDiagnosticOutput(e):null;
  if(!e||!p||!entry||entry.tobeVersion!==p.version||
     entry.sourceSnapshotVersion!==p.sourceSnapshotVersion||
     entry.diagnosticInputHash!==diag?.input_snapshot_hash||
     entry.result?.status!=='DRAFT'||entry.result.engagement_id!==e.id||
     entry.result.snapshot_version!==p.sourceSnapshotVersion)return null;
  const preflight=typeof internalAiGlobalWorking==='function'&&
    internalAiGlobalWorking(e)&&
    typeof internalAiGlobalMessage==='function'&&
    internalAiGlobalMessage(e)?.phase==='PREFLIGHT';
  return preflight?null:entry.result;
}
// FN-940630
function tobeGlobalSourceIdsForStep(e,p,sourceId){
  const id=String(sourceId||''),ids=new Set(id?[id]:[]),
    snapshot=typeof tobeProposalSnapshot==='function'?tobeProposalSnapshot(e,p):null;
  // Friction and risk relations come from the confirmed snapshot only.
  for(const friction of snapshot?.frictions||[]){
    if(friction?.status==='SUPERSEDED')continue;
    const affected=friction.affected_steps||friction.step_ids||[];
    if(Array.isArray(affected)&&affected.map(String).includes(id)&&friction.id)
      ids.add(String(friction.id));
  }
  for(const risk of snapshot?.risks||[]){
    if(risk?.status==='SUPERSEDED')continue;
    const affected=risk.step_ids||[];
    if(Array.isArray(affected)&&affected.map(String).includes(id)&&(risk.id||risk.risk_id))
      ids.add(String(risk.id||risk.risk_id));
  }
  return ids;
}
// FN-940631
function tobeGlobalLinksForStep(e,p,item){
  if(!item||item.isAddition)return [];
  const result=tobeGlobalStored(e,p),sources=tobeGlobalSourceIdsForStep(e,p,item.sourceStepId);
  return (result?.opportunities||[]).flatMap((recommendation,index)=>{
    const refs=[...(recommendation.source_refs||[]),
      ...(recommendation.related||[]).flatMap(x=>x.source_refs||[])];
    return refs.some(id=>sources.has(String(id)))?[{recommendation,index:index+1}]:[];
  });
}
// FN-940632
function tobeGlobalLinkedStepHtml(e,p,item){
  const linked=tobeGlobalLinksForStep(e,p,item),result=tobeGlobalStored(e,p);
  if(!result||!linked.length)return '';
  const complete=result.complete!==false;
  const progress=result.progress||{},
    done=Number.isInteger(progress.completed)?progress.completed:
      Array.isArray(progress.focus_done)?progress.focus_done.length:null,
    total=Number.isInteger(progress.total)?progress.total:null,
    scope=done!==null&&total!==null?' ('+done+' de '+total+' fuentes verificadas)':'';
  return '<details class="tobe-subdetails tobe-global-step-context">'+
    '<summary>Recomendaciones del análisis global vinculadas · '+linked.length+'</summary>'+
    (!complete?'<p class="notice warn">El análisis global por fuentes de la sección 02 está incompleto'+scope+'. La cobertura de actividades analizadas por IA en la sección 03 es independiente.</p>':'')+
    '<ul class="tobe-source-list">'+linked.map(({recommendation:r,index})=>
      '<li><b>'+index+' · '+esc(r.objective)+'</b>'+
      '<p>'+esc(r.how)+'</p>'+
      (r.review?.status==='INCOMPATIBLE'?
        '<p><b>Incompatibilidad detectada:</b> '+esc(r.review.reason||'Pendiente de revisión.')+'</p>':
        '<p><b>Viabilidad pendiente:</b> '+esc(r.review?.reason||'Requiere comprobación.')+'</p>')+
      (r.alternative?'<p><b>Alternativa propuesta:</b> '+esc(r.alternative.how)+'</p>':'')+
      '<p><b>Referencias de origen:</b> '+
        esc((()=>{
          const refs=[...(r.source_refs||[]),...(r.related||[]).flatMap(x=>x.source_refs||[])]
            .filter((x,i,a)=>a.indexOf(x)===i);
          return typeof tobeHumanReadableRefs==='function'?tobeHumanReadableRefs(e,refs):
            (typeof internalAiReadableRefs==='function'?internalAiReadableRefs(e,refs):refs.join(' · '));
        })())+'</p></li>').join('')+
    '</ul><p class="tobe-muted">Contexto de solo lectura. Estas propuestas no sustituyen '+
    'el análisis individual, ni aplican cambios o decisiones al TO-BE.</p></details>';
}
// Read-only PG11 presentation of client conditions: labels come from the
// CANONICAL diagnostic option sets (or from source-backed backend metadata).
// Business codes/DF ids stay in stored evidence, never become screen labels.
// FN-940633
function tobeGlobalHumanConditions(snapshot,review){
  const canonical=typeof schema!=='undefined'?schema:null;
  const answers=snapshot?.answers||{};
  const conditions=Array.isArray(review?.declared_conditions)?
    review.declared_conditions:[];
  const ids=['DF010','DF073','DF075','DF087','DF088','DF089','DF090','DF091','DF092'];
  const visible=[];
  for(const id of ids){
    const field=(canonical?.fields||[]).find(x=>x.Field_ID===id);
    const set=canonical?.option_sets?.[field?.Option_Set_ID];
    const allowed=Array.isArray(set?.options)?set.options:[];
    const raw=answers[id];
    const vals=Array.isArray(raw)?raw:
      (raw===undefined||raw===null||raw===''?[]:[raw]);
    const declarations=conditions.filter(x=>x?.source===id);
    const values=vals.length?vals.map(value=>{
      const code=String(value??'').trim();
      if(!code)return '';
      const option=allowed.find(x=>String(x.value)===code);
      const fromBackend=declarations.find(x=>String(x.value)===code)?.meaning;
      const readable={
        COMPLIANCE:'Cumplimiento legal y normativo',
        OWNERSHIP:'Propiedad y responsabilidad de los datos',
        PLATFORM:'Herramientas y plataformas',
        RBAC:'Acceso según permisos de cada usuario',
        AUDIT_LOG:'Registro de auditoría de las acciones',
        CRM_NATIVE:'Funciones existentes del CRM o ERP',
        FINANCIAL:'Información financiera',
        CONFIDENTIAL:'Información comercial confidencial',
        UNKNOWN:'No especificado',
      };
      // Presentation only: canonical values, meanings and provenance remain intact.
      return String(readable[code]||option?.label||fromBackend||
        (/^[A-Z][A-Z0-9_]{2,}$/.test(code)?
          'Condición registrada pendiente de aclaración':code));
    }).filter(Boolean):
      declarations.map(x=>String(x.meaning||'').trim()).filter(Boolean);
    if(!values.length)continue;
    visible.push({label:String(field?.Pregunta_o_etiqueta_ES||'Condición declarada'),
      values:[...new Set(values)]});
  }
  return visible;
}
// FN-940634
function tobeGlobalReadableChecks(rows,property){
  return [...new Set((Array.isArray(rows)?rows:[])
    .map(x=>String(x?.[property]||'').trim()).filter(Boolean))];
}
// Section 02 renders implementation questions per recommendation; repeated
// checks are shown only once for the thematic group. All original evidence,
// option codes, rule traces and IA text remain saved on aiGlobal.result.
// FN-940635
function tobeGlobalImplementationQuestions(item){
  return [...new Set([
    ...(item?.review?.verifications||[]).map(x=>String(x?.question||'').trim()),
    ...(item?.review?.operational_checks||[]).map(x=>String(x?.question||'').trim())
  ].filter(Boolean))];
}
// Shared read-only intersection: keep the original question order and only
// display a question once when every reviewed opportunity contains it.
// FN-940636
function tobeGlobalCommonQuestions(items,omitted=[]){
  const sets=items.map(tobeGlobalImplementationQuestions);
  const skip=new Set(omitted);
  return sets.length>1?sets[0].filter(q=>!skip.has(q)&&sets.slice(1).every(values=>values.includes(q))):[];
}
// FN-940637
function tobeGlobalSharedQuestions(group,globallyShared=[]){
  return tobeGlobalCommonQuestions((group?.entries||[]).map(({item})=>item),globallyShared);
}
// FN-940638
function tobeGlobalSpecificQuestions(group,item,globallyShared=[]){
  const shared=new Set([...tobeGlobalSharedQuestions(group,globallyShared),...globallyShared]);
  return tobeGlobalImplementationQuestions(item).filter(q=>!shared.has(q));
}
// PG11 section 02: separate business objective, option, evidence and conditions.
// Identical questions/alerts shared by all sources are rendered only once.
// These helpers are projections: they never edit the confirmed snapshot or IA output.
// FN-940639
function tobeGlobalUniversalQuestions(opportunities){
  return tobeGlobalCommonQuestions(opportunities||[]);
}
// FN-940640
function tobeGlobalGroupWarnings(group){
  return [...new Set((group?.entries||[]).flatMap(entry=>entry.issues||[])
    .map(x=>String(x||'').trim()).filter(Boolean))];
}
// FN-940641
function tobeGlobalOptionWarnings(group,entry){
  const repeated=new Set((group?.entries||[]).length>1?
    tobeGlobalGroupWarnings(group).filter(q=>group.entries.every(e=>(e.issues||[]).includes(q))):[]);
  return (entry?.issues||[]).filter(q=>!repeated.has(q));
}
// FN-940642
function tobeGlobalReadableProposal(item,steps){
  const original=String(item?.how||'');
  const linked=Array.isArray(steps)?steps:[];
  return original.replace(/\bP\d+\b/g,()=>{
    const name=linked.length===1?String(linked[0]?.sourceStepName||'').trim():'';
    return name?'la actividad «'+name+'»':'una actividad vinculada del proceso';
  });
}
// Mirror the PG11 backend's conservative, punctuation-neutral completeness
// heuristic. A full sentence may legitimately be returned without a full stop.
// FN-940643
function tobeGlobalTextIsComplete(value){
  if(typeof value!=='string')return false;
  const text=value.trim();
  if(!text)return false;
  if(/[.!?…]["'”’)\]]*$/.test(text))return true;
  if(text.split(/\s+/).length<4||/[,;:/\\-]$/.test(text))return false;
  for(const [opening,closing] of [['(',')'],['[',']'],['«','»']]){
    if(text.split(opening).length!==text.split(closing).length)return false;
  }
  const words=text.match(/[\p{L}\p{N}]+/gu)||[];
  if(!words.length)return false;
  const last=words[words.length-1];
  const normalized=last.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const dangling=new Set(
    ('a al ante bajo con contra de del desde durante en entre hacia hasta '+
     'mediante para por segun sin sobre tras y e o u que quien quienes cuyo '+
     'cuya cuyos cuyas el la los las un una unos unas lo le les se su sus '+
     'mi mis tu tus este esta estos estas ese esa esos esas otro otra otros '+
     'otras cada como cuando donde mientras aunque porque si no').split(' '));
  // Same bounded fragment check as the backend; not semantic certification.
  if(last===last.toLowerCase()&&['term','clie'].includes(normalized))return false;
  if(dangling.has(normalized)||last.length===1)return false;
  if(last.length===2&&last!==last.toUpperCase())return false;
  return true;
}
// [AUNEA-FE-PG11-GLOBAL-OVERVIEW-284] END
