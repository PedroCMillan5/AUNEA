// [AUNEA-UAT-GATE-FIXTURE-770] START
// PURPOSE: Preparar los contratos de las cinco decisiones
// SOURCE: DEC-034/050/052/055
// INPUTS: Escenarios de prueba
// OUTPUTS: Aserciones
// SIDE_EFFECTS: Contexto de prueba aislado
// CHANGE_RISK: HIGH
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const adapter=require('./contract-source.cjs')('services/engine-adapter.js');
const css=fs.readFileSync(path.join(root,'ui-system.css'),'utf8');
const start=adapter.indexOf('const ENGINE_GATE_CONTRACT=');
const end=adapter.indexOf('function evidenceTypeBackend(v){',start);
assert.ok(start>=0&&end>start,'Governed gate review source missing');
const source=adapter.slice(start,end);
const reuseCode=fs.readFileSync(path.join(root,'domain/no-reask.js'),'utf8');
const approvalBegin=reuseCode.indexOf('function approvalCriteriaSource(');
const approvalEnd=reuseCode.indexOf('function riskDerivedSourceGaps(',approvalBegin);
assert.ok(approvalBegin>=0&&approvalEnd>approvalBegin);
const approvalFn=reuseCode.slice(approvalBegin,approvalEnd);

const fields=['DF075','DF086','DF087','DF088','DF089','DF050'].map(Field_ID=>({Field_ID}));
const exposed=['ENGINE_GATE_CONTRACT','engineGateReviewEvidence','engineGateCard','inferGateSuggestion','unresolvedEngineGates','openEngineGateReview','gateBool','engineGateFingerprint','engineGateOutputFresh'];
function buildGateContext(stub){
const context=vm.createContext({...stub});
const fn=vm.runInContext(approvalFn+'\n'+source+'\n({'+exposed.join(',')+'})',context);
return {context,fn,allKeys:fn.ENGINE_GATE_CONTRACT.map(x=>x.key)};
}
const record=()=>({
 answers:{DF086:[]},engineGates:{},processSteps:[],frictions:[],
 snapshot:{version:1},answerDetails:{}
});
module.exports={buildGateContext,source,approvalFn,record,fields,adapter,css,root};
// [AUNEA-UAT-GATE-FIXTURE-770] END
