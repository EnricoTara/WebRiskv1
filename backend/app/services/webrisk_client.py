"""Google Web Risk client wrapper.

Pakai feature flag USE_MOCK_WEBRISK untuk toggle antara mock dan real API.
Prinsip: kode yang sama dipakai di dev & prod — cuma config yang beda.
"""
import random
import uuid
from datetime import datetime
from typing import Any

import structlog

from app.config import settings
from app.schemas.submission import SubmissionStatus, ThreatType

logger = structlog.get_logger()


class WebRiskClient:
    """Wrapper around Google Web Risk API with mock-mode support."""

    def __init__(self) -> None:
        self.use_mock = settings.USE_MOCK_WEBRISK
        self._real_client: Any = None
        if not self.use_mock:
            self._init_real_client()

    def _init_real_client(self) -> None:
        """Initialize real Google Web Risk client.

        Requires:
        - GOOGLE_APPLICATION_CREDENTIALS env var pointing to service account JSON
        - GOOGLE_WEBRISK_PROJECT_ID env var set
        - Service account with 'Web Risk Submitter' role

        Docs: https://cloud.google.com/web-risk/docs/submission-api
        """
        try:
            from google.cloud import webrisk_v1  # noqa: PLC0415

            self._real_client = webrisk_v1.WebRiskServiceClient()
            logger.info("Web Risk real client initialized")
        except Exception as e:
            logger.error("Failed to init Web Risk client", error=str(e))
            raise

    def submit_uri(
        self,
        url: str,
        threat_type: ThreatType | None = None,
    ) -> dict[str, Any]:
        """Submit a URL for review.

        Returns:
            dict with keys: operation_id, status, (optional) confidence, (optional) classified_as
        """
        if self.use_mock:
            return self._mock_submit(url, threat_type)
        return self._real_submit(url, threat_type)

    # ============ Mock implementation ============

    def _mock_submit(
        self, url: str, threat_type: ThreatType | None
    ) -> dict[str, Any]:
        """Return a plausible dummy response."""
        logger.info("Mock submit", url=url, threat_type=threat_type)

        # Mock trigger: URLs containing these keywords always auto-block (useful for demos)
        _ALWAYS_BLOCK = ("blocked", "malware", "phishing", "ransomware")
        is_auto_blocked = any(k in url.lower() for k in _ALWAYS_BLOCK) or random.random() < 0.2

        if is_auto_blocked:
            return {
                "operation_id": self._mock_operation_id(),
                "status": SubmissionStatus.AUTO_BLOCKED.value,
                "confidence": round(random.uniform(0.92, 0.99), 2),
                "classified_as": (threat_type or ThreatType.MALWARE).value,
                "response_time_seconds": 0,
            }

        return {
            "operation_id": self._mock_operation_id(),
            "status": SubmissionStatus.PENDING.value,
            "confidence": None,
            "classified_as": None,
            "response_time_seconds": None,
        }

    @staticmethod
    def _mock_operation_id() -> str:
        return f"projects/webrisk-mock/operations/{uuid.uuid4().hex[:12]}"

    # ============ Real Web Risk API ============

    def _real_submit(
        self, url: str, threat_type: ThreatType | None
    ) -> dict[str, Any]:
        """Call actual Google Web Risk submission API.

        TODO (Claude Code): implementasi lengkap saat sudah punya GCP credentials.

        Referensi:
        - https://cloud.google.com/web-risk/docs/submission-api
        - https://cloud.google.com/python/docs/reference/webrisk/latest/google.cloud.webrisk_v1.services.web_risk_service.WebRiskServiceClient

        Contoh skeleton:
        ```python
        from google.cloud import webrisk_v1

        parent = f"projects/{settings.GOOGLE_WEBRISK_PROJECT_ID}"
        submission = webrisk_v1.Submission(uri=url)
        if threat_type:
            submission.threat_types = [webrisk_v1.ThreatType[threat_type.value]]

        operation = self._real_client.submit_uri(
            request=webrisk_v1.SubmitUriRequest(
                parent=parent,
                submission=submission,
            )
        )

        return {
            "operation_id": operation.name,
            "status": SubmissionStatus.PENDING.value,
            "confidence": None,
            "classified_as": None,
        }
        ```
        """
        raise NotImplementedError(
            "Real Web Risk integration belum di-implement. "
            "Set USE_MOCK_WEBRISK=true di .env atau implement method ini. "
            "Lihat docstring untuk contoh."
        )

    def check_uri(self, url: str, threat_types: list[ThreatType] | None = None) -> dict:
        """Check apakah URL sudah ada di Web Risk blocklist.

        TODO (Claude Code): implementasi saat butuh.
        """
        if self.use_mock:
            return {"url": url, "threats": [], "checked_at": datetime.utcnow().isoformat()}
        raise NotImplementedError("Real check_uri belum di-implement")


# Singleton
_client: WebRiskClient | None = None


def get_webrisk_client() -> WebRiskClient:
    """FastAPI dependency untuk Web Risk client."""
    global _client
    if _client is None:
        _client = WebRiskClient()
    return _client
