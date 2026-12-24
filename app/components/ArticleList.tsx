import Link from 'next/link';
import { shortDate, type ArticleSummary } from '@/lib/articles';

export default function ArticleList({ articles, heading: Heading = 'h2' }: { articles: ArticleSummary[]; heading?: 'h2' | 'h3' }) {
  return (
    <ul className="article-list">
      {articles.map((article) => (
        <li key={article.href}>
          <Heading><Link href={article.href}>{article.title}</Link></Heading>
          <p>{article.description}</p>
          <time dateTime={article.date}>{shortDate(article.date)}</time>
        </li>
      ))}
    </ul>
  );
}
