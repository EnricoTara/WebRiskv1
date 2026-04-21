# GCP Deployment Guide

Panduan lengkap deploy Web Risk Portal ke Google Cloud Platform.

## Kapan Mulai Deploy ke GCP?

**Jangan terburu-buru.** Baca checklist ini dulu. Deploy ke cloud ketika:

- [ ] Semua 4 screens (Dashboard, Submit, History, Reports) berfungsi end-to-end di lokal
- [ ] Mock data sudah bisa diganti ke real backend data
- [ ] Database schema sudah stabil (minimal 2 minggu tidak ada migration besar)
- [ ] Authentication/authorization basic sudah ada (minimal username/password atau Google SSO)
- [ ] Minimal 3-5 user internal sudah test via laptop lokal
- [ ] Ada backup plan (kalau deploy gagal, bisa rollback cepat)

Kalau belum, **tunda deploy**. Fokus ke fitur dulu di lokal.

## Arsitektur Target di GCP

```
┌──────────────────────────────────────────────────────────┐
│  GCP PROJECT: webrisk-portal-prod (atau -staging)        │
│                                                            │
│  Internet → Cloud Load Balancer (HTTPS + managed cert)   │
│                    │                                       │
│       ┌────────────┴────────────┐                         │
│       ▼                          ▼                         │
│  ┌────────┐                ┌────────┐                     │
│  │Cloud   │                │Cloud   │                     │
│  │Run     │  ──internal──▶ │Run     │                     │
│  │Next.js │                │FastAPI │                     │
│  └────────┘                └────┬───┘                     │
│                                  │                         │
│                    ┌─────────────┼──────────────┐         │
│                    ▼             ▼              ▼         │
│              ┌──────────┐  ┌──────────┐  ┌──────────┐    │
│              │Cloud SQL │  │ Secret   │  │  Web     │    │
│              │Postgres  │  │ Manager  │  │  Risk    │    │
│              └──────────┘  └──────────┘  │  API     │    │
│                                           └──────────┘    │
│                                                            │
│  Artifact Registry — container images                     │
│  Cloud Logging — all logs                                 │
│  Cloud Monitoring — uptime, alerts                        │
└──────────────────────────────────────────────────────────┘
```

## Prasyarat

### 1. Install Google Cloud SDK

https://cloud.google.com/sdk/docs/install

Verifikasi:
```bash
gcloud --version
```

### 2. Login & set default project

```bash
gcloud auth login
gcloud auth application-default login

# Buat project baru (atau pakai yang sudah ada)
gcloud projects create webrisk-portal-prod --name="Web Risk Portal"
gcloud config set project webrisk-portal-prod

# Enable billing (manual via console — wajib untuk Cloud SQL)
# https://console.cloud.google.com/billing
```

### 3. Enable required APIs

```bash
gcloud services enable \
  run.googleapis.com \
  sqladmin.googleapis.com \
  secretmanager.googleapis.com \
  artifactregistry.googleapis.com \
  cloudbuild.googleapis.com \
  webrisk.googleapis.com \
  vpcaccess.googleapis.com
```

Estimasi setup pertama kali: **2-3 menit** (API enablement async).

## Langkah 1: Buat Cloud SQL (PostgreSQL)

```bash
# Create instance (ukuran kecil untuk staging, upgrade nanti untuk production)
gcloud sql instances create webrisk-db \
  --database-version=POSTGRES_16 \
  --tier=db-f1-micro \
  --region=asia-southeast2 \
  --network=default \
  --root-password="$(openssl rand -base64 32)"

# Create database
gcloud sql databases create webrisk --instance=webrisk-db

# Create dedicated user
DB_PASSWORD=$(openssl rand -base64 32)
echo "DB password: $DB_PASSWORD"  # SIMPAN INI
gcloud sql users create webrisk_app \
  --instance=webrisk-db \
  --password="$DB_PASSWORD"

# Get connection name (format: PROJECT:REGION:INSTANCE)
gcloud sql instances describe webrisk-db --format='value(connectionName)'
# Output: webrisk-portal-prod:asia-southeast2:webrisk-db
```

**Estimasi biaya:** db-f1-micro ≈ $7-10/bulan. Untuk production, upgrade ke db-custom-1-3840 (~$25/bulan) atau lebih besar.

## Langkah 2: Buat Artifact Registry

Untuk menyimpan Docker images:

```bash
gcloud artifacts repositories create webrisk-containers \
  --repository-format=docker \
  --location=asia-southeast2 \
  --description="Web Risk Portal container images"

# Configure Docker authentication
gcloud auth configure-docker asia-southeast2-docker.pkg.dev
```

## Langkah 3: Upload Secrets ke Secret Manager

**Jangan taruh secret di Cloud Run environment variables biasa.** Pakai Secret Manager.

```bash
# Database URL
echo -n "postgresql://webrisk_app:${DB_PASSWORD}@/webrisk?host=/cloudsql/webrisk-portal-prod:asia-southeast2:webrisk-db" | \
  gcloud secrets create database-url --data-file=-

# Secret key untuk JWT/session
openssl rand -base64 48 | \
  gcloud secrets create secret-key --data-file=-

# Kalau sudah punya service account untuk Web Risk, upload JSON-nya:
# (NOTE: di GCP Cloud Run, lebih baik pakai Workload Identity — skip step ini)
```

## Langkah 4: Setup Service Account untuk Web Risk

Pakai **Workload Identity** (rekomendasi GCP best practice) — tidak perlu JSON key file.

```bash
# Buat service account
gcloud iam service-accounts create webrisk-backend \
  --display-name="Web Risk Backend"

# Grant role untuk Web Risk API
gcloud projects add-iam-policy-binding webrisk-portal-prod \
  --member="serviceAccount:webrisk-backend@webrisk-portal-prod.iam.gserviceaccount.com" \
  --role="roles/webrisk.submitter"

# Grant access ke Cloud SQL
gcloud projects add-iam-policy-binding webrisk-portal-prod \
  --member="serviceAccount:webrisk-backend@webrisk-portal-prod.iam.gserviceaccount.com" \
  --role="roles/cloudsql.client"

# Grant access ke Secret Manager
gcloud projects add-iam-policy-binding webrisk-portal-prod \
  --member="serviceAccount:webrisk-backend@webrisk-portal-prod.iam.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"
```

## Langkah 5: Build & Push Images

### Build backend

```bash
cd backend

# Tag image
IMAGE_BACKEND=asia-southeast2-docker.pkg.dev/webrisk-portal-prod/webrisk-containers/backend:latest

# Build untuk platform linux/amd64 (wajib untuk Cloud Run)
docker build --platform linux/amd64 -t $IMAGE_BACKEND .

# Push
docker push $IMAGE_BACKEND
```

Atau pakai Cloud Build (lebih cepat, build di cloud):
```bash
gcloud builds submit --tag $IMAGE_BACKEND
```

### Build frontend

```bash
cd frontend

IMAGE_FRONTEND=asia-southeast2-docker.pkg.dev/webrisk-portal-prod/webrisk-containers/frontend:latest

# NEXT_PUBLIC_API_URL di-bake saat build time (Next.js baking)
docker build --platform linux/amd64 \
  --build-arg NEXT_PUBLIC_API_URL=https://api.webrisk-portal.com \
  -t $IMAGE_FRONTEND .

docker push $IMAGE_FRONTEND
```

## Langkah 6: Deploy Backend ke Cloud Run

```bash
gcloud run deploy webrisk-backend \
  --image=$IMAGE_BACKEND \
  --region=asia-southeast2 \
  --platform=managed \
  --service-account=webrisk-backend@webrisk-portal-prod.iam.gserviceaccount.com \
  --add-cloudsql-instances=webrisk-portal-prod:asia-southeast2:webrisk-db \
  --set-env-vars="APP_ENV=production,DEBUG=false,USE_MOCK_WEBRISK=false,GOOGLE_WEBRISK_PROJECT_ID=webrisk-portal-prod,FRONTEND_ORIGIN=https://webrisk-portal.com" \
  --set-secrets="DATABASE_URL=database-url:latest,SECRET_KEY=secret-key:latest" \
  --memory=1Gi \
  --cpu=1 \
  --min-instances=1 \
  --max-instances=10 \
  --port=8000 \
  --allow-unauthenticated
```

**Penting:** `--min-instances=1` supaya tidak cold start setiap request. Kalau budget terbatas, bisa `--min-instances=0` (cold start ~2-3 detik).

Setelah deploy, run migrations via Cloud Run job (one-shot):

```bash
gcloud run jobs create webrisk-migrate \
  --image=$IMAGE_BACKEND \
  --region=asia-southeast2 \
  --service-account=webrisk-backend@webrisk-portal-prod.iam.gserviceaccount.com \
  --set-cloudsql-instances=webrisk-portal-prod:asia-southeast2:webrisk-db \
  --set-secrets="DATABASE_URL=database-url:latest" \
  --command="alembic" \
  --args="upgrade,head"

gcloud run jobs execute webrisk-migrate --region=asia-southeast2 --wait
```

Get backend URL:
```bash
gcloud run services describe webrisk-backend \
  --region=asia-southeast2 \
  --format='value(status.url)'
# Output: https://webrisk-backend-xxxxx-as.a.run.app
```

## Langkah 7: Deploy Frontend ke Cloud Run

```bash
gcloud run deploy webrisk-frontend \
  --image=$IMAGE_FRONTEND \
  --region=asia-southeast2 \
  --platform=managed \
  --memory=512Mi \
  --cpu=1 \
  --min-instances=1 \
  --max-instances=5 \
  --port=3000 \
  --allow-unauthenticated
```

Get frontend URL:
```bash
gcloud run services describe webrisk-frontend \
  --region=asia-southeast2 \
  --format='value(status.url)'
```

## Langkah 8: Custom Domain (Opsional tapi Recommended)

```bash
# Map domain ke frontend
gcloud beta run domain-mappings create \
  --service=webrisk-frontend \
  --domain=webrisk-portal.com \
  --region=asia-southeast2

# Map subdomain ke backend
gcloud beta run domain-mappings create \
  --service=webrisk-backend \
  --domain=api.webrisk-portal.com \
  --region=asia-southeast2
```

GCP kasih output DNS records (CNAME atau A record). Tambahkan ke DNS provider Anda.

Cloud Run otomatis provision SSL certificate — tunggu 15-60 menit sampai active.

## Langkah 9: Monitoring & Alerting

### Uptime checks

```bash
# Uptime check untuk backend
gcloud monitoring uptime create backend-uptime \
  --resource-type=uptime-url \
  --resource-labels="host=api.webrisk-portal.com,project_id=webrisk-portal-prod" \
  --path=/health
```

### Alert policies

Via Cloud Console: https://console.cloud.google.com/monitoring/alerting
- Error rate > 5% dalam 5 menit
- Latency p95 > 2 detik
- Cloud SQL CPU > 80%
- Disk usage > 85%

### Logs

Semua logs otomatis masuk ke Cloud Logging. Query:
```bash
gcloud logging read 'resource.type="cloud_run_revision" AND severity>=ERROR' --limit=50
```

## CI/CD dengan GitHub Actions

Buat `.github/workflows/deploy.yml`:

```yaml
name: Deploy to GCP

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: google-github-actions/auth@v2
        with:
          workload_identity_provider: projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/github/providers/github
          service_account: github-deployer@webrisk-portal-prod.iam.gserviceaccount.com

      - uses: google-github-actions/setup-gcloud@v2

      - name: Build & deploy backend
        run: |
          cd backend
          gcloud builds submit --tag asia-southeast2-docker.pkg.dev/webrisk-portal-prod/webrisk-containers/backend:${{ github.sha }}
          gcloud run deploy webrisk-backend \
            --image=asia-southeast2-docker.pkg.dev/webrisk-portal-prod/webrisk-containers/backend:${{ github.sha }} \
            --region=asia-southeast2

      - name: Build & deploy frontend
        run: |
          cd frontend
          gcloud builds submit --tag asia-southeast2-docker.pkg.dev/webrisk-portal-prod/webrisk-containers/frontend:${{ github.sha }}
          gcloud run deploy webrisk-frontend \
            --image=asia-southeast2-docker.pkg.dev/webrisk-portal-prod/webrisk-containers/frontend:${{ github.sha }} \
            --region=asia-southeast2
```

## Estimasi Biaya Bulanan

**Staging (low traffic):**
- Cloud Run: ~$5-10 (scale to zero)
- Cloud SQL db-f1-micro: ~$10
- Secret Manager: ~$0 (free tier)
- Artifact Registry: ~$1
- Cloud Logging: ~$0 (free tier)
- **Total: ~$15-25/bulan**

**Production (100-500 concurrent users):**
- Cloud Run (min 1 instance per service): ~$40-80
- Cloud SQL db-custom-1-3840: ~$25
- Load Balancer: ~$20
- Egress bandwidth: variable
- **Total: ~$100-200/bulan**

## Checklist Pre-Production

- [ ] All secrets di Secret Manager (tidak di env vars)
- [ ] Workload Identity untuk Web Risk (bukan JSON key)
- [ ] Cloud SQL backup enabled (weekly minimum)
- [ ] Custom domain + HTTPS cert active
- [ ] Uptime monitoring active
- [ ] Error alerts configured
- [ ] Log retention policy set (30-90 days)
- [ ] IAM roles minimal (principle of least privilege)
- [ ] VPC network isolation kalau butuh
- [ ] Rate limiting di application level
- [ ] DDoS protection (Cloud Armor) kalau public-facing

## Rollback Plan

Kalau deploy baru bermasalah:

```bash
# List revisions
gcloud run revisions list --service=webrisk-backend --region=asia-southeast2

# Rollback ke revisi sebelumnya
gcloud run services update-traffic webrisk-backend \
  --to-revisions=webrisk-backend-00005-abc=100 \
  --region=asia-southeast2
```

## Troubleshooting

### Backend error: "could not connect to server"

Cloud SQL connection belum ter-attach. Pastikan `--add-cloudsql-instances=...` ada di deploy command.

### Frontend: API calls gagal dengan CORS error

`FRONTEND_ORIGIN` di backend tidak match dengan URL production frontend. Update env var:
```bash
gcloud run services update webrisk-backend \
  --update-env-vars="FRONTEND_ORIGIN=https://webrisk-portal.com" \
  --region=asia-southeast2
```

### Slow first request (cold start)

Set `--min-instances=1` untuk backend dan frontend. Ada biaya tambahan tapi user experience jauh lebih baik.

### Docker build error: "exec format error" di Cloud Run

Image di-build untuk platform yang salah. Pakai `--platform linux/amd64` saat build di Mac Silicon.

## Referensi

- Cloud Run best practices: https://cloud.google.com/run/docs/tips
- Cloud SQL connection: https://cloud.google.com/sql/docs/postgres/connect-run
- Web Risk API docs: https://cloud.google.com/web-risk/docs
- Workload Identity: https://cloud.google.com/iam/docs/workload-identity-federation

## Next Step Setelah Production Live

- Setup Cloud CDN untuk static assets
- Enable Cloud Armor WAF
- Setup BigQuery export untuk analytics
- Implement feature flags dengan Firebase Remote Config
- Setup on-call rotation (PagerDuty / OpsGenie)
