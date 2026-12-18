// [AUNEA-UAT-TWO-RATES-748] START — Dos euros por hora distintos, y de quién es cada uno
// PURPOSE: El producto maneja dos tarifas por hora que no tienen nada que ver entre sí: el coste
//          de capacidad por hora DEL ROL, que declara el cliente en la etapa 7 y alimenta el coste
//          operativo del proceso, y el precio por hora de IMPLANTACIÓN, que es de AUNEA y sólo
//          entra en la cotización. En el motor están separadas de raíz y no se cruzan, pero en
//          Recomendación / pricing aparecían las dos en la misma pantalla sin que ninguna dijera
//          de quién era la hora. Esta prueba fija que cada una se presente con su dueño delante y,
//          sobre todo, que nadie las cruce en el código.
// SOURCE: driver ED14 «Capacity cost rate · Cost of supplied practical capacity for a role/team ·
//         EUR per productive hour» y campo DF076 «Coste de capacidad por hora del rol», frente a
//         CFG-P02 (precio por hora de AUNEA, decisión del propietario del 18/12/2026).
// INPUTS: runtime modular en DOM aislado. Sin backend: se leen los textos y el cuerpo de las
//         funciones reales, no una copia.
// OUTPUTS: assertions sobre la ayuda del coste, el aviso de capacidad, la etiqueta de la etapa 7
//          y la ausencia de cruce entre las dos tarifas.
// SIDE_EFFECTS: ninguno fuera del DOM de prueba.
// CHANGE_RISK: LOW.
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime}=require('./runtime-harness.cjs');

// Lo que identifica a cada tarifa en el codigo. Si una funcion de precio empieza a leer la del
// cliente, o una de capacidad la nuestra, es que alguien las ha cruzado.
const DEL_CLIENTE=/capacity_cost_rate_eur_hour/;
const NUESTRA=/hourly_rate_eur/;

test('las dos tarifas por hora se presentan con su dueño, y no se cruzan',async t=>{
  const h=await bootRuntime();
  const ev=e=>h.w.eval(e);
  try{
    await t.test('la ayuda del esfuerzo dice que el precio es nuestro',()=>{
      const x=ev('ayudaHoras()');
      assert.match(x,/AUNEA/,'no dice de quién es el precio: '+x);
      assert.match(x,/trabajo nuestro/,'no dice que las horas son nuestras: '+x);
      assert.doesNotMatch(x,/del rol|del cliente, /,'confunde el precio con el coste del cliente: '+x);
    });

    await t.test('la sección del coste separa nuestras horas de las del proceso',()=>{
      const src=ev('String(implementationEditor)');
      assert.match(src,/horas de trabajo nuestro/,'la cabecera no dice de quién son las horas');
      assert.match(src,/costes por hora del proceso del cliente/,
        'la cabecera no descarta la confusión con el proceso del cliente');
    });

    await t.test('el aviso de capacidad dice que los costes los declara el cliente',()=>{
      const src=ev('String(informativeCapacityNotice)');
      assert.match(src,/coste operativo del proceso/,'no se nombra como coste operativo');
      assert.match(src,/costes por hora que declara el cliente/,'no dice quién declara los costes');
      assert.match(src,/ni tiene relación con nuestro precio de implantación/,
        'no descarta la confusión con nuestro precio');
    });

    await t.test('la etapa 7 pide el coste por hora DEL ROL, como DF076',()=>{
      const src=ev('String(addEconomic)');
      assert.match(src,/Coste de capacidad por hora del rol/,
        'la etiqueta no es la de la fuente gobernada');
      assert.match(src,/declarado por el cliente/,'la ayuda no dice quién declara el número');
      assert.match(src,/No es nuestro precio por hora/,'la ayuda no descarta la confusión');
    });

    await t.test('ninguna función de precio lee la tarifa del cliente',()=>{
      for(const fn of ['esfuerzoEnHoras','costBreakdown','implementationEditor','ayudaHoras',
                       'tarifaHoraVigente','jornadaComercialVigente']){
        const src=ev('String('+fn+')');
        assert.doesNotMatch(src,DEL_CLIENTE,
          fn+' lee la tarifa declarada por el cliente: son dos precios distintos');
      }
    });

    await t.test('ninguna función de capacidad lee nuestro precio por hora',()=>{
      for(const fn of ['informativeLaborCapacity','informativeCapacityNotice','addEconomic']){
        const src=ev('String('+fn+')');
        assert.doesNotMatch(src,NUESTRA,
          fn+' lee nuestro precio por hora: el coste operativo no se valora con nuestra tarifa');
      }
    });
  }finally{h.close();}
});
// [AUNEA-UAT-TWO-RATES-748] END
