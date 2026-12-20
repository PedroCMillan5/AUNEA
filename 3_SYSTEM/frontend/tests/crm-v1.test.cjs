// [AUNEA-UAT-CRM-010] START — CRM contracts: Company, Contact, Interaction, Opportunity
// PURPOSE: Hold the four CRM domains to the decisions that closed them — the DEC-061 Contact contract,
//          principal as a Company-owned relation, reversible inactivation, structured roles,
//          last interaction derived rather than stored, and the pipeline living on the case.
// SOURCE: DEC-007/042/050/051/054/055/058/061; references IMG90-00-01 and IMG90-00-02 under DEC-056;
//         Architecture Contract v1.5 rows P01–P04.
// INPUTS: the CRM domain modules executed in an isolated vm context.
// OUTPUTS: pass/fail assertions.
// SIDE_EFFECTS: none (read-only, in-memory context).
// CHANGE_RISK: HIGH.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

// Minimal host for the domain modules: real code, stubbed shell.
function ctxWith(seed = {}) {
  const ctx = {
    console,
    state: {
      companies: [], contacts: [], interactions: [], opportunities: [], engagements: [], projects: [], audit: [],
      selectedCompanyId: null, selectedContactId: null, ...seed
    },
    schema: { option_sets: { REF_LANGUAGE_ISO6391: { options: [{ value: 'es', label: 'Español' }] }, REF_COUNTRY_ISO3166: { options: [{ value: 'ES', label: 'España' }] }, REF_DOMAIN: { options: [{ value: 'D08', label: 'Prestación del servicio y gestión del trabajo' }] }, REF_INDUSTRY_CNAE25: { options: [{ value: 'CNAE25-N', label: 'Actividades profesionales, científicas y técnicas' }] } } },
    esc: v => String(v ?? ''), attr: v => String(v ?? ''),
    toast: () => {}, audit: m => ctx.state.audit.push({ m }), markDirty: () => {}, render: () => {},
    openModal: () => {}, closeModal: () => {}, confirm: () => true,
    now: () => new Date().toISOString(), id: p => `${p}-x`,
    fieldOptions: s => ctx.schema.option_sets[s]?.options || [],
    labelFrom: (s, v) => ctx.schema.option_sets[s]?.options.find(o => o.value === v)?.label || v || '—',
    formatDateEs: v => String(v || '—'),
    document: { getElementById: () => null, querySelectorAll: () => [] }
  };
  ctx.companyById = idv => ctx.state.companies.find(c => c.id === idv) || null;
  ctx.contactById = idv => ctx.state.contacts.find(c => c.id === idv) || null;
  vm.createContext(ctx);
  for (const f of ['domain/company.js', 'domain/contact.js', 'domain/interaction.js', 'domain/opportunity.js']) {
    vm.runInContext(read(f), ctx);
  }
  // Top-level const/let live in the context's lexical scope, not as properties of the context object,
  // so module constants are read by evaluating the identifier inside the same context.
  ctx.$ = expr => vm.runInContext(expr, ctx);
  return ctx;
}

test('name and surname are persisted as two separate fields', () => {
  const ctx = ctxWith();
  ctx.state.contacts.push({ id: 'C1', companyId: 'X', firstName: 'Laura', lastName: 'Martínez' });
  assert.equal(ctx.contactFullName(ctx.contactById('C1')), 'Laura Martínez');
  // The joined value is a projection; nothing writes a single "name" field back.
  assert.doesNotMatch(read('domain/contact.js'), /ct\.name\s*=/);
});

test('principal is a Company relation, never an attribute of the Contact', () => {
  const ctx = ctxWith();
  ctx.state.companies.push({ id: 'CO1', name: 'Nordia', primaryContactId: null });
  ctx.state.contacts.push({ id: 'C1', companyId: 'CO1', firstName: 'Laura' }, { id: 'C2', companyId: 'CO1', firstName: 'Carlos' });
  ctx.setPrimaryContact('CO1', 'C1');
  assert.equal(ctx.companyById('CO1').primaryContactId, 'C1');
  assert.ok(ctx.isPrimaryContact(ctx.contactById('C1')));
  assert.equal(ctx.contactById('C1').primary, undefined, 'no primary flag is written onto the contact');
  // One primary at a time: selecting another moves the relation rather than adding a second.
  ctx.setPrimaryContact('CO1', 'C2');
  assert.equal(ctx.companyById('CO1').primaryContactId, 'C2');
  assert.ok(!ctx.isPrimaryContact(ctx.contactById('C1')));
  // Toggling the current primary clears it.
  ctx.setPrimaryContact('CO1', 'C2');
  assert.equal(ctx.companyById('CO1').primaryContactId, null);
});

test('last interaction is derived from the Interaction log, never stored on the Contact', () => {
  const ctx = ctxWith();
  ctx.state.contacts.push({ id: 'C1', companyId: 'CO1', firstName: 'Laura' });
  ctx.state.interactions.push(
    { id: 'I1', companyId: 'CO1', contactIds: ['C1'], occurredAt: '2026-09-01T10:00:00.000Z', subject: 'Primera' },
    { id: 'I2', companyId: 'CO1', contactIds: ['C1'], occurredAt: '2026-09-10T10:00:00.000Z', subject: 'Segunda' });
  assert.equal(ctx.lastInteractionOf('C1').subject, 'Segunda', 'the most recent event wins');
  assert.equal(ctx.contactById('C1').lastInteraction, undefined, 'no copy is kept on the contact');
  assert.doesNotMatch(read('domain/contact.js'), /lastInteraction\s*=/);
});

test('inactivating a contact preserves the record and all historical references', () => {
  const ctx = ctxWith();
  ctx.state.companies.push({ id: 'CO1', name: 'Nordia', primaryContactId: 'C1' });
  ctx.state.contacts.push({ id: 'C1', companyId: 'CO1', firstName: 'Laura', status:'Activo' });
  ctx.state.engagements.push({ id: 'E1', companyId: 'CO1', contactIds: ['C1'], title: 'Diagnóstico' });
  ctx.state.projects.push({ id:'P1', companyId:'CO1', contactIds:['C1'] });
  assert.equal(ctx.inactivateContact('C1'), true);
  assert.equal(ctx.contactById('C1').status, 'Inactivo');
  assert.equal(ctx.companyById('CO1').primaryContactId, null);
  assert.equal(ctx.state.engagements[0].contactIds[0], 'C1');
  assert.equal(ctx.state.projects[0].contactIds[0], 'C1');
});

test('an inactive contact can be reactivated without recreating identity', () => {
  const ctx = ctxWith();
  ctx.state.contacts.push({ id:'C1', companyId:'CO1', firstName:'Laura', status:'Inactivo' });
  assert.equal(ctx.reactivateContact('C1'), true);
  assert.equal(ctx.contactById('C1').status, 'Activo');
  assert.equal(ctx.state.contacts.length, 1);
});

test('legacy Contact shapes migrate to DEC-061 without losing anything', () => {
  const ctx = ctxWith();
  const legacy = [{ id: 'C1', companyId: 'CO1', name: 'Laura Martínez Ruiz', role: 'Directora', status: 'Perdido', source: 'Referido', nextAction: 'Llamar' }];
  assert.equal(ctx.migrateContactsToCurrentContract(legacy), 1);
  const ct = legacy[0];
  assert.equal(ct.firstName, 'Laura');
  assert.equal(ct.lastName, 'Martínez Ruiz');
  assert.equal(ct.status, 'Inactivo', '"Perdido" is the one legacy state that genuinely describes the person');
  // The commercial fields are Opportunity/Interaction semantics, so they are preserved rather than
  // forced onto a Contact field that no longer exists.
  assert.equal(ct._legacy.pipelineStatus, 'Perdido');
  assert.equal(ct._legacy.source, 'Referido');
  assert.equal(ct._legacy.nextAction, 'Llamar');
  assert.equal(ct.name, undefined);
  // Country/language are legacy-only under the Spain-only operating contract.
  ct.language='es';ct.country='ES';
  assert.equal(ctx.migrateContactsToCurrentContract(legacy),1);
  assert.equal(ct.language,undefined);assert.equal(ct.country,undefined);
  assert.equal(ct._legacy.language,'es');assert.equal(ct._legacy.country,'ES');
  // Running it twice must not re-split an already migrated record.
  assert.equal(ctx.migrateContactsToCurrentContract(legacy), 0);
});

test('the commercial pipeline lives on the Opportunity, not on the person', () => {
  const ctx = ctxWith();
  assert.ok(ctx.$('OPPORTUNITY_STAGE').includes('Propuesta') && ctx.$('OPPORTUNITY_STAGE').includes('Ganada'));
  assert.ok(!ctx.$('CONTACT_STATUS').includes('Propuesta'), 'pipeline states must not reappear on Contact');
  assert.ok(ctx.isOpportunityOpen({ stage: 'Diagnóstico' }));
  assert.ok(!ctx.isOpportunityOpen({ stage: 'Perdida' }));
});

test('the next follow-up belongs to the interaction that scheduled it', () => {
  const ctx = ctxWith();
  const future = new Date(Date.now() + 864e5).toISOString();
  const past = new Date(Date.now() - 864e5).toISOString();
  ctx.state.interactions.push(
    { id: 'I1', companyId: 'CO1', contactIds: [], nextFollowUpAt: past, subject: 'Vencida' },
    { id: 'I2', companyId: 'CO1', contactIds: [], nextFollowUpAt: future, subject: 'Vigente' });
  assert.equal(ctx.pendingFollowUp().subject, 'Vigente', 'only a future follow-up is pending');
  assert.doesNotMatch(read('domain/interaction.js'), /co\.nextFollowUpAt\s*=|ct\.nextFollowUpAt\s*=/,
    'the follow-up must not be copied onto Company or Contact (DEC-058)');
});

test('the company size band is derived from the canonical employee count', () => {
  const ctx = ctxWith();
  assert.equal(ctx.companySizeBand({ employeeCount: 420 }), '251–500');
  assert.equal(ctx.companySizeBand({ employeeCount: 5000 }), 'Más de 1.000');
  assert.equal(ctx.companySizeBand({}), '—', 'an unknown size reads as unknown, never as a guess');
});

test('the CRM pages read state and never own it', () => {
  for (const p of ['pages/crm-companies.js', 'pages/crm-contacts.js', 'pages/crm-interactions.js', 'pages/crm-opportunities.js']) {
    const src = read(p);
    assert.doesNotMatch(src, /state\.(companies|contacts|interactions|opportunities)\.push\(/,
      `${p} renders; creating records belongs to the domain module that owns them`);
  }
});

test('Interaction outcome badge sizes to text and never wraps',()=>{
  const page=read('pages/crm-interactions.js'),css=require('./contract-source.cjs')('ui-system.css');
  assert.match(page,/class="interaction-outcome-cell"/);
  assert.match(page,/badge interaction-outcome/);
  assert.match(css,/\.interaction-outcome-cell\{width:1%;white-space:nowrap\}/);
  assert.match(css,/\.interaction-outcome\{display:inline-flex;width:max-content;max-width:none;white-space:nowrap\}/);
});

// [AUNEA-UAT-CRM-010] END
