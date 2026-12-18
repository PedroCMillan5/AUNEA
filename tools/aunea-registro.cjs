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

function aplicar(reg,cambios,informe){
  for(const[tabla,filas]of Object.entries(cambios.tables||{})){
    const t=reg.tables[tabla];
    if(!Array.isArray(t))throw Error('la tabla '+tabla+' no existe en el registro');
    for(const c of filas){
      const fila=t.find(r=>String(r[c.idField])===String(c.id));
      if(!fila)throw Error(tabla+': no hay ninguna fila con '+c.idField+'='+c.id);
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
      claves.join(', ')+'. La forma es {_why, version, tables:{TABLA:[{idField,id,set:{campo:[de,a]}}]}}');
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
  // Esta herramienta cambia VALORES, nunca la forma: si cambian los recuentos es un error.
  if(antesTablas!==ahoraTablas||antesFilas!==ahoraFilas)
    throw Error('los recuentos han cambiado ('+antesTablas+'/'+antesFilas+' -> '+
      ahoraTablas+'/'+ahoraFilas+'): esta herramienta solo cambia valores');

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
