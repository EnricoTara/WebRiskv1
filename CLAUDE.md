# Claude Code Context — Web Risk Portal

Dokumen ini memberi konteks lengkap bagi Claude Code untuk melanjutkan development project ini.

## TL;DR

- **Apa:** Dashboard operasi untuk submit URL berbahaya ke Google Web Risk API
- **Stack:** Next.js 14 (frontend) + FastAPI Python 3.11 (backend) + PostgreSQL
- **Phase:** 1 (local development, mock data); target Phase 2 = production di GCP
- **Prinsip arsitektur:** Cloud-ready sejak awal (twelve-factor)
- **Async/background:** pakai FastAPI `BackgroundTasks` (built-in). Redis/Celery
  ditambah nanti kalau perlu scale batch upload >1000 URLs atau caching.

## Project Structure

```
webrisk-portal/
├── frontend/
│   ├── src/
│   │   ├── app/                    # Next.js App Router routes
│   │   │   ├── layout.tsx          # Root layout (TopBar + global wrapper)
│   │   │   ├── page.tsx            # Dashboard (/)
│   │   │   ├── submit/page.tsx     # Submit URL (/submit)
│   │   │   ├── history/page.tsx    # History (/history)
│   │   │   ├── reports/page.tsx    # Reports (/reports)
│   │   │   └── globals.css         # All design-system CSS
│   │   ├── components/             # Reusable components
│   │   │   └── TopBar.tsx          # Top navigation bar
│   │   ├── lib/
│   │   │   └── api.ts              # HTTP client to backend
│   │   └── types/
│   │       └── index.ts            # TypeScript types (mirror backend schemas)
│   ├── package.json
│   ├── tsconfig.json
│   ├── next.config.mjs
│   ├── Dockerfile
│   └── .env.local.example
│
├── backend/
│   ├── app/
│   │   ├── main.py                 # FastAPI entry point
│   │   ├── config.py               # Pydantic settings from env vars
│   │   ├── api/
│   │   │   ├── deps.py             # Shared dependencies (db, auth)
│   │   │   └── v1/                 # API version 1
│   │   │       ├── __init__.py
│   │   │       ├── submissions.py  # /api/v1/submissions
│   │   │       ├── stats.py        # /api/v1/stats
│   │   │       └── webrisk.py      # /api/v1/webrisk/*
│   │   ├── models/                 # SQLAlchemy ORM models
│   │   │   ├── submission.py
│   │   │   └── user.py
│   │   ├── schemas/                # Pydantic request/response schemas
│   │   │   ├── submission.py
│   │   │   └── common.py
│   │   ├── services/               # Business logic
│   │   │   ├── webrisk_client.py   # Google Web Risk wrapper (w/ mock mode)
│   │   │   └── submission_service.py
│   │   ├── db/
│   │   │   ├── session.py          # SQLAlchemy session setup
│   │   │   └── base.py             # Declarative base
│   │   └── mock/
│   │       └── seed.py             # Populate DB with mock data
│   ├── migrations/                 # Alembic migrations
│   ├── tests/
│   ├── pyproject.toml              # Dependencies (modern, no requirements.txt)
│   ├── alembic.ini
│   ├── Dockerfile
│   └── .env.example
│
├── docs/
│   ├── architecture.md
│   ├── api.md
│   └── deployment/
│       ├── gcp.md                  # Step-by-step GCP deployment
│       └── local.md                # Local dev setup
│
├── docker-compose.yml              # PostgreSQL + Redis + optional app services
├── .gitignore
├── README.md
└── CLAUDE.md                       # File ini
```

## Conventions & Patterns

### Frontend (Next.js)

- **Router:** App Router (bukan Pages Router)
- **Language:** TypeScript strict mode
- **Styling:** Global CSS with design tokens (CSS custom properties) — NOT Tailwind. Jangan refactor ke Tailwind kecuali user request eksplisit.
- **Client vs Server components:** Tambahkan `'use client'` di atas file yang butuh useState/useEffect/event handlers. Screen pages yang interaktif harus client component.
- **Data fetching:** Pakai fetch API dari `src/lib/api.ts`. JANGAN hardcode URL backend, selalu pakai `process.env.NEXT_PUBLIC_API_URL`.
- **Types:** Definisikan types di `src/types/index.ts`. Harus mirror backend Pydantic schemas.

### Backend (FastAPI)

- **Language:** Python 3.11+, type hints wajib
- **Dependencies:** Dikelola via `pyproject.toml` (bukan requirements.txt)
- **Schemas:** Pydantic v2 di `app/schemas/` — untuk request/response validation
- **Models:** SQLAlchemy 2.0 (imperative style) di `app/models/` — untuk DB tables
- **Services:** Business logic di `app/services/`. API endpoints JANGAN berisi business logic — delegate ke service.
- **Config:** `app/config.py` pakai `pydantic-settings`. SEMUA config dari env vars. Jangan hardcode.
- **Database sessions:** Pakai `Depends(get_db)` dari `app/api/deps.py`.
- **Error handling:** Raise `HTTPException` dengan status code yang tepat. Gunakan `app/schemas/common.py::ErrorResponse`.
- **Logging:** Pakai `structlog` (JSON logs) — sudah setup di `app/main.py`.

### Feature Flags & Mock Mode

Project ini pakai feature flag untuk toggle antara mock data dan real API:

```python
# backend/app/config.py
USE_MOCK_WEBRISK: bool = True  # default: mock
```

Di `app/services/webrisk_client.py`:
```python
if settings.USE_MOCK_WEBRISK:
    return mock_response()
else:
    return google_webrisk_client.submit_uri(...)
```

**Saat integrasi real Web Risk API:** JANGAN hapus mock code. Cukup set `USE_MOCK_WEBRISK=false` di env. Mock tetap berguna untuk testing.

### API Contract

Frontend types (TypeScript) dan backend schemas (Pydantic) harus selalu in-sync. Setiap kali tambah/ubah endpoint:

1. Update Pydantic schema di `backend/app/schemas/`
2. Update TypeScript type di `frontend/src/types/index.ts`
3. Update API client di `frontend/src/lib/api.ts`

Ada tools untuk auto-generate TS types dari FastAPI OpenAPI spec (mis. `openapi-typescript`). Pertimbangkan setup kalau team-nya besar.

## Development Tasks

### Menambah endpoint baru

Contoh: tambah endpoint `PATCH /api/v1/submissions/{id}/approve`.

1. **Schema** (`backend/app/schemas/submission.py`):
   ```python
   class SubmissionApproveRequest(BaseModel):
       reviewed_by: str
       notes: str | None = None
   ```

2. **Service** (`backend/app/services/submission_service.py`):
   ```python
   def approve_submission(db, submission_id, reviewed_by, notes):
       submission = db.get(Submission, submission_id)
       if not submission:
           raise HTTPException(404, "Not found")
       submission.status = "approved"
       submission.reviewed_by = reviewed_by
       submission.review_notes = notes
       db.commit()
       return submission
   ```

3. **Endpoint** (`backend/app/api/v1/submissions.py`):
   ```python
   @router.patch("/{submission_id}/approve", response_model=SubmissionResponse)
   def approve(submission_id: str, body: SubmissionApproveRequest, db: Session = Depends(get_db)):
       return submission_service.approve_submission(db, submission_id, body.reviewed_by, body.notes)
   ```

4. **Frontend type** (`frontend/src/types/index.ts`):
   ```typescript
   export interface SubmissionApproveRequest {
     reviewedBy: string;
     notes?: string;
   }
   ```

5. **Frontend client** (`frontend/src/lib/api.ts`):
   ```typescript
   export async function approveSubmission(id: string, data: SubmissionApproveRequest) {
     return request(`/v1/submissions/${id}/approve`, { method: 'PATCH', body: data });
   }
   ```

### Menambah komponen UI

- Pecah halaman monolitik di `src/app/*/page.tsx` jadi komponen kecil di `src/components/`
- Gunakan struktur: `src/components/<screen>/<ComponentName>.tsx`
- Contoh: `src/components/dashboard/KpiCard.tsx`, `src/components/submit/ThreatTypePicker.tsx`
- Component props wajib typed dengan interface/type alias

### Menambah database migration

```bash
cd backend
# setelah edit models/
alembic revision --autogenerate -m "add review_notes to submissions"
# inspect generated migration di migrations/versions/
alembic upgrade head
```

### Testing Google Web Risk integration (real API)

1. Dapatkan Google Cloud project + enable Web Risk API (ada free tier)
2. Buat service account dengan role `Web Risk Submitter`
3. Download JSON key, simpan di tempat aman di luar repo
4. Update `backend/.env`:
   ```
   USE_MOCK_WEBRISK=false
   GOOGLE_APPLICATION_CREDENTIALS=/absolute/path/to/key.json
   GOOGLE_WEBRISK_PROJECT_ID=your-project-id
   ```
5. Restart backend
6. Submit test URL di frontend

⚠️ JANGAN commit service account key ke git. `.gitignore` sudah include `*.json` di folder `secrets/`.

## Migration ke GCP

Lihat [docs/deployment/gcp.md](./docs/deployment/gcp.md) untuk step-by-step. Ringkasan:

1. **Setup GCP project:** enable Cloud Run, Cloud SQL, Memorystore, Secret Manager, Artifact Registry
2. **Container:** build & push frontend+backend Docker images ke Artifact Registry
3. **Database:** create Cloud SQL instance, run Alembic migrations
4. **Secrets:** upload env vars ke Secret Manager
5. **Deploy:** deploy Cloud Run services dengan env vars dari Secret Manager
6. **Web Risk auth:** pakai Workload Identity (tidak perlu JSON key lagi)

Untuk first-time setup ada Terraform di `infrastructure/gcp/` (akan dibuat saat ready).

## Known Issues / TODO

- [ ] Authentication belum di-implement (saat ini semua user dummy dari mock)
- [ ] Batch upload CSV/TXT belum parsing file beneran (saat ini load sample)
- [ ] Rate limiting belum ada
- [ ] Frontend belum ada komponen breakdown dari monolitik pages (Claude Code: refactor ini)
- [ ] Test coverage minimal — tambah pytest + Vitest/Playwright
- [ ] CI/CD (GitHub Actions) belum setup
- [ ] Struktur monolitik `page.tsx` perlu di-refactor jadi komponen kecil (lihat Development Tasks above)

## Design Language (Frontend)

File `src/app/globals.css` berisi design system lengkap dengan:

- **Color tokens:** `--blue-600` (primary), `--success-600`, `--red-600`, `--amber-600`, dll
- **Neutral palette:** `--ink-050` s.d. `--ink-900`
- **Typography:** Inter (body) + JetBrains Mono (code/monospace)
- **Components:** kpi card, panel, table, badge, threat pill, form controls, timeline, wizard stepper, dll

**JANGAN ubah design tokens tanpa diskusi.** Kalau butuh warna/ukuran baru, tambahkan token baru, jangan hardcode.

## Bug yang Sudah Difix dari Source HTML Asli

Source HTML asli punya typo:
- `setTeameout` → seharusnya `setTimeout`
- `Teameline` → seharusnya `Timeline`

Kedua bug ini sudah difix di kode React/TypeScript.

## Referensi External

- Next.js App Router: https://nextjs.org/docs/app
- FastAPI: https://fastapi.tiangolo.com
- SQLAlchemy 2.0: https://docs.sqlalchemy.org/en/20/
- Pydantic v2: https://docs.pydantic.dev
- Google Web Risk API: https://cloud.google.com/web-risk/docs
- Google Web Risk Python client: https://cloud.google.com/python/docs/reference/webrisk/latest

## Catatan untuk Claude Code

Saat user minta tambah fitur:
1. Baca dulu `docs/api.md` untuk lihat pola API yang sudah ada
2. Ikuti conventions di atas — especially: feature flags, service layer, typed schemas
3. Tambah type di SEMUA layer (Pydantic + TypeScript) supaya end-to-end type-safe
4. Update dokumentasi kalau menambah endpoint baru
5. Pastikan tetap cloud-ready — tidak ada hardcoded path/URL/secret

Saat user minta deploy ke GCP:
1. Cek prasyarat di `docs/deployment/gcp.md`
2. Bantu setup Terraform/gcloud commands
3. Pastikan env vars ter-migrate ke Secret Manager
4. Pastikan Dockerfile di-build arch `linux/amd64` (Cloud Run)
