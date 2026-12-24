import type { Metadata } from 'next';
import ArticleContents from '@/app/components/ArticleContents';
import PageHead from '@/app/components/PageHead';
import { formatLearningDate, getLearningPlan } from '@/lib/learning';
import { pageMetadata } from '@/lib/metadata';

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = await getLearningPlan();
  return pageMetadata({ title, description, path: '/learning/' });
}

export default async function LearningPage() {
  const plan = await getLearningPlan();
  return (
    <article>
      <PageHead title={plan.title}>
        <p className="lead">{plan.description}</p>
        <p className="date muted">Updated <time dateTime={plan.updated}>{formatLearningDate(plan.updated)}</time></p>
      </PageHead>
      <div className="wrap article-layout">
        <div className="article-main">
          <ArticleContents headings={plan.headings} place="above" />
          <div className="post-content" dangerouslySetInnerHTML={{ __html: plan.contentHtml }} />
        </div>
        <ArticleContents headings={plan.headings} place="beside" />
      </div>
    </article>
  );
}
