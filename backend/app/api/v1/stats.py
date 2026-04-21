"""Stats API endpoints — /api/v1/stats."""
from fastapi import APIRouter, Depends

from app.api.deps import get_stats_service
from app.schemas.stats import StatsSummary
from app.services.stats_service import StatsService

router = APIRouter(prefix="/stats", tags=["stats"])


@router.get(
    "/summary",
    response_model=StatsSummary,
    summary="Dashboard summary",
    description="Semua KPI, trend, threat distribution, dan quota untuk Dashboard.",
)
def get_summary(
    service: StatsService = Depends(get_stats_service),
) -> StatsSummary:
    return service.get_dashboard_summary()
