"""Business logic untuk submissions — JANGAN taruh logic ini di API layer."""
import uuid
from datetime import datetime
from typing import Any

import structlog
from fastapi import HTTPException
from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session

from app.models.submission import (
    Submission,
    SubmissionPriority,
    SubmissionSource,
    SubmissionStatus,
    ThreatType,
)
from app.schemas.submission import (
    SubmissionBatchCreate,
    SubmissionCreate,
    SubmissionListQuery,
)
from app.services.webrisk_client import WebRiskClient

logger = structlog.get_logger()


class SubmissionService:
    """Service untuk submission CRUD & submission ke Web Risk."""

    def __init__(self, db: Session, webrisk: WebRiskClient) -> None:
        self.db = db
        self.webrisk = webrisk

    # ---------- Create ----------

    def create_submission(self, payload: SubmissionCreate) -> Submission:
        """Create satu submission + forward ke Web Risk."""
        # Simpan dulu ke DB dengan status SUBMITTED
        submission = Submission(
            url=str(payload.url),
            threat_type=payload.threat_type,
            priority=payload.priority,
            status=SubmissionStatus.SUBMITTED,
            source=SubmissionSource.PORTAL,
            notes=payload.notes,
            submitter_name=payload.submitter_name,
            submitter_role=payload.submitter_role,
        )
        self.db.add(submission)
        self.db.flush()  # Dapatkan ID sebelum commit

        # Forward ke Web Risk (mock atau real)
        try:
            result = self.webrisk.submit_uri(
                url=str(payload.url),
                threat_type=payload.threat_type,
            )
            submission.operation_id = result.get("operation_id")
            submission.status = SubmissionStatus(result.get("status", "PENDING"))
            submission.confidence = result.get("confidence")

            # Kalau auto-blocked, classified_as jadi threat_type
            classified = result.get("classified_as")
            if classified and submission.threat_type is None:
                submission.threat_type = ThreatType(classified)

            # Auto-blocked = sudah selesai direview
            if submission.status == SubmissionStatus.AUTO_BLOCKED:
                submission.reviewed_at = datetime.utcnow()

        except Exception as e:
            logger.error(
                "Web Risk submission failed",
                submission_id=str(submission.id),
                error=str(e),
            )
            submission.status = SubmissionStatus.SUBMITTED
            submission.review_notes = f"Web Risk error: {e}"

        self.db.commit()
        self.db.refresh(submission)
        return submission

    def create_batch(self, payload: SubmissionBatchCreate) -> dict[str, Any]:
        """Create banyak submissions sekaligus (batch upload)."""
        batch_id = uuid.uuid4()
        accepted: list[Submission] = []
        errors: list[dict] = []

        for idx, item in enumerate(payload.items, start=1):
            # Validasi URL minimal (HttpUrl gagal, kita skip item ini)
            url = item.url.strip()
            if not url.startswith(("http://", "https://")):
                errors.append({"index": idx, "url": url, "error": "Invalid URL scheme"})
                continue

            try:
                submission = Submission(
                    url=url,
                    threat_type=item.threat_type,
                    priority=payload.priority,
                    status=SubmissionStatus.SUBMITTED,
                    source=SubmissionSource.PORTAL,
                    submitter_name=payload.submitter_name,
                    submitter_role=payload.submitter_role,
                )
                self.db.add(submission)
                self.db.flush()

                result = self.webrisk.submit_uri(url, item.threat_type)
                submission.operation_id = result.get("operation_id")
                submission.status = SubmissionStatus(result.get("status", "PENDING"))
                accepted.append(submission)

            except Exception as e:
                errors.append({"index": idx, "url": url, "error": str(e)})

        self.db.commit()
        return {
            "batch_id": batch_id,
            "total": len(payload.items),
            "valid": len(accepted),
            "errors": len(errors),
            "accepted": accepted,
            "error_items": errors,
        }

    # ---------- Read ----------

    def get_submission(self, submission_id: uuid.UUID) -> Submission:
        submission = self.db.get(Submission, submission_id)
        if not submission:
            raise HTTPException(status_code=404, detail="Submission not found")
        return submission

    def list_submissions(
        self, query: SubmissionListQuery
    ) -> tuple[list[Submission], int]:
        """Return (items, total_count)."""
        stmt = select(Submission)

        filters = []
        if query.status:
            filters.append(Submission.status == query.status)
        if query.threat_type:
            filters.append(Submission.threat_type == query.threat_type)
        if query.source:
            filters.append(Submission.source == query.source)
        if query.search:
            s = f"%{query.search}%"
            filters.append(
                or_(
                    Submission.url.ilike(s),
                    Submission.operation_id.ilike(s),
                    Submission.submitter_name.ilike(s),
                )
            )

        if filters:
            stmt = stmt.where(and_(*filters))

        # Count total
        count_stmt = select(func.count()).select_from(stmt.subquery())
        total = self.db.execute(count_stmt).scalar_one()

        # Paginate
        offset = (query.page - 1) * query.page_size
        stmt = (
            stmt.order_by(Submission.created_at.desc())
            .offset(offset)
            .limit(query.page_size)
        )
        items = list(self.db.execute(stmt).scalars().all())

        return items, total

    # ---------- Update ----------

    def approve(self, submission_id: uuid.UUID, reviewer: str, notes: str | None = None) -> Submission:
        submission = self.get_submission(submission_id)
        submission.status = SubmissionStatus.APPROVED
        submission.reviewed_at = datetime.utcnow()
        submission.review_notes = notes
        self.db.commit()
        self.db.refresh(submission)
        return submission

    def reject(self, submission_id: uuid.UUID, reviewer: str, notes: str | None = None) -> Submission:
        submission = self.get_submission(submission_id)
        submission.status = SubmissionStatus.REJECTED
        submission.reviewed_at = datetime.utcnow()
        submission.review_notes = notes
        self.db.commit()
        self.db.refresh(submission)
        return submission
