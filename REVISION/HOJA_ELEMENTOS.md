# Hoja única de elementos de campo (DS-020)

Estado: **construida, pendiente de aplicar a las pantallas**. Amplía el `DS-020 FORM CONTROL` del
`CATALOGO_COMPONENTES_AUNEA` (Drive) siguiendo su regla de extensión.

## Qué es

| Pieza | Archivo | Qué contiene |
|---|---|---|
| Elementos | `3_SYSTEM/frontend/ui/elements.js` | Los 10 tipos de elemento, el desplegable único y la lectura del valor con la forma del contrato |
| Estilos | `3_SYSTEM/frontend/ui-system.css` | **Una sola hoja de estilos** (antes `styles.css` + `ui-system.css`). Sección `AUNEA-FE-STYLE-ELEMENTS-010` |
| Tipos de campo | `3_SYSTEM/frontend/data/aunea-diagnostic.schema.json` | Copia generada del contrato: de aquí sale el tipo, las opciones, las etiquetas y a qué apunta cada referencia |
| Hoja visible | `3_SYSTEM/frontend/elementos.html` | Todos los elementos y sus estados, dibujados con el mismo código que las pantallas (captura: `hoja_elementos.png`) |
| Pruebas | `3_SYSTEM/frontend/tests/elements-v1.test.cjs` | Todos los campos del contrato tienen tipo; todos los valores de los 3 casos reales se dibujan y se leen idénticos |

## Los 10 tipos

| Tipo | Cuándo (lo decide el contrato) |
|---|---|
| Texto corto / Texto largo | Texto; largo si admite más de 300 caracteres |
| Número | Número sin unidad |
| Cantidad con unidad | Duración, volumen por periodo, tasa (% o casos por periodo), importe por periodo |
| Fecha | Fecha |
| Elección única | Una opción de una lista. Hasta 4 opciones, botones; más, desplegable; desde 12, con buscador |
| Elección múltiple | Varias opciones de una lista, con detalle por opción si el contrato lo prevé |
| Referencia | Apunta a pasos, fricciones o contactos del CRM |
| Tabla de filas | Lista de registros con varios datos (costes por herramienta, excepciones…) o un grupo fijo (siguiente paso) |
| Calculado | Lo calcula el sistema; solo lectura |

Modificadores comunes a todos: obligatorio, error, deshabilitado, evidencia del dato y casos especiales
(«No disponible», «No hay tiempo objetivo», «Sin responsable claro»…, definidos en el contrato).

Antes: **63 tipos de control** en el Master para 100 campos, con reglas para campos concretos dentro del código.

## Reglas

1. Una pantalla no construye campos: llama a `uiField(uiSpecFor('Seccion.campo'), valor)` y lee con `uiReadField`.
2. Etiquetas, opciones y tipos salen del contrato y del Master. Si falta una etiqueta, se añade en el generador del contrato.
3. Un elemento nuevo solo si el patrón se repite y no lo cubre ninguno de los 10 (regla del catálogo).
4. Sin estilos en línea en las pantallas; tamaños de letra con los tokens `--font-*`.

## Deuda que se elimina al migrar cada pantalla

Las pruebas la tienen listada por nombre: cada vez que se migra una pantalla se quita de la lista, y no se pueden añadir entradas nuevas.

| Deuda | Dónde |
|---|---|
| 7 desplegables propios | Empresas, Contactos, Oportunidades, Interacciones (filtros), formularios de empresa y contacto, selector de estudio |
| Campos construidos a mano | 13 archivos: `domain/process.js` (17), `pages/diagnostic-stages.js` (10), `pages/projects.js` (8), `domain/company.js` (7), `pages/results.js`, `domain/interaction.js`, `domain/economics.js`, `domain/contact.js` (6 cada uno), `domain/opportunity.js` (4), `domain/risk.js`, `pages/crm-*.js` |
| Estilos en línea | `domain/process.js` (8), `pages/session-display.js`, `pages/results.js`, `pages/diagnostic-stages.js` (4 cada uno), `pages/crm-companies.js` (2) |
| 16 tamaños de letra fuera de los tokens | Mapa de sesión, flujo AS-IS, carril de cliente, insignias de riesgo |

## Páginas migradas (2026-12-12)

S01, S02, S03, S08 y S09 ya piden sus campos a la hoja. La lista de cada página está en `CAPTURE_STAGE_FIELDS`
(`domain/capture-doc.js`). Ninguna de las cinco construye un control propio. Capturas en `REVISION/capturas_sesion/`.

- **Dónde viven los datos:** en `e.doc`, con la forma del contrato. Un estudio antiguo se convierte una sola vez con
  las mismas reglas que el importador de Python, y en los 3 casos el resultado es idéntico y valida contra el contrato.
- **Formato antiguo, solo hasta F2:** `e.answers` se rehace desde `e.doc` en cada cambio, para que los motores y el
  cálculo de lo que falta sigan funcionando. Nadie lo edita. Lo fusionado (DF014, DF015, DF029) se borra al proyectar.
- **Lo nuevo en la hoja:**
  - Notas de campo (aclaraciones y hallazgos, por ejemplo el aviso H02 de DF028).
  - Columnas cuyas opciones dependen de otra columna de la fila, como «Opción» según el «Tipo» de restricción. La regla sale del contrato (`if`/`then`).
  - Campos de primer nivel con ruta `Root.campo`.
  - `data-field` con el código DF, para que «Continuar» pueda enfocar un obligatorio pendiente.
- **Ya no se preguntan en la sesión:**
  - Los datos de empresa y contacto. La empresa se muestra como «Calculado» desde el CRM y se corrige allí.
  - La prioridad y el resumen de contexto de la PG01 antigua, que no están entre los 60 campos aprobados.
- **Siguen igual, con sus fichas propias:** S04 a S07 (pasos, fricciones, riesgos y economía). Son el siguiente paso.

Fallo corregido de F1, encontrado al probar en el navegador: la sincronización del CRM escribía el estado a mano en el
navegador y dejaba desfasada la base de la reconciliación. El siguiente cambio de un estudio se tomaba entonces por un
conflicto entre ventanas y no se guardaba. Ahora pasa por el guardado común, y una prueba lo comprueba.

## Siguiente paso

1. Fichas de paso, fricción y riesgo (S04–S06) y economía (S07) con la hoja y el documento de captura.
2. Conectar los diagnósticos al capture-service.
3. Volver a congelar S01 y S08 cuando el propietario apruebe su nuevo aspecto.
