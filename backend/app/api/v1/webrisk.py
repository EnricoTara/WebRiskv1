"""Web Risk specific endpoints — /api/v1/webrisk.

Endpoint ini berfungsi sebagai proxy tipis ke Google Web Risk API
untuk use case yang tidak terkait dengan submission tracking (misal: URL check).
"""
from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.api.deps import get_webrisk_client
from app.services.webrisk_client import WebRiskClient

router = APIRouter(prefix="/webrisk", tags=["webrisk"])


class UrlCheckRequest(BaseModel):
    url: str


class UrlCheckResponse(BaseModel):
    url: str
    is_threat: bool
    threats: list[str]
    checked_at: str


@router.post(
    "/check",
    response_model=UrlCheckResponse,
    summary="Check URL threat status",
    description=(
        "Cek apakah URL ada di Google Web Risk blocklist. "
        "Tidak menyimpan record (beda dengan submission)."
    ),
)
def check_url(
    payload: UrlCheckRequest,
    client: WebRiskClient = Depends(get_webrisk_client),
) -> UrlCheckResponse:
    result = client.check_uri(payload.url)
    threats = result.get("threats", [])
    return UrlCheckResponse(
        url=payload.url,
        is_threat=len(threats) > 0,
        threats=threats,
        checked_at=result.get("checked_at", ""),
    )
