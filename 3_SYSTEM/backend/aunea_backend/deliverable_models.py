# [AUNEA-BE-DELIVERABLES-MODEL-010] START — Deliverable data contract
# PURPOSE: Pydantic models for deliverable generation requests/artifacts/packs (client-facing PPT/report/proposal outputs derived from a selected ScenarioResult).
# SOURCE: DEC-034; DEC-041; L8 Client Experience & Deliverables.
# INPUTS: n/a (type definitions).
# OUTPUTS: n/a (type definitions).
# SIDE_EFFECTS: none.
# CHANGE_RISK: HIGH.
from __future__ import annotations
from typing import Literal
from pydantic import BaseModel, Field, StrictBool
from .models import ScenarioResult, QuoteStatus

class DeliverableRequest(BaseModel):
    selected_scenario: ScenarioResult | None = None
    client_name: str | None = None
    process_name: str | None = None
    next_step: str | None = None
    # Client-facing deliverables are clean by default. Internal trace is explicit opt-in only.
    include_internal_appendix: bool = False
    # DEC-041/055: approval references from the internal consultant console.
    review_id: str | None = Field(default=None, min_length=1, max_length=160)
    review_version: int | None = Field(default=None, ge=1)
    source_digest: str | None = Field(default=None, pattern=r"^[a-f0-9]{64}$")
    projection_digest: str | None = Field(default=None, pattern=r"^[a-f0-9]{64}$")
    snapshot_version: int | None = Field(default=None, ge=1)
    tobe_version: int | None = Field(default=None, ge=1)
    include_price: StrictBool = False

    def price_authorized(self, scenario: ScenarioResult) -> bool:
        return bool(self.include_price and self.review_id and self.snapshot_version
                    and self.tobe_version and self.selected_scenario == scenario
                    and scenario.status != "BLOCKED" and scenario.quote.status == QuoteStatus.READY)

class DeliverableArtifact(BaseModel):
    name: str
    media_type: str
    content: str

class DeliverablePack(BaseModel):
    pack_id: str
    engagement_id: str
    selected_scenario_id: str
    status: Literal["DRAFT","READY","BLOCKED_MISSING_SELECTED_SCENARIO","BLOCKED_MISSING_QUOTE","BLOCKED_SCENARIO_NOT_SELECTABLE"]
    rule_bundle_version: str
    created_at: str
    issues: list[str] = Field(default_factory=list)
    artifacts: list[DeliverableArtifact] = Field(default_factory=list)
# [AUNEA-BE-DELIVERABLES-MODEL-010] END
