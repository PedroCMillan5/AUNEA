// [AUNEA-UAT-PRICE-HOUR-747] START — El esfuerzo se estima y se presenta en HORAS
// PURPOSE: Hasta el 18/12/2026 el esfuerzo se pedía en jornadas y el motor lo multiplicaba por
//          CFG-P02 = 400 EUR/day. El propietario fijó la tarifa en 100 EUR/hora y pidió que el
//          formulario pida horas y la pantalla enseñe además a cuántas jornadas equivalen. Esta
//          prueba fija las tres cosas que esa decisión significa en pantalla: cómo se presenta el
//          esfuerzo, que una hora suelta no diga «0 jornadas», y que ningún campo pida jornadas.
// SOURCE: CFG-P02 (EUR/hour, 100) y CFG-P03 (8 h/jornada) del paquete de reglas v0.10;
//         engines.py PricingEngine (hour_rate); models.py additional_effort_hours/ai_effort_hours.
// INPUTS: runtime modular en DOM aislado. Sin backend: los helpers reciben el desglose a mano,
//         con las mismas claves que publica el backend.
// OUTPUTS: assertions sobre esfuerzoEnHoras, equivalenciaJornadas, ayudaHoras y el formulario.
// SIDE_EFFECTS: ninguno fuera del DOM de prueba.
// CHANGE_RISK: LOW.
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime}=require('./runtime-harness.cjs');

const DESGLOSE='{hourly_rate_eur:100,hours_per_commercial_day:8}';

// Un solo arranque para todas las comprobaciones: los helpers son puros y reciben el desglose a
// mano, asi que no hace falta un runtime por asercion.
test('el esfuerzo se estima y se presenta en horas, a la tarifa que publica el backend',async t=>{
  const h=await bootRuntime();
  const ev=expr=>h.w.eval(expr);
  try{
    await t.test('16 horas se presentan como «16 h × 100 €» y con su equivalencia',()=>{
      const x=ev('esfuerzoEnHoras(16,'+DESGLOSE+')');
      assert.match(x,/16 h × /,x);
      assert.match(x,/100/,'no toma la tarifa del desglose: '+x);
      assert.match(x,/equivale a 2 jornadas/,'no enseña la equivalencia: '+x);
    });

    await t.test('la tarifa no esta cableada: cambia con la que publica el desglose',()=>{
      const x=ev('esfuerzoEnHoras(10,{hourly_rate_eur:55,hours_per_commercial_day:8})');
      assert.match(x,/10 h × /,x);
      assert.match(x,/55/,'la tarifa esta cableada en la pantalla: '+x);
      assert.doesNotMatch(x,/100/,'escribe una tarifa que el desglose no publica: '+x);
    });

    await t.test('una hora suelta va en singular y NO dice «0 jornadas»',()=>{
      const x=ev('esfuerzoEnHoras(1,'+DESGLOSE+')');
      assert.match(x,/^1 h × /,x);
      assert.doesNotMatch(x,/0 jornada/,'dice «0 jornadas», que es falso: '+x);
      assert.match(x,/menos de una jornada/,'no dice que parte de jornada es: '+x);
      const uno=ev('equivalenciaJornadas(8,8)');
      assert.match(uno,/equivale a 1 jornada(?!s)/,uno);
    });

    await t.test('sin jornada declarada o sin esfuerzo no se inventa equivalencia',()=>{
      assert.equal(ev('equivalenciaJornadas(16,null)'),'');
      assert.equal(ev('equivalenciaJornadas(0,8)'),'');
    });

    await t.test('la ayuda dice la unidad y no inventa tarifa sin desglose',()=>{
      const x=ev('ayudaHoras()');
      assert.match(x,/[Ee]n horas/,x);
      assert.doesNotMatch(x,/\d+ *€/,'inventa una tarifa sin desglose: '+x);
    });

    await t.test('ni el formulario ni el desglose leen jornadas',()=>{
      const src=ev('String(implementationEditor)')+ev('String(costBreakdown)')+ev('String(esfuerzoEnHoras)')+ev('String(recommendationPage)')+ev('String(scenarioMissingEffortLabel)');
      assert.doesNotMatch(src,/additional_effort_days|ai_effort_days|daily_rate_eur/,
        'el formulario o el desglose siguen leyendo jornadas');
      assert.match(src,/additional_effort_hours/,'el formulario no pide horas');
      assert.match(src,/hourly_rate_eur/,'el desglose no usa la tarifa por hora');
      // 2026-12-18: la celda «Precio base» de Recomendacion tenia su propia cadena
      // «Faltan jornadas», separada de scenarioMissingEffortLabel, y sobrevivio al cambio de
      // unidad: la pantalla seguia diciendo jornadas donde el motor ya cobraba por hora.
      assert.doesNotMatch(src,/Faltan jornadas/,'una celda sigue diciendo «Faltan jornadas»');
    });
  }finally{h.close();}
});
// [AUNEA-UAT-PRICE-HOUR-747] END
