// [AUNEA-FE-PG11-CONTEXT-289] START — compact PG11 read-only source projection.
// Read the sealed Contact snapshot first. DF016 is a Contact reference or OTHER,
// not a printable label: never expose a CRM id as the person's name.
// This remains display-only (no writes, new owners, or AS-IS mutations).
// FN-940103
function tobeContextProcessOwnerLabel(snap,raw,e){
  const ref=String(raw??'').trim();
  if(!ref)return 'No consta';
  if(ref==='OTHER')return String(snap?.answerDetails?.DF016||'').trim()||
    'Rol del responsable no especificado';
  if(ref==='UNKNOWN')return 'Responsable pendiente de confirmar';
  const historical=(snap?.contacts||[]).find(ct=>String(ct.id)===ref);
  const live=typeof contactById==='function'?contactById(ref):null;
  const companyId=String(snap?.company?.id||e?.companyId||'');
  const owner=historical||(live&&companyId&&String(live.companyId)===companyId?live:null);
  if(owner){
    const name=typeof contactFullName==='function'?contactFullName(owner):
      ([owner.firstName,owner.lastName].filter(Boolean).join(' ').trim()||owner.name||'');
    const readable=String(name||'').trim();
    if(!readable||readable===ref)return 'Contacto sin nombre disponible';
    const role=String(owner.role||'').trim();
    return readable+(role?' · '+role:'');
  }
  // Historical free-text roles remain readable; ID-shaped references do not.
  return /^[A-Za-zÀ-ÿ][-A-Za-zÀ-ÿ\s/,.()]{1,119}$/.test(ref)?
    ref:'Referencia de contacto no resuelta';
}

// SOURCE: confirmed AS-IS snapshot / Simulator CANONICAL v1.14 PG11; DEC-050/052/055.
// Only existing DF fields are projected; no second owner, derived target or client re-ask.
// FN-940102
function tobeContextOverviewHtml(e,p,capacity=''){
  const snap=tobeProposalSnapshot(e,p),answers=snap?.answers||{};
  const fieldById=id=>(schema?.fields||[]).find(f=>f.Field_ID===id)||{Field_ID:id,Option_Set_ID:null};
  const display=id=>{
    const raw=answers[id];
    if(raw===null||raw===undefined||raw===''||(Array.isArray(raw)&&!raw.length))return 'No consta';
    if(id==='DF016')return tobeContextProcessOwnerLabel(snap,raw,e);
    const field=fieldById(id);
    const readable=typeof formatContextValue==='function'?formatContextValue(field,raw):
      (Array.isArray(raw)?raw.map(x=>String(x)).join(' · '):String(raw));
    return String(readable||'No consta');
  };
  const line=(label,value)=>'<div class="tobe-context-fact"><dt>'+esc(label)+
    '</dt><dd>'+esc(value||'No consta')+'</dd></div>';
  const primary=[
    ['Inicio del proceso',display(answers.DF014?'DF014':'DF012')],
    ['Fin del proceso',display(answers.DF015?'DF015':'DF013')],
    ['Objetivo declarado',display('DF008')],
    ['Resultado deseado',display('DF086')]
  ];
  const secondary=[
    ['Criterios de éxito','DF009'],
    ['Responsable del proceso','DF016'],
    ['Restricciones iniciales','DF010'],
    ['Elementos que deben mantenerse','DF087'],
    ['Qué no debe automatizarse','DF088'],
    ['Aprobaciones humanas obligatorias','DF075'],
    ['Preferencias o límites de plataforma','DF089'],
    ['Seguridad y acceso','DF090'],
    ['Adopción y cambio','DF091'],
    ['Contexto de presupuesto (si se declaró)','DF092']
  ];
  const process=String(snap?.processName||answers.DF011||'Proceso sin nombre confirmado');
  const company=String(snap?.company?.name||'Empresa no consignada en el snapshot');
  const diagnostic=diagnosticOutputFreshness(e).label;
  const status={DRAFT:'Borrador',REVIEWED:'Revisado',APPROVED_FOR_CLIENT:'Aprobado para cliente',
    PUBLISHED:'Publicado'}[p?.status]||'Pendiente';
  return '<section class="tobe-context aunea-ui-work-surface" aria-label="Información general del proceso">'+
    '<div class="tobe-context-head"><div><span class="tobe-eyebrow">01 · INFORMACIÓN GENERAL</span>'+
    '<h2 class="aunea-ui-section-title">'+esc(process)+'</h2><p class="aunea-ui-section-caption">'+esc(company)+
    ' · Origen AS-IS confirmado v'+esc(snap?.version||p?.sourceSnapshotVersion||'—')+
    ' · '+esc((snap?.processSteps||[]).filter(x=>x.status!=='SUPERSEDED').length)+' actividades</p></div>'+
    auneaUiStatusLabel(status,'tobe-context-status')+'</div>'+
    '<div class="tobe-context-diagnostic"><strong>Diagnóstico oficial</strong>'+
    '<p>'+esc(diagnostic)+' · Información histórica confirmada, sólo lectura.</p></div>'+
    capacity+
    '<dl class="tobe-context-facts">'+primary.map(([label,value])=>line(label,value)).join('')+'</dl>'+
    auneaUiDisclosureStart({id:'tobeContextDetails',sourceId:p.version,variant:'inline',
       className:'tobe-context-details',title:'Consultar criterios y restricciones del cliente',
       open:auneaUiDisclosureOpen('tobeContextDetails',p.version,false)})+
    '<dl class="tobe-context-facts tobe-context-facts-secondary">'+
    secondary.map(([label,id])=>line(label,display(id))).join('')+'</dl>'+
    '<p>Los valores proceden de la captura confirmada. Se revisan en sus páginas de origen, no se modifican aquí.</p>'+
    auneaUiDisclosureEnd()+'</section>';
}
// [AUNEA-FE-PG11-CONTEXT-289] END

// __AUNEA_PG11_GLOBAL_VIEW_MODULE__
