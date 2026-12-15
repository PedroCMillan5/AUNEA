// [AUNEA-FE-CAPTURE-DOC-010] START — Documento de captura con la forma del contrato
// PURPOSE: Única fuente de los datos que piden las páginas migradas a la hoja de elementos (S01, S02, S03, S08, S09).
// SOURCE: contracts/aunea-diagnostic.schema.json 1.0.0; REVISION/DECISIONES_CAMPOS_Y_FLUJO.md; tools/migration/state_to_snapshot.py.
// INPUTS: expediente del navegador (e) y valores leídos con uiReadField.
// OUTPUTS: e.doc (forma del contrato) y la proyección temporal a e.answers para los motores que aún leen el formato antiguo.
// SIDE_EFFECTS: escribe en el expediente; no hace peticiones HTTP.
// CHANGE_RISK: HIGH.
//
// Reglas:
// - Lo que piden estas páginas vive solo en e.doc. e.answers se rehace desde e.doc en cada cambio (proyección de un
//   solo sentido) y desaparece en F2, cuando los motores lean el contrato.
// - Pasos, fricciones, riesgos, perfil de riesgo y economía siguen en el formato antiguo hasta migrar sus fichas: no se
//   copian aquí, para que ningún dato tenga dos dueños.
// - Un expediente antiguo se convierte una sola vez, con las mismas reglas que tools/migration/state_to_snapshot.py.

// Qué pregunta cada página. El orden es el de la conversación con el cliente.
const CAPTURE_STAGE_FIELDS = Object.freeze({
  S01: ['Engagement.primary_contact', 'Engagement.decision_makers', 'Engagement.session_objectives', 'Engagement.success_criteria'],
  S02: ['Process.name', 'Process.trigger', 'Process.outcome', 'Process.owner', 'Process.criticality', 'Process.variants'],
  S03: ['Process.volume', 'Process.peak_volume', 'Process.sla', 'Process.lead_time', 'Process.backlog', 'Process.first_time_wrong_rate'],
  S08: ['Process.future_outcomes', 'Root.constraints'],
  S09: ['Engagement.client_priority_friction_ids', 'Engagement.next_step', 'Engagement.internal_notes']
});
const CAPTURE_SECTION = Object.freeze({Engagement: 'engagement', Process: 'process'});
const CAPTURE_CONSTRAINT_FIELDS = Object.freeze({DF087: 'MUST_KEEP', DF089: 'PLATFORM', DF090: 'SECURITY', DF091: 'CHANGE', DF092: 'BUDGET'});
// Respuestas antiguas que ahora forman parte de otro campo: se borran al proyectar para que no queden dos versiones.
const CAPTURE_MERGED_LEGACY = Object.freeze(['DF014', 'DF015', 'DF029']);
const CAPTURE_UNIT = Object.freeze({min: 'MIN', h: 'H', d: 'D'});

function captureEmpty(v){return v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length)}
function captureClean(o){
  if(Array.isArray(o))return o.map(captureClean);
  if(o && typeof o === 'object')return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, captureClean(v)]).filter(([, v]) => !captureEmpty(v)));
  return o;
}
function capturePeriod(p){return p ? String(p).toUpperCase() : undefined}
function captureDuration(v){
  if(v && typeof v === 'object'){if(v.value === undefined || v.value === '')return undefined; return {value: Number(v.value), unit: CAPTURE_UNIT[v.unit] || String(v.unit || 'MIN').toUpperCase()}}
  return v === undefined || v === '' ? undefined : {value: Number(v), unit: 'MIN'};
}
function captureRate(r){
  if(typeof r === 'number')return {mode: 'PERCENT', value: r};
  if(!r || typeof r !== 'object' || r.value === undefined || r.value === '')return undefined;
  if(String(r.mode || 'percent').toLowerCase() === 'percent')return {mode: 'PERCENT', value: Number(r.value)};
  return captureClean({mode: 'COUNT', value: Number(r.value), period: capturePeriod(r.period)});
}
function capturePerson(id){return id === 'NO_CLEAR_OWNER' ? id : id ? {contact_id: id} : undefined}
function captureList(v){return Array.isArray(v) ? v : v ? [v] : []}

// ------------------------------------------------------------------ conversión única del formato antiguo
function captureDocFromLegacy(e){
  const a = e.answers || {}, det = e.answerDetails || {};
  const objectives = captureList(a.DF008), criteria = captureList(a.DF009);
  const concrete = [];
  for(const [fid, type] of Object.entries(CAPTURE_CONSTRAINT_FIELDS))captureList(a[fid]).forEach(option => concrete.push({type, option}));
  // Un tipo marcado en DF010 solo añade fila si ninguna opción lo concreta ya (sería la misma restricción dos veces).
  const constraints = [...new Set(captureList(a.DF010))].filter(type => !concrete.some(c => c.type === type)).map(type => ({type})).concat(concrete);
  const peak = a.DF023 && typeof a.DF023 === 'object' ? {value: Number(a.DF023.value), period: capturePeriod(a.DF023.period)} : undefined;
  const backlog = a.DF027 === 'NOT_MEASURED' ? a.DF027 : Number.isInteger(Number(a.DF027?.value ?? a.DF027)) && (a.DF027?.value ?? a.DF027) !== '' && (a.DF027?.value ?? a.DF027) !== undefined ? Number(a.DF027?.value ?? a.DF027) : undefined;
  const frictionIds = new Set((e.frictions || []).filter(f => f.status !== 'SUPERSEDED').map(f => f.id));
  return captureClean({
    contract_version: '1.0.0',
    engagement: {
      engagement_id: e.id, company_id: e.companyId, opportunity_id: e.opportunityId,
      primary_contact: capturePerson(a.DF006 || e.contactIds?.[0]),
      decision_makers: captureList(a.DF007).map(capturePerson).filter(Boolean),
      session_objectives: objectives.slice(0, 3).map(code => ({code})),
      success_criteria: criteria.slice(0, 3).map(code => ({code})),
      client_priority_friction_ids: captureList(a.DF096).filter(x => frictionIds.has(x)).slice(0, 5),
      next_step: det.DF098__action ? {action: det.DF098__action, owner: det.DF098__owner, due_date: det.DF098__date} : undefined,
      internal_notes: a.DF100
    },
    process: {
      name: a.DF011 || e.processName,
      trigger: a.DF012 ? {code: a.DF012, detail: det.DF012 || a.DF014} : undefined,
      outcome: a.DF013 ? {code: a.DF013, detail: det.DF013 || a.DF015} : undefined,
      owner: capturePerson(a.DF016), criticality: a.DF018 === undefined || a.DF018 === '' ? undefined : String(a.DF018),
      variants: [...captureList(a.DF020), ...captureList(a.DF029)].map(dimension => ({dimension})),
      volume: a.DF021 === undefined || a.DF021 === '' ? undefined : {value: Number(a.DF021), period: capturePeriod(a.DF022)},
      peak_volume: peak, sla: a.DF025 === 'NO_SLA' ? 'NO_SLA' : captureDuration(a.DF025), lead_time: captureDuration(a.DF026),
      backlog, first_time_wrong_rate: captureRate(a.DF028),
      future_outcomes: captureList(a.DF086).slice(0, 5).map((code, i) => ({code, rank: i + 1}))
    },
    constraints
  });
}
// Lo que la conversión no traslada, para avisar (mismo criterio que el importador de Python).
function captureLegacyLosses(e){
  const a = e.answers || {}, out = [];
  if(captureList(a.DF008).length > 3)out.push(`DF008: ${captureList(a.DF008).length} objetivos y el Master permite 3`);
  if(captureList(a.DF009).length > 3)out.push(`DF009: ${captureList(a.DF009).length} criterios y el Master permite 3`);
  if(captureList(a.DF086).length > 5)out.push(`DF086: ${captureList(a.DF086).length} resultados y el Master permite 5`);
  return out;
}

function captureDoc(e){
  if(!e)return null;
  if(!e.doc){
    e.doc = captureDocFromLegacy(e);
    const losses = captureLegacyLosses(e);
    if(losses.length && typeof audit === 'function')audit(`Conversión al contrato: ${losses.join('; ')}`);
    captureProjectLegacy(e);
  }
  return e.doc;
}

// ------------------------------------------------------------------ lectura y escritura por ruta del contrato
function captureGet(e, path){
  const doc = captureDoc(e), [def, prop] = path.split('.');
  return def === 'Root' ? doc[prop] : doc[CAPTURE_SECTION[def]]?.[prop];
}
function captureSet(e, path, value){
  const doc = captureDoc(e), [def, prop] = path.split('.');
  const host = def === 'Root' ? doc : (doc[CAPTURE_SECTION[def]] = doc[CAPTURE_SECTION[def]] || {});
  const v = captureClean(value);
  if(captureEmpty(v))delete host[prop]; else host[prop] = v;
  e.updatedAt = typeof now === 'function' ? now() : new Date().toISOString();
  captureProjectLegacy(e);
}

// ------------------------------------------------------------------ proyección temporal al formato antiguo (hasta F2)
function captureProjectLegacy(e){
  const d = e.doc || {}, en = d.engagement || {}, p = d.process || {};
  const a = e.answers = e.answers || {}, det = e.answerDetails = e.answerDetails || {};
  const set = (fid, v) => {if(captureEmpty(v))delete a[fid]; else a[fid] = v};
  const setDet = (key, v) => {if(captureEmpty(v))delete det[key]; else det[key] = v};
  const contact = r => r === 'NO_CLEAR_OWNER' ? r : r?.contact_id;
  const lower = x => x ? String(x).toLowerCase() : undefined;
  const duration = x => x === 'NO_SLA' ? x : x ? {value: x.value, unit: lower(x.unit)} : undefined;
  CAPTURE_MERGED_LEGACY.forEach(fid => delete a[fid]);

  if(en.company_id){e.companyId = en.company_id; const co = typeof companyById === 'function' ? companyById(en.company_id) : null; if(co?.name)a.DF001 = co.name}
  set('DF006', contact(en.primary_contact));
  if(contact(en.primary_contact))e.contactIds = [contact(en.primary_contact), ...(e.contactIds || []).filter(x => x !== contact(en.primary_contact))];
  set('DF007', (en.decision_makers || []).map(contact).filter(Boolean));
  set('DF008', (en.session_objectives || []).map(x => x.code));
  set('DF009', (en.success_criteria || []).map(x => x.code));
  set('DF096', en.client_priority_friction_ids);
  set('DF100', en.internal_notes);
  const ns = en.next_step;
  setDet('DF098__action', ns?.action); setDet('DF098__owner', ns?.owner); setDet('DF098__date', ns?.due_date);
  const nsLabel = ns?.action && typeof labelFrom === 'function' ? labelFrom('OS_NEXT_STEP', ns.action) : ns?.action;
  set('DF098', ns ? [nsLabel, ns.owner, ns.due_date && typeof formatDateEs === 'function' ? formatDateEs(ns.due_date) : ns.due_date].filter(Boolean).join(' — ') : undefined);

  set('DF011', p.name); if(p.name)e.processName = p.name;
  set('DF012', p.trigger?.code); setDet('DF012', p.trigger?.detail);
  set('DF013', p.outcome?.code); setDet('DF013', p.outcome?.detail);
  set('DF016', contact(p.owner));
  set('DF018', p.criticality);
  set('DF020', (p.variants || []).map(x => x.dimension));
  set('DF021', p.volume?.value); set('DF022', p.volume?.period);
  set('DF023', p.peak_volume ? {value: p.peak_volume.value, unit: 'case', period: lower(p.peak_volume.period)} : undefined);
  set('DF025', duration(p.sla)); set('DF026', duration(p.lead_time));
  set('DF027', p.backlog === 'NOT_MEASURED' ? p.backlog : p.backlog === undefined ? undefined : {value: p.backlog, mode: ''});
  const r = p.first_time_wrong_rate;
  set('DF028', r ? (r.mode === 'COUNT' ? {value: r.value, mode: 'count', period: lower(r.period)} : {value: r.value, unit: 'percent', mode: 'percent'}) : undefined);
  set('DF086', (p.future_outcomes || []).slice().sort((x, y) => (x.rank ?? 99) - (y.rank ?? 99)).map(x => x.code));

  const cons = d.constraints || [];
  set('DF010', [...new Set(cons.filter(c => c.type !== 'MUST_KEEP').map(c => c.type))]);
  for(const [fid, type] of Object.entries(CAPTURE_CONSTRAINT_FIELDS)){
    const opts = cons.filter(c => c.type === type && c.option).map(c => c.option);
    set(fid, fid === 'DF092' ? opts[0] : opts);
  }
  return e;
}

// ------------------------------------------------------------------ listas para las referencias de la página
function captureRefs(e){
  const name = c => typeof contactFullName === 'function' ? contactFullName(c) : (c.name || c.email || c.id);
  const contacts = (typeof state !== 'undefined' ? state.contacts || [] : []).filter(c => c.companyId === e.companyId && c.status !== 'Inactivo');
  const frictions = (e.frictions || []).filter(f => f.status !== 'SUPERSEDED');
  return {
    contacts: contacts.map(c => ({value: c.id, label: name(c) || c.id})),
    frictions: frictions.map(f => ({value: f.id, label: f.client_label || (typeof labelFrom === 'function' ? labelFrom('OS_FRICTION_TYPE', f.friction_type) : f.friction_type) || f.id}))
  };
}
// Campos del Master que el contrato conserva: los demás ya no se piden ni cuentan para el avance.
function captureKeptFieldIds(){
  const contract = typeof uiCatalog !== 'undefined' ? uiCatalog.contract : null;
  if(!contract)return null;
  if(contract.__keptIds)return contract.__keptIds;
  const ids = new Set();
  (function walk(n){
    if(Array.isArray(n))return n.forEach(walk);
    if(!n || typeof n !== 'object')return;
    if(typeof n['x-field-id'] === 'string')n['x-field-id'].split('+').forEach(x => ids.add(x));
    Object.values(n).forEach(walk);
  })(contract);
  Object.defineProperty(contract, '__keptIds', {value: ids, enumerable: false});
  return ids;
}
// [AUNEA-FE-CAPTURE-DOC-010] END
