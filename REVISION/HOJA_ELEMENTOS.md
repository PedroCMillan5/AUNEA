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

## Siguiente paso

Migrar las pantallas a la hoja, empezando por la sesión de diagnóstico (60 preguntas), y conectar los
diagnósticos al capture-service.
