// [AUNEA-UAT-CAPTURE-PAGES-010] START — Páginas de la sesión sobre la hoja de elementos y el documento de captura
// PURPOSE: Comprobar sobre la aplicación real (jsdom) que S01, S02, S03, S08 y S09 piden solo los campos del contrato,
//          que los 3 casos se convierten, se dibujan y se leen sin pérdida, y que un cambio se guarda en el documento,
//          se proyecta al formato antiguo y reabre lo que dependía del dato anterior.
// SOURCE: contracts/aunea-diagnostic.schema.json 1.0.0; REVISION/DECISIONES_CAMPOS_Y_FLUJO.md; uat/cases/*.json.
// INPUTS: index.html, module-manifest.json, data/*.json, uat/cases/*.json.
// OUTPUTS: aserciones.
// SIDE_EFFECTS: ninguno.
// CHANGE_RISK: HIGH.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const {JSDOM, VirtualConsole} = require('jsdom');
const root = path.join(__dirname, '..'), read = p => fs.readFileSync(path.join(root, p), 'utf8');
const manifest = JSON.parse(read('module-manifest.json')).modules.sort((a, b) => a.order - b.order);
const CASES = ['invoices.json', 'unified-requests.json', 'email-orders.json'];
const STAGES = ['S01', 'S02', 'S03', 'S08', 'S09'];

function runtime(file){
  const errors = [], vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(String(e.message || e)));
  const dom = new JSDOM(read('index.html').replace(/<script[\s\S]*?<\/script>/g, ''), {url: 'http://localhost/index.html', runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: vc});
  const w = dom.window, ctx = dom.getInternalVMContext(), run = s => vm.runInContext(s, ctx);
  w.console = {...console, error: (...a) => errors.push(a.map(String).join(' '))};
  w.fetch = async () => ({ok: false, status: 503, json: async () => ({})});
  w.requestAnimationFrame = cb => {cb(); return 1};
  for(const m of manifest.filter(m => m.path !== 'boot.js'))run(read(m.path) + '\n//# sourceURL=' + m.path);
  run('schema=applyDiagnosticMasterV12(' + read('data/diagnostic-master.min.json') + ');uiSetCatalog(' + read('data/aunea-diagnostic.schema.json') + ',schema);');
  const row = run('uat3Seed(' + read('uat/cases/' + file) + ')');
  run('state.companies.push(' + JSON.stringify(row.company) + ');state.contacts.push(...' + JSON.stringify(row.contacts) + ');state.engagements.push(' + JSON.stringify(row.engagement) + ');state.activeEngagementId=' + JSON.stringify(row.engagement.id) + ';state.activePage="diagnostico";');
  return {w, run, errors, row};
}
const json = (run, expr) => JSON.parse(run('JSON.stringify(' + expr + ')') ?? 'null');
// Las elecciones múltiples no tienen orden: se comparan como conjuntos.
function norm(v){
  if(Array.isArray(v))return v.map(norm).map(x => JSON.stringify(x)).sort();
  if(v && typeof v === 'object')return Object.fromEntries(Object.keys(v).sort().map(k => [k, norm(v[k])]));
  return v;
}

test('each question page asks only contract fields kept by the review, and S04–S07 keep their own cards', () => {
  const contract = JSON.parse(read('data/aunea-diagnostic.schema.json'));
  const {run} = runtime(CASES[0]);
  const stages = json(run, 'CAPTURE_STAGE_FIELDS');
  assert.deepEqual(Object.keys(stages), STAGES);
  for(const p of Object.values(stages).flat()){
    const [def, prop] = p.split('.');
    const node = def === 'Root' ? contract.properties[prop] : contract.$defs[def]?.properties?.[prop];
    assert.ok(node, `${p} existe en el contrato`);
  }
  const asked = Object.values(stages).flat().map(p => run(`uiSpecFor(${JSON.stringify(p)}).fid`)).join('+').split('+');
  for(const gone of ['DF002', 'DF003', 'DF004', 'DF005', 'DF014', 'DF015', 'DF019', 'DF024', 'DF029', 'DF030', 'DF087', 'DF088', 'DF089', 'DF090', 'DF091', 'DF092', 'DF097', 'DF099'])
    assert.ok(!asked.includes(gone), `${gone} ya no se pregunta en estas páginas`);
});

for(const file of CASES){
  test(`${file}: the case converts once, every stage draws it with the element sheet and reads it back unchanged`, () => {
    const {w, run, errors} = runtime(file);
    const doc = json(run, 'captureDoc(currentEng())');
    assert.equal(doc.contract_version, '1.0.0');
    for(const stage of STAGES){
      run(`currentEng().stageId='${stage}';render()`);
      const form = w.document.querySelector(`[data-capture-form="${stage}"]`);
      assert.ok(form, `${stage} dibuja su formulario`);
      for(const p of json(run, `CAPTURE_STAGE_FIELDS.${stage}`)){
        assert.ok(form.querySelector(`[data-el="${p}"]`), `${stage}: ${p} se dibuja con la hoja`);
        const back = json(run, `uiReadField(document.querySelector('[data-capture-form]'),__captureSpecs[${JSON.stringify(p)}])`);
        const stored = json(run, `captureGet(currentEng(),${JSON.stringify(p)})`);
        assert.deepEqual(norm(back), norm(stored), `${file} ${p}: lo que se lee es lo guardado`);
      }
    }
    assert.deepEqual(errors, []);
  });

  test(`${file}: projecting the document to the old format and converting it again gives the same document`, () => {
    const {run} = runtime(file);
    const doc = json(run, 'captureDoc(currentEng())');
    const again = json(run, '(()=>{const e=currentEng();captureProjectLegacy(e);return captureDocFromLegacy(e)})()');
    for(const sec of ['engagement', 'process'])assert.deepEqual(norm(again[sec]), norm(doc[sec]), sec);
    assert.deepEqual(norm(again.constraints), norm(doc.constraints));
    assert.equal(json(run, 'currentEng().answers.DF029'), null, 'lo fusionado no queda duplicado en el formato antiguo');
  });
}

test('a change on the page goes to the document, reaches the old format and reopens what depended on it', () => {
  const {w, run} = runtime(CASES[0]);
  run("currentEng().confirmedAsIs=true;currentEng().layerConfirmations={map:true};currentEng().diagnosticOutput={stale:true};currentEng().stageId='S03';render()");
  const input = w.document.querySelector('[data-el="Process.volume"] [data-el-part="value"]');
  input.value = '175';
  input.dispatchEvent(new w.Event('change', {bubbles: true}));
  assert.equal(json(run, 'currentEng().doc.process.volume.value'), 175);
  assert.equal(json(run, 'currentEng().answers.DF021'), 175, 'DF021 sigue siendo escalar en la proyección');
  assert.equal(json(run, 'currentEng().answers.DF022'), 'MONTH');
  assert.equal(json(run, 'currentEng().diagnosticOutput'), null, 'el resultado calculado con el volumen anterior se descarta');
  assert.notEqual(json(run, 'currentEng().confirmedAsIs'), true, 'la confirmación del AS-IS se reabre');
  assert.equal(json(run, 'state.dirty'), true);
});

test('the single constraints list offers, in each row, only the options of the type chosen in that row', () => {
  const {w, run} = runtime(CASES[0]);
  run("currentEng().stageId='S08';render()");
  const box = w.document.querySelector('[data-el="Root.constraints"]');
  w.document.querySelector('[data-el="Root.constraints"] [data-el-add-row]').click();
  const rows = box.querySelectorAll('tbody tr[data-el-row]'), last = rows[rows.length - 1], n = last.dataset.elRow;
  const option = w.document.querySelector(`[data-aunea-select-option="Root.constraints__${n}__type__value"][data-value="PLATFORM"]`);
  assert.ok(option, 'el tipo PLATFORM se elige con el desplegable único');
  option.click();
  const cell = w.document.querySelector(`[data-el="Root.constraints__${n}__option"]`);
  const offered = [...cell.querySelectorAll('[data-aunea-select-option],[data-el-segment]')].map(x => x.dataset.value || x.dataset.elSegment).filter(Boolean).sort();
  const platform = json(run, "uiOptionsFor({$ref:'#/$defs/OS_PLATFORM_PREFERENCE'}).map(o=>o.value)").sort();
  assert.deepEqual(offered, platform, 'la columna Opción muestra solo las opciones de plataforma');
  const saved = json(run, 'currentEng().doc.constraints');
  assert.ok(saved.some(c => c.type === 'PLATFORM' && !c.option), 'la fila nueva queda guardada con su tipo');
});
// [AUNEA-UAT-CAPTURE-PAGES-010] END
