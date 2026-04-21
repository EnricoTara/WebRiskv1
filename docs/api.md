# API Reference

Base URL:
- Local: `http://localhost:8000`
- Staging/Prod: sesuai Cloud Run URL (set di `NEXT_PUBLIC_API_URL`)

**Interactive docs:** backend otomatis generate OpenAPI docs di `/docs` dan `/redoc`. Gunakan itu sebagai source of truth — file ini cuma ringkasan human-friendly.

## Authentication

**Phase 1:** Belum ada. Semua endpoint public (dibatasi hanya via CORS).

**Phase 2 (TODO Claude Code):** JWT bearer token di header `Authorization: Bearer <token>`.

## Endpoints Summary

### Submissions

| Method | Path | Description |
|---|---|---|
| POST | `/api/v1/submissions` | Submit 1 URL |
| POST | `/api/v1/submissions/batch` | Submit up to 5000 URLs |
| GET | `/api/v1/submissions` | List submissions (paginated, filterable) |
| GET | `/api/v1/submissions/{id}` | Get 1 submission detail |
| PATCH | `/api/v1/submissions/{id}/approve` | Approve submission |
| PATCH | `/api/v1/submissions/{id}/reject` | Reject (mark as false positive) |

### Stats

| Method | Path | Description |
|---|---|---|
| GET | `/api/v1/stats/summary` | Dashboard KPIs + trends + quota |

### Web Risk

| Method | Path | Description |
|---|---|---|
| POST | `/api/v1/webrisk/check` | Check if URL is in blocklist (not submit) |

### Health

| Method | Path | Description |
|---|---|---|
| GET | `/health` | Liveness probe |
| GET | `/ready` | Readiness probe |
| GET | `/` | App info |

## Request/Response Examples

### Create submission

**Request:**
```http
POST /api/v1/submissions
Content-Type: application/json

{
  "url": "https://suspicious-site.example.com/phish",
  "threat_type": "SOCIAL_ENGINEERING",
  "priority": "NORMAL",
  "notes": "Detected in user-reported email",
  "submitter_name": "Security Analyst",
  "submitter_role": "SOC L2"
}
```

**Response (201 Created):**
```json
{
  "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "url": "https://suspicious-site.example.com/phish",
  "threat_type": "SOCIAL_ENGINEERING",
  "priority": "NORMAL",
  "status": "PENDING",
  "source": "PORTAL",
  "notes": "Detected in user-reported email",
  "confidence": null,
  "submitter_name": "Security Analyst",
  "submitter_role": "SOC L2",
  "operation_id": "projects/webrisk-mock/operations/abc123",
  "created_at": "2026-04-20T09:14:32.000Z",
  "updated_at": "2026-04-20T09:14:32.000Z",
  "reviewed_at": null
}
```

### List submissions

**Request:**
```http
GET /api/v1/submissions?status=APPROVED&page=1&page_size=50
```

**Response (200 OK):**
```json
{
  "items": [...],  // array of Submission
  "total": 9412,
  "page": 1,
  "page_size": 50,
  "total_pages": 189
}
```

### Dashboard stats

**Request:**
```http
GET /api/v1/stats/summary
```

**Response (200 OK):**
```json
{
  "kpis": {
    "total_submissions": { "label": "Total submission", "value": 12847, ... },
    "approved": { "label": "Approved by Google", "value": 9412, ... },
    "pending_review": { "label": "Menunggu review", "value": 247, ... },
    "rejected": { "label": "Ditolak / False Positive", "value": 188, ... }
  },
  "threat_distribution": [
    { "threat_type": "MALWARE", "label": "Malware", "count": 668, "percentage": 52.0 },
    { "threat_type": "SOCIAL_ENGINEERING", "label": "Social Engineering", "count": 334, "percentage": 26.0 }
  ],
  "trend": {
    "range_days": 30,
    "points": [
      { "date": "2026-03-22", "submitted": 42, "approved": 31 },
      ...
    ],
    "avg_30d": 42.8
  },
  "quota": {
    "used": 13875,
    "remaining": 6125,
    "total_quota": 20000,
    "percent_used": 69.4,
    "avg_per_day": 693,
    "projected_end_of_period": 20790,
    "over_quota": true,
    "period_resets_at": "2026-05-01"
  }
}
```

## Error Format

Semua error mengikuti format:

```json
{
  "error": "validation_error",
  "message": "URL scheme must be http or https",
  "details": { "field": "url" }
}
```

Status codes:
- `400` Bad Request — validation error
- `404` Not Found — resource tidak ada
- `409` Conflict — duplicate (mis. URL sudah di-submit)
- `422` Unprocessable Entity — Pydantic validation fail
- `500` Internal Server Error — unexpected

## Enums Reference

### ThreatType
- `MALWARE`
- `SOCIAL_ENGINEERING`
- `UNWANTED_SOFTWARE`
- `POTENTIALLY_HARMFUL_APPLICATION`
- `EXTENDED_COVERAGE`

### SubmissionStatus
- `SUBMITTED` — baru masuk ke sistem, belum ke Google
- `PENDING` — sudah di Google, sedang review
- `APPROVED` — disetujui Google, masuk blocklist
- `REJECTED` — false positive
- `AUTO_BLOCKED` — langsung blocked (high-confidence match)

### SubmissionPriority
- `NORMAL`
- `HIGH`

### SubmissionSource
- `PORTAL` — manual submission via UI
- `API` — programmatic via REST
- `SIEM` — auto-ingested dari SIEM feed

## Testing dengan curl

```bash
# Health check
curl http://localhost:8000/health

# List 10 latest submissions
curl "http://localhost:8000/api/v1/submissions?page_size=10"

# Create submission
curl -X POST http://localhost:8000/api/v1/submissions \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://test-bad-site.example.com/phish",
    "threat_type": "SOCIAL_ENGINEERING",
    "submitter_name": "Test User"
  }'

# Dashboard stats
curl http://localhost:8000/api/v1/stats/summary | jq
```

## Testing dengan Thunder Client (VS Code)

Extension sudah ter-suggest di `.vscode/extensions.json`. Buka Thunder Client panel, import dari `http://localhost:8000/openapi.json` untuk auto-populate semua endpoint.
