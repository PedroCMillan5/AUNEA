// [AUNEA-UAT-PG09-FINAL-UX-140] START — Final closure surface regression.
// SOURCE: PG09 DF093–DF100 and existing AS-IS closure contracts.
// No browser/session side effects; synthetic Levante-shaped inputs only.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..');
const stages=require('./contract-source.cjs')('pages/diagnostic-stages.js');
const renderer=require('./contract-source.cjs')('ui/renderer.js');
const css=require('./contract-source.cjs')('ui-system.css');

function excerpt(src,start,end){
  const a=src.indexOf(start),b=src.indexOf(end,a);
  assert.ok(a>=0&&b>a,'Missing governed code boundary: '+start);
  return src.slice(a,b);
}

function demo(){
  const schema={fields:['DF093','DF094','DF095','DF096','DF097','DF098','DF099','DF100'].map(Field_ID=>({Field_ID}))};
  const ctx={
    activeSteps:e=>e.processSteps||[],
    activeFrictions:e=>e.frictions||[],
    evidenceTypeBackend:v=>v||'HYPOTHESIS',engineLabel:(_k,v)=>v,
    confirmedSnapshot:e=>e.confirmedSnapshot||null,
    processLayerConfirmations:e=>e.layerConfirmations||{},
    preCloseConsistencyReview:e=>e.consistency,
    schema,effectiveValue:(f,e)=>e.answers?.[f.Field_ID],
    normalizeArray:x=>Array.isArray(x)?x:x==null?[]:[x],
    esc:x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;'),
    attr:x=>String(x??'').replaceAll('"','&quot;'),
    formatDateEs:x=>String(x).slice(0,10).split('-').reverse().join('/'),
    df017FinalReviewPanel:()=>'<div>Validación de participantes</div>',
    labelFrom:(_set,v)=>v,
    processBoundaryValue:(_e,fid)=>fid==='DF014'?'Factura recibida':'Factura archivada',
    processGraphHtml:(_e,steps,fr,_start,_end,_tab,readonly)=>readonly?'<div class="process-graph-readonly" data-steps="'+steps.length+'" data-frictions="'+fr.length+'">Mapa confirmado</div>':'<button>Editor indebido</button>',
    section:(title,summary,body)=>'<section><h2>'+title+'</h2><p>'+summary+'</p>'+body+'</section>',
    renderStageFields:fields=>fields.map(f=>'<div data-field="'+f.Field_ID+'"></div>').join('')
  };
  const src=excerpt(stages,'function pg09EvidenceItems(', '\nconst __auneaDiagFieldsBindForms');
  const fns=vm.runInNewContext(src+'\n({pg09CaptureContent,validationSummary})',ctx);
  const e={
    processSteps:[{id:'P1',step_name:'Recibir factura'},{id:'P2',step_name:'Decidir aprobación'},{id:'P3',step_name:'Aprobar factura'},{id:'P4',step_name:'Registrar en ERP'}],
    frictions:[
      {id:'F1',friction_type:'reintroducción manual de datos',client_label:'Reintroducción manual',affected_steps:['P4'],evidence_type:'HYPOTHESIS',observable_signal:'Copiar datos de la factura al ERP',frequency:{value:100,mode:'percent'},active_time_loss:{value:5}},
      {id:'F2',friction_type:'falta de visibilidad',client_label:'Falta de visibilidad',affected_steps:['P1','P2'],evidence_type:'HYPOTHESIS',observable_signal:'Seguimiento manual por correo',frequency:{value:30,mode:'percent'},active_time_loss:{value:10}},
      {id:'F3',friction_type:'cuello de botella',client_label:'Espera de aprobación',affected_steps:['P2','P3'],evidence_type:'HYPOTHESIS',observable_signal:'Espera de aprobación',frequency:{value:8,mode:'percent'},wait_time_loss:{value:2880}}
    ],
    risks:[{},{}],economicInputs:[{evidence_type:'HYPOTHESIS'},{evidence_type:'HYPOTHESIS'},{evidence_type:'HYPOTHESIS'}],
    layerConfirmations:{map:true,frictions:true,risks:true,impact:true},
    answers:{DF094:['No hay información crítica pendiente'],DF095:['Evidencia de reintroducción manual de datos','Evidencia de falta de visibilidad','Evidencia de cuello de botella']},
    consistency:{items:['reintroducción manual de datos','falta de visibilidad','cuello de botella'].map((label,i)=>({code:'EVIDENCE_'+i,severity:'REVIEW',message:'Evidencia pendiente: Evidencia de '+label+'. Solicita el soporte y vincúlalo al registro correspondiente.',stage:'S09'})),blockers:[],reviews:[{code:'EVIDENCE_0'},{code:'EVIDENCE_1'},{code:'EVIDENCE_2'}]}
  };
  return {fns,e,schema};
}

test('PG09 keeps evidence-to-friction relations and never changes the canonical evidence list',()=>{
  const {fns,e,schema}=demo();
  const html=fns.pg09CaptureContent(e,schema.fields,{missing:[]});
  assert.equal((html.match(/Evidencia de reintroducción manual de datos/g)||[]).length,1);
  assert.match(html,/Contrasta .*la existencia del problema/);
  assert.match(html,/La información ya está registrada/);
  assert.match(html,/Esta selección no establece un orden entre ellos/);
  assert.match(html,/seguirán identificadas como tales|no significa haberlas demostrado/);
  assert.doesNotMatch(html,/Editor indebido/);
});

// [AUNEA-UAT-PG09-FINAL-UX-140] END
