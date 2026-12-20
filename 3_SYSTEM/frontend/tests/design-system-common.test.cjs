// [AUNEA-UAT-DESIGN-COMMON-312] START — Global CSS ownership and PG11 component reuse.
// SOURCE: TOKENS_AUNEA v1.0, DESIGN_SYSTEM_AUNEA v1.0, CATALOGO_COMPONENTES DS-002/003/017.
// PURPOSE: Stop local appearance overrides from accumulating on shared controls.
// FROZEN pages must retain their existing source/style snapshots.
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {path,root,load,base,local,html,pg11,shared}=require('./design-fixture.cjs');

test('new reusable primitives are opt-in and scoped; FROZEN baseline receives no implicit changes',()=>{
  assert.ok(shared,'Missing shared design component block');
  const selectors=[...shared.matchAll(/(?:^|\})\s*(\.[a-z][^{]+)\{/gm)]
    .map(m=>m[1].trim());
  assert.ok(selectors.length>=4);
  assert.ok(selectors.every(s=>s.startsWith('.aunea-ui-')),
    'Shared additions must not target existing frozen pages by generic element');
  assert.doesNotMatch(shared,/(^|})\s*(?:button|h1|h2|h3|p|:root)\s*\{/m);
  assert.match(shared,/font-family:Sora/);
  assert.match(shared,/font-family:Inter/);
});

test('all approved screens remain under nine explicit frozen-page gates',()=>{
  const frozen=JSON.parse(load('FROZEN_PAGES.json'));
  assert.equal(frozen.frozen_pages.length,9);
  const names=frozen.frozen_pages.map(x=>x.page_id);
  for(const name of ['inicio','empresas','contactos','interacciones','oportunidades',
    'estudios','contexto-objetivos','alcance-proceso','estado-objetivo-restricciones'])
    assert.ok(names.includes(name),'Missing frozen page: '+name);
});

test('all active runtime modules obey the F1 shared-style anti-regression baseline',()=>{
  const cp=require('node:child_process');
  const script=path.resolve(root,'../../tools/aunea-design-system-audit.cjs');
  const inventory=JSON.parse(cp.execFileSync(process.execPath,[script],{
    cwd:path.resolve(root,'../..'),encoding:'utf8',maxBuffer:8*1024*1024
  }));
  const baseline=JSON.parse(load('../../docs/audit/AUNEA_INTERNAL_DESIGN_BASELINE_20261113.json'));
  // Classify every outstanding cross-owner/selector conflict; status is not an approval.
  const triage=inventory.ownershipTriage;
  assert.equal(triage.method,'STATIC_OWNER_RESOLUTION_PENDING_MANUAL_VISUAL_APPROVAL');
  assert.equal(triage.counts.unresolvedClasses,0,'Every cross-CSS class needs a documented owner');
  assert.equal(triage.counts.unresolvedSelectorContexts,0,'Every repeated context needs a documented owner');
  assert.ok(triage.counts.scopedSelectorExceptions>0,'Keep intentional PG10/PG11 scoped contexts separate from FROZEN');
  assert.equal(triage.crossFileClasses.length,inventory.metrics.classesCrossFile);
  assert.equal(triage.repeatedSelectorContexts.length,inventory.metrics.repeatedSelectorContextGroups);
  assert.equal(triage.counts.browserApproved,0,'No visual approval may be inferred from static checks');
  for(const item of [...triage.crossFileClasses,...triage.repeatedSelectorContexts]){
    assert.ok(triage.permittedStatuses.includes(item.status),
      'Unclassified cross-file CSS triage: '+(item.className||item.selectorContext));
    assert.ok(item.reason&&item.browserVerified===false&&item.manualVisualReviewRequired===true,
      'Resolved owner does not equal approved visual UAT');
  }
  for(const item of triage.crossFileClasses){
    const original=inventory.css.find(x=>x.className===item.className);
    if(original.frozenRisk)assert.equal(item.status,'FROZEN_PROTECTED',
      'A FROZEN consumer may not be silently reclassified');
  }
  const manifest=JSON.parse(load('module-manifest.json')).modules;
  assert.equal(inventory.metrics.modules,manifest.length,'Cover the complete current manifest');
  assert.deepEqual(inventory.modules.map(m=>[m.path,m.layer,m.blockId]),
    manifest.map(m=>[m.path,m.layer,m.block_id]),'Inventory must cover each module exactly once');
  assert.equal(inventory.frozen.length,9,'Approved frozen boundary remains intact');
  assert.equal(inventory.metrics.documentedComponents,20);
  for(const key of ['classesCrossFile','repeatedSelectorContextGroups','inlineStyleAttributes'])
    assert.ok(inventory.metrics[key]<=baseline.metrics[key],
      'Do not add unowned visual duplication without updating the governed baseline: '+key+
      ' (current '+inventory.metrics[key]+', baseline '+baseline.metrics[key]+')');
  for(const prefix of ['pages/crm-','pages/diagnostic-stages.js','pages/results.js',
    'pages/tobe.js','pages/comparison.js','pages/projects.js'])
    assert.ok(inventory.modules.some(m=>m.path.startsWith(prefix)),'Missing page family '+prefix);
});

// [AUNEA-UAT-DESIGN-COMMON-312] END
