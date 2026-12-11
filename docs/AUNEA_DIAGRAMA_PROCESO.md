# AUNEA Internal · El proceso, en un dibujo

> Generado por `tools/aunea-diagramas.cjs` el 2026-12-11. No se edita a mano: se vuelve a pasar el guión.

## El recorrido completo

Seis estados, lineales, sólo hacia delante y de uno en uno.

```mermaid
flowchart TD
  E0["1 · Preparación"]
  E1["2 · Sesión 1"]
  E2["3 · Trabajo interno"]
  E3["4 · Listo para resultados"]
  E4["5 · Sesión 2"]
  E5["6 · Cerrado"]
  E0 -->|"la primera captura de la sesión (4 caminos, ver tabla)"| E1
  E1 -->|"snapshot confirmado en PG09"| E2
  E2 -->|"resultados revisados y aprobados por el consultor"| E3
  E3 -->|"apertura de Modo Resultados"| E4
  E4 -->|"decisión de implementación"| E5
  E1 -.->|"avance manual desde Estudios, sin sellar"| E2
  style E0 fill:#0F3B2E,color:#fff
  style E1 fill:#0F3B2E,color:#fff
  style E2 fill:#0F3B2E,color:#fff
  style E3 fill:#0F3B2E,color:#fff
  style E4 fill:#0F3B2E,color:#fff
  style E5 fill:#0F3B2E,color:#fff
```

### Quién mueve cada estado, con el fichero y la línea

| Estado destino | Motivo que escribe el código | Dónde |
|---|---|---|
| Sesión 1 | captura vinculada a paso | `core/state.js:223` |
| Sesión 1 | primera captura de la sesión | `core/state.js:240` |
| Sesión 1 | apertura de la primera sesión | `core/state.js:467` |
| Sesión 1 | apertura de la primera sesión | `core/state.js:689` |
| Sesión 1 | captura de proceso | `domain/process.js:407` |
| Sesión 1 | captura de proceso | `domain/process.js:567` |
| Sesión 1 | captura de proceso | `domain/process.js:585` |
| Trabajo interno | snapshot confirmado en PG09 | `domain/engagement.js:167` |
| Listo para resultados | resultados revisados y aprobados por el consultor | `domain/output-review.js:33` |
| Sesión 2 | apertura de Modo Resultados | `pages/session-display.js:351` |
| Cerrado | decisión de implementación | `domain/project.js:26` |

Los valores antiguos se traducen a uno de los seis al leerlos: lo guardado siempre es uno de los seis.

## Las pantallas, por rail

```mermaid
flowchart LR
  subgraph CRM_NAV["CRM"]
    direction TB
    R0["Empresas"]
    R1["Contactos"]
    R2["Interacciones"]
    R3["Oportunidades"]
    R4["Estudios"]
    R5["Proyectos"]
  end
  subgraph SESSION_CONTEXT_NAV["Diagnóstico 90 min"]
    direction TB
    R6["Mapa AS-IS"]
    R7["Pasos"]
    R8["Fricciones"]
    R9["Riesgos"]
    R10["Impacto"]
  end
  subgraph INTERNAL_WORK_NAV["Trabajo interno"]
    direction TB
    R11["Diagnóstico 90 min"]
    R12["Diagnóstico"]
    R13["TO-BE"]
    R14["AS-IS vs TO-BE"]
    R15["Escenarios"]
    R16["Recomendación / pricing"]
    R17["Revisión humana"]
    R18["Cotización / entregables"]
    R19["Modo Resultados"]
    R20["Decisión e implementación"]
  end
  subgraph SYSTEM_NAV["Sistema"]
    direction TB
    R21["Configuración"]
  end
```

## Las etapas de la sesión

S01 → S02 → S03 → S04 → S05 → S06 → S07 → S08 → S09, más el bloque de cierre.

## Dónde mirar

- El camino del dato: `docs/AUNEA_DIAGRAMA_DATO.md`.
- Las funciones que se pueden llamar: `docs/AUNEA_FUNCIONES.md`.
