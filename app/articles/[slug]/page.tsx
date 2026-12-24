import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import ArticleContents from '@/app/components/ArticleContents';
import ArticleList from '@/app/components/ArticleList';
import Band from '@/app/components/Band';
import ArticleFlow from '@/app/components/article-flow/ArticleFlow';
import { introDiagramIdForSlug, splitArticleHtml } from '@/lib/article-flow';
import { getArticles } from '@/lib/articles';
import { formatLearningDate, getLearningLogBySlug } from '@/lib/learning';
import { pageMetadata } from '@/lib/metadata';
import { getPostBySlug } from '@/lib/posts';

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getArticles()).map(({ slug }) => ({ slug }));
}

async function getArticle(slug: string) {
  const note = await getLearningLogBySlug(slug, { includeDrafts: false });
  if (note) {
    const sources = [
      ...(note.resourceUrl ? [{ url: note.resourceUrl, title: note.resourceTitle ?? note.provider ?? note.resourceUrl }] : []),
      ...note.evidence,
    ];
    return { ...note, updated: undefined, sources };
  }
  const post = await getPostBySlug(slug, { includeDrafts: false });
  return post ? { ...post, sources: [] } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticle(slug);
  if (!article) return {};
  const page = pageMetadata({ title: article.title, description: article.description, path: `/articles/${slug}/` });
  return {
    ...page,
    openGraph: {
      ...page.openGraph,
      type: 'article',
      publishedTime: `${article.date}T00:00:00Z`,
      modifiedTime: article.updated ? `${article.updated}T00:00:00Z` : undefined,
      tags: article.tags,
    },
  };
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = await getArticle(slug);
  if (!article) notFound();

  const shared = (tags: string[]) => tags.filter((tag) => article.tags.includes(tag)).length;
  const related = (await getArticles())
    .filter((item) => item.slug !== slug)
    .sort((a, b) => shared(b.tags) - shared(a.tags))
    .slice(0, 2);
  const introDiagramId = introDiagramIdForSlug(slug);

  return (
    <article>
      <Band landmark="tower" title={article.title}>
        <p className="lead">{article.description}</p>
        <p className="band-meta">
          <time dateTime={article.date}>{formatLearningDate(article.date)}</time>, {article.readingTimeMinutes} min read
          {article.updated ? <>, updated <time dateTime={article.updated}>{formatLearningDate(article.updated)}</time></> : null}
        </p>
      </Band>

      <div className="wrap article-layout">
        <div className="article-main">
          <ArticleContents headings={article.headings} place="above" />
          {introDiagramId ? <ArticleFlow diagramId={introDiagramId} /> : null}
          {splitArticleHtml(article.contentHtml).map((segment, index) => (
            segment.type === 'diagram'
              ? <ArticleFlow diagramId={segment.id} key={`${segment.id}-${index}`} />
              : <div className="post-content" dangerouslySetInnerHTML={{ __html: segment.html }} key={`html-${index}`} />
          ))}
        </div>
        <ArticleContents headings={article.headings} place="beside" />
      </div>

      <footer className="article-end">
        <div className="wrap">
          {article.sources.length > 0 ? (
            <section aria-labelledby="sources-title">
              <h2 id="sources-title">Sources and further reading</h2>
              <ul className="source-list">
                {article.sources.map(({ url, title }) => <li key={url}><a href={url}>{title}</a></li>)}
              </ul>
            </section>
          ) : null}
          <section aria-labelledby="related-title">
            <div className="section-head">
              <h2 id="related-title">Read next</h2>
              <Link href="/articles/">All articles</Link>
            </div>
            <ArticleList articles={related} heading="h3" />
          </section>
        </div>
      </footer>
    </article>
  );
}
