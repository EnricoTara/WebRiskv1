'use client';

import { useEffect } from 'react';
import { dashboardHtml } from '@/content/dashboard';
import { submissions } from '@/lib/api';
import type { Submission } from '@/types';

const THREAT_CLASS: Record<string, string> = {
  MALWARE: 'malware',
  SOCIAL_ENGINEERING: 'social',
  UNWANTED_SOFTWARE: 'unwanted',
  POTENTIALLY_HARMFUL_APPLICATION: 'pha',
  EXTENDED_COVERAGE: 'extended',
};

const STATUS_CLASS: Record<string, string> = {
  APPROVED: 'approved',
  PENDING: 'pending',
  SUBMITTED: 'submitted',
  REJECTED: 'rejected',
  AUTO_BLOCKED: 'auto-blocked',
};

const STATUS_LABEL: Record<string, string> = {
  APPROVED: 'APPROVED',
  PENDING: 'PENDING',
  SUBMITTED: 'SUBMITTED',
  REJECTED: 'REJECTED',
  AUTO_BLOCKED: 'AUTO-BLOCKED',
};

const AVATAR_GRADIENTS = [
  'linear-gradient(135deg,#1a73e8,#8ab4f8)',
  'linear-gradient(135deg,#34a853,#81c995)',
  'linear-gradient(135deg,#ea4335,#f28b82)',
  'linear-gradient(135deg,#fbbc04,#fde293)',
  'linear-gradient(135deg,#9334e8,#b388ff)',
  'linear-gradient(135deg,#185abc,#aecbfa)',
];

function avatarGradient(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) & 0xffffffff;
  return AVATAR_GRADIENTS[Math.abs(h) % AVATAR_GRADIENTS.length];
}

function initials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function formatRowDate(iso: string): { d: string; t: string } {
  const dt = new Date(iso);
  const opts: Intl.DateTimeFormatOptions = { timeZone: 'Asia/Jakarta' };
  return {
    d: dt.toLocaleDateString('en-US', { ...opts, month: 'short', day: 'numeric', year: 'numeric' }),
    t: dt.toLocaleTimeString('id-ID', { ...opts, hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB',
  };
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function buildRow(s: Submission): string {
  const { d, t } = formatRowDate(s.created_at);
  const tc = THREAT_CLASS[s.threat_type ?? ''] ?? '';
  const sc = STATUS_CLASS[s.status] ?? 'submitted';
  const sl = STATUS_LABEL[s.status] ?? s.status;
  const av = avatarGradient(s.submitter_name);
  const ini = initials(s.submitter_name);
  const urlSafe = escapeHtml(s.url);

  const threatCell = tc
    ? `<span class="threat ${tc}">${s.threat_type}</span>`
    : `<span style="color:var(--ink-400);font-size:11.5px;">—</span>`;

  return `<tr>
    <td>
      <div class="url-cell">
        <span class="fav"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"></path></svg></span>
        <span class="tt" title="${urlSafe}">${urlSafe}</span>
      </div>
    </td>
    <td>${threatCell}</td>
    <td><span class="badge ${sc}"><span class="d"></span>${sl}</span></td>
    <td>
      <div class="who-cell">
        <span class="avatar" style="background: ${av};">${ini}</span>
        <div>
          <div class="n">${escapeHtml(s.submitter_name)}</div>
          <div class="r">${escapeHtml(s.submitter_role ?? '')}</div>
        </div>
      </div>
    </td>
    <td>
      <div class="date-cell">
        <div class="d">${d}</div>
        <div class="t">${t}</div>
      </div>
    </td>
    <td><button class="row-action">View →</button></td>
  </tr>`;
}

export default function DashboardPage() {
  useEffect(() => {
    // Segmented button toggles (visual only)
    document.querySelectorAll('.seg').forEach((seg) => {
      seg.querySelectorAll('button').forEach((b) => {
        b.addEventListener('click', () => {
          seg.querySelectorAll('button').forEach((x) => x.classList.remove('active'));
          b.classList.add('active');
        });
      });
    });

    // Wire recent submissions table to real API data
    submissions
      .list({ page: 1, page_size: 8 })
      .then((res) => {
        // Find the "Recent submissions" panel by its heading text
        let recentPanel: Element | null = null;
        document.querySelectorAll('.panel').forEach((p) => {
          if (p.querySelector('h3')?.textContent?.includes('Recent submissions')) {
            recentPanel = p;
          }
        });
        if (!recentPanel) return;

        const tbody = (recentPanel as Element).querySelector('tbody');
        if (tbody && res.items.length > 0) {
          tbody.innerHTML = res.items.map(buildRow).join('');
        }

        const sub = (recentPanel as Element).querySelector('.panel-sub');
        if (sub) {
          sub.textContent = `Real-time · showing ${res.items.length} of ${res.total}`;
        }
      })
      .catch(() => {
        // silently fall back to static demo data already in the HTML
      });
  }, []);

  return (
    <main
      className="page screen active"
      data-screen="dashboard"
      dangerouslySetInnerHTML={{ __html: dashboardHtml }}
    />
  );
}
