"""Shared FastAPI dependencies."""
from collections.abc import Generator

from fastapi import Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.services.submission_service import SubmissionService
from app.services.stats_service import StatsService
from app.services.webrisk_client import WebRiskClient, get_webrisk_client


def get_submission_service(
    db: Session = Depends(get_db),
    webrisk: WebRiskClient = Depends(get_webrisk_client),
) -> SubmissionService:
    return SubmissionService(db=db, webrisk=webrisk)


def get_stats_service(db: Session = Depends(get_db)) -> StatsService:
    return StatsService(db=db)


__all__ = [
    "get_db",
    "get_submission_service",
    "get_stats_service",
    "get_webrisk_client",
]
