from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal, ROUND_CEILING

from app.errors import BitScopeError
from app.models.policy_comparison import (
    PolicyBranchEstimate,
    PolicyCatalogItem,
    PolicyCatalogResponse,
    PolicyComparisonEntry,
    PolicyComparisonResponse,
    PolicyMetric,
    PolicyMetricCertainty,
    PolicyScenarioLink,
)


@dataclass(frozen=True)
class _BranchSpec:
    branch_id: str
    label: str
    selector_payload_sizes: tuple[int, ...] = ()
    relative_delay_blocks: int | None = None


@dataclass(frozen=True)
class _PolicySpec:
    policy_id: str
    title: str
    summary: str
    total_signers: int
    script_size_bytes: int
    branches: tuple[_BranchSpec, ...]
    scenario_id: str
    scenario_label: str


class PolicyComparisonService:
    """Compare reviewed P2WSH policies without claiming live fee-market knowledge."""

    SIMPLE_POLICY_ID = "simple-2-of-3"
    TREASURY_POLICY_ID = "community-treasury-recovery"
    MAX_SIGNATURE_PAYLOAD_BYTES = 73
    REQUIRED_SIGNATURES = 2
    ELIGIBLE_SIGNERS_PER_BRANCH = 3
    DEFAULT_OUTPUT_SCRIPT_SIZES = (22, 22)
    METRIC_ORDER = (
        "output_type",
        "required_signatures",
        "total_possible_signers",
        "spending_branches",
        "relative_delays",
        "absolute_delays",
        "script_size",
        "estimated_witness_size",
        "estimated_transaction_weight",
        "estimated_fee",
        "recovery_options",
        "failure_conditions",
        "on_chain_distinguishability",
        "privacy_considerations",
        "operational_complexity",
        "hardware_wallet_psbt_requirements",
    )

    def __init__(self) -> None:
        simple_script_size = self.multisig_script_size(self.ELIGIBLE_SIGNERS_PER_BRANCH)
        self._policies = {
            self.SIMPLE_POLICY_ID: _PolicySpec(
                policy_id=self.SIMPLE_POLICY_ID,
                title="Standard 2-of-3 multisig",
                summary="One native-SegWit threshold branch requiring any two of three signers.",
                total_signers=3,
                script_size_bytes=simple_script_size,
                branches=(_BranchSpec("threshold", "Any two of three signers"),),
                scenario_id="multisig-psbt",
                scenario_label="Run the multisig PSBT scenario",
            ),
            self.TREASURY_POLICY_ID: _PolicySpec(
                policy_id=self.TREASURY_POLICY_ID,
                title="Community Treasury Recovery",
                summary="An immediate 2-of-3 operator path plus independent recovery and emergency 2-of-3 paths after relative block delays.",
                total_signers=9,
                script_size_bytes=self.treasury_script_size(),
                branches=(
                    _BranchSpec("immediate", "Immediate operator path", (1,)),
                    _BranchSpec("recovery", "Delayed recovery path", (1, 0), 5),
                    _BranchSpec("emergency", "Delayed emergency path", (0, 0), 10),
                ),
                scenario_id="community-treasury-recovery",
                scenario_label="Run the Community Treasury Recovery scenario",
            ),
        }

    def catalog(self) -> PolicyCatalogResponse:
        return PolicyCatalogResponse(
            policies=[
                PolicyCatalogItem(policy_id=spec.policy_id, title=spec.title, summary=spec.summary)
                for spec in self._policies.values()
            ],
            default_left_policy_id=self.SIMPLE_POLICY_ID,
            default_right_policy_id=self.TREASURY_POLICY_ID,
        )

    def compare(
        self,
        left_policy_id: str = SIMPLE_POLICY_ID,
        right_policy_id: str = TREASURY_POLICY_ID,
        fee_rate_sat_vb: Decimal = Decimal("2"),
    ) -> PolicyComparisonResponse:
        if left_policy_id == right_policy_id:
            raise BitScopeError(
                code="POLICY_COMPARISON_REQUIRES_DISTINCT_POLICIES",
                message="Choose two different policies to compare.",
                status_code=400,
            )
        if fee_rate_sat_vb < Decimal("0.1") or fee_rate_sat_vb > Decimal("10000"):
            raise BitScopeError(
                code="INVALID_POLICY_COMPARISON_FEE_RATE",
                message="Choose a fee rate from 0.1 through 10000 sat/vB.",
                status_code=400,
            )

        left = self._require_policy(left_policy_id)
        right = self._require_policy(right_policy_id)
        normalized_rate = fee_rate_sat_vb.quantize(Decimal("0.001")).normalize()
        return PolicyComparisonResponse(
            selected_fee_rate_sat_vb=format(normalized_rate, "f"),
            market_fee_estimate=PolicyMetric(
                metric_id="regtest_market_fee",
                label="Regtest market fee estimate",
                certainty=PolicyMetricCertainty.UNKNOWN,
                explanation="Regtest has no meaningful fee market. BitScope uses only the learner-selected rate for the calculations below.",
            ),
            transaction_template=(
                "One native-SegWit P2WSH input and two P2WPKH outputs, using maximum-size 73-byte "
                "ECDSA signature payloads. Transaction weight includes marker, flag, and complete witness serialization."
            ),
            metric_order=list(self.METRIC_ORDER),
            policies=[self._entry(left, normalized_rate), self._entry(right, normalized_rate)],
            warnings=[
                "Estimated witness and weight values vary with actual DER signature lengths.",
                "The selected sat/vB rate is a teaching input, not a Bitcoin Core regtest fee-market estimate.",
                "Hardware-wallet compatibility is unknown because it has not been verified by a BitScope scenario.",
            ],
        )

    def _entry(self, spec: _PolicySpec, fee_rate_sat_vb: Decimal) -> PolicyComparisonEntry:
        branches = [self._branch_estimate(spec, branch, fee_rate_sat_vb) for branch in spec.branches]
        witness_values = [branch.estimated_witness_bytes for branch in branches]
        weight_values = [branch.estimated_transaction_weight_wu for branch in branches]
        fee_values = [branch.estimated_fee_sats for branch in branches]
        is_treasury = spec.policy_id == self.TREASURY_POLICY_ID

        metrics = [
            self._metric("output_type", "Output type", PolicyMetricCertainty.EXACT, "P2WSH", "Both reviewed scenarios create native-SegWit v0 P2WSH outputs."),
            self._metric("required_signatures", "Required signatures", PolicyMetricCertainty.EXACT, "2 per branch", "Every available branch uses a 2-of-3 threshold."),
            self._metric("total_possible_signers", "Total possible signers", PolicyMetricCertainty.EXACT, spec.total_signers, "Counts distinct public signer identities across the complete policy."),
            self._metric("spending_branches", "Spending branches", PolicyMetricCertainty.EXACT, len(spec.branches), "Counted directly from the reviewed policy definition."),
            self._metric(
                "relative_delays",
                "Relative delays",
                PolicyMetricCertainty.EXACT,
                [5, 10] if is_treasury else "None",
                "The treasury uses BIP68 block delays; standard multisig has no delayed branch.",
                "blocks" if is_treasury else None,
            ),
            self._metric("absolute_delays", "Absolute delays", PolicyMetricCertainty.EXACT, "None", "Neither reviewed policy uses CLTV or an absolute height/time condition."),
            self._metric("script_size", "Witness script size", PolicyMetricCertainty.DERIVED, spec.script_size_bytes, "Derived from canonical compressed-key multisig and branch opcodes.", "bytes"),
            self._metric("estimated_witness_size", "Estimated witness size", PolicyMetricCertainty.ESTIMATED, self._range(witness_values), "Uses maximum-size signature payloads; actual DER signatures can be shorter.", "bytes"),
            self._metric("estimated_transaction_weight", "Estimated transaction weight", PolicyMetricCertainty.ESTIMATED, self._range(weight_values), "Calculated for the documented one-input, two-output transaction template.", "WU"),
            self._metric("estimated_fee", "Estimated fee at selected rate", PolicyMetricCertainty.ESTIMATED, self._range(fee_values), "The selected fee rate is multiplied by estimated virtual size and rounded up.", "sats"),
            self._metric(
                "recovery_options",
                "Recovery options",
                PolicyMetricCertainty.EXACT,
                "Independent recovery at 5 blocks and emergency at 10 blocks" if is_treasury else "No separate recovery branch",
                "Taken directly from the policy decision tree.",
            ),
            self._metric(
                "failure_conditions",
                "Failure conditions",
                PolicyMetricCertainty.DERIVED,
                ["fewer than two valid signatures", "wrong signer group", "immature relative delay"] if is_treasury else ["fewer than two valid signatures"],
                "Derived from threshold and timelock satisfaction requirements proved by the linked scenarios.",
            ),
            self._metric(
                "on_chain_distinguishability",
                "On-chain distinguishability",
                PolicyMetricCertainty.DERIVED,
                "P2WSH hides the policy until spend; the revealed witness identifies the selected branch" if is_treasury else "P2WSH hides the 2-of-3 script until spend, then reveals it",
                "Derived from native-SegWit P2WSH commitment and witness disclosure semantics.",
            ),
            self._metric(
                "privacy_considerations",
                "Privacy considerations",
                PolicyMetricCertainty.DERIVED,
                "Nine public keys and the chosen branch become visible when spent" if is_treasury else "Three public keys and the 2-of-3 threshold become visible when spent",
                "Describes information disclosed by the witness script and satisfaction, not signer identity off chain.",
            ),
            self._metric(
                "operational_complexity",
                "Operational complexity",
                PolicyMetricCertainty.DERIVED,
                "High: nine isolated signers, three branches, two maturity schedules" if is_treasury else "Moderate: three signers and one signing threshold",
                "Derived from signer coordination, branch count, and delay management.",
            ),
            PolicyMetric(
                metric_id="hardware_wallet_psbt_requirements",
                label="Hardware-wallet or PSBT requirements",
                certainty=PolicyMetricCertainty.UNKNOWN,
                explanation=(
                    "The linked BitScope scenario proves PSBT coordination, but hardware-wallet compatibility "
                    "has not been tested and no device-specific claim is made."
                ),
            ),
        ]
        return PolicyComparisonEntry(
            policy_id=spec.policy_id,
            title=spec.title,
            summary=spec.summary,
            metrics=metrics,
            branches=branches,
            scenario_links=[PolicyScenarioLink(scenario_id=spec.scenario_id, label=spec.scenario_label, href=f"/scenarios?scenario={spec.scenario_id}")],
        )

    def _branch_estimate(self, spec: _PolicySpec, branch: _BranchSpec, fee_rate_sat_vb: Decimal) -> PolicyBranchEstimate:
        witness_size = self.estimate_witness_size(
            script_size_bytes=spec.script_size_bytes,
            required_signatures=self.REQUIRED_SIGNATURES,
            selector_payload_sizes=branch.selector_payload_sizes,
        )
        weight = self.estimate_transaction_weight(witness_size)
        return PolicyBranchEstimate(
            branch_id=branch.branch_id,
            label=branch.label,
            required_signatures=self.REQUIRED_SIGNATURES,
            eligible_signers=self.ELIGIBLE_SIGNERS_PER_BRANCH,
            relative_delay_blocks=branch.relative_delay_blocks,
            script_size_bytes=spec.script_size_bytes,
            estimated_witness_bytes=witness_size,
            estimated_transaction_weight_wu=weight,
            estimated_transaction_vbytes=self.virtual_size(weight),
            estimated_fee_sats=self.estimate_fee_sats(weight, fee_rate_sat_vb),
            estimate_basis="Maximum-size signatures and the comparison response's fixed transaction template.",
        )

    def _require_policy(self, policy_id: str) -> _PolicySpec:
        policy = self._policies.get(policy_id)
        if policy is None:
            raise BitScopeError(
                code="POLICY_COMPARISON_POLICY_NOT_FOUND",
                message="The requested comparison policy is not available.",
                status_code=404,
                details={"policy_id": policy_id},
            )
        return policy

    @classmethod
    def multisig_script_size(cls, total_signers: int) -> int:
        if total_signers < 1 or total_signers > 15:
            raise ValueError("Compressed-key multisig supports one through fifteen signers here.")
        return 1 + total_signers * 34 + 1 + 1

    @classmethod
    def treasury_script_size(cls) -> int:
        multisig_size = cls.multisig_script_size(cls.ELIGIBLE_SIGNERS_PER_BRANCH)
        # outer IF/ELSE/ENDIF + inner IF/ELSE/ENDIF + two OP_n CSV VERIFY guards
        return multisig_size * 3 + 6 + 6

    @classmethod
    def estimate_witness_size(
        cls,
        *,
        script_size_bytes: int,
        required_signatures: int,
        selector_payload_sizes: tuple[int, ...] = (),
    ) -> int:
        item_count = 1 + required_signatures + len(selector_payload_sizes) + 1
        return (
            cls.compact_size_length(item_count)
            + cls.serialized_stack_item_size(0)
            + required_signatures * cls.serialized_stack_item_size(cls.MAX_SIGNATURE_PAYLOAD_BYTES)
            + sum(cls.serialized_stack_item_size(size) for size in selector_payload_sizes)
            + cls.serialized_stack_item_size(script_size_bytes)
        )

    @classmethod
    def estimate_transaction_weight(
        cls,
        witness_size_bytes: int,
        output_script_sizes: tuple[int, ...] = DEFAULT_OUTPUT_SCRIPT_SIZES,
    ) -> int:
        stripped_size = (
            4
            + cls.compact_size_length(1)
            + 36 + cls.compact_size_length(0) + 4
            + cls.compact_size_length(len(output_script_sizes))
            + sum(8 + cls.compact_size_length(size) + size for size in output_script_sizes)
            + 4
        )
        return stripped_size * 4 + 2 + witness_size_bytes

    @staticmethod
    def virtual_size(weight_wu: int) -> int:
        return (weight_wu + 3) // 4

    @classmethod
    def estimate_fee_sats(cls, weight_wu: int, fee_rate_sat_vb: Decimal) -> int:
        fee = Decimal(cls.virtual_size(weight_wu)) * fee_rate_sat_vb
        return int(fee.to_integral_value(rounding=ROUND_CEILING))

    @classmethod
    def serialized_stack_item_size(cls, payload_size: int) -> int:
        return cls.compact_size_length(payload_size) + payload_size

    @staticmethod
    def compact_size_length(value: int) -> int:
        if value < 0:
            raise ValueError("CompactSize values cannot be negative.")
        if value < 253:
            return 1
        if value <= 0xFFFF:
            return 3
        if value <= 0xFFFFFFFF:
            return 5
        return 9

    @staticmethod
    def _range(values: list[int]) -> int | str:
        minimum = min(values)
        maximum = max(values)
        return minimum if minimum == maximum else f"{minimum}-{maximum}"

    @staticmethod
    def _metric(
        metric_id: str,
        label: str,
        certainty: PolicyMetricCertainty,
        value: object,
        explanation: str,
        unit: str | None = None,
    ) -> PolicyMetric:
        return PolicyMetric(
            metric_id=metric_id,
            label=label,
            certainty=certainty,
            value=value,
            unit=unit,
            explanation=explanation,
        )
