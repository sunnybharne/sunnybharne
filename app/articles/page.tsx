import Link from 'next/link';
import ArticleList from '@/app/components/ArticleList';
import Band from '@/app/components/Band';
import { getArticles } from '@/lib/articles';
import { pageMetadata } from '@/lib/metadata';

export const metadata = pageMetadata({
  title: 'Articles',
  description: 'Azure labs on policy, networking, VM configuration, and Logic Apps.',
  path: '/articles/',
});

export default async function ArticlesPage() {
  const articles = await getArticles();
  return (
    <>
      <Band landmark="tower" title="Articles">
        <p className="lead">
          What I tested in Azure and what happened: policy, networking, VM configuration and Logic Apps. My <Link href="/learning/">certification plan</Link> is here too.
        </p>
      </Band>
      <div className="wrap section"><ArticleList articles={articles} /></div>
    </>
  );
}
