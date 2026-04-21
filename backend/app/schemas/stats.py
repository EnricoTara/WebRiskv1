"""Pydantic schemas untuk Stats/Dashboard endpoints."""
from datetime import date

from pydantic import BaseModel


class KpiCard(BaseModel):
    label: str
    value: int
    unit: str | None = None
    delta_percent: float | None = None
    delta_direction: str | None = None  # "up" | "down" | "flat"
    subtitle: str | None = None


class DashboardStats(BaseModel):
    total_submissions: KpiCard
    approved: KpiCard
    pending_review: KpiCard
    rejected: KpiCard


class ThreatTypeBreakdown(BaseModel):
    threat_type: str
    label: str
    count: int
    percentage: float
    delta_percent: float | None = None


class TrendPoint(BaseModel):
    date: date
    submitted: int
    approved: int


class TrendData(BaseModel):
    range_days: int
    points: list[TrendPoint]
    avg_30d: float


class QuotaUsage(BaseModel):
    used: int
    remaining: int
    total_quota: int
    percent_used: float
    avg_per_day: int
    projected_end_of_period: int
    over_quota: bool
    period_resets_at: str  # ISO date


class StatsSummary(BaseModel):
    """Keseluruhan summary untuk Dashboard."""
    kpis: DashboardStats
    threat_distribution: list[ThreatTypeBreakdown]
    trend: TrendData
    quota: QuotaUsage
