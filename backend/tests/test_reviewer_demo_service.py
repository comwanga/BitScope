from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings, get_settings
from app.main import create_app
from app.models.scenario import CleanupStatus, ScenarioRunState
from app.routes.reviewer import get_reviewer_demo_service
from app.services.evidence_service import EvidenceService
from app.services.lab_session_service import LabSessionService
from app.services.lab_session_store import LabSessionStore
from app.services.reviewer_demo_service import ReviewerDemoService
from app.services.scenario_artifact_store import ScenarioArtifactStore
from app.services.scenario_catalog import DEFAULT_SCENARIO_CATALOG
from app.services.scenario_run_store import ScenarioRunStore
from app.services.scenario_service import ScenarioService


class ReviewerFakeRpcClient:
    def __init__(self) -> None:
        self.settings = Settings(
            app_environment="test",
            bitcoin_network="regtest",
            bitscope_local_access_token="reviewer-test-token",
        )
        self.loaded_wallets: set[str] = set()
        self.calls: list[tuple[str, str | None]] = []

    def call(self, method: str, params: object = None, wallet_name: str | None = None) -> object:
        self.calls.append((method, wallet_name))
        if method == "getblockchaininfo":
            return {"chain": "regtest", "blocks": 200}
        if method == "getnetworkinfo":
            return {"version": 280100, "subversion": "/Satoshi:28.1.0/"}
        if method == "getblockcount":
            return 200
        if method == "createwallet":
            name = params[0]
            assert isinstance(name, str)
            self.loaded_wallets.add(name)
            return {"name": name}
        if method == "listwallets":
            return sorted(self.loaded_wallets)
        if method == "unloadwallet":
            assert wallet_name is not None
            self.loaded_wallets.discard(wallet_name)
            return None
        raise AssertionError(f"Unexpected RPC method: {method}")


def build_reviewer(tmp_path: Path) -> tuple[ReviewerDemoService, ScenarioService, ScenarioRunStore, LabSessionStore]:
    database = tmp_path / "reviewer.sqlite3"
    rpc = ReviewerFakeRpcClient()
    labs = LabSessionStore(str(database))
    runs = ScenarioRunStore(str(database))
    scenarios = ScenarioService(
        rpc,
        runs,
        DEFAULT_SCENARIO_CATALOG,
        EvidenceService.from_settings(rpc.settings),
        ScenarioArtifactStore(str(tmp_path / "artifacts")),
        labs,
    )
    reviewer = ReviewerDemoService(
        LabSessionService(rpc, labs),
        scenarios,
        DEFAULT_SCENARIO_CATALOG,
    )
    return reviewer, scenarios, runs, labs


def test_reviewer_manifest_defaults_to_treasury_with_lifecycle_fallback(tmp_path: Path) -> None:
    reviewer, _, _, _ = build_reviewer(tmp_path)

    definition = reviewer.definition()

    assert definition.default_scenario_id == "community-treasury-recovery"
    assert definition.fallback_scenario_id == "transaction-lifecycle"
    assert [scenario.scenario_id for scenario in definition.scenarios] == [
        "community-treasury-recovery",
        "transaction-lifecycle",
    ]
    assert [step.ordinal for step in definition.walkthrough] == list(range(1, 13))
    assert definition.walkthrough[7].evidence_source == "evidence records"


def test_reviewer_starts_unique_clean_sessions_and_resets_without_reuse(tmp_path: Path) -> None:
    reviewer, _, _, labs = build_reviewer(tmp_path)

    first = reviewer.start("transaction-lifecycle")
    second = reviewer.start("transaction-lifecycle")
    reset = reviewer.reset(first.run.run_id, first.lab.session_id, expected_revision=0)

    assert first.lab.session_id != second.lab.session_id
    assert first.lab.wallet_name != second.lab.wallet_name
    assert reset.previous_final_state == ScenarioRunState.CREATED
    assert reset.interrupted_run_recovered is False
    assert reset.replacement.lab.session_id not in {first.lab.session_id, second.lab.session_id}
    assert reset.replacement.run.run_id != first.run.run_id
    assert labs.get(first.lab.session_id).status == "cleaned"  # type: ignore[union-attr]


def test_reviewer_reset_recovers_an_interrupted_run_before_replacement(tmp_path: Path) -> None:
    reviewer, scenarios, runs, labs = build_reviewer(tmp_path)
    started = reviewer.start("transaction-lifecycle")
    ready = scenarios.advance(started.run.run_id, started.lab.session_id, expected_revision=0)
    running = ready.transition_to(ScenarioRunState.RUNNING)
    runs.save(running, expected_revision=ready.revision)

    reset = reviewer.reset(
        running.run_id,
        running.lab_session_id,
        expected_revision=running.revision,
    )

    recovered = runs.get(running.run_id)
    assert recovered is not None
    assert recovered.current_state == ScenarioRunState.INCOMPLETE
    assert recovered.cleanup_status == CleanupStatus.COMPLETED
    assert reset.previous_final_state == ScenarioRunState.INCOMPLETE
    assert reset.interrupted_run_recovered is True
    assert reset.replacement.lab.session_id != running.lab_session_id
    assert labs.get(running.lab_session_id).status == "cleaned"  # type: ignore[union-attr]


def test_reviewer_routes_are_typed_and_mutations_are_protected(tmp_path: Path) -> None:
    reviewer, _, _, _ = build_reviewer(tmp_path)
    settings = Settings(
        app_environment="test",
        bitscope_local_access_token="reviewer-test-token",
        backend_trusted_hosts=["testserver"],
    )
    app = create_app(settings)
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_reviewer_demo_service] = lambda: reviewer
    client = TestClient(app)

    manifest = client.get("/api/reviewer")
    denied = client.post("/api/reviewer/runs", json={"scenario_id": "transaction-lifecycle"})
    started = client.post(
        "/api/reviewer/runs",
        headers={"X-BitScope-Token": "reviewer-test-token", "Origin": "http://localhost:3000"},
        json={"scenario_id": "transaction-lifecycle"},
    )

    assert manifest.status_code == 200
    assert len(manifest.json()["walkthrough"]) == 12
    assert denied.status_code == 401
    assert started.status_code == 200
    assert started.json()["run"]["scenario_id"] == "transaction-lifecycle"
    assert started.json()["can_advance"] is True
