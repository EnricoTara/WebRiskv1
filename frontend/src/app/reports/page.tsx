'use client';

import { useEffect } from 'react';
import { reportsHtml } from '@/content/reports';

/**
 * Reports page — report generator wizard.
 *
 * TODO (Claude Code):
 * - Wire wizard steps ke state machine yang proper
 * - Implementasi PDF generation (backend: pakai WeasyPrint atau ReportLab)
 * - Implementasi CSV export (backend: stream CSV response)
 * - Fetch data preview dari backend sesuai filter
 */
export default function ReportsPage() {
  useEffect(() => {
    // Multi-select pills (threat types)
    document.querySelectorAll('.rpt-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        pill.classList.toggle('on');
      });
    });

    // Segmented buttons (page tabs in preview)
    document.querySelectorAll('.seg').forEach((seg) => {
      seg.querySelectorAll('button').forEach((b) => {
        b.addEventListener('click', () => {
          seg.querySelectorAll('button').forEach((x) => x.classList.remove('active'));
          b.classList.add('active');
        });
      });
    });
  }, []);

  return (
    <main
      className="page screen active"
      data-screen="reports"
      dangerouslySetInnerHTML={{ __html: reportsHtml }}
    />
  );
}
