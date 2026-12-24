import type { ArticleHeading } from '@/lib/markdown';

function Links({ headings }: { headings: ArticleHeading[] }) {
  return (
    <ol className="contents-list">
      {headings.map((heading) => <li key={heading.id}><a href={`#${heading.id}`}>{heading.title}</a></li>)}
    </ol>
  );
}

/** A folded list above the text on small screens, and a sticky column beside it on wide ones. */
export default function ArticleContents({ headings, place }: { headings: ArticleHeading[]; place: 'above' | 'beside' }) {
  if (headings.length < 3) return null;
  if (place === 'above') {
    return (
      <details className="article-contents">
        <summary>On this page</summary>
        <nav aria-label="Table of contents"><Links headings={headings} /></nav>
      </details>
    );
  }
  return (
    <nav className="article-aside" aria-labelledby="contents-title">
      <p className="contents-title" id="contents-title">On this page</p>
      <Links headings={headings} />
    </nav>
  );
}
