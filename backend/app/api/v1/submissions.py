"""Submissions API endpoints — /api/v1/submissions."""
from uuid import UUID

from fastapi import APIRouter, Depends, Query

from app.api.deps import get_submission_service
from app.schemas.common import PaginatedResponse
from app.schemas.submission import (
    SubmissionBatchCreate,
    SubmissionBatchResponse,
    SubmissionCreate,
    SubmissionListQuery,
    SubmissionPriority,
    SubmissionResponse,
    SubmissionSource,
    SubmissionStatus,
    ThreatType,
)
from app.services.submission_service import SubmissionService

router = APIRouter(prefix="/submissions", tags=["submissions"])


@router.post(
    "",
    response_model=SubmissionResponse,
    status_code=201,
    summary="Submit single URL",
    description="Submit satu URL ke Google Web Risk untuk review.",
)
def create_submission(
    payload: SubmissionCreate,
    service: SubmissionService = Depends(get_submission_service),
) -> SubmissionResponse:
    submission = service.create_submission(payload)
    return SubmissionResponse.model_validate(submission)


@router.post(
    "/batch",
    response_model=SubmissionBatchResponse,
    status_code=201,
    summary="Submit batch URLs",
    description="Submit hingga 5000 URLs sekaligus.",
)
def create_batch(
    payload: SubmissionBatchCreate,
    service: SubmissionService = Depends(get_submission_service),
) -> SubmissionBatchResponse:
    result = service.create_batch(payload)
    return SubmissionBatchResponse(
        batch_id=result["batch_id"],
        total=result["total"],
        valid=result["valid"],
        errors=result["errors"],
        accepted=[SubmissionResponse.model_validate(s) for s in result["accepted"]],
        error_items=result["error_items"],
    )


@router.get(
    "",
    response_model=PaginatedResponse[SubmissionResponse],
    summary="List submissions",
)
def list_submissions(
    status: SubmissionStatus | None = None,
    threat_type: ThreatType | None = None,
    source: SubmissionSource | None = None,
    search: str | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=500),
    service: SubmissionService = Depends(get_submission_service),
) -> PaginatedResponse[SubmissionResponse]:
    query = SubmissionListQuery(
        status=status,
        threat_type=threat_type,
        source=source,
        search=search,
        page=page,
        page_size=page_size,
    )
    items, total = service.list_submissions(query)
    return PaginatedResponse[SubmissionResponse](
        items=[SubmissionResponse.model_validate(i) for i in items],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=(total + page_size - 1) // page_size,
    )


@router.get(
    "/{submission_id}",
    response_model=SubmissionResponse,
    summary="Get submission detail",
)
def get_submission(
    submission_id: UUID,
    service: SubmissionService = Depends(get_submission_service),
) -> SubmissionResponse:
    submission = service.get_submission(submission_id)
    return SubmissionResponse.model_validate(submission)


@router.patch(
    "/{submission_id}/approve",
    response_model=SubmissionResponse,
    summary="Approve submission",
)
def approve_submission(
    submission_id: UUID,
    reviewer: str,
    notes: str | None = None,
    service: SubmissionService = Depends(get_submission_service),
) -> SubmissionResponse:
    submission = service.approve(submission_id, reviewer, notes)
    return SubmissionResponse.model_validate(submission)


@router.patch(
    "/{submission_id}/reject",
    response_model=SubmissionResponse,
    summary="Reject submission (mark as false positive)",
)
def reject_submission(
    submission_id: UUID,
    reviewer: str,
    notes: str | None = None,
    service: SubmissionService = Depends(get_submission_service),
) -> SubmissionResponse:
    submission = service.reject(submission_id, reviewer, notes)
    return SubmissionResponse.model_validate(submission)
