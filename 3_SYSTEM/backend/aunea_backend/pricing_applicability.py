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


def hour_uplift_pct(levels: Iterable[dict[str, Any]], i: str | None) -> float:
    """El recargo sobre las horas que el catalogo asigna a ese grado de IA, en por ciento.

    Decision del propietario del 19/12/2026: el precio del System build es horas x tarifa con un
    recargo por grado de IA (I1 20%, I2 30%, I3 50%). Vive en REF_LEVEL_AI.Hour_Uplift_Pct, no en
    una lista aqui: dar de alta otro grado de IA no obliga a tocar el motor. Un grado sin recargo
    declarado no lleva recargo, no se inventa uno.
    """
    if not i:
        return 0.0
    for r in levels:
        if str(r.get("AI_Level_ID")) == str(i):
            try:
                return float(r.get("Hour_Uplift_Pct") or 0)
            except (TypeError, ValueError):
                return 0.0
    return 0.0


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

    def __init__(self, options: Iterable[dict[str, Any]], levels: Iterable[dict[str, Any]] = ()):
        self.options = list(options)
        self.levels = list(levels)

    def option_id(self, n: str | None, i: str | None) -> str | None:
        return option_id(self.options, n, i)

    def hour_uplift_pct(self, i: str | None) -> float:
        return hour_uplift_pct(self.levels, i)

    def unavailable_note(self, n: str | None, i: str | None) -> str | None:
        return unavailable_option_note(self.options, n, i)
# [AUNEA-BE-PRICING-APPLICABILITY-802] END
