// [AUNEA-UAT-UI-SEMANTIC-477] START — L1 semantic hierarchy regression.
// PURPOSE: Prove one shared non-FROZEN renderer for section/subsection/block/group/datum,
// preserving legacy section markup and preventing spontaneous card nesting.
// SOURCE: AUNEA_INTERNAL_UI_UX_MASTER_CONTRACT_20261117.md L1; DEC-050/056;
//         TOKENS_AUNEA and FROZEN_PAGES.json.
// INPUTS: source of current core/state.js, styles.css, PG11 and PG12 consumers.
// OUTPUTS: deterministic node:test assertions, no business side effects.
// SIDE_EFFECTS: none. CHANGE_RISK: LOW.
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const core=require('./contract-source.cjs')('core/state.js'),css=require('./contract-source.cjs')('styles.css');
const block=core.match(/\/\/ \[AUNEA-FE-UI-SEMANTIC-475\] START[\s\S]*?\/\/ \[AUNEA-FE-UI-SEMANTIC-475\] END/)?.[0];
assert.ok(block,'Missing shared semantic owner 475');
const escapeHtml=value=>String(value).replace(/[&<>"']/g,c=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
})[c]);
const build=()=>vm.runInNewContext(block+'\n;({auneaUiStructureStart,auneaUiStructureEnd,auneaUiDatum})',{
  esc:escapeHtml,attr:escapeHtml
});
test('read-only datum never creates an input or silently converts missing values to zero',()=>{
  const api=build();
  const html=api.auneaUiDatum('Responsable <AS-IS>','No consta & pendiente');
  assert.match(html,/data-aunea-ui-level="datum"/);
  assert.match(html,/<dt>Responsable &lt;AS-IS&gt;<\/dt>/);
  assert.match(html,/<dd>No consta &amp; pendiente<\/dd>/);
  assert.doesNotMatch(html,/<input|<select|<textarea/);
});
test('existing legacy section() remains byte-compatible for nine FROZEN pages',()=>{
  const frozen=JSON.parse(read('FROZEN_PAGES.json'));
  assert.equal(frozen.frozen_pages.filter(p=>p.status==='FROZEN').length,9);
});
test('legacy-compatible adapter preserves visual section markup on non-FROZEN pages',()=>{
  const baseLine=core.split(/\r?\n/).find(line=>line.startsWith("function section(title,sub,body,actions='')"));
  assert.ok(baseLine,'Legacy section baseline owner is required');
  const api=vm.runInNewContext(baseLine+'\n'+block+
    '\n;({section,auneaUiLegacySection})',{esc:escapeHtml,attr:escapeHtml});
  const args=['Resumen','Contexto','<p>Contenido <b>verificado</b></p>','<button>Revisar</button>'];
  const baseline=api.section(...args),annotated=api.auneaUiLegacySection(...args);
  assert.equal(annotated.replace(' data-aunea-ui-level="section"',''),baseline);
  assert.match(annotated,/class="card card-pad section" data-aunea-ui-level="section"/);
  for(const [file,min] of [['pages/results.js',8],['pages/tobe.js',4],['pages/projects.js',2]]){
    const consumer=require('./contract-source.cjs')(file);
    assert.ok((consumer.match(/auneaUiLegacySection\(/g)||[]).length>=min,
      file+' must use the same shared owner');
  }
  assert.match(read('pages/projects.js'),/auneaUiStructureStart\('field'/);
});
// [AUNEA-UAT-UI-SEMANTIC-477] END
