// [AUNEA-UAT-AI-APPLICABILITY-800] START — Qué grado de IA se ofrece a cada nivel funcional.
// PURPOSE: REF_PRODUCT_OPTION dice desde qué nivel funcional se ofrece cada grado de IA (asistida
//          desde N2, agente y multiagente desde N3). El producto lo ignoraba: ofrecía agente a
//          cualquier nivel y cotizaba una combinación sin fila usando la base del nivel. Y las dos
//          copias del catálogo podían separarse en silencio. Desde CFG-P09 (19/12/2026) se fija
//          además la composición: horas × tarifa y el recargo del grado de IA sobre todas ellas.
// SOURCE: REF_PRODUCT_OPTION, REF_LEVEL_AI (Hour_Uplift_Pct), REF_ACTION, CFG-P09; decisiones del
//         propietario del 19/12/2026 (multiagente desde N3; precio por horas con recargo).
// INPUTS: los dos catálogos y el motor real; ninguna cifra escrita a mano.
// OUTPUTS: assertions. SIDE_EFFECTS: ninguno. CHANGE_RISK: MEDIUM.
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const zlib=require('node:zlib');

const root=path.join(__dirname,'..');
const frontTables=JSON.parse(fs.readFileSync(path.join(root,'data/diagnostic-master.min.json'),'utf8')).tables;

function serverTables(){
  const dir=path.join(root,'..','backend','data');
  const bundles=fs.readdirSync(dir).filter(n=>/^registry_v\d+\.json\.gz\.b64$/.test(n));
  assert.equal(bundles.length,1,'se espera exactamente un paquete de reglas, hay '+bundles.length);
  const raw=zlib.gunzipSync(Buffer.from(fs.readFileSync(path.join(dir,bundles[0]),'utf8').trim(),'base64'));
  return JSON.parse(raw.toString('utf8')).tables;
}

// Una sola regla, una sola fuente: dar de alta una opción en un lado no puede dejarla invisible
// en el otro.
test('las dos copias del catálogo dicen lo mismo en las tablas que comparten',()=>{
  const srv=serverTables();
  const comunes=Object.keys(frontTables).filter(t=>Object.prototype.hasOwnProperty.call(srv,t));
  assert.ok(comunes.length>=5,'se esperaban al menos 5 tablas compartidas, hay '+comunes.length);
  for(const t of comunes)
    assert.equal(JSON.stringify(frontTables[t]),JSON.stringify(srv[t]),
      'la tabla '+t+' difiere entre el catálogo del navegador y el del servidor');
});

// --- Qué se ofrece a cada nivel -----------------------------------------------------------------
function workbenchApi(){
  // Los dos módulos se cargan en el orden del manifiesto, que es el del navegador.
  const banco=fs.readFileSync(path.join(root,'domain/analysis-workbench.js'),'utf8');
  const hasta=banco.indexOf('function asisAnalysisSnapshot');
  assert.ok(hasta>0,'no encuentro el final de las direcciones de exploración');
  const opciones=fs.readFileSync(path.join(root,'domain/solution-options.js'),'utf8');
  return new Function('schema',banco.slice(0,hasta)+'\n'+opciones+
    ';return {solutionOptionCatalogue,solutionOptionAiLevels,solutionOptionLabel};')({tables:frontTables});
}

const ofrecibles=n=>new Set((frontTables.REF_PRODUCT_OPTION||[])
  .filter(r=>r.Product_ID==='PROD-S-GEN'&&r.Functional_Level_ID===n&&r.AI_Level_ID)
  .map(r=>String(r.AI_Level_ID)));

test('a cada nivel funcional se ofrece exactamente lo que el catálogo contempla',()=>{
  const {solutionOptionCatalogue}=workbenchApi();
  for(const n of (frontTables.REF_LEVEL_FUNC||[]).map(r=>String(r.Functional_Level_ID))){
    assert.deepEqual([...new Set(solutionOptionCatalogue(n).map(o=>o.aiId))].sort(),
      [...ofrecibles(n)].sort(),'en '+n+' no coincide lo ofrecido con el catálogo');
  }
});

test('el multiagente se ofrece desde N3 y no antes',()=>{
  const {solutionOptionCatalogue,solutionOptionLabel}=workbenchApi();
  const tieneI3=n=>solutionOptionCatalogue(n).some(o=>o.aiId==='I3');
  assert.equal(tieneI3('N1'),false,'N1 no puede ofrecer multiagente');
  assert.equal(tieneI3('N2'),false,'N2 no puede ofrecer multiagente');
  assert.equal(tieneI3('N3'),true,'N3 tiene que ofrecer multiagente');
  assert.equal(tieneI3('N4'),true,'N4 tiene que ofrecer multiagente');
  assert.equal(solutionOptionLabel('I3'),'Con multiagente');
});

test('cada opción ofrecida tiene nivel y acción en el catálogo, y ninguno marcado futuro',()=>{
  const {solutionOptionCatalogue}=workbenchApi();
  const niveles=Object.fromEntries((frontTables.REF_LEVEL_AI||[]).map(r=>[r.AI_Level_ID,r]));
  const acciones=new Set((frontTables.REF_ACTION||[]).map(r=>String(r.Action_ID)));
  const todas=solutionOptionCatalogue();
  assert.ok(todas.length>=4,'se esperaban al menos cuatro opciones, hay '+todas.length);
  for(const o of todas){
    assert.ok(niveles[o.aiId],o.aiId+' no existe en REF_LEVEL_AI');
    assert.ok(acciones.has(o.actionId),o.actionId+' no existe en REF_ACTION');
    assert.doesNotMatch(String(niveles[o.aiId].Status),/FUTURE/,
      o.aiId+' no puede ofrecerse mientras el catálogo lo marque futuro');
  }
});

// --- Lo que hace el motor con esas combinaciones -------------------------------------------------
// Se ejercita el PricingEngine real, no su texto. CFG-P09: el alcance ya no declara horas de IA;
// el recargo va sobre todas las horas (2026-12-19).
const {spawnSync}=require('node:child_process');
const backend=path.join(root,'..','backend');
function cotiza(n,i,accion,{effortHours=0}={}){
  const code=`
import json,sys
sys.path.insert(0,'.')
from aunea_backend.engines import PricingEngine, EngineContext
from aunea_backend.models import Recommendation, RiskResult, CommercialScope, EngagementInput
eng = PricingEngine()
rec = Recommendation(action_id=${JSON.stringify(accion)}, functional_level_id=${JSON.stringify(n)}, ai_level_id=${JSON.stringify(i)}, capabilities=[], confidence="HIGH", rationale=["t"])
risk = RiskResult(inherent_level="R1", residual_level="R1", status="ASSESSED", rationale="t")
scope = CommercialScope(additional_effort_hours=${effortHours}, scope_bounded=True, integrations_known=True, tool_tco_current=True)
ctx = EngineContext(engagement=EngagementInput(engagement_id="E1", process_instance_id="PI1", process_name="P"))
q = eng.run(ctx, rec, risk, scope)
print(json.dumps({"status": str(getattr(q.status,'value',q.status)), "option": q.product_option_id, "one_off": q.one_off_eur, "notes": q.notes}))
`;
  const r=spawnSync('python3',['-I','-c',code],{cwd:backend,encoding:'utf8'});
  assert.equal(r.status,0,r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
}

test('una combinación que el catálogo no contempla no se cotiza',()=>{
  const fuera=cotiza('N1','I2','ACT05');
  assert.equal(fuera.status,'BLOCKED','N1 con agente acotado tiene que quedar bloqueada');
  assert.ok(fuera.notes.some(x=>/not a catalogue option/.test(x)),'el motivo no se nombra: '+fuera.notes.join(' | '));
  assert.ok(fuera.notes.some(x=>/N1 only offers/.test(x)),'no dice qué sí se ofrece: '+fuera.notes.join(' | '));
  // La misma opción al nivel donde sí existe deja de estar bloqueada por este motivo.
  const dentro=cotiza('N3','I2','ACT05',{effortHours:4});
  assert.ok(!dentro.notes.some(x=>/not a catalogue option/.test(x)),'N3 con agente sí existe: '+dentro.notes.join(' | '));
});

test('el precio sale de las horas con el recargo que declara el catálogo, no de la base del nivel',()=>{
  const fila=(frontTables.REF_PRODUCT_OPTION||[]).find(r=>r.Product_Option_ID==='OPT-SYS-N3-I3');
  assert.ok(fila,'OPT-SYS-N3-I3 no está en el catálogo');
  assert.equal(fila.Pricing_Reference_ID,'PR-S03','OPT-SYS-N3-I3 tiene que apuntar a PR-S03');
  assert.equal(cotiza('N3','I3','ACT07').status,'PROVISIONAL','sin horas queda provisional');
  const HORAS=45;   // 1) la base por nivel dejó de sumarse: N1 y N3 sin IA cuestan lo mismo
  const n1=cotiza('N1','I0','ACT03',{effortHours:HORAS});
  const n3=cotiza('N3','I0','ACT03',{effortHours:HORAS});
  assert.equal(n3.one_off,n1.one_off,'el nivel funcional ya no cambia el precio: lo dimensionan las horas');
  // 2) Cada grado cuesta (1 + recargo/100) veces el precio sin IA, con el recargo de REF_LEVEL_AI.
  const recargo=id=>Number((frontTables.REF_LEVEL_AI||[]).find(r=>String(r.AI_Level_ID)===id)?.Hour_Uplift_Pct);
  assert.equal(recargo('I0'),0,'el grado sin IA no puede llevar recargo');
  for(const [ia,accion] of [['I1','ACT04'],['I2','ACT05'],['I3','ACT07']]){
    const pct=recargo(ia);
    assert.ok(Number.isFinite(pct)&&pct>0,'REF_LEVEL_AI no declara recargo para '+ia);
    const q=cotiza('N3',ia,accion,{effortHours:HORAS});
    assert.notEqual(q.status,'BLOCKED',ia+' no debería bloquear: '+q.notes.join(' | '));
    assert.equal(Math.round(q.one_off*100),Math.round(n3.one_off*(1+pct/100)*100),
      ia+' no aplica el recargo del catálogo ('+pct+' %)');
  }
});

// [AUNEA-UAT-AI-APPLICABILITY-800] END
