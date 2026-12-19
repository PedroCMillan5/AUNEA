// [AUNEA-FE-TOBE-CAPACITY-755] START — Referencia económica de PG10
// PURPOSE: Mostrar la base del rediseño sin calcular beneficios ni copiar cifras al borrador.
// SOURCE: DEC-034/068/075, informativeLaborCapacity. INPUTS: diagnóstico vigente y versión del diseño.
// OUTPUTS: resumen de solo lectura. SIDE_EFFECTS: ninguno. CHANGE_RISK: HIGH.
// FN-940012
function tobeCapacityHtml(e,proposal){
  const output=currentDiagnosticOutput(e);
  if(!output||output.engagement_id!==e.id||proposal.sourceSnapshotVersion!==e.lastEngineSnapshotVersion)return '';
  const capacity=informativeLaborCapacity(output);
  const hours=capacity?.totalActiveHours;
  const value=capacity?.valueEur;
  const time=hours==null?'Trabajo activo pendiente':num(hours)+' h de trabajo activo al año';
  const cost=value==null?'Valoración pendiente':(capacity.complete?'Capacidad valorada':'Subtotal de capacidad')+
    ' · '+eur(value)+'/año';
  const scope=capacity?.isSubtotal&&capacity.hours!=null?' Se han valorado '+num(capacity.hours)+' h.':'';
  const partial=output.economic_result?.coverage_status==='PARTIAL'||output.economic_result?.status==='PARTIAL';
  return '<details class="tobe-context-diagnostic" id="tobeCapacity">'+
    '<summary>AS-IS v'+esc(e.lastEngineSnapshotVersion)+' · '+esc(time)+' · '+esc(cost)+'</summary>'+
    '<p>PG10 valora el trabajo activo del proceso actual. La espera queda fuera del coste laboral.'+
    esc(scope)+(partial?' La cobertura económica es parcial.':'')+
    ' El ahorro de caja y el coste de implantación se evalúan por separado.</p></details>';
}
// [AUNEA-FE-TOBE-CAPACITY-755] END
