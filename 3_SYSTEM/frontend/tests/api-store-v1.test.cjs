// [AUNEA-UAT-API-STORE-010] START — CRM en el servidor: reglas de reconciliación
// PURPOSE: Comprobar con un servidor simulado en memoria que el navegador y el crm-service convergen sin perder
//          cambios: altas, ediciones y bajas en cualquiera de los dos lados, campos que solo existen en el
//          servidor, fallos de validación y trabajo sin conexión.
// INPUTS: services/api-store.js; servidor CRM simulado con las mismas rutas (GET lista, PUT, DELETE).
// OUTPUTS: pass/fail. SIDE_EFFECTS: none.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const code = fs.readFileSync(path.join(__dirname, '..', 'services/api-store.js'), 'utf8');

function fakeServer(){
  const db = {companies: new Map(), contacts: new Map(), opportunities: new Map(), interactions: new Map()};
  const srv = {db, down: false, reject: null, calls: []};
  srv.fetch = async (url, opts = {}) => {
    if(srv.down)throw new TypeError('Failed to fetch');
    const [, coll, id] = url.replace('/api/crm', '').split('/').map(decodeURIComponent);
    const method = opts.method || 'GET';
    srv.calls.push(`${method} ${coll}${id ? '/' + id : ''}`);
    const res = (status, body) => ({ok: status < 300, status, json: async () => body});
    if(method === 'GET')return res(200, [...db[coll].values()]);
    if(method === 'PUT'){
      const body = JSON.parse(opts.body);
      if(srv.reject && srv.reject(coll, body))return res(422, {detail: {errors: ['email: forma no válida']}});
      const prev = db[coll].get(id);
      db[coll].set(id, {id, ...body, created_at: body.created_at || prev?.created_at || '2026-12-01T00:00:00Z', updated_at: '2026-12-12T00:00:00Z'});
      return res(200, db[coll].get(id));
    }
    if(method === 'DELETE'){db[coll].delete(id); return res(204, null)}
  };
  return srv;
}

function browser(srv, store = {}){
  const ctx = {
    console: {warn(){}, error(){}}, JSON, Object, Map, Set, Array, Date, String, isNaN, encodeURIComponent, Error, TypeError,
    STORAGE_KEY: 'aunea_internal_v1', toasts: [], renders: 0,
    state: {companies: [], contacts: [], opportunities: [], interactions: []},
    localStorage: {store, getItem(k){return this.store[k] ?? null}, setItem(k, v){this.store[k] = v}},
    fetch: (u, o) => srv.fetch(u, o), setTimeout: () => 0, clearTimeout(){},
    persisted: [], isClientDisplay: () => false, updateHeader(){}
  };
  ctx.persistRecoverySnapshot = reason => {ctx.persisted.push(reason); return true};
  ctx.toast = m => ctx.toasts.push(m);
  ctx.render = () => { ctx.renders++ };
  vm.createContext(ctx);
  vm.runInContext(code + '\n;globalThis.__sync = crmSync;', ctx);
  return ctx;
}
const sync = b => b.__sync('save');

test('primera conexión: lo que solo está en el navegador sube al servidor con el mismo identificador', async () => {
  const srv = fakeServer(), b = browser(srv);
  b.state.companies = [{id: 'CMP-1', name: 'Levante', status: 'Cliente', createdAt: '2026-09-01T00:00:00.000Z'}];
  b.state.contacts = [{id: 'CT-1', companyId: 'CMP-1', firstName: 'Elena', status: 'Activo'}];
  await sync(b);
  assert.equal(srv.db.companies.get('CMP-1').name, 'Levante');
  assert.equal(srv.db.contacts.get('CT-1').company_id, 'CMP-1');
  assert.equal(b.state.companies[0].createdAt, '2026-09-01T00:00:00.000Z', 'la fecha de alta del navegador se conserva');
  srv.calls.length = 0;
  await sync(b);
  assert.ok(!srv.calls.some(c => c.startsWith('PUT')), 'sin cambios no se reenvía nada');
});

test('un navegador nuevo (o tras borrar sus datos) recupera todo del servidor', async () => {
  const srv = fakeServer();
  const a = browser(srv);
  a.state.companies = [{id: 'CMP-1', name: 'Levante', status: 'Cliente'}];
  await sync(a);
  const b = browser(srv);
  await sync(b);
  assert.deepEqual(b.state.companies.map(c => c.name), ['Levante']);
  assert.ok(b.renders > 0);
});

test('cambios en un lado y en otro convergen; las bajas se propagan', async () => {
  const srv = fakeServer();
  const a = browser(srv), b = browser(srv);
  a.state.companies = [{id: 'CMP-1', name: 'Levante', status: 'Cliente'}, {id: 'CMP-2', name: 'Nexo', status: 'Prospecto'}];
  await sync(a); await sync(b);
  b.state.companies.find(c => c.id === 'CMP-1').notes = 'Editado en B';
  await sync(b);
  a.state.companies = a.state.companies.filter(c => c.id !== 'CMP-2');   // A borra CMP-2
  await sync(a);
  assert.equal(a.state.companies.find(c => c.id === 'CMP-1').notes, 'Editado en B', 'A recibe la edición de B');
  assert.ok(!srv.db.companies.has('CMP-2'), 'la baja de A llega al servidor');
  await sync(b);
  assert.deepEqual(b.state.companies.map(c => c.id), ['CMP-1'], 'y a B');
});

test('lo que el servidor guarda y las pantallas no usan no se pierde al editar', async () => {
  const srv = fakeServer();
  srv.db.opportunities.set('OP-1', {id: 'OP-1', title: 'Conector', stage: 'Reunión', amount_eur: 1500, product_ref: 'P0', contact_ids: []});
  const b = browser(srv);
  await sync(b);
  b.state.opportunities[0].stage = 'Propuesta';
  await sync(b);
  const got = srv.db.opportunities.get('OP-1');
  assert.equal(got.stage, 'Propuesta');
  assert.equal(got.amount_eur, 1500);
  assert.equal(got.product_ref, 'P0');
});

test('si el servidor rechaza un cambio, se avisa y el cambio no se pierde', async () => {
  const srv = fakeServer(), b = browser(srv);
  srv.reject = (coll, body) => coll === 'contacts' && body.email === 'malo';
  b.state.contacts = [{id: 'CT-1', firstName: 'Ana', email: 'malo'}];
  await sync(b);
  assert.equal(b.state.contacts[0].email, 'malo');
  assert.ok(b.toasts.some(t => t.includes('no aceptó') && t.includes('Ana')));
  srv.reject = null;
  await sync(b);
  assert.equal(srv.db.contacts.get('CT-1').email, 'malo', 'se reintenta en el siguiente guardado');
});

test('sin conexión se sigue trabajando y se envía al reconectar', async () => {
  const srv = fakeServer(), b = browser(srv);
  srv.down = true;
  await b.__sync('boot');                              // al abrir sin servidor se avisa una vez
  b.state.interactions = [{id: 'IN-1', type: 'Llamada', outcome: 'Avanza', occurredAt: '2026-12-10T10:30:00.000Z',
                           nextFollowUpAt: '2026-12-15T09:15:00.000Z'}];
  await sync(b);
  assert.ok(b.toasts.some(t => t.includes('Sin conexión')));
  srv.down = false;
  await sync(b);
  assert.equal(srv.db.interactions.get('IN-1').next_follow_up_at, '2026-12-15T09:15:00.000Z', 'se conserva la hora');
});

test('las fechas que el servidor devuelve en otro formato no provocan reenvíos', async () => {
  const srv = fakeServer();
  srv.db.interactions.set('IN-1', {id: 'IN-1', type: 'Reunión', outcome: 'Avanza', occurred_at: '2026-12-10T10:30:00Z', contact_ids: []});
  const b = browser(srv);
  await sync(b); srv.calls.length = 0; await sync(b);
  assert.ok(!srv.calls.some(c => c.startsWith('PUT')));
});
test('lo que trae el servidor se guarda por el guardado común, nunca escribiendo el estado a mano', async () => {
  // Escribirlo a mano dejaba desfasada la base de la reconciliación y el siguiente cambio de un estudio se perdía como «conflicto».
  const srv = fakeServer(), b = browser(srv);
  srv.db.companies.set('CMP-9', {id: 'CMP-9', name: 'Solo en el servidor', status: 'Cliente', created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z'});
  await sync(b);
  assert.equal(b.state.companies[0].id, 'CMP-9');
  assert.ok(b.persisted.includes('crm-sync'), 'se guarda con persistRecoverySnapshot');
  assert.equal(b.localStorage.getItem('aunea_internal_v1'), null, 'la sincronización no escribe el estado directamente');
});
// [AUNEA-UAT-API-STORE-010] END
