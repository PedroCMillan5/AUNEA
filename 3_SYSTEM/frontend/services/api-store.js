// [AUNEA-FE-API-STORE-010] START — CRM guardado en el servidor (fase F1)
// PURPOSE: Empresas, contactos, oportunidades e interacciones viven en el crm-service. El navegador guarda una
//          copia de trabajo (la usan la ventana del editor y la de cliente para hablarse) y el servidor manda.
// SOURCE: REVISION/ARQUITECTURA_MICROSERVICIOS_Y_UNIFICACION.md, F1; services/crm.
// INPUTS: state.{companies,contacts,opportunities,interactions}; /api/crm en el mismo origen (puerta de entrada).
// OUTPUTS: los mismos arreglos, reconciliados con el servidor.
// SIDE_EFFECTS: peticiones HTTP; localStorage[CRM_SYNC_KEY] con lo último que se sabe que tiene el servidor.
// CHANGE_RISK: HIGH.
// Reconciliación a tres bandas por registro: lo último sincronizado, lo local y lo del servidor.
//   · Solo cambió lo local → se envía.     · Solo cambió el servidor → se toma.
//   · Cambiaron los dos → gana lo local (se avisa).  · Borrado en un lado sin cambios en el otro → se borra.
// Si no hay servidor, todo sigue funcionando en el navegador y se envía al volver a conectar.
const CRM_API_BASE = '/api/crm';
const CRM_SYNC_KEY = 'aunea_crm_synced_v1';
const CRM_COLLECTIONS = ['companies', 'contacts', 'opportunities', 'interactions'];
const CRM_FIELDS = {
  companies: [['name', 'name'], ['tradeName', 'trade_name'], ['taxId', 'tax_id'], ['sector', 'sector'],
    ['employeeCount', 'employee_count'], ['country', 'country'], ['orgType', 'org_type'], ['website', 'website'],
    ['status', 'status'], ['entryChannel', 'entry_channel'], ['owner', 'owner'], ['notes', 'notes'],
    ['primaryContactId', 'primary_contact_id'], ['createdAt', 'created_at']],
  contacts: [['companyId', 'company_id'], ['firstName', 'first_name'], ['lastName', 'last_name'], ['role', 'role'],
    ['email', 'email'], ['phone', 'phone'], ['language', 'language'], ['country', 'country'], ['status', 'status'],
    ['nextAction', 'next_action'], ['notes', 'notes'], ['createdAt', 'created_at']],
  opportunities: [['companyId', 'company_id'], ['contactIds', 'contact_ids'], ['title', 'title'], ['stage', 'stage'],
    ['source', 'source'], ['owner', 'owner'], ['notes', 'notes'], ['createdAt', 'created_at']],
  interactions: [['companyId', 'company_id'], ['contactIds', 'contact_ids'], ['opportunityId', 'opportunity_id'],
    ['engagementId', 'engagement_id'], ['type', 'type'], ['channel', 'channel'], ['direction', 'direction'],
    ['subject', 'subject'], ['summary', 'summary'], ['outcome', 'outcome'], ['occurredAt', 'occurred_at'],
    ['nextFollowUpAt', 'next_follow_up_at'], ['evidenceRef', 'evidence_ref'], ['createdAt', 'created_at']]
};
const CRM_DATETIMES = new Set(['occurred_at', 'next_follow_up_at', 'created_at']);
const crmSyncState = {online: false, running: null, again: false, conflictNotified: false, lastError: null};

function crmEmpty(v){return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)}
// Navegador → servidor. Lo que el servidor guarda y las pantallas no usan (p. ej. el importe de una
// oportunidad que vino de Airtable) viaja en `_api` y se devuelve intacto.
function crmToApi(coll, rec){
  const out = {...(rec._api || {})};
  for(const [local, api] of CRM_FIELDS[coll]){
    let v = rec[local];
    if(CRM_DATETIMES.has(api) && !crmEmpty(v)){const d = new Date(v); v = isNaN(d) ? v : d.toISOString()}
    if(crmEmpty(v))delete out[api]; else out[api] = v;
  }
  return Object.fromEntries(Object.keys(out).sort().map(k => [k, out[k]]));
}
// Servidor → navegador. `previous` conserva lo que solo existe en el navegador (fecha de alta, campos de UI).
function crmFromApi(coll, row, previous){
  const known = new Set(CRM_FIELDS[coll].map(([, api]) => api));
  const rec = {...(previous || {}), id: row.id};
  for(const [local, api] of CRM_FIELDS[coll]){
    if(crmEmpty(row[api]))delete rec[local]; else rec[local] = row[api];
  }
  const extra = Object.fromEntries(Object.entries(row).filter(([k]) => !known.has(k) && !['id', 'updated_at'].includes(k)));
  if(Object.keys(extra).length)rec._api = extra; else delete rec._api;
  if(coll === 'opportunities' && row.updated_at)rec.updatedAt = row.updated_at;
  return rec;
}
const crmKey = (coll, rec) => JSON.stringify(crmToApi(coll, rec));

function crmLoadSynced(){try{return JSON.parse(localStorage.getItem(CRM_SYNC_KEY) || 'null')}catch{return null}}
function crmSaveSynced(s){localStorage.setItem(CRM_SYNC_KEY, JSON.stringify(s))}

async function crmFetch(path, opts = {}){
  const r = await fetch(CRM_API_BASE + path, {...opts, headers: {'Content-Type': 'application/json'}, cache: 'no-store'});
  if(!r.ok){
    let detail = '';
    try{detail = (await r.json())?.detail?.errors?.join(' · ') || ''}catch{}
    const err = new Error(detail || `HTTP ${r.status}`); err.status = r.status; throw err;
  }
  return r.status === 204 ? null : r.json();
}

// Decide, colección a colección, qué se envía, qué se borra en el servidor y cómo queda el navegador.
function crmReconcile(coll, localList, serverRows, syncedColl){
  const local = new Map((localList || []).map(r => [r.id, r]));
  const server = new Map(serverRows.map(r => [r.id, r]));
  const result = [], push = [], remove = [], conflicts = [];
  for(const id of new Set([...server.keys(), ...local.keys()])){
    const l = local.get(id), s = server.get(id), base = syncedColl ? syncedColl[id] : undefined;
    const sRec = s ? crmFromApi(coll, s, l) : null;
    const lKey = l ? crmKey(coll, l) : undefined, sKey = sRec ? crmKey(coll, sRec) : undefined;
    if(l && s){
      if(lKey === sKey || lKey === base)result.push(sRec);           // igual, o solo cambió el servidor
      else {result.push(l); push.push(l); if(sKey !== base && base !== undefined)conflicts.push(id)}
    } else if(l){                                                     // no está en el servidor
      if(base === undefined || lKey !== base){result.push(l); push.push(l)}   // nuevo, o editado tras borrarse
    } else if(s){                                                     // no está en el navegador
      if(base !== undefined && sKey === base)remove.push(id);         // se borró aquí
      else result.push(sRec);                                         // nuevo en el servidor
    }
  }
  return {result, push, remove, conflicts};
}

async function crmSyncOnce(){
  const synced = crmLoadSynced() || {};
  const plans = {};
  for(const coll of CRM_COLLECTIONS){
    plans[coll] = crmReconcile(coll, state[coll], await crmFetch('/' + coll), synced[coll]);
  }
  const errors = [], next = {};
  const ok = {};
  for(const coll of CRM_COLLECTIONS){                                // altas y cambios: padres antes que hijos
    ok[coll] = new Map();
    for(const rec of plans[coll].push){
      try{ok[coll].set(rec.id, await crmFetch(`/${coll}/${encodeURIComponent(rec.id)}`, {method: 'PUT', body: JSON.stringify(crmToApi(coll, rec))}))}
      catch(err){errors.push(`${crmLabel(coll, rec)}: ${err.message}`)}
    }
  }
  for(const coll of [...CRM_COLLECTIONS].reverse()){                 // bajas: hijos antes que padres
    for(const id of plans[coll].remove){
      try{await crmFetch(`/${coll}/${encodeURIComponent(id)}`, {method: 'DELETE'})}
      catch(err){if(err.status !== 404)errors.push(`${coll} ${id}: ${err.message}`)}   // sigue en el servidor y vuelve a aparecer
    }
  }
  // Lo que el servidor tiene ahora, como base de la próxima reconciliación.
  for(const coll of CRM_COLLECTIONS){
    const rows = await crmFetch('/' + coll);
    next[coll] = Object.fromEntries(rows.map(r => {
      const prev = (state[coll] || []).find(x => x.id === r.id);
      return [r.id, crmKey(coll, crmFromApi(coll, r, prev))];
    }));
    const byId = new Map(plans[coll].result.map(r => [r.id, r]));
    // Lo que falló al enviarse se queda como está en el navegador; lo demás, como lo devolvió el servidor.
    const failed = new Set(plans[coll].push.filter(r => !ok[coll].has(r.id)).map(r => r.id));
    state[coll] = rows.map(r => failed.has(r.id) ? byId.get(r.id) : crmFromApi(coll, r, byId.get(r.id)))
      .concat([...byId.values()].filter(r => failed.has(r.id) && !rows.some(x => x.id === r.id)));
    for(const id of failed)delete next[coll][id];
  }
  crmSaveSynced(next);
  const conflicts = CRM_COLLECTIONS.flatMap(c => plans[c].conflicts);
  return {errors, conflicts, changed: CRM_COLLECTIONS.some(c => plans[c].push.length || plans[c].remove.length)};
}
function crmLabel(coll, rec){
  return {companies: 'Empresa', contacts: 'Contacto', opportunities: 'Oportunidad', interactions: 'Interacción'}[coll]
    + ' «' + (rec.name || [rec.firstName, rec.lastName].filter(Boolean).join(' ') || rec.title || rec.subject || rec.id) + '»';
}

// Una sola sincronización a la vez; si llega otra petición mientras tanto, se repite al terminar.
async function crmSync(reason = 'save'){
  if(typeof isClientDisplay === 'function' && isClientDisplay())return null;
  if(crmSyncState.running){crmSyncState.again = true; return crmSyncState.running}
  // Con un formulario abierto no se cambia nada debajo: se reintenta al cerrarlo.
  if(typeof document !== 'undefined' && document.querySelector('#modalRoot .modal')){setTimeout(() => crmSync(reason), 1500); return null}
  crmSyncState.running = (async () => {
    try{
      const before = JSON.stringify(CRM_COLLECTIONS.map(c => state[c]));
      const res = await crmSyncOnce();
      if(!crmSyncState.online){crmSyncState.online = true; updateHeader(); if(reason !== 'boot')toast('Conectado con el servidor: el CRM se guarda en la base de datos.')}
      if(res.errors.length){
        crmSyncState.lastError = res.errors[0];
        toast(`El servidor no aceptó ${res.errors.length} cambio(s) del CRM: ${res.errors[0]}`);
        console.warn('AUNEA_CRM_SYNC_REJECTED', res.errors);
      } else crmSyncState.lastError = null;
      if(res.conflicts.length && !crmSyncState.conflictNotified){
        crmSyncState.conflictNotified = true;
        toast('Otro usuario cambió registros que tú también habías cambiado. Se han guardado tus cambios.');
      }
      if(JSON.stringify(CRM_COLLECTIONS.map(c => state[c])) !== before){
        // Por el guardado común (reconcilia con el disco y fija la base): escribir el estado a mano dejaba la base
        // desfasada y el siguiente cambio de un estudio se tomaba por un conflicto entre ventanas.
        __auneaPersistBeforeApi('crm-sync');
        render();
      }
      return res;
    }catch(err){
      if(crmSyncState.online || reason === 'boot')toast('Sin conexión con el servidor: los cambios del CRM se guardan en este navegador y se enviarán al reconectar.');
      crmSyncState.online = false;
      if(typeof updateHeader === 'function')updateHeader();
      console.warn('AUNEA_CRM_SYNC_OFFLINE', err);
      return null;
    }finally{
      crmSyncState.running = null;
      if(crmSyncState.again){crmSyncState.again = false; crmSync('again')}
    }
  })();
  return crmSyncState.running;
}

// Cada guardado local que sale bien lanza una sincronización (con una pequeña espera para agrupar cambios).
let __auneaCrmSyncTimer = null;
const __auneaPersistBeforeApi = persistRecoverySnapshot;
persistRecoverySnapshot = function(reason){
  const ok = __auneaPersistBeforeApi(reason);
  if(ok && reason !== 'beforeunload'){clearTimeout(__auneaCrmSyncTimer); __auneaCrmSyncTimer = setTimeout(() => crmSync('save'), 600)}
  return ok;
};
if(typeof document !== 'undefined' && typeof location !== 'undefined' && /^https?:$/.test(location.protocol)){
  document.addEventListener('DOMContentLoaded', () => crmSync('boot'));
  window.addEventListener('online', () => crmSync('online'));
}
// [AUNEA-FE-API-STORE-010] END
