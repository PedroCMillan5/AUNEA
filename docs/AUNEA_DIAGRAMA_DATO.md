# AUNEA Internal · El camino del dato

> Generado por `tools/aunea-diagramas.cjs` el 2026-12-11. No se edita a mano: se vuelve a pasar el guión.

De dónde sale cada dato, qué lo transforma, en qué se convierte y quién lo lee.

## La cadena completa

```mermaid
flowchart TD
  campos["Campos de la sesión<br/>100 canónicos"]
  contrato["Contrato de entradas<br/>55 entradas gobernadas"]
  campos --> contrato
  M0["PainEngine<br/>20 entradas · 4 críticas"]
  contrato --> M0
  M1["EconomicsEngine<br/>10 entradas · 3 críticas"]
  contrato --> M1
  M2["RecommendationEngine<br/>14 entradas · 7 críticas"]
  contrato --> M2
  M3["RiskEngine<br/>7 entradas · 6 críticas"]
  contrato --> M3
  M4["Governance<br/>4 entradas · 3 críticas"]
  contrato --> M4
  diag["Diagnóstico"]
  M0 --> diag
  M1 --> diag
  M2 --> diag
  M3 --> diag
  M4 --> diag
  esc["Escenarios<br/>sin IA · asistida · con agente"]
  quote["Cotización"]
  rev["Revisión humana<br/>la única firma que autoriza enseñarlo"]
  cli["Proyección cliente<br/>Modo Resultados"]
  prj["Proyecto<br/>horas y resultados reales"]
  diag --> esc --> quote --> rev --> cli
  rev --> prj
  style campos fill:#E8EDE9
  style contrato fill:#E8EDE9
  style diag fill:#0F3B2E,color:#fff
  style rev fill:#0F3B2E,color:#fff
  style cli fill:#0F3B2E,color:#fff
  style M1 fill:#8C2F2F,color:#fff
```

## La caja roja: EconomicsEngine

Medida en los tres expedientes de prueba: las 10 entradas de economía salen cubiertas, cero
huecos, estado «completo» — y horas activas, espera, valor de capacidad y pérdida directa
salen **a cero**.

La comprobación de cobertura mira si **el campo origen existe**, no si lleva una medición que
el motor pueda usar. Los tiempos están en los campos del paso, que existen; pero el motor de
economía tiene prohibido por canon leer tiempos de paso y sólo suma las filas de economía
declaradas, de las que no hay ninguna de tiempo. Las dos mitades son correctas por separado y
nadie las reconcilia.

Traza dato a dato: `docs/audit/AUNEA_CONTRATO_DATOS_TRAZA_20261211.json`.

## Qué entrada alimenta a qué motor

### PainEngine · 20 entradas (4 críticas)

| Entrada | Qué es | Campos origen |
|---|---|---|
| `IN-P-01` | process_scope | DF012, DF013, DF014, DF015 |
| `IN-P-02` | case_volume | DF021, DF022, DF023, DF024, DF030 |
| `IN-P-03` | process_steps | DF031, DF032, DF033, DF042 |
| `IN-P-04` | active_time | DF037, DF062, DF078 |
| `IN-P-05` | wait_time | DF038, DF026 |
| `IN-P-06` | rework | DF028, DF039, DF040, DF060, DF079 |
| `IN-P-07` | manual_actions | DF044, DF051, DF053 |
| `IN-P-08` | fragmented_intake | DF050, DF056, DIAG_PAIN_QUESTION:P01 |
| `IN-P-09` | missing_information | DF035, DF055, DF056, DIAG_PAIN_QUESTION:P02 |
| `IN-P-10` | duplicate_entry | DF051, DF054, DIAG_PAIN_QUESTION:P03 |
| `IN-P-11` | ownership_handoff | DF016, DF033, DF042, DF056, DIAG_PAIN_QUESTION:P04 |
| `IN-P-12` | routing_logic | DF041, DF067, DF056, DIAG_PAIN_QUESTION:P05 |
| `IN-P-13` | sla_deadline | DF025, DF026, DF056, DIAG_PAIN_QUESTION:P06 |
| `IN-P-14` | approval | DF032, DF041, DF067, DF075, DIAG_PAIN_QUESTION:P07 |
| `IN-P-15` | version_control | DF049, DF052, DIAG_PAIN_QUESTION:P08 |
| `IN-P-16` | visibility_reporting | DF027, DF053, DF081, DIAG_PAIN_QUESTION:P09, DIAG_PAIN_QUESTION:P14 |
| `IN-P-17` | data_quality | DF055, DF040, DIAG_PAIN_QUESTION:P13 |
| `IN-P-18` | tool_fragmentation | DF034, DF046, DF054, DIAG_PAIN_QUESTION:P15 |
| `IN-P-19` | exceptions | DF043, DF066, DIAG_PAIN_QUESTION:P16 |
| `IN-P-20` | knowledge_dependency | DF019, DF035, DF049, DIAG_PAIN_QUESTION:P20 |

### EconomicsEngine · 10 entradas (3 críticas)

| Entrada | Qué es | Campos origen |
|---|---|---|
| `IN-E-01` | annual_case_volume | DF021, DF022, DF023, DF024 |
| `IN-E-02` | active_minutes | DF037, DF062, DF078, DF079, DF080, DF081 |
| `IN-E-03` | occurrence_count | DF028, DF040, DF060 |
| `IN-E-04` | waiting_hours | DF038, DF026 |
| `IN-E-05` | capacity_rate | DF076, DF077 |
| `IN-E-06` | direct_loss | DF063, DF082 |
| `IN-E-07` | tool_spend | DF083, DF046 |
| `IN-E-08` | revenue_impact | DF084 |
| `IN-E-09` | economic_confidence | DF085, DF094, DF095 |
| `IN-E-10` | dedup_scope | DF031, DF033, DF059, DF056 |

### RecommendationEngine · 14 entradas (7 críticas)

| Entrada | Qué es | Campos origen |
|---|---|---|
| `IN-R-01` | confirmed_pains | DF056, DF058, DF059, DF093 |
| `IN-R-02` | existing_tools | DF034, DF046, DF054, DF089 |
| `IN-R-03` | desired_outcome | DF086, DF009 |
| `IN-R-04` | must_keep | DF087, DF010 |
| `IN-R-05` | must_not_automate | DF088, DF075 |
| `IN-R-06` | platform_constraints | DF089, DF090, DF010 |
| `IN-R-07` | change_constraints | DF091, DF017 |
| `IN-R-08` | budget_context | DF092, DF010 |
| `IN-R-09` | deterministic_rules | DF041, DF042, DF067 |
| `IN-R-10` | exception_complexity | DF043, DF066 |
| `IN-R-11` | management_visibility_need | DF027, DF053, DF081, DF086 |
| `IN-R-12` | unstructured_interpretation_need | DF035, DF049, DF050, DF086 |
| `IN-R-13` | bounded_action_space | DF041, DF043, DF074, DF075, DF088 |
| `IN-R-14` | human_oversight | DF075, DF088 |

### RiskEngine · 7 entradas (6 críticas)

| Entrada | Qué es | Campos origen |
|---|---|---|
| `IN-K-01` | process_criticality | DF018, DF064 |
| `IN-K-02` | risk_description_category | DF068, DF069 |
| `IN-K-03` | likelihood_impact | DF070, DF071 |
| `IN-K-04` | current_controls | DF072, DF075 |
| `IN-K-05` | sensitive_data | DF073, DF090 |
| `IN-K-06` | irreversibility | DF074 |
| `IN-K-07` | human_approval_required | DF075, DF088 |

### Governance · 4 entradas (3 críticas)

| Entrada | Qué es | Campos origen |
|---|---|---|
| `IN-G-01` | summary_confirmed | DF093 |
| `IN-G-02` | missing_information | DF094 |
| `IN-G-03` | evidence_to_request | DF095 |
| `IN-G-04` | priority_pains | DF096 |

## Lo que el motor sabe hacer y la interfaz no ofrece

**17 de 35** capacidades no tienen ninguna puerta en la interfaz.

```mermaid
flowchart LR
  motor["Motor<br/>35 capacidades"]
  conP["Con puerta<br/>18"]
  sinP["SIN puerta<br/>17"]
  motor --> conP
  motor --> sinP
  style sinP fill:#8C2F2F,color:#fff
```

| Método | Capacidad |
|---|---|
| POST | `/v1/internal-ai/tobe-global-plan` |
| POST | `/v1/internal-ai/tobe-global` |
| GET | `/registry/status` |
| POST | `/v1/uat/run` |
| PUT | `/v1/engagements/{engagement_id}` |
| GET | `/v1/engagements/{engagement_id}` |
| POST | `/v1/diagnostic/interventions/review` |
| POST | `/v1/diagnostic/interventions/reconcile-review` |
| POST | `/v1/engagements/{engagement_id}/diagnose` |
| GET | `/v1/engagements/{engagement_id}/diagnostic/latest` |
| GET | `/v1/audit/runs` |
| POST | `/v1/deliverables/generate` |
| POST | `/v1/engagements/{engagement_id}/deliverables/generate` |
| POST | `/v1/engagements/{engagement_id}/deliverables/pdf` |
| POST | `/v1/engagements/{engagement_id}/solution-specifications/generate` |
| POST | `/v1/system-builder/plan` |
| POST | `/v1/system-builder/package` |

## Dónde mirar

- El proceso: `docs/AUNEA_DIAGRAMA_PROCESO.md`.
- Las funciones: `docs/AUNEA_FUNCIONES.md`.
