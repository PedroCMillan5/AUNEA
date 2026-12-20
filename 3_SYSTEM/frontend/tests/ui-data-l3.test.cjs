// [AUNEA-UAT-UI-DATA-L3-483] START — Unified data presentation L3.
'use strict';
// PURPOSE: Check page-owned tables/metrics, filter-only DOM, accessible diagram/inspector regions.
// SOURCE: UI/UX master contract L3, DEC-050/055/056/075, canonical ProcessStep/Project owners.
// INPUTS: production source blocks; OUTPUTS: deterministic non-FROZEN contract assertions.
// SIDE_EFFECTS: none. CHANGE_RISK: LOW.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const renderer=require('./contract-source.cjs')('ui/renderer.js'),core=require('./contract-source.cjs')('core/state.js');
const block=(src,id)=>src.match(new RegExp('// \\['+id+'\\] START[\\s\\S]*?// \\['+id+'\\] END'))?.[0];
const data=block(renderer,'AUNEA-FE-UI-DATA-L3-481');
const regions=block(core,'AUNEA-FE-UI-REGION-L3-482');
assert.ok(data&&regions,'L3 must execute the actual shared owners');
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const api=(document)=>vm.runInNewContext(data+'\n'+regions+
  '\n;({auneaUiTableRow,auneaUiDataTable,auneaUiMetric,auneaUiTableSearch,auneaUiFilterTable,auneaUiStatusLabel,auneaUiRegionStart,auneaUiRegionEnd})',
  {esc,attr:esc,document});
test('read-only table rows escape source values while preserving real zeros and owner-generated actions',()=>{
 const a=api();
 assert.equal(a.auneaUiTableRow(['Paso <origen>',0,'',null]),
  '<tr><td>Paso &lt;origen&gt;</td><td>0</td><td></td><td></td></tr>');
 const select='<button data-pg12-source="S1">Factura</button>';
 const row=a.auneaUiTableRow([select,'Fase & datos',0],[0]);
 assert.match(row,/^<tr><td><button data-pg12-source="S1">Factura<\/button><\/td>/);
 assert.match(row,/Fase &amp; datos/);
 assert.match(row,/<td>0<\/td>/);
 assert.throws(()=>a.auneaUiTableRow('no es array'),/requires arrays/);
 const numeric=a.auneaUiTableRow(['Trabajo',0,'—'],[],[1]);
 assert.match(numeric,/<td class="aunea-ui-numeric">0<\/td>/);
 assert.doesNotMatch(numeric,/<td class="aunea-ui-numeric">Trabajo/);
});
test('PG10/PG12 metrics share two existing visual variants without treating zero as missing',()=>{
 const a=api();
 assert.equal(a.auneaUiMetric('Espera anual AS-IS',0,'Sin ahorro derivado'),
  '<div class="pg12-metric"><b>Espera anual AS-IS</b><strong>0</strong><small>Sin ahorro derivado</small></div>');
 assert.equal(a.auneaUiMetric('Pasos activos',3,'2 riesgos','overview'),
  '<div class="card metric"><small>Pasos activos</small><strong>3</strong><span>2 riesgos</span></div>');
 assert.throws(()=>a.auneaUiMetric('x',0,'n','inventada'),/Unsupported metric/);
 assert.match(require('./contract-source.cjs')('pages/results.js'),/auneaUiMetric\('Pasos activos'/);
 assert.match(require('./contract-source.cjs')('pages/comparison.js'),/auneaUiMetric\(title,value,note,'pg12'\)/);
});
test('PG11 statuses keep page-owned meaning with one shared renderer and no inferred colors',()=>{
 const a=api();
 assert.equal(a.auneaUiStatusLabel('Pendiente <IA>','tobe-selected-status'),
  '<span class="tobe-selected-status">Pendiente &lt;IA&gt;</span>');
 assert.throws(()=>a.auneaUiStatusLabel('Aprobado','approved-by-color'),/Unsupported/);
 const pg11=require('./contract-source.cjs')('pages/tobe.js');
 assert.ok((pg11.match(/auneaUiStatusLabel\(/g)||[]).length>=3);
 assert.doesNotMatch(data,/function statusClass\(|setStatus\(|saveState\(/);
});
test('FROZEN owners stay unchanged and secondary filters do not write canonical rows',()=>{
 const projects=read('pages/projects.js'),comparison=require('./contract-source.cjs')('pages/comparison.js');
 assert.match(projects,/projectLearning\(p\)/);
 assert.match(comparison,/__auneaPg12SelectedSource/);
 assert.doesNotMatch(data,/localStorage|sessionStorage|saveState\(|markDirty\(|fetch\(/);
 assert.doesNotMatch(regions,/localStorage|sessionStorage|saveState\(|markDirty\(|fetch\(/);
});
// [AUNEA-UAT-UI-DATA-L3-483] END
