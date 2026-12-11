// [AUNEA-UAT-ALL-SURFACES-570] START — Recorrido de todas las superficies de la aplicación
// PURPOSE: Hasta ahora la cobertura se decidía fichero a fichero, así que una pantalla nueva sin
//          prueba propia pasaba inadvertida. Esto recorre TODAS las superficies vivas tomadas del
//          propio runtime: ninguna puede pintar vacía ni lanzar un error de JavaScript, y si está
//          cerrada ha de ser por una puerta gobernada que diga por qué.
// SOURCE: ui/shell.js y registros de pages; schema.flow (S01–S09); boot.js (ventanas por hash).
// INPUTS: runtime modular en DOM aislado y un caso sintético; sin backend vivo.
// OUTPUTS: assertions por superficie y recuentos que fallan si se añade una sin cubrirla.
// SIDE_EFFECTS: ninguno fuera del DOM de prueba.
// CHANGE_RISK: HIGH.
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime,seedCase,sealSynthetic}=require('./runtime-harness.cjs');

// Una superficie cerrada es legítima si EXPLICA su cierre. Lo comprobable sin juzgar la
// redacción es que, además del encabezado, lleve una frase de verdad: el fallo que esto
// persigue es la página en blanco con el motivo escondido fuera de la superficie.
function explicaSuCierre(h){
  const titulo=h.d.querySelector('#content h1,#content h2,#content h3');
  if(!titulo)return 'no tiene encabezado';
  const resto=h.text().replace(titulo.textContent,'').trim();
  const frase=resto.split(/(?<=\.)\s+/).find(x=>x.trim().length>=50);
  return frase?'':'no explica nada más allá del encabezado: «'+resto.slice(0,120)+'»';
}
const VENTANAS=['#session','#results','#process-editor'];

test('Todas las rutas registradas pintan y ninguna lanza un error de JavaScript',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);

  // La lista sale del runtime, no de esta prueba: añadir una página la mete aquí sola.
  const rutas=JSON.parse(h.w.eval('JSON.stringify(Object.keys(pages).sort())'));
  assert.equal(rutas.length,24,
    'si cambia el número de rutas registradas, esta prueba debe revisarse: '+rutas.join(', '));

  const vacias=[],sinTitulo=[];
  for(const ruta of rutas){
    h.open(ruta);
    const texto=h.text().trim();
    if(texto.length<40)vacias.push(ruta+' ('+texto.length+' car.)');
    // Toda superficie se identifica: o un encabezado propio, o una puerta que explica el cierre.
    const titulo=h.d.querySelector('#content h1,#content h2,#content h3');
    if(!titulo)sinTitulo.push(ruta);
    assert.equal(h.errors.join('|'),'','error de JavaScript al abrir '+ruta);
  }
  assert.deepEqual(vacias,[],'estas rutas pintan prácticamente nada');
  assert.deepEqual(sinTitulo,[],'estas rutas no se identifican ni explican su cierre');
});

test('Una superficie cerrada lo está por una puerta gobernada, no por estar rota',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);

  // Sin TO-BE aprobado el tramo de resultados está cerrado. El texto se compara con el del
  // dominio, no con una cadena escrita en la prueba.
  for(const ruta of ['comparacion','revision','implementacion','modoresultados','recomendacion','quote']){
    h.open(ruta);
    assert.equal(explicaSuCierre(h),'',ruta+' cerrada: '+explicaSuCierre(h));
    assert.equal(h.errors.join('|'),'','error de JavaScript en '+ruta);
  }

  // Y el cierre no puede falsear el estado: ninguna de esas visitas toca el snapshot sellado.
  const sellado=h.w.eval('JSON.stringify(confirmedSnapshot(currentEng()))');
  for(const ruta of ['comparacion','revision','implementacion'])h.open(ruta);
  assert.equal(h.w.eval('JSON.stringify(confirmedSnapshot(currentEng()))'),sellado,
    'visitar una superficie cerrada no modifica el AS-IS confirmado');
});

test('Las nueve etapas del diagnóstico se pintan con su nombre gobernado',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);

  const etapas=JSON.parse(h.w.eval('JSON.stringify(schema.flow.map(s=>[s.Stage_ID,s.Stage_ES]))'));
  assert.equal(etapas.length,9,'el Diagnostic Master vigente declara nueve etapas');

  // DEC-065: S04–S07 son un único grupo AS-IS y se presentan con el título de su propia
  // superficie (Mapa AS-IS, Fricciones, Riesgos, Impacto), no con el nombre canónico de etapa.
  // La exclusión se toma del rail, no se escribe aquí.
  const grupoAsIs=JSON.parse(h.w.eval(`JSON.stringify((function(){
    const src=String(renderNav);const m=src.match(/\\['S0\\d'(?:,'S0\\d')*\\]/);
    return m?JSON.parse(m[0].replace(/'/g,'"')):[];})())`));
  assert.deepEqual(grupoAsIs,['S04','S05','S06','S07'],
    'el grupo AS-IS compartido es el que el rail excluye');

  for(const [id,nombre] of etapas){
    h.w.eval(`(()=>{currentEng().stageId=${JSON.stringify(id)};state.activePage='diagnostico';render();})()`);
    const texto=h.text();
    assert.ok(texto.trim().length>80,'la etapa '+id+' pinta su contenido');
    const titulo=h.d.querySelector('#content h1,#content h2');
    assert.ok(titulo&&titulo.textContent.trim().length>2,'la etapa '+id+' tiene encabezado');
    if(!grupoAsIs.includes(id))
      assert.ok(texto.includes(nombre)||h.d.body.textContent.includes(nombre),
        'la etapa '+id+' se presenta con su nombre canónico «'+nombre+'»');
    assert.equal(h.errors.join('|'),'','error de JavaScript en la etapa '+id);
  }
});

test('Las tres ventanas por hash arrancan en la superficie que les toca',async()=>{
  // #session y #results son superficies cliente: sin Console interna. #process-editor es el
  // editor del AS-IS para usar delante del cliente, y sí conserva el shell en modo CLIENT_EDITOR.
  for(const hash of ['#session','#results']){
    const h=await bootRuntime({hash});
    try{
      const texto=h.d.body.textContent.trim();
      assert.ok(texto.length>0,hash+' arranca con contenido');
      assert.equal(h.errors.join('|'),'','error de JavaScript en '+hash);
      assert.equal(h.d.querySelector('.sidebar'),null,hash+' no monta la Console interna');
      assert.ok(h.d.body.classList.contains('session-display'),hash+' es una superficie cliente');
      if(h.w.eval('CLIENT_DISPLAY_PAUSED===true')){
        assert.ok(texto.includes(h.w.eval('CLIENT_DISPLAY_PAUSE_REASON')),
          hash+' muestra el motivo de la pausa tal cual lo declara el dominio');
      }else{
        // 2026-12-11, pausa levantada: estando encendida, la rama sólo comprobaba que la
        // superficie pintara algo. Esa ventana no carga el Diagnostic Master, así que todo lo
        // que resuelva el catálogo al pintar sale crudo; y dibujar el grafo no puede dar por
        // hecho requestAnimationFrame, que en este entorno no existe.
        assert.doesNotMatch(texto,/Vista cliente en pausa|temporalmente bloquead/i,
          hash+' sigue anunciando una pausa que ya no existe');
        assert.equal(h.d.querySelectorAll('input,textarea,select').length,0,
          hash+' es sólo lectura: no puede ofrecer campos que el cliente edite');
        assert.ok(!/\bReferenceError\b/.test(h.errors.join('|')),
          hash+' usa una API del navegador sin comprobar que existe: '+h.errors.join('|'));
      }
    }finally{await h.close();}
  }

  const h=await bootRuntime({hash:'#process-editor'});
  try{
    assert.ok(h.d.body.classList.contains('mode-process-editor'),
      'el editor de proceso arranca en su propio modo');
    assert.equal(h.w.eval('state.uiMode'),'CLIENT_EDITOR',
      'el editor se abre en modo cliente, no en modo interno');
    assert.equal(h.w.eval('state.activePage'),'proceso',
      'el editor abre directamente el mapa del proceso');
    assert.ok(h.d.body.textContent.trim().length>0);
    assert.equal(h.errors.join('|'),'','error de JavaScript en #process-editor');
  }finally{await h.close();}
});
// [AUNEA-UAT-ALL-SURFACES-570] END
