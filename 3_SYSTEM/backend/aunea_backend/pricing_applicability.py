# [AUNEA-BE-PRICING-APPLICABILITY-802] START — Que grado de IA contempla el catalogo a cada nivel.
# PURPOSE: REF_PRODUCT_OPTION dice de que nivel funcional en adelante se ofrece cada nivel de IA
#          (asistida desde N2, agente y multiagente desde N3). El motor buscaba la fila y devolvia
#          None para una combinacion inexistente sin que nadie lo comprobara: la cotizacion salia
#          igual, con la base del nivel, como si ese producto existiera. Aqui vive esa lectura, para
#          que engines.py no siga creciendo y para que haya un solo sitio que la responda.
# SOURCE: REF_PRODUCT_OPTION (Product_ID, Functional_Level_ID, AI_Level_ID, Product_Option_ID).
# INPUTS: las filas del catalogo tal y como las carga el registro.
# OUTPUTS: el identificador de la opcion, los niveles ofrecidos, y el motivo cuando no hay fila.
# SIDE_EFFECTS: ninguno. CHANGE_RISK: MEDIUM (decide si una cotizacion sale bloqueada).
from __future__ import annotations

from typing import Any, Iterable

PRODUCT = "PROD-S-GEN"


def option_id(options: Iterable[dict[str, Any]], n: str | None, i: str | None) -> str | None:
    for r in options:
        if r.get("Product_ID") == PRODUCT and r.get("Functional_Level_ID") == n and r.get("AI_Level_ID") == i:
            return str(r.get("Product_Option_ID"))
    return None


def ai_levels_for(options: Iterable[dict[str, Any]], n: str | None) -> list[str]:
    return sorted({
        str(r.get("AI_Level_ID"))
        for r in options
        if r.get("Product_ID") == PRODUCT and r.get("Functional_Level_ID") == n and r.get("AI_Level_ID")
    })


EXPLICIT_AI_HOURS = "BASE_PLUS_EXPLICIT_AI_SCOPE"


def bills_explicit_ai_hours(options: Iterable[dict[str, Any]], n: str | None, i: str | None) -> bool:
    """Si ese grado de IA se cotiza como base del nivel mas las horas de IA declaradas.

    Lo dice el catalogo en Pricing_Status, no una lista en el codigo: el motor tenia escrito
    {"I1","I3"} a mano, de modo que dar de alta otro grado de IA obligaba a editarlo tambien.
    """
    rows = [r for r in options if r.get("Product_ID") == PRODUCT and r.get("AI_Level_ID") == i]
    if not i or not rows:
        return False
    exact = [r for r in rows if r.get("Functional_Level_ID") == n]
    # Sin nivel funcional, o con uno que el catalogo no contempla, decide el grado de IA: el
    # catalogo no mezcla los dos modos de precio dentro de un mismo grado.
    return any(str(r.get("Pricing_Status")) == EXPLICIT_AI_HOURS for r in (exact or rows))


def unavailable_option_note(options: Iterable[dict[str, Any]], n: str | None, i: str | None) -> str | None:
    """El motivo por el que esa combinacion no puede cotizarse, o None si si existe."""
    rows = list(options)
    if not n or not i or option_id(rows, n, i):
        return None
    offered = ai_levels_for(rows, n)
    return (
        f"{n} with {i} is not a catalogue option: "
        + (f"{n} only offers {', '.join(offered)}." if offered else f"{n} offers no AI level.")
    )


class Applicability:
    """Las preguntas de aplicabilidad sobre un catalogo ya cargado.

    El motor la construye una vez y pregunta; asi engines.py no repite la lectura de la tabla ni
    lleva escrito a mano que grados de IA facturan horas.
    """

    def __init__(self, options: Iterable[dict[str, Any]]):
        self.options = list(options)

    def option_id(self, n: str | None, i: str | None) -> str | None:
        return option_id(self.options, n, i)

    def bills_ai_hours(self, n: str | None, i: str | None) -> bool:
        return bills_explicit_ai_hours(self.options, n, i)

    def unavailable_note(self, n: str | None, i: str | None) -> str | None:
        return unavailable_option_note(self.options, n, i)
# [AUNEA-BE-PRICING-APPLICABILITY-802] END
