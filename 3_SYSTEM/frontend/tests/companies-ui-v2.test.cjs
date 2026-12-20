const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const page=fs.readFileSync(path.join(root,'pages/crm-companies.js'),'utf8');
const domain=fs.readFileSync(path.join(root,'domain/company.js'),'utf8');
const css=require('./contract-source.cjs')('ui-system.css');

test('Empresas uses the CNAE-2025 business-sector catalogue and never treats REF_DOMAIN as sector',()=>{
  assert.match(domain,/labelFrom\('REF_INDUSTRY_CNAE25',value\)/);
  assert.match(domain,/fieldOptions\('REF_INDUSTRY_CNAE25'\)/);
  assert.doesNotMatch(domain,/COMPANY_SECTOR_LABEL_ES/);
  assert.match(domain,/legacyBusinessDomainId/);
  assert.match(page,/companySectorLabel\(c\.sector\)/);
});

test('Empresas table never creates horizontal scroll',()=>{
  assert.match(css,/\.content:has\(\.companies-screen-marker\) \.table-wrap\{overflow:hidden\}/);
  assert.match(css,/\.content:has\(\.companies-screen-marker\) \.company-table\{[^}]*min-width:0[^}]*table-layout:fixed/);
  assert.match(css,/\.company-table th:nth-child\(7\)\{width:8%\}/);
});

test('an opportunity with an existing linked study never offers Crear estudio again',()=>{
  assert.match(page,/const linkedStudies=state\.engagements\.filter\(e=>e\.opportunityId===o\.id\)/);
  assert.match(page,/hasStudy=linkedStudies\.length>0/);
  assert.match(page,/\$\{hasStudy\?'':inspectorAction\('Crear estudio'/);
  assert.match(page,/Proyecto creado/);
  assert.match(page,/Estudio creado/);
});

test('Prospecto remains the internal status but is explained as Potencial cliente in the UI',()=>{
  assert.match(domain,/status === 'Prospecto' \? 'Potencial cliente'/);
  assert.doesNotMatch(page,/COMPANY_TABS|data-company-tab/);
  assert.match(page,/label:companyStatusLabel\(v\)/);
});
