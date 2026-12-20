// [AUNEA-UAT-ENDTOEND-110] START — Three fully captured synthetic diagnostics.
// SOURCE: Diagnostic Master v1.2, Simulator CANONICAL v1.14, DEC-041/050/065/068.
// All scenario data is explicitly simulated, CLIENT_DECLARED, never measured client evidence.
// Derived DF fields are not copied into answers, and no study is pre-confirmed.
const UAT3_PREFIX='UAT3-CASE-';
const UAT3_DATE='2026-09-30T09:00:00.000Z';
const UAT3_FILES=['uat/cases/invoices.json','uat/cases/unified-requests.json','uat/cases/email-orders.json'];
const uat3Id=(key,type,index=1)=>UAT3_PREFIX+key+'-'+type+'-'+String(index).padStart(3,'0');
const isUat3Id=value=>String(value||'').startsWith(UAT3_PREFIX);
// FN-940840
function uat3Cases(){
  return (state.engagements||[]).filter(e=>isUat3Id(e.id))}
// FN-940841
function clearUat3({ask=true}={}){
  if(ask&&!confirm('Eliminar únicamente los tres expedientes UAT integrales y sus fichas CRM sintéticas. ¿Continuar?'))return false;
  const removedIds=new Set(uat3Cases().map(e=>e.id));
  for(const key of ['companies','contacts','opportunities','interactions','engagements'])
    state[key]=(state[key]||[]).filter(x=>!isUat3Id(x.id));
  if(removedIds.has(state.activeEngagementId))state.activeEngagementId=null;
  markDirty('Tres expedientes UAT integrales retirados; UAT1/UAT2 y registros reales intactos');
  const ok=persistRecoverySnapshot('uat3-clear');
  if(ask){render();toast(ok?'Expedientes UAT integrales retirados.':'Hay un conflicto de guardado; comprueba ambas ventanas.')}
  return ok;
}
// [AUNEA-UAT-ENDTOEND-115] START — Observable, independently executable Phase 3 loader.
let uat3LoadStatus='Pulsa Generar para cargar los tres casos independientes.';
let __uat3Loading=false;
// FN-940842
function uat3ShowStatus(message){
  uat3LoadStatus=message;
  const target=document.getElementById('uat3LoadStatus');
  if(target)target.textContent=message;
}
// FN-940843
async function loadUat3(){
  if(__uat3Loading)return;
  __uat3Loading=true;
  const button=document.getElementById('loadUat3');
  if(button)button.disabled=true;
  uat3ShowStatus('Leyendo y comprobando los tres expedientes…');
  try{
    const fixtures=await Promise.all(UAT3_FILES.map(async file=>{
      const url=new URL(file,document.baseURI);
      const response=await fetch(url.href,{cache:'no-store'});
      if(!response.ok)throw new Error(file+': HTTP '+response.status);
      return response.json();
    }));
    const expected=['INVOICE','INTAKE','EMAIL'];
    if(fixtures.length!==3||fixtures.some((x,i)=>x.key!==expected[i]||x.steps?.length!==6||x.frictions?.length!==3||x.risks?.length!==2))
      throw new Error('Los archivos de los tres casos están incompletos o no corresponden a su versión.');
    const records=fixtures.map(uat3Seed);
    // One replacement without a second intermediate write or autosave of an empty dataset.
    const before=JSON.parse(JSON.stringify(state));
    for(const key of ['companies','contacts','opportunities','interactions','engagements'])
      state[key]=(state[key]||[]).filter(x=>!isUat3Id(x.id));
    records.forEach(row=>{
      state.companies.push(row.company);state.contacts.push(...row.contacts);
      state.opportunities.push(row.opportunity);state.interactions.push(row.interaction);state.engagements.push(row.engagement);
    });
    if(uat3Cases().length!==3){
      state=before;
      throw new Error('La carga no ha producido exactamente tres estudios.');
    }
    const previousPage=state.activePage;
    state.activePage='uat';state.activeEngagementId=null;
    // Explicit persistence runs once, after all records are ready.
    if(!persistRecoverySnapshot('uat3-load')){
      state=before;
      throw new Error('No se ha podido guardar porque existe una edición simultánea pendiente en otra ventana.');
    }
    uat3LoadStatus='Cargados y guardados: 3 estudios, 18 pasos, 9 fricciones y 6 riesgos. Abre cualquiera de las tarjetas inferiores.';
    render();
    toast('Tres casos UAT integrales guardados.');
  }catch(err){
    uat3ShowStatus('Error al generar los casos: '+(err?.message||String(err))+' Comprueba que estás abriendo AUNEA desde el servidor del proyecto y no como archivo local.');
    console.error('AUNEA_UAT3_LOAD_ERROR',err);
  }finally{
    __uat3Loading=false;
    const current=document.getElementById('loadUat3');
    if(current)current.disabled=false;
  }
}
// [AUNEA-UAT-ENDTOEND-115] END
// FN-940844
function uat3Audit(e){
  const c=companyById(e.companyId),steps=(e.processSteps||[]).filter(x=>x.status!=='SUPERSEDED'),
    stepIds=new Set(steps.map(x=>x.id)),checks=[],findings=[];
  const add=(label,pass,detail)=>checks.push({label,pass:!!pass,detail});
  add('Owner CRM y referencias',!!c&&e.answers.DF001===c.name&&e.answers.DF002===c.sector&&e.answers.DF006===e.contactIds[0]&&e.contactIds.every(id=>contactById(id)?.companyId===c.id),'DF001/002/006 son referencias al CRM, no segundas fichas editables.');
  add('Demanda reutilizable',Number(e.answers.DF021)>0&&e.answers.DF022==='MONTH'&&Number(e.answers.DF023?.value)>=Number(e.answers.DF021),'DF021+DF022 sustentan la proyección del backend.');
  add('Mapa coherente',steps.length===6&&steps.every(s=>s.step_name&&s.step_type&&s.actor&&s.tool&&Number.isFinite(s.active_time)&&Number.isFinite(s.wait_time)&&Number.isFinite(s.rework_time)&&(s.normal_next_step==='__END__'||stepIds.has(s.normal_next_step))&&(!s.exception_path||s.exception_path.destination_step==='__END__'||stepIds.has(s.exception_path.destination_step))),'Todas las rutas tienen destino real o fin; hay tiempos separados.');
  add('Fricciones vinculadas una sola vez',e.frictions.length===3&&e.frictions.every(f=>f.affected_steps.length&&f.affected_steps.every(id=>stepIds.has(id))&&f.affected_steps.includes(f.time_attribution?.step_id)&&['INCLUDED','BREAKDOWN','ADDITIONAL'].includes(f.time_attribution?.mode)),'Una fricción tiene un owner temporal y puede afectar a varios pasos.');
  let normalizedRiskInputs=[];let riskPayloadValid=true;
  try{normalizedRiskInputs=typeof normalizeRiskInputs==='function'?normalizeRiskInputs(e):[];}catch{riskPayloadValid=false;}
  add('Riesgos asociados al mismo AS-IS y enviados al backend',riskPayloadValid&&e.risks.length===2&&e.risks.every(r=>r.step_ids?.length&&r.step_ids.every(id=>stepIds.has(id)))&&(typeof normalizeRiskInputs!=='function'||normalizedRiskInputs.every((r,i)=>JSON.stringify(r.step_ids)===JSON.stringify(e.risks[i].step_ids))),'DEC-065: step_ids viaja hasta RiskInput sin crear otro mapa ni cambiar la fórmula de riesgo.');
  add('Costes declarados sin ahorro ficticio',e.economicInputs.length===2&&e.economicInputs.every(x=>x.evidence_type==='CLIENT_DECLARED'&&!x.realized_cash_saving_eur_annual&&!x.direct_loss_eur_annual),'ED12 y ED14 son datos del escenario; DF078/079 pertenecen al backend.');
  add('No hay falsa confirmación de cierre',!e.confirmedAsIs&&!e.answers.DF093&&!e.confirmedSnapshots?.length,'Las cuatro capas requieren validación real en el editor.');
  for(const fid of ['DF017','DF046','DF047','DF049','DF050','DF057','DF066','DF067','DF078','DF079','DF085','DF093','DF094','DF095'])
    if(Object.prototype.hasOwnProperty.call(e.answers,fid))findings.push(fid+' está indebidamente copiado en answers; debería proceder de su owner.');
  // Concrete differences between client-declared global figures and owner-level records.
  const caseKey=String(e.id).includes('INVOICE')?'INVOICE':String(e.id).includes('INTAKE')?'INTAKE':'EMAIL';
  const headline=caseKey==='INVOICE'
    ?'Facturas: DF026 declara 72 h end-to-end, pero el mapa registra 90 y 60 min de espera en validación/cotejo y 720 min sólo en el 25 % sujeto a aprobación. Falta explicar o evidenciar el tiempo restante; no se igualan por decreto.'
    :caseKey==='INTAKE'
    ?'Peticiones: DF026 declara 40 h end-to-end; el mapa contiene 120 min en completar datos y 480 min sólo para el 25 % que necesita presupuesto. Falta delimitar otras colas o verificar el dato global.'
    :'Pedidos: DF026 declara 15 h end-to-end; el mapa registra 30 y 45 min de espera y 240 min sólo para el 12 % con excepción. Validar el resto de ciclo antes de anualizar espera.';
  findings.push(headline);
  const permission=e.answers?.DF099;
  if(permission!=='UNKNOWN')findings.push('DF099 no puede representar un permiso real en una UAT sintética: debe quedar desconocido hasta verificar su alcance.');
  const protectedStep=(e.answerDetails?.DF075__steps||[]).map(id=>steps.find(x=>x.id===id)?.step_name||id);
  findings.push('Control humano DF075 asociado al paso: '+protectedStep.join(', ')+'. Comprobar en el editor que la restricción afecta realmente a ese acto.');
  // Findings reflect actual, existing model wiring; they are NOT fixed by the fixture.
  const sources=typeof reusedValue==='function'?(reusedValue('DF047',e)||[]):[];
  const documents=typeof reusedValue==='function'?(reusedValue('DF049',e)||[]):[];
  findings.push('DF047 (fuentes): '+sources.map(v=>labelFrom('OS_ARTIFACT_TYPE',v)).join(', ')+'; DF049 (documentos): '+documents.map(v=>labelFrom('OS_ARTIFACT_TYPE',v)).join(', ')+'. Ambas vistas reutilizan ProcessStep, no son copias editables. Tipos mixtos como email, PDF y Excel pueden aparecer en ambas según su uso; verificar documentos concretos/evidencias antes de cerrar H01.');
  findings.push('DF028: tasa global declarada '+(e.answers.DF028?.value??'pendiente')+' %; DF040: '+steps.filter(x=>x.error_rate?.value!=null).map(x=>x.step_name+' '+x.error_rate.value+' %').join('; ')+'. No se suman porcentajes por paso ni se sustituyen automáticamente: los casos pueden solaparse y falta conciliación de población/evidencia.');
  for(const fid of ['DF080','DF081']){
    const declared=e.answers?.[fid],context=typeof economicConditionalTimeContext==='function'?economicConditionalTimeContext(fid,e):'Revisar tiempos de pasos y fricciones antes de agregarlos.';
    findings.push(fid+': declaración sintética '+(declared?.value??'desconocida')+' '+(declared?.unit||'')+' por '+(declared?.period||'periodo no acreditado')+'. '+context);
  }
  findings.push('Risk.step_ids y RiskInput.step_ids ahora conservan la misma referencia técnica al paso (DEC-065); el scoring no se modifica.');
  findings.push('DF078/079 no se rellenan desde datos de UAT: necesitan proyección real del backend. No se simula ROI, ahorro ni evidencia medida.');
  findings.push('La versión AS-IS sigue pendiente de confirmación humana. Ningún estudio cargado se presenta como histórico validado.');
  return {checks,findings,passed:checks.filter(x=>x.pass).length,total:checks.length};
}
const __uat3PostBindBase=postBind;
postBind=function(){
  __uat3PostBindBase();
  const load=document.getElementById('loadUat3'),clear=document.getElementById('clearUat3'),recover=document.getElementById('recoverInvoiceSteps234');
  if(load)load.onclick=loadUat3;
  if(clear)clear.onclick=()=>clearUat3({ask:true});
  if(recover)recover.onclick=restoreCurrentInvoiceUatSteps234;
  document.querySelectorAll('[data-uat3-open]').forEach(button=>button.onclick=()=>{
    const e=state.engagements.find(x=>x.id===button.dataset.uat3Open);if(!e)return;
    state.activeEngagementId=e.id;
    e.stageId=button.dataset.uat3Stage||'S01';
    state.activePage=button.dataset.uat3Page||'diagnostico';render();
  });
};
// [AUNEA-UAT-ENDTOEND-110] END
