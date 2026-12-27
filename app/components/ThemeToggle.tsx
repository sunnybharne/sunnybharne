'use client';

import { useEffect, useState } from 'react';

type Theme = 'light' | 'dark';

const root = () => document.documentElement;

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>('light');

  useEffect(() => {
    // The script in layout.tsx has already set the theme; follow the OS until the visitor chooses.
    setTheme(root().dataset.theme === 'dark' ? 'dark' : 'light');
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    const follow = () => {
      try {
        const saved = localStorage.getItem('theme');
        if (saved === 'light' || saved === 'dark') return;
      } catch {
        // Storage can be blocked; keep following the OS.
      }
      const next: Theme = system.matches ? 'dark' : 'light';
      root().dataset.theme = next;
      setTheme(next);
    };
    system.addEventListener('change', follow);
    return () => system.removeEventListener('change', follow);
  }, []);

  const other: Theme = theme === 'dark' ? 'light' : 'dark';
  const choose = () => {
    root().dataset.theme = other;
    try {
      localStorage.setItem('theme', other);
    } catch {
      // The choice still applies to this page.
    }
    setTheme(other);
  };

  return (
    <button type="button" className="theme-toggle" aria-label={`Switch to ${other} mode`} title={`Switch to ${other} mode`} onClick={choose}>
      <svg className="sun" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4.2" />
        <path d="M12 2v2.4M12 19.6V22M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M2 12h2.4M19.6 12H22M6.6 17.4l-1.7 1.7M19.1 4.9l-1.7 1.7" />
      </svg>
      <svg className="moon" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M20.5 14.2A8.7 8.7 0 0 1 9.8 3.5a8.8 8.8 0 1 0 10.7 10.7Z" />
      </svg>
    </button>
  );
}
