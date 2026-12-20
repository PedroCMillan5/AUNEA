// [AUNEA-TOOL-MUTANTS-896] START
// Que prueba detecta que fallo: rompe el producto a proposito y anota que pruebas lo notan.
//
// POR QUE: para decidir que pruebas sobran no vale leerlas. Una prueba solo vale si detecta un
// fallo; si ninguna rotura la hace fallar, o todo lo que detecta lo detecta otra, sobra. Esto lo
// mide: un mutante por funcion del producto (y uno por fichero que solo se lee como texto), y
// para cada uno se lanzan SOLO las pruebas que tests/mapa-pruebas.json asocia a ese codigo.
//
// USO: node tools/aunea-mutantes.cjs [--trabajadores 3] [--limite N] [--salida f.jsonl]
//      Trabaja en copias del repositorio dentro de un directorio temporal: el arbol real no se toca.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync,spawn}=require('node:child_process');
const {regiones}=require('./aunea-mapa-pruebas.cjs');

const RAIZ=path.resolve(__dirname,'..');
const FE_REL='3_SYSTEM/frontend';
const MAPA=require(path.join(RAIZ,FE_REL,'tests','mapa-pruebas.json'));
// Bloques que nunca se tocan, ni para medir.
const CONGELADO=/FROZEN|PAGE-HOME-010|PAGE-STUDIES-010|CRM-LIST-VIEWPORT-010|STUDIES-LIST-VIEWPORT-010|S08-DEFECT-SPACING-010/;
// Guardas de gobierno y de paginas congeladas: se conservan sin medir (no buscan fallos de logica
// sino que nadie rompa las reglas del repositorio) y ademas «detectan» cualquier cambio.
const PROTEGIDAS=/^(block-id-audit|module-manifest|sello-version|catalogo-al-dia|firmas-literales|engineering|mapa-pruebas)\.test\.cjs$|frozen/;
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d;};
const SOLO=arg('--pruebas',null)?arg('--pruebas',null).split(',').map(x=>x.endsWith('.cjs')?x:x+'.test.cjs'):null;

// FN-940931
function lineasCongeladas(lineas){
  const fuera=new Array(lineas.length).fill(false);let dentro=0;
  lineas.forEach((l,i)=>{
    const m=l.match(/\[(AUNEA-[A-Z0-9-]+)\] (START|END)/);
    if(m&&CONGELADO.test(m[1])){if(m[2]==='START')dentro++;fuera[i]=true;if(m[2]==='END')dentro--;return;}
    fuera[i]=dentro>0;
  });
  return fuera;
}

// FN-940932
function sinCadenas(l){
  // Tapa el contenido de las cadenas de una linea para no mutar texto de pantalla.
  return l.replace(/(['"`])(?:\\.|(?!\1).)*\1/g,m=>m[0]+'\0'.repeat(m.length-2)+m[0]).replace(/\/\/.*$/,'');
}

const OPERADORES=[['===','!=='],['!==','==='],['&&','||'],['||','&&'],['>=','<'],['<=','>'],
  [/\btrue\b/,'false'],[/\bfalse\b/,'true']];
// FN-940933
function mutaLinea(l){
  const limpia=sinCadenas(l);
  for(const [de,a] of OPERADORES){
    const i=typeof de==='string'?limpia.indexOf(de):limpia.search(de);
    if(i<0)continue;
    const largo=typeof de==='string'?de.length:limpia.slice(i).match(de)[0].length;
    return {texto:l.slice(0,i)+a+l.slice(i+largo),tipo:`${l.slice(i,i+largo)}→${a}`};
  }
  return null;
}

// FN-940934
function mutantes(){
  const lista=[];
  const nombre=new Map();for(const [fn] of Object.entries(MAPA.funciones))nombre.set(fn,true);
  for(const rel of Object.keys(MAPA.modulos)){
    const texto=fs.readFileSync(path.join(RAIZ,FE_REL,rel),'utf8');
    const lineas=texto.split('\n'),congel=lineasCongeladas(lineas);
    if(rel.endsWith('.js')){
      const reg=regiones(texto),vistas=new Set();
      reg.forEach((fn,i)=>{
        if(!fn||vistas.has(fn)||!nombre.has(fn)||congel[i])return;
        // Primera linea del cuerpo con un operador mutable; si no hay, el cuerpo devuelve undefined.
        let j=i;
        while(j<reg.length&&reg[j]===fn){
          const m=j>i||!/^\s*(async )?function/.test(lineas[j])?mutaLinea(lineas[j]):null;
          if(m&&!congel[j]){vistas.add(fn);lista.push({rel,fn,linea:j+1,tipo:m.tipo,nueva:m.texto});return;}
          j++;
        }
        const ab=lineas[i].indexOf('{');
        if(ab<0)return;
        vistas.add(fn);
        const una=reg[i+1]!==fn&&mutaLinea(lineas[i].slice(ab+1));   // funcion de una sola linea
        if(una){lista.push({rel,fn,linea:i+1,tipo:una.tipo,nueva:lineas[i].slice(0,ab+1)+una.texto});return;}
        lista.push({rel,fn,linea:i+1,tipo:'cuerpo→undefined',
          nueva:lineas[i].slice(0,ab+1)+'return undefined;'+lineas[i].slice(ab+1)});
      });
    }else if(rel.endsWith('.css')){
      const i=lineas.findIndex((l,k)=>!congel[k]&&/\d+px/.test(l)&&!l.includes('[AUNEA-'));
      if(i>=0)lista.push({rel,fn:null,linea:i+1,tipo:'px+1',
        nueva:lineas[i].replace(/(\d+)px/,(m,n)=>`${Number(n)+1}px`)});
    }
  }
  return lista.map((m,k)=>({id:k,...m}));
}

// FN-940939
function mutantesTexto(){
  // Segunda familia: el primer texto de pantalla de cada funcion (cadena de una linea con al menos
  // 12 caracteres y un espacio) pierde su primera palabra. Mide las pruebas que vigilan redaccion,
  // que un operador invertido nunca hace fallar.
  const lista=[];
  for(const rel of Object.keys(MAPA.modulos)){
    if(!rel.endsWith('.js'))continue;
    const texto=fs.readFileSync(path.join(RAIZ,FE_REL,rel),'utf8');
    const lineas=texto.split('\n'),congel=lineasCongeladas(lineas),reg=regiones(texto),vistas=new Set();
    reg.forEach((fn,i)=>{
      if(!fn||vistas.has(fn)||!MAPA.funciones[fn]||congel[i]||/^\s*\/\//.test(lineas[i]))return;
      const m=lineas[i].match(/(['"`])((?:(?!\1)[^\\$])*[a-záéíóúñ]{3,} [a-záéíóúñ]{2,}(?:(?!\1)[^\\$])*)\1/i);
      if(!m||m[2].length<12||/^[\w.\-/#:]+$/.test(m[2]))return;
      vistas.add(fn);
      const nuevo=m[2].replace(/[A-Za-zÁÉÍÓÚÑáéíóúñ]{3,}/,'XQX');
      lista.push({rel,fn,linea:i+1,tipo:'texto',nueva:lineas[i].replace(m[0],m[1]+nuevo+m[1])});
    });
  }
  return lista.map((m,k)=>({id:100000+k,...m}));
}

// FN-940940
function reconstruye({id,rel,fn,linea,tipo}){
  // La tanda guarda donde y como se muto, no la linea mutada: se rehace con la misma regla.
  const l=fs.readFileSync(path.join(RAIZ,FE_REL,rel),'utf8').split('\n')[linea-1];
  const ab=l.indexOf('{');
  let nueva=null;
  if(tipo==='cuerpo→undefined')nueva=l.slice(0,ab+1)+'return undefined;'+l.slice(ab+1);
  else if(tipo==='px+1')nueva=l.replace(/(\d+)px/,(x,n)=>`${Number(n)+1}px`);
  else if(tipo==='texto'){
    const m=l.match(/(['"`])((?:(?!\1)[^\\$])*[a-záéíóúñ]{3,} [a-záéíóúñ]{2,}(?:(?!\1)[^\\$])*)\1/i);
    if(m)nueva=l.replace(m[0],m[1]+m[2].replace(/[A-Za-zÁÉÍÓÚÑáéíóúñ]{3,}/,'XQX')+m[1]);
  }else{
    const a=mutaLinea(l),b=ab>=0&&mutaLinea(l.slice(ab+1));
    if(a&&a.tipo===tipo)nueva=a.texto;
    else if(b&&b.tipo===tipo)nueva=l.slice(0,ab+1)+b.texto;
  }
  return nueva&&nueva!==l?{id,rel,fn,linea,tipo,nueva}:null;
}

// FN-940935
function seleccionDe(m){
  // Quien ejecuta esa funcion, y de quienes solo leen el fichero, los que la nombran (las pruebas
  // que recortan una funcion del fuente y la ejecutan con new Function la nombran siempre). Medido
  // en el piloto: ningun lector que no nombre la funcion detecto un mutante. Para CSS, todos.
  const mod=MAPA.modulos[m.rel];
  const ids=new Set((m.fn&&MAPA.funciones[m.fn])||mod.ejecutores);
  for(const n of mod.lectores)if(!m.fn||nombra(MAPA.pruebas[n],m.fn))ids.add(n);
  return [...ids].map(n=>MAPA.pruebas[n]).filter(p=>!PROTEGIDAS.test(p)).sort();
}
const fuentes=new Map();
// FN-940938
function nombra(prueba,fn){
  if(!fuentes.has(prueba))
    fuentes.set(prueba,fs.readFileSync(path.join(RAIZ,FE_REL,'tests',prueba),'utf8'));
  return fuentes.get(prueba).includes(fn);
}

// FN-940936
function fallos(fe,pruebas,limite){
  // Pruebas concretas que fallan: «fichero::nombre», sacado del informe TAP.
  const r=spawnSync(process.execPath,['--test','--test-reporter=tap','--test-concurrency=2',
    ...pruebas.map(p=>'tests/'+p)],{cwd:fe,encoding:'utf8',maxBuffer:1<<28,timeout:limite});
  if(r.error)return {estado:'tiempo',fallan:[]};
  const fallan=new Set(),lineas=(r.stdout||'').split('\n');
  lineas.forEach((l,i)=>{
    const m=l.match(/^\s*not ok \d+ - (.*)$/);
    if(!m)return;
    for(let k=i+1;k<Math.min(i+40,lineas.length);k++){
      const loc=lineas[k].match(/location: '([^']+\.test\.cjs):\d+:\d+'/);
      if(loc){fallan.add(`${path.basename(loc[1])}::${m[1].trim()}`);return;}
      if(/^\s*(ok|not ok) \d+/.test(lineas[k]))break;
    }
    if(m[1].endsWith('.test.cjs'))fallan.add(`${path.basename(m[1])}::(fichero)`);
  });
  return {estado:'ok',fallan:[...fallan].sort()};
}

// FN-940937
function trabajador(k,salida,lista){
  const base=path.join(os.tmpdir(),`aunea-mutantes-${process.pid}-${k}`);
  fs.rmSync(base,{recursive:true,force:true});
  fs.mkdirSync(base,{recursive:true});
  spawnSync('bash',['-c','tar -C "$0" --exclude=.git --exclude=node_modules -cf - . | tar -C "$1" -xf -',RAIZ,base]);
  fs.symlinkSync(path.join(RAIZ,FE_REL,'node_modules'),path.join(base,FE_REL,'node_modules'));
  const fe=path.join(base,FE_REL);
  for(const m of lista){
    const f=path.join(fe,m.rel),orig=fs.readFileSync(f,'utf8'),ls=orig.split('\n');
    ls[m.linea-1]=m.nueva;
    fs.writeFileSync(f,ls.join('\n'));
    // --pruebas a,b: solo esos ficheros. Sirve para medir si unas pruebas nuevas detectan un lote.
    const pruebas=SOLO?SOLO:seleccionDe(m),t=Date.now();
    // Un mutante que ni siquiera compila lo «detectaria» todo y no mide nada: se descarta.
    const r=f.endsWith('.js')&&spawnSync(process.execPath,['--check',f]).status
      ?{estado:'sintaxis',fallan:[]}:fallos(fe,pruebas,150000);
    fs.writeFileSync(f,orig);
    fs.appendFileSync(salida,JSON.stringify({id:m.id,rel:m.rel,fn:m.fn,linea:m.linea,tipo:m.tipo,
      lanzadas:pruebas,estado:r.estado,detectan:r.fallan,ms:Date.now()-t})+'\n');
  }
  fs.rmSync(base,{recursive:true,force:true});
}

if(require.main===module){
  const salida=path.resolve(arg('--salida',path.join(RAIZ,'docs','audit','pruebas-mutantes.jsonl')));
  // --verificar f.jsonl: repite tal cual los mutantes que alguna prueba detecto en una tanda
  // anterior, para comprobar que una suite recortada los sigue detectando.
  // --lote f.jsonl: repite esos mutantes aunque nadie los detectara, para medir pruebas nuevas.
  const previa=arg('--verificar',null)||arg('--lote',null),lote=!!arg('--lote',null);
  const todos=previa?fs.readFileSync(previa,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l))
      .filter(m=>lote||m.detectan.length).map(reconstruye).filter(Boolean)
    :process.argv.includes('--texto')?mutantesTexto():mutantes();
  const hechos=new Set(fs.existsSync(salida)?fs.readFileSync(salida,'utf8').split('\n')
    .filter(Boolean).map(l=>JSON.parse(l).id):[]);
  // core, services y uat son la infraestructura que ejecuta toda prueba que arranca la aplicacion:
  // romperlos lo detecta casi todo, no distingue pruebas y cuesta un minuto por mutante.
  const capas=arg('--capas','domain,pages,ui,css').split(',');
  const capa=m=>m.rel.endsWith('.css')?'css':m.rel.split('/')[0];
  const pendientes=todos.filter(m=>!hechos.has(m.id)&&capas.includes(capa(m)))
    .slice(0,Number(arg('--limite',1e9)));
  if(process.argv.includes('--trabajador')){
    const k=Number(arg('--trabajador')),n=Number(arg('--de'));
    trabajador(k,salida,pendientes.filter((_,i)=>i%n===k));
  }else{
    const n=Number(arg('--trabajadores',3));
    console.log(`${todos.length} mutantes, ${hechos.size} ya medidos, ${pendientes.length} en esta tanda, ${n} trabajadores`);
    for(let k=0;k<n;k++)spawn(process.execPath,[__filename,'--trabajador',String(k),'--de',String(n),
      '--salida',salida,'--limite',String(pendientes.length),'--capas',capas.join(','),...(process.argv.includes('--texto')?['--texto']:[]),...(previa?[lote?'--lote':'--verificar',previa]:[]),...(SOLO?['--pruebas',SOLO.join(',')]:[])],{stdio:'inherit'});
  }
}
module.exports={mutantes,mutantesTexto,seleccionDe,reconstruye,PROTEGIDAS};
// [AUNEA-TOOL-MUTANTS-896] END
