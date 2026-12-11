# AUNEA Internal · Registro de defectos medidos

**Fecha:** 11/12/2026 · **Revisión barrida:** `f6c5f29c` ·
**Rama:** `work/as-is-ux-simplification-20260930`

Este documento no arregla nada y no recomienda arreglos. Enumera lo que falla, cómo
reproducirlo y de quién depende. Todo lo que aparece aquí está medido sobre el producto
vivo: ninguna cifra viene de un documento ni de memoria. Los guiones que las producen
quedan en el scratchpad de la sesión y se pueden volver a pasar.

**Gravedades usadas:** `BLOQUEA CERRAR` · `DAÑA LA CONFIANZA` · `MOLESTA` ·
`DEUDA ACEPTABLE`.

---

## Resumen en una línea

El software **llega de punta a punta** y no tiene un solo error de JavaScript en las 36
superficies recorridas en ocho estados distintos. Lo que impide cerrarlo no son caídas:
son **tres cosas que afirman algo que no es verdad** y **una trampa de montaje** que deja
la aplicación en blanco sin que ningún control lo detecte.

---

## BLOQUEA CERRAR

### D1 · El diagnóstico dice que la información está completa y no puede poner un número

**Qué falla.** En los tres expedientes de prueba, la parte económica declara estar
completa —8 de 10 entradas cubiertas, 2 no aplicables, **cero huecos**, estado
«completo»— y a la vez devuelve **las cuatro cifras a cero**: horas de trabajo activo 0,
horas de espera 0, valor de capacidad 0, pérdida directa 0.

**Cómo reproducirlo.** Abre cualquiera de los tres casos de prueba, confirma el AS-IS y
calcula el diagnóstico. En PG10, sección 3, leerás «Gaps: 0 · Bloqueantes: 0». En la
misma pantalla, el impacto sale a cero.

**Causa.** La comprobación de cobertura mira si **el campo origen existe**, no si lleva
una medición que el motor pueda usar. Los tiempos están en los campos del paso, que
existen; pero el motor de economía tiene **prohibido por canon** leer tiempos de paso y
sólo suma las filas de economía declaradas, de las que no hay ninguna de tiempo. Las dos
mitades son correctas por separado y **nadie las reconcilia**.

**Por qué bloquea.** Es la respuesta directa a «la información necesaria para generar un
diagnóstico». El producto no dice «me falta esto»: dice «lo tengo todo» y entrega ceros.

**Depende de:** código y dato gobernado. No de una decisión del propietario.

### D2 · Dentro de un escenario, la economía ni se evalúa

**Qué falla.** El mismo dato tiene dos respuestas distintas según dónde se mire. A nivel
de diagnóstico dice «completo» con ceros (D1). Dentro de cada uno de los tres escenarios
dice `NOT_CALCULATED` / `NOT_EVALUATED`, con el valor de capacidad en `null`.

**Cómo reproducirlo.** Caso de facturas, pulsa «Comparar las tres opciones» en Escenarios
y mira la economía de cualquiera de las tres tarjetas.

**Depende de:** código.

### D3 · Registrar un módulo en el sitio equivocado deja la aplicación en blanco, y los controles lo aprueban

**Qué falla.** Añadir una página nueva son seis apuntes declarativos. Uno de ellos tiene
una condición de orden que **nada documenta y ningún control verifica**: el módulo tiene
que cargarse **antes** de `ui/shell.js`. Si se registra al final del orden de carga —que
es lo natural— la aplicación arranca **completamente en blanco**.

**Cómo reproducirlo.** Medido: registré un módulo de juguete de entrega al cliente en los
seis puntos, con el fichero al final del orden. Los dos controles de registro
—el de identificadores de bloque y el de orden del manifiesto— **pasaron igual**
(15 de 16, exactamente la línea base). El navegador devolvió
`entregaPage is not defined` → `pages is not defined` → **0 caracteres en pantalla**.
Moviendo el mismo módulo delante del shell: registrado, en el rail, pinta, **cero
errores**.

**Por qué bloquea.** Es la respuesta medida a «si en el futuro quiero meter un módulo».
El coste real es bajo —6 ficheros, 5 de ellos de una línea— pero hay una trampa que
rompe todo y que los controles no ven.

**Depende de:** código (un control que lo verifique) y documentación.

---

## DAÑA LA CONFIANZA EN LO QUE SE VE

### D4 · El motor explica por qué bloquea el precio y ninguna pantalla lo dice

**Qué falla.** Con el motor conectado, los tres escenarios del caso de facturas devuelven
**4, 5 y 4 razones concretas**, literales:

- «El alcance y la definición de terminado no están acotados.»
- «Las integraciones no se conocen del todo.»
- «El coste de herramientas hay que refrescarlo a fecha de cotización.»
- «Un riesgo crítico impide la cotización automática.»
- «El nivel asistido exige estimar el esfuerzo de evaluación y configuración de IA.»

Recorridas las nueve pantallas del trabajo interno buscando el **texto literal** de esas
notas: **0 de 9**. El campo que las lleva no se pinta en ningún sitio del producto. Tú
sólo ves «Sin precio autorizado».

**Cómo reproducirlo.** Caso de facturas, Escenarios, comparar las tres opciones. Las dos
tarjetas bloqueadas dicen «Sin precio autorizado» y nada más.

**Huecos sin explicación con el motor conectado, contados en pantalla:** Diagnóstico 2
(«No calculado» y «Sin datos»), Escenarios 2, Recomendación 1, Cotización 3.
**Ocho en total**, y ninguno acompañado de su motivo.

**Depende de:** código.

### D5 · Sin motor conectado, el botón de comparar invita a pulsarlo y no hace nada

**Qué falla.** Medido con el diagnóstico ya calculado y el motor apagado:

- Escenarios pinta **2.949 caracteres** con **12 «Pendiente de calcular»**.
- El botón **«Comparar las tres opciones» está presente y habilitado**.
- Al pulsarlo: **la pantalla no cambia** —los mismos 2.949 caracteres— y se calculan
  **cero** escenarios.
- La única explicación, «Conecta el backend para comparar opciones», existe en la página
  pero **nunca llega a ser visible**: ni en el instante del clic, ni a los 6 segundos, ni
  a los 15.

O sea: pulsas, no pasa nada, y el producto no te dice por qué. Es peor que un aviso que
desaparece.

**Cómo reproducirlo.** Calcula el diagnóstico de cualquier caso, apaga el backend, abre
Escenarios y pulsa «Comparar las tres opciones».

**Depende de:** código.

### D6 · Las tres opciones cuestan lo mismo

**Qué falla.** Medido con el motor real, caso de facturas:

| Opción | Producto | Precio | Estado |
|---|---|---|---|
| Optimización sin IA | `OPT-SYS-N3-I0` | **4.500 €** | BLOQUEADO |
| Optimización asistida por IA | `OPT-SYS-N3-I1` | **4.500 €** | PROVISIONAL |
| Con agente acotado | `OPT-SYS-N3-I2` | **4.500 €** | BLOQUEADO |

Las tres cubren los mismos tres problemas, las tres dejan el riesgo residual en el mismo
nivel, y las tres cuestan igual. Lo único que cambia es el estado de la cotización.

**No es un fallo del motor.** El catálogo precia por **nivel funcional**, no por nivel de
IA: las tres opciones apuntan a la misma referencia de precio. El motor hace lo correcto.

**Depende de:** una decisión tuya. Dijiste que darías la regla.

### D7 · El mensaje de puerta nombra la última condición, no la primera que falta

**Qué falla.** Comparación da **el mismo mensaje en los cinco estados previos**
—«El TO-BE revisado es necesario»— incluso cuando **no hay ningún proceso capturado**.
Lo mismo en Revisión humana, Modo Resultados y Decisión: un solo mensaje para todos los
casos. Cotización y Recomendación tienen dos, y uno de ellos es ambiguo entre tres
causas distintas. Sólo el TO-BE distingue cuatro situaciones.

**Cómo reproducirlo.** Crea un estudio y, sin capturar nada, entra en Comparación.

**Depende de:** código.

### D8 · Sin diagnóstico vigente, Escenarios deja explorar y lo advierte sólo en el subtítulo

> **Rectificación.** Escribí primero que en este estado el TO-BE y Escenarios pintaban
> 5,2 y 4,5 mil caracteres «sin un solo mensaje de puerta». Lo medí después y **era
> falso**: el TO-BE en ese estado pinta **446 caracteres** y dice exactamente qué falta
> —«Actualizar diagnóstico en PG10 · Tu diseño sigue guardado»—. Esa mitad del defecto no
> existe. Queda sólo lo de Escenarios, con la cifra corregida.

**Qué falla.** Sin diagnóstico vigente, Escenarios pinta **4.568 caracteres** de
contenido explorable y la advertencia va en el **subtítulo**: «Explora alternativas
condicionadas; la cotización y los ahorros oficiales exigen diagnóstico vigente». No hay
ni una tarjeta de «Pendiente de calcular», así que la pantalla parece completa. La frase
es correcta; el problema es que es una línea pequeña debajo del título, no una puerta.

**Cómo reproducirlo.** Confirma el AS-IS, no calcules el diagnóstico, abre Escenarios.

**Depende de:** código.

### D9 · La aplicación no dice qué versión es

**Qué falla.** No hay ningún sello de versión en pantalla y **ninguna** de las
referencias a scripts lleva marca de versión. Sin recarga forzada el navegador reutiliza
los ficheros viejos. Es la causa técnica de que dos veces dijeras «la veo igual» después
de un cambio.

**Cómo reproducirlo.** Abre la aplicación y busca la versión. No está.

**Depende de:** código.

---

## MOLESTA

### D10 · Lo que mejor contesta «qué información hace falta» está escondido

Existe y está bien hecho: «100 campos canónicos examinados · 89 con algún dato · 5
derivados accesibles · 6 sin dato accesible», «Entradas evaluadas 55 · Cubiertas 49 · No
aplicables 6 · Gaps 0», «Decisiones confirmadas 5 de 5». Vive en la **sección 3 de PG10,
después del diagnóstico**. No falta: está en el sitio equivocado. Y además dice
«completa» cuando, por D1, no lo es para el propósito.

### D11 · Diecisiete de treinta y cinco capacidades del motor no tienen puerta

El 49 %. La más llamativa: el **System Builder**, que ya convierte una especificación de
solución en un plan de ingeniería —2 decisiones de reutilizar o adaptar componentes, **7
tareas por fases** (diseñar, construir, integrar, probar, desplegar, traspasar), un
prompt de construcción de 1.545 caracteres, un runbook y **8 ficheros de andamiaje**
(`README.md`, la especificación en JSON, el plan, el prompt, el runbook, las pruebas de
aceptación, la configuración de ejemplo y el `.gitignore`)— y al que **ninguna pantalla
llama**. El módulo de entrega al cliente que pediste está en buena parte construido.

### D12 · Insertar un módulo renumera ocho posteriores

Medido al registrar el módulo de juguete delante del shell: el manifiesto renumeró **8
módulos** que vienen detrás. No rompe nada, pero convierte un cambio de una línea en un
diff ruidoso.

### D13 · El retorno de la inversión sale vacío

`payback_months` es `null` en los tres escenarios de los tres casos. Consecuencia de D1:
sin impacto en euros no hay retorno que calcular.

### D14 · Ninguna prueba ejercita los precios reales en Escenarios

La prueba del recorrido completo **sustituye la llamada al motor** y usa importes
inventados (3.000 y 7.000 €) para comprobar que la opción elegida llega a la cotización.
Comprueba el cableado, que es legítimo, pero significa que **nadie verifica los precios
que devuelve el motor de verdad** en esa pantalla.

---

## DEUDA CONOCIDA ACEPTABLE

### D15 · Todo vive en el navegador mientras el almacén del servidor funciona y está desenchufado

El producto guarda **todo** en el almacenamiento local del navegador, y la única
portabilidad es una descarga manual en JSON. Hoy: un solo equipo, un solo navegador, sin
copia y sin trabajo a varias manos.

Mientras tanto, el almacén del servidor **funciona**. Medido: guardé un expediente de
prueba, lo recuperé, y la fila estaba físicamente en el fichero SQLite del backend.
Enchufarlo es fontanería, no diseño. Es la respuesta de verdad a «por qué no es
escalable»: **la mitad escalable está construida y desconectada**.

### D16 · Tres errores sólo alcanzables forzando la página a mano

En el estado vacío, tres superficies rompen si se fuerza la página directamente. El
camino real las protege («Abre o crea un estudio antes») y una recarga recupera sin
error. No son alcanzables usando el producto.

### D17 · El papeleo de cierre va treinta y nueve commits por detrás

`RELEASE_MANIFEST.json` y `CHANGELOG.md` existen y declaran una revisión de hace 39
commits. Nada vigila que los 37 documentos digan la verdad, y por eso el inventario del
09/12 tenía tres afirmaciones falsas (corregidas hoy, ver su sección 4).

### D18 · Las huellas visuales no se pueden generar fuera de CI

Las 18 difieren en este contenedor, incluidas seis páginas que ningún cambio toca. El
navegador de aquí no pinta igual que el de CI, así que **sólo CI puede decidir** si una
página congelada cambió.

---

## Lo que el barrido comprobó y está bien

Conviene decirlo, porque la lista de arriba no da esa impresión:

- **256 cruces** (8 estados × 32 superficies): **0 errores de JavaScript**, **0** avisos
  que sólo existan como mensaje flotante, **0** callejones sin salida.
- Las **tres ventanas de cliente** se comportan con educación sin expediente.
- El **circuito** son seis estados congelados, lineales, sólo hacia delante y de uno en
  uno, y el código **se niega a inventar** una regla de reapertura porque ninguna fuente
  la describe.
- Los motores de **problemas** (3 hallazgos confirmados), **riesgo** (7 de 7 entradas) y
  **gobernanza** (4 de 4) son coherentes en los tres casos.
- La **proyección de tiempos** sí calcula: facturas 1.920 casos al año, 848 horas de
  trabajo activo, 10.560 caso-horas de espera, 54,4 horas de retrabajo.
- **1.111 pruebas** de frontend y **493** de backend en verde, siete trabajos de CI en
  éxito.

---

## Lo que sigue dependiendo de ti

1. **La regla de precio por nivel de IA** (D6). Dijiste que la darías.
2. **Las tarifas de administración (256 h/año) y dirección (48 h/año)**: sin ellas el
   valor de capacidad se queda en parcial.
3. **El tiempo y la frecuencia del reproceso** de una factura rechazada.
4. **La aceptación visual en tu Windows con Edge**, que ninguna ejecución automática
   sustituye.
5. **Un expediente de cliente real**: los tres casos son sintéticos.
