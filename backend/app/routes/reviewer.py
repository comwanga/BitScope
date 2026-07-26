from collections.abc import Iterator
from uuid import UUID

from fastapi import APIRouter, Depends, Query

from app.config import get_settings
from app.models.reviewer import (
    ReviewerDemoDefinition,
    ReviewerDemoMutationRequest,
    ReviewerDemoResetResponse,
    ReviewerDemoRun,
    ReviewerDemoStartRequest,
)
from app.rpc.client import BitcoinRpcClient
from app.security import require_mutation_access
from app.services.evidence_service import EvidenceService
from app.services.lab_session_service import LabSessionService
from app.services.lab_session_store import LabSessionStore
from app.services.reviewer_demo_service import ReviewerDemoService
from app.services.scenario_artifact_store import ScenarioArtifactStore
from app.services.scenario_catalog import DEFAULT_SCENARIO_CATALOG
from app.services.scenario_run_store import ScenarioRunStore
from app.services.scenario_service import ScenarioService


router = APIRouter(prefix="/reviewer", tags=["reviewer"])


def get_reviewer_demo_service() -> Iterator[ReviewerDemoService]:
    settings = get_settings()
    client = BitcoinRpcClient()
    lab_store = LabSessionStore(settings.lab_session_database_path)
    run_store = ScenarioRunStore(settings.lab_session_database_path)
    with client:
        scenario_service = ScenarioService(
            client,
            run_store,
            DEFAULT_SCENARIO_CATALOG,
            EvidenceService.from_settings(settings),
            ScenarioArtifactStore(settings.scenario_artifact_root),
            lab_store,
        )
        yield ReviewerDemoService(
            LabSessionService(client, lab_store),
            scenario_service,
            DEFAULT_SCENARIO_CATALOG,
            settings.api_prefix,
        )


@router.get("", response_model=ReviewerDemoDefinition)
def get_reviewer_definition(
    service: ReviewerDemoService = Depends(get_reviewer_demo_service),
) -> ReviewerDemoDefinition:
    return service.definition()


@router.post(
    "/runs",
    response_model=ReviewerDemoRun,
    dependencies=[Depends(require_mutation_access)],
)
def start_reviewer_demo(
    request: ReviewerDemoStartRequest,
    service: ReviewerDemoService = Depends(get_reviewer_demo_service),
) -> ReviewerDemoRun:
    return service.start(request.scenario_id)


@router.get("/runs/{run_id}", response_model=ReviewerDemoRun)
def get_reviewer_demo(
    run_id: UUID,
    lab_session_id: str = Query(min_length=8, max_length=128, pattern=r"^[a-zA-Z0-9_-]+$"),
    service: ReviewerDemoService = Depends(get_reviewer_demo_service),
) -> ReviewerDemoRun:
    return service.get(run_id, lab_session_id)


@router.post(
    "/runs/{run_id}/advance",
    response_model=ReviewerDemoRun,
    dependencies=[Depends(require_mutation_access)],
)
def advance_reviewer_demo(
    run_id: UUID,
    request: ReviewerDemoMutationRequest,
    service: ReviewerDemoService = Depends(get_reviewer_demo_service),
) -> ReviewerDemoRun:
    return service.advance(run_id, request.lab_session_id, request.expected_revision)


@router.post(
    "/runs/{run_id}/reset",
    response_model=ReviewerDemoResetResponse,
    dependencies=[Depends(require_mutation_access)],
)
def reset_reviewer_demo(
    run_id: UUID,
    request: ReviewerDemoMutationRequest,
    service: ReviewerDemoService = Depends(get_reviewer_demo_service),
) -> ReviewerDemoResetResponse:
    return service.reset(
        run_id,
        request.lab_session_id,
        request.expected_revision,
        request.replacement_scenario_id,
    )
