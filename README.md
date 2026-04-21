# Web Risk Portal

Dashboard operasi untuk melaporkan URL berbahaya ke Google Web Risk API.

**Stack:**
- **Frontend:** Next.js 14 + TypeScript + React
- **Backend:** Python 3.11 + FastAPI + PostgreSQL
- **Target deployment:** Google Cloud Platform (Cloud Run + Cloud SQL)

---

## Quick Start

### Prasyarat

- **Node.js 20+** → [download](https://nodejs.org)
- **Python 3.11+** → [download](https://www.python.org/downloads/)
- **Docker Desktop** → [download](https://www.docker.com/products/docker-desktop) (untuk PostgreSQL & Redis)
- **Git**

### Jalankan Pertama Kali

```bash
# 1. Clone & masuk ke project
git clone <your-repo-url>
cd webrisk-portal

# 2. Start database dengan Docker
docker compose up -d postgres

# 3. Setup backend
cd backend
python -m venv venv
source venv/bin/activate  # di Windows: venv\Scripts\activate
pip install -e ".[dev]"
cp .env.example .env
alembic upgrade head       # run DB migrations
python -m app.mock.seed    # populate mock data
uvicorn app.main:app --reload --port 8000

# Backend jalan di http://localhost:8000
# OpenAPI docs otomatis di http://localhost:8000/docs

# 4. Setup frontend (di terminal baru)
cd frontend
npm install
cp .env.local.example .env.local
npm run dev

# Frontend jalan di http://localhost:3000
```

Buka browser: **http://localhost:3000**

### Jalankan Semua dengan Docker (alternatif)

```bash
docker compose up
```

---

## Arsitektur

### Fase 1: Local Development (sekarang)

```
┌────────────────────────────────────────────────────────┐
│  LAPTOP ANDA                                            │
│                                                          │
│  Next.js :3000  ──HTTP──▶  FastAPI :8000                │
│                                   │                      │
│                            ┌──────┴──────┐              │
│                            ▼             ▼              │
│                       PostgreSQL   Mock WebRisk         │
│                       (Docker)     (dummy data)         │
└────────────────────────────────────────────────────────┘
```

### Fase 2: Production di GCP (target)

```
┌────────────────────────────────────────────────────────┐
│  GCP PROJECT: webrisk-portal-prod                       │
│                                                          │
│  Cloud Run (Next.js)  ──▶  Cloud Run (FastAPI)          │
│                                   │                      │
│                            ┌──────┴──────┐              │
│                            ▼             ▼              │
│                        Cloud SQL     Google Web         │
│                       (PostgreSQL)   Risk API (real)    │
└────────────────────────────────────────────────────────┘
```

> **Note:** Redis/Memorystore akan ditambah kalau butuh (batch besar >1000 URLs,
> caching untuk high traffic, atau rate limiting). Saat ini pakai FastAPI
> `BackgroundTasks` untuk async work — built-in, tidak perlu infrastruktur tambahan.

Detail migrasi: lihat [docs/deployment/gcp.md](./docs/deployment/gcp.md)

---

## Struktur Project

```
webrisk-portal/
├── frontend/               Next.js + TypeScript + React
├── backend/                FastAPI + SQLAlchemy + Pydantic
├── docs/                   Dokumentasi (deployment, API, dll)
├── docker-compose.yml      Orchestrate all services for local dev
├── CLAUDE.md               Context untuk Claude Code
└── README.md               File ini
```

Detail struktur: lihat [CLAUDE.md](./CLAUDE.md).

---

## Workflow Development

### Tambah fitur baru

1. Diskusikan requirement di issue tracker
2. Tambah types di `frontend/src/types/` DAN `backend/app/schemas/`
3. Implement endpoint di `backend/app/api/v1/`
4. Implement UI di `frontend/src/app/`
5. Test end-to-end

### Ganti dari mock ke real Google Web Risk API

1. Dapatkan Google Cloud project + enable Web Risk API
2. Download service account JSON key
3. Di `backend/.env`: set `USE_MOCK_WEBRISK=false` dan `GOOGLE_APPLICATION_CREDENTIALS=/path/to/key.json`
4. Restart backend

### Tambah endpoint baru

Lihat contoh di `backend/app/api/v1/submissions.py`. Pattern-nya:
1. Tambah Pydantic schema di `app/schemas/`
2. Tambah service method di `app/services/`
3. Tambah endpoint di `app/api/v1/<resource>.py`
4. Register router di `app/main.py`

### Database migrations

```bash
cd backend
alembic revision --autogenerate -m "deskripsi perubahan"
alembic upgrade head
```

---

## Testing

```bash
# Backend
cd backend
pytest

# Frontend
cd frontend
npm run test       # (belum di-setup, tambahkan Vitest/Playwright sesuai kebutuhan)
```

---

## Deployment

**Local:** `docker compose up` atau manual (lihat Quick Start)
**Staging GCP:** lihat [docs/deployment/gcp.md](./docs/deployment/gcp.md)
**Production GCP:** lihat [docs/deployment/gcp.md](./docs/deployment/gcp.md)

---

## Dokumentasi Lain

- [CLAUDE.md](./CLAUDE.md) — Context & instruksi untuk Claude Code
- [docs/deployment/gcp.md](./docs/deployment/gcp.md) — Migrasi ke GCP
- [docs/architecture.md](./docs/architecture.md) — Detail arsitektur
- [docs/api.md](./docs/api.md) — Kontrak API frontend ↔ backend
- Backend OpenAPI docs: http://localhost:8000/docs (setelah backend jalan)

---

## Troubleshooting

**Backend gagal start — `ImportError`:**
Pastikan sudah `pip install -e ".[dev]"` di dalam venv yang aktif.

**Frontend gagal fetch ke backend — CORS error:**
Pastikan `FRONTEND_ORIGIN=http://localhost:3000` di `backend/.env`.

**Database error — `connection refused`:**
Pastikan Docker berjalan dan PostgreSQL container up: `docker compose ps`.

**Port sudah dipakai:**
- Frontend default 3000 → ubah: `npm run dev -- -p 3001`
- Backend default 8000 → ubah: `uvicorn app.main:app --port 8001`

---

## License

Internal — untuk keperluan perusahaan.
