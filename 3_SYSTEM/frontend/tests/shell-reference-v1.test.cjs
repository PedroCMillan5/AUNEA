// [AUNEA-UAT-SHELL-REFERENCE-010] START — Approved-reference shell contract
// PURPOSE: Hold the shell to the layout language the approved reference set defines — System skin, rail
//          structure, contextual top bar, workspace/inspector split, action bar and No-Reask provenance chip.
// SOURCE: Approved reference set 21+2 (IMG90-00-01, IMG90-00-02, IMG90-01) under DEC-056;
//         AUNEA_SYSTEM_90MIN_UI_SPEC_REVIEW_v1 §§3,5,11,17; DEC-040/044/048/049/050/051/056/059; reapertura S01 2026-12-12.
// INPUTS: ui-system.css, index.html, core/state.js, pages/diagnostic-stages.js, domain/no-reask.js, Diagnostic Master runtime schema.
// OUTPUTS: pass/fail assertions.
// SIDE_EFFECTS: none (read-only).
// CHANGE_RISK: MEDIUM.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'ui-system.css'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const stateJs = fs.readFileSync(path.join(root, 'core/state.js'), 'utf8');
const diagJs = fs.readFileSync(path.join(root, 'pages/diagnostic-stages.js'), 'utf8');
const noReaskJs = fs.readFileSync(path.join(root, 'domain/no-reask.js'), 'utf8');
const diagnosticSchema = JSON.parse(fs.readFileSync(path.join(root, 'data/diagnostic-master.min.json'), 'utf8'));

test('the System line palette from UI Spec §11 is declared as tokens', () => {
  for (const [tok, hex] of Object.entries({
    '--system': '#0F3B2E', '--sage': '#6FA885', '--system-soft': '#EAF2ED', '--beige': '#F2EDE3'
  })) {
    assert.match(css, new RegExp(`${tok}:${hex}`), `${tok} must equal ${hex} (UI Spec §11)`);
  }
});

test('TOKENS_AUNEA stays the base palette alongside the System line', () => {
  for (const [tok, hex] of Object.entries({ '--ink': '#1E1E1E', '--gold': '#D4AF37', '--bg': '#FAFAF8' })) {
    assert.match(css, new RegExp(`${tok}:${hex}`), `${tok} must still equal ${hex}`);
  }
});

test('the rail and the primary action use the System green the references show', () => {
  assert.match(css, /\.sidebar\{[^}]*background:var\(--system\)/, 'the rail is System green, not charcoal');
  assert.match(css, /\.btn-primary\{background:var\(--system\)/, 'the primary action is System green, not a gold gradient');
});

test('gold is an accent only: it no longer drives focus, selection or the primary action', () => {
  assert.doesNotMatch(css, /\.btn-primary\{background:linear-gradient\(120deg,var\(--gold-2\)/);
  assert.doesNotMatch(css, /box-shadow:0 0 0 3px rgba\(212,175,55/, 'the focus ring follows the System accent');
});

test('the shell exposes the reference regions', () => {
  for (const id of ['railHead', 'nav', 'breadcrumb', 'topbarContext', 'stepProgress', 'content', 'modalRoot']) {
    assert.match(html, new RegExp(`id="${id}"`), `index.html must expose #${id}`);
  }
  assert.match(html, /AUNEA SYSTEM/, 'the rail footer carries the AUNEA SYSTEM signature');
  assert.match(html, /SISTEMAS QUE<br>OPTIMIZAN TU NEGOCIO\./);
});

test('the rail carries no product version string', () => {
  const rail = html.slice(html.indexOf('<aside class="sidebar">'), html.indexOf('</aside>'));
  assert.doesNotMatch(rail, /2\.0\.0|REVIEW/i);
});

test('the nine session steps come from the canonical flow, not a hardcoded rail list', () => {
  assert.match(stateJs, /'__STAGES__'/, 'the rail expands the stage group from schema.flow');
  assert.match(stateJs, /function stageList\(\)\{return \(schema&&schema\.flow\)/);
  assert.doesNotMatch(stateJs, /\[\s*'diagnostico'\s*,\s*'◎'\s*,\s*'Diagnóstico 90m'\s*\]/);
});

test('the top bar switches to session chrome on session surfaces only', () => {
  assert.match(stateJs, /SESSION_SURFACE_PAGES\s*=\s*new Set\(\['diagnostico','proceso'\]\)/);
  assert.match(stateJs, /Consola interna/, 'the private-console marker is part of the session chrome (DEC-048/049)');
  assert.match(stateJs, /Paso \$\{i\+1\} de \$\{flow\.length\}/, 'step progress is derived from the flow length');
});

test('workspace, inspector, action bar and provenance chip exist as shared primitives', () => {
  for (const fn of ['function workspace(', 'function insCard(', 'function kvRows(', 'function actionBar(', 'function prefillChip(']) {
    assert.ok(stateJs.includes(fn), `${fn} must be a shared primitive, not repeated per page`);
  }
  for (const cls of ['.workspace{', '.inspector{', '.ins-card{', '.action-bar{', '.prefill-chip{', '.screen-id{', '.tabs{', '.kv{']) {
    assert.ok(css.includes(cls), `${cls} must be defined once in the shared stylesheet`);
  }
});

test('pageTop accepts the reference screen identifier', () => {
  assert.match(stateJs, /function pageTop\(title,subtitle,actions='',screenId=''\)/);
  assert.match(stateJs, /class="screen-id"/);
});

test('the stage clock reproduces the windows the UI spec states', () => {
  const flow = [{Minutos_objetivo:6},{Minutos_objetivo:6},{Minutos_objetivo:4}];
  const mins = n => `${String(n).padStart(2,'0')}:00`;
  const win = i => { let s=0; for(let k=0;k<i;k++) s+=flow[k].Minutos_objetivo; return `${mins(s)} – ${mins(s+flow[i].Minutos_objetivo)}`; };
  assert.equal(win(0), '00:00 – 06:00');
  assert.equal(win(2), '12:00 – 16:00');
  assert.match(stateJs, /function stageWindow\(i\)/);
  assert.match(stateJs, /String\(n\)\.padStart\(2,'0'\)/, 'the clock is mm:ss, not hh:mm');
});

test('each stage declares the approved reference it reproduces', () => {
  assert.match(diagJs, /STAGE_REFERENCE\s*=\s*\{S01:'I90-01'/);
  for (let n = 1; n <= 9; n++) assert.ok(diagJs.includes(`'I90-0${n}'`), `stage ${n} must name its reference`);
  assert.match(diagJs, /STAGE_CLIENT_STATE/);
  assert.match(diagJs, /C90-00/); assert.match(diagJs, /C90-04/);
});

// Reapertura 2026-12-12: S01 deja la composición IMG90-01 y pide sus campos al contrato con la hoja de elementos.
// Los datos de la empresa y del contacto se corrigen en el CRM, que es su único dueño.
test('S01 asks only the contract fields through the element sheet and leaves company data to the CRM', () => {
  assert.match(diagJs, /stageId==='S01'\?captureCompanyField\(e\):''/, 'the company is shown from the CRM, not asked');
  assert.match(diagJs, /type:'calculado',label:'Empresa'/);
  for (const gone of ['pg01Field(', 'data-pg01-company', 'data-pg01-contact', 'data-pg01-phone', 'PG01_DISCLOSURE_IDS', 'renderStageFields('])
    assert.ok(!diagJs.includes(gone), `${gone} belongs to the retired PG01 composition`);
  const S01 = diagnosticSchema.fields.filter(f => f.Stage_ID === 'S01').map(f => f.Field_ID);
  assert.deepEqual(S01, ['DF001','DF002','DF003','DF004','DF005','DF006','DF007','DF008','DF009','DF010'], 'the Master still defines S01; the contract decides what is asked');
});
test('Console keeps the reference identifier without a legacy mode wrapper',()=>{assert.match(stateJs,/function pageTop\(title,subtitle,actions='',screenId=''\)/);assert.doesNotMatch(html,/ui\/mode\.js/)});
test('Continuar on S01 still refuses to leave a required field behind', () => {
  // The gate reads requiredness and branch activity from the Diagnostic Master and only the fields the
  // contract keeps; it decides nothing itself and is wired into the Continuar button.
  assert.match(diagJs, /function blockStageAdvance\(e\)/);
  assert.match(diagJs, /f\.Stage_ID===sid&&f\.Requiredness==='REQUIRED_90M'&&\(!kept\|\|kept\.has\(f\.Field_ID\)\)&&questionVisible\(f,e\)&&!valuePresent\(effectiveValue\(f,e\)\)/);
  const shellJs = fs.readFileSync(path.join(root, 'ui/shell.js'), 'utf8');
  assert.match(shellJs, /blockStageAdvance\(e\)\)return;if\(i<schema\.flow\.length-1\)/, 'Continuar must consult the gate before advancing');
});// [AUNEA-UAT-SHELL-REFERENCE-010] END