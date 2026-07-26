from __future__ import annotations

from uuid import UUID

from app.errors import BitScopeError
from app.models.reviewer import (
    ReviewerDemoDefinition,
    ReviewerDemoResetResponse,
    ReviewerDemoRun,
    ReviewerWalkthroughStep,
)
from app.models.scenario import CleanupStatus, ScenarioRunState, TERMINAL_RUN_STATES
from app.services.lab_session_service import LabSessionService
from app.services.scenario_catalog import ScenarioCatalog
from app.services.scenario_service import ScenarioService


class ReviewerDemoService:
    """Orchestrate the reviewer flow using persistent labs and scenario runs."""

    DEFAULT_SCENARIO_ID = "community-treasury-recovery"
    FALLBACK_SCENARIO_ID = "transaction-lifecycle"
    ALLOWED_SCENARIOS = frozenset({DEFAULT_SCENARIO_ID, FALLBACK_SCENARIO_ID})

    def __init__(
        self,
        lab_service: LabSessionService,
        scenario_service: ScenarioService,
        catalog: ScenarioCatalog,
        api_prefix: str = "/api",
    ) -> None:
        self.lab_service = lab_service
        self.scenario_service = scenario_service
        self.catalog = catalog
        self.api_prefix = api_prefix.rstrip("/")

    def definition(self) -> ReviewerDemoDefinition:
        entries = {entry.scenario_id: entry for entry in self.catalog.list()}
        return ReviewerDemoDefinition(
            scenarios=[entries[self.DEFAULT_SCENARIO_ID], entries[self.FALLBACK_SCENARIO_ID]],
            prerequisites=[
                "Bitcoin Core 28.1 is reachable through the configured RPC connection.",
                "BitScope and the runtime node both report regtest.",
                "The local mutation token is configured in the frontend and backend.",
                "The disposable node can create, load, and unload session-owned wallets.",
            ],
            walkthrough=[
                self._step(1, "verify_node", "Verify Bitcoin Core", "Capture live network, version, and height evidence.", "node.context"),
                self._step(2, "confirm_regtest", "Confirm regtest", "Fail closed before any mutation when configured and runtime chains disagree.", "node.context"),
                self._step(3, "create_lab", "Create an isolated lab", "Generate a unique session and wallet namespace for this run.", "lab session"),
                self._step(4, "select_scenario", "Show the Verified Scenario", "Load the immutable reviewed scenario version selected for the demo.", "scenario definition"),
                self._step(5, "show_objective", "Explain the objective", "Present policy branches, assertions, and the learning goal before execution.", "scenario definition"),
                self._step(6, "run_valid_path", "Run a valid path", "Execute the scenario's reviewed success path against Bitcoin Core.", "scenario step results"),
                self._step(7, "run_attack", "Run an expected attack", "Exercise typed negative paths only when their applicability rules pass.", "expected failures"),
                self._step(8, "show_core_response", "Show the Core response", "Display bounded raw results beside BitScope's interpretation.", "evidence records"),
                self._step(9, "verify_path", "Complete verification", "Evaluate every required assertion without silently skipping failures.", "assertion results"),
                self._step(10, "show_lifecycle", "Show the lifecycle", "Render recorded transaction and timelock events in canonical order.", "lifecycle evidence"),
                self._step(11, "export_bundle", "Export the proof bundle", "Download the deterministic report, manifest, evidence, commands, and lifecycle archive.", "proof bundle"),
                self._step(12, "show_cleanup", "Show cleanup", "Confirm session-owned wallets were unloaded and unowned wallets were preserved.", "cleanup evidence"),
            ],
            limitations=[
                "The default treasury run intentionally mines enough regtest blocks to exercise both relative-delay branches and can take several minutes.",
                "Signer wallets are isolated educational wallets in one local Bitcoin Core process, not separate hardware devices.",
                "Proof bundles are reproducible evidence, not audits, attestations, or production approvals.",
            ],
        )

    def start(self, scenario_id: str = DEFAULT_SCENARIO_ID) -> ReviewerDemoRun:
        self._require_allowed(scenario_id)
        session = self.lab_service.create("capstone-demo")
        try:
            run = self.scenario_service.create_run(scenario_id, session.session_id)
        except Exception:
            try:
                self.lab_service.cleanup(session.session_id)
            except Exception:
                pass
            raise
        return self._response(run.run_id, session.session_id)

    def get(self, run_id: UUID, lab_session_id: str) -> ReviewerDemoRun:
        return self._response(run_id, lab_session_id)

    def advance(
        self,
        run_id: UUID,
        lab_session_id: str,
        expected_revision: int,
    ) -> ReviewerDemoRun:
        self.scenario_service.advance(run_id, lab_session_id, expected_revision)
        return self._response(run_id, lab_session_id)

    def reset(
        self,
        run_id: UUID,
        lab_session_id: str,
        expected_revision: int,
        replacement_scenario_id: str | None = None,
    ) -> ReviewerDemoResetResponse:
        previous = self.scenario_service.get_run(run_id, lab_session_id)
        if previous.revision != expected_revision:
            raise BitScopeError(
                "SCENARIO_RUN_REVISION_CONFLICT",
                "The scenario run changed after it was loaded. Reload it before trying again.",
                409,
                {
                    "run_id": str(run_id),
                    "expected_revision": expected_revision,
                    "actual_revision": previous.revision,
                },
            )
        interrupted = previous.current_state in {
            ScenarioRunState.RUNNING,
            ScenarioRunState.VERIFYING,
            ScenarioRunState.CLEANING,
        }
        if interrupted:
            previous = self.scenario_service.recover_interrupted(
                run_id,
                lab_session_id,
                expected_revision,
            )

        session = self.lab_service.get(lab_session_id)
        if session.status in {"active", "cleanup_failed"}:
            self.lab_service.cleanup(lab_session_id)

        replacement = self.start(replacement_scenario_id or previous.scenario_id)
        return ReviewerDemoResetResponse(
            previous_run_id=run_id,
            previous_final_state=previous.current_state,
            interrupted_run_recovered=interrupted,
            replacement=replacement,
        )

    def _response(self, run_id: UUID, lab_session_id: str) -> ReviewerDemoRun:
        run = self.scenario_service.get_run(run_id, lab_session_id)
        session = self.lab_service.get(lab_session_id)
        detail = self.catalog.get(run.scenario_id).detail()
        query = f"lab_session_id={lab_session_id}"
        root = f"{self.api_prefix}/scenario-runs/{run_id}"
        can_export = run.current_state in TERMINAL_RUN_STATES and run.cleanup_status == CleanupStatus.COMPLETED
        return ReviewerDemoRun(
            definition=detail,
            lab=session,
            run=run,
            proof_bundle_url=f"{root}/bundle?{query}",
            report_url=f"{root}/report?{query}",
            lifecycle_url=f"{root}/lifecycle?{query}",
            can_advance=run.current_state in {ScenarioRunState.CREATED, ScenarioRunState.READY},
            can_export=can_export,
        )

    def _require_allowed(self, scenario_id: str) -> None:
        if scenario_id not in self.ALLOWED_SCENARIOS:
            raise BitScopeError(
                "REVIEWER_SCENARIO_NOT_AVAILABLE",
                "Reviewer Mode supports only the flagship and fallback scenarios.",
                400,
                {"scenario_id": scenario_id},
            )
        self.catalog.require_available(scenario_id)

    @staticmethod
    def _step(
        ordinal: int,
        step_id: str,
        title: str,
        explanation: str,
        evidence_source: str,
    ) -> ReviewerWalkthroughStep:
        return ReviewerWalkthroughStep(
            ordinal=ordinal,
            step_id=step_id,
            title=title,
            explanation=explanation,
            evidence_source=evidence_source,
        )
