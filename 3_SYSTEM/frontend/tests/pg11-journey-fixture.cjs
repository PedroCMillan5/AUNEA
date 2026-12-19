// Synthetic AS-IS and actual backend diagnosis; shared by DOM and Chromium acceptance.
// caso: cuál de los tres expedientes sintéticos se carga ('invoices', 'unified-requests',
//   'email-orders'). Antes se cargaba facturas siempre y el kind sólo renombraba sus pasos,
//   así que los tres casos no se recorrían: se recorría uno con dos disfraces.
// pasos: 4 recorta el expediente a la forma sintética de cuatro actividades que la matriz de
//   aceptación PG12 tiene escrita; 'todos' conserva los seis pasos reales del caso, para que el
//   mapa que se prueba sea el que ve el consultor.
module.exports=async function setupPg11Journey({kind,backend,caso='invoices',pasos=4,runId=''}){
   const fixture=await (await fetch('uat/cases/'+caso+'.json')).json(),row=uat3Seed(fixture),e=row.engagement;
   // El registro de aprobaciones persiste entre ejecuciones. Cada recorrido completo usa un estudio propio.
   if(!runId)runId=kind+'-'+crypto.randomUUID();
   if(runId)e.id+='-'+runId;
   if(pasos===4){
     const original=e.processSteps;
     const names=kind==='intake'?[0,3,4,5].map(i=>original[i].step_name):kind==='invoice'?['Recibir factura','Determinar si procede aprobación','Aprobar factura','Registrar en ERP']:['Recibir mercancía','Validar entrega','Tratar incidencias','Expedir mercancía'];
     // Al forzar el tipo del paso hay que reponer su marca de bifurcación: estos pasos se reutilizan
     // para el caso de mercancía, y arrastrar el has_decision de la aprobación de facturas dejaría
     // una segunda ruta exigida y sin destino en un paso que aquí es una tarea.
     const bifurca=i=>i===1||(i===2&&kind==='invoice');
     e.processSteps=[original[0],original[3],original[4],original[5]].map((s,i)=>({...s,id:'P'+(i+1),step_name:names[i],step_type:i===1?'ST04':i===2&&kind==='invoice'?'ST05':'ST02',_ui:{...(s._ui||{}),has_decision:bifurca(i)},normal_next_step:i===3?'__END__':'P'+(i+2),exception_path:i===1?{...s.exception_path,destination_step:'P4',condition:'No procede intervención'}
       // La aprobación sintética declara su ruta de rechazo como la real: vuelve a Finanzas.
       :i===2&&kind==='invoice'?{...s.exception_path,type:'MANUAL_OVERRIDE',condition:'Dirección no aprueba la factura',destination_step:'P1',owner:'FINANCE'}:undefined}));
     e.frictions=e.frictions.slice(0,1).map(f=>({...f,affected_steps:['P1'],client_label:'Reintroducción duplicada',frequency:f.frequency?.mode==='percent'?{...f.frequency,period:''}:f.frequency,time_attribution:{mode:'INCLUDED',step_id:'P1'}}));
     e.risks=e.risks.slice(0,1).map(r=>({...r,step_ids:['P1']}));
     // Reapuntar TODAS las filas economicas a P1 convertia la fila de espera en una afirmacion
     // falsa: P1 no registra espera, y el backend lo rechaza con razon («cuantifica espera sin una
     // espera registrada en los pasos vinculados»). Una fila que cuantifica espera se apunta a los
     // pasos recortados que SI la registran, y si el recorte no deja ninguno, la fila se cae: un
     // expediente recortado no puede conservar un impacto que sus pasos ya no sostienen.
     const conEspera=e.processSteps.filter(s=>Number(s.wait_time)>0).map(s=>s.id);
     e.economicInputs=e.economicInputs
       .filter(x=>x.annual_wait_hours==null||conEspera.length>0)
       .map(x=>({...x,step_ids:x.annual_wait_hours!=null?conEspera:['P1']}));
     e.answers.DF051=[];e.answers.DF075=['FINAL_DECISION'];e.answerDetails=e.answerDetails||{};e.answerDetails.DF075__steps=['P3'];
   }
   // Los seis pasos reales no se reescriben: el expediente ya declara sus rutas, sus fricciones y
   // sus riesgos contra sus propios pasos, y rehacerlos aquí inventaría un proceso distinto.
   e.answers.DF093='YES';
   e.confirmedAsIs=true;e.confirmedSnapshots=[];e.tobeProposals=[];
   if(runId){
     row.interaction.engagementId=e.id;
     state.opportunities.push(row.opportunity);
     state.interactions.push(row.interaction);
   }
   state.companies.push(row.company);state.contacts.push(...row.contacts);state.engagements.push(e);state.activeEngagementId=e.id;
   // Normalize synthetic legacy fields before sealing; reload must not invalidate this UAT snapshot.
   migrateLoadedState();e.confirmedAsIs=true;e.answers.DF093='YES';
   sealConfirmedSnapshot(e,'UAT sintética explícita — no cliente real');
   const snap=confirmedSnapshot(e);e.engineGates=Object.fromEntries(ENGINE_GATE_CONTRACT.map(c=>[c.key,c.key==='existing_tool_can_close'?'YES':'NO']));
   e.engineGateReview={snapshotVersion:snap.version,decisions:Object.fromEntries(ENGINE_GATE_CONTRACT.map(c=>[c.key,{answer:e.engineGates[c.key]}]))};
   state.backendUrl=backend;state.backendOnline=true;
   const source=buildBackendPayload(e);
   const expected=await registerCaptureReview(e,source);
   const response=await fetch(backend+'/v1/diagnose',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(source)});
   const output=await response.json();if(!response.ok)throw Error(JSON.stringify(output));
   if(output.input_snapshot_hash!==expected)throw Error('PG10 no coincide con la revisión de PG09');
   const live=currentEng();
   live.diagnosticOutput=output;live.lastEngineSnapshotVersion=snap.version;live.lastEngineGateFingerprint=engineGateFingerprint(live);
   createTobeDraft(live);state.activePage='tobe';markDirty('UAT fixture');if(!saveState('UAT fixture'))throw Error('fixture save failed');render();

};
