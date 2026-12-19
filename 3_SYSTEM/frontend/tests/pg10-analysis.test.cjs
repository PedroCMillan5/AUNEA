// [AUNEA-UAT-PG10-ANALYSIS-783] START — Verificar la presentación del análisis
const test=require('node:test'),assert=require('node:assert/strict');
const {results}=require('./internal-work-fixture.cjs');
// [AUNEA-UAT-PG10-ANALYSIS-UX-166] START — Readability, risk source, economy and traceability.
test('PG10 shows unique problem facts once, with shared risks and economics in traceability',()=>{
  const source=results.slice(results.indexOf('function diagnosisFindingsHtml('),results.indexOf('function diagnosisProcessBaselineHtml('));
  const primary=source.slice(source.indexOf('<div class="diagnosis-trace-grid">'),source.indexOf('<details class="diagnosis-source-review">'));
  assert.doesNotMatch(primary,/Riesgos en los mismos pasos|Impacto relacionado|No consta una prioridad confirmada/);
  assert.match(source,/Riesgos en esos pasos/);
  assert.match(source,/Impactos relacionados por pasos compartidos/);
  assert.match(source,/relación contextual, no causal/);
  assert.match(source,/distinctCauses/);
  assert.doesNotMatch(source,/class="code internal-only"/);
});
test('PG10 compact economics preserves original source entries and does not present zero as a cash saving',()=>{
  const start=results.indexOf('function diagnosisEconomicsHtml(');
  const end=results.indexOf('function diagnosisRisksHtml(',start);
  const fn=new Function('num','eur','esc','engineLabel','evidenceTypeBackend','econDriverLabel','labelFrom',
    results.slice(start,end)+'\nreturn diagnosisEconomicsHtml;')(
      n=>Number(n).toLocaleString('es-ES'),n=>Number(n).toLocaleString('es-ES')+' €',
      v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;'),
      ()=> 'Hipótesis', x=>x,
      x=>x==='ED12'?'Coste de herramientas':'Coste de capacidad',
      (_,x)=>x
    );
  const html=fn({annual_active_hours:0,annual_wait_hours:0,capacity_value_eur_annual:0,
      current_tool_cost_eur_annual:960,direct_loss_eur_annual:0,realized_cash_saving_eur_annual:0},
    {economicInputs:[
      {driver_id:'ED14',role_or_resource:'ADMIN',capacity_cost_rate_eur_hour:32,evidence_type:'EV04'},
      {driver_id:'ED14',role_or_resource:'MANAGER',capacity_cost_rate_eur_hour:40,evidence_type:'EV04'},
      {driver_id:'ED12',current_tool_cost_eur_annual:960,evidence_type:'EV04'}
    ]});
  assert.match(html,/Valoración laboral incompleta/);
  assert.match(html,/960 €\/año/);
  assert.match(html,/Sin importe acreditado/);
  assert.match(html,/Consultar cálculos, pasos y fuentes \(3 registros\)/);
  assert.equal((html.match(/<details class="diagnosis-economic-detail">/g)||[]).length,1);
  assert.match(html,/Registros económicos originales/);
  assert.match(html,/Administración/);
  assert.match(html,/Dirección \/ responsable/);
  assert.ok(html.includes('32 €/hora de capacidad'));
  assert.ok(html.includes('40 €/hora de capacidad'));
  assert.match(html,/No hay pérdidas directas ni ahorros de caja positivos acreditados/);
  assert.doesNotMatch(html,/ahorro garantizado|Valor anual del trabajo dedicado al proceso/);
  assert.equal((html.match(/<li>/g)||[]).length,3);
});
test('PG10 risk results remain grounded without displaying raw English rationale',()=>{
  const s=results.slice(results.indexOf('function diagnosisRisksHtml('),results.indexOf('function diagnosisRecommendationHtml('));
  const fn=new Function('esc','engineLabel','normalizeArray','diagnosisStepName','labelFrom',
    s+'\nreturn diagnosisRisksHtml;')(
      x=>String(x),(_field,x)=>({R3:'Riesgo crítico',CONTROL_GAP:'Brecha de control'})[x]||x,
      x=>Array.isArray(x)?x:[],(_,id)=>id==='P4'?'Registrar en ERP':id,()=> 'Riesgo'
    );
  const html=fn({inherent_level:'R3',residual_level:'R3',status:'CONTROL_GAP',
    rationale:'Highest contextual risk=R3; controls_present=False. Canonical inputs used=IN-K-01'},
    {risks:[{description:'Error de registro',step_ids:['P4'],likelihood_1_5:3,impact_1_5:4,controls_present:false}]});
  assert.match(html,/Riesgo crítico/);
  assert.match(html,/Brecha de control/);
  assert.match(html,/1 sin controles registrados/);
  assert.match(html,/Error de registro/);
  assert.doesNotMatch(html,/Highest contextual risk|controls_present|Canonical inputs|IN-K-01/);
});
// [AUNEA-UAT-PG10-ANALYSIS-UX-166] END
// [AUNEA-UAT-PG10-ANALYSIS-783] END
