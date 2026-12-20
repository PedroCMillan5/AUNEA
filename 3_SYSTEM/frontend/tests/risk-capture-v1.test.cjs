// [AUNEA-UAT-RISK-CAPTURE-030] START — Risk capture regression
// Covers AUNEA-FE-RISK-CAPTURE-030 (domain/risk.js). Risk capture UI was deliberately separated from the
// engine adapter; these assertions target the module that owns the responsibility, not its former location.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const code=fs.readFileSync(path.join(root,'domain/risk.js'),'utf8');
const indexHtml=fs.readFileSync(path.join(root,'index.html'),'utf8');

test('the risk level stays backend-owned: the module never derives R0-R3 locally',()=>{
  assert.doesNotMatch(code,/residual_level\s*=/,'residual risk level is decided by RiskEngine, never in the browser');
  assert.match(code,/Backend owns risk classification/);
});
// [AUNEA-UAT-RISK-CAPTURE-030] END

test('risk friction context is reused from selected steps and never captured as a second owner',()=>{
  assert.match(code,/Problemas observados en los pasos elegidos/);
  assert.match(code,/No tienes que volver a seleccionarlos ni describirlos/);
  assert.match(code,/data-risk-friction-row/);
  assert.match(code,/riskNoRelatedFriction/);
  assert.doesNotMatch(code,/friction_id\s*:/,'RiskInput must not invent a direct Friction relation');
});

test('risk review candidates are guided and never auto-classified',()=>{
  assert.match(code,/function reviewRiskCandidates\(/);
  assert.match(code,/Revisar posibles riesgos/);
  assert.match(code,/Revisar con el cliente/);
  assert.match(code,/Señal para revisar — no es un riesgo confirmado/);
  assert.match(code,/fieldOptions\('OS_SCALE_1_5'\)/);
  assert.match(code,/riskDropdown\('riskCat'/);
  assert.doesNotMatch(code,/candidate\?\.category|candidate\?\.likelihood|candidate\?\.impact/);
});

