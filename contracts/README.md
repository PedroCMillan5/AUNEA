# AUNEA · Contrato de datos del diagnóstico (v1.0.0)

Fase **F0** del plan de unificación (`REVISION/ARQUITECTURA_MICROSERVICIOS_Y_UNIFICACION.md`).
Es el contrato único entre el frontend y los servicios. Nadie envía ni guarda un diagnóstico que no valide contra él.

## Contenido

| Archivo | Qué es |
|---|---|
| `aunea-diagnostic.schema.json` | El contrato (JSON Schema 2020-12). **No se edita a mano**: se genera |
| `tools/build_schema.py` | Generador del contrato a partir de las listas de opciones del Master |
| `examples/*.snapshot.json` | Los 3 casos UAT3 (facturas, peticiones unificadas, pedidos por email) en el formato del contrato. Se generan desde el **formato real del navegador**: `tools/migration/export_uat3_state.cjs` ejecuta la carga de casos del propio frontend y `tools/migration/state_to_snapshot.py` lo traduce |
| `tests/test_contract.py` | 13 pruebas: el contrato es válido, está al día con el generador, los 3 casos validan, cubre exactamente los 75 campos decididos y rechaza 9 tipos de datos incorrectos |

```bash
python contracts/tools/build_schema.py                                   # regenerar el contrato
node tools/migration/export_uat3_state.cjs > estado.json && python tools/migration/state_to_snapshot.py estado.json --out contracts/examples
python -m pytest -q contracts/tests                                      # requiere jsonschema y pytest
```

## Qué contiene

Un `DiagnosticSnapshot` con los objetos del flujo de datos:

`engagement` · `process` · `steps` · `frictions` · `risks` · `risk_profile` · `constraints` · `economics`
· `confirmation` · `derived` (solo lectura, lo calcula el capture-service) · `baseline` (solo lectura, se congela al confirmar)

- **75 campos del Master**: 60 preguntas y 15 calculados. Cada propiedad lleva su `x-field-id` (DF0xx) para mantener la trazabilidad con el Master.
- **Cada paso indica a qué casos aplica** (`applies_to`: todos o un % con su condición). Los minutos de un paso que solo afecta a una parte de los casos se ponderan por esa proporción.
- **Todas las listas de opciones** salen del Master del repositorio. Se ha comprobado que tiene los mismos 100 campos que el Master v1.2 canónico y el v1.3 en revisión de Drive. La única diferencia es la lista de opciones de DF002, que pasa al CRM.

## Criterio de salida de F0

| Criterio | Estado |
|---|---|
| Decisiones de campos validadas por el propietario | ✅ Visto bueno |
| Contraste con el Master de Drive (v1.2 canónico, v1.3 en revisión) | ✅ Mismos 100 campos; solo cambia DF002, que va al CRM |
| Contrato publicado | ✅ `aunea-diagnostic.schema.json` |
| Los 3 casos UAT3 validan | ✅ 3/3, con las pérdidas informadas campo a campo |

## Hallazgos al validar con los casos reales

1. **DF052 corregido: pasa de FUSIONAR a QUITAR.** Usa la lista de tipos de control (conciliación, aprobación, registro), no la de calidad de datos. Las versiones incorrectas se registran en DF055 (`OUTDATED`/`DUPLICATE`) y los controles existentes en cada riesgo (DF072).
2. **El tiempo de una fricción tiene tres modos, no dos.** `INCLUDED` (ya está en el paso), `BREAKDOWN` (explica parte del retrabajo) y `ADDITIONAL` (trabajo no registrado), siempre ligado a un paso. Es lo que evita contar dos veces el mismo tiempo.
3. **Los 3 casos incumplen el propio Master.** Traen 4 objetivos de sesión (DF008) y 4 criterios de éxito (DF009), cuando el Master permite 3. El software actual nunca lo comprobó. El contrato aplica el límite; el traductor conserva los 3 primeros e informa del descartado.
4. **Los casos usan una tarifa horaria única** en lugar de una por rol. El contrato lo admite de forma explícita (`role: "ALL_ROLES"`), sin inventar tarifas por rol.
5. **Los casos no declaran el tipo de evidencia de las fricciones.** El traductor las marca como `EV02` (declarado por el cliente), y así queda indicado en el código.

## Lo que se ha añadido al Master

- Tipo de restricción **`MUST_KEEP`** ("Debe mantenerse"), para absorber DF087.
- `Risk.controls_present` y `Risk.reversibility`: el motor de riesgo actual ya los usa (`RiskInput`) y no estaban modelados por riesgo.
- `Friction.time_accounting` como objeto (modo + paso).
