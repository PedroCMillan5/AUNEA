# [AUNEA-BE-INTERNAL-AI-REVIEW-SCHEMA-874] START — Protocolo, límites, esquema e instrucciones de la revisión cruzada PG11.
from __future__ import annotations



# Technical protocol version only, not a business schema or canonical data field.
# Frontend refuses a stale reviewer before requesting costly local inference.
PG11_REVIEW_PROTOCOL = "PG11_REVIEW_20261111_5"

MAX_REVIEW_BYTES = 11000
MAX_REVIEW_INPUT_TOKENS = 4000
# Independent output budget; does not expand context sent to the model.
MAX_REVIEW_OUTPUT_TOKENS = 1536
MAX_REVIEW_ISSUES_PER_BATCH = 8
MAX_REVIEW_SUMMARY_CHARS = 240
MAX_REVIEW_ISSUE_CHARS = 200

_REVIEW_SCHEMA = {
    "type":"object","additionalProperties":False,
    "properties":{
        "summary":{"type":"string","maxLength":MAX_REVIEW_SUMMARY_CHARS},
        "issues":{"type":"array","maxItems":MAX_REVIEW_ISSUES_PER_BATCH,"items":{
            "type":"object","additionalProperties":False,
            "properties":{"step_id":{"type":"string"},"issue":{"type":"string","maxLength":MAX_REVIEW_ISSUE_CHARS},
                          "category":{"type":"string","enum":["BLOCKING","WARNING","PENDING"]},
                          "evidence":{"type":"string","maxLength":200},
                          "action":{"type":"string","maxLength":200}},
            "required":["step_id","issue","category","evidence","action"],
        }},
    },"required":["summary","issues"],
}
_REVIEW_INSTRUCTIONS = (
    "Eres revisor de DISEÑO TO-BE DRAFT. Devuelve SOLO el JSON del esquema. "
    "Evalua la CALIDAD DEL REDISEÑO, no repitas una auditoria de la realidad del cliente. "
    "En un escenario QA/sintetico, las fricciones y cifras declaradas son premisas "
    "de prueba; son validas para evaluar coherencia logica, NO hechos de una empresa real. "
    "Una sola advertencia global sobre el origen QA es suficiente y solo si es material. "
    "Prioridad 1: contradicciones entre transformation y accion, especialmente "
    "'Se mantiene' con una medida nueva; identifica el ID exacto. "
    "Prioridad 2: comprueba si la accion ataca la friccion indicada o solo un sintoma: "
    "verificar errores no resuelve necesariamente la reintroduccion duplicada de datos. "
    "Prioridad 3: busca recomendaciones repetidas que deberian repartirse entre pasos, "
    "decisiones sin ruta clara, excepciones y responsabilidades ausentes. "
    "Prioridad 4: comprueba que el resultado es una HIPOTESIS cualitativa viable, "
    "no un ahorro medido ni una integracion o capacidad del ERP inventada. "
    "Utiliza SOLO process_flow.explicit_routes como conexiones confirmadas; "
    "no inventes enlaces a partir del orden visual. "
    "No declares ausencia de controles si existe contenido en controls_risk o human_supervision; "
    "si es insuficiente especifica exactamente la laguna. "
    "No trates la falta de medicion real por si sola como defecto de la propuesta sintetica. "
    "Los campos frictions.frequency, active_time_loss y evidence_type son datos del AS-IS: "
    "EV01 indica medido, EV02 declarado, EV03 estimación y EV04 hipótesis. "
    "No llames hipotético a un dato declarado por el cliente; no lo conviertas tampoco en medido. "
    "Si el AS-IS ya contiene outputs RECORD, distingue actualización del registro actual y creación de otro. "
    "Las limitaciones escritas por IA NO acreditan que Email/ERP carezcan de funciones. "
    "Nunca obligues a transformar una actividad sin fundamento. "
    "Cada observacion debe describir un defecto especifico del diseño y citar "
    "un step_id EXACTO del lote; GLOBAL solo para problemas transversales. "
    "Si no hay defectos, issues=[]. No inventes cifras ni nuevos datos. "
    "Resumen <=240 caracteres, maximo 8 observaciones por lote, cada una <=200 caracteres. "
    "category: BLOCKING para contradicción, beneficio inventado o fuente insuficiente; "
    "Duplicidades funcionales injustificadas también son BLOCKING. WARNING para viabilidad o dependencia; PENDING para información por confirmar. "
    "evidence cita el dato concreto que motiva el defecto; action indica cómo resolverlo. "
    "Sin repeticiones ni preambulos. La revision no es aprobacion para cliente."
)
# [AUNEA-BE-INTERNAL-AI-REVIEW-SCHEMA-874] END
