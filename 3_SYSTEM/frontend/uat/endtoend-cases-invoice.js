// [AUNEA-FE-ENDTOEND-CASES-INVOICE-869] START — Cierres antiguos de la UAT de facturas y recuperación de sus pasos 2, 3 y 4.
// [AUNEA-FE-UAT-INVOICE-RECLOSE-701] START — Cierres antiguos de la UAT de facturas.
// SOURCE: uat/cases/invoices.json, PG09/PG10, DEC-041/050/052/055.
// INPUTS: mapa activo y cierre anterior. OUTPUTS: propuesta limitada a la ruta ausente.
// SIDE_EFFECTS: solo al confirmar se pasa por el cierre transaccional de PG09. CHANGE_RISK: HIGH.
// FN-940835
function invoiceUatSteps(e){
  if(e?.id!==uat3Id('INVOICE','ENG')||!e.uatProvenance)return null;
  const steps=activeSteps(e);
  if(steps.length!==6||steps.some((s,i)=>s.id!==uat3Id('INVOICE','STEP',i+1)))return null;
  const [,validate,,decision,approval,register]=steps;
  if(approval.step_type!=='ST05'||approval.actor!=='MANAGER'||validate.actor!=='FINANCE'
    ||decision.step_type!=='ST04')return null;
  return {validate,decision,approval,register};
}
// FN-940836
function reconcileLoadedUat3InvoiceFlow(
  e=(state.engagements||[]).find(x=>x.id===uat3Id('INVOICE','ENG'))){
  const route=invoiceUatSteps(e);
  if(!route)return false;
  const {validate,decision,approval,register}=route;
  let changed=false;
  // Completar solo destinos ausentes. Nunca reemplazar una ruta elegida por el consultor.
  if(approval._ui?.has_decision!==true){approval._ui={...(approval._ui||{}),has_decision:true};changed=true}
  if(!approval.exception_path?.destination_step){
    // 2026-12-18: la recuperacion tiene que restaurar tambien la declaracion de coste de la ruta
    // (bloque 749). Sin ella el mapa recuperado volvia con la ruta puesta y sin coste declarado,
    // asi que PG09 no lo confirmaba: el expediente declara `noExtraCost` en este paso.
    approval.exception_path={type:'MANUAL_OVERRIDE',condition:'Dirección no aprueba la factura',
      destination_step:validate.id,owner:'FINANCE',no_extra_cost:true};changed=true}
  if(!approval.normal_next_step){approval.normal_next_step=register.id;changed=true}
  if(!decision.normal_next_step){decision.normal_next_step=approval.id;changed=true}
  if(!decision.exception_path?.destination_step){decision.exception_path={...(decision.exception_path||{}),destination_step:register.id,no_extra_cost:true};changed=true}
  if(changed)e.updatedAt=now();
  return changed;
}
// FN-940837
function invoiceUatReclosure(e){
  const source=confirmedSnapshot(e);
  if(!source||source.engagementId!==e.id||!invoiceUatSteps(e))return null;
  const old=invoiceUatSteps(engagementOfRecord(e));
  if(!old||old.approval.exception_path?.destination_step
    ||old.approval.normal_next_step!==old.register.id)return null;
  const draft=recoveryClone(e);
  reconcileLoadedUat3InvoiceFlow(draft);
  const {validate,approval,register}=invoiceUatSteps(draft);
  if(approval.exception_path?.destination_step!==validate.id||approval.normal_next_step!==register.id
    ||approval.exception_path.owner!=='FINANCE'||approval.exception_path.condition!=='Dirección no aprueba la factura')return null;
  // Only the missing branch and its editor flag may differ in the map.
  const expected=recoveryClone(source.processSteps);
  expected[4].exception_path=approval.exception_path;
  expected[4]._ui={...expected[4]._ui,has_decision:true};
  if(!recoverySame(expected,activeSteps(draft)))return null;
  const preview=buildConfirmedSnapshot(draft);
  return {preview,prior:source.version,validate:validate.step_name,register:register.step_name,
    review:{...draft,confirmedSnapshots:[...draft.confirmedSnapshots,preview],engineGateReview:null}};
}
// FN-940838
function confirmInvoiceUatReclosure(e,proposal){
  if(guardAsisMutation()||isProcessEditorWindow())return false;
  const fresh=invoiceUatReclosure(e),i=state.engagements.indexOf(e);
  if(i<0||!fresh||fresh.prior!==proposal.prior||
    snapshotFingerprint(fresh.preview)!==snapshotFingerprint(proposal.preview)){
    toast('El estudio ha cambiado. Vuelve a revisar la ruta de aprobación.');return false;
  }
  const draft=recoveryClone(e);
  reconcileLoadedUat3InvoiceFlow(draft);
  const projection=proposal.review._sessionTimeProjection;
  if(projection?.requestKey===JSON.stringify(economicTimeRequest(draft)))draft._sessionTimeProjection=projection;
  draft.confirmedAsIs=false;
  state.engagements[i]=draft;
  // Reutilizar todas las validaciones, el sellado y la persistencia de PG09.
  // El cierre antiguo sigue intacto incluso si se cancela o hay conflicto de escritura.
  let saved=false;
  try{
    saved=confirmClosingAsIs()===true;
    return saved;
  }finally{
    if(!saved&&state.engagements[i]===draft){state.engagements[i]=e;render()}
  }
}
// [AUNEA-FE-UAT-INVOICE-RECLOSE-701] END

// FN-940839
function restoreCurrentInvoiceUatSteps234(){
  const e=currentEng();
  if(!e)return toast('Abre primero el estudio que quieres reparar.');
  const active=(e.processSteps||[]).filter(x=>x.status!=='SUPERSEDED');
  const step1=active[0];
  if(!step1)return toast('El estudio actual no conserva el paso 1; no se aplica la recuperación automática.');
  if(!confirm('Recuperar automáticamente los pasos 2, 3 y 4 del caso de facturas en el estudio actual? El paso 1 se conserva.'))return;
  const upsert=(name,data)=>{
    let step=(e.processSteps||[]).find(x=>x.status!=='SUPERSEDED'&&x.step_name===name);
    if(!step){step={id:id('STEP'),status:'ACTIVE'};e.processSteps.push(step)}
    Object.assign(step,{
      status:'ACTIVE',occurrences_per_case:1,applies_to:{mode:'PERCENT',value:'100',condition:''},
      inputs:[],outputs:[],manual_actions:[],communication_channels:[],evidence:['EV02'],
      active_time:0,wait_time:0,rework_time:0,error_rate:{value:0,mode:'percent',period:''},
      automation_state:'MANUAL',decision_criteria:[],exception_path:null,normal_next_step:'',_details:{},_ui:{},
      ...data
    });
    return step;
  };
  const s2=upsert('Validar datos de la factura',{
    step_type:'ST02',actor:'FINANCE',tool:'ERP',
    inputs:['PDF','MASTER_DATA'],outputs:['RECORD'],
    active_time:8,wait_time:90,rework_time:10,error_rate:{value:8,mode:'percent',period:''},
    manual_actions:['SEARCH','CHECK','COMPARE'],communication_channels:['EMAIL']
  });
  const s3=upsert('Cotejar pedido y albarán',{
    step_type:'ST02',actor:'FINANCE',tool:'ERP',
    inputs:['PDF','RECORD','MASTER_DATA'],outputs:['RECORD'],
    active_time:7,wait_time:60,rework_time:15,error_rate:{value:6,mode:'percent',period:''},
    manual_actions:['SEARCH','COMPARE'],communication_channels:['EMAIL']
  });
  const s4=upsert('Determinar si procede aprobación',{
    step_type:'ST04',actor:'FINANCE',tool:'ERP',
    inputs:['RECORD'],outputs:['APPROVAL'],
    active_time:2,wait_time:0,rework_time:0,error_rate:{value:0,mode:'percent',period:''},
    manual_actions:['CHECK'],communication_channels:['EMAIL'],
    decision_criteria:['THRESHOLD','CATEGORY'],
    exception_path:{type:'',condition:'Importe ≤ 1.500 € y sin discrepancias',destination_step:'',owner:'FINANCE'},
    _details:{decision_criteria:'El importe supera 1.500 € o existe una discrepancia'},
    _ui:{has_decision:true}
  });
  step1.normal_next_step=s2.id;s2.normal_next_step=s3.id;s3.normal_next_step=s4.id;
  s4.normal_next_step='';
  if(typeof invalidateProcessLayers==='function')invalidateProcessLayers(e,'map');
  e.updatedAt=now();markDirty('UAT: recuperados pasos 2-4 del flujo de facturas');
  const ok=typeof persistRecoverySnapshot==='function'?persistRecoverySnapshot('uat-recover-invoice-steps-234'):true;
  render();
  toast(ok?'Pasos 2, 3 y 4 recuperados. La decisión queda con destinos pendientes para continuar la UAT.':'Los pasos se han reconstruido en memoria, pero no se pudieron persistir; revisa si hay otra ventana editando.');
}

// [AUNEA-FE-ENDTOEND-CASES-INVOICE-869] END
