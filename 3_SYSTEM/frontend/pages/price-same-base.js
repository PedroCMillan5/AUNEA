// [AUNEA-FE-PRICE-SAME-BASE-720] START — De dónde sale el precio de cada opción
// PURPOSE: las opciones salían con cifras sin explicación y parecía un fallo del catálogo. Desde la
//          decisión del propietario del 19/12/2026 (CFG-P09) el System build se cotiza por HORAS:
//          horas × la tarifa de implantación, y sobre ese total un recargo según el grado de IA.
//          La base por nivel funcional dejó de sumarse (PR-S01..PR-S04 quedan como referencia de
//          mercado), así que a igualdad de horas las opciones YA NO empatan: el recargo las separa.
//          Esta nota explica esa composición, y sólo señala un empate cuando es real.
// SOURCE: REF_LEVEL_AI.Hour_Uplift_Pct (paquete de reglas v0.11) y CFG-P09; la tarifa por hora
//         (CFG-P02) la publica el backend en el desglose de implantación.
// INPUTS: diagnóstico y opciones calculadas. OUTPUTS: una nota, sólo cuando hay algo que explicar.
// SIDE_EFFECTS: ninguno. CHANGE_RISK: LOW.
// Aquí no se escribe ningún porcentaje ni ninguna tarifa: los recargos se leen del catálogo y la
// tarifa sale del desglose. El día que el propietario los cambie, la pantalla lo sigue sola.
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
// Recargo por grado de IA tal y como lo declara el catálogo, en el orden en que se ofrecen.
// Devuelve [] si la tabla no trae la columna: entonces no se afirma nada sobre recargos.
function aiUpliftRows(functionalLevelId){
  const tabla=schema?.tables?.REF_LEVEL_AI||[];
  return solutionOptionCatalogue(functionalLevelId||null).map(x=>{
    const fila=tabla.find(r=>String(r.AI_Level_ID)===String(x.aiId));
    const pct=Number(fila?.Hour_Uplift_Pct);
    return Number.isFinite(pct)?{aiId:x.aiId,pct}:null;
  }).filter(Boolean);
}
function sameBasePriceNotice(e,o){
  const nivel=o?.recommendation?.functional_level_id||null;
  const filas=aiUpliftRows(nivel);
  if(filas.length<2)return '';
  // Sin ninguna opcion calculada no hay nada que comparar: explicar la composicion seria ruido.
  const calculadas=(e?.scenarioResults||[]).filter(s=>solutionOptionCatalogue(s.functional_level_id||null)
    .some(x=>x.aiId===s.ai_level_id&&x.actionId===s.action_id));
  if(!calculadas.length)return '';
  const tarifa=tarifaHoraVigente();
  const recargos=filas.filter(r=>r.pct>0)
    .map(r=>`${esc(solutionOptionLabel(r.aiId))} +${num(r.pct)} %`);
  const sinRecargo=filas.filter(r=>!r.pct).map(r=>esc(solutionOptionLabel(r.aiId)));
  // Un empate sólo se explica si es real: al menos dos opciones calculadas con el mismo importe.
  const precios=calculadas.map(s=>s.quote?.one_off_eur).filter(v=>typeof v==='number'&&v>0);
  const empate=precios.length>=2&&new Set(precios).size===1;
  return `<div class="notice info aunea-ui-mt-12 same-base-price"><b>El precio sale de las horas de construcción, no de un catálogo cerrado</b>`
    +`<p class="field-help">Cada hora de construcción se factura a ${tarifa==null?'la tarifa de implantación de AUNEA, que aparece en el desglose al calcular':esc(eur(tarifa))+' la hora'}. Sobre ese total se aplica el recargo del grado de IA: ${sinRecargo.length?sinRecargo.join(' y ')+' no lleva recargo; ':''}${recargos.join(', ')}. El recargo se aplica a <b>todas</b> las horas del trabajo, no sólo a unas horas de IA: por eso ya no se declaran aparte.</p>`
    +(empate
      ?`<p class="field-help">Las ${numeroEnLetra(precios.length)} opciones calculadas coinciden en importe porque llevan <b>las mismas horas y el mismo recargo</b>. En cuanto una declare otras horas, o se compare con un grado de IA distinto, la cifra deja de coincidir.</p>`
      :`<p class="field-help">Si una opción aparece sin importe, es que todavía no tiene horas declaradas: el precio no se puede calcular sin ellas.</p>`)
    +`</div>`;
}
// [AUNEA-FE-PRICE-SAME-BASE-720] END
