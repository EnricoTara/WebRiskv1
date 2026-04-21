"""Pydantic schemas untuk Submission endpoints."""
from datetime import datetime
from enum import Enum
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, HttpUrl


# Re-export enums from models to keep single source of truth
class ThreatType(str, Enum):
    MALWARE = "MALWARE"
    SOCIAL_ENGINEERING = "SOCIAL_ENGINEERING"
    UNWANTED_SOFTWARE = "UNWANTED_SOFTWARE"
    POTENTIALLY_HARMFUL_APPLICATION = "POTENTIALLY_HARMFUL_APPLICATION"
    EXTENDED_COVERAGE = "EXTENDED_COVERAGE"


class SubmissionStatus(str, Enum):
    SUBMITTED = "SUBMITTED"
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    AUTO_BLOCKED = "AUTO_BLOCKED"


class SubmissionPriority(str, Enum):
    NORMAL = "NORMAL"
    HIGH = "HIGH"


class SubmissionSource(str, Enum):
    PORTAL = "PORTAL"
    API = "API"
    SIEM = "SIEM"


# ========== Requests ==========

class SubmissionCreate(BaseModel):
    """Payload untuk POST /api/v1/submissions."""
    url: HttpUrl = Field(description="URL lengkap yang akan di-submit")
    threat_type: ThreatType | None = Field(
        default=None,
        description="Jenis ancaman. Null = biarkan Google yang menentukan.",
    )
    priority: SubmissionPriority = SubmissionPriority.NORMAL
    notes: str | None = Field(default=None, max_length=2000)
    submitter_name: str = Field(..., max_length=128)
    submitter_role: str | None = Field(default=None, max_length=64)


class SubmissionBatchItem(BaseModel):
    url: str
    threat_type: ThreatType | None = None


class SubmissionBatchCreate(BaseModel):
    """Payload untuk POST /api/v1/submissions/batch."""
    items: list[SubmissionBatchItem] = Field(..., max_length=5000)
    priority: SubmissionPriority = SubmissionPriority.NORMAL
    submitter_name: str = Field(..., max_length=128)
    submitter_role: str | None = Field(default=None, max_length=64)


# ========== Responses ==========

class SubmissionResponse(BaseModel):
    """Representasi submission di response."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    url: str
    threat_type: ThreatType | None
    priority: SubmissionPriority
    status: SubmissionStatus
    source: SubmissionSource
    notes: str | None
    confidence: float | None
    submitter_name: str
    submitter_role: str | None
    operation_id: str | None
    created_at: datetime
    updated_at: datetime
    reviewed_at: datetime | None


class SubmissionBatchResponse(BaseModel):
    """Response setelah batch submission diterima."""
    batch_id: UUID
    total: int
    valid: int
    errors: int
    accepted: list[SubmissionResponse]
    error_items: list[dict]


class SubmissionListQuery(BaseModel):
    """Query params untuk GET /api/v1/submissions."""
    status: SubmissionStatus | None = None
    threat_type: ThreatType | None = None
    source: SubmissionSource | None = None
    search: str | None = None
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=50, ge=1, le=500)
