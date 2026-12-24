import type { Metadata } from 'next';
import Link from 'next/link';
import Band from '@/app/components/Band';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <>
      <Band landmark="airliner" title="No runway at this address">
        <p className="lead">The page has moved or never existed. These are good places to land instead.</p>
      </Band>
      <div className="wrap section link-row">
        <Link className="button" href="/">Home</Link>
        <Link href="/articles/">Articles</Link>
        <Link href="/projects/">Projects</Link>
        <Link href="/resume/">Resume</Link>
      </div>
    </>
  );
}
