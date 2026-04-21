"""Common Pydantic schemas reused across endpoints."""
from typing import Generic, TypeVar

from pydantic import BaseModel, Field

T = TypeVar("T")


class ErrorResponse(BaseModel):
    """Standard error payload."""
    error: str = Field(description="Error code/slug")
    message: str = Field(description="Human-readable description")
    details: dict | None = Field(default=None, description="Extra context")


class PaginatedResponse(BaseModel, Generic[T]):
    """Generic paginated list response."""
    items: list[T]
    total: int
    page: int
    page_size: int
    total_pages: int


class HealthResponse(BaseModel):
    status: str = "ok"
    app_env: str
    use_mock_webrisk: bool
