# Local Development Setup

Panduan lengkap untuk menjalankan Web Risk Portal di laptop Anda.

## Prasyarat

### 1. Install Node.js 20+

- **Windows/Mac:** https://nodejs.org (LTS version)
- **Linux:** `curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - && sudo apt install nodejs`

Verifikasi:
```bash
node --version   # Harus v20.x atau lebih tinggi
npm --version
```

### 2. Install Python 3.11+

- **Windows:** https://python.org/downloads (jangan lupa centang "Add to PATH")
- **Mac:** `brew install python@3.11`
- **Linux:** `sudo apt install python3.11 python3.11-venv`

Verifikasi:
```bash
python --version       # atau python3 --version
```

### 3. Install Docker Desktop

https://docker.com/products/docker-desktop

Verifikasi:
```bash
docker --version
docker compose version
```

### 4. Install Git

- **Windows:** https://git-scm.com/downloads
- **Mac:** `brew install git` (biasanya sudah ter-install)
- **Linux:** `sudo apt install git`

### 5. Install VS Code

https://code.visualstudio.com

## Setup Project

### Step 1: Extract ZIP & buka di VS Code

```bash
cd /path/to/extracted/webrisk-portal
code .
```

Saat VS Code terbuka, akan muncul popup "Install recommended extensions" — klik **Install**. Ini akan install semua extension yang dibutuhkan.

### Step 2: Start database

Buka terminal di VS Code (Ctrl+` / Cmd+`):

```bash
docker compose up -d postgres
```

Verifikasi PostgreSQL jalan:
```bash
docker compose ps
```
Harus lihat `webrisk-postgres` dengan status "running (healthy)".

### Step 3: Setup backend

Di terminal baru:

```bash
cd backend

# Buat virtual environment
python -m venv venv

# Aktifkan venv
# Windows:
venv\Scripts\activate
# Mac/Linux:
source venv/bin/activate

# Install dependencies
pip install -e ".[dev]"

# Copy env file
cp .env.example .env

# Run migrations (buat tabel)
alembic upgrade head

# Populate 300 mock submissions
python -m app.mock.seed
```

Output terakhir harus: `✅ Seeding done`

### Step 4: Run backend

Di terminal yang sama (venv masih aktif):

```bash
uvicorn app.main:app --reload
```

Backend jalan di http://localhost:8000

Test:
- Browser: http://localhost:8000 — tampilkan info app
- Browser: http://localhost:8000/docs — interactive API documentation
- Browser: http://localhost:8000/health — `{"status":"ok",...}`

### Step 5: Setup frontend

Buka terminal baru (biarkan backend terus jalan):

```bash
cd frontend

npm install

cp .env.local.example .env.local
```

### Step 6: Run frontend

```bash
npm run dev
```

Frontend jalan di http://localhost:3000

**Buka browser: http://localhost:3000 → Dashboard siap pakai!** 🎉

## Struktur Terminal yang Harus Jalan

```
Terminal 1: Database
$ docker compose up -d postgres   (sekali, jalan di background)

Terminal 2: Backend
$ cd backend
$ source venv/bin/activate
$ uvicorn app.main:app --reload

Terminal 3: Frontend
$ cd frontend
$ npm run dev
```

Atau gunakan VS Code Run menu:
- **Run** → **Start Debugging** → "Full Stack (Backend + Frontend)"
- Ini akan jalankan backend + frontend sekaligus

## Daily Workflow

Setelah setup pertama kali, routine harian:

```bash
# 1. Pastikan Docker jalan
docker compose up -d postgres

# 2. Terminal backend
cd backend
source venv/bin/activate
uvicorn app.main:app --reload

# 3. Terminal frontend (baru)
cd frontend
npm run dev
```

Atau di VS Code, tekan **F5** → pilih "Full Stack (Backend + Frontend)".

## Berhenti Kerja

```bash
# Stop backend: Ctrl+C di terminal backend
# Stop frontend: Ctrl+C di terminal frontend
# Stop database:
docker compose down
```

Data di PostgreSQL tersimpan di Docker volume — tidak hilang saat stop.

## Reset Everything

Kalau mau reset total (hapus semua data):

```bash
docker compose down -v   # -v = hapus volume juga
docker compose up -d postgres
cd backend
alembic upgrade head
python -m app.mock.seed
```

## Troubleshooting

### Port 5432 sudah dipakai (PostgreSQL)

Mungkin sudah ada PostgreSQL yang jalan di laptop Anda. Pilihan:
- Stop PostgreSQL yang existing: `sudo service postgresql stop` (Linux)
- Atau ubah port di `docker-compose.yml`: `"5433:5432"` dan update `DATABASE_URL` di `backend/.env`

### Port 8000 atau 3000 sudah dipakai

```bash
# Backend di port lain
uvicorn app.main:app --reload --port 8001
# Lalu update NEXT_PUBLIC_API_URL di frontend/.env.local

# Frontend di port lain
npm run dev -- -p 3001
# Lalu update FRONTEND_ORIGIN di backend/.env
```

### CORS error di browser

Pastikan `FRONTEND_ORIGIN` di `backend/.env` match dengan URL frontend. Restart backend setelah ubah `.env`.

### `ModuleNotFoundError: No module named 'app'`

Venv belum aktif, atau `pip install -e ".[dev]"` belum dijalankan. Aktifkan venv dulu:
```bash
source backend/venv/bin/activate   # Mac/Linux
backend\venv\Scripts\activate      # Windows
```

### Alembic error: relation "submissions" already exists

Database sudah ada table. Reset:
```bash
docker compose down -v
docker compose up -d postgres
sleep 3
alembic upgrade head
```

### Frontend build error: Cannot find module '@/...'

Path alias `@/*` butuh `tsconfig.json` ter-setup dengan benar. Sudah disetup di `frontend/tsconfig.json`.

Pastikan jalankan command dari folder `frontend/`, bukan dari root.

### Docker Desktop tidak jalan

- **Windows/Mac:** Buka Docker Desktop app, tunggu sampai status "Docker Desktop is running"
- **Linux:** `sudo systemctl start docker`

## Next Step

Setelah semua jalan, lanjut ke [Claude Code setup](../../CLAUDE.md) untuk mulai development.
