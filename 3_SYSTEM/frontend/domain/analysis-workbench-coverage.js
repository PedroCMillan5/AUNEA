// [AUNEA-FE-ANALYSIS-WORKBENCH-COVERAGE-827] START — Cobertura de entradas, direcciones de mejora y línea base económica del AS-IS.
// [AUNEA-FE-PG10-COVERAGE-READINESS-162] START — Evidence-bound three-level coverage, no invented readiness
// SOURCE: Diagnostic Master v1.2; DEC-034/050/052; backend InputCoverageEngine (55 inputs).
// INPUT: confirmed AS-IS, existing capture validators and backend coverage result.
// OUTPUT: inspectable capture integrity, backend analysis sufficiency and consultant decisions.
// This is a read-only report. It does not replace official preflight or authorize publication.
// FN-940352
function asisCoverageHtml(e,baseline){
  const record=asisAnalysisSource(e),groups=asisFieldInventory(record);
  const all=groups.flatMap(g=>g.items),total=all.length;
  const available=all.filter(x=>x.status==='AVAILABLE').length;
  const derived=all.filter(x=>x.status==='DERIVED').length;
  const absent=total-available-derived;
  const partial=all.filter(x=>x.source&&x.source.total>0&&x.source.count>0&&x.source.count<x.source.total);
  const required=typeof canonicalMissingRequired==='function'?canonicalMissingRequired(e):null;
  const integrity=typeof captureIntegrityIssues==='function'?captureIntegrityIssues(record):null;
  const pending=Array.isArray(required)?required:null;
  const invalid=Array.isArray(integrity)?integrity:null;
  const snap=asisAnalysisSnapshot(e);
  const inputCoverage=baseline?.input_coverage||null;
  const inputs=Array.isArray(inputCoverage?.items)?inputCoverage.items:null;
  const sourceName=x=>{
    const ids=normalizeArray(x?.source_fields).filter(fid=>String(fid).startsWith('DF'));
    return ids.map(fid=>(schema.fields||[]).find(f=>f.Field_ID===fid)?.Pregunta_o_etiqueta_ES||fid).join(' · ')
      ||'Dependencia técnica sin pregunta directa';
  };
  const inputIssues=inputs?inputs.filter(x=>x.status==='GAP'||x.status==='UNKNOWN_APPLICABILITY'):[];
  const blocked=inputIssues.filter(x=>x.status==='GAP'&&x.blocking);
  const uncertain=inputIssues.filter(x=>x.status==='UNKNOWN_APPLICABILITY');
  const notApplicable=inputs?inputs.filter(x=>x.status==='NOT_APPLICABLE').length:0;
  const official=typeof currentDiagnosticOutput==='function'?currentDiagnosticOutput(e):null;
  // La cobertura describe el CUESTIONARIO: una entrada material respondida puede seguir
  // sin traer una medicion que el motor pueda anualizar (comentario EO07 de engines.py).
  // Enseñar solo esa mitad dejaba leer «Gaps 0» mientras el motor de economia nombraba
  // IN-E-02 e IN-E-04 como lo que le falta. Cada motor declara su pendiente a su manera:
  // economia da los IDs de entrada, riesgo solo un estado y recomendacion un texto ya en
  // castellano. Añadir un motor es añadir una fila. No se calcula nada aqui: los
  // pendientes vienen resueltos del backend. 2026-12-15.
  const MOTORES_PENDIENTE=[
    {nombre:'Economía',ids:o=>normalizeArray(o?.economic_result?.missing_input_ids)},
    {nombre:'Riesgo',avisos:o=>o?.risk_result?.status==='INPUT_GAP'
      ?['no puede evaluar el riesgo con las entradas disponibles']:[]},
    {nombre:'Recomendación',avisos:o=>normalizeArray(o?.recommendation?.missing_information)},
  ];
  const sinUsar=new Map(),avisosMotor=[];
  for(const motor of MOTORES_PENDIENTE){
    for(const id of (motor.ids?motor.ids(official):[]))
      sinUsar.set(String(id),[...(sinUsar.get(String(id))||[]),motor.nombre]);
    for(const texto of (motor.avisos?motor.avisos(official):[]))
      if(texto)avisosMotor.push(motor.nombre+': '+texto);
  }
  const inutilizables=inputs?inputs.filter(x=>x.status==='COVERED'&&sinUsar.has(String(x.input_id))):[];
  const covered=inputs?inputs.filter(x=>x.status==='COVERED'&&!sinUsar.has(String(x.input_id))).length:0;
  const decisions=typeof unresolvedEngineGates==='function'?unresolvedEngineGates(e):null;
  const decisionTotal=typeof ENGINE_GATE_CONTRACT!=='undefined'?ENGINE_GATE_CONTRACT.length:null;
  const decisionNames=(decisions||[]).map(d=>(typeof ENGINE_GATE_GUIDE!=='undefined'&&ENGINE_GATE_GUIDE[d.key]?.title)||d.label).filter(Boolean);
  // The canonical engine consumer stays in schema/inventory for traceability, not as a user-facing label.
  // Only surface a note when it changes what the consultant needs to review.
  const fieldNote=x=>{
    if(x.status==='MISSING_REQUIRED')return 'Dato obligatorio pendiente';
    if(x.source?.total>0&&x.source.count<x.source.total)
      return x.source.count+' de '+x.source.total+' registros con dato';
    if(x.status==='DERIVATION_NOT_AVAILABLE')return 'Sin resultado derivado';
    if(x.status==='NOT_CAPTURED_OR_CONDITIONAL')
      return x.source?.total===0?'Sin registros asociados':'Sin dato; comprobar si aplica';
    return '';
  };
  const fieldLabel=id=>{
    const f=(schema.fields||[]).find(x=>x.Field_ID===id);
    return f?.Pregunta_o_etiqueta_ES||id;
  };
  const safeMessages=(rows,max)=>rows.slice(0,max).map(x=>'<li>'+esc(typeof x==='string'?fieldLabel(x):x.message||x.label||'Incidencia de integridad')+'</li>').join('');
  const segment=(number,title,status,message,detail)=>
    '<article class="asis-coverage-check"><div class="asis-coverage-check-head"><b>'+number+'. '+esc(title)+'</b><span>'+esc(status)+'</span></div>'
    +'<p>'+message+'</p>'+detail+'</article>';
  const captureState=!snap?'Snapshot no disponible':
    !pending||!invalid?'Verificación incompleta':
    pending.length||invalid.length?'Revisión necesaria':'Sin incidencias detectadas';
  const captureDetail=
    '<div class="asis-coverage-facts">'+
      '<span>Snapshot: '+esc(snap?'v'+snap.version:'No disponible')+'</span>'+
      '<span>Obligatorios pendientes: '+(pending?pending.length:'No comprobados')+'</span>'+
      '<span>Incidencias de integridad: '+(invalid?invalid.length:'No comprobadas')+'</span>'+
    '</div>'+
    ((pending&&pending.length)?'<details><summary>Ver datos exigibles pendientes</summary><ul>'+safeMessages(pending,30)+'</ul></details>':'')+
    ((invalid&&invalid.length)?'<details><summary>Ver incidencias de estructura y coherencia</summary><ul>'+safeMessages(invalid,30)+'</ul></details>':'');
  const captureMessage=!snap?'No se ha localizado un AS-IS confirmado: no puede certificarse la integridad.':
    !pending||!invalid?'No se han ejecutado todas las comprobaciones locales de captura.':
    pending.length||invalid.length?'Hay datos o relaciones que requieren revisión desde su fuente, sin crear una segunda captura.':
    'El snapshot está confirmado y los validadores actuales no identifican datos obligatorios pendientes ni incoherencias estructurales. Esto no certifica la veracidad externa de lo declarado.';
  const coverageState=!inputs?'Sin evaluar':
    inputCoverage.status==='BLOCKED'?'Entradas bloqueantes':
    inputCoverage.status==='PARTIAL'?'Cobertura parcial':
    inputCoverage.status==='COMPLETE'?'Cobertura técnica completa':'No evaluada';
  const coverageMessage=!inputs
    ?'No consta una evaluación vigente de las entradas del backend. Ejecuta el análisis AS-IS para comprobar la suficiencia técnica; no se presupone a partir del número de campos rellenados.'
    :inputCoverage.status==='BLOCKED'
      ?'El backend identifica dependencias bloqueantes. La presencia de datos en el inventario no permite ignorarlas.'
    :inputCoverage.status==='PARTIAL'
      ?'El backend identifica entradas no cubiertas o de aplicabilidad incierta. Los resultados que dependan de ellas necesitan revisión.'
    :inputCoverage.status==='COMPLETE'
      ?(inutilizables.length||avisosMotor.length
        ?'El cuestionario está respondido, pero los motores siguen pidiendo entradas: lo respondido no les da una medición que puedan usar. Mira el detalle antes de dar el diagnóstico por cerrado.'
        :'El backend no marca gaps críticos en este contrato de entradas. Esto no acredita por sí solo causalidad, conciliación temporal, ahorro ni viabilidad de implementación.')
      :'El backend aún no ha evaluado suficientemente el contrato de entradas para esta versión.';
  const incidencias=[
    ...inputIssues.map(x=>'<li><b>'+esc(sourceName(x))+'</b> — '+
      esc(x.status==='GAP'?'Fuente pendiente':'Aplicabilidad sin determinar')+
      (x.blocking?' · Bloqueante cuando aplica':' · No bloqueante según el contrato')+'</li>'),
    ...inutilizables.map(x=>'<li><b>'+esc(sourceName(x))+'</b> — '+
      esc('Respondida, pero '+sinUsar.get(String(x.input_id)).join(' y ')+
        ' no puede usarla: no hay una medición anualizable declarada')+'</li>'),
  ];
  const coverageDetail=!inputs?'':
    '<div class="asis-coverage-facts"><span>Entradas evaluadas: '+inputs.length+'</span>'+
      '<span>Cubiertas: '+covered+'</span><span>No aplicables: '+notApplicable+'</span>'+
      '<span>Gaps: '+inputIssues.filter(x=>x.status==='GAP').length+'</span>'+
      '<span>Aplicabilidad incierta: '+uncertain.length+'</span>'+
      '<span>Bloqueantes: '+blocked.length+'</span>'+
      (inutilizables.length?'<span>Cubiertas que un motor no puede usar: '+inutilizables.length+'</span>':'')+
      '</div>'+
    (incidencias.length?'<details><summary>Ver fuentes no cubiertas y condiciones ('+incidencias.length+')</summary><ul>'+
      incidencias.join('')+'</ul></details>'
      :'<p class="field-help">El contrato no registra gaps en esta evaluación; la validación de hipótesis económicas sigue siendo independiente.</p>')+
    (avisosMotor.length?'<ul class="field-help">'+
      avisosMotor.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'');
  const decisionState=decisionTotal===null||!decisions?'No evaluado':
    decisions.length?'Decisiones pendientes':'Decisiones confirmadas';
  const decisionMessage=!decisions?'No se ha podido verificar el estado de las decisiones del consultor.':
    decisions.length
      ?'Quedan '+decisions.length+' de '+decisionTotal+' decisiones técnicas pendientes de confirmar sobre el snapshot vigente. No son respuestas faltantes del cliente.'
      :'Las '+decisionTotal+' decisiones técnicas constan confirmadas para el snapshot actual. El cálculo oficial exige además su preflight backend.';
  const decisionDetail='<div class="asis-coverage-facts"><span>Decisiones confirmadas: '+
    (decisions&&decisionTotal!==null?decisionTotal-decisions.length:'No comprobadas')+
    (decisionTotal!==null?' de '+decisionTotal:'')+'</span>'+
    '<span>Diagnóstico oficial vigente: '+(official?'Disponible':'No disponible')+'</span></div>'+
    (decisionNames.length?'<details><summary>Ver decisiones pendientes ('+decisionNames.length+')</summary><ul>'+
      decisionNames.map(n=>'<li>'+esc(n)+'</li>').join('')+'</ul></details>':'');
  const ledger='<details class="asis-field-ledger"><summary>Detalle de los '+total+' campos</summary>'+
    '<p class="field-help">Solo se muestran avisos cuando hay un dato sin registrar, una derivación no disponible o cobertura parcial. Los campos condicionales no implican por sí solos una respuesta obligatoria pendiente.</p>'+
    groups.map(g=>{
      const partialInGroup=g.items.filter(f=>f.source&&f.source.total>0&&f.source.count>0&&f.source.count<f.source.total).length;
      const missingRequired=g.items.filter(f=>f.status==='MISSING_REQUIRED').length;
      const context=(partialInGroup?' · '+partialInGroup+(partialInGroup===1?' campo parcial':' campos parciales'):'')+
        (missingRequired?' · '+missingRequired+' obligatorios pendientes':'');
      return '<details name="asis-coverage-field-groups"><summary>'+esc(g.title)+' · '+g.filled+' de '+g.items.length+' con algún dato'+context+'</summary><ul>'+
        g.items.map(f=>{
          const note=fieldNote(f),actual=f.filled?asisFieldValueDisplay(f,record,snap):'';
          // The full verified string is retained behind one intentional click for complex/repeatable values.
          // This avoids turning a 100-field audit into a second, uncontrolled copy of the diagnosis.
          const sourceCount=f.source?.count||0;
          const expand=!!actual&&(sourceCount>1||actual.length>120||actual.includes(' | '));
          const label='<span class="asis-ledger-label">'+esc(f.label)+'</span>';
          const display=expand
            ?'<details class="asis-ledger-value"><summary>'+
              esc(sourceCount>1?sourceCount+' registros · Ver valores':'Ver respuesta completa')+
              '</summary><div>'+esc(actual)+'</div></details>'
            :actual?'<span class="asis-ledger-short-value">'+esc(actual)+'</span>':'';
          return '<li class="asis-ledger-entry">'+label+
            '<div class="asis-ledger-result">'+display+
            (note?'<small class="asis-ledger-note">'+esc(note)+'</small>':'')+'</div></li>';
        }).join('')+'</ul></details>';
    }).join('')+'</details>';
  return '<div class="asis-coverage-overview"><b>'+total+' campos canónicos examinados</b>'+
    ' · '+available+' con algún dato · '+derived+' derivados accesibles · '+absent+
    ' sin dato accesible o condicionales. El inventario no mide por sí mismo si el diagnóstico es suficiente.</div>'+
    '<div class="asis-coverage-checks">'+
      segment('1','Integridad de la captura',captureState,captureMessage,captureDetail)+
      segment('2','Suficiencia para el análisis',coverageState,coverageMessage,coverageDetail)+
      segment('3','Preparación de los motores',decisionState,decisionMessage,decisionDetail)+
    '</div>'+'<details class="pg10-source-data"><summary>Consultar resumen de datos y los 100 campos</summary>'+asisConfirmedDataHtml(e)+ledger+'</details>';
}
// [AUNEA-FE-PG10-COVERAGE-READINESS-162] END
// FN-940353
function asisDirectionCardsHtml(e){
  const record=asisAnalysisSource(e),steps=(record?.processSteps||[]).filter(x=>x.status!=='SUPERSEDED');
  const officialReady=typeof currentDiagnosticOutput==='function'&&!!currentDiagnosticOutput(e);
  const gateEvidence=typeof engineGateReviewEvidence==='function'&&typeof ENGINE_GATE_CONTRACT!=='undefined'
    ?ENGINE_GATE_CONTRACT.map(g=>({name:ENGINE_GATE_GUIDE[g.key]?.title||g.label,...engineGateReviewEvidence(g,e)})):[];
  const names=items=>items.length?items.map(x=>x.step_name||'Paso sin título').join(' · '):'No consta un paso específico que permita adelantar una conclusión.';
  const manual=steps.filter(s=>normalizeArray(s.manual_actions).length>0);
  const documents=steps.filter(s=>normalizeArray(s.inputs).some(x=>['PDF','DOC','EMAIL','TEXT','DOCUMENT'].includes(String(x).toUpperCase())));
  const decisions=steps.filter(s=>['ST04','ST05'].includes(String(s.step_type))||
    normalizeArray(s.decision_criteria).length>0||!!s.exception_path?.destination_step);
  const contexts=[
    'Acciones manuales registradas en: '+names(manual)+'. La posibilidad de automatizarlas sigue sin comprobarse.',
    'Documentos o mensajes registrados como entrada en: '+names(documents)+'. Su variabilidad y necesidad real de IA deben contrastarse.',
    'Decisiones, excepciones o aprobaciones registradas en: '+names(decisions)+'. Su simplificación y las capacidades actuales deben verificarse.'
  ];
  return '<p class="field-help">Las tres vías se presentan una sola vez para todo el AS-IS; cada ficha muestra datos del proceso relevantes para evaluar su viabilidad. No son soluciones aprobadas ni escenarios cuantificados.</p>'
    +'<div class="asis-direction-grid">'+ASIS_CONDITIONAL_DIRECTIONS.map((d,i)=>
      '<article class="asis-direction-card"><h3>'+(i+1)+'. '+esc(d.name)+'</h3>'
      +'<p class="asis-direction-source"><b>Qué muestra este AS-IS</b><span>'+esc(contexts[i])+'</span></p>'
      +'<p><b>Se consideraría si:</b> '+esc(d.condition)+'</p>'
      +'<p><b>Intervención a contrastar:</b> '+esc(d.approach)+'</p>'
      +'<details class="asis-direction-detail"><summary>Ver ventajas, límites y comprobaciones</summary>'
      +'<p><b>Ventaja posible:</b> '+esc(d.advantage)+'</p>'
      +'<p><b>Limitación:</b> '+esc(d.drawback)+'</p>'
      +'<b>Comprobaciones necesarias</b><ul>'+d.dependencies.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></details>'
      +'<p class="asis-direction-pending">Tiempo futuro, ahorro y precio pendientes de hipótesis verificadas y simulación canónica.</p>'
      +'<button type="button" class="btn btn-outline" data-draft-conditional-scenario="'+i+'"'+(officialReady?'':' disabled title="Primero calcula el diagnóstico oficial"')+'>'+(officialReady?'Explorar esta alternativa con el motor':'Disponible tras calcular el diagnóstico oficial')+'</button></article>'
    ).join('')+'</div>'
    +(gateEvidence.length?'<details class="asis-conditional-gates"><summary>Condiciones técnicas evaluadas con los datos disponibles</summary>'+gateEvidence.map(g=>
      '<div class="asis-conditional-gate"><b>'+esc(g.name)+'</b><p>'+esc(g.reason||'Sin conclusión demostrada')+'</p><small>Evaluación: '+esc(g.status==='PROPOSAL'?'Propuesta para contrastar':g.status==='REVIEW'?'Pendiente de comprobar':'Información insuficiente')+'</small></div>').join('')+'</details>':'');
}
// [AUNEA-FE-PG10-ASIS-ECON-165] START — Four server-owned AS-IS outputs, no technology selection.
// SOURCE: DEC-034/052, PG10 CANONICAL, Orchestrator.analyze_asis. Read-only, no derived browser economics.
// FN-940354
function asisBaselineHtml(e){
  const data=asisAnalysisResult(e);
  if(!data)return '<div class="notice info">El proceso actual ya está confirmado. Puedes calcular sus problemas, tiempos, costes y riesgos antes de decidir qué tecnología utilizar. El análisis no modifica los datos capturados.</div><button class="btn btn-primary" id="analyzeAsisOnly">Analizar AS-IS y cuantificar línea base</button>';
  if(data.status!=='ANALYZED')return '<div class="notice warn"><b>Análisis parcial: entradas o relaciones pendientes.</b> No se calculan resultados derivados con fuentes incoherentes.</div>'
    +'<p>Consulta el bloque 3 «Integridad de datos y gaps» para localizar los datos o relaciones que impiden este cálculo.</p><button class="btn btn-outline" id="analyzeAsisOnly">Volver a comprobar fuentes</button>';
  const record=asisAnalysisSource(e);
  const subsection=(heading,content)=>'<section class="asis-baseline-result"><h3>'+esc(heading)+'</h3><div class="asis-baseline-body">'+content+'</div></section>';
  const economic=data.economic_result;
  const economicsNote=economic&&economic.status!=='COMPLETE'
    ?'<div class="notice warn">La cobertura del análisis económico es '+esc(economic.status==='PARTIAL'?'parcial':'limitada')+'. Los importes registrados no representan por sí solos el coste total del proceso ni un ahorro alcanzable.</div>':'';
  return '<div class="notice good"><b>Análisis AS-IS calculado por backend.</b> Sin seleccionar tecnología, sin precios y sin nuevas respuestas al cliente. No constituye aún una recomendación de solución.</div>'
    +subsection('Línea base temporal',typeof diagnosisProcessBaselineHtml==='function'
      ?diagnosisProcessBaselineHtml(data.process_time_projection,record):'<p>La proyección temporal no está disponible.</p>')
    +subsection('Problemas y evidencias',typeof diagnosisFindingsHtml==='function'
      ?diagnosisFindingsHtml(record,data.pain_results||[]):'<p>No se dispone de resultados de problemas.</p>')
    +subsection('Línea base económica del proceso',economicsNote+(economic&&typeof diagnosisEconomicsHtml==='function'
      ?diagnosisEconomicsHtml(economic,record,data.process_time_projection):'<p>No se dispone de una cuantificación económica validada.</p>'))
    +subsection('Riesgos y controles',data.risk_result&&typeof diagnosisRisksHtml==='function'
      ?diagnosisRisksHtml(data.risk_result,record):'<p>No se dispone de resultados de riesgo.</p>')
    +'<button class="btn btn-outline" id="analyzeAsisOnly">Actualizar análisis con el AS-IS vigente</button>';
}
// [AUNEA-FE-PG10-ASIS-ECON-165] END
// [AUNEA-FE-ANALYSIS-WORKBENCH-COVERAGE-827] END
