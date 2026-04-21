'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { submissions } from '@/lib/api';
import type { Submission, SubmissionStatus, ThreatType } from '@/types';

// ─── helpers ────────────────────────────────────────────────────────────────

function statusBadge(status: SubmissionStatus): { cls: string; label: string } {
  switch (status) {
    case 'APPROVED':    return { cls: 'approved',  label: 'Approved' };
    case 'PENDING':     return { cls: 'pending',   label: 'Pending' };
    case 'SUBMITTED':   return { cls: 'submitted', label: 'Submitted' };
    case 'REJECTED':    return { cls: 'rejected',  label: 'Rejected' };
    case 'AUTO_BLOCKED':return { cls: 'rejected',  label: 'Auto-blocked' };
  }
}

function rowClass(status: SubmissionStatus): string {
  switch (status) {
    case 'PENDING':
    case 'SUBMITTED':   return 'row-pending';
    case 'AUTO_BLOCKED':return 'row-blocked';
    case 'REJECTED':    return 'row-rejected';
    default:            return '';
  }
}

const THREAT_CSS: Record<ThreatType, string> = {
  MALWARE:                        'malware',
  SOCIAL_ENGINEERING:             'social',
  UNWANTED_SOFTWARE:              'unwanted',
  POTENTIALLY_HARMFUL_APPLICATION:'pha',
  EXTENDED_COVERAGE:              'ext',
};

function formatTs(iso: string): string {
  const d = new Date(iso);
  const date = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'Asia/Jakarta' });
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });
  return `${date} · ${time}`;
}

const AVATAR_COLORS = [
  '#1a73e8','#8430ce','#1e8e3e','#c5221f',
  '#b06000','#5f6368','#9334e8','#185abc',
];

function avatarColor(name: string): string {
  let h = 0;
  for (const c of name) h = (h << 5) - h + c.charCodeAt(0);
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
}

function initials(name: string): string {
  return name.split(' ').map((w) => w[0] ?? '').join('').slice(0, 2).toUpperCase();
}

// ─── types ──────────────────────────────────────────────────────────────────

type FilterStatus = SubmissionStatus | 'ALL';

const CHIPS: { label: string; value: FilterStatus }[] = [
  { label: 'All',      value: 'ALL' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Pending',  value: 'PENDING' },
  { label: 'Blocked',  value: 'AUTO_BLOCKED' },
  { label: 'Rejected', value: 'REJECTED' },
];

const PAGE_SIZE = 50;

// ─── component ──────────────────────────────────────────────────────────────

export default function HistoryPage() {
  const router = useRouter();
  const [items, setItems]     = useState<Submission[]>([]);
  const [total, setTotal]     = useState(0);
  const [page, setPage]       = useState(1);
  const [filter, setFilter]   = useState<FilterStatus>('ALL');
  const [search, setSearch]   = useState('');
  const [loading, setLoading] = useState(true);
  const debounce              = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async (pg: number, f: FilterStatus, q: string) => {
    setLoading(true);
    try {
      const res = await submissions.list({
        status:    f === 'ALL' ? undefined : f,
        search:    q.trim() || undefined,
        page:      pg,
        page_size: PAGE_SIZE,
      });
      setItems(res.items);
      setTotal(res.total);
    } catch {
      /* silent */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(page, filter, search); }, []);  // eslint-disable-line

  function handleFilter(f: FilterStatus) {
    setFilter(f);
    setPage(1);
    load(1, f, search);
  }

  function handleSearch(q: string) {
    setSearch(q);
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(() => { setPage(1); load(1, filter, q); }, 350);
  }

  function handlePage(pg: number) {
    setPage(pg);
    load(pg, filter, search);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const from = (page - 1) * PAGE_SIZE + 1;
  const to   = Math.min(page * PAGE_SIZE, total);

  return (
    <main className="page screen active" data-screen="history">
      {/* ── Hero ── */}
      <section className="sv2-hero" style={{ padding: '28px 32px 20px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '24px', flexWrap: 'wrap' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11.5px', color: 'var(--ink-600)', fontFamily: "'JetBrains Mono',monospace", letterSpacing: '0.08em', marginBottom: '10px' }}>
              <span>OPS</span>
              <span style={{ color: 'var(--ink-400)' }}>/</span>
              <span style={{ color: 'var(--ink-900)' }}>HISTORY</span>
            </div>
            <h1 style={{ margin: 0, fontSize: '28px', fontWeight: 600, letterSpacing: '-0.02em', color: 'var(--ink-900)' }}>
              Submissions history
            </h1>
            <p style={{ margin: '6px 0 0', color: 'var(--ink-600)', fontSize: '13.5px', maxWidth: '620px' }}>
              All URLs submitted to Google Web Risk — along with their status, reviewer, and outcome.
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button className="btn btn-secondary" style={{ padding: '9px 14px', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12" /><polyline points="7 10 12 15 17 10" /><path d="M5 21h14" /></svg>
              Export CSV
            </button>
            <button className="btn btn-primary" style={{ padding: '9px 14px', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
              onClick={() => router.push('/submit')}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M5 12h14" /></svg>
              Submit new URL
            </button>
          </div>
        </div>

        {/* Stat strip */}
        <div className="hst-stats" style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 0, marginTop: '22px', background: '#fff', border: '1px solid var(--ink-200)', borderRadius: '10px', overflow: 'hidden' }}>
          <div className="hst-stat">
            <span className="l">Total submissions</span>
            <span className="v">{loading ? '…' : total.toLocaleString()}</span>
            <span className="s" style={{ color: 'var(--success-600)' }}>all time</span>
          </div>
          <div className="hst-stat"><span className="l">Approved</span><span className="v">—</span><span className="s">filter to see</span></div>
          <div className="hst-stat"><span className="l">Pending review</span><span className="v">—</span><span className="s">filter to see</span></div>
          <div className="hst-stat"><span className="l">Auto-blocked</span><span className="v">—</span><span className="s" style={{ color: 'var(--red-600)' }}>threshold ≥ 0.92</span></div>
          <div className="hst-stat"><span className="l">False Positive</span><span className="v">—</span><span className="s">1.5% · reviewed</span></div>
        </div>
      </section>

      {/* ── Filter bar ── */}
      <section style={{ padding: '0 32px 14px' }}>
        <div className="hst-filterbar">
          <div className="hst-search">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
            <input
              placeholder="Search by URL, operation ID, or submitter name…"
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
            />
            <kbd>/</kbd>
          </div>

          <div className="hst-chips">
            {CHIPS.map((chip) => (
              <button
                key={chip.value}
                className={`hst-chip${filter === chip.value ? ' active' : ''}`}
                onClick={() => handleFilter(chip.value)}
              >
                {chip.label}
                {filter === chip.value && total > 0 && (
                  <span className="c">{total.toLocaleString()}</span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="hst-active">
          {loading ? (
            'Loading…'
          ) : (
            <>
              Showing <strong>{total === 0 ? 0 : `${from}–${to}`}</strong> of{' '}
              <strong>{total.toLocaleString()}</strong> submissions
              {filter !== 'ALL' && <> · filtered by <em>status: {filter.toLowerCase().replace('_', '-')}</em></>}
              {search && <> · search: <em>"{search}"</em></>}
            </>
          )}
        </div>
      </section>

      {/* ── Table ── */}
      <section style={{ padding: '0 32px 32px' }}>
        <article className="panel" style={{ padding: 0, overflow: 'hidden' }}>
          <header className="panel-head" style={{ padding: '14px 18px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <h3 className="panel-title" style={{ margin: 0 }}>Audit trail</h3>
              <span style={{ fontSize: '11px', fontFamily: "'JetBrains Mono',monospace", color: 'var(--ink-600)', background: 'var(--ink-100)', padding: '2px 8px', borderRadius: '4px' }}>
                {loading ? '…' : `${total.toLocaleString()} rows`}
              </span>
            </div>
            <div className="rhs">
              <button className="icon-btn" aria-label="Refresh" onClick={() => load(page, filter, search)}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10" /><path d="M20.49 15A9 9 0 1 1 19 5.3L23 9" /></svg>
              </button>
            </div>
          </header>

          <div className="hst-tblwrap">
            <table className="tbl hst-tbl">
              <thead>
                <tr>
                  <th>Operation ID</th>
                  <th>URL</th>
                  <th>Threat type</th>
                  <th>Status</th>
                  <th>Submitter</th>
                  <th>Source</th>
                  <th style={{ textAlign: 'right' }}>Confidence</th>
                  <th>Submitted</th>
                  <th>Reviewed</th>
                  <th style={{ width: '1%' }}></th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={10} style={{ textAlign: 'center', padding: '40px', color: 'var(--ink-500)', fontFamily: "'JetBrains Mono',monospace", fontSize: '12px' }}>
                      Loading…
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={10} style={{ textAlign: 'center', padding: '40px', color: 'var(--ink-500)', fontFamily: "'JetBrains Mono',monospace", fontSize: '12px' }}>
                      No submissions found.
                    </td>
                  </tr>
                ) : (
                  items.map((s) => {
                    const badge = statusBadge(s.status);
                    return (
                      <tr key={s.id.toString()} className={rowClass(s.status)}>
                        <td>
                          <span className="opid">
                            {s.operation_id
                              ? s.operation_id.split('/').pop()?.slice(0, 10) ?? s.operation_id
                              : s.id.toString().slice(0, 8)}
                          </span>
                        </td>
                        <td>
                          <div className="url-cell">
                            <span className="fav">⛶</span>
                            <span className="tt">{s.url}</span>
                          </div>
                        </td>
                        <td>
                          {s.threat_type ? (
                            <span className={`threat ${THREAT_CSS[s.threat_type]}`}>
                              {s.threat_type.replace('_', '\u200b_')}
                            </span>
                          ) : (
                            <span style={{ color: 'var(--ink-400)', fontFamily: "'JetBrains Mono',monospace", fontSize: '11px' }}>AUTO</span>
                          )}
                        </td>
                        <td>
                          <span className={`badge ${badge.cls}`}>
                            <span className="d" />{badge.label}
                          </span>
                        </td>
                        <td>
                          <span className="hst-who">
                            <span className="av" style={{ background: avatarColor(s.submitter_name) }}>
                              {initials(s.submitter_name)}
                            </span>
                            {s.submitter_name}
                          </span>
                        </td>
                        <td>
                          <span className={`hst-src ${s.source.toLowerCase()}`}>
                            {s.source.charAt(0) + s.source.slice(1).toLowerCase()}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }} className="conf">
                          {s.confidence != null ? (
                            <>
                              <span className={`conf-bar${s.confidence >= 0.9 ? ' hi' : s.confidence < 0.5 ? ' lo' : ''}`}
                                style={{ '--w': `${Math.round(s.confidence * 100)}%` } as React.CSSProperties}>
                                <i />
                              </span>
                              <span className="conf-n">{s.confidence.toFixed(2)}</span>
                            </>
                          ) : (
                            <span style={{ color: 'var(--ink-400)' }}>—</span>
                          )}
                        </td>
                        <td className="ts">{formatTs(s.created_at)}</td>
                        <td className="ts">
                          {s.reviewed_at ? (
                            formatTs(s.reviewed_at)
                          ) : (
                            <span className="ts-muted">— in queue</span>
                          )}
                        </td>
                        <td><button className="row-action">View</button></td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination footer */}
          <footer className="hst-footer">
            <div className="hst-rows">
              <span style={{ color: 'var(--ink-600)' }}>
                {total === 0 ? '0 rows' : `${from}–${to} of ${total.toLocaleString()}`}
              </span>
            </div>
            <div className="hst-pager">
              <button className="row-action" disabled={page <= 1} onClick={() => handlePage(page - 1)}
                style={page <= 1 ? { opacity: 0.5 } : {}}>
                ‹ Prev
              </button>
              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                const pg = totalPages <= 5 ? i + 1 : page <= 3 ? i + 1 : page >= totalPages - 2 ? totalPages - 4 + i : page - 2 + i;
                return (
                  <button key={pg} className="row-action"
                    onClick={() => handlePage(pg)}
                    style={pg === page ? { background: 'var(--blue-050)', color: 'var(--blue-700)', borderColor: '#aecbfa' } : {}}>
                    {pg}
                  </button>
                );
              })}
              {totalPages > 5 && page < totalPages - 2 && <span style={{ color: 'var(--ink-400)' }}>…</span>}
              {totalPages > 5 && page < totalPages - 2 && (
                <button className="row-action" onClick={() => handlePage(totalPages)}>{totalPages}</button>
              )}
              <button className="row-action" disabled={page >= totalPages} onClick={() => handlePage(page + 1)}
                style={page >= totalPages ? { opacity: 0.5 } : {}}>
                Next ›
              </button>
            </div>
          </footer>
        </article>
      </section>
    </main>
  );
}
