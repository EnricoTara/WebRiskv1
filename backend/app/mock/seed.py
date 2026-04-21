"""Seed database with realistic mock data for development.

Usage:
    python -m app.mock.seed
    python -m app.mock.seed --reset   # drop & recreate
"""
import random
import sys
import uuid
from datetime import datetime, timedelta, timezone

from app.db.session import SessionLocal
from app.models.submission import (
    Submission,
    SubmissionPriority,
    SubmissionSource,
    SubmissionStatus,
    ThreatType,
)
from app.models.user import User, UserRole


# Realistic phishing/malware URL patterns (dummy — tidak aktif)
SAMPLE_URLS = [
    ("https://secure-login-mybank.support/verify?id=8823", ThreatType.SOCIAL_ENGINEERING),
    ("http://fast-delivery-tracking.xyz/pkg/id=IDN-44092", ThreatType.SOCIAL_ENGINEERING),
    ("https://update-adobe-reader.top/install.exe", ThreatType.UNWANTED_SOFTWARE),
    ("https://apk-downloader.cash/mobilbanking-v3.apk", ThreatType.POTENTIALLY_HARMFUL_APPLICATION),
    ("https://telco-reward-claim.site/win?uid=774821", ThreatType.SOCIAL_ENGINEERING),
    ("https://cdn-assets.faktur-pajak-id.com/doc.pdf.exe", ThreatType.MALWARE),
    ("http://verify-pln-tagihan.online/pay", ThreatType.SOCIAL_ENGINEERING),
    ("https://track-mypackage-id.co/parcel-9921", ThreatType.MALWARE),
    ("http://malware-phish-2024.biz/login/verify.php", ThreatType.MALWARE),
    ("https://account-verify-bcagold.top/signin", ThreatType.SOCIAL_ENGINEERING),
    ("http://5.62.40.118/cgi-bin/install.sh", ThreatType.MALWARE),
    ("https://update-crypto-wallet-login.xyz", ThreatType.MALWARE),
    ("https://gratis-topup-free-diamond.id/claim", ThreatType.SOCIAL_ENGINEERING),
    ("http://apk-mod-premium-unlocked.xyz/download", ThreatType.UNWANTED_SOFTWARE),
    ("http://fake-shopee-voucher-2025.cc/redeem", ThreatType.SOCIAL_ENGINEERING),
    ("https://free-vpn-indonesia-fast.apk.app", ThreatType.POTENTIALLY_HARMFUL_APPLICATION),
    ("http://ransom-decrypt-pay-btc.onion.to", ThreatType.MALWARE),
    ("https://bri-co-id-verifikasi-rekening.help", ThreatType.SOCIAL_ENGINEERING),
    ("http://adware-bundle-installer-mix.cc/setup.exe", ThreatType.UNWANTED_SOFTWARE),
    ("http://download-crack-windows-11-pro.ru", ThreatType.MALWARE),
]


SAMPLE_USERS = [
    ("senior.analyst@isat.id", "Senior Analyst", UserRole.SENIOR_ANALYST),
    ("security.analyst@isat.id", "Security Analyst", UserRole.SECURITY_ANALYST),
    ("junior.analyst@isat.id", "Junior Analyst", UserRole.JUNIOR_ANALYST),
    ("ir.lead@isat.id", "IR Lead", UserRole.IR_LEAD),
    ("ir.engineer@isat.id", "IR Engineer", UserRole.IR_ENGINEER),
    ("admin@isat.id", "Admin", UserRole.ADMIN),
]


SUBMITTER_ROLES = ["SOC · L1", "SOC · L2", "SOC · L3", "IR · LEAD", "IR · L2"]


def seed_users(db) -> list[User]:
    print("Seeding users...")
    users = []
    for email, name, role in SAMPLE_USERS:
        existing = db.query(User).filter(User.email == email).first()
        if existing:
            users.append(existing)
            continue
        u = User(email=email, name=name, role=role)
        db.add(u)
        users.append(u)
    db.commit()
    print(f"  → {len(users)} users")
    return users


def seed_submissions(db, count: int = 300) -> None:
    print(f"Seeding {count} submissions...")
    now = datetime.now(timezone.utc)

    # Distribusi status realistis
    def random_status() -> SubmissionStatus:
        r = random.random()
        if r < 0.73:
            return SubmissionStatus.APPROVED
        elif r < 0.81:
            return SubmissionStatus.AUTO_BLOCKED
        elif r < 0.90:
            return SubmissionStatus.PENDING
        elif r < 0.97:
            return SubmissionStatus.SUBMITTED
        else:
            return SubmissionStatus.REJECTED

    def random_source() -> SubmissionSource:
        r = random.random()
        if r < 0.7:
            return SubmissionSource.PORTAL
        elif r < 0.9:
            return SubmissionSource.API
        else:
            return SubmissionSource.SIEM

    for i in range(count):
        url_base, threat = random.choice(SAMPLE_URLS)
        # Append unique suffix supaya URL unik
        url = f"{url_base}&_seed={i}" if "?" in url_base else f"{url_base}?_seed={i}"

        status = random_status()
        created = now - timedelta(
            days=random.randint(0, 30),
            hours=random.randint(0, 23),
            minutes=random.randint(0, 59),
        )

        reviewed_at = None
        if status in (
            SubmissionStatus.APPROVED,
            SubmissionStatus.REJECTED,
            SubmissionStatus.AUTO_BLOCKED,
        ):
            reviewed_at = created + timedelta(minutes=random.randint(1, 600))

        confidence = None
        if status == SubmissionStatus.AUTO_BLOCKED:
            confidence = round(random.uniform(0.92, 0.99), 2)
        elif status in (SubmissionStatus.APPROVED, SubmissionStatus.REJECTED):
            confidence = round(random.uniform(0.40, 0.97), 2)

        submitter = random.choice(SAMPLE_USERS)

        sub = Submission(
            id=uuid.uuid4(),
            url=url,
            threat_type=threat,
            priority=SubmissionPriority.HIGH
            if random.random() < 0.15
            else SubmissionPriority.NORMAL,
            status=status,
            source=random_source(),
            confidence=confidence,
            submitter_name=submitter[1],
            submitter_role=random.choice(SUBMITTER_ROLES),
            operation_id=f"projects/webrisk-mock/operations/{uuid.uuid4().hex[:12]}",
            created_at=created,
            updated_at=reviewed_at or created,
            reviewed_at=reviewed_at,
        )
        db.add(sub)

        if (i + 1) % 50 == 0:
            db.commit()
            print(f"  → {i + 1} submissions committed")

    db.commit()
    print(f"  → Total {count} submissions seeded")


def main(reset: bool = False) -> None:
    db = SessionLocal()
    try:
        if reset:
            print("⚠️  Resetting: deleting existing submissions & users...")
            db.query(Submission).delete()
            db.query(User).delete()
            db.commit()

        seed_users(db)
        seed_submissions(db, count=300)
        print("✅ Seeding done")
    finally:
        db.close()


if __name__ == "__main__":
    reset = "--reset" in sys.argv
    main(reset=reset)
