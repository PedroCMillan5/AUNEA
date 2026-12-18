// [AUNEA-UAT-ASIS-BRANCH-TYPE-550] START — ningún AS-IS se confirma con una salida sin declarar.
// PURPOSE: el software tiene que recoger cualquier proceso sin dejar el camino de rechazo fuera
//          del mapa. Antes bastaba responder «No» a «¿este paso incluye una decisión o
//          bifurcación?» para que una aprobación con una sola salida confirmara sin aviso.
// SOURCE: OS_STEP_TYPE ST04 «Decisión / bifurcación» y ST05 «Aprobación»; DF041 obligatorio
//         IF_DECISION_OR_APPROVAL; DF043 ruta de excepción; DEC-050/065.
// INPUTS: el bloque AUNEA-FE-ASIS-BRANCH-TYPE-550 y processLayerIntegrityIssues reales.
// OUTPUTS: assertions. CHANGE_RISK: HIGH.
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const root=path.join(__dirname,'..');
const lifecycleSrc=fs.readFileSync(path.join(root,'domain/process-lifecycle.js'),'utf8');
const processSrc=fs.readFileSync(path.join(root,'domain/process.js'),'utf8');
const seederSrc=fs.readFileSync(path.join(root,'uat/endtoend-cases.js'),'utf8');

const branchBlock=lifecycleSrc.match(
  /\/\/ \[AUNEA-FE-ASIS-BRANCH-TYPE-550\] START[\s\S]*?\/\/ \[AUNEA-FE-ASIS-BRANCH-TYPE-550\] END/)?.[0];
// 2026-12-18: processLayerIntegrityIssues llama tambien al bloque 749 (coste de la ruta de
// excepcion). Este arnes corta bloques del fichero, asi que hay que traerlo o la funcion no existe.
const costBlock=lifecycleSrc.match(
  /\/\/ \[AUNEA-FE-ASIS-EXCEPTION-COST-749\] START[\s\S]*?\/\/ \[AUNEA-FE-ASIS-EXCEPTION-COST-749\] END/)?.[0];
const integrity=lifecycleSrc.match(/function processLayerIntegrityIssues\(e,key\)[\s\S]*?\n\}\n/)?.[0];
const decisionStep=processSrc.match(/function processDecisionStep\(s\)[\s\S]*?\n\}/)?.[0];

function harness(){
  const ctx={Set,Map,Array,String,Number,Object,
    normalizeArray:v=>Array.isArray(v)?v:(v==null||v===''?[]:[v]),
    activeSteps:e=>(e.processSteps||[]).filter(s=>s.status!=='SUPERSEDED')};
  vm.createContext(ctx);
  vm.runInContext([decisionStep,branchBlock,costBlock,integrity].join('\n'),ctx);
  return steps=>{
    ctx.caso={processSteps:steps};
    return JSON.parse(vm.runInContext(
      'JSON.stringify(processLayerIntegrityIssues(caso,"map"))',ctx)).map(x=>x.message);
  };
}

const paso=(id,extra={})=>({id,status:'ACTIVE',step_name:'Paso '+id,step_type:'ST02',
  actor:'ADMIN',normal_next_step:'__END__',...extra});

test('el bloque existe y nombra su fuente canónica',()=>{
  assert.ok(branchBlock,'Falta el bloque AUNEA-FE-ASIS-BRANCH-TYPE-550');
  assert.match(branchBlock,/\['ST04','ST05'\]/,'los dos tipos que bifurcan vienen de OS_STEP_TYPE');
  assert.match(branchBlock,/OS_STEP_TYPE/);
  assert.match(branchBlock,/DF043/);
});

test('una aprobación con una sola salida no confirma, diga el consultor lo que diga',()=>{
  const check=harness();
  const mapa=flag=>[
    paso('S1',{normal_next_step:'S2'}),
    paso('S2',{step_name:'Aprobar por dirección',step_type:'ST05',actor:'MANAGER',
      normal_next_step:'S3',exception_path:null,_ui:flag===undefined?{}:{has_decision:flag}}),
    paso('S3',{step_name:'Registrar en ERP'})];
  for(const [etiqueta,flag] of [['sin responder',undefined],['respondiendo Sí',true],['respondiendo No',false]]){
    const issues=check(mapa(flag));
    assert.equal(issues.length,1,'Debe bloquear '+etiqueta+', y bloquea '+issues.length+' vez/veces');
    assert.match(issues[0],/tipo Aprobación y necesita destino en ambas rutas/);
    assert.match(issues[0],/cambia el tipo del paso/,'y dice cómo resolverlo si no hay rechazo');
  }
});

test('declarar el rechazo desbloquea: volviendo atrás o terminando el expediente',()=>{
  const check=harness();
  const conSalida=destino=>[
    paso('S1',{normal_next_step:'S2'}),
    paso('S2',{step_name:'Validar',normal_next_step:'S3'}),
    paso('S3',{step_name:'Aprobar por dirección',step_type:'ST05',actor:'MANAGER',
      // 2026-12-18: el bloque 749 exige que una ruta declarada traiga su coste. Esta prueba va
      // de que la ruta resuelva, no de cuanto cuesta, asi que el fixture declara que no anade
      // tiempo, igual que haria el consultor tras comprobarlo con el cliente.
      normal_next_step:'S4',exception_path:{type:'MANUAL_OVERRIDE',no_extra_cost:true,
        condition:'Dirección no aprueba',destination_step:destino,owner:'FINANCE'}}),
    paso('S4',{step_name:'Registrar en ERP'})];
  assert.deepEqual(check(conSalida('S2')),[],'un bucle hacia atrás es una salida válida');
  assert.deepEqual(check(conSalida('__END__')),[],'terminar el expediente también');
});

test('el flag no puede apagar la comprobación del grafo entero',()=>{
  const check=harness();
  const issues=check([
    paso('S1',{normal_next_step:'S2'}),
    paso('S2',{step_name:'Aprobar',step_type:'ST05',actor:'MANAGER',
      normal_next_step:'__END__',_ui:{has_decision:false}}),
    paso('S9',{step_name:'Paso al que no llega nadie'})]);
  assert.ok(issues.some(x=>/inalcanzable desde el inicio/.test(x)),
    'un paso huérfano debe detectarse aunque se haya respondido «No» en todas las bifurcaciones');
});

test('una tarea humana corriente sigue sin pedir segunda ruta',()=>{
  const check=harness();
  assert.deepEqual(check([paso('S1',{normal_next_step:'S2'}),paso('S2')]),[],
    'endurecer la regla no puede convertir un proceso lineal en un error');
});

test('el consultor sigue pudiendo convertir una tarea en bifurcación',()=>{
  const check=harness();
  const issues=check([
    paso('S1',{normal_next_step:'S2'}),
    paso('S2',{_ui:{has_decision:true},exception_path:null})]);
  assert.equal(issues.length,1,'si la declara, se le exigen las dos rutas igual');
  assert.match(issues[0],/necesita destino en ambas rutas/);
});

test('el sembrador UAT trata una aprobación como lo que es',()=>{
  assert.match(seederSrc,/step\.type==='ST04'\|\|step\.type==='ST05'/,
    'ST05 es un punto de bifurcación, no un paso lineal');
  assert.doesNotMatch(seederSrc,/approval\.exception_path=null/,
    'la reconciliación ya no borra la ruta de rechazo de la aprobación');
  for(const file of ['invoices.json','unified-requests.json']){
    const caso=JSON.parse(fs.readFileSync(path.join(root,'uat/cases',file),'utf8'));
    caso.steps.filter(s=>['ST04','ST05'].includes(s.type)).forEach(s=>{
      assert.ok(s.no!==undefined&&s.no!==null,
        `${file}: «${s.name}» es de tipo ${s.type} y debe declarar su ruta de rechazo`);
      assert.ok(String(s.exceptionCondition||'').trim().length>3,
        `${file}: «${s.name}» debe decir en qué condición se toma esa ruta`);
    });
  }
});
// [AUNEA-UAT-ASIS-BRANCH-TYPE-550] END
