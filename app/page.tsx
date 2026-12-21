import AiUsageHeatmap from '@/app/components/AiUsageHeatmap';
import ArticleList from '@/app/components/ArticleList';
import HomePlatformDiagram from '@/app/components/HomePlatformDiagram';
import Link from 'next/link';
import { getArticles } from '@/lib/articles';
import videoFeed from '@/data/videos.json';

type VideoEntry = {
  id: string;
  title: string;
  url: string;
  thumbnail: string;
  views: string | null;
  published: string | null;
};

export default async function HomePage() {
  const articles = await getArticles();
  const videos = (videoFeed.videos as VideoEntry[]).slice(0, 3);

  return (
    <div className="page-shell home-page">
      <section className="home-intro" aria-label="Introduction">
        <div className="hero-grid">
          <div className="hero-copy">
            <span className="eyebrow">Helsinki, Finland · Azure Platform Engineering</span>
            <h1>I’m Sunny. I build Azure landing zones.</h1>
            <p className="home-intro-lead">
              Senior Azure Developer with 11+ years in banking and financial services — building CAF landing zones,
              automated vending, AI platforms, and tested policy-as-code.
            </p>
            <nav className="hero-actions" aria-label="Introduction profiles and contact">
              <Link className="btn-primary" href="/resume/">Resume &amp; capabilities →</Link>
              <Link className="text-link" href="/projects/">Projects</Link>
              <a className="text-link" href="https://github.com/sunnybharne">GitHub</a>
              <a className="text-link" href="https://www.linkedin.com/in/sunnybharne/">LinkedIn</a>
              <a className="text-link" href="https://www.youtube.com/@sunnybharne" rel="me">YouTube</a>
              <a className="text-link" href="mailto:sunny.bharne@outlook.com">Email</a>
            </nav>
          </div>
          <aside className="hero-card" aria-label="Quick profile facts">
            <div className="hero-card-head">
              {/* eslint-disable-next-line @next/next/no-img-element -- Small portrait asset needs no optimization overhead. */}
              <img src="/profile.jpg" alt="Sunny Bharne" width={50} height={50} className="hero-avatar" />
              <div>
                <span className="hero-card-name">Sunny Bharne</span>
                <span className="hero-card-role">Senior Azure Developer · OP Financial Group</span>
              </div>
            </div>
            <ul className="hero-metrics">
              <li>
                <span className="hero-metric-value">11+ yrs</span>
                <span className="hero-metric-label">Regulated banking &amp; finance</span>
              </li>
              <li>
                <span className="hero-metric-value">CAF · ALZ</span>
                <span className="hero-metric-label">Platform, AI &amp; app zones</span>
              </li>
              <li>
                <span className="hero-metric-value">Vending</span>
                <span className="hero-metric-label">Subs, Entra OIDC, Policy, FinOps</span>
              </li>
              <li>
                <span className="hero-metric-value">IaC &amp; QA</span>
                <span className="hero-metric-label">Terraform, AzAPI, Bicep, Pester</span>
              </li>
            </ul>
          </aside>
        </div>

        <HomePlatformDiagram />

        <div className="work-grid" aria-label="Selected work">
          <div className="work-card">
            <span className="work-card-index">01 · Day job</span>
            <span className="work-card-label">OP Financial Group</span>
            <p>
              CAF landing zones in Terraform &amp; Bicep for AWS &amp; on-prem to Azure migrations, MG/subscription moves,
              self-hosted pipelines, multi-phase Azure Policy, Pester tests, and ADRs.
            </p>
          </div>
          <div className="work-card">
            <span className="work-card-index">02 · Azure architecture lab</span>
            <span className="work-card-label">
              <Link href="/projects/">Enterprise Landing Zone &amp; AI Lab</Link>
            </span>
            <p>
              5-subscription CAF ALZ, 34-control policy pack, PowerShell DSC baselines, event-driven policy inventory,
              Backstage portal, and Microsoft Foundry AI landing zones.
            </p>
          </div>
          <div className="work-card">
            <span className="work-card-index">03 · Open source &amp; media</span>
            <span className="work-card-label">Tools &amp; engineering demos</span>
            <p>
              <a href="https://github.com/sunnybharne/tokenheat">tokenheat</a>,{' '}
              <a href="https://github.com/sunnybharne/robotframework-azureprobe">AzureProbe</a>,{' '}
              <a href="https://github.com/sunnybharne/pi-agent.nvim">Neovim tooling</a>, and practical videos on{' '}
              <a href="https://www.youtube.com/@sunnybharne">@sunnybharne</a>.
            </p>
          </div>
        </div>
      </section>

      <section className="home-section" id="ai-activity" aria-labelledby="ai-activity-title">
        <div className="section-heading">
          <h2 id="ai-activity-title">AI coding activity</h2>
          <a className="text-link" href="https://github.com/sunnybharne/tokenheat">tokenheat →</a>
        </div>
        <AiUsageHeatmap />
      </section>

      <section className="home-section" aria-labelledby="recent-title">
        <div className="section-heading">
          <h2 id="recent-title">Latest notes &amp; architecture labs</h2>
          <Link className="text-link" href="/articles/">All {articles.length} articles →</Link>
        </div>
        <ArticleList articles={articles.slice(0, 6)} compact />
      </section>

      {videos.length > 0 ? (
        <section className="home-section" aria-labelledby="videos-title">
          <div className="section-heading">
            <h2 id="videos-title">Latest on YouTube</h2>
            <a className="text-link" href="https://www.youtube.com/@sunnybharne" rel="me">@sunnybharne →</a>
          </div>
          <ul className="video-grid">
            {videos.map((video) => {
              const sub = [video.views ? `${video.views} views` : null, video.published].filter(Boolean).join(' · ');
              return (
                <li className="video-card" key={video.id}>
                  <a href={video.url}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- External YouTube thumbnails on static export. */}
                    <img
                      src={video.thumbnail}
                      alt={video.title}
                      width={480}
                      height={270}
                      className="video-thumb"
                    />
                    <div className="video-meta">
                      <span className="video-title">{video.title}</span>
                      {sub ? <span className="video-sub">{sub}</span> : null}
                    </div>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
