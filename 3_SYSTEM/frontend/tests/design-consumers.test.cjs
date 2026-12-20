// [AUNEA-UAT-DESIGN-CONSUMERS-789] START — Verificar consumidores de tipografía y controles comunes
const test=require('node:test'),assert=require('node:assert/strict');
const {load,base,local,shared}=require('./design-fixture.cjs');
test('structured IA evidence and session layout use shared visual owner',()=>{
  const ai=require('./contract-source.cjs')('domain/internal-ai-pilot.js'),session=require('./contract-source.cjs')('pages/session-display.js');
  assert.match(shared,/\.aunea-ui-code-pre\{white-space:pre-wrap;overflow-wrap:anywhere;max-height:30rem;overflow:auto\}/);
  assert.match(ai,/<pre class="aunea-ui-code-pre">/);
  assert.doesNotMatch(ai,/<pre style=/);
  assert.match(session,/class="grid g3 aunea-ui-mt-12"/);
  assert.doesNotMatch(session,/class="grid g3" style="margin-top:12px"/);
  // Graph geometry is dynamic data-driven positioning; it must not be replaced with a fixed utility class.
  assert.match(session,/--graph-cols:/);
});


test('PG12 and Projects share the semantic empty-state renderer with unchanged HTML',()=>{
  const vm=require('node:vm');
  const renderer=require('./contract-source.cjs')('ui/renderer.js'),comparison=require('./contract-source.cjs')('pages/comparison.js'),
    projects=load('pages/projects.js');
  const source=renderer.match(/function auneaEmptyState\(title,description\)\{[\s\S]*?\n\}/)?.[0];
  assert.ok(source,'Component owner must exist');
  const escapeHtml=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const build=vm.runInNewContext('('+source+')',{esc:escapeHtml});
  assert.equal(build('Aún no hay proyectos',
    'Registra la decisión de implementación desde Trabajo interno después de presentar los resultados.'),
    '<div class="empty"><h2>Aún no hay proyectos</h2><p>Registra la decisión de implementación desde Trabajo interno después de presentar los resultados.</p></div>');
  assert.equal(build('TO-BE revisado requerido',
    'La comparación se habilita cuando el TO-BE ha pasado revisión humana.'),
    '<div class="empty"><h2>TO-BE revisado requerido</h2><p>La comparación se habilita cuando el TO-BE ha pasado revisión humana.</p></div>');
  const results=require('./contract-source.cjs')('pages/results.js'),official=require('./contract-source.cjs')('pages/results-official.js');
  assert.ok(results.includes("auneaEmptyState('AS-IS confirmado requerido'"));
  assert.ok(official.includes("auneaEmptyState('Resultado oficial pendiente'"));
  assert.equal(build('AS-IS confirmado requerido','Trabajo Interno consume el snapshot de PG09.'),
    '<div class="empty"><h2>AS-IS confirmado requerido</h2><p>Trabajo Interno consume el snapshot de PG09.</p></div>');
  assert.equal(build('Resultado oficial pendiente',
    'Conecta AUNEA Backend y calcula el diagnóstico. La interfaz no reproduce reglas de negocio en JavaScript.'),
    '<div class="empty"><h2>Resultado oficial pendiente</h2><p>Conecta AUNEA Backend y calcula el diagnóstico. La interfaz no reproduce reglas de negocio en JavaScript.</p></div>');
  // 16/12: el titulo cambio al cerrar D7. La puerta ya no dice siempre «TO-BE revisado»: nombra
  // el primer eslabon que falta, que puede ser capturar el proceso. Se fija que siga usando el
  // mismo renderizador compartido, que es lo que esta prueba vigila, no el texto concreto.
  assert.match(comparison,/auneaEmptyState\('Falta un paso antes de poder comparar'/);
  assert.match(projects,/auneaEmptyState\('Aún no hay proyectos'/);
  assert.equal(build('<riesgo>','Datos & estados'),
    '<div class="empty"><h2>&lt;riesgo&gt;</h2><p>Datos &amp; estados</p></div>');
});


test('PG11 captions inherit common typography and retain only scoped margins',()=>{
  const pg11=require('./contract-source.cjs')('pages/tobe.js');
  assert.match(pg11,/tobe-context-head[\s\S]*?aunea-ui-section-caption/);
  assert.match(pg11,/tobe-review-workbench aunea-ui-work-surface[\s\S]*?tobe-review-section-head[\s\S]*?aunea-ui-section-caption/);
  assert.match(base,/\.aunea-ui-section-caption\{[\s\S]*?font-size:var\(--font-small\);/);
  assert.match(local,/\.tobe-context-head \.aunea-ui-section-caption\{margin:0\}/);
  assert.match(local,/\.tobe-review-section-head p\{margin:0\}/);
});

test('PG10 and recommendations reuse the semantic compact empty-message renderer',()=>{
  const vm=require('node:vm');
  const renderer=require('./contract-source.cjs')('ui/renderer.js'),results=require('./contract-source.cjs')('pages/results.js'),
    official=require('./contract-source.cjs')('pages/results-official.js');
  const source=renderer.match(/function auneaEmptyMessage\(message\)\{[\s\S]*?\n\}/)?.[0];
  assert.ok(source,'Paragraph-only empty message must use the existing component owner');
  const esc=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const render=vm.runInNewContext('('+source+')',{esc});
  assert.equal(render('Sin fricciones priorizadas.'),
    '<div class="empty"><p>Sin fricciones priorizadas.</p></div>');
  assert.equal(render('<dato> & problema'),
    '<div class="empty"><p>&lt;dato&gt; &amp; problema</p></div>');
  assert.match(official,/auneaEmptyMessage\('Sin fricciones priorizadas\.'\)/);
  assert.match(results,/auneaEmptyMessage\('El backend no ha devuelto hallazgos para este snapshot\.'\)/);
  assert.doesNotMatch(results,/<div class="empty"><p>Sin fricciones priorizadas\.<\/p><\/div>/);
});


test('PG10 sealed ledger preserves only effective typography declarations',()=>{
  const pg10=require('./contract-source.cjs')('domain/analysis-workbench.js');
  for(const cls of ['asis-confirmed-data-heading','asis-data-group','asis-data-pairs'])
    assert.ok(pg10.includes(cls),'PG10 snapshot consumer missing: '+cls);
  assert.doesNotMatch(local,/\.asis-confirmed-data-heading>b\{font-size:15px\}/);
  assert.doesNotMatch(local,/\.asis-data-group h4\{font-size:13px/);
  assert.doesNotMatch(local,/\.asis-data-group li\{font-size:12px/);
  assert.match(local,/\.asis-data-group h4\{font-size:14px\}/);
  assert.match(local,/\.asis-data-group li\{font-size:13px;line-height:1.55\}/);
});


test('DS-006/007 notice is rendered once with canonical styles across PG10/PG11',()=>{
  const vm=require('node:vm');
  const renderer=require('./contract-source.cjs')('ui/renderer.js'),pg10=require('./contract-source.cjs')('pages/results.js'),pg11=require('./contract-source.cjs')('pages/tobe.js');
  const source=renderer.match(/function auneaNoticeMessage\(tone,message\)\{[\s\S]*?\n\}/)?.[0];
  assert.ok(source,'Shared notice renderer must be available');
  const esc=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const build=vm.runInNewContext('('+source+')',{esc});
  assert.equal(build('warn','Confirma el AS-IS antes de comenzar el trabajo interno.'),
    '<div class="notice warn">Confirma el AS-IS antes de comenzar el trabajo interno.</div>');
  assert.equal(build('info','<origen> & resultados'),
    '<div class="notice info">&lt;origen&gt; &amp; resultados</div>');
  assert.equal(build('unknown','Mensaje'),'<div class="notice info">Mensaje</div>');
  assert.match(pg10,/auneaNoticeMessage\('warn','Confirma el AS-IS antes de comenzar el trabajo interno\.'\)/);
  assert.match(pg11,/auneaNoticeMessage\('warn','Confirma el cierre del AS-IS antes de diseñar el proceso futuro\.'\)/);
  assert.match(base,/\.notice\{/,'DS-006 appearance remains in shared base stylesheet');
});


test('nine FROZEN pages have immutable Chromium desktop/mobile hashes, not auto-approved images',()=>{
  const manifest=JSON.parse(load('FROZEN_PAGES.json'));
  const evidence=JSON.parse(load('tests/frozen/frozen-visual-reference-sha256.json'));
  const smoke=load('tests/uat-browser-smoke.cjs');
  assert.equal(evidence.status,'TECHNICAL_FROZEN_REFERENCE_NOT_MANUAL_VISUAL_APPROVAL');
  assert.equal(Object.keys(evidence.sha256).length,18);
  for(const page of manifest.frozen_pages)
    for(const width of [1365,390]){
      const key='frozen-'+page.page_id+'-'+width+'.png';
      assert.match(evidence.sha256[key]||'',/^[a-f0-9]{64}$/,
        'Frozen viewport without a fixed checksum: '+key);
    }
  assert.match(smoke,/FROZEN_TECHNICAL_PIXEL_EQUIVALENCE_PASS/);
  assert.match(smoke,/createHash\('sha256'\)/);
  assert.match(smoke,/frozen-visual-reference-sha256\.json/);
});


test('UAT controls reuse shared action spacing and avoid literal inline presentation',()=>{
  const uat=load('uat/visible.js');
  assert.match(shared,/\.aunea-ui-mt-16\{margin-top:16px\}/);
  assert.match(shared,/\.aunea-ui-flex-actions\{display:flex;gap:8px;flex-wrap:wrap\}/);
  assert.match(uat,/class="row aunea-ui-flex-actions"/);
  assert.match(uat,/class="grid g4 aunea-ui-mt-12"/);
  assert.doesNotMatch(uat,/style="/,'UAT visual presentation must use shared styles');
});


test('one production disclosure component renders stage and group across PG10 and PG11',()=>{
  const vm=require('node:vm'),renderer=require('./contract-source.cjs')('ui/renderer.js');
  const shared=renderer.match(/\/\/ \[AUNEA-FE-GLOBAL-DISCLOSURE-450\] START[\s\S]*?\/\/ \[AUNEA-FE-GLOBAL-DISCLOSURE-450\] END/)?.[0];
  assert.ok(shared,'Common renderer owner must exist');
  const escapeHtml=x=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const sandbox={attr:escapeHtml,esc:escapeHtml};
  vm.createContext(sandbox);vm.runInContext(shared,sandbox);
  const stage=sandbox.auneaUiDisclosureStart({id:'auneaStage',sourceId:'S1',
    variant:'stage',title:'Título & datos',open:true,status:'Solo lectura'});
  const group=sandbox.auneaUiDisclosureStart({id:'auneaGroup',sourceId:'S1',
    variant:'group',number:'03',title:'Recursos',description:'Datos de ejecución'});
  assert.match(stage,/<details class="aunea-ui-disclosure aunea-ui-disclosure--stage"/);
  assert.match(stage,/data-source-step-id="S1" open/);
  assert.match(stage,/Título &amp; datos/);
  assert.match(group,/aunea-ui-disclosure--group/);
  assert.match(group,/class="aunea-ui-disclosure__number">03/);
  assert.match(group,/Recursos/);
  assert.equal(sandbox.auneaUiDisclosureEnd(),'</details>');
  const inline=sandbox.auneaUiDisclosureStart({variant:'inline',id:'criteria',title:'Consultar criterios'});
  assert.match(inline,/aunea-ui-disclosure--inline/);
  assert.match(inline,/Consultar criterios/);
  const legacy=sandbox.auneaWorkDisclosure('pg10-stage-nav','Etapas','<p>Content</p>');
  assert.match(legacy,/<details class="pg10-stage-nav aunea-ui-work-disclosure">/);
  for(const source of ['pages/tobe-inspector.js','pages/tobe-context.js','pages/tobe-time-review.js','pages/tobe-flow.js'])
    assert.match(require('./contract-source.cjs')(source),/auneaUiDisclosureStart\(/,'PG11 must consume the shared owner');
  assert.match(require('./contract-source.cjs')('pages/results.js'),/auneaWorkDisclosure\(/);
  assert.match(base,/\[AUNEA-FE-GLOBAL-DISCLOSURE-451\] START/);
  assert.doesNotMatch(local,/\[AUNEA-FE-PG11-DISCLOSURE-UI-422\] START/);
});
// [AUNEA-UAT-DESIGN-CONSUMERS-789] END
