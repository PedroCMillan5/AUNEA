// [AUNEA-UAT-PG10-WORKSPACE-784] START — Verificar las acciones del espacio de diagnóstico
const test=require('node:test'),assert=require('node:assert/strict');
const {fs,path,root,results,sharedNoticeSource,workbench,state}=require('./internal-work-fixture.cjs');
// [AUNEA-UAT-PG10-WORKSPACE-167] START — Stable layout, source-only synthesis and preserved review actions.
test('PG10 uses exactly six sections in one stable rendering path with no recommendation cards',()=>{
  const start=results.indexOf('function resultsPage('),end=results.indexOf('\n// ['+'AUNEA-FE-PG10-WORKSPACE-167] END',start);
  assert.ok(start>=0&&end>start);
  const page=results.slice(start,end);
  const sections=['Resumen del estudio','Estado actual y mapa AS-IS','Integridad de datos y gaps',
    'Diagnóstico calculado','Conclusiones y prioridades','Revisión y continuación'];
  sections.forEach((name,i)=>assert.equal(page.split("auneaUiLegacySection('"+(i+1)+'. '+name+"'").length-1,1,name));
  assert.equal((page.match(/auneaUiLegacySection\('/g)||[]).length,6);
  assert.doesNotMatch(page,/section\('Recomendación preliminar'|section\('Alternativas de intervención a contrastar'/);
  assert.match(page,/const official=currentDiagnosticOutput\(e\)/);
  assert.match(page,/if\(!hasConfirmedEngagementSnapshot\(e\)\) return pageTop/);
  assert.match(page,/recommendationReady/);
  assert.match(page,/asisCoverageHtml\(e,official/);
  assert.match(page,/asisBaselineHtml\(e\)/);
  assert.match(page,/diagnosisFindingsHtml\(record,official\.pain_results/);
  assert.match(page,/pg10SynthesisHtml\(record,data\)/);
  assert.match(page,/pg10ReviewHtml\(e,official,asis/);
  assert.match(page,/pg10-critical-points/);
});
test('PG10 shared trace excludes historical economic and risk records from active findings',()=>{
  const from=results.indexOf('function diagnosisTrace(');
  const to=results.indexOf('function diagnosisReadonlyMap(',from);
  const trace=new Function('diagnosisLinkedFrictions','normalizeArray',
    results.slice(from,to)+'\nreturn diagnosisTrace;')(
      ()=>[{id:'F1',affected_steps:['P1']}],
      x=>Array.isArray(x)?x:x==null?[]:[x]);
  const record={economicInputs:[
    {id:'E1',step_ids:['P1'],status:'ACTIVE'},
    {id:'E2',step_ids:['P1'],status:'SUPERSEDED'},
    {id:'E3',step_ids:['P2'],status:'ACTIVE'}
  ],risks:[
    {id:'R1',step_ids:['P1'],status:'ACTIVE'},
    {id:'R2',step_ids:['P1'],status:'SUPERSEDED'},
    {id:'R3',step_ids:['P2'],status:'ACTIVE'}
  ]};
  const read=trace(record,{pain_id:'PAIN1'});
  assert.deepEqual(read.stepIds,['P1']);
  assert.deepEqual(read.economics.map(x=>x.id),['E1']);
  assert.deepEqual(read.risks.map(x=>x.id),['R1']);
  assert.equal(record.economicInputs.length,3,'read only: original sources remain intact');
});
test('PG10 synthesis reads the backend projection without inventing rankings, causal savings or priorities',()=>{
  const start=results.indexOf('function pg10SynthesisHtml(');
  const end=results.indexOf('\nfunction pg10ReviewHtml(',start);
  assert.ok(start>=0&&end>start);
  const fn=new Function('normalizeArray','diagnosisTrace','diagnosisStepName','diagnosisPainLabel',
    'engineLabel','esc','labelFrom','evidenceTypeBackend','num','attr',
    sharedNoticeSource+'\n'+results.slice(start,end)+'\nreturn pg10SynthesisHtml;')(
      v=>Array.isArray(v)?v:v==null?[]:[v],
      (_record,p)=>({
        frictions:[{id:p.frictionId,friction_type:'FT1',observable_signal:'Seguimiento manual',
          evidence_type:'HYPOTHESIS',client_label:p.pain_id==='P02'?'Duplicación de captura':'Falta de visibilidad'}],
        stepIds:[p.stepId],risks:[{description:'Riesgo registrado en ese paso'}]
      }),
      (_record,id)=>id==='S1'?'Registrar factura':'Aprobar factura',
      id=>id==='P02'?'Reintroducción manual':'Espera de aprobación',
      (_kind,v)=>v==='HIGH'?'Alta':v==='LOW'?'Baja':v==='CONFIRMED'?'Confirmado':v==='INDICATED'?'Indicado':v,
      s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;'),
      (_,v)=>v, x=>x, n=>String(n).replace('.',','),x=>String(x)
    );
  const data={status:'ANALYZED',pain_results:[
    {pain_id:'P02',frictionId:'F1',stepId:'S1',confidence:'LOW',state:'CONFIRMED'},
    {pain_id:'P03',frictionId:'F2',stepId:'S2',confidence:'HIGH',state:'INDICATED'}
  ],process_time_projection:{
    additional_friction_breakdown:[{friction_id:'F2',mode:'ADDITIONAL',annual_additional_hours:12}],
    step_breakdown:[{step_id:'S2',annual_wait_exposure_hours:450,annual_rework_hours:0},
      {step_id:'S1',annual_wait_exposure_hours:0,annual_rework_hours:5}]
  }};
  const html=fn({answers:{DF096:['F2']}},data);
  assert.match(html,/Reintroducción manual/);
  assert.match(html,/Espera de aprobación/);
  assert.equal((html.match(/Prioridad señalada por el cliente/g)||[]).length,1);
  assert.match(html,/12 h\/año/);
  assert.match(html,/450 h\/año/);
  assert.match(html,/5 h\/año/);
  assert.match(html,/Exposición contextual, no atribuida como causa exclusiva/);
  assert.match(html,/Ya incluido en el diagnóstico económico; no es un ahorro/);
  assert.match(html,/Calidad de evidencia/);
  assert.match(html,/Riesgos en los mismos pasos/);
  assert.match(html,/Relación contextual, no causal/);
  assert.match(html,/Contrastar el mecanismo observado/);
  assert.match(html,/Estos hallazgos no constituyen un ranking/);
  assert.match(html,/no deben sumarse entre tarjetas/);
  assert.match(html,/El diseño del TO-BE/);
  assert.doesNotMatch(html,/Prioridad analítica: (Alta|Baja)|Ahorro anual generado|tiempo futuro calculado/);
  assert.match(html,/class="pg10-conclusion-source"/);
  assert.match(fn({answers:{DF096:[]}},data),/El cliente no ha señalado prioridades/);
  assert.match(fn({answers:{}},null),/Todavía no existe un análisis/);
  // Projection missing is not zero: no number, no invented year value.
  const noTime=fn({answers:{}},{status:'ANALYZED',pain_results:data.pain_results});
  assert.match(noTime,/Impacto específico no cuantificado/);
  assert.doesNotMatch(noTime,/12 h\/año|450 h\/año/);
  const withExcluded=fn({answers:{}},{status:'ANALYZED',
    pain_results:[
      {pain_id:'P02',frictionId:'F1',stepId:'S1',confidence:'LOW',state:'NOT_DETECTED'},
      {pain_id:'P03',frictionId:'F2',stepId:'S2',confidence:'LOW',state:'INSUFFICIENT_EVIDENCE'}
    ]});
  assert.doesNotMatch(withExcluded,/Reintroducción manual|Espera de aprobación/);
  assert.match(withExcluded,/No hay hallazgos confirmados o indicados/);
  assert.match(withExcluded,/1 señal sin evidencia suficiente/);
});
test('PG10 review distinguishes preliminary PG11 from official design and never double-approves',()=>{
  const a=results.indexOf('function pg10ReviewHtml('),b=results.indexOf('\nfunction resultsPage(',a);
  assert.ok(a>=0&&b>a);
  const renderer=fs.readFileSync(path.join(root,'ui/renderer.js'),'utf8');
  const sharedDisclosure=renderer.match(/\/\/ \[AUNEA-FE-GLOBAL-DISCLOSURE-450\] START[\s\S]*?\/\/ \[AUNEA-FE-GLOBAL-DISCLOSURE-450\] END/)?.[0];
  assert.ok(sharedDisclosure,'Actual shared disclosure builder is available');
  const fn=new Function('esc','attr','diagnosisEngineDecisionTraceHtml',
    sharedDisclosure+'\n'+sharedNoticeSource+'\n'+results.slice(a,b)+'\nreturn pg10ReviewHtml;')(
      v=>String(v),v=>String(v),()=>'<p>Decisión técnica registrada</p>');
  const pending=fn({},null,{status:'ANALYZED'},[],[{},{}],{status:'OBSOLETE'},false);
  assert.match(pending,/id="reviewEngineGates"/);
  assert.doesNotMatch(pending,/id="checkRecommendationReadiness"/);
  assert.match(pending,/<button class="btn btn-primary" id="reviewEngineGates">Revisar las cinco decisiones técnicas<\/button>/);
  assert.equal((pending.match(/id="reviewEngineGates"/g)||[]).length,1);
  assert.doesNotMatch(pending,/id="runDiag"/);
  assert.match(pending,/id="pg10RecommendationStatus"/);
  assert.match(pending,/id="pg10OpenAsisSources"/);
  assert.match(pending,/Primero revisa y confirma las decisiones técnicas/);
  assert.match(pending,/data-page="tobe"/);
  assert.match(pending,/Consultar fuentes AS-IS/);
  assert.match(pending,/resultado oficial anterior no vigente/);
  assert.match(pending,/Consultar TO-BE preliminar/);
  assert.match(pending,/No crea ni aprueba el proceso futuro, y no calcula ahorros/);
  assert.equal((pending.match(/btn btn-primary/g)||[]).length,1);
  assert.doesNotMatch(pending,/id="confirmDiagnosis"|id="approveDiagnosis"/);
  assert.match(pending,/Ver condiciones para generar la recomendación/);
  assert.match(pending,/Consultar fuentes y opciones de revisión/);
  assert.equal((pending.match(/data-page="tobe"/g)||[]).length,1);
  const capturePending=fn({},null,{status:'INPUT_GAPS'},['DF017'],[{},{}],{status:'CURRENT'},false);
  assert.match(capturePending,/<button class="btn btn-primary" id="pg10OpenAsisSources">Revisar los datos obligatorios del AS-IS<\/button>/);
  assert.equal((capturePending.match(/id="pg10OpenAsisSources"/g)||[]).length,1);
  assert.equal((capturePending.match(/id="reviewEngineGates"/g)||[]).length,1);
  assert.equal((capturePending.match(/btn btn-primary/g)||[]).length,1);
  const ready=fn({},null,{status:'ANALYZED'},[],[],{status:'CURRENT'},true);
  assert.match(ready,/Calcular recomendación oficial/);
  assert.match(ready,/id="runDiag"/);
  assert.doesNotMatch(ready,/id="checkRecommendationReadiness"/);
  assert.equal((ready.match(/id="reviewEngineGates"/g)||[]).length,1);
  assert.equal((ready.match(/btn btn-primary/g)||[]).length,1);
  const official=fn({}, {pain_results:[]},{status:'ANALYZED'},[],[],{status:'CURRENT'},true);
  assert.match(official,/Continuar al diseño TO-BE/);
  assert.match(official,/Decisión técnica registrada/);
  assert.equal((official.match(/btn btn-primary/g)||[]).length,1);
  assert.equal((official.match(/data-page="tobe"/g)||[]).length,1);
  assert.doesNotMatch(official,/id="checkRecommendationReadiness"/);
  assert.doesNotMatch(official,/Consultar TO-BE preliminar/);
  assert.equal((official.match(/id="reviewEngineGates"/g)||[]).length,1);
});
test('PG11 preliminary view states its purpose, remains read-only and routes back to PG10',()=>{
  const start=results.indexOf("function tobePage()"),
    end=results.indexOf("// [AUNEA-FE-PG11-WORKSPACE-205] END",start);
  assert.ok(start>0&&end>start);
  const source=results.slice(start,end);
  assert.match(source,/TO-BE preliminar/);
  assert.match(source,/Para qué sirve esta vista/);
  assert.match(source,/Qué puedes hacer ahora/);
  assert.match(source,/Qué falta para diseñar/);
  assert.match(source,/Qué no sucede aquí/);
  assert.match(source,/no se crea ni aprueba un TO-BE/);
  assert.match(source,/no se calculan ahorros o precios futuros/);
  assert.match(source,/Volver a revisión del AS-IS/);
  assert.match(source,/data-page="resultados"/);
  assert.match(source,/cinco decisiones técnicas internas/);
  assert.match(source,/recomendación oficial vigente/);
  const startPreliminary=source.indexOf('if(!currentDiagnosticOutput(e))');
  const endPreliminary=source.indexOf('if(!p)return pageTop',startPreliminary);
  assert.ok(startPreliminary>0&&endPreliminary>startPreliminary,
    'the optional version-recovery screen precedes the read-only PG10 gate');
  const preliminary=source.slice(startPreliminary,endPreliminary);
  assert.doesNotMatch(preliminary,/id="createTobeDraft"|advanceTobeStatus\(/);
});
test('PG10 AS-IS source navigation returns to exactly the prior review position without mutating Engagement',()=>{
  const stateJs=fs.readFileSync(path.join(root,'core/state.js'),'utf8');
  const processJs=fs.readFileSync(path.join(root,'domain/process.js'),'utf8');
  const shellJs=fs.readFileSync(path.join(root,'ui/shell.js'),'utf8');
  const start=stateJs.indexOf('let __pg10SourceOrigin=null;'),end=stateJs.indexOf('// ['+'AUNEA-FE-PG10-SOURCE-RETURN-178] END',start);
  assert.ok(start>=0&&end>start);
  assert.match(processJs,/id="returnFromAsisToPg10"/);
  assert.match(results,/id="pg10OpenAsisSources"/);
  assert.match(results,/id="pg10-review-section"/);
  assert.match(shellJs,/pg10OpenAsisSources.*openPg10Sources/);
  assert.match(shellJs,/returnFromAsisToPg10.*returnFromAsisToPg10/);
  assert.match(shellJs,/reviewEngineGates/);
  const e={id:'E-TEST',confirmedAsIs:true,answers:{DF026:250}};
  const snapshots=JSON.stringify(e),calls=[];
  let currentPage='resultados';
  const navState={activePage:'resultados'};
  const support={open:true};
  const api=new Function('currentEng','setPage','window','document','state',
    stateJs.slice(start,end)+'\nreturn {openPg10Sources,canReturnToPg10FromAsis,returnFromAsisToPg10};')(
    ()=>e,page=>{currentPage=page;calls.push(page);navState.activePage=page},
    {scrollY:763,scrollTo:(x,y)=>calls.push(['scroll',x,y])},
    {getElementById:()=>({scrollIntoView:()=>calls.push('fallback')}),querySelector:()=>support},
    navState
  );
  api.openPg10Sources();
  support.open=false;
  assert.equal(currentPage,'proceso');
  assert.equal(api.canReturnToPg10FromAsis(e),true);
  api.returnFromAsisToPg10();
  assert.equal(currentPage,'resultados');
  assert.deepEqual(calls,['proceso','resultados',['scroll',0,763]]);
  assert.equal(support.open,true,'the source/review controls remain expanded on return');
  assert.equal(api.canReturnToPg10FromAsis(e),false);
  assert.equal(JSON.stringify(e),snapshots,'source lookup never edits confirmed input');
});
test('PG10 requirements stay informational and the primary decision action keeps the existing review handler',()=>{
  const shellJs=fs.readFileSync(path.join(root,'ui/shell.js'),'utf8');
  assert.match(shellJs,/reviewEngineGates.*openEngineGateReview/);
  const source=results.slice(results.indexOf('function pg10ReviewHtml('),results.indexOf('\nfunction resultsPage('));
  assert.match(source,/Ver condiciones para generar la recomendación/);
  assert.match(source,/id="pg10RecommendationStatus"/);
  assert.match(source,/id="reviewEngineGates"/);
  assert.match(source,/class="btn btn-primary" id="reviewEngineGates"/);
  assert.doesNotMatch(source,/id="checkRecommendationReadiness"/);
  assert.match(source,/id="pg10OpenAsisSources"/);
  assert.match(source,/data-page="tobe"/);
  assert.doesNotMatch(source,/function\s+runDiagnosis\s*\(/);
});
test('PG10 collapsed map source cards open from map and finding navigation',()=>{
  const start=results.indexOf('function bindDiagnosticMapPointNavigation('),end=results.indexOf('\nfunction ',start+10);
  const source=results.slice(start,end);
  assert.match(source,/closest\?\.\('\.pg10-critical-points'\)/);
  assert.match(source,/if\(parent\)parent\.open=true/);
  assert.match(source,/\.diagnosis-finding a\[href/);
  assert.match(source,/\.pg10-conclusion-source\[href/);
});
// [AUNEA-UAT-PG10-WORKSPACE-167] END

// [AUNEA-UAT-PG10-DIAGNOSTIC-ACTION-168] START
test('PG10 analysis action has a visible gap below the informational notice',()=>{
  const css=fs.readFileSync(path.join(root,'ui-system.css'),'utf8');
  const from=workbench.indexOf('function asisBaselineHtml(');
  const body=workbench.slice(from,workbench.indexOf('// ['+'AUNEA-FE-PG10-ASIS-ECON-165] END',from));
  assert.match(body,/class="notice info"/);
  assert.match(body,/id="analyzeAsisOnly"/);
  assert.ok(css.includes('#analyzeAsisOnly{margin-top:16px;}'));
});
// [AUNEA-UAT-PG10-DIAGNOSTIC-ACTION-168] END
// [AUNEA-UAT-PG10-WORKSPACE-784] END
