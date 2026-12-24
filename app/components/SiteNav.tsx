'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const pages = [
  ['/projects/', 'Projects'],
  ['/articles/', 'Articles'],
  ['/usage/', 'AI usage'],
  ['/about/', 'About'],
  ['/resume/', 'Resume'],
] as const;

export default function SiteNav() {
  const path = usePathname();
  return (
    <nav className="site-nav" aria-label="Main navigation">
      {pages.map(([href, label]) => (
        <Link href={href} key={href} aria-current={path === href ? 'page' : path.startsWith(href) ? 'true' : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
