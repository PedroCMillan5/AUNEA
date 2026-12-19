// [AUNEA-FE-ASIS-CONSISTENCY-076] START — Validación de coherencia previa al cierre de PG09
// PURPOSE: Surface already-governed capture/integrity contradictions before sealing DF093, grouped as
//          blockers, review items and information, without creating a second owner or a new diagnostic question.
// SOURCE: Diagnostic Master v1.2; DEC-049/050/052/065/068; PROJECT_RULES single-owner/no-reask.
// INPUTS: current Engagement, existing layer integrity, canonical requiredness/completion and reused values.
// OUTPUTS: ephemeral review items with severity + navigation target; blockers prevent PG09 closure.
// SIDE_EFFECTS: none. No persistence, no engine calculation and no new business field.
// CHANGE_RISK: HIGH.
const CONSISTENCY_LAYER_STAGE=Object.freeze({map:'S04',frictions:'S05',risks:'S06',impact:'S07'});
// FN-940127
function consistencyValueSignature(v){
  if(Array.isArray(v))return JSON.stringify(v.map(consistencyValueSignature).sort());
  if(v&&typeof v==='object')return JSON.stringify(Object.keys(v).sort().reduce((o,k)=>(o[k]=consistencyValueSignature(v[k]),o),{}));
  return JSON.stringify(v);
}
// [AUNEA-FE-ASIS-PARTICIPANTS-078] START — S02 participants versus actual ProcessStep actors
// SOURCE: Diagnostic Master DF017; DEC-050; ProcessStep.Actor; no automated scope inference.
// An old manual DF017 selection may include contextual stakeholders, so differences require human review.
// [AUNEA-FE-PG09-PARTICIPANTS-GATE-141] START — Explicit final validation required, even when lists coincide.
// FN-940126
function processParticipantsFinalConfirmation(e){
  const active=(e?.processSteps||[]).filter(s=>s&&s.status!=='SUPERSEDED');
  const mapped=[...new Set(active.map(s=>String(s.actor||'').trim()).filter(Boolean))].sort();
  const selected=[...new Set(normalizeArray(e?.answers?.DF017).map(v=>String(v||'').trim()).filter(Boolean))].sort();
  if(!selected.length||!mapped.length)return false;
  const fingerprint=JSON.stringify({declared:selected,mapped});
  return e?.answerDetails?.DF017__final_scope_confirmation?.fingerprint===fingerprint;
}
// [AUNEA-FE-PG09-PARTICIPANTS-GATE-141] END
// FN-940125
function processParticipantsScopeReview(e){
  const steps=(e?.processSteps||[]).filter(s=>s&&s.status!=='SUPERSEDED');
  const declared=normalizeArray(e?.answers?.DF017).map(v=>String(v??'').trim()).filter(Boolean);
  const mapped=steps.map(s=>String(s.actor??'').trim()).filter(Boolean);
  if(!declared.length||!mapped.length)return null;
  const a=[...new Set(declared)],b=[...new Set(mapped)];
  const onlyDeclared=a.filter(v=>!b.includes(v)),onlyMapped=b.filter(v=>!a.includes(v));
  const review=e?.answerDetails?.DF017__final_scope_confirmation;
  const fingerprint=JSON.stringify({declared:[...a].sort(),mapped:[...b].sort()});
  if(review?.fingerprint===fingerprint)return null;
  return onlyDeclared.length||onlyMapped.length?{onlyDeclared,onlyMapped}:null;
}
// [AUNEA-FE-ASIS-PARTICIPANTS-078] END
// [AUNEA-FE-ASIS-SCOPE-079] START — Evidence-backed scope ↔ map review
// PURPOSE: flag traceable inconsistencies before AS-IS signoff without pretending that
// lexical similarity proves a business process is (in)correct.
// SOURCE: Diagnostic Master DF011/014/015/031; DEC-050/065/073; PROJECT_RULES.
// INPUTS: confirmed scope text, legacy process label, active step labels and routing.
// OUTPUTS: review signals + a version-bound explicit review marker, never new facts.
// SIDE_EFFECTS: none in review function; marker written only after user confirmation.
// CHANGE_RISK: HIGH. THIS IS REVIEW GRADE ONLY, NOT A DIAGNOSTIC ACCURACY CLAIM.
const AUNEA_SCOPE_REVIEW_STOPWORDS=new Set([
  'gestion','proceso','procesos','servicio','servicios','soporte','operacion','operaciones',
  'recepcion','registro','registrar','aprobacion','aprobar','validacion','validar',
  'tramitacion','seguimiento','clasificacion','control','revision','cierre',
  'inicio','final','alta','datos','tareas','responsable','responsables','empresa','empresas',
  'cliente','clientes','usuario','usuarios','realizar','completar','mediante',
  'documento','documentos','fase','desde','hasta','tras','para','con','del','las','los',
  'email','correo','recibido','recibida','recibir','enviado','enviada'
]);
// FN-940124
function scopeReviewTokens(value){
  const txt=String(value??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  return [...new Set((txt.match(/[a-z]{4,}/g)||[]).map(word=>{
    if(word.endsWith('es')&&word.length>=8)return word.slice(0,-2);
    if(word.endsWith('s')&&word.length>=6)return word.slice(0,-1);
    return word;
  }).filter(word=>word.length>=4&&!AUNEA_SCOPE_REVIEW_STOPWORDS.has(word)))];
}
// FN-940123
function processScopeReviewFingerprint(e){
  const active=(e?.processSteps||[]).filter(s=>s&&s.status!=='SUPERSEDED');
  return JSON.stringify({declared:e?.answers?.DF011||'',legacy:e?.processName||'',
    start:e?.answers?.DF014||'',end:e?.answers?.DF015||'',
    steps:active.map(s=>[s.id,s.step_name,s.step_type,s.normal_next_step,s.exception_path?.destination_step||''])});
}
// FN-940122
function processScopeReviewSignals(e){
  if(!e)return [];
  const declared=String(e.answers?.DF011||'').trim(),legacy=String(e.processName||'').trim();
  const scope=[declared,String(e.answers?.DF014||''),String(e.answers?.DF015||'')];
  const steps=(e.processSteps||[]).filter(s=>s&&s.status!=='SUPERSEDED');
  const signals=[];
  if(declared&&legacy&&declared.toLocaleLowerCase('es')!==legacy.toLocaleLowerCase('es')){
    signals.push({code:'SCOPE_NAME_SOURCE_DISAGREEMENT',stage:'S02',
      message:'El nombre del proceso definido en Alcance difiere del nombre histórico del estudio. Comprueba qué denominación corresponde a los pasos reales; ninguna se sobrescribirá automáticamente.',
      evidence:{DF011:declared,legacy_processName:legacy}});
  }
  // Only signal missing continuity when a non-generic term independently appears
  // in at least TWO scope fields but nowhere in the named process steps.
  // This is a prompt for human review: synonyms and cross-domain workflows exist.
  if(steps.length>=2){
    const occurrences=new Map();
    scope.forEach((text,i)=>scopeReviewTokens(text).forEach(word=>{
      const at=occurrences.get(word)||new Set();at.add(i);occurrences.set(word,at);
    }));
    const mapped=new Set(steps.flatMap(s=>scopeReviewTokens(s.step_name)));
    const absent=[...occurrences].filter(([w,locations])=>locations.size>=2&&!mapped.has(w)).map(([w])=>w);
    if(absent.length)signals.push({code:'SCOPE_MAP_TOPIC_NOT_VISIBLE',stage:'S04',
      message:'El alcance repite '+absent.map(x=>'«'+x+'»').join(', ')+' pero esos términos no aparecen en los nombres de los pasos. Comprueba si el mapa corresponde al mismo proceso. Puede tratarse de sinónimos; no se ha inferido ningún hecho.',
      evidence:{repeated_scope_terms:absent,DF011:declared,DF014:e.answers?.DF014||'',DF015:e.answers?.DF015||'',step_names:steps.map(s=>s.step_name)}});
  }
  return signals;
}
// FN-940121
function scopeReviewAcknowledged(e){
  return e?.answerDetails?.DF011__scope_map_review?.fingerprint===processScopeReviewFingerprint(e);
}
// [AUNEA-FE-ASIS-SCOPE-079] END
// FN-940120
function preCloseConsistencyReview(e,completion){
  const items=[],seen=new Set();
  const add=(severity,code,message,stage='',navigationTarget='')=>{
    const text=String(message||'').trim();if(!text)return;
    const key=severity+'|'+text.toLowerCase();if(seen.has(key))return;
    seen.add(key);items.push({severity,code,message:text,stage,navigationTarget:navigationTarget||(stage?'stage':'')});
  };
  if(!e){
    add('BLOCKER','NO_ENGAGEMENT','No hay un estudio activo para validar.');
    return {items,blockers:items,reviews:[],information:[],clear:false};
  }
  const layers=typeof processLayerConfirmations==='function'?processLayerConfirmations(e):(e.layerConfirmations||{});
  Object.entries(CONSISTENCY_LAYER_STAGE).forEach(([layer,stage])=>{
    if(!layers[layer])add('BLOCKER','LAYER_'+layer.toUpperCase(),'Falta confirmar la capa '+({map:'Mapa AS-IS',frictions:'Fricciones',risks:'Riesgos',impact:'Impacto'}[layer]||layer)+'. Revisa los registros y pulsa Confirmar en esta página. La confirmación valida la capa; el snapshot se genera al confirmar el cierre final.',stage);
  });
  (typeof captureIntegrityIssues==='function'?captureIntegrityIssues(e):[]).forEach((x,i)=>{
    const stage=x.stage||CONSISTENCY_LAYER_STAGE[x.layer]||'';
    add('BLOCKER','INTEGRITY_'+i,x.message||x.label,stage);
  });

  const comp=completion||(typeof engagementCompletion==='function'?engagementCompletion(e):null);
  (comp?.blockers||[]).filter(b=>b.type!=='GATE'&&b.id!=='Confirmación AS-IS'&&b.id!=='DF093').forEach((b,i)=>{
    add('BLOCKER','COMPLETION_'+i,b.label||'Queda un dato obligatorio pendiente.',b.stage||'',b.navigationTarget||'');
  });
  if(!comp&&typeof canonicalMissingRequired==='function'){
    canonicalMissingRequired(e).filter(id=>id!=='DF093'&&id!=='Confirmación AS-IS').forEach((id,i)=>{
      const field=(schema?.fields||[]).find(f=>f.Field_ID===id);
      add('BLOCKER','REQUIRED_'+i,'Falta completar "'+(field?.Pregunta_o_etiqueta_ES||'el dato pendiente')+'".',field?.Stage_ID||'');
    });
  }

  // Detect stale duplicate answers only where the runtime already owns a reusable/derived source.
  // It is a review item, not an automatic overwrite: the consultant corrects the canonical owner.
  if(typeof reusedValue==='function'&&typeof valuePresent==='function'){
    ['DF046','DF047','DF049','DF050','DF066','DF067','DF078','DF079'].forEach(fid=>{
      const explicit=e.answers?.[fid],reuse=reusedValue(fid,e);
      if(valuePresent(explicit)&&valuePresent(reuse)&&consistencyValueSignature(explicit)!==consistencyValueSignature(reuse)){
        const field=(schema?.fields||[]).find(f=>f.Field_ID===fid);
        const describe=v=>typeof formatContextValue==='function'&&field?formatContextValue(field,v):normalizeArray(v).map(x=>typeof x==='object'?JSON.stringify(x):String(x)).join(', ');
        add('BLOCKER','SOURCE_CONFLICT_'+fid,'"'+(field?.Pregunta_o_etiqueta_ES||'el dato revisado')+'": la respuesta guardada indica «'+describe(explicit)+'»; la fuente reutilizada indica «'+describe(reuse)+'». Revisa esa sección y corrige el dato de origen para que ambas representen el mismo proceso.',field?.Stage_ID||'');
      }
    });
  }

  // DF017 can be a previous manual scope list. Do not silently replace it with step actors.
  // Contextual participants may legitimately differ from actual owners; surface both for review.
  const participantGap=processParticipantsScopeReview(e);
  if(participantGap){
    const roleNames=values=>values.map(value=>labelFrom('OS_ACTOR_ROLE',value)||value).join(', ');
    const sides=[
      participantGap.onlyDeclared.length?'Declarados en alcance sin paso asignado: '+roleNames(participantGap.onlyDeclared)+'.':'',
      participantGap.onlyMapped.length?'Responsables del mapa ausentes del alcance inicial: '+roleNames(participantGap.onlyMapped)+'.':''
    ].filter(Boolean).join(' ');
    add('BLOCKER','DF017_PARTICIPANT_SCOPE','Los equipos declarados en Alcance y los responsables del mapa difieren. '+sides+' Selecciona y confirma el listado final en Validación y cierre. No se modifica ningún valor automáticamente.','S09');
  }

  // The final participant list is an explicit PG09 review, not implicitly accepted by matching data.
  const participants=[...new Set(normalizeArray(e?.answers?.DF017).filter(Boolean))];
  const mapActors=[...new Set((e?.processSteps||[]).filter(x=>x&&x.status!=='SUPERSEDED').map(x=>x.actor).filter(Boolean))];
  if((participants.length||mapActors.length)&&!processParticipantsFinalConfirmation(e)&&!participantGap){
    add('BLOCKER','DF017_FINAL_CONFIRMATION','Confirma los participantes finales. Los perfiles coinciden, pero todavía falta la validación explícita del listado.','S09');
  }

  // [AUNEA-FE-ASIS-SCOPE-079] Mandatory explicit review of scope-map warning.
  const scopeSignals=processScopeReviewSignals(e);
  if(scopeSignals.length){
    const ack=scopeReviewAcknowledged(e);
    scopeSignals.forEach(signal=>add(ack?'REVIEW':'BLOCKER',signal.code,
      (ack?'Revisión de alcance confirmada, permanece trazada: ':'Pendiente de revisión explícita de alcance: ')+signal.message,
      signal.stage||'S04'));
  }

  if(e._sessionTimeProjection&&typeof economicTimeRequest==='function'){
    const currentKey=JSON.stringify(economicTimeRequest(e));
    if(e._sessionTimeProjection.requestKey&&e._sessionTimeProjection.requestKey!==currentKey)
      add('BLOCKER','STALE_TIME_PROJECTION','La proyección temporal corresponde a una versión anterior del AS-IS. Recalcula el impacto antes de cerrar el AS-IS.','S07');
  }

  if(typeof effectiveValue==='function'){
    const evidenceField=(schema?.fields||[]).find(f=>f.Field_ID==='DF095');
    const pending=evidenceField?effectiveValue(evidenceField,e):[];
    normalizeArray(pending).filter(label=>label&&label!=='No hay evidencias pendientes').forEach((label,i)=>
      add('REVIEW','EVIDENCE_'+i,'Evidencia pendiente: '+String(label)+'. Solicita el soporte y vincúlalo al registro correspondiente. Se puede cerrar la sesión, pero el análisis conserva la incertidumbre hasta recibirlo.','S09'));
  }

  if(!items.length)add('INFO','CONSISTENT','No se detectan incoherencias estructurales ni datos obligatorios pendientes.');
  return {
    items,
    blockers:items.filter(x=>x.severity==='BLOCKER'),
    reviews:items.filter(x=>x.severity==='REVIEW'),
    information:items.filter(x=>x.severity==='INFO'),
    clear:!items.some(x=>x.severity==='BLOCKER')
  };
}
// [AUNEA-FE-ASIS-CONSISTENCY-076] END
