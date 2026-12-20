# [AUNEA-BE-DELIVERABLES-PDF-010] START — Real PDF deliverable export
# PURPOSE: Render a downloadable, AUNEA-branded PDF file (application/pdf) from an already-computed
#   DiagnosticOutput + selected ScenarioResult. Client-visible pages never expose internal IDs/codes;
#   an internal trace appendix is explicit opt-in only. Never recalculates engine results.
# SOURCE: DEC-041; DeliverablesEngine content structure; REF_PAIN/REF_ACTION/REF_LEVEL_FUNC/
#   REF_LEVEL_AI/REF_PRODUCT/REF_PRODUCT_OPTION for governed business labels.
# INPUTS: DiagnosticOutput, optional DeliverableRequest.
# OUTPUTS: PDF file bytes.
# SIDE_EFFECTS: none (pure rendering, no engine calls, no state writes).
# CHANGE_RISK: HIGH.
from __future__ import annotations
from io import BytesIO
from xml.sax.saxutils import escape as xml_escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, HRFlowable,
)

from .models import DiagnosticOutput, ScenarioResult
from .deliverable_models import DeliverableRequest
from .deliverables import DeliverablesEngine
from .registry import table as registry_table
from .pdf_export_format import (  # noqa: F401  reexportado
    CHARCOAL,
    CLIENT_SAFE_MISSING,
    GOLD,
    MUTED,
    PEARL,
    WARM_WHITE,
    _ES_LABELS,
    _es,
    _fmt_eur,
    _fmt_hours,
    _lookup_name,
    _pain_name,
    _product_name,
    _product_option_name,
    _safe,
    _selected_scenario,
    _status_value,
)
from .pdf_export_document import PDFExporter  # noqa: F401  reexportado

# [AUNEA-BE-DELIVERABLES-PDF-010] END
