// Genera los 3 expedientes UAT3 en el formato EXACTO que guarda el navegador (localStorage
// 'aunea_internal_v1'), ejecutando el propio código del frontend (uat3Seed), sin reimplementarlo.
// Uso: node tools/migration/export_uat3_state.cjs > salida.json
const fs = require('fs'), path = require('path'), vm = require('vm');
const FE = path.join(__dirname, '../../3_SYSTEM/frontend');
// Stubs de las funciones de UI que el archivo amplía al cargarse; uat3Seed no las usa.
const ctx = { state: { engagements: [] }, console, postBind: () => {}, render: () => {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(FE, 'uat/endtoend-cases.js'), 'utf8'), ctx);
const out = { companies: [], contacts: [], opportunities: [], interactions: [], engagements: [] };
for (const f of ['invoices', 'unified-requests', 'email-orders']) {
  const c = JSON.parse(fs.readFileSync(path.join(FE, `uat/cases/${f}.json`), 'utf8'));
  const s = vm.runInContext('uat3Seed', ctx)(c);
  out.companies.push(s.company); out.contacts.push(...s.contacts); out.opportunities.push(s.opportunity);
  out.interactions.push(s.interaction); out.engagements.push(s.engagement);
}
process.stdout.write(JSON.stringify(out, null, 2) + '\n');
