// [AUNEA-UAT-PG10-TIME-785] START — Verificar las rutas y tiempos del diagnóstico
const test=require('node:test'),assert=require('node:assert/strict');
const {fs,path,root,results}=require('./internal-work-fixture.cjs');
// [AUNEA-UAT-PG10-TIME-169] START — Temporal walkthrough is source-linked and doesn't recompute annual metrics.
test('PG10 displays the step-linked timeline using backend-owned annual contributions',()=>{
  const from=results.indexOf('function diagnosisProcessStepTimelineHtml(');
  const end=results.indexOf('// ['+'AUNEA-FE-PG10-STEP-TIMELINE-169] END',from);
  assert.ok(from>=0&&end>from);
  const fn=new Function('num','esc','attr',results.slice(from,end)+'\nreturn diagnosisProcessStepTimelineHtml;')(
    x=>Number(x).toLocaleString('es-ES',{maximumFractionDigits:2}),
    x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'),
    x=>String(x).replaceAll('"','&quot;'));
  const record={
    processSteps:[
      {id:'P1',step_name:'Recibir factura',active_time:3,wait_time:0,rework_time:0,applies_to:{mode:'ALL'}},
      {id:'P2',step_name:'Aprobar factura',active_time:6,wait_time:240,rework_time:0,
        applies_to:{mode:'PERCENT',value:25}},
      {id:'P3',step_name:'Registrar en ERP',active_time:10,wait_time:0,rework_time:5},
      {id:'OLD',step_name:'Retirado',status:'SUPERSEDED',active_time:500}
    ],
    frictions:[{id:'F2',client_label:'Falta de visibilidad',time_attribution:{step_id:'P3'}}]
  };
  const projection={
    step_breakdown:[
      {step_id:'P1',annual_active_hours:72,annual_wait_exposure_hours:0,annual_rework_hours:0},
      {step_id:'P2',annual_active_hours:36,annual_wait_exposure_hours:1440,annual_rework_hours:0,
        applies_to:{mode:'PERCENT',value:25}},
      {step_id:'P3',annual_active_hours:240,annual_wait_exposure_hours:0,annual_rework_hours:24}
    ],
    additional_friction_breakdown:[{friction_id:'F2',owner_step_id:'P3',minutes_per_event:10,annual_additional_hours:72}]
  };
  const html=fn(projection,record);
  assert.equal((html.match(/class="pg10-time-step"/g)||[]).length,3);
  assert.match(html,/Recibir factura/);
  assert.match(html,/Aprobar factura/);
  assert.match(html,/25 % de los casos/);
  assert.match(html,/240 min/);
  assert.match(html,/(?:1[.]?440) h\/año/);
  assert.match(html,/Falta de visibilidad/);
  assert.match(html,/72 h\/año/);
  assert.match(html,/href="#asis-source-step-P2"/);
  assert.match(html,/no una escala cronológica/);
  assert.match(html,/El recorrido indica orden y bifurcaciones/);
  assert.doesNotMatch(html,/Retirado|href="#asis-source-step-OLD"/);
  const old=fn({},record);
  assert.match(old,/Desglose anual por paso no disponible/);
  assert.doesNotMatch(old,/NaN|undefined h\/año/);
});
test('PG10 temporal UI is linked to source cards and annualization stays server-owned',()=>{
  const a=results.indexOf('function diagnosisProcessStepTimelineHtml(');
  const b=results.indexOf('// ['+'AUNEA-FE-PG10-STEP-TIMELINE-169] END',a);
  const source=results.slice(a,b);
  assert.match(source,/annual_active_hours/);
  assert.match(source,/additional_friction_breakdown/);
  assert.doesNotMatch(source,/annual_cases\s*\*|annual_active_hours\s*=|annual_wait_exposure_hours\s*=/);
  assert.match(results,/diagnosisProcessStepTimelineHtml\(p,record\)/);
  assert.match(results,/\.pg10-time-source\[href/);
  const css=fs.readFileSync(path.join(root,'ui-system.css'),'utf8');
  assert.match(css,/\.pg10-time-route\{/);
  assert.match(css,/\.pg10-time-step:not\(:last-child\):after/);
  assert.match(css,/@media\(max-width:650px\)/);
});
// [AUNEA-UAT-PG10-TIME-169] END


// [AUNEA-UAT-PG10-TEMPORAL-ROUTES-170] START — Canonical routing, frequency and compact totals.
test('PG10 temporal route renders the real yes/no decision and rejoin without inventing route percentages',()=>{
  const all=results.slice(results.indexOf('function diagnosisProcessStepTimelineHtml('),
    results.indexOf('// ['+'AUNEA-FE-PG10-STEP-TIMELINE-169] END'));
  const process=fs.readFileSync(path.join(root,'domain/process.js'),'utf8');
  const from=process.indexOf('function processBranchStructure(');
  const to=process.indexOf('// ['+'AUNEA-FE-PROC-BRANCH-075] END',from);
  assert.ok(from>=0&&to>from);
  const actualBranch=new Function('processDecisionStep','normalizeArray',process.slice(from,to)+
    '\nreturn processBranchStructure;')(
      step=>step._ui?.has_decision===true,
      x=>Array.isArray(x)?x:[]);
  const htmlFn=new Function('num','esc','attr','processBranchStructure',all+
    '\nreturn diagnosisProcessStepTimelineHtml;')(
      n=>Number(n).toLocaleString('es-ES',{maximumFractionDigits:2}),
      s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'),
      s=>String(s).replace(/"/g,'&quot;'),
      actualBranch
    );
  const record={processSteps:[
    {id:'P1',step_name:'Recibir factura',normal_next_step:'P2',active_time:3,wait_time:0,rework_time:0},
    {id:'P2',step_name:'Determinar aprobación',_ui:{has_decision:true},normal_next_step:'P3',
      exception_path:{destination_step:'P4'},active_time:2,wait_time:0,rework_time:0},
    {id:'P3',step_name:'Aprobar factura',normal_next_step:'P4',active_time:6,wait_time:768,rework_time:0,
      applies_to:{mode:'PERCENT',value:30}},
    {id:'P4',step_name:'Registrar en ERP',normal_next_step:'__END__',active_time:10,wait_time:0,rework_time:5,
      error_rate:{mode:'percent',value:8}}
  ],frictions:[{id:'F2',client_label:'Seguimiento manual'},
    {id:'F3',client_label:'Esperas por aprobación',affected_steps:['P3']}]};
  const proj={step_breakdown:record.processSteps.map(s=>({step_id:s.id,annual_active_hours:100,
    annual_wait_exposure_hours:s.id==='P3'?5529.6:0,
    annual_rework_hours:s.id==='P4'?9.6:0,
    applies_to:s.applies_to||{mode:'ALL'},error_rate:s.error_rate})),
    additional_friction_breakdown:[{friction_id:'F2',owner_step_id:'P4',
      minutes_per_event:10,frequency:{mode:'percent',value:30,period:'case'},
      annual_additional_hours:72}]};
  const html=htmlFn(proj,record);
  assert.match(html,/Bifurcaciones del proceso confirmado/);
  assert.match(html,/Decisión: Determinar aprobación/);
  assert.match(html,/Sí<\/strong><span>Aprobar factura → Registrar en ERP/);
  assert.match(html,/No<\/strong><span>Registrar en ERP/);
  assert.match(html,/pg10-time-route-branched/);
  assert.equal((html.match(/class="pg10-time-step"/g)||[]).length,4);
  assert.equal((html.match(/href="#asis-source-step-P4"/g)||[]).length,1);
  assert.match(html,/30 % de los casos/);
  assert.match(html,/768 min/);
  assert.match(html,/Fricciones relacionadas con este paso: Esperas por aprobación/);
  assert.match(html,/Relación contextual, sin duplicar la espera/);
  assert.match(html,/5\.?529,6 h\/año/);
  assert.match(html,/Frecuencia de retrabajo: 8 % de las ejecuciones de este paso/);
  assert.match(html,/Frecuencia: 30 % de los casos/);
  assert.match(html,/72 h\/año/);
  assert.doesNotMatch(html,/70 %|Tiempo total del proceso: 768/);
});
test('PG10 shows four primary annual metrics while preserving the four secondary values on demand',()=>{
  const from=results.indexOf('function diagnosisProcessBaselineHtml(');
  const to=results.indexOf('// ['+'AUNEA-FE-PG10-ANALYSIS-UX-166] START',from);
  assert.ok(from>=0&&to>from);
  const fn=new Function('num','esc','asisSourceBoundary','diagnosisProcessStepTimelineHtml',
    results.slice(from,to)+'\nreturn diagnosisProcessBaselineHtml;')(
    n=>Number(n).toLocaleString('es-ES',{maximumFractionDigits:2}),
    x=>String(x),()=> '250 min',()=> '<section>Recorrido temporal</section>');
  const result=fn({
    annual_cases:1440,annual_active_hours:403.2,annual_friction_additional_hours:72,
    annual_total_active_hours:475.2,annual_wait_exposure_hours:5529.6,
    annual_rework_hours:9.6,status:'CALCULATED',gaps:[]},{});
  const visible=result.slice(0,result.indexOf('<details class="pg10-time-summary-detail">'));
  const detail=result.slice(result.indexOf('<details class="pg10-time-summary-detail">'));
  assert.equal((visible.match(/class="notice pg10-time-summary-card"/g)||[]).length,4);
  assert.equal((detail.match(/class="notice pg10-time-summary-card"/g)||[]).length,4);
  for(const literal of ['1440','475,2 h/año','5529,6 caso-horas/año','9,6 h/año'])
    assert.ok(visible.replace(/(?<=\d)\.(?=\d{3}(?:[,\s]|$))/g,'').includes(literal),literal);
  for(const literal of ['403,2 h/año','72 h/año','250 min','Componentes calculados'])
    assert.ok(detail.includes(literal),literal);
  assert.match(result,/Comparación numérica no disponible/);
  assert.doesNotMatch(result,/ahorro acreditado de 475/);
});
// [AUNEA-UAT-PG10-TEMPORAL-ROUTES-170] END


// [AUNEA-UAT-PG10-TEMPORAL-EXPLANATIONS-171] START — Coherence, source overlap, trace and risk.
test('PG10 renders numeric consistency without claiming elapsed reconciliation',()=>{
  const from=results.indexOf('function diagnosisProcessBaselineHtml(');
  const to=results.indexOf('// ['+'AUNEA-FE-PG10-ANALYSIS-UX-166] START',from);
  const source=results.slice(from,to);
  const build=new Function('num','esc','asisSourceBoundary','diagnosisProcessStepTimelineHtml',
    source+'\nreturn diagnosisProcessBaselineHtml;')(
      n=>Number(n).toLocaleString('es-ES',{maximumFractionDigits:2}),String,
      ()=> '250 min',()=>'<p>Ruta temporal</p>');
  const base={annual_cases:1440,annual_active_hours:403.2,
    annual_total_active_hours:475.2,annual_wait_exposure_hours:5529.6,
    annual_rework_hours:9.6,annual_friction_additional_hours:72,status:'CALCULATED',gaps:[],
    numeric_comparison:{status:'WITHIN_REVIEW_THRESHOLD',declared_minutes:250,
      component_minutes:250.6,difference_minutes:0.6,difference_percent:0.24,
      review_threshold_percent:25,elapsed_reconciled:false}};
  const record={frictions:[{id:'F1',client_label:'Reintroducción manual',
      active_time_loss:{value:5},time_attribution:{mode:'INCLUDED',step_id:'P4'}}],
    processSteps:[{id:'P4',step_name:'Registrar en ERP',rework_time:5}]};
  const html=build(base,record);
  assert.match(html,/Comparación numérica orientativa · tiempo de ciclo no conciliado/);
  assert.match(html,/250,6 min/);
  assert.match(html,/0,6 min/);
  assert.match(html,/0,24 %/);
  assert.match(html,/la proximidad de cifras no acredita el tiempo end-to-end/);
  assert.match(html,/Comprobación de posibles actividades coincidentes/);
  assert.match(html,/No se suma dos veces la fricción incluida/);
  assert.doesNotMatch(html,/Tiempo transcurrido confirmado|Ahorro demostrado/);
  const incomplete=build({...base,numeric_comparison:{status:'UNAVAILABLE'}},record);
  assert.match(incomplete,/Comparación numérica no disponible/);
});
test('PG10 shows source factors without asserting root cause; hides technical evidence by default',()=>{
  const fn=results.slice(results.indexOf('function diagnosisFindingsHtml('),
    results.indexOf('// ['+'AUNEA-FE-PG10-STEP-TIMELINE-169] START'));
  assert.match(fn,/Factores declarados \(no demuestran causa raíz\)/);
  assert.match(fn,/No se ha acreditado una causa distinta/);
  assert.match(fn,/pg10-technical-trace/);
  assert.match(fn,/evidenceTypeBackend\(f.evidence_type\)/);
  assert.doesNotMatch(fn,/f.id\|\|'Sin identificador'/);
});
test('PG10 explains monetary limits and risk triggers with existing source attributes',()=>{
  const econ=results.slice(results.indexOf('function diagnosisEconomicsHtml('),
    results.indexOf('function diagnosisRisksHtml('));
  assert.match(econ,/tarifas registradas/);
  const risk=results.slice(results.indexOf('function diagnosisRisksHtml('),
    results.indexOf('// ['+'AUNEA-FE-PG10-ANALYSIS-UX-166] END'));
  assert.match(risk,/r\.critical_trigger===true/);
  assert.match(risk,/r\.sensitive_or_high_impact===true/);
  assert.match(risk,/No constan controles que permitan justificar una reducción/);
  assert.match(risk,/Factores registrados para la valoración/);
});
// [AUNEA-UAT-PG10-TEMPORAL-EXPLANATIONS-171] END
// [AUNEA-UAT-PG10-TIME-785] END
