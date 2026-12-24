import type { Metadata } from 'next';
import ArticleContents from '@/app/components/ArticleContents';
import Band from '@/app/components/Band';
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
      <Band landmark="airliner" title={plan.title}>
        <p className="lead">{plan.description}</p>
        <p className="band-meta">Updated <time dateTime={plan.updated}>{formatLearningDate(plan.updated)}</time></p>
      </Band>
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
