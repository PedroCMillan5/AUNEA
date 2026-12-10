# CHANGELOG — AUNEA Internal

Versión declarada: **V2.0 REVIEW**. Nunca `PRODUCTION`, según `CODE_BLOCK_INDEX.md` y la regla 9 de
`PROJECT_RULES.md`. Nada sale de REVIEW porque las pruebas pasen: exige la firma del propietario en
`docs/UAT_MANUAL_PROPIETARIO_20261209.md`.

Rama de desarrollo: `work/as-is-ux-simplification-20260930`.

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
