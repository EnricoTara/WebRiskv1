"""Submission ORM model."""
import uuid
from datetime import datetime
from enum import Enum as PyEnum

from sqlalchemy import DateTime, Enum, Float, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin


class ThreatType(str, PyEnum):
    MALWARE = "MALWARE"
    SOCIAL_ENGINEERING = "SOCIAL_ENGINEERING"
    UNWANTED_SOFTWARE = "UNWANTED_SOFTWARE"
    POTENTIALLY_HARMFUL_APPLICATION = "POTENTIALLY_HARMFUL_APPLICATION"
    EXTENDED_COVERAGE = "EXTENDED_COVERAGE"


class SubmissionStatus(str, PyEnum):
    SUBMITTED = "SUBMITTED"
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    AUTO_BLOCKED = "AUTO_BLOCKED"


class SubmissionPriority(str, PyEnum):
    NORMAL = "NORMAL"
    HIGH = "HIGH"


class SubmissionSource(str, PyEnum):
    PORTAL = "PORTAL"
    API = "API"
    SIEM = "SIEM"


class Submission(Base, TimestampMixin):
    __tablename__ = "submissions"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )

    # Inti submission
    url: Mapped[str] = mapped_column(Text, nullable=False, index=True)
    threat_type: Mapped[ThreatType | None] = mapped_column(
        Enum(ThreatType, name="threat_type"), nullable=True
    )
    priority: Mapped[SubmissionPriority] = mapped_column(
        Enum(SubmissionPriority, name="submission_priority"),
        default=SubmissionPriority.NORMAL,
        nullable=False,
    )
    status: Mapped[SubmissionStatus] = mapped_column(
        Enum(SubmissionStatus, name="submission_status"),
        default=SubmissionStatus.SUBMITTED,
        nullable=False,
        index=True,
    )
    source: Mapped[SubmissionSource] = mapped_column(
        Enum(SubmissionSource, name="submission_source"),
        default=SubmissionSource.PORTAL,
        nullable=False,
    )

    # Metadata
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    confidence: Mapped[float | None] = mapped_column(Float, nullable=True)

    # Submitter info (simple string untuk sekarang — nanti FK ke users table)
    submitter_name: Mapped[str] = mapped_column(String(128), nullable=False)
    submitter_role: Mapped[str | None] = mapped_column(String(64), nullable=True)

    # Google Web Risk tracking
    operation_id: Mapped[str | None] = mapped_column(
        String(256), nullable=True, unique=True
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    review_notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    def __repr__(self) -> str:
        return f"<Submission id={self.id} url={self.url[:50]!r} status={self.status}>"
