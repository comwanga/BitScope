from decimal import Decimal

import pytest
from pydantic import ValidationError

from app.errors import BitScopeError
from app.models.policy_comparison import PolicyMetric, PolicyMetricCertainty
from app.services.policy_comparison_service import PolicyComparisonService


def test_comparison_calculations_cover_script_witness_weight_and_fee() -> None:
    service = PolicyComparisonService()

    assert service.multisig_script_size(3) == 105
    assert service.treasury_script_size() == 327
    assert service.compact_size_length(252) == 1
    assert service.compact_size_length(253) == 3

    simple_witness = service.estimate_witness_size(script_size_bytes=105, required_signatures=2)
    treasury_immediate_witness = service.estimate_witness_size(
        script_size_bytes=327,
        required_signatures=2,
        selector_payload_sizes=(1,),
    )
    treasury_recovery_witness = service.estimate_witness_size(
        script_size_bytes=327,
        required_signatures=2,
        selector_payload_sizes=(1, 0),
    )

    assert simple_witness == 256
    assert treasury_immediate_witness == 482
    assert treasury_recovery_witness == 483
    assert service.estimate_transaction_weight(simple_witness) == 710
    assert service.estimate_transaction_weight(treasury_immediate_witness) == 936
    assert service.virtual_size(937) == 235
    assert service.estimate_fee_sats(937, Decimal("2.5")) == 588


def test_compare_separates_exact_derived_estimated_and_unknown_values() -> None:
    result = PolicyComparisonService().compare(fee_rate_sat_vb=Decimal("2.5"))

    assert result.fee_rate_source == "user_selected"
    assert result.selected_fee_rate_sat_vb == "2.5"
    assert result.market_fee_estimate.certainty == PolicyMetricCertainty.UNKNOWN
    assert result.market_fee_estimate.value is None
    assert [policy.policy_id for policy in result.policies] == [
        "simple-2-of-3",
        "community-treasury-recovery",
    ]

    simple, treasury = result.policies
    simple_metrics = {metric.metric_id: metric for metric in simple.metrics}
    treasury_metrics = {metric.metric_id: metric for metric in treasury.metrics}
    assert simple_metrics["total_possible_signers"].value == 3
    assert treasury_metrics["total_possible_signers"].value == 9
    assert simple_metrics["script_size"].certainty == PolicyMetricCertainty.DERIVED
    assert simple_metrics["script_size"].value == 105
    assert treasury_metrics["script_size"].value == 327
    assert treasury_metrics["estimated_fee"].certainty == PolicyMetricCertainty.ESTIMATED
    assert treasury_metrics["hardware_wallet_psbt_requirements"].certainty == PolicyMetricCertainty.UNKNOWN
    assert treasury_metrics["hardware_wallet_psbt_requirements"].value is None
    assert [branch.relative_delay_blocks for branch in treasury.branches] == [None, 5, 10]
    assert simple.scenario_links[0].scenario_id == "multisig-psbt"
    assert treasury.scenario_links[0].scenario_id == "community-treasury-recovery"


@pytest.mark.parametrize(
    "certainty",
    [PolicyMetricCertainty.UNKNOWN, PolicyMetricCertainty.UNSUPPORTED],
)
def test_unknown_and_unsupported_metrics_cannot_invent_values(
    certainty: PolicyMetricCertainty,
) -> None:
    with pytest.raises(ValidationError):
        PolicyMetric(
            metric_id="hardware_support",
            label="Hardware support",
            certainty=certainty,
            value="probably",
            explanation="This must fail closed.",
        )


@pytest.mark.parametrize(
    "certainty",
    [PolicyMetricCertainty.EXACT, PolicyMetricCertainty.DERIVED, PolicyMetricCertainty.ESTIMATED],
)
def test_available_metric_classes_require_a_value(certainty: PolicyMetricCertainty) -> None:
    with pytest.raises(ValidationError):
        PolicyMetric(
            metric_id="script_size",
            label="Script size",
            certainty=certainty,
            explanation="Available metrics must carry their reviewed value.",
        )


def test_compare_rejects_unknown_duplicate_or_unsafe_inputs() -> None:
    service = PolicyComparisonService()

    with pytest.raises(BitScopeError) as missing:
        service.compare("missing-policy", service.TREASURY_POLICY_ID)
    assert missing.value.code == "POLICY_COMPARISON_POLICY_NOT_FOUND"

    with pytest.raises(BitScopeError) as duplicate:
        service.compare(service.SIMPLE_POLICY_ID, service.SIMPLE_POLICY_ID)
    assert duplicate.value.code == "POLICY_COMPARISON_REQUIRES_DISTINCT_POLICIES"

    with pytest.raises(BitScopeError) as invalid_rate:
        service.compare(fee_rate_sat_vb=Decimal("0"))
    assert invalid_rate.value.code == "INVALID_POLICY_COMPARISON_FEE_RATE"
