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
          Helsinki, Finland · Ten years in engineering.
        </p>
        <HomePlatformDiagram />
        <h2>What I work on</h2>
        <ul>
          <li>I build platform and application landing zones with Terraform and Bicep. I test infrastructure changes with Pester and Terraform tests.</li>
          <li>I design self-hosted Azure Pipelines agent pools and GitHub Actions workflows. I’ve run self-hosted and GitHub-hosted runners and verified release packages from JFrog Artifactory by checksum.</li>
          <li>I preview Azure Policy assignments with <code>DoNotEnforce</code>, review compliance, then enable enforcement in stages. I track these changes in ServiceNow.</li>
        </ul>
        <h2>What I’m building with Papliba</h2>
        <p>
          My <Link href="/articles/papliba/">Papliba</Link> platform spans five Azure subscriptions. I used IPAM to allocate spoke networks, tested Azure Virtual WAN and classic hub-and-spoke peering, and moved to fixed CIDRs without renumbering. Workloads use Entra managed identities and scoped Azure RBAC roles. GitHub Actions deploys through OIDC federation.
        </p>
        <p>
          I’m building a Backstage portal where I can look up an Azure resource and request a time-limited policy exemption. I write the interface in React and TypeScript. Event Grid, Event Hubs, and Azure Functions keep the inventory current. I also use Azure OpenAI in Microsoft Foundry to help design tests.
        </p>
        <nav className="project-links" aria-label="Introduction profiles and contact">
          <a className="text-link" href="https://github.com/sunnybharne">GitHub</a>
          <a className="text-link" href="https://www.linkedin.com/in/sunnybharne/">LinkedIn</a>
          <a className="text-link" href="mailto:sunny@papliba.com">Email</a>
        </nav>
      </section>
      <section aria-labelledby="recent-title">
        <div className="section-heading">
          <h2 id="recent-title">Articles</h2>
        </div>
        <ArticleList articles={articles.slice(0, 6)} compact />
      </section>
    </div>
  );
}
