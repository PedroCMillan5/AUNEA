// [AUNEA-FE-SOLUTION-OPTIONS-801] START — Las opciones de solucion que se contrastan en Escenarios.
// PURPOSE: decidir que grado de IA se ofrece a cada nivel funcional y con que nombre, leyendo la
//          misma tabla que lee el motor de precio. Vivia dentro de analysis-workbench.js, que ya
//          pasa de 300 lineas; se separa para que el criterio de componentes se cumpla aqui.
// SOURCE: REF_PRODUCT_OPTION, REF_LEVEL_AI, REF_ACTION; decision del propietario del 19/12/2026
//         (multiagente ofrecible desde N3, con precio automatico como la IA asistida).
// INPUTS: schema.tables (catalogo gobernado) y ASIS_CONDITIONAL_DIRECTIONS (domain/analysis-workbench.js).
// OUTPUTS: solutionOptionCatalogue, solutionOptionAiLevels, solutionOptionLabel.
// SIDE_EFFECTS: ninguno. CHANGE_RISK: MEDIUM (lo consume Escenarios y el selector de nivel de IA).
// Las opciones de solución que se contrastan en Escenarios. No son las direcciones de arriba:
// aquélla es una tríada de exploración del AS-IS; ésta es el eje de inteligencia de REF_LEVEL_AI
// —I0 reglas sin IA, I1 asistida, I2 agente acotado— emparejado con su acción de REF_ACTION.
// Desde el 19/12/2026 el eje llega a I3 (multiagente), ofrecible desde N3 por decisión gobernada.
// La copia de I0 e I1 se reutiliza de las direcciones gobernadas; la de I2 se deriva campo a campo
// de REF_ACTION ACT05 (Definition) y REF_LEVEL_AI I2 (Definition, Decision_Authority,
// Evidence_Basis), no se redacta libremente.
const SOLUTION_OPTION_I2=Object.freeze({
  name:'Con agente acotado',actionId:'ACT05',aiId:'I2',
  condition:'Si hace falta interpretar el contexto y además dar el siguiente paso, no sólo sugerirlo',
  approach:'Sistema propio con interpretación y acciones acotadas del agente, bajo controles explícitos.',
  advantage:'Puede ejecutar la acción siguiente dentro de límites definidos, no sólo proponerla.',
  drawback:'Autoridad acotada con registro y reglas de control humano; exige controles, trazabilidad, supervisión y evaluación de riesgo más fuertes.',
  dependencies:['Reglas explícitas de control humano y límites de actuación','Registro y trazabilidad de las acciones del agente','Evaluación de riesgo antes de permitir que la IA influya en acciones']
});
// 2026-12-19: I3 (multiagente) se ofrece desde N3 por decision del propietario. Su copia se deriva
// campo a campo de REF_ACTION ACT07 (Definition) y REF_LEVEL_AI I3 (Definition, Decision_Authority),
// como ya se hizo con I2, y hereda las dependencias de I2 porque coordinar varios agentes no relaja
// ningun control de uno solo.
const SOLUTION_OPTION_I3=Object.freeze({
  name:'Con multiagente',actionId:'ACT07',aiId:'I3',
  condition:'Si el caso exige encadenar varios pasos autónomos y no basta con una sola acción acotada',
  approach:'Sistema propio con operación autónoma de varios pasos repartida entre agentes coordinados, bajo controles explícitos.',
  advantage:'Puede recorrer una secuencia completa sin intervención paso a paso.',
  drawback:'Autoridad coordinada de varios pasos con límites, registro y parada humana; exige además definir el papel de cada agente, los traspasos entre ellos, la condición de parada y cómo se deshace una ejecución a medias.',
  dependencies:['Reglas explícitas de control humano, límites de actuación y parada','Registro y traza de extremo a extremo entre los agentes','Condición de terminación y presupuesto de pasos de cada ejecución','Evaluación de riesgo antes de permitir que actúe']
});
// 2026-12-19: REF_PRODUCT_OPTION dice desde que nivel funcional se ofrece cada nivel de IA (asistida
// desde N2, agente y multiagente desde N3). Antes esta funcion devolvia una lista fija de tres, asi
// que la interfaz ofrecia agente acotado a cualquier nivel: una combinacion que el catalogo no
// contempla y que el motor ahora bloquea. Se filtra por la misma tabla que lee el motor.
function solutionOptionAiLevels(functionalLevelId){
  const filas=(schema?.tables?.REF_PRODUCT_OPTION||[])
    .filter(r=>r.Product_ID==='PROD-S-GEN'&&r.AI_Level_ID&&
      (!functionalLevelId||r.Functional_Level_ID===functionalLevelId));
  return new Set(filas.map(r=>String(r.AI_Level_ID)));
}
function solutionOptionCatalogue(functionalLevelId=null){
  const byAi=id=>ASIS_CONDITIONAL_DIRECTIONS.find(d=>d.aiId===id&&d.actionId!=='ACT02')||null;
  const todas=[byAi('I0'),byAi('I1'),SOLUTION_OPTION_I2,SOLUTION_OPTION_I3].filter(Boolean);
  // Sin nivel funcional no se puede decidir aplicabilidad: se devuelven todas, y quien pinta la
  // pantalla pasa el nivel del diagnostico.
  if(!functionalLevelId)return todas.map(d=>Object.freeze({...d}));
  const validos=solutionOptionAiLevels(functionalLevelId);
  const aplicables=todas.filter(d=>validos.has(d.aiId));
  // Un nivel funcional sin ninguna fila en la tabla no significa «no se ofrece nada»: significa que
  // no se puede derivar la aplicabilidad. Vaciar la pantalla ahi seria peor que ofrecer de mas, y el
  // motor bloquea igualmente cualquier combinacion sin fila.
  if(!aplicables.length)return todas.map(d=>Object.freeze({...d}));
  return aplicables.map(d=>Object.freeze({...d}));
}
function solutionOptionLabel(aiId){
  return {I0:'Sin IA',I1:'Asistida por IA',I2:'Con agente acotado',I3:'Con multiagente'}[aiId]||aiId;
}
// [AUNEA-FE-SOLUTION-OPTIONS-801] END
