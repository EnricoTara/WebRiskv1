"""Service untuk menghitung stats dashboard."""
from datetime import date, timedelta

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.config import settings
from app.models.submission import Submission, SubmissionStatus, ThreatType
from app.schemas.stats import (
    DashboardStats,
    KpiCard,
    QuotaUsage,
    StatsSummary,
    ThreatTypeBreakdown,
    TrendData,
    TrendPoint,
)

THREAT_LABELS = {
    "MALWARE": "Malware",
    "SOCIAL_ENGINEERING": "Social Engineering",
    "UNWANTED_SOFTWARE": "Unwanted Software",
    "POTENTIALLY_HARMFUL_APPLICATION": "Potentially Harmful App",
    "EXTENDED_COVERAGE": "Extended Coverage",
}


class StatsService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_dashboard_summary(self) -> StatsSummary:
        return StatsSummary(
            kpis=self._kpi_cards(),
            threat_distribution=self._threat_distribution(),
            trend=self._trend_last_n_days(30),
            quota=self._quota_usage(),
        )

    def _kpi_cards(self) -> DashboardStats:
        total = self.db.execute(select(func.count(Submission.id))).scalar_one()
        approved = self.db.execute(
            select(func.count(Submission.id)).where(
                Submission.status == SubmissionStatus.APPROVED
            )
        ).scalar_one()
        pending = self.db.execute(
            select(func.count(Submission.id)).where(
                Submission.status.in_(
                    [SubmissionStatus.PENDING, SubmissionStatus.SUBMITTED]
                )
            )
        ).scalar_one()
        rejected = self.db.execute(
            select(func.count(Submission.id)).where(
                Submission.status == SubmissionStatus.REJECTED
            )
        ).scalar_one()

        approval_rate = (approved / total * 100) if total > 0 else 0
        rejected_rate = (rejected / total * 100) if total > 0 else 0

        return DashboardStats(
            total_submissions=KpiCard(
                label="Total submission",
                value=total,
                unit="all-time",
                subtitle=f"LAST 30 DAYS ACTIVITY",
            ),
            approved=KpiCard(
                label="Approved by Google",
                value=approved,
                unit=f"· {approval_rate:.1f}%",
                delta_direction="up",
                subtitle="APPROVAL RATE",
            ),
            pending_review=KpiCard(
                label="Menunggu review",
                value=pending,
                unit="in queue",
                delta_direction="flat",
                subtitle="AVG QUEUE 4H 12M",
            ),
            rejected=KpiCard(
                label="Ditolak / False Positive",
                value=rejected,
                unit=f"· {rejected_rate:.1f}%",
                delta_direction="down",
                subtitle="FP RATE",
            ),
        )

    def _threat_distribution(self) -> list[ThreatTypeBreakdown]:
        rows = self.db.execute(
            select(
                Submission.threat_type,
                func.count(Submission.id).label("count"),
            )
            .where(Submission.threat_type.is_not(None))
            .group_by(Submission.threat_type)
        ).all()

        total = sum(r.count for r in rows) or 1
        return [
            ThreatTypeBreakdown(
                threat_type=r.threat_type.value if r.threat_type else "UNKNOWN",
                label=THREAT_LABELS.get(
                    r.threat_type.value if r.threat_type else "", "Unknown"
                ),
                count=r.count,
                percentage=round(r.count / total * 100, 1),
            )
            for r in rows
        ]

    def _trend_last_n_days(self, days: int) -> TrendData:
        today = date.today()
        start = today - timedelta(days=days)

        # Query: group by date, hitung submitted + approved
        rows = self.db.execute(
            select(
                func.date(Submission.created_at).label("day"),
                func.count(Submission.id).label("submitted"),
                func.sum(
                    case(
                        (Submission.status == SubmissionStatus.APPROVED, 1),
                        else_=0,
                    )
                ).label("approved"),
            )
            .where(Submission.created_at >= start)
            .group_by(func.date(Submission.created_at))
            .order_by(func.date(Submission.created_at))
        ).all()

        # Isi tanggal yang tidak ada data jadi 0
        by_date = {r.day: (r.submitted, r.approved or 0) for r in rows}
        points = []
        for i in range(days + 1):
            d = start + timedelta(days=i)
            sub, app = by_date.get(d, (0, 0))
            points.append(TrendPoint(date=d, submitted=sub, approved=app))

        total_submitted = sum(p.submitted for p in points)
        avg_30d = total_submitted / max(len(points), 1)

        return TrendData(
            range_days=days,
            points=points,
            avg_30d=round(avg_30d, 1),
        )

    def _quota_usage(self) -> QuotaUsage:
        """Hitung quota bulanan."""
        today = date.today()
        month_start = today.replace(day=1)

        # Next month first day
        if today.month == 12:
            next_month = today.replace(year=today.year + 1, month=1, day=1)
        else:
            next_month = today.replace(month=today.month + 1, day=1)

        used = self.db.execute(
            select(func.count(Submission.id)).where(
                Submission.created_at >= month_start
            )
        ).scalar_one()

        total_quota = settings.MONTHLY_SUBMISSION_QUOTA
        remaining = max(0, total_quota - used)
        percent_used = round((used / total_quota * 100), 1) if total_quota > 0 else 0

        # Proyeksi akhir bulan
        days_elapsed = (today - month_start).days + 1
        days_in_month = (next_month - month_start).days
        avg_per_day = used // max(days_elapsed, 1)
        projected = avg_per_day * days_in_month

        return QuotaUsage(
            used=used,
            remaining=remaining,
            total_quota=total_quota,
            percent_used=percent_used,
            avg_per_day=avg_per_day,
            projected_end_of_period=projected,
            over_quota=projected > total_quota,
            period_resets_at=next_month.isoformat(),
        )
