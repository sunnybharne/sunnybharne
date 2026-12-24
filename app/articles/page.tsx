import ArticleList from '@/app/components/ArticleList';
import PageHead from '@/app/components/PageHead';
import { getArticles } from '@/lib/articles';
import { pageMetadata } from '@/lib/metadata';

export const metadata = pageMetadata({
  title: 'Articles',
  description: 'Short notes by Sunny Bharne from trying things out in Azure, Microsoft’s cloud: what I tried and what happened.',
  path: '/articles/',
});

export default async function ArticlesPage() {
  return (
    <>
      <PageHead title="Articles">
        <p className="lead">Short notes from trying things out in Azure, Microsoft’s cloud. Each one says what I tried and what happened.</p>
      </PageHead>
      <div className="wrap" style={{ paddingTop: 48 }}><ArticleList articles={await getArticles()} /></div>
    </>
  );
}
