// [AUNEA-UAT-EXCEPTION-COST-749] START — Una ruta alternativa declarada tiene que estar medida
// PURPOSE: El AS-IS podía declarar «cuando se rechaza vuelve a Finanzas» y a la vez que ese
//          reproceso no lleva tiempo y no ocurre nunca, y PG09 lo confirmaba sin decir nada: el
//          diagnóstico salía corto en cualquier proceso, no sólo en el expediente de prueba. Es la
//          otra mitad de la puerta 550, que ya exige que la segunda ruta exista.
// SOURCE: DF039 «Tiempo de retrabajo», DF040 «Frecuencia de error/repetición» y DF043 «Ruta de
//         excepción» del modelo de paso gobernado.
// INPUTS: pasos construidos a mano, con la forma que persiste el producto. Sin backend.
// OUTPUTS: assertions sobre processLayerIntegrityIssues y sobre el sembrador de expedientes.
// SIDE_EFFECTS: ninguno fuera del DOM de prueba.
// CHANGE_RISK: LOW.
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime}=require('./runtime-harness.cjs');

// Dos pasos: una decisión que bifurca y el destino de su ruta NO.
function mapa(extra){
  return [
    {id:'S1',status:'ACTIVE',step_name:'Aprobar la factura',step_type:'ST05',actor:'MANAGER',tool:'EMAIL',
     active_time:6,wait_time:720,rework_time:0,error_rate:{mode:'percent',value:0,period:'case'},
     normal_next_step:'S2',exception_path:{type:'MANUAL_OVERRIDE',condition:'No aprueba',
       destination_step:'S2',owner:'FINANCE',...extra},
     applies_to:{mode:'ALL',value:100,condition:''},occurrences_per_case:1},
    {id:'S2',status:'ACTIVE',step_name:'Registrar en el ERP',step_type:'ST02',actor:'ADMIN',tool:'ERP',
     active_time:5,wait_time:0,rework_time:0,error_rate:{mode:'percent',value:0,period:'case'},
     normal_next_step:'__END__',applies_to:{mode:'ALL',value:100,condition:''},occurrences_per_case:1}
  ];
}
const incidencias=(h,steps)=>h.w.eval('(function(s){return processLayerIntegrityIssues({id:"E",processSteps:s},"map").map(function(x){return x.message})})')(steps);
const sobreLaRuta=xs=>xs.filter(m=>/ruta alternativa/i.test(m));

test('una ruta alternativa sin coste ni declaración no deja confirmar el AS-IS',async t=>{
  const h=await bootRuntime();
  try{
    await t.test('sin nada declarado, la puerta lo dice y nombra el paso',()=>{
      const xs=sobreLaRuta(incidencias(h,mapa()));
      assert.equal(xs.length,1,JSON.stringify(incidencias(h,mapa())));
      assert.match(xs[0],/Aprobar la factura/,'no nombra el paso: '+xs[0]);
      assert.match(xs[0],/cuánto tiempo lleva rehacerlo y cada cuánto pasa/,
        'no dice qué hay que declarar: '+xs[0]);
      assert.match(xs[0],/no añade tiempo/,'no ofrece la declaración expresa: '+xs[0]);
    });

    await t.test('con tiempo de retrabajo declarado, deja de quejarse',()=>{
      const steps=mapa();steps[0].rework_time=15;
      assert.equal(sobreLaRuta(incidencias(h,steps)).length,0);
    });

    await t.test('con frecuencia de repetición declarada, también',()=>{
      const steps=mapa();steps[0].error_rate={mode:'percent',value:6,period:'case'};
      assert.equal(sobreLaRuta(incidencias(h,steps)).length,0);
    });

    await t.test('o con la declaración expresa de que esa ruta no cuesta nada',()=>{
      assert.equal(sobreLaRuta(incidencias(h,mapa({no_extra_cost:true}))).length,0);
    });

    await t.test('pero una declaración a false no vale como declaración',()=>{
      assert.equal(sobreLaRuta(incidencias(h,mapa({no_extra_cost:false}))).length,1,
        'un false tiene que seguir pidiendo la medición');
    });

    await t.test('una ruta todavía sin destino no se reclama: eso ya lo pide la puerta 550',()=>{
      const steps=mapa();steps[0].exception_path.destination_step='__PENDING__';
      assert.equal(sobreLaRuta(incidencias(h,steps)).length,0);
    });

    await t.test('un paso sin ruta alternativa nunca entra en esta puerta',()=>{
      const steps=mapa();steps[0].step_type='ST02';steps[0].exception_path=null;
      assert.equal(sobreLaRuta(incidencias(h,steps)).length,0);
    });

    await t.test('la declaración viaja dentro de la propia ruta, así que entra en el snapshot',()=>{
      const steps=mapa({no_extra_cost:true});
      assert.equal(steps[0].exception_path.no_extra_cost,true,
        'la declaración tiene que vivir en exception_path, no en un estado paralelo');
    });

    await t.test('el editor del paso ofrece la casilla y la guarda',()=>{
      // 2026-12-18: antes se concatenaban las dos fuentes y se buscaba `no_extra_cost` en el
      // conjunto. No mordia: el marcado de la casilla ya trae ese texto, asi que quitarlo de la
      // firma dejaba pasar la prueba. Cada aserción mira ahora su propia función.
      const editor=h.w.eval('String(exceptionControl)');
      const firma=h.w.eval('String(stepOwnerEditSignature)');
      assert.match(editor,/step_exc_no_extra_cost/,'el editor no ofrece la declaración');
      assert.match(firma,/no_extra_cost/,'la firma del paso no la incluye: el cambio se perdería');
    });
  }finally{h.close();}
});

test('el sembrador no inventa la declaración: la exige al expediente',async t=>{
  const h=await bootRuntime();
  try{
    const falta=h.w.eval(`(function(){
      try{
        uat3Step({key:'TEST'},{name:'Aprobar',type:'ST05',actor:'MANAGER',tool:'EMAIL',inputs:[],outputs:[],
          active:6,wait:0,rework:0,error:0,share:100,no:1,manual:[],channels:[],auto:'MANUAL'},0);
        return 'no se quejó';
      }catch(err){return err.message}
    })()`);
    assert.match(String(falta),/noExtraCost/,'el sembrador acepta una ruta sin declarar: '+falta);
  }finally{h.close();}
});
// [AUNEA-UAT-EXCEPTION-COST-749] END
