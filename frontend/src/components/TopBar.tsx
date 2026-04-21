'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function TopBar() {
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname.startsWith(href);
  };

  return (
    <header className="topbar">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 2.5 4 5.2v6.3c0 4.7 3.3 8.7 8 10 4.7-1.3 8-5.3 8-10V5.2z" />
            <path d="m9 12 2 2 4-4" />
          </svg>
        </div>
        <div className="brand-text">
          <div className="name">Web Risk Portal</div>
          <div className="sub">OPS · v4.12.0</div>
        </div>
      </div>

      <nav className="main" id="mainNav">
        <Link href="/" className={isActive('/') ? 'active' : ''}>
          Dashboard
        </Link>
        <Link href="/submit" className={isActive('/submit') ? 'active' : ''}>
          Submit URL
        </Link>
        <Link href="/history" className={isActive('/history') ? 'active' : ''}>
          History
        </Link>
        <Link href="/reports" className={isActive('/reports') ? 'active' : ''}>
          Reports
        </Link>
      </nav>

      <div className="spacer"></div>

      <label className="search">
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
          <circle cx="11" cy="11" r="7"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
        <input placeholder="Search URLs, submitters, reports…" />
        <kbd>⌘K</kbd>
      </label>

      <button className="icon-btn" aria-label="Notifications" title="Notifications">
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
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 7 3 9H3c0-2 3-2 3-9Z" />
          <path d="M10 21a2 2 0 0 0 4 0" />
        </svg>
        <span className="badge"></span>
      </button>

      <button className="avatar-chip" aria-label="Account">
        <span className="avatar">SA</span>
        <span className="who">
          <span className="n">Security Analyst</span>
          <span className="r">SOC · TIER 2</span>
        </span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ color: 'var(--ink-500)', marginRight: '4px' }}
        >
          <polyline points="6 9 12 15 18 9"></polyline>
        </svg>
      </button>
    </header>
  );
}
