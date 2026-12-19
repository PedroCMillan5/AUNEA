// [AUNEA-UAT-MODULE-MANIFEST-010] START — Layered module manifest / load-order contract
// PURPOSE: Keep index.html and the on-disk layered runtime in agreement with module-manifest.json, so a
//          module cannot be added, moved or reordered without the load-order contract being updated too.
// SOURCE: PROJECT_RULES.md v1.5; CODE_CONVENTIONS.md §4 (a responsibility keeps its Block_ID when moved).
// INPUTS: module-manifest.json; index.html; the frontend tree.
// OUTPUTS: pass/fail assertions.
// SIDE_EFFECTS: none (read-only).
// CHANGE_RISK: HIGH.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const contractSource=require('./contract-source.cjs');

const root = path.join(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'module-manifest.json'), 'utf8'));
const modules = manifest.modules;
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

const LAYERS = new Set(['core', 'services', 'domain', 'ui', 'pages', 'uat', 'boot']);

test('every module declared in the manifest exists on disk', () => {
  const missing = modules.filter(m => !fs.existsSync(path.join(root, m.path))).map(m => m.path);
  assert.deepEqual(missing, [], `manifest declares modules that do not exist:\n${missing.join('\n')}`);
});

test('every runtime .js on disk is declared in the manifest', () => {
  const declared = new Set(modules.map(m => m.path));
  const found = [];
  (function walk(dir, rel) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', 'tests', 'data'].includes(entry.name)) continue;
      const next = path.join(dir, entry.name);
      const nextRel = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(next, nextRel);
      else if (entry.name.endsWith('.js')) found.push(nextRel);
    }
  })(root, '');
  const undeclared = found.filter(f => !declared.has(f));
  assert.deepEqual(undeclared, [], `runtime modules missing from module-manifest.json:\n${undeclared.join('\n')}`);
});

test('index.html loads exactly the manifest modules, in the declared order', () => {
  const loaded = [...indexHtml.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(loaded, modules.map(m => m.path),
    'index.html script order must match module-manifest.json exactly — load order is a contract, not a detail');
});

test('every module is deferred so the shared global scope is populated in order', () => {
  const tags = [...indexHtml.matchAll(/<script src="[^"]+"([^>]*)>/g)].map(m => m[1]);
  const notDeferred = tags.filter(attrs => !/\bdefer\b/.test(attrs));
  assert.equal(notDeferred.length, 0, 'every runtime script must be deferred');
});

test('each module declares a known layer and carries its Block_ID marker', () => {
  const problems = [];
  for (const m of modules) {
    if (!LAYERS.has(m.layer)) problems.push(`${m.path}: unknown layer "${m.layer}"`);
    const code = fs.readFileSync(path.join(root, m.path), 'utf8');
    if (!code.includes(`[${m.block_id}] START`)) problems.push(`${m.path}: missing START marker for ${m.block_id}`);
    if (!code.includes(`[${m.block_id}] END`)) problems.push(`${m.path}: missing END marker for ${m.block_id}`);
  }
  assert.deepEqual(problems, [], problems.join('\n'));
});

test('module filenames carry no version suffix', () => {
  // DEC-043: versions live in the release manifest, not in identifiers. A "-v1" in a filename is the
  // start of the v1/v2/v3 accumulation the release rules exist to prevent.
  const versioned = modules.map(m => m.path).filter(p => /-v\d+(\.\d+)*\.js$/.test(p));
  assert.deepEqual(versioned, [], `module filenames must not encode a version:\n${versioned.join('\n')}`);
});

test('manifest order values are contiguous and start at 1', () => {
  // 2026-12-16: el campo `order` se retira. Solo existia para comprobarse contra su propio
  // indice, no lo leia nadie mas, y obligaba a renumerar los modulos posteriores en cada
  // insercion: un cambio de una linea se convertia en un diff de nueve. El orden es la
  // posicion en el array, y el contrato real lo fija la prueba de index.html de aqui arriba.
  assert.deepEqual(modules.filter(m => 'order' in m), [],
    'module-manifest.json ya no lleva `order`: el orden es la posicion en el array');
});

test('internal-work event registration is separated from views and loaded before boot',()=>{
  const eventsPath='pages/internal-work-events.js';
  const eventsIndex=modules.findIndex(m=>m.path===eventsPath);
  const bootIndex=modules.findIndex(m=>m.path==='boot.js');
  const viewsIndex=modules.findIndex(m=>m.path==='pages/results.js');
  const tobeIndex=modules.findIndex(m=>m.path==='pages/tobe.js');
  const outputReviewIndex=modules.findIndex(m=>m.path==='domain/output-review.js');
  assert.ok(eventsIndex>viewsIndex&&eventsIndex>tobeIndex&&eventsIndex>outputReviewIndex);
  const aiIndex=modules.findIndex(m=>m.path==='domain/internal-ai-pilot.js');
  assert.equal(eventsIndex+1,aiIndex,'event module must define handlers before IA decorator reads them');
  assert.ok(bootIndex>aiIndex,'both modules must load before startup');
  const results=fs.readFileSync(path.join(root,'pages/results.js'),'utf8');
  const events=fs.readFileSync(path.join(root,eventsPath),'utf8');
  assert.doesNotMatch(results,/function registerInternalWorkPages\(/,
    'Views cannot also own UI event registration');
  assert.match(events,/function registerInternalWorkPages\(/);
  assert.match(results,/__AUNEA_INTERNAL_WORK_EVENTS_MODULE__/,
    'test-only source oracle must preserve event composition');
  assert.equal((events.match(/function registerInternalWorkPages\(/g)||[]).length,1);
});

test('PG11 global overview is a single read-only module loaded before work handlers',()=>{
  const global='pages/tobe-global.js',workspace='pages/tobe.js',
    handlers='pages/internal-work-events.js';
  const order=path=>modules.findIndex(entry=>entry.path===path);
  assert.ok(order(global)>order(workspace));
  assert.ok(order(handlers)<order('domain/internal-ai-pilot.js'));
  assert.ok(order(global)>order('domain/internal-ai-pilot.js'));
  assert.ok(order(global)<order('boot.js'));
  const source=require('./contract-source.cjs')(workspace);
  const globalSource=fs.readFileSync(path.join(root,global),'utf8');
  assert.match(source,/__AUNEA_PG11_GLOBAL_VIEW_MODULE__/);
  assert.doesNotMatch(source,/function tobeGlobalOverviewHtml\(/);
  assert.match(globalSource,/function tobeGlobalOverviewHtml\(/);
  assert.match(globalSource,/\[AUNEA-FE-PG11-GLOBAL-OVERVIEW-284\] START/);
  assert.match(globalSource,/\[AUNEA-FE-PG11-GLOBAL-OVERVIEW-284\] END/);
});

test('F3 PG10 evidence analysis and PG11 flow are declared in correct dependency order',()=>{
 const idx=path=>modules.findIndex(x=>x.path===path);
 assert.equal(modules.filter(x=>x.path==='pages/results-analysis.js').length,1);
 assert.equal(modules.filter(x=>x.path==='pages/tobe-flow.js').length,1);
 assert.ok(idx('pages/results.js')<idx('pages/results-analysis.js'));
 assert.ok(idx('pages/results-analysis.js')<idx('domain/tobe-transactions.js'));
 assert.ok(idx('pages/tobe.js')<idx('pages/tobe-flow.js'));
 assert.ok(idx('pages/tobe-flow.js')<idx('pages/comparison.js'));
 const results=fs.readFileSync(path.join(root,'pages/results.js'),'utf8');
 const analysis=fs.readFileSync(path.join(root,'pages/results-analysis.js'),'utf8');
 assert.match(results,/__AUNEA_PG10_ANALYSIS_MODULE__/);
 assert.doesNotMatch(results,/function diagnosisEconomicsHtml\(/);
 assert.match(analysis,/function diagnosisEconomicsHtml\(/);
 assert.match(analysis,/function diagnosisRisksHtml\(/);
 const reconstructed=require('./pg11-source.cjs')();
 assert.doesNotMatch(reconstructed,/__AUNEA_PG10_ANALYSIS_MODULE__/);
 assert.match(reconstructed,/function diagnosisEconomicsHtml\(/);
});

test('F3 official results pages have one manifest owner after PG10 diagnosis and before transactions',()=>{
 const order=path=>modules.findIndex(x=>x.path===path);
 assert.ok(order('pages/results-analysis.js')<order('pages/results-official.js'));
 assert.ok(order('pages/results-official.js')<order('domain/tobe-transactions.js'));
 const diagnosis=fs.readFileSync(path.join(root,'pages/results.js'),'utf8');
 const official=contractSource('pages/results-official.js');
 assert.match(diagnosis,/__AUNEA_RESULTS_OFFICIAL_PAGES_MODULE__/);
 for(const name of ['recommendationPage','scenariosPage','quotePage','downloadQuotePdf']){
  assert.doesNotMatch(diagnosis,new RegExp('function '+name+'\\('));
  assert.match(official,new RegExp('function '+name+'\\('));
 }
 const reconstructed=require('./pg11-source.cjs')();
 assert.doesNotMatch(reconstructed,/__AUNEA_RESULTS_OFFICIAL_PAGES_MODULE__/);
 assert.match(reconstructed,/function recommendationPage\(/);
});

test('F5 audit: no duplicate same-file function declarations can silently shadow an earlier owner',()=>{
  const violations=[];
  for(const module of modules){
    const code=fs.readFileSync(path.join(root,module.path),'utf8');
    const seen=new Map();
    for(const [index,line] of code.split(String.fromCharCode(10)).entries()){
      if(!line.startsWith('function '))continue;
      const name=line.slice('function '.length,line.indexOf('(')).trim();
      if(!name)continue;
      if(seen.has(name))violations.push(module.path+': '+name+' redeclared at lines '+seen.get(name)+' and '+(index+1));
      else seen.set(name,index+1);
    }
  }
  assert.deepEqual(violations,[],violations.join(String.fromCharCode(10)));
});

// [AUNEA-FE-SHELL-ORDER-GUARD-737] START
// El mapa `pages` de ui/shell.js es un const de modulo: sus valores se resuelven cuando shell.js
// se carga, no cuando se pulsa la ruta. Un modulo que define una de esas funciones y se registra
// DESPUES de shell.js deja la aplicacion en blanco («entregaPage is not defined» → «pages is not
// defined» → 0 caracteres). Nada lo documentaba y ningun control lo verificaba: al registrar un
// modulo de juguete al final del orden, los dos controles pasaron igual. Medido el 11/12.
// La regla no es «antes del shell» a secas: las rutas escritas como metodo, pasos(){...}, se
// resuelven al llamarlas, y por eso hay modulos de pages despues del shell que funcionan.
test('toda funcion referenciada por valor en el mapa pages se carga antes de ui/shell.js', () => {
  const shell = fs.readFileSync(path.join(root, 'ui/shell.js'), 'utf8');
  const abre = shell.indexOf('const pages={');
  assert.notEqual(abre, -1, 'ui/shell.js ya no declara el mapa pages: revisar esta guarda');
  const cierra = shell.indexOf('\n};', abre);
  assert.notEqual(cierra, -1, 'no se encuentra el cierre del mapa pages');
  const literal = shell.slice(abre + 'const pages={'.length, cierra);
  // clave:identificador. Deja fuera a proposito las claves escritas como metodo.
  const porValor = [...literal.matchAll(/(?:^|[,{\s])([a-zA-Z]\w*)\s*:\s*([A-Za-z_$][\w$]*)\s*(?=[,\n}])/g)]
    .map(m => ({ ruta: m[1], fn: m[2] }));
  assert.ok(porValor.length >= 10,
    `el extractor solo ve ${porValor.length} rutas por valor: el formato del mapa ha cambiado`);

  const posicion = new Map(modules.map((m, i) => [m.path, i]));
  const posShell = posicion.get('ui/shell.js');
  assert.equal(typeof posShell, 'number', 'ui/shell.js no esta en el manifiesto');

  // Donde se define cada funcion, buscado en los propios modulos declarados.
  const define = new Map();
  for (const m of modules) {
    const code = fs.readFileSync(path.join(root, m.path), 'utf8');
    for (const d of code.matchAll(/^\s*(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/gm))
      // El propio shell define algunas (homePage, studiesPage): valen si estan antes del literal.
      if (!define.has(d[1])) define.set(d[1], { ruta: m.path, pos: d.index });
  }

  const problemas = [];
  for (const { ruta, fn } of porValor) {
    const donde = define.get(fn);
    if (!donde) { problemas.push(`${ruta}: ${fn}() no lo define ningun modulo del manifiesto`); continue; }
    if (donde.ruta === 'ui/shell.js') {
      if (donde.pos > abre)
        problemas.push(`${ruta}: ${fn}() se declara en ui/shell.js DESPUES del mapa pages`);
      continue;
    }
    if (posicion.get(donde.ruta) > posShell)
      problemas.push(`${ruta}: ${fn}() vive en ${donde.ruta}, que se carga DESPUES de ui/shell.js; ` +
        'el mapa pages se evaluaria con la funcion sin definir y la aplicacion arrancaria en blanco');
  }
  assert.deepEqual(problemas, [], problemas.join(String.fromCharCode(10)));
});
// [AUNEA-FE-SHELL-ORDER-GUARD-737] END

// [AUNEA-UAT-MODULE-MANIFEST-010] END
