import ArticleList from '@/app/components/ArticleList';
import HomePlatformDiagram from '@/app/components/HomePlatformDiagram';
import Link from 'next/link';
import { getArticles } from '@/lib/articles';

export default async function HomePage() {
  const articles = await getArticles();
  return (
    <div className="page-shell home-page">
      <section className="home-intro" aria-label="Introduction">
        <h1>I’m Sunny. I build Azure landing zones.</h1>
        <p className="home-intro-lead">
          Senior Azure Platform Engineer · Helsinki · 11+ years in financial services
        </p>
        <HomePlatformDiagram />
        <div className="work-grid" aria-label="Selected work">
          <div className="work-card">
            <span className="work-card-label">Work · OP Financial Group</span>
            <p>
              Terraform &amp; Bicep landing zones, staged Azure Policy via ServiceNow, self-hosted pipelines, and Pester tests.
            </p>
          </div>
          <div className="work-card">
            <span className="work-card-label">
              Personal platform · <Link href="/articles/papliba/">Papliba</Link>
            </span>
            <p>
              5-subscription Azure setup, 34-control policy pack, PowerShell DSC, Event Grid/Functions inventory, and Backstage.
            </p>
          </div>
          <div className="work-card">
            <span className="work-card-label">Open source &amp; video</span>
            <p>
              <a href="https://github.com/sunnybharne/robotframework-azureprobe">AzureProbe</a> (Robot Framework + PowerShell),{' '}
              <a href="https://github.com/sunnybharne/pi-agent.nvim">Neovim tools</a>, and{' '}
              <a href="https://www.youtube.com/@sunnybharne">YouTube demos</a>.
            </p>
          </div>
        </div>
        <nav className="project-links" aria-label="Introduction profiles and contact">
          <a className="text-link" href="https://github.com/sunnybharne">GitHub</a>
          <a className="text-link" href="https://www.linkedin.com/in/sunnybharne/">LinkedIn</a>
          <a className="text-link" href="https://www.youtube.com/@sunnybharne" rel="me">YouTube</a>
          <a className="text-link" href="mailto:sunny@papliba.com">Email</a>
        </nav>
      </section>
      <section aria-labelledby="recent-title">
        <div className="section-heading">
          <h2 id="recent-title">Articles</h2>
          <Link className="text-link" href="/articles/">All articles</Link>
        </div>
        <ArticleList articles={articles.slice(0, 6)} compact />
      </section>
    </div>
  );
}
