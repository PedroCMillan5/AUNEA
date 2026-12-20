# CHANGELOG — AUNEA Internal

Versión declarada: **V2.0 REVIEW**. Nunca `PRODUCTION`, según `CODE_BLOCK_INDEX.md` y la regla 9 de
`PROJECT_RULES.md`. Nada sale de REVIEW porque las pruebas pasen: exige la firma del propietario en
`docs/UAT_MANUAL_PROPIETARIO_20261209.md`.

Rama de desarrollo: `work/as-is-ux-simplification-20260930`.

---

## V2.0 REVIEW — 2026-12-20

Sigue en **REVIEW**. Para salir de ahí faltan dos cosas que no puede hacer una máquina: la
aceptación visual humana en Windows y Edge, y un expediente de cliente real.

### Lo que se nota al usar la aplicación

- **La vista cliente está encendida** (sesión de 90 minutos y Modo Resultados), y lo que el
  cliente lee está en español y presenta el impacto gobernado. `b77f2f64`, `dcfdefb5`
- **El TO-BE se puede despachar**: mantener una actividad es un clic, hay un asistente fijo que
  avanza según cierras, y se guarda solo. `7dcb39f9`, `41df37ed`, `31f6be07`
- **El precio se calcula por horas a 100 €**, con un recargo sobre todas las horas según el grado
  de IA: 20 % asistida, 30 % agente, 50 % multiagente. El multiagente se ofrece desde N3, y lo que
  el catálogo no contempla se bloquea diciendo por qué. `ac330740`, `b5d3ab03`, `18f84366`
- **Cada euro dice de quién es**: el precio de implantación es de AUNEA; el coste por hora de cada
  perfil lo declara el cliente (DF076 «Coste de capacidad por hora del rol»). `879f1897`
- **Las pantallas explican su vacío**: por qué no hay precio, por qué el business case está vacío,
  qué falta para cuantificar un hallazgo. `aea4aff5`, `b34ff713`, `be805c03`, `fe4e3140`
- **El título de la pestaña dice qué versión estás ejecutando**, para saber si ves la última.
  `1fb21bed`
- **Escenarios compara las opciones**, y el System Builder y tres capacidades del servidor tienen
  por fin una pantalla desde la que usarse. `4cac4b89`, `01d68837`, `4121b859`
- **El expediente se guarda cifrado en el servidor** con una sola sesión de edición, y avisa de
  que perder la clave del estudio es irrecuperable. `0522b2d2`, `1fdb9df6`

### Reglas de captura nuevas

- Toda decisión y toda aprobación exigen sus dos rutas antes de confirmar el AS-IS. `f8ea3b21`
- Una ruta de excepción declarada exige lo que cuesta recorrerla, o la declaración expresa de que
  no cuesta nada. `d87528b3`
- Un riesgo retirado ya no bloquea la confirmación de la capa de riesgos (fallo real encontrado al
  cubrir las pruebas). `0d9948f6`

### Por dentro

- **Ningún fichero de producto pasa de 300 líneas**: 32 ficheros partidos en componentes con 931
  funciones identificadas, sin cambiar el comportamiento. `aed405f5` … `90735e54`
- **Pruebas por módulo**: `npm run t:cambios` lanza solo las de lo que has tocado. `6b592256`
- **Suite reducida y más fuerte**: de 1.241 pruebas en 78 s a 722 en 27 s. Se retiraron las que no
  detectaban nada, y las 309 roturas de lógica que ninguna detectaba están cubiertas (304) o
  anotadas como equivalentes (5). `35308be7`, `e700fb23`, `22acc29a`, `0d9948f6`, `89714d1b`
- **El manifiesto de versión ya no se desfasa**: sus cifras salen de `tools/aunea-release.cjs` y una
  prueba falla si no coinciden con el repositorio.
- El defecto D15 estaba mal diagnosticado: el guardado en el servidor nunca estuvo desenchufado.

---

## V2.0 REVIEW — 2026-12-09

### El recorrido llega de punta a punta

`CRM → Oportunidad → Estudio → Sesión 1 → AS-IS confirmado → snapshot sellado → trabajo interno →
revisión humana → Sesión 2 → decisión → Proyecto → ejecución real y aprendizaje`, con los **tres**
expedientes sintéticos sobre su mapa real de seis pasos y el motor de verdad detrás.

### Corregido

- **Un AS-IS ya no se puede confirmar dejando un camino sin declarar.** Una decisión o una
  aprobación cuyo segunda ruta no se declaraba confirmaba el proceso sin un aviso, y un paso al que
  nadie llega pasaba también. Ahora PG09 no confirma hasta declararla o cambiar el tipo del paso.
  La causa de raíz estaba en el sembrador, que sólo trataba las decisiones como bifurcación: por eso
  **ninguna aprobación de ningún caso** declaraba su rechazo (`f8ea3b21`).
- **El diseño del TO-BE se guarda solo mientras se escribe.** Antes no llegaba al modelo hasta
  pulsar «Guardar borrador», así que rellenabas una actividad, pedías revisión y seguía bloqueado
  sin decir por qué (`684e178e`).
- **La pantalla del TO-BE dice todo lo que falta**, una línea por actividad con su enlace, y el
  botón cuenta los pendientes, en vez de un aviso fugaz cada vez (`84f906c2`).
- **La cotización nombra la opción elegida.** Elegir «Asistida por IA» y leer «Alternativa 2» en la
  cotización rompía el hilo entre decidir y poner precio (`bad90072`).
- **Dos precios que no existían se mostraban como `0 €`** en Recomendación y en Cotización, cuando
  Pricing los había bloqueado o no los había devuelto (`7b68d785`).
- **La ruta NO se medía contra la primera compuerta del lienzo**, no contra la suya: un proceso con
  varias bifurcaciones comparaba lienzos distintos (`d1788d70`).
- **«Decisión e implementación» era una pantalla en blanco** cuando no hay resultados aprobados, con
  el motivo escondido en el subtítulo (`bad90072`).
- **Una opción de solución se colaba en la columna equivocada** por mezclar la acción comercial que
  promete con la del catálogo: sus coberturas y precios no son intercambiables (`393c2648`).

### Añadido

- **Escenarios compara las tres formas gobernadas de resolverlo** — sin IA, asistida por IA, agente
  acotado — en vez de pedir que se rellene un formulario. `I3` no se ofrece: está declarado
  `FUTURE_ONLY`, y ofrecerlo sería vender lo que no hay (`393c2648`).
- **Un recorrido que toca las 36 superficies** en cada ejecución del gate, en jsdom y en Chromium:
  24 rutas, 9 etapas y 3 ventanas por hash. Afirma que pinta, que no hay un solo error de
  JavaScript, y que una superficie cerrada explica su cierre dentro de sí misma. Una pantalla nueva
  sin prueba propia ya no pasa inadvertida (`78988387`, `5ad69d6f`).
- **Los tres casos de punta a punta** en Chromium con backend real: puertas del TO-BE, comparación
  derivada del snapshot, opción elegida que se cotiza y referencia el proyecto, y desviación
  estimado/real (`4c40ed21`).
- **Comportamiento afirmado en las seis pantallas que no se probaban**: Configuración,
  Recomendación, Cotización, Proyectos, Decisión e implementación, y Modo Resultados (`7b68d785`).
- **El contrato de las nueve páginas del trabajo interno**, con las cuatro decisiones del
  propietario registradas (`085bb5f1`).
- **Este manifiesto y este registro de cambios**, que no existían.

### Pendiente, y no por falta de código

Siete decisiones de negocio del propietario, la aceptación visual nativa en Windows y Edge, un
expediente de cliente real, y Modo Resultados apagado por decisión suya. La lista completa, con su
causa, está en `docs/AUNEA_INTERNAL_ESTADO_Y_UAT_20261209.md` y en `RELEASE_MANIFEST.json`.
