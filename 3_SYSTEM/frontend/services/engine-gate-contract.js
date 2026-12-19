// [AUNEA-FE-ENGINE-GATE-CONTRACT-764] START
// PURPOSE: Comprobar el contrato y la vigencia de las cinco decisiones
// SOURCE: DEC-034/050/052/055
// INPUTS: Estado del estudio y selección actual
// OUTPUTS: Proyección de la vista o validación
// SIDE_EFFECTS: Estado de sesión según la acción
// CHANGE_RISK: HIGH
const ENGINE_GATE_CONTRACT=Object.freeze([
  {id:'RR-03',key:'process_design_first',label:'¿El proceso necesita rediseño de responsabilidades/reglas/controles antes de automatizar?',source:'RULE_RECOMMENDATION RR-03 / IN-R-09',maps:'process_design_preconditions_ok',invert:true},
  {id:'RR-04',key:'existing_tool_can_close',label:'¿Está evidenciado que herramientas ya disponibles cubren las capacidades esenciales mediante configuración/adopción?',source:'RULE_RECOMMENDATION RR-04 / IN-R-02',maps:'existing_tool_can_cover'},
  {id:'IN-R-12',key:'unstructured_interpretation_need',label:'¿Existe una necesidad material de interpretar/resumir/clasificar/recuperar/redactar contenido no estructurado?',source:'MAP_QUESTION_ENGINE_INPUT IN-R-12 / RULE_LEVEL_AI AI-01',maps:'requires_unstructured_ai_assistance'},
  {id:'IN-R-13',key:'bounded_action_space',label:'¿La tarea requiere seleccionar/proponer/ejecutar una acción dentro de un espacio explícitamente acotado?',source:'MAP_QUESTION_ENGINE_INPUT IN-R-13 / RULE_LEVEL_AI AI-02',maps:'requires_bounded_agent_action'},
  {id:'IN-R-11',key:'management_visibility_need',label:'¿El resultado requiere una capa de gestión de carga, aging, cuellos de botella, excepciones o rendimiento?',source:'MAP_QUESTION_ENGINE_INPUT IN-R-11 / RULE_LEVEL_FUNC FL-04',maps:'requires_management_visibility'}
]);
// FN-940149
function engineGates(e){e.engineGates=e.engineGates||{};return e.engineGates}
// FN-940148
function gateResolved(g){return g==='YES'||g==='NO'}
// FN-940147
function gateBool(g){return g==='YES'}
// FN-940146
function engineGateFingerprint(e){
  const g=e?.engineGates||{};
  return JSON.stringify(ENGINE_GATE_CONTRACT.map(c=>[c.key,g[c.key]||'UNRESOLVED']));
}
// FN-940145
function engineGateOutputFresh(e){
  // A matching binary fingerprint is insufficient if its consultant approval
  // was removed or belongs to another AS-IS snapshot.
  return (!e?.diagnosticOutput||typeof e.lastEngineGateFingerprint==='string')
    &&(!e?.lastEngineGateFingerprint||e.lastEngineGateFingerprint===engineGateFingerprint(e))
    &&(!e?.diagnosticOutput||unresolvedEngineGates(e).length===0);
}
// [AUNEA-FE-ENGINE-GATE-CONTRACT-764] END
