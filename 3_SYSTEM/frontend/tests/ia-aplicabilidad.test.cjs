// [AUNEA-UAT-AI-APPLICABILITY-800] START — Qué grado de IA se ofrece a cada nivel funcional.
// PURPOSE: REF_PRODUCT_OPTION dice desde qué nivel funcional se ofrece cada grado de IA (asistida
//          desde N2, agente y multiagente desde N3) y cómo se precia cada uno. El producto lo
//          ignoraba: la interfaz ofrecía agente acotado a cualquier nivel y el motor cotizaba una
//          combinación sin fila usando la base del nivel, como si ese producto existiera. Además
//          las dos copias del catálogo —la del servidor y la del navegador— podían separarse en
//          silencio, que es justo lo que pasó al dar de alta el multiagente.
// SOURCE: REF_PRODUCT_OPTION, REF_LEVEL_AI, REF_ACTION; decisión del propietario del 19/12/2026
//         (multiagente ofrecible desde N3, con precio automático como la IA asistida).
// INPUTS: los dos catálogos y el runtime real; ninguna cifra escrita a mano.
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

// Una sola regla, una sola fuente: lo que el navegador cree que se ofrece tiene que ser lo mismo
// que cree el motor. Sin esto, dar de alta una opción en un lado la deja invisible en el otro.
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
  // Las direcciones de exploración viven en el banco de análisis; las opciones de solución, en su
  // propio módulo. Se cargan los dos en el orden del manifiesto, que es el del navegador.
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
// Se ejercita el PricingEngine real, no su texto: se le pasa una combinación y se mira el veredicto.
const {spawnSync}=require('node:child_process');
const backend=path.join(root,'..','backend');

function cotiza(n,i,accion,{aiHours=0,effortHours=0}={}){
  const code=`
import json,sys
sys.path.insert(0,'.')
from aunea_backend.engines import PricingEngine, EngineContext
from aunea_backend.models import Recommendation, RiskResult, CommercialScope, EngagementInput
eng = PricingEngine()
rec = Recommendation(action_id=${JSON.stringify(accion)}, functional_level_id=${JSON.stringify(n)},
                     ai_level_id=${JSON.stringify(i)}, capabilities=[], confidence="HIGH", rationale=["t"])
risk = RiskResult(inherent_level="R1", residual_level="R1", status="ASSESSED", rationale="t")
scope = CommercialScope(additional_effort_hours=${effortHours}, ai_effort_hours=${aiHours},
                        scope_bounded=True, integrations_known=True, tool_tco_current=True)
ctx = EngineContext(engagement=EngagementInput(engagement_id="E1", process_instance_id="PI1", process_name="P"))
q = eng.run(ctx, rec, risk, scope)
print(json.dumps({"status": q.status.value if hasattr(q.status,'value') else str(q.status),
                  "option": q.product_option_id, "one_off": q.one_off_eur, "notes": q.notes}))
`;
  const r=spawnSync('python3',['-I','-c',code],{cwd:backend,encoding:'utf8'});
  assert.equal(r.status,0,r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
}

test('una combinación que el catálogo no contempla no se cotiza',()=>{
  const fuera=cotiza('N1','I2','ACT05');
  assert.equal(fuera.status,'BLOCKED','N1 con agente acotado tiene que quedar bloqueada');
  assert.ok(fuera.notes.some(x=>/not a catalogue option/.test(x)),
    'el motivo no se nombra: '+fuera.notes.join(' | '));
  assert.ok(fuera.notes.some(x=>/N1 only offers/.test(x)),
    'no dice qué sí se ofrece en ese nivel: '+fuera.notes.join(' | '));
  // La misma opción al nivel donde sí existe deja de estar bloqueada por este motivo.
  const dentro=cotiza('N3','I2','ACT05',{aiHours:4});
  assert.ok(!dentro.notes.some(x=>/not a catalogue option/.test(x)),
    'N3 con agente sí es una opción del catálogo: '+dentro.notes.join(' | '));
});

test('el multiagente cotiza como la IA asistida: base del nivel más las horas de IA',()=>{
  const fila=(frontTables.REF_PRODUCT_OPTION||[])
    .find(r=>r.Product_Option_ID==='OPT-SYS-N3-I3');
  assert.ok(fila,'OPT-SYS-N3-I3 no está en el catálogo');
  assert.equal(fila.Pricing_Reference_ID,'PR-S03','OPT-SYS-N3-I3 tiene que apuntar a PR-S03');
  const sinHoras=cotiza('N3','I3','ACT07');
  assert.equal(sinHoras.status,'PROVISIONAL','sin horas de IA declaradas queda provisional');
  assert.equal(sinHoras.option,'OPT-SYS-N3-I3');
  const conHoras=cotiza('N3','I3','ACT07',{aiHours:6});
  assert.notEqual(conHoras.status,'BLOCKED','el multiagente ya no bloquea la cotización');
  // Seis horas de IA a la tarifa del catálogo se suman a la base: la diferencia es exactamente eso.
  assert.equal(Math.round(conHoras.one_off-sinHoras.one_off),600,
    'las horas de IA no se están sumando a 100 € cada una');
});
// [AUNEA-UAT-AI-APPLICABILITY-800] END
