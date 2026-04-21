// HTTP client untuk backend API.
// Semua endpoint harus diakses lewat file ini — JANGAN hardcode URL di component.

import type {
  PaginatedResponse,
  StatsSummary,
  Submission,
  SubmissionBatchCreate,
  SubmissionBatchResponse,
  SubmissionCreate,
  SubmissionStatus,
  SubmissionSource,
  ThreatType,
} from '@/types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

class ApiError extends Error {
  status: number;
  body: unknown;
  constructor(status: number, message: string, body: unknown = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

async function request<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    query?: Record<string, string | number | boolean | undefined>;
  } = {},
): Promise<T> {
  const { method = 'GET', body, query } = options;

  // Build URL with query params
  let url = `${API_URL}${path}`;
  if (query) {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') {
        params.set(k, String(v));
      }
    }
    const qs = params.toString();
    if (qs) url += `?${qs}`;
  }

  const res = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });

  if (!res.ok) {
    let errorBody: unknown = null;
    try {
      errorBody = await res.json();
    } catch {
      errorBody = await res.text();
    }
    throw new ApiError(res.status, `${method} ${path} failed: ${res.status}`, errorBody);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

// ==================== Submissions ====================

export const submissions = {
  create(payload: SubmissionCreate) {
    return request<Submission>('/api/v1/submissions', { method: 'POST', body: payload });
  },

  createBatch(payload: SubmissionBatchCreate) {
    return request<SubmissionBatchResponse>('/api/v1/submissions/batch', {
      method: 'POST',
      body: payload,
    });
  },

  list(params: {
    status?: SubmissionStatus;
    threat_type?: ThreatType;
    source?: SubmissionSource;
    search?: string;
    page?: number;
    page_size?: number;
  } = {}) {
    return request<PaginatedResponse<Submission>>('/api/v1/submissions', { query: params });
  },

  get(id: string) {
    return request<Submission>(`/api/v1/submissions/${id}`);
  },

  approve(id: string, reviewer: string, notes?: string) {
    return request<Submission>(`/api/v1/submissions/${id}/approve`, {
      method: 'PATCH',
      query: { reviewer, notes },
    });
  },

  reject(id: string, reviewer: string, notes?: string) {
    return request<Submission>(`/api/v1/submissions/${id}/reject`, {
      method: 'PATCH',
      query: { reviewer, notes },
    });
  },
};

// ==================== Stats ====================

export const stats = {
  summary() {
    return request<StatsSummary>('/api/v1/stats/summary');
  },
};

// ==================== Web Risk ====================

export const webrisk = {
  check(url: string) {
    return request<{
      url: string;
      is_threat: boolean;
      threats: string[];
      checked_at: string;
    }>('/api/v1/webrisk/check', { method: 'POST', body: { url } });
  },
};

// ==================== Health ====================

export const health = {
  check() {
    return request<{ status: string; app_env: string; use_mock_webrisk: boolean }>('/health');
  },
};

export { ApiError };
