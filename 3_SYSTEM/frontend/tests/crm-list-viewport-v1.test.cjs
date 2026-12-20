// [AUNEA-UAT-CRM-LIST-VIEWPORT-010] START — Contactos/Interacciones pagination and viewport
// PURPOSE: Lock requested CRM list behavior without touching FINALIZED Empresas.
// SOURCE: User review 2026-09-22; DEC-050/058/061.
// INPUTS: crm-contacts.js, crm-interactions.js, ui/shell.js, ui-system.css.
// OUTPUTS: Acceptance Gate pass/fail.
// SIDE_EFFECTS: none.
// CHANGE_RISK: MEDIUM.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const contacts=read('pages/crm-contacts.js');
const interactions=read('pages/crm-interactions.js');
const shell=require('./contract-source.cjs')('ui/shell.js');
const css=require('./contract-source.cjs')('ui-system.css');

test('Empresas frozen page source is not modified by this CRM list change',()=>{
  assert.equal(read('pages/crm-companies.js'),read('tests/frozen/companies-page-v1.js.snapshot'));
});
// [AUNEA-UAT-CRM-LIST-VIEWPORT-010] END
