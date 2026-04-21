# Architecture

## Overview

Web Risk Portal adalah full-stack application untuk mengoperasikan pelaporan URL berbahaya ke Google Web Risk API. Arsitekturnya **cloud-ready** sejak hari pertama — lokal dev dan production GCP pakai kode yang sama, hanya environment variables yang beda.

## Component Diagram

```
┌──────────────────────────────────────────────────────────────┐
│                      CLIENT (Browser)                         │
│                                                                │
│  React SPA · Next.js App Router · TypeScript                  │
└────────────────────────┬─────────────────────────────────────┘
                         │
                         │ HTTPS + JSON
                         ▼
┌──────────────────────────────────────────────────────────────┐
│                   FRONTEND (Next.js)                          │
│                                                                │
│  - Server components untuk initial render                     │
│  - Client components untuk interaktivity                      │
│  - API client abstraction (src/lib/api.ts)                    │
│  - TypeScript types mirror backend Pydantic schemas           │
└────────────────────────┬─────────────────────────────────────┘
                         │
                         │ REST API (JSON)
                         │ /api/v1/submissions, /api/v1/stats, dll
                         ▼
┌──────────────────────────────────────────────────────────────┐
│                    BACKEND (FastAPI)                          │
│                                                                │
│  Layer 1: API endpoints (thin — validation only)              │
│   ├─ /api/v1/submissions       (submissions CRUD)             │
│   ├─ /api/v1/stats             (dashboard metrics)            │
│   └─ /api/v1/webrisk           (URL threat check)             │
│                                                                │
│  Layer 2: Services (business logic)                           │
│   ├─ submission_service.py     (create, list, approve)        │
│   ├─ stats_service.py          (KPI aggregation)              │
│   └─ webrisk_client.py         (Google API wrapper)           │
│                                                                │
│  Layer 3: Data models                                         │
│   ├─ Pydantic schemas (request/response validation)           │
│   └─ SQLAlchemy models (database persistence)                 │
└────────────┬─────────────────────────────┬───────────────────┘
             │                             │
             │ SQL                         │ HTTPS (real mode)
             ▼                             ▼
┌──────────────────────┐         ┌──────────────────────────────┐
│     PostgreSQL       │         │   Google Web Risk API        │
│                      │         │                              │
│  - submissions       │         │   - submitUri                │
│  - users             │         │   - searchUris               │
│  - (future tables)   │         │   - computeThreatListDiff    │
└──────────────────────┘         └──────────────────────────────┘
```

## Design Decisions

### Kenapa Next.js + FastAPI (bukan fullstack Next.js)?

- **Python ecosystem untuk SOC:** integrasi VirusTotal, MISP, SIEM, threat intel lebih gampang di Python
- **Batch processing:** FastAPI async + BackgroundTasks cocok untuk ribuan URL per jam
- **Team familiarity:** Python lebih umum di Indonesia SOC/security engineers
- **Type-safe end-to-end:** meski 2 bahasa, schemas Pydantic ↔ TypeScript types bisa di-sync

### Kenapa 3-layer service architecture?

```
API endpoint → Service → Model → Database
```

- **Testable:** service bisa di-unit-test tanpa butuh FastAPI
- **Reusable:** service bisa dipanggil dari background task, CLI, dll
- **Separation of concerns:** endpoint cuma validation + HTTP status; service yang decide bisnis

**Contoh yang salah** (business logic di endpoint):
```python
@router.post("/submissions")
def create(payload, db=Depends(get_db)):
    # ❌ Business logic di endpoint
    submission = Submission(url=payload.url, ...)
    db.add(submission)
    response = webrisk_client.submit(payload.url)
    submission.status = response["status"]
    db.commit()
```

**Yang benar** (endpoint delegates ke service):
```python
@router.post("/submissions")
def create(payload, service=Depends(get_submission_service)):
    # ✅ Endpoint cuma validation + delegate
    return service.create_submission(payload)
```

### Kenapa pakai Mock mode feature flag?

Toggle `USE_MOCK_WEBRISK=true|false` memungkinkan:
- **Development tanpa GCP account:** bisa langsung coding fitur tanpa setup Google Cloud
- **Testing:** test end-to-end tanpa hit real Google API (quota, biaya, rate limits)
- **CI/CD:** unit test jalan dengan mock, integration test bisa toggle ke real API

```python
# backend/app/services/webrisk_client.py
if settings.USE_MOCK_WEBRISK:
    return self._mock_submit(url, threat_type)
else:
    return self._real_submit(url, threat_type)
```

### Kenapa CSS murni, bukan Tailwind?

- Original design pakai design tokens (CSS custom properties) yang sudah rapi
- Tailwind butuh refactor total dari kode asli — tidak worth it
- CSS custom properties (`--blue-600`, `--ink-900`) sudah optimal untuk design system
- Bisa tambah Tailwind nanti kalau team prefer utility-first (tapi dual-system ribet)

## Data Flow Examples

### Flow 1: Submit single URL

```
User click "Submit" di UI
    │
    ▼ (frontend: src/app/submit/page.tsx)
api.submissions.create({ url, threat_type, ... })
    │
    ▼ (HTTP POST /api/v1/submissions)
FastAPI endpoint (submissions.py)
    │ validates with Pydantic SubmissionCreate
    ▼
SubmissionService.create_submission()
    │ (1) save to DB with status=SUBMITTED
    │ (2) call webrisk_client.submit_uri()
    ▼
WebRiskClient.submit_uri()
    │
    ├─ if USE_MOCK_WEBRISK=true → return dummy response
    └─ else → call Google Web Risk API
    │
    ▼
Update submission with operation_id + status
    │
    ▼ (return Pydantic SubmissionResponse)
Frontend receives response, show "Processing" state
```

### Flow 2: Dashboard load

```
User opens /
    │
    ▼ (frontend: src/app/page.tsx)
useEffect → api.stats.summary()
    │
    ▼ (HTTP GET /api/v1/stats/summary)
StatsService.get_dashboard_summary()
    │ (aggregates from PostgreSQL)
    ├─ count by status → KPI cards
    ├─ group by threat_type → breakdown
    ├─ group by date → trend chart
    └─ current month count → quota usage
    │
    ▼ (return Pydantic StatsSummary)
Frontend renders dashboard
```

## Environment Parity

| Environment | Database | Web Risk | Frontend | Backend | Secrets |
|---|---|---|---|---|---|
| **Local dev** | Docker PostgreSQL | Mock (dummy) | npm run dev :3000 | uvicorn :8000 | .env file |
| **Staging GCP** | Cloud SQL (small) | Real (dev project) | Cloud Run | Cloud Run | Secret Manager |
| **Production GCP** | Cloud SQL (HA) | Real (prod project) | Cloud Run (min 1) | Cloud Run (min 1) | Secret Manager |

**Kode sama di semua environment.** Yang beda hanya env vars.

## Scaling Considerations

### Saat Phase 1 (lokal, <10 users)
Setup yang ada sekarang cukup. Tidak perlu optimisasi.

### Saat 10-100 concurrent users
- Cloud Run: min-instances=1 supaya no cold start
- Cloud SQL: db-custom-1-3840 (1 vCPU, ~3.75 GB RAM)
- Tambah database indices di columns yang di-query sering (status, created_at)

### Saat 100-1000 concurrent users
- Add Redis (Memorystore) untuk cache dashboard stats
- Migrate background tasks dari BackgroundTasks ke Celery + Redis
- Cloud SQL read replicas
- Cloud CDN untuk static assets

### Saat 1000+ concurrent users
- Horizontal scaling di Cloud Run (max-instances tinggi)
- Database connection pooling (PgBouncer)
- Consider microservices split (submissions, reports, analytics)
- Add queue-based architecture untuk batch processing

## Security Model (Current)

**Phase 1 (current):**
- Tidak ada authentication — all users anonymous
- CORS dibatasi ke FRONTEND_ORIGIN
- Secrets dari .env file

**Phase 2 (roadmap):**
- Add authentication: Google SSO via Identity Platform, atau username/password dengan JWT
- Add authorization: role-based (admin, analyst, viewer)
- Rate limiting per user/IP
- Audit log untuk semua state changes
- Secrets dari Secret Manager (GCP)

**Phase 3 (future):**
- SAML SSO integration
- IP allowlisting
- 2FA required untuk admin
- Anomaly detection untuk submission patterns

## Technology Choices Rationale

| Pilihan | Alasan | Alternatif yang dipertimbangkan |
|---|---|---|
| Next.js 14 | SSR + SPA hybrid, mature, large community | Remix (lebih baru), plain React (less batteries-included) |
| FastAPI | Async, auto-OpenAPI, type-safe, Pythonic | Django (terlalu heavy), Flask (manual validation) |
| PostgreSQL | Robust, JSON support, Cloud SQL | MySQL (weaker JSON), MongoDB (schema drift risk) |
| SQLAlchemy 2.0 | ORM + type-safe, mature | Django ORM (tied to Django), raw SQL (too verbose) |
| Alembic | Standard migration tool for SQLAlchemy | Flyway (cross-language, but extra infra) |
| Pydantic v2 | Type validation, FastAPI native | Marshmallow (older, less ergonomic) |
| structlog | Structured JSON logs, GCP Cloud Logging ready | stdlib logging (no structure by default) |
| TypeScript | Type safety, catches errors at compile time | Plain JavaScript (easy to break at runtime) |
| Docker | Cross-platform consistency, Cloud Run ready | Native install (host-specific issues) |

## Questions?

Lihat [CLAUDE.md](../CLAUDE.md) untuk conventions + common tasks.

Lihat [docs/deployment/gcp.md](./deployment/gcp.md) untuk cloud deployment.
