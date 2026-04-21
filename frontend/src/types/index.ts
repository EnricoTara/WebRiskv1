// TypeScript types — mirror backend Pydantic schemas.
// Keep in sync when backend schemas change.

export type ThreatType =
  | 'MALWARE'
  | 'SOCIAL_ENGINEERING'
  | 'UNWANTED_SOFTWARE'
  | 'POTENTIALLY_HARMFUL_APPLICATION'
  | 'EXTENDED_COVERAGE';

export type SubmissionStatus =
  | 'SUBMITTED'
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'AUTO_BLOCKED';

export type SubmissionPriority = 'NORMAL' | 'HIGH';

export type SubmissionSource = 'PORTAL' | 'API' | 'SIEM';

export interface Submission {
  id: string;
  url: string;
  threat_type: ThreatType | null;
  priority: SubmissionPriority;
  status: SubmissionStatus;
  source: SubmissionSource;
  notes: string | null;
  confidence: number | null;
  submitter_name: string;
  submitter_role: string | null;
  operation_id: string | null;
  created_at: string;
  updated_at: string;
  reviewed_at: string | null;
}

export interface SubmissionCreate {
  url: string;
  threat_type?: ThreatType | null;
  priority?: SubmissionPriority;
  notes?: string;
  submitter_name: string;
  submitter_role?: string;
}

export interface SubmissionBatchItem {
  url: string;
  threat_type?: ThreatType | null;
}

export interface SubmissionBatchCreate {
  items: SubmissionBatchItem[];
  priority?: SubmissionPriority;
  submitter_name: string;
  submitter_role?: string;
}

export interface SubmissionBatchResponse {
  batch_id: string;
  total: number;
  valid: number;
  errors: number;
  accepted: Submission[];
  error_items: Array<{ index: number; url: string; error: string }>;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

// ==================== Stats ====================

export interface KpiCard {
  label: string;
  value: number;
  unit: string | null;
  delta_percent: number | null;
  delta_direction: 'up' | 'down' | 'flat' | null;
  subtitle: string | null;
}

export interface DashboardStats {
  total_submissions: KpiCard;
  approved: KpiCard;
  pending_review: KpiCard;
  rejected: KpiCard;
}

export interface ThreatTypeBreakdown {
  threat_type: string;
  label: string;
  count: number;
  percentage: number;
  delta_percent: number | null;
}

export interface TrendPoint {
  date: string;
  submitted: number;
  approved: number;
}

export interface TrendData {
  range_days: number;
  points: TrendPoint[];
  avg_30d: number;
}

export interface QuotaUsage {
  used: number;
  remaining: number;
  total_quota: number;
  percent_used: number;
  avg_per_day: number;
  projected_end_of_period: number;
  over_quota: boolean;
  period_resets_at: string;
}

export interface StatsSummary {
  kpis: DashboardStats;
  threat_distribution: ThreatTypeBreakdown[];
  trend: TrendData;
  quota: QuotaUsage;
}
