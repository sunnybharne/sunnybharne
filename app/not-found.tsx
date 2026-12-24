import type { Metadata } from 'next';
import Link from 'next/link';
import PageHead from '@/app/components/PageHead';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <PageHead title="This page isn’t here">
      <p className="lead">It may have moved, or the link has a typo.</p>
      <div className="buttons">
        <Link className="button" href="/">Go to the first page</Link>
        <Link className="button quiet" href="/articles/">Articles</Link>
        <Link className="button quiet" href="/projects/">Projects</Link>
      </div>
    </PageHead>
  );
}
