from __future__ import annotations

from typing import Literal
from uuid import UUID

from pydantic import Field

from app.models.lab import LabSession
from app.models.scenario import Identifier, ScenarioRun, ScenarioRunState, StrictScenarioModel
from app.models.scenario_api import ScenarioCatalogEntry, ScenarioDetailResponse


class ReviewerWalkthroughStep(StrictScenarioModel):
    ordinal: int = Field(ge=1, le=20)
    step_id: Identifier
    title: str = Field(min_length=1, max_length=120)
    explanation: str = Field(min_length=1, max_length=1_000)
    evidence_source: str = Field(min_length=1, max_length=256)


class ReviewerDemoDefinition(StrictScenarioModel):
    schema_version: Literal[1] = 1
    default_scenario_id: Literal["community-treasury-recovery"] = "community-treasury-recovery"
    fallback_scenario_id: Literal["transaction-lifecycle"] = "transaction-lifecycle"
    scenarios: list[ScenarioCatalogEntry] = Field(min_length=2, max_length=2)
    prerequisites: list[str] = Field(min_length=1, max_length=16)
    walkthrough: list[ReviewerWalkthroughStep] = Field(min_length=12, max_length=12)
    limitations: list[str] = Field(min_length=1, max_length=16)


class ReviewerDemoStartRequest(StrictScenarioModel):
    scenario_id: Identifier = "community-treasury-recovery"


class ReviewerDemoMutationRequest(StrictScenarioModel):
    lab_session_id: str = Field(min_length=8, max_length=128, pattern=r"^[a-zA-Z0-9_-]+$")
    expected_revision: int = Field(ge=0)
    replacement_scenario_id: Identifier | None = None


class ReviewerDemoRun(StrictScenarioModel):
    definition: ScenarioDetailResponse
    lab: LabSession
    run: ScenarioRun
    proof_bundle_url: str = Field(min_length=1, max_length=512)
    report_url: str = Field(min_length=1, max_length=512)
    lifecycle_url: str = Field(min_length=1, max_length=512)
    can_advance: bool
    can_export: bool
    can_reset: Literal[True] = True


class ReviewerDemoResetResponse(StrictScenarioModel):
    previous_run_id: UUID
    previous_final_state: ScenarioRunState
    interrupted_run_recovered: bool
    replacement: ReviewerDemoRun
