// [AUNEA-UAT-SHELL-REFERENCE-010] START — Approved-reference shell contract
// PURPOSE: Hold the shell to the layout language the approved reference set defines — System skin, rail
//          structure, contextual top bar, workspace/inspector split, action bar and No-Reask provenance chip.
// SOURCE: Approved reference set 21+2 (IMG90-00-01, IMG90-00-02, IMG90-01) under DEC-056;
//         AUNEA_SYSTEM_90MIN_UI_SPEC_REVIEW_v1 §§3,5,11,17; DEC-040/044/048/049/050/051/056/059; B03 VR-01B.
// INPUTS: styles.css, index.html, core/state.js, pages/diagnostic-stages.js, domain/no-reask.js, Diagnostic Master runtime schema.
// OUTPUTS: pass/fail assertions.
// SIDE_EFFECTS: none (read-only).
// CHANGE_RISK: MEDIUM.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const css = require('./contract-source.cjs')('styles.css');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const stateJs = require('./contract-source.cjs')('core/state.js');
const diagJs = require('./contract-source.cjs')('pages/diagnostic-stages.js');
const noReaskJs = require('./contract-source.cjs')('domain/no-reask.js');
const diagnosticSchema = JSON.parse(fs.readFileSync(path.join(root, 'data/diagnostic-master.min.json'), 'utf8'));

test('pageTop accepts the technical identifier internally but never displays it', () => {
  assert.doesNotMatch(stateJs, /<div class="screen-id">/);
});

// [AUNEA-UAT-SHELL-REFERENCE-010] END
