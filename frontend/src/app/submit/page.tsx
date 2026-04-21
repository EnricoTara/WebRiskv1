'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { submissions, ApiError } from '@/lib/api';
import type { Submission, ThreatType, SubmissionPriority } from '@/types';

type FormState = 'form' | 'processing' | 'blocked';

const THREAT_OPTIONS: { value: ThreatType; label: string; color: string }[] = [
  { value: 'MALWARE', label: 'Malware', color: '#c5221f' },
  { value: 'SOCIAL_ENGINEERING', label: 'Social engineering', color: '#f9ab00' },
  { value: 'UNWANTED_SOFTWARE', label: 'Unwanted software', color: '#1a73e8' },
  { value: 'EXTENDED_COVERAGE', label: 'Extended coverage', color: '#9334e8' },
];

function formatDate(iso: string) {
  return (
    new Date(iso).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZone: 'Asia/Jakarta',
    }) + ' WIB'
  );
}

export default function SubmitPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'single' | 'batch'>('single');
  const [url, setUrl] = useState('');
  const [threatType, setThreatType] = useState<ThreatType | 'AUTO'>('AUTO');
  const [priority, setPriority] = useState<'normal' | 'high'>('normal');
  const [notes, setNotes] = useState('');
  const [formState, setFormState] = useState<FormState>('form');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Submission | null>(null);
  const [showBatchPreview, setShowBatchPreview] = useState(false);

  function validate(): string | null {
    if (!url.trim()) return 'URL tidak boleh kosong.';
    try {
      const u = new URL(url.trim());
      if (u.protocol !== 'http:' && u.protocol !== 'https:') {
        return 'URL harus diawali http:// atau https://';
      }
    } catch {
      return 'Format URL tidak valid. Harus diawali http:// atau https://';
    }
    return null;
  }

  async function handleSubmit() {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      const submission = await submissions.create({
        url: url.trim(),
        threat_type: threatType === 'AUTO' ? null : (threatType as ThreatType),
        priority: (priority === 'high' ? 'HIGH' : 'NORMAL') as SubmissionPriority,
        notes: notes.trim() || undefined,
        submitter_name: 'Security Analyst',
        submitter_role: 'SOC · TIER 2',
      });
      setResult(submission);
      setFormState(submission.status === 'AUTO_BLOCKED' ? 'blocked' : 'processing');
    } catch (err) {
      if (err instanceof ApiError) {
        // Try to surface the Pydantic validation detail if available
        const body = err.body as Record<string, unknown> | null;
        const detail = body?.detail;
        const detailStr =
          Array.isArray(detail)
            ? (detail as Array<{ loc: unknown[]; msg: string }>)
                .map((d) => `${d.loc?.slice(1).join('.')}: ${d.msg}`)
                .join('; ')
            : typeof detail === 'string'
            ? detail
            : null;
        setError(detailStr ?? `Submission gagal (${err.status}): ${err.message}`);
      } else {
        setError(
          err instanceof Error
            ? `Error: ${err.message}`
            : 'Terjadi kesalahan. Silakan coba lagi.',
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleReset() {
    setUrl('');
    setThreatType('AUTO');
    setPriority('normal');
    setNotes('');
    setError(null);
    setResult(null);
    setFormState('form');
    setShowBatchPreview(false);
  }

  const timelineDone = formState !== 'form';

  return (
    <main className="page screen active" data-screen="submit">
      {/* Breadcrumb */}
      <div className="breadcrumb">
        <span className="env">PROD · ap-southeast-1</span>
        <span>webrisk-ops / submission / new</span>
        <span className="sep">›</span>
        <span style={{ color: 'var(--ink-900)', fontFamily: "'Inter',sans-serif" }}>
          Submit malicious URL
        </span>
      </div>

      {/* Page header */}
      <div className="page-header">
        <div>
          <h1>Submit malicious URL</h1>
          <p className="sub">
            Report a URL to Google's Web Risk threat corpus. Submit a single URL or upload a batch
            of up to 5,000 URLs at once.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button className="btn btn-secondary">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
            Back to dashboard
          </button>
          <button className="btn btn-secondary">Save as draft</button>
        </div>
      </div>

      <div className="grid-submit">
        {/* ========== LEFT: form / success states ========== */}
        <div className="form-card" style={{ padding: '24px 28px 24px' }}>

          {/* ---- FORM STATE ---- */}
          {formState === 'form' && (
            <div id="sv2-form">
              {/* Submission limit */}
              <div className="sub-limit" role="group" aria-label="Submission limit usage">
                <div className="sub-limit-head">
                  <div className="sub-limit-title">
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M12 2a10 10 0 1 0 10 10" />
                      <path d="M12 2v10l6 3" />
                    </svg>
                    Submission Limit Usage
                    <span className="sub-limit-period">Monthly · resets May 01</span>
                  </div>
                  <div className="sub-limit-actions">
                    <span className="sub-limit-plan">
                      Plan: <strong>Enterprise 20k</strong>
                    </span>
                    <button type="button" className="sub-limit-upgrade">
                      Upgrade plan →
                    </button>
                  </div>
                </div>
                <div
                  className="sub-limit-bar"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={20000}
                  aria-valuenow={13875}
                >
                  <div
                    className="sub-limit-fill"
                    style={{ '--pct': '69.4%' } as React.CSSProperties}
                  >
                    <span className="sub-limit-count">13,875 / 20,000</span>
                  </div>
                  <span className="sub-limit-tick" style={{ left: '50%' }} title="50%" />
                  <span
                    className="sub-limit-tick warn"
                    style={{ left: '80%' }}
                    title="Warning threshold 80%"
                  />
                </div>
                <div className="sub-limit-foot">
                  <div className="sub-limit-stats">
                    <div className="sub-limit-stat">
                      <span className="l">Used</span>
                      <span className="v">13,875</span>
                    </div>
                    <div className="sub-limit-sep" />
                    <div className="sub-limit-stat">
                      <span className="l">Remaining</span>
                      <span className="v">6,125</span>
                    </div>
                    <div className="sub-limit-sep" />
                    <div className="sub-limit-stat">
                      <span className="l">Avg / day</span>
                      <span className="v">693</span>
                    </div>
                    <div className="sub-limit-sep" />
                    <div className="sub-limit-stat">
                      <span className="l">Projected</span>
                      <span className="v">
                        20,790 <em className="over">↑ over</em>
                      </span>
                    </div>
                  </div>
                  <div className="sub-limit-note">
                    13,875 URLs submitted of 20,000 monthly quota · <strong>69.4% used</strong>.
                    Billing applies per URL above quota.
                  </div>
                </div>
              </div>

              {/* Tabs */}
              <div className="sv2-tabs" role="tablist" id="sv2Tabs">
                <button
                  type="button"
                  className={activeTab === 'single' ? 'active' : ''}
                  onClick={() => setActiveTab('single')}
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="12" cy="12" r="9" />
                    <path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />
                  </svg>
                  Single URL
                </button>
                <button
                  type="button"
                  className={activeTab === 'batch' ? 'active' : ''}
                  onClick={() => setActiveTab('batch')}
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M4 4h7l2 2h7v12a2 2 0 0 1-2 2H4z" />
                    <path d="M12 11v6M9 14h6" />
                  </svg>
                  Batch upload <span className="ct">CSV · TXT</span>
                </button>
              </div>

              {/* Error banner */}
              {error && (
                <div
                  style={{
                    background: 'var(--red-050, #fef2f2)',
                    border: '1px solid var(--red-200, #fecaca)',
                    borderRadius: '8px',
                    padding: '10px 14px',
                    marginTop: '12px',
                    color: 'var(--red-700, #b91c1c)',
                    fontSize: '13px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ flexShrink: 0 }}
                  >
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 8v4M12 16v.5" />
                  </svg>
                  {error}
                </div>
              )}

              {/* Single URL panel */}
              {activeTab === 'single' && (
                <div className="sv2-panel active" data-panel="single">
                  <div className="sv2-section">
                    <div>
                      <h4>URL</h4>
                      <p className="desc">
                        Enter the full URL including{' '}
                        <code
                          style={{
                            fontFamily: "'JetBrains Mono',monospace",
                            fontSize: '11.5px',
                            background: 'var(--ink-100)',
                            padding: '1px 5px',
                            borderRadius: '4px',
                          }}
                        >
                          http://
                        </code>{' '}
                        or{' '}
                        <code
                          style={{
                            fontFamily: "'JetBrains Mono',monospace",
                            fontSize: '11.5px',
                            background: 'var(--ink-100)',
                            padding: '1px 5px',
                            borderRadius: '4px',
                          }}
                        >
                          https://
                        </code>
                        .
                      </p>
                    </div>
                  </div>
                  <div className="input-wrap url" style={{ marginTop: '4px' }}>
                    <span
                      className="prefix"
                      style={{
                        borderRight: '1px solid var(--ink-200)',
                        padding: '0 12px',
                        height: '22px',
                        display: 'grid',
                        placeItems: 'center',
                        color: 'var(--ink-500)',
                      }}
                    >
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <circle cx="12" cy="12" r="9" />
                        <path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />
                      </svg>
                    </span>
                    <input
                      type="url"
                      placeholder="https://example-malicious-domain.com/path?query=value"
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
                    />
                    <button
                      type="button"
                      className="suffix-btn"
                      title="Paste from clipboard"
                      onClick={async () => {
                        try {
                          const text = await navigator.clipboard.readText();
                          setUrl(text);
                        } catch {
                          /* clipboard access denied */
                        }
                      }}
                    >
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <rect x="9" y="9" width="11" height="11" rx="2" />
                        <path d="M5 15V5a2 2 0 0 1 2-2h10" />
                      </svg>
                      Paste
                    </button>
                  </div>
                </div>
              )}

              {/* Batch upload panel */}
              {activeTab === 'batch' && (
                <div className="sv2-panel active" data-panel="batch">
                  <div className="sv2-section">
                    <div>
                      <h4>Upload batch file</h4>
                      <p className="desc">
                        Upload a CSV or TXT file with up to 5,000 URLs. Each URL is validated
                        before submission.
                      </p>
                    </div>
                  </div>
                  {!showBatchPreview ? (
                    <div
                      id="sv2Drop"
                      className="sv2-drop"
                      onClick={() => setShowBatchPreview(true)}
                    >
                      <div className="big-ic">
                        <svg
                          width="24"
                          height="24"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M12 3v12" />
                          <polyline points="7 8 12 3 17 8" />
                          <path d="M5 21h14" />
                        </svg>
                      </div>
                      <div className="lead">
                        <span className="blue">Click to upload</span> or drag &amp; drop
                      </div>
                      <div className="sub">CSV or TXT · max 5,000 URLs</div>
                      <div className="sv2-drop-specs">
                        <span>.CSV</span>
                        <span className="pipe">|</span>
                        <span>.TXT</span>
                        <span className="pipe">|</span>
                        <span>UP TO 25 MB</span>
                      </div>
                    </div>
                  ) : (
                    <div id="sv2Preview">
                      <div className="sv2-batch-file-row">
                        <div className="ic">
                          <svg
                            width="18"
                            height="18"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
                            <polyline points="14 3 14 9 20 9" />
                          </svg>
                        </div>
                        <div style={{ flex: 1 }}>
                          <div className="name">phishing_campaign_apr20.csv</div>
                          <div className="meta">124 KB · uploaded 14s ago · MD5 4f2a…9c71</div>
                        </div>
                        <button
                          className="x"
                          aria-label="Hapus"
                          onClick={() => setShowBatchPreview(false)}
                        >
                          <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                          </svg>
                        </button>
                      </div>
                      <div className="sv2-batch-summary">
                        <div className="sv2-sum-cell">
                          <div className="lab">Total URLs</div>
                          <div className="val">1,842</div>
                        </div>
                        <div className="sv2-sum-cell ok">
                          <div className="lab">Valid</div>
                          <div className="val">1,836</div>
                        </div>
                        <div className="sv2-sum-cell err">
                          <div className="lab">Errors</div>
                          <div className="val">6</div>
                        </div>
                        <div className="sv2-sum-cell file">
                          <div className="lab">Format</div>
                          <div className="val">CSV</div>
                        </div>
                      </div>
                      <div className="sv2-batch-table-wrap">
                        <table className="sv2-batch-table">
                          <thead>
                            <tr>
                              <th style={{ width: '40px' }}>#</th>
                              <th>URL</th>
                              <th style={{ width: '170px' }}>Threat type</th>
                              <th style={{ width: '120px' }}>Validation</th>
                            </tr>
                          </thead>
                          <tbody>
                            {[
                              { n: 1, url: 'https://secure-login-mybank.support/verify?id=8823', tt: 'MALWARE', ok: true },
                              { n: 2, url: 'http://fast-delivery-tracking.xyz/pkg/id=IDN-44092', tt: 'SOCIAL_ENGINEERING', ok: true },
                              { n: 3, url: 'https://update-adobe-reader.top/install.exe', tt: 'UNWANTED_SOFTWARE', ok: true },
                              { n: 4, url: 'https://apk-downloader.cash/mobilbanking-v3.apk', tt: null, ok: true },
                              { n: 5, url: 'not-a-valid-url', tt: 'MALWARE', ok: false },
                              { n: 6, url: 'https://telco-reward-claim.site/win?uid=774821', tt: 'SOCIAL_ENGINEERING', ok: true },
                              { n: 7, url: 'https://cdn-assets.faktur-pajak-id.com/doc.pdf.exe', tt: 'MALWARE', ok: true },
                              { n: 8, url: 'ftp://files.internal.corp/downloads', tt: null, ok: false },
                              { n: 9, url: 'http://verify-pln-tagihan.online/pay', tt: 'SOCIAL_ENGINEERING', ok: true },
                              { n: 10, url: 'https://track-mypackage-id.co/parcel-9921', tt: 'MALWARE', ok: true },
                            ].map((row) => (
                              <tr key={row.n} className={row.ok ? '' : 'err-row'}>
                                <td className="row-num">{row.n}</td>
                                <td className="url-col">{row.url}</td>
                                <td>
                                  {row.tt ? (
                                    <span className="tt">{row.tt}</span>
                                  ) : (
                                    <span className="tt none">—</span>
                                  )}
                                </td>
                                <td>
                                  <span
                                    className={`badge ${row.ok ? 'approved' : 'rejected'}`}
                                    style={{ fontSize: '10.5px', padding: '2px 7px' }}
                                  >
                                    <span className="d" />
                                    {row.ok ? 'VALID' : 'ERROR'}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div
                        style={{
                          fontSize: '11.5px',
                          color: 'var(--ink-500)',
                          fontFamily: "'JetBrains Mono',monospace",
                          marginTop: '8px',
                          textAlign: 'right',
                        }}
                      >
                        Showing 10 of 1,842 rows
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Threat type */}
              <div className="sv2-section">
                <div>
                  <h4>
                    Threat type <span className="opt">· optional</span>
                  </h4>
                  <p className="desc">
                    If unsure, select <strong>Let Google decide</strong> — threat type is a hint
                    only and does not affect Google's final classification.
                  </p>
                </div>
              </div>
              <div id="sv2Ancaman">
                <div
                  className={`sv2-pick-google${threatType === 'AUTO' ? ' selected' : ''}`}
                  data-value="AUTO"
                  onClick={() => setThreatType('AUTO')}
                >
                  <div className="glogo">
                    <div className="g-swatch" />
                  </div>
                  <div>
                    <div className="tk">Let Google decide</div>
                    <div className="ds">Google analyzes &amp; classifies automatically</div>
                  </div>
                  <span className="radio" />
                </div>
                <div className="sv2-pick-grid">
                  {THREAT_OPTIONS.map(({ value, label, color }) => (
                    <div
                      key={value}
                      className={`sv2-pick-card${threatType === value ? ' selected' : ''}`}
                      data-value={value}
                      onClick={() => setThreatType(value)}
                    >
                      <span className="dot" style={{ background: color }} />
                      <div>
                        <div className="lbl">{label}</div>
                        <div className="mono">{value}</div>
                      </div>
                      <span className="radio-sm" />
                    </div>
                  ))}
                </div>
              </div>

              {/* Priority */}
              <div className="sv2-section">
                <div>
                  <h4>Priority</h4>
                  <p className="desc">High priority submissions are reviewed first.</p>
                </div>
              </div>
              <div className="sv2-prio" id="sv2Prio">
                <button
                  type="button"
                  className={priority === 'normal' ? 'active' : ''}
                  data-value="normal"
                  onClick={() => setPriority('normal')}
                >
                  <span className="dotc" /> Normal
                </button>
                <button
                  type="button"
                  className={priority === 'high' ? 'active high' : ''}
                  data-value="high"
                  onClick={() => setPriority('high')}
                >
                  <span className="dotc" /> High priority
                </button>
              </div>

              {/* Evidence / notes */}
              <div className="sv2-section">
                <div>
                  <h4>
                    Evidence / notes <span className="opt">· optional</span>
                  </h4>
                </div>
              </div>
              <div className="input-wrap">
                <textarea
                  placeholder="Describe why this URL is malicious, how it was discovered, or any supporting context..."
                  style={{ minHeight: '110px' }}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              {/* Submit */}
              <button
                className="sv2-submit"
                style={{ marginTop: '24px' }}
                onClick={handleSubmit}
                disabled={isSubmitting}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 2.5 4 5.2v6.3c0 4.7 3.3 8.7 8 10 4.7-1.3 8-5.3 8-10V5.2z" />
                  <path d="m9 12 2 2 4-4" />
                </svg>
                {isSubmitting ? 'Submitting…' : 'Submit to Google Web Risk'}
              </button>
              <div style={{ display: 'flex', justifyContent: 'center', marginTop: '10px' }}>
                <span
                  style={{
                    fontSize: '11.5px',
                    color: 'var(--ink-500)',
                    fontFamily: "'JetBrains Mono',monospace",
                  }}
                >
                  You'll be notified in-app and via email when review completes.
                </span>
              </div>
            </div>
          )}

          {/* ---- PROCESSING STATE ---- */}
          {formState === 'processing' && result && (
            <div id="sv2-success-processing">
              <div className="sv2-banner blue">
                <div className="ic">
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 2.5 4 5.2v6.3c0 4.7 3.3 8.7 8 10 4.7-1.3 8-5.3 8-10V5.2z" />
                    <polyline points="9 12 11 14 15 10" />
                  </svg>
                </div>
                <div>
                  <h2>URL successfully submitted</h2>
                  <p>Google will review and classify automatically. Est. 1–3 business days.</p>
                  <span className="sv2-status-pill blue">
                    <span className="pulse" />
                    PROCESSING
                  </span>
                </div>
              </div>
              <div className="sv2-detail">
                <div className="sv2-detail-head">Submission detail</div>
                <div className="sv2-detail-row">
                  <span className="k">URL</span>
                  <span className="v mono" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {result.url}
                  </span>
                </div>
                <div className="sv2-detail-row">
                  <span className="k">Threat type</span>
                  <span className="v">
                    {result.threat_type ? (
                      result.threat_type
                    ) : (
                      <>
                        Let Google decide{' '}
                        <span
                          style={{
                            color: 'var(--ink-500)',
                            fontFamily: "'JetBrains Mono',monospace",
                            fontSize: '11.5px',
                            marginLeft: '6px',
                          }}
                        >
                          · AUTO
                        </span>
                      </>
                    )}
                  </span>
                </div>
                <div className="sv2-detail-row">
                  <span className="k">Priority</span>
                  <span className="v">
                    <span className="badge submitted" style={{ fontSize: '11px' }}>
                      <span className="d" />
                      {result.priority}
                    </span>
                  </span>
                </div>
                <div className="sv2-detail-row">
                  <span className="k">Submitted by</span>
                  <span className="v">
                    {result.submitter_name}
                    {result.submitter_role && (
                      <span
                        style={{
                          color: 'var(--ink-500)',
                          fontFamily: "'JetBrains Mono',monospace",
                          fontSize: '11.5px',
                          marginLeft: '6px',
                        }}
                      >
                        · {result.submitter_role}
                      </span>
                    )}
                  </span>
                </div>
                <div className="sv2-detail-row">
                  <span className="k">Submitted at</span>
                  <span className="v mono">{formatDate(result.created_at)}</span>
                </div>
                <div className="sv2-detail-row">
                  <span className="k">Operation ID</span>
                  <span className="v mono">{result.operation_id ?? result.id}</span>
                </div>
              </div>
              <div className="sv2-success-actions">
                <button className="sv2-btn outline" onClick={handleReset}>
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                  Submit another URL
                </button>
                <button className="sv2-btn blue" onClick={() => router.push('/history')}>
                  View in History
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="5" y1="12" x2="19" y2="12" />
                    <polyline points="12 5 19 12 12 19" />
                  </svg>
                </button>
              </div>
            </div>
          )}

          {/* ---- AUTO-BLOCKED STATE ---- */}
          {formState === 'blocked' && result && (
            <div id="sv2-success-blocked">
              <div className="sv2-banner red">
                <div className="ic">
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="12" cy="12" r="9" />
                    <line x1="4.9" y1="4.9" x2="19.1" y2="19.1" />
                  </svg>
                </div>
                <div>
                  <h2>URL automatically blocked by Google</h2>
                  <p>
                    Google's automated systems instantly recognized this as a known threat. Added
                    to blocklist immediately — no manual review required.
                  </p>
                  <span className="sv2-status-pill red">
                    <span className="pulse" />
                    AUTO-BLOCKED · 0 SECONDS
                  </span>
                </div>
              </div>
              <div className="sv2-detail">
                <div className="sv2-detail-head">Submission detail</div>
                <div className="sv2-detail-row hl">
                  <span className="k">URL</span>
                  <span className="v mono" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {result.url}
                  </span>
                </div>
                <div className="sv2-detail-row hl">
                  <span className="k">Final status</span>
                  <span className="v">
                    <span className="badge approved" style={{ fontSize: '11px' }}>
                      <span className="d" />
                      APPROVED &amp; DITAMBAHKAN KE BLOCKLIST
                    </span>
                  </span>
                </div>
                <div className="sv2-detail-row hl">
                  <span className="k">Classified as</span>
                  <span className="v">
                    {result.threat_type && (
                      <span
                        className={`threat ${result.threat_type.toLowerCase().replace(/_/g, '-')}`}
                        style={{ fontSize: '11px' }}
                      >
                        {result.threat_type}
                      </span>
                    )}
                    {result.confidence != null && (
                      <span
                        style={{
                          color: 'var(--ink-500)',
                          fontFamily: "'JetBrains Mono',monospace",
                          fontSize: '11.5px',
                          marginLeft: '4px',
                        }}
                      >
                        · confidence {result.confidence.toFixed(2)}
                      </span>
                    )}
                  </span>
                </div>
                <div className="sv2-detail-row hl">
                  <span className="k">Blocked by</span>
                  <span className="v">Google automated system</span>
                </div>
                <div className="sv2-detail-row hl">
                  <span className="k">Response time</span>
                  <span
                    className="v mono"
                    style={{ color: 'var(--red-600)', fontWeight: 600 }}
                  >
                    Instant — 0s
                  </span>
                </div>
                <div className="sv2-detail-row">
                  <span className="k">Submitted at</span>
                  <span className="v mono">{formatDate(result.created_at)}</span>
                </div>
                <div className="sv2-detail-row">
                  <span className="k">Operation ID</span>
                  <span className="v mono">{result.operation_id ?? result.id}</span>
                </div>
              </div>
              <div className="sv2-success-actions">
                <button className="sv2-btn outline" onClick={handleReset}>
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                  Submit another URL
                </button>
                <button className="sv2-btn red" onClick={() => router.push('/history')}>
                  View in History
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="5" y1="12" x2="19" y2="12" />
                    <polyline points="12 5 19 12 12 19" />
                  </svg>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ========== RIGHT: sidebar ========== */}
        <aside style={{ display: 'grid', gap: '16px' }}>
          {/* Timeline */}
          <div className="side-panel">
            <div className="side-head">
              <span className="ic">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
              </span>
              <div>
                <h3>Timeline Submission</h3>
                <div
                  style={{
                    fontSize: '11px',
                    color: 'var(--ink-600)',
                    fontFamily: "'JetBrains Mono',monospace",
                    marginTop: '2px',
                  }}
                >
                  {timelineDone ? 'Submitted' : 'Awaiting submission'}
                </div>
              </div>
            </div>
            <div className="sv2-timeline">
              {[
                { step: 1, title: 'Form validated', body: 'URL & fields check' },
                { step: 2, title: 'Submitted ke Google API', body: 'webrisk.googleapis.com' },
                { step: 3, title: 'Operation created', body: 'Tracking ID assigned' },
                { step: 4, title: 'Google review', body: 'Automated classification' },
              ].map(({ step, title, body }) => (
                <div
                  key={step}
                  className={`sv2-step ${timelineDone && step <= 3 ? 'done' : 'pending'}`}
                  data-step={step}
                >
                  <div className="mark">{step}</div>
                  <div>
                    <div className="t">{title}</div>
                    <div className="b">{body}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* What happens next */}
          <div className="side-panel">
            <div className="side-head">
              <span className="ic">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 8v4M12 16v.5" />
                </svg>
              </span>
              <div>
                <h3>{formState === 'blocked' ? 'What is auto-block?' : 'What happens next?'}</h3>
                <div
                  style={{
                    fontSize: '11px',
                    color: 'var(--ink-600)',
                    fontFamily: "'JetBrains Mono',monospace",
                    marginTop: '2px',
                  }}
                >
                  SUBMISSION LIFECYCLE
                </div>
              </div>
            </div>
            <div className="sv2-happens">
              {[
                {
                  n: 1,
                  t: 'Validation',
                  b: 'URL format, reachability, and TLS are checked locally before dispatch.',
                },
                {
                  n: 2,
                  t: 'Google analysis',
                  b: 'Web Risk analyzes the page content, domain reputation, and infrastructure signals.',
                },
                {
                  n: 3,
                  t: 'Classification',
                  b: 'If confirmed malicious, Google adds it to Safe Browsing & Web Risk blocklists.',
                },
                {
                  n: 4,
                  t: "You're notified",
                  b: 'In-app and via email when the operation completes (1–3 business days).',
                },
              ].map(({ n, t, b }) => (
                <div key={n} className="sv2-happens-item">
                  <div className="n">{n}</div>
                  <div>
                    <div className="t">{t}</div>
                    <div className="b">{b}</div>
                  </div>
                </div>
              ))}
            </div>
            {formState === 'blocked' && (
              <div className="sv2-red-warn">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m12 3 10 18H2Z" />
                  <path d="M12 10v4M12 18v.5" />
                </svg>
                <div>
                  This URL is now actively blocked across all Google products and Safe Browsing API
                  consumers.
                </div>
              </div>
            )}
          </div>

          {/* Template downloads */}
          <div className="side-panel">
            <div className="side-head">
              <span className="ic">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 3v12" />
                  <polyline points="7 10 12 15 17 10" />
                  <path d="M5 21h14" />
                </svg>
              </span>
              <div>
                <h3>Download template</h3>
                <div
                  style={{
                    fontSize: '11px',
                    color: 'var(--ink-600)',
                    fontFamily: "'JetBrains Mono',monospace",
                    marginTop: '2px',
                  }}
                >
                  FOR BATCH UPLOAD
                </div>
              </div>
            </div>
            <div className="sv2-tpl-row">
              <button className="sv2-tpl">
                <span className="ic csv">CSV</span>
                <div>
                  <div className="t">CSV template</div>
                  <div className="b">url, threat_type</div>
                </div>
              </button>
              <button className="sv2-tpl">
                <span className="ic txt">TXT</span>
                <div>
                  <div className="t">TXT template</div>
                  <div className="b">one URL per line</div>
                </div>
              </button>
            </div>
            <div
              style={{
                padding: '0 22px 22px',
                fontSize: '11.5px',
                color: 'var(--ink-600)',
                lineHeight: 1.5,
              }}
            >
              <div style={{ marginBottom: '6px' }}>
                <strong style={{ color: 'var(--ink-900)' }}>CSV:</strong> header row{' '}
                <code
                  style={{
                    fontFamily: "'JetBrains Mono',monospace",
                    fontSize: '11px',
                    background: 'var(--ink-100)',
                    padding: '1px 5px',
                    borderRadius: '4px',
                  }}
                >
                  url,threat_type
                </code>
                . The{' '}
                <code
                  style={{
                    fontFamily: "'JetBrains Mono',monospace",
                    fontSize: '11px',
                    background: 'var(--ink-100)',
                    padding: '1px 5px',
                    borderRadius: '4px',
                  }}
                >
                  threat_type
                </code>{' '}
                column is optional per row.
              </div>
              <div>
                <strong style={{ color: 'var(--ink-900)' }}>TXT:</strong> one URL per line, no
                headers.
              </div>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
