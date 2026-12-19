// [AUNEA-FE-PRICE-SAME-BASE-720] START — Por qué varias opciones comparten precio
// PURPOSE: Las opciones salían con la misma cifra y ninguna explicación, así que parecía un
//          fallo del catálogo. No lo es: el precio se compone de TRES factores y sólo dos de ellos
//          cambian entre estas opciones. La COMPLEJIDAD fija la base (nivel funcional N1..N4), las
//          HORAS declaradas se suman a CFG-P02, y la IA no multiplica nada: entra por las horas de
//          IA que se declaren (REF_PRODUCT_OPTION BASE_PLUS_EXPLICIT_AI_SCOPE para I1 e I3) o
//          fuerza precio manual (MANUAL_PRICING_REQUIRED para I2). Al mismo nivel funcional y sin
//          horas declaradas, la cifra coincide, y lo que separaría a las opciones son horas
//          (CFG-P02, sin recargo porcentual) que el motor sólo admite para la recomendación
//          vigente (engines.py 664: «El alcance corresponde a otra recomendación»).
// SOURCE: REF_PRICING, cuyos arquetipos System son N1..N4; CFG-P02/CFG-P03; engines.py 645-673.
// INPUTS: diagnóstico y opciones calculadas. OUTPUTS: una nota, sólo cuando hay algo que explicar.
// SIDE_EFFECTS: ninguno. CHANGE_RISK: LOW.
// No se escribe aquí ninguna tarifa: la cifra por hora la publica el backend en el desglose de
// implantación y sólo se enseña allí.
// [AUNEA-FE-OPTION-AUTHORITY-733] START — Decir cuando dos opciones son la misma para el motor
// PURPOSE: _caps_for (engines.py 585-596) sólo bloquea capacidades de IA cuando el nivel es I0.
//          Entre «asistida por IA» y «con agente acotado» no hay ni una línea de diferencia: mismas
//          capacidades, misma cobertura y, con el mismo nivel funcional, mismo precio. El consultor
//          estaba comparando dos columnas que el motor trata como una, y nadie se lo decía.
// SOURCE: capability_delta.included de cada escenario calculado; REF_LEVEL_AI.Decision_Authority.
// INPUTS: los escenarios ya calculados. No se calcula nada aquí.
// OUTPUTS: una nota, sólo cuando los dos conjuntos de capacidades coinciden de verdad.
// CHANGE_RISK: LOW.
function aiLevelsEquivalentNotice(e,o){
  // 2026-12-19: con el multiagente ya no son dos niveles fijos. Se comparan los grados de IA
  // ofrecibles a este nivel funcional QUE EL MOTOR HAYA CALCULADO: de uno sin calcular no se puede
  // afirmar ni igualdad ni diferencia, y callar por su culpa ocultaria lo que si se sabe de los
  // demas. Hacen falta al menos dos calculados, y la nota solo sale si todos coinciden.
  const calculados=solutionOptionCatalogue(o?.recommendation?.functional_level_id||null)
    .filter(x=>x.aiId!=='I0')
    .map(x=>({opcion:x,caps:(()=>{
      const r=solutionOptionResult(e,o,x);
      return r?normalizeArray(r.capability_delta?.included).map(String).sort():null;
    })()}))
    .filter(x=>x.caps&&x.caps.length);   // un conjunto vacio no demuestra igualdad
  if(calculados.length<2)return '';
  const firma=calculados[0].caps.join('|');
  if(calculados.some(x=>x.caps.join('|')!==firma))return '';
  const nombres=calculados.map(x=>solutionOptionLabel(x.opcion.aiId));
  const lista=nombres.length===2
    ?nombres.join(' y ')
    :nombres.slice(0,-1).join(', ')+' y '+nombres[nombres.length-1];
  const cuantas=numeroEnLetra(nombres.length);
  return `<div class="notice info aunea-ui-mt-12 ai-levels-equivalent">`
    +`<b>Para el motor, ${esc(lista)} acreditan las mismas capacidades</b>`
    +`<p class="field-help">Las ${calculados[0].caps.length} capacidades son idénticas en las ${cuantas}, asi que la cobertura y el riesgo también salen iguales. No es un fallo del cálculo: el nivel de IA no cambia qué puede hacer el sistema, sólo con cuánta autonomía lo hace.</p>`
    +`<p class="field-help">Lo que de verdad las separa es <b>qué puede decidir cada una</b>, en la fila de arriba: desde sólo asistir hasta actuar dentro de límites, con registro y parada humana. <b>Elige por autoridad y controles</b>, no por lo que el sistema puede hacer.</p>`
    +`</div>`;
}
// [AUNEA-FE-OPTION-AUTHORITY-733] END
// Con el multiagente las opciones comparables pueden ser dos, tres o cuatro: el texto deja de
// decir «las tres» a secas.
// numeroEnLetra vive en pages/results-official.js (bloque 410), que tambien la usa y es el
// que reconstruye el oraculo de pruebas; en el navegador los dos scripts son globales.
function sameBasePriceNotice(e,o){
  const calculadas=(e?.scenarioResults||[]).filter(s=>solutionOptionCatalogue(s.functional_level_id||null)
    .some(x=>x.aiId===s.ai_level_id&&x.actionId===s.action_id));
  const precios=calculadas.map(s=>s.quote?.one_off_eur).filter(v=>typeof v==='number'&&v>0);
  // Sólo se explica un empate real entre al menos dos opciones calculadas.
  if(precios.length<2||new Set(precios).size!==1)return '';
  const niveles=new Set(calculadas.map(s=>s.functional_level_id).filter(Boolean));
  if(niveles.size!==1)return '';
  const nivel=[...niveles][0];
  const rec=o?.recommendation||null;
  const recomendada=rec?`${actionLabel(rec.action_id)} · ${aiLevelLabel(rec.ai_level_id)}`:null;
  const recEstaEntreEllas=rec&&calculadas.some(s=>s.action_id===rec.action_id&&s.ai_level_id===rec.ai_level_id);
  return `<div class="notice info aunea-ui-mt-12 same-base-price"><b>Las ${numeroEnLetra(precios.length)} comparten precio porque comparten nivel funcional: ${esc(funcLevelLabel(nivel))}</b>`
    +`<p class="field-help">El precio se compone de tres factores: la <b>complejidad</b> fija la base (nivel funcional), las <b>horas</b> se suman a 100 € cada una, y la <b>IA</b> no multiplica la base: entra por las horas de IA que se declaren. Con el mismo nivel funcional y sin horas declaradas, la cifra coincide.</p>`
    +`<p class="field-help">Lo que las separa son <b>horas estimadas de forma explícita</b>, no un recargo porcentual. El motor sólo admite esa estimación para la opción recomendada${recomendada?`, que ahora es <b>${esc(recomendada)}</b>`:''}: para una alternativa devuelve la base del catálogo sin precio autorizado.</p>`
    +(recEstaEntreEllas
      ?`<button type="button" class="btn btn-outline" data-page="recomendacion">Estimar las horas en Recomendación</button>`
      :`<p class="field-help">La recomendación vigente no es ninguna de estas ${numeroEnLetra(precios.length)}, así que ninguna puede cotizarse con horas mientras siga siéndolo.</p>`)
    +`</div>`;
}
// [AUNEA-FE-PRICE-SAME-BASE-720] END
