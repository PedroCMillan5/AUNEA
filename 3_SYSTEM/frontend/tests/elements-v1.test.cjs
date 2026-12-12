// [AUNEA-UAT-UI-ELEMENTS-010] START — Hoja única de elementos (DS-020)
// PURPOSE: Cada campo del contrato tiene un tipo de elemento de la hoja, y todos los valores de los 3 casos
//          reales se dibujan y se leen de vuelta idénticos (nada se pierde al pasar por la interfaz).
// INPUTS: ui/elements.js; data/aunea-diagnostic.schema.json; data/diagnostic-master.min.json; ../../contracts/examples.
// OUTPUTS: pass/fail. SIDE_EFFECTS: none.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const contract = JSON.parse(read('data/aunea-diagnostic.schema.json'));
const master = JSON.parse(read('data/diagnostic-master.min.json'));
const examples = ['invoices', 'unified-requests', 'email-orders'].map(n =>
  JSON.parse(fs.readFileSync(path.join(root, '../../contracts/examples', `${n}.snapshot.json`), 'utf8')));

function page(){
  const dom = new JSDOM('<!doctype html><body><div id="root"></div></body>', {runScripts: 'outside-only'});
  dom.window.eval(read('ui/elements.js') + '\n;window.__ui={uiSetCatalog,uiSpecFor,uiField,uiReadField,uiElementType,UI_ELEMENT_TYPES};');
  const ui = dom.window.__ui;
  ui.uiSetCatalog(contract, master);
  return {dom, ui, root: dom.window.document.getElementById('root')};
}
const SECTIONS = {engagement: 'Engagement', process: 'Process', steps: 'Step', frictions: 'Friction', risks: 'Risk',
  risk_profile: 'RiskProfile', economics: 'Economics'};

test('cada campo del contrato tiene un tipo de la hoja (10 tipos, ninguno inventado por una pantalla)', () => {
  const {ui} = page();
  const types = new Set(Object.keys(ui.UI_ELEMENT_TYPES));
  assert.equal(types.size, 10);
  const used = {};
  for(const [name, def] of Object.entries(contract.$defs)){
    for(const [prop, node] of Object.entries(def.properties || {})){
      if(!node['x-field-id'])continue;
      const t = ui.uiSpecFor(`${name}.${prop}`).type;
      assert.ok(types.has(t), `${name}.${prop} → ${t}`);
      used[t] = (used[t] || 0) + 1;
    }
  }
  assert.ok(Object.keys(used).length >= 8, JSON.stringify(used));
});

test('los valores de los 3 casos reales se dibujan y se leen idénticos', () => {
  const failures = [];
  for(const ex of examples){
    const refs = {steps: ex.steps.map(s => ({value: s.step_id, label: s.name})), frictions: ex.frictions.map(f => ({value: f.friction_id, label: f.type})),
      contacts: [...new Set(JSON.stringify(ex).match(/"contact_id":"[^"]+"/g).map(x => x.slice(14, -1)))].map(value => ({value, label: value}))};
    const records = [];
    for(const [sec, def] of Object.entries(SECTIONS)){
      const v = ex[sec];
      if(Array.isArray(v))v.forEach(item => records.push([def, item])); else if(v)records.push([def, v]);
    }
    for(const [def, obj] of records){
      for(let [prop, value] of Object.entries(obj)){
        const node = contract.$defs[def].properties[prop];
        if(!node || !node['x-field-id'] || value === null)continue;
        const {ui, root} = page();
        const spec = ui.uiSpecFor(`${def}.${prop}`, {}, refs);
        if(spec.type === 'calculado')continue;
        root.innerHTML = ui.uiField(spec, value);
        let back = JSON.parse(JSON.stringify(ui.uiReadField(root, spec) ?? null));
        // Una elección múltiple es un conjunto: el orden no es un dato (si lo fuera, el contrato lleva «rank»).
        const key = x => JSON.stringify(x);
        if(spec.type === 'eleccion_multiple' && Array.isArray(back)){back = [...back].sort((a, b) => key(a) < key(b) ? -1 : 1); value = [...value].sort((a, b) => key(a) < key(b) ? -1 : 1)}
        try{assert.deepEqual(back, value)}catch{failures.push(`${def}.${prop} (${spec.type}): ${JSON.stringify(value)} → ${JSON.stringify(back)}`)}
      }
    }
  }
  assert.deepEqual(failures, []);
});

test('estados comunes: obligatorio, error, deshabilitado y no disponible', () => {
  const {ui, root} = page();
  const spec = ui.uiSpecFor('Process.volume', {error: 'Indica el volumen', unknown: true});
  assert.deepEqual(ui.uiSpecFor('Process.sla').specials.map(x => x.label), ['No hay tiempo objetivo']);
  root.innerHTML = ui.uiField(spec, 'UNKNOWN');
  const box = root.querySelector('[data-el="Process.volume"]');
  assert.ok(box.classList.contains('field-pending'));
  assert.ok(box.querySelector('.required-mark'));
  assert.equal(box.querySelector('.el-error').textContent, 'Indica el volumen');
  assert.equal(ui.uiReadField(root, spec), 'UNKNOWN');
});

test('ninguna pantalla define su propio desplegable fuera de la hoja (salvo las pendientes de migrar)', () => {
  // Deuda conocida: las pantallas del CRM aún dibujan su propio desplegable. Se quitan de aquí al migrarlas.
  const PENDING = new Set(['pages/crm-contacts.js', 'pages/crm-opportunities.js', 'pages/crm-companies.js',
    'pages/crm-interactions.js', 'domain/company.js', 'domain/contact.js', 'core/state.js']);
  const offenders = [];
  for(const dir of ['pages', 'domain', 'ui', 'core', 'services']){
    for(const f of fs.readdirSync(path.join(root, dir)).filter(f => f.endsWith('.js'))){
      const rel = `${dir}/${f}`;
      if(rel === 'ui/elements.js' || PENDING.has(rel))continue;
      if(/<details class=\\?["'`]aunea-select/.test(read(rel)))offenders.push(rel);
    }
  }
  assert.deepEqual(offenders, []);
});
// [AUNEA-UAT-UI-ELEMENTS-010] END

test('tabla: añadir y quitar filas desde la propia hoja', () => {
  const {dom, ui, root} = page();
  const spec = ui.uiSpecFor('Economics.tool_costs');
  root.innerHTML = ui.uiField(spec, [{tool: 'ERP', eur: 100, period: 'MONTH'}]);
  const click = el => el.dispatchEvent(new dom.window.MouseEvent('click', {bubbles: true}));
  click(root.querySelector('[data-el-add-row]'));
  root.querySelector('[data-el="Economics.tool_costs__1__tool"] input').value = 'Excel';
  root.querySelector('[data-el="Economics.tool_costs__1__eur"] input').value = '20';
  assert.deepEqual(JSON.parse(JSON.stringify(ui.uiReadField(root, spec))), [{tool: 'ERP', eur: 100, period: 'MONTH'}, {tool: 'Excel', eur: 20}]);
  click(root.querySelectorAll('[data-el-remove-row]')[1]);    // quita la fila añadida
  assert.equal(ui.uiReadField(root, spec).length, 1);
});

test('la evidencia es siempre una lista, también dentro de una tabla', () => {
  const {ui} = page();
  const col = ui.uiSpecFor('Economics.tool_costs').columns.find(c => c.key === 'evidence');
  assert.equal(col.type, 'eleccion');
  assert.equal(col.label, 'Evidencia');
  assert.ok(col.options.length >= 5);
});
