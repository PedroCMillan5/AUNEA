#!/usr/bin/env node
// [AUNEA-TOOL-REGISTRY-745] START
// PURPOSE: Aplicar cambios declarados al paquete de reglas gobernado, que en el repositorio vive
//          como un blob gzip+base64 sin fuente legible. Editarlo a mano deja el cambio sin rastro
//          y sin forma de repetirlo; esta herramienta imprime el antes y el despues de cada campo
//          y rechaza cualquier cambio cuyo valor de partida no sea el esperado.
// SOURCE: 3_SYSTEM/backend/data/registry_v0*.json.gz.b64; PROJECT_RULES one-rule/one-source.
// INPUTS: un fichero de cambios JSON {version, tables:{TABLA:[{id, idField, set:{campo:[de,a]}}]}}.
// OUTPUTS: el blob reescrito, y un informe de cada campo tocado.
// SIDE_EFFECTS: reescribe el blob del registro; con --dry-run no escribe nada.
// CHANGE_RISK: ALTO — toca reglas de negocio gobernadas.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');

const DATA=path.join(__dirname,'..','3_SYSTEM','backend','data');

function blobActual(){
  const f=fs.readdirSync(DATA).filter(n=>/^registry_v\d+\.json\.gz\.b64$/.test(n));
  if(f.length!==1)throw Error('se esperaba exactamente un blob de registro en '+DATA+', hay '+f.length);
  return path.join(DATA,f[0]);
}
function leer(ruta){
  return JSON.parse(zlib.gunzipSync(Buffer.from(fs.readFileSync(ruta,'utf8').trim(),'base64')).toString('utf8'));
}
function escribir(ruta,reg){
  fs.writeFileSync(ruta,zlib.gzipSync(Buffer.from(JSON.stringify(reg),'utf8')).toString('base64')+'\n','utf8');
}

// 2026-12-19: ofrecer el multiagente exige ALTAS y BAJAS de fila, no solo cambios de valor
// (OPT-SYS-N3-I3, OPT-SYS-N4-I3, ACT07, y retirar OPT-SYS-I3). Se admiten con las mismas
// garantias que `set`: un alta falla si la fila ya existe, y una baja falla si la fila no esta
// o si sus campos no son los que el fichero de cambios dice, para no borrar algo que ha cambiado.
function aplicar(reg,cambios,informe){
  for(const[tabla,filas]of Object.entries(cambios.tables||{})){
    const t=reg.tables[tabla];
    if(!Array.isArray(t))throw Error('la tabla '+tabla+' no existe en el registro');
    for(const c of filas){
      const modos=['set','add','remove','addField'].filter(k=>c[k]);
      if(modos.length!==1)
        throw Error(tabla+' '+c.id+': cada fila declara exactamente uno de set, add, remove o addField; trae '+
          (modos.join(', ')||'ninguno'));
      const indice=t.findIndex(r=>String(r[c.idField])===String(c.id));
      if(c.add){
        if(indice>=0)throw Error(tabla+': ya hay una fila con '+c.idField+'='+c.id+', no se puede dar de alta');
        if(String(c.add[c.idField])!==String(c.id))
          throw Error(tabla+' '+c.id+': el alta no lleva '+c.idField+'='+c.id);
        t.push(c.add);
        informe.push([tabla,c.id,'(alta)','—',Object.keys(c.add).length+' campos']);
        continue;
      }
      if(indice<0)throw Error(tabla+': no hay ninguna fila con '+c.idField+'='+c.id);
      const fila=t[indice];
      if(c.remove){
        for(const[campo,valor]of Object.entries(c.remove))
          if(String(fila[campo])!==String(valor))
            throw Error(tabla+' '+c.id+' campo '+campo+': la baja esperaba «'+valor+'» y hay «'+fila[campo]+'»');
        t.splice(indice,1);
        informe.push([tabla,c.id,'(baja)',Object.keys(c.remove).length+' campos comprobados','—']);
        continue;
      }
      // 2026-12-19: dar de alta una COLUMNA nueva en una tabla que ya existe (el recargo por grado
      // de IA sobre las horas) no cabia en `set`, que exige un valor de partida. Es su propio modo
      // para que quede declarado, y falla si el campo ya existe: asi no se pisa un valor con uno
      // nuevo creyendo que se esta ampliando la tabla.
      if(c.addField){
        for(const[campo,valor]of Object.entries(c.addField)){
          if(Object.prototype.hasOwnProperty.call(fila,campo))
            throw Error(tabla+' '+c.id+' campo '+campo+': ya existe con «'+fila[campo]+'»; para cambiarlo usa set');
          fila[campo]=valor;
          informe.push([tabla,c.id,campo+' (columna nueva)','—',String(valor)]);
        }
        continue;
      }
      for(const[campo,[de,a]]of Object.entries(c.set)){
        // El valor de partida se comprueba siempre: si alguien ya lo cambio, la herramienta para
        // en vez de pisar un cambio que no conoce.
        if(String(fila[campo])!==String(de))
          throw Error(tabla+' '+c.id+' campo '+campo+': se esperaba «'+de+'» y hay «'+fila[campo]+'»');
        fila[campo]=a;
        informe.push([tabla,c.id,campo,de,a]);
      }
    }
  }
  if(cambios.version){
    informe.push(['(registro)','version','version',reg.version,cambios.version]);
    reg.version=cambios.version;
  }
}

function main(){
  const args=process.argv.slice(2);
  const seco=args.includes('--dry-run');
  const ruta=args.find(a=>!a.startsWith('--'));
  if(!ruta){
    console.error('uso: node tools/aunea-registro.cjs <cambios.json> [--dry-run]');
    process.exit(2);
  }
  const cambios=JSON.parse(fs.readFileSync(ruta,'utf8'));
  // 2026-12-18: un fichero de cambios con otra forma (p. ej. {changes:[...]}) se aplicaba sin
  // tocar nada y la herramienta decia «blob reescrito»: un cambio de regla podia darse por hecho
  // sin haberse hecho. Se rechaza cualquier forma que no se entienda, antes de escribir nada.
  const claves=Object.keys(cambios).filter(k=>!['_why','version','tables'].includes(k));
  if(claves.length)
    throw new Error('el fichero de cambios trae claves que esta herramienta no entiende: '+
      claves.join(', ')+'. La forma es {_why, version, tables:{TABLA:[{idField,id,set:{campo:[de,a]}}'+
      ' | {idField,id,add:{...fila}} | {idField,id,remove:{campo:valor}}]}}');
  const filasDeclaradas=Object.values(cambios.tables||{}).reduce((t,x)=>t+(x||[]).length,0);
  if(!filasDeclaradas&&!cambios.version)
    throw new Error('el fichero de cambios no declara ninguna fila en `tables` ni una version nueva: no hay nada que aplicar');
  const origen=blobActual();
  const reg=leer(origen);
  const antesTablas=Object.keys(reg.tables).length;
  const antesFilas=Object.values(reg.tables).reduce((t,x)=>t+x.length,0);
  const informe=[];
  aplicar(reg,cambios,informe);
  const ahoraTablas=Object.keys(reg.tables).length;
  const ahoraFilas=Object.values(reg.tables).reduce((t,x)=>t+x.length,0);
  // El numero de TABLAS nunca cambia. El de filas solo puede moverse exactamente lo que el
  // fichero de cambios declara en altas y bajas: cualquier otra variacion es un error.
  const delta=Object.values(cambios.tables||{}).reduce((t,filas)=>
    t+(filas||[]).reduce((u,c)=>u+(c.add?1:0)-(c.remove?1:0),0),0);
  if(antesTablas!==ahoraTablas||antesFilas+delta!==ahoraFilas)
    throw Error('los recuentos no cuadran con lo declarado ('+antesTablas+'/'+antesFilas+
      ' -> '+ahoraTablas+'/'+ahoraFilas+', delta declarado '+delta+')');

  for(const[tabla,id,campo,de,a]of informe)
    console.log('  '+tabla+' · '+id+' · '+campo+': '+JSON.stringify(de)+' -> '+JSON.stringify(a));
  console.log(ahoraTablas+' tablas, '+ahoraFilas+' filas, version '+reg.version);

  if(seco){console.log('--dry-run: no se ha escrito nada');return;}
  const destino=cambios.version
    ? path.join(DATA,'registry_v'+String(cambios.version).replace(/[^0-9]/g,'')+'.json.gz.b64')
    : origen;
  escribir(destino,reg);
  if(destino!==origen){fs.unlinkSync(origen);console.log('blob renombrado: '+path.basename(destino));}
  else console.log('blob reescrito: '+path.basename(destino));
}
main();
// [AUNEA-TOOL-REGISTRY-745] END
