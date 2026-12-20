// [AUNEA-UAT-UI-UX-CONTRACT-474] START — Unified visual/interaction family registry guard.
// PURPOSE: Stop ungoverned UI families, missing semantic levels, duplicated owners and
// accidental elevation of the REVIEW contract to PRODUCTION.
// SOURCE: docs/AUNEA_INTERNAL_UI_UX_MASTER_CONTRACT_20261117.md;
//         docs/audit/AUNEA_INTERNAL_UI_UX_MASTER_REGISTRY_20261117.json;
//         DEC-050/055/056, PROJECT_RULES.md and TOKENS_AUNEA.
// INPUTS: documented registry plus existing frontend owner source files.
// OUTPUTS: node:test assertions (documentary integrity, not visual/browser UAT).
// SIDE_EFFECTS: none. CHANGE_RISK: LOW.
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../../..');
const frontend=path.join(root,'3_SYSTEM/frontend');
const registryPath=path.join(root,'docs/audit/AUNEA_INTERNAL_UI_UX_MASTER_REGISTRY_20261117.json');
const contractPath=path.join(root,'docs/AUNEA_INTERNAL_UI_UX_MASTER_CONTRACT_20261117.md');
const registry=JSON.parse(fs.readFileSync(registryPath,'utf8'));
const contract=fs.readFileSync(contractPath,'utf8');
const read=(p)=>fs.readFileSync(path.join(frontend,p),'utf8');

test('corporate identity, WCAG principles and FROZEN stay protected',()=>{
  const css=require('./contract-source.cjs')('styles.css'),freeze=JSON.parse(read('FROZEN_PAGES.json'));
  for(const token of ['--gold:#D4AF37','--system:#0F3B2E',
    '--sage:#6FA885','--space-1:4px','--radius-md:12px'])
    assert.ok(css.includes(token),'Official token missing: '+token);
  assert.equal(registry.policies.wcagTextMin,4.5);
  assert.equal(registry.policies.wcagNonTextMin,3);
  assert.equal(registry.policies.colorQuota,'none-approved');
  assert.equal(registry.policies.frozen,'preserve-approved-appearance');
  assert.equal(freeze.frozen_pages.filter(p=>p.status==='FROZEN').length,9);
  assert.match(contract,/No presentar contrato como CANONICAL/);
});

// [AUNEA-UAT-UI-UX-CONTRACT-474] END
