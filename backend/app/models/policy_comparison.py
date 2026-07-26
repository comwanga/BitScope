from __future__ import annotations

from enum import StrEnum
from typing import Literal

from pydantic import Field, JsonValue, model_validator

from app.models.scenario import Identifier, StrictScenarioModel


class PolicyMetricCertainty(StrEnum):
    EXACT = "exact"
    DERIVED = "derived"
    ESTIMATED = "estimated"
    UNKNOWN = "unknown"
    UNSUPPORTED = "unsupported"


class PolicyMetric(StrictScenarioModel):
    metric_id: Identifier
    label: str = Field(min_length=1, max_length=120)
    certainty: PolicyMetricCertainty
    value: JsonValue | None = None
    unit: str | None = Field(default=None, min_length=1, max_length=32)
    explanation: str = Field(min_length=1, max_length=1_000)

    @model_validator(mode="after")
    def certainty_controls_value(self) -> PolicyMetric:
        unavailable = self.certainty in {
            PolicyMetricCertainty.UNKNOWN,
            PolicyMetricCertainty.UNSUPPORTED,
        }
        if unavailable and self.value is not None:
            raise ValueError("Unknown and unsupported policy metrics cannot contain invented values.")
        if not unavailable and self.value is None:
            raise ValueError("Exact, derived, and estimated policy metrics must contain a value.")
        return self


class PolicyScenarioLink(StrictScenarioModel):
    scenario_id: Identifier
    label: str = Field(min_length=1, max_length=120)
    href: str = Field(min_length=1, max_length=256, pattern=r"^/scenarios(?:[/?#].*)?$")


class PolicyBranchEstimate(StrictScenarioModel):
    branch_id: Identifier
    label: str = Field(min_length=1, max_length=120)
    required_signatures: int = Field(ge=1, le=15)
    eligible_signers: int = Field(ge=1, le=15)
    relative_delay_blocks: int | None = Field(default=None, ge=1, le=65_535)
    absolute_delay: Literal[None] = None
    script_size_bytes: int = Field(ge=1, le=10_000)
    estimated_witness_bytes: int = Field(ge=1, le=100_000)
    estimated_transaction_weight_wu: int = Field(ge=1, le=400_000)
    estimated_transaction_vbytes: int = Field(ge=1, le=100_000)
    estimated_fee_sats: int = Field(ge=1)
    estimate_basis: str = Field(min_length=1, max_length=1_000)


class PolicyComparisonEntry(StrictScenarioModel):
    policy_id: Identifier
    title: str = Field(min_length=1, max_length=120)
    summary: str = Field(min_length=1, max_length=1_000)
    metrics: list[PolicyMetric] = Field(min_length=1, max_length=32)
    branches: list[PolicyBranchEstimate] = Field(min_length=1, max_length=16)
    scenario_links: list[PolicyScenarioLink] = Field(min_length=1, max_length=16)


class PolicyCatalogItem(StrictScenarioModel):
    policy_id: Identifier
    title: str = Field(min_length=1, max_length=120)
    summary: str = Field(min_length=1, max_length=1_000)


class PolicyCatalogResponse(StrictScenarioModel):
    policies: list[PolicyCatalogItem] = Field(min_length=2, max_length=32)
    default_left_policy_id: Identifier
    default_right_policy_id: Identifier


class PolicyComparisonResponse(StrictScenarioModel):
    schema_version: Literal[1] = 1
    selected_fee_rate_sat_vb: str = Field(pattern=r"^[0-9]+(?:\.[0-9]{1,3})?$")
    fee_rate_source: Literal["user_selected"] = "user_selected"
    market_fee_estimate: PolicyMetric
    transaction_template: str = Field(min_length=1, max_length=1_000)
    metric_order: list[Identifier] = Field(min_length=1, max_length=32)
    policies: list[PolicyComparisonEntry] = Field(min_length=2, max_length=2)
    warnings: list[str] = Field(min_length=1, max_length=16)
