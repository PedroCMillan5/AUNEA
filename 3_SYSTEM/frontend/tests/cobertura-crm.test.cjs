// [AUNEA-TEST-COVERAGE-CRM-941] START — Comportamiento del CRM que ninguna prueba vigilaba.
// PURPOSE: cubrir con resultados observables las roturas del CRM que la tanda de mutantes dejó sin detectar.
// SOURCE: docs/audit/pruebas-mutantes.json (lote A1). INPUTS: runtime sin red de runtime-fixture.cjs.
// OUTPUTS: aserciones sobre filtros, paginación, selección y formularios. SIDE_EFFECTS: ninguno fuera del jsdom.
// CHANGE_RISK: LOW.
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {buildRuntime}=require('./runtime-fixture.cjs');

const r=buildRuntime();
const run=src=>r.run(src);
const json=src=>JSON.parse(run('JSON.stringify('+src+')'));
const doc=r.w.document;
const frag=html=>{const t=doc.createElement('template');t.innerHTML=html;return t.content;};
const ids=src=>json(`(${src}).map(x=>x.id)`);

function seed(){
  run(`state.companies=[
    {id:'C1',name:'Alfa',sector:'CNAE25-C',status:'Cliente',employeeCount:30,primaryContactId:'K1'},
    {id:'C2',name:'Beta',sector:'CNAE25-A',status:'Prospecto',employeeCount:400,primaryContactId:null},
    {id:'C3',name:'Gamma',sector:'',status:'Archivada',employeeCount:0,primaryContactId:null}];
  state.contacts=[
    {id:'K1',companyId:'C1',firstName:'Ana',lastName:'Ruiz',role:'Operaciones',status:'Activo'},
    {id:'K2',companyId:'C1',firstName:'Bea',lastName:'Sanz',role:'Operaciones',status:'Inactivo'},
    {id:'K3',companyId:'C2',firstName:'Carlos',lastName:'Gil',role:'Jefa de obra',status:'Pendiente'}];
  state.interactions=[
    {id:'I1',companyId:'C1',contactIds:['K1'],subject:'Primera',occurredAt:'2026-01-01T10:00:00Z'},
    {id:'I2',companyId:'C2',contactIds:['K3'],subject:'Segunda',occurredAt:'2026-03-01T10:00:00Z'},
    {id:'I3',companyId:'C1',contactIds:[],subject:'Tercera',occurredAt:'2026-02-01T10:00:00Z'}];
  state.opportunities=[
    {id:'O1',companyId:'C1',contactIds:['K1'],title:'Pedidos',stage:'Nueva',updatedAt:'2026-01-02'},
    {id:'O2',companyId:'C2',contactIds:['K3'],title:'Facturas',stage:'Ganada',updatedAt:'2026-03-02'}];
  state.engagements=[{id:'E1',companyId:'C1',opportunityId:'O1',title:'Estudio pedidos',answers:{}}];
  state.projects=[];
  state.companyFilters={};state.contactFilters={};state.interactionFilters={};state.opportunityFilters={};
  state.companySearch='';state.contactSearch='';state.selectedCompanyId=null;state.selectedContactId=null;
  state.companyPage=1;state.contactPage=1;state.interactionPage=1;state.opportunityPage=1;
  document.getElementById('modalRoot').innerHTML='';`);
}

test('las clases de estado distinguen cada estado de empresa, contacto y oportunidad',()=>{
  seed();
  assert.deepEqual(json(`['Cliente','Prospecto','Archivada','Otro'].map(companyStatusClass)`),['ok','wait','off','']);
  assert.deepEqual(json(`['Activo','Pendiente','Inactivo','Otro'].map(contactStatusClass)`),['ok','wait','off','']);
  assert.deepEqual(json(`['Ganada','Perdida','En pausa','Nueva'].map(opportunityStageClass)`),['ok','off','','wait']);
});

test('el sector se traduce, el valor histórico se marca y el rango de empleados se calcula',()=>{
  seed();
  assert.equal(run(`companySectorLabel('CNAE25-A')`),'Agricultura, ganadería, silvicultura y pesca');
  assert.equal(run(`companySectorLabel('D07')`),'Pendiente de actualizar');
  assert.equal(run(`companySectorLabel('Texto libre')`),'Texto libre');
  assert.deepEqual(json(`[0,-3,'x',8,40,600].map(companyEmployeeRangeValue)`),['','','','10','50','1000']);
});

test('los contadores de una empresa cuentan solo sus registros',()=>{
  seed();
  assert.deepEqual(json(`companyCounters('C1')`),{contacts:2,engagements:1,projects:0,opportunities:1,interactions:2});
  assert.deepEqual(json(`companyCounters('C2')`),{contacts:1,engagements:0,projects:0,opportunities:1,interactions:1});
});

test('el responsable AUNEA sale del chip visible y, sin chip, del responsable por defecto',()=>{
  seed();
  run(`document.querySelectorAll('.user-chip').forEach(x=>x.remove())`);
  assert.equal(run(`currentAuneaOwnerName()`),run(`AUNEA_DEFAULT_PROJECT_OWNER.name`));
  run(`var __c=document.createElement('div');__c.className='user-chip';__c.innerHTML='<b> Marta </b>';document.body.appendChild(__c)`);
  assert.equal(run(`currentAuneaOwnerName()`),'Marta');
  run(`__c.remove()`);
});

test('los desplegables muestran la opción elegida y no otra',()=>{
  seed();
  const co=frag(run(`companySelectControl('x','Sector',[{value:'A',label:'Uno'},{value:'B',label:'Dos'}],'B')`));
  assert.match(co.querySelector('summary').textContent,/Dos/);
  const ct=frag(run(`contactSelectControl('y','Cargo',['Uno','Dos'],'Dos')`));
  assert.match(ct.querySelector('summary').textContent,/Dos/);
  const cf=frag(run(`contactFilterControl('role','Cargo',['Uno','Dos'],'Dos')`));
  assert.match(cf.querySelector('summary').textContent,/Dos/);
  const inf=frag(run(`interactionFilterControl('companyId','Empresa',[{value:'C1',label:'Alfa'},{value:'C2',label:'Beta'}],'C2')`));
  assert.match(inf.querySelector('summary').textContent,/Beta/);
  const of=frag(run(`opportunityFilterControl('companyId','Empresa',[{value:'C1',label:'Alfa'},{value:'C2',label:'Beta'}],'C2')`));
  assert.match(of.querySelector('summary').textContent,/Beta/);
  run(`state.companyFilters={status:'Prospecto'}`);
  const cfc=frag(run(`companyFilterControl('status','Estado',companyStatusOptions())`));
  assert.equal(cfc.querySelector('summary').textContent.trim(),run(`companyStatusLabel('Prospecto')`));
});

test('el formulario de empresa conserva el sector guardado',()=>{
  seed();
  const f=frag(run(`companyFormBody(state.companies[1])`));
  assert.equal(f.querySelector('#cCoSector').value,'CNAE25-A');
});

test('un cargo que no está en el catálogo se conserva como opción',()=>{
  seed();
  assert.equal(json(`contactRoleOptions('Jefa de obra')`)[0].value,'Jefa de obra');
  assert.equal(json(`contactRoleOptions('')`).length,json(`CONTACT_ROLE_OPTIONS`).length);
});

test('el contacto principal es una relación de la empresa',()=>{
  seed();
  assert.equal(run(`isPrimaryContact(null)`),false);
  assert.equal(run(`isPrimaryContact(contactById('K1'))`),true);
  assert.equal(run(`isPrimaryContact(contactById('K2'))`),false);
});

test('la referencia CRM de un estudio toma la empresa del snapshot y la del estudio si falta',()=>{
  seed();
  const e=`({companyId:'C1',opportunityId:'O1'})`;
  assert.deepEqual(json(`crmStudyReferences(${e},{company:{id:'C1'},contacts:[{id:'K1'}]})`),{company_id:'C1',contact_ids:['K1'],opportunity_id:'O1'});
  assert.equal(json(`crmStudyReferences(${e},{contacts:[]})`).company_id,'C1');
  assert.throws(()=>run(`crmStudyReferences(${e},{company:{id:'C2'}})`),/no coincide/);
});

test('la migración a ficha CRM rellena los campos que faltan en cada empresa',()=>{
  seed();
  const out=json(`(()=>{const list=[{id:'X',name:'X',sector:'D05'}];migrateCompaniesToCrmRecord(list);return list[0];})()`);
  assert.equal(out.sector,'');
  assert.equal(out.legacyBusinessDomainId,'D05');
  assert.equal(out.status,'Prospecto');
  assert.equal(out.primaryContactId,null);
  assert.doesNotThrow(()=>run(`migrateCompaniesToCrmRecord(undefined)`));
});

test('nuevo contacto parte de la empresa pedida y, desde un estudio, no deja cambiarla',()=>{
  seed();
  run(`state.selectedCompanyId='C1';addContact({companyId:'C2'})`);
  assert.equal(doc.getElementById('cContactCompany').value,'C2');
  run(`closeModal();state.activeEngagementId='E1';addContactForEngagementField('DF007')`);
  run(`document.getElementById('cContactCompany').value='C2';document.getElementById('cContactFirst').value='Lola';document.getElementById('modalSave').click()`);
  assert.equal(json(`state.contacts.length`),3,'el contacto de otra empresa no se crea');
  run(`closeModal();state.activeEngagementId=null`);
});

test('las interacciones se ordenan de la más reciente a la más antigua y se filtran',()=>{
  seed();
  assert.deepEqual(ids(`allInteractionsSorted()`),['I2','I3','I1']);
  run(`state.interactionFilters={companyId:'C1'}`);
  assert.deepEqual(ids(`visibleInteractions()`),['I3','I1']);
  run(`state.interactionFilters={companyId:'C1',contactId:'K1'}`);
  assert.deepEqual(ids(`visibleInteractions()`),['I1']);
  run(`state.interactionFilters=undefined`);
  assert.equal(ids(`visibleInteractions()`).length,3);
});

test('los formularios de interacción y oportunidad parten de la empresa del registro',()=>{
  seed();
  run(`state.selectedCompanyId='C1'`);
  assert.match(frag(run(`interactionFormBody({companyId:'C2'})`)).textContent,/Carlos Gil/);
  assert.match(frag(run(`opportunityFormBody({companyId:'C2'})`)).textContent,/Carlos Gil/);
  run(`addInteraction({companyId:'C2'})`);
  assert.equal(doc.getElementById('iCompany').value,'C2');
  run(`document.getElementById('iCompany').value='C1';document.getElementById('iCompany').onchange()`);
  assert.match(doc.querySelector('.modal-body').textContent,/Ana Ruiz/,'al cambiar de empresa se pintan sus contactos');
  run(`closeModal()`);
});

test('las oportunidades enlazan sus estudios y se filtran por empresa y contacto',()=>{
  seed();
  assert.deepEqual(ids(`engagementsOfOpportunity('O1')`),['E1']);
  assert.deepEqual(ids(`engagementsOfOpportunity('O2')`),[]);
  assert.deepEqual(ids(`visibleOpportunities()`),['O2','O1']);
  run(`state.opportunityFilters={companyId:'C1'}`);
  assert.deepEqual(ids(`visibleOpportunities()`),['O1']);
  run(`state.opportunityFilters={companyId:'C2',contactId:'K1'}`);
  assert.deepEqual(ids(`visibleOpportunities()`),[]);
  const row=frag('<table>'+run(`opportunityRow(state.opportunities[0])`)+'</table>');
  assert.match(row.textContent,/Ana Ruiz/);
  assert.match(row.textContent,/Estudio pedidos/);
  assert.ok(row.querySelector('[data-opportunity-actions="O1"]'));
});

test('la lista de empresas filtra por estado, sector, tamaño, archivo y búsqueda',()=>{
  seed();
  assert.deepEqual(ids(`visibleCompanies()`),['C1','C2']);
  run(`state.companyFilters={includeArchived:true}`);assert.deepEqual(ids(`visibleCompanies()`),['C1','C2','C3']);
  run(`state.companyFilters={status:'Cliente'}`);assert.deepEqual(ids(`visibleCompanies()`),['C1']);
  run(`state.companyFilters={sector:companySectorLabel('CNAE25-A')}`);assert.deepEqual(ids(`visibleCompanies()`),['C2']);
  run(`state.companyFilters=undefined;state.companySearch='BET'`);assert.deepEqual(ids(`visibleCompanies()`),['C2']);
});

test('el filtro de empresas no ofrece «Archivada» como estado y no repite sectores',()=>{
  seed();
  const row=frag(run(`companyFilterRow()`));
  const statuses=[...row.querySelectorAll('[data-company-filter-box="status"] [data-value],[data-company-filter-box="status"] button')].map(b=>b.textContent.trim());
  assert.ok(statuses.length>0);
  assert.ok(!statuses.some(s=>/Archivada/.test(s)));
  assert.deepEqual(json(`uniqueVisibleOptions(['A','a','B',''],v=>v)`),[{value:'A',label:'A'},{value:'B',label:'B'}]);
});

test('la paginación se mantiene en rango y corta cada página',()=>{
  seed();
  const rows=`Array.from({length:12},(_,i)=>({id:'R'+i}))`;
  for(const [fn,key] of [['companyPagination','companyPage'],['contactPagination','contactPage'],['interactionPagination','interactionPage'],['opportunityPagination','opportunityPage']]){
    run(`state.${key}=3`);
    const p=json(`${fn}(${rows})`);
    assert.equal(p.page,3,fn);assert.equal(p.totalPages,3,fn);assert.deepEqual(p.rows.map(x=>x.id),['R10','R11'],fn);
    run(`state.${key}=undefined`);
    assert.equal(json(`${fn}(${rows})`).page,1,fn);
  }
});

test('los menús de acciones existen y se cierran',()=>{
  seed();
  assert.ok(frag(run(`companyActionMenu(state.companies[0])`)).querySelector('[data-company-actions="C1"]'));
  assert.ok(frag(run(`interactionActionMenu(state.interactions[0])`)).querySelector('[data-interaction-actions="I1"]'));
  assert.ok(frag(run(`opportunityActionMenu(state.opportunities[0])`)).querySelector('[data-opportunity-actions="O1"]'));
  for(const [id,fn] of [['companyFloatingMenu','closeCompanyFloatingMenu'],['interactionFloatingMenu','closeInteractionFloatingMenu'],['opportunityFloatingMenu','closeOpportunityFloatingMenu']]){
    run(`var __m=document.createElement('div');__m.id='${id}';document.body.appendChild(__m);${fn}()`);
    assert.equal(doc.getElementById(id),null,fn);
  }
});

test('la página de empresas selecciona la primera visible si la elegida queda fuera del filtro',()=>{
  seed();
  run(`state.selectedCompanyId='C1';state.companyFilters={status:'Prospecto'};companiesPage()`);
  assert.equal(run(`state.selectedCompanyId`),'C2');
  run(`state.companyFilters={};state.selectedCompanyId='C1';companiesPage()`);
  assert.equal(run(`state.selectedCompanyId`),'C1');
  const t=frag('<table>'+run(`companyTable(state.companies.slice(0,2),2,1,1)`)+'</table>');
  assert.ok(t.querySelector('[data-select-company="C1"].row-selected'));
  assert.ok(!t.querySelector('[data-select-company="C2"].row-selected'));
  assert.match(frag(run(`companyInspector(null)`)).textContent,/Selecciona una empresa/);
});

test('la página de contactos acota por empresa, filtros y búsqueda',()=>{
  seed();
  assert.equal(run(`contactsPageCompany()`),null);
  assert.deepEqual(ids(`visibleContacts()`),['K1','K3']);
  run(`state.contactFilters={includeInactive:true}`);assert.deepEqual(ids(`visibleContacts('C1')`),['K1','K2']);
  run(`state.contactFilters={role:'Jefa de obra'}`);assert.deepEqual(ids(`visibleContacts()`),['K3']);
  run(`state.contactFilters={status:'Pendiente'}`);assert.deepEqual(ids(`visibleContacts()`),['K3']);
  run(`state.contactFilters=undefined;state.contactSearch='ruiz'`);assert.deepEqual(ids(`visibleContacts()`),['K1']);
  run(`state.contactSearch='';state.selectedCompanyId='C2';state.contactFilters={}`);
  assert.equal(json(`contactsPageCompany().id`),'C2');
  const page=frag(run(`contactsPage()`));
  assert.equal(run(`state.selectedContactId`),'K3');
  assert.match(page.querySelector('.contact-company-picker summary').textContent,/Beta/);
  run(`state.contactFilters={role:'Jefa de obra'}`);
  assert.match(frag(run(`contactFilterRow('C2')`)).querySelector('[data-contact-filter-box="role"] summary').textContent,/Jefa de obra/);
  const tbl=frag('<div>'+run(`contactTable([contactById('K1')],1,1,1)`)+'</div>');
  assert.match(tbl.textContent,/Alfa/);
  assert.ok(frag(run(`contactInspector(null)`)).querySelector('.ins-card,.insp-card,section,div'));
});

test('la página de interacciones respeta el filtro de empresa',()=>{
  seed();
  run(`state.interactionFilters={companyId:'C2'}`);
  const page=frag(run(`interactionsPage()`));
  assert.match(page.textContent,/Segunda/);
  assert.doesNotMatch(page.textContent,/Primera/);
  assert.match(frag(run(`interactionFilterRow()`)).querySelector('[data-interaction-filter-box="contactId"]').textContent,/Carlos Gil/);
  assert.match(frag('<table>'+run(`interactionRow(state.interactions[0])`)+'</table>').textContent,/Ana Ruiz/);
  run(`state.opportunityFilters={companyId:'C1'}`);
  assert.match(frag(run(`opportunityFilterRow()`)).querySelector('[data-opportunity-filter-box="contactId"]').textContent,/Ana Ruiz/);
});

test('el pipeline de oportunidades cuenta cada estado con su número',()=>{
  seed();
  const page=frag(run(`opportunitiesPage()`));
  const pipeline=Object.fromEntries([...page.querySelectorAll('dl.kv dt')].map(dt=>[dt.textContent.trim(),dt.nextElementSibling.textContent.trim()]));
  assert.equal(pipeline['Nueva'],'1');
  assert.equal(pipeline['Ganada'],'1');
  assert.equal(pipeline['Perdida'],undefined);
});
test('la tabla de empresas muestra el cargo del contacto principal',()=>{
  seed();
  const t=frag('<table>'+run(`companyTable(state.companies.slice(0,1),1,1,1)`)+'</table>');
  assert.match(t.textContent,/Ana Ruiz\s*Operaciones/);
});

test('las fichas de empresa y contacto abren con la tarjeta destacada',()=>{
  seed();
  assert.ok(frag(run(`companyInspector(null)`)).querySelector('.ins-card.accent'));
  assert.ok(frag(run(`contactInspector(null)`)).querySelector('.ins-card.accent'));
});

test('el selector de empresa de contactos marca la empresa elegida y permite quitarla',()=>{
  seed();
  const p=frag(run(`contactCompanyPicker(companyById('C2'))`));
  assert.ok(p.querySelector('[data-contact-company-option="C2"].selected'));
  assert.ok(!p.querySelector('[data-contact-company-option=""].selected'));
  assert.ok(p.querySelector('#clearContactCompany'));
  assert.ok(frag(run(`contactCompanyPicker(null)`)).querySelector('[data-contact-company-option=""].selected'));
});

test('el próximo seguimiento de interacciones respeta el filtro de empresa',()=>{
  seed();
  run(`state.interactions[0].nextFollowUpAt='2999-01-01T10:00:00Z';state.interactions[1].nextFollowUpAt='2998-01-01T10:00:00Z';state.interactionFilters={companyId:'C1'}`);
  const page=frag(run(`interactionsPage()`));
  const card=[...page.querySelectorAll('.ins-card')].find(c=>/Próximo seguimiento/.test(c.textContent));
  assert.match(card.textContent,/Primera/);
  assert.doesNotMatch(card.textContent,/Segunda/);
});
// [AUNEA-TEST-COVERAGE-CRM-941] END
