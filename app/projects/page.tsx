import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Projects',
  description:
    'Personal Azure Enterprise Landing Zone & AI Lab, Backstage Azure Developer Portal, event-driven policy pipelines, and open-source AzureProbe by Sunny Bharne.',
  alternates: { canonical: '/projects/' },
  openGraph: {
    title: 'Projects — Sunny Bharne',
    description:
      'Azure Enterprise Landing Zone & AI Lab, Microsoft Foundry governance, Backstage IDP, and open-source Azure tooling.',
    url: '/projects/',
  },
};

const platformHighlights = [
  {
    label: 'CAF Landing Zones & Vending',
    detail:
      '5-subscription CAF hierarchy with Terraform (azurerm + azapi), HCP Terraform workspaces, billing aliases, mandatory FinOps tags, monthly budgets, and per-workload Entra OIDC managed identities.',
  },
  {
    label: 'AI Landing Zones & Microsoft Foundry',
    detail:
      'Microsoft Foundry (Azure OpenAI) accounts, projects, model deployments, DefaultV2 content filters, Entra-only auth (API keys disabled), VNet service endpoints, and custom ai-private-network policy.',
  },
  {
    label: 'Event-Driven Policy & DSC Hardening',
    detail:
      '34-control deny-public-access policy initiative, GitOps time-bound exemptions, PowerShell DSC Windows/Linux autocorrection baselines, and Event Grid → Event Hubs → Python Functions syncing live inventory to Git.',
  },
  {
    label: 'Networking, IPAM & Supply Chain',
    detail:
      'Evaluated Azure Virtual WAN vs. classic hub-spoke and AVNM IPAM → deterministic non-overlapping CIDRs without renumbering spokes, plus SHA-256 verified artifacts and multi-repo security reviews.',
  },
];

const azureAndOpenSource = [
  {
    name: 'Backstage Azure Developer Portal (IDP)',
    href: '/articles/azure-landing-zone-lab/',
    internal: true,
    stack: 'Backstage · TypeScript · React · Microsoft Entra ID · MkDocs',
    summary:
      'Internal developer portal integrated with Entra ID SSO, live landing-zone and Azure Policy inventory views, and self-service GitOps policy exemption PR workflows.',
  },
  {
    name: 'Event-Driven Policy & Compliance Pipeline',
    href: '/resume/',
    internal: true,
    stack: 'Azure Event Grid · Event Hubs · Python Azure Functions · GitHub Apps',
    summary:
      'Captures live Azure Policy assignment events, fetches authoritative ARM records, validates schemas, and opens auto-merge inventory PRs for continuous policy reporting and testing.',
  },
  {
    name: 'AzureProbe (Open Source)',
    href: 'https://github.com/sunnybharne/robotframework-azureprobe',
    internal: false,
    stack: 'Python · Robot Framework · PowerShell (Az.Compute)',
    summary:
      'Open-source Robot Framework keyword library for read-only verification of Azure VM existence, power state, properties, and tags through PowerShell.',
  },
  {
    name: 'Developer Tooling & Azure YouTube Channel',
    href: 'https://www.youtube.com/@sunnybharne',
    internal: false,
    stack: 'Lua · Neovim (pi-agent.nvim) · Azure & AI Workflows',
    summary:
      'Hands-on technical walkthroughs on Azure platform engineering, AI coding agents, and developer productivity alongside open-source Neovim tooling.',
  },
];

export default function ProjectsPage() {
  return (
    <article className="page-shell">
      <header className="page-heading">
        <span className="eyebrow">Azure Architecture Lab &amp; Open Source</span>
        <h1>Hands-on Azure engineering.</h1>
        <p className="page-intro">
          Personal Azure Landing Zone reference architecture, AI governance lab, internal developer portal, and open-source Azure testing tools — kept distinct from employer systems.
        </p>
        <nav className="project-links" aria-label="Project links">
          <Link className="text-link" href="/resume/">Resume &amp; capabilities</Link>
          <a className="text-link" href="https://github.com/sunnybharne">GitHub</a>
          <a className="text-link" href="https://www.linkedin.com/in/sunnybharne/">LinkedIn</a>
          <a className="text-link" href="https://www.youtube.com/@sunnybharne" rel="me">YouTube</a>
        </nav>
      </header>

      <section className="page-section" aria-labelledby="flagship-heading">
        <div className="section-heading">
          <h2 id="flagship-heading">01 · Reference Azure Enterprise Landing Zone &amp; AI Lab</h2>
          <Link className="text-link" href="/articles/azure-landing-zone-lab/">Architecture overview →</Link>
        </div>
        <div className="project-flagship">
          <div className="project-flagship-head">
            <div>
              <h3>Azure Enterprise Landing Zone &amp; AI Platform Lab</h3>
              <p>End-to-end CAF landing zone, automated vending, event-driven policy inventory, and Microsoft Foundry AI governance in Git.</p>
            </div>
            <span className="project-badge">5 Subs · 25 Workflows</span>
          </div>
          <div className="project-flagship-grid">
            {platformHighlights.map((item) => (
              <div className="project-flagship-cell" key={item.label}>
                <span className="project-flagship-label">{item.label}</span>
                <p>{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="page-section" aria-labelledby="tooling-heading">
        <div className="section-heading">
          <h2 id="tooling-heading">02 · Platform components &amp; open-source tooling</h2>
          <a className="text-link" href="https://github.com/sunnybharne?tab=repositories">Public repositories →</a>
        </div>
        <div className="project-card-grid project-card-grid-two">
          {azureAndOpenSource.map((item) => (
            <div className="project-card" key={item.name}>
              <h3>
                {item.internal ? (
                  <Link href={item.href}>{item.name} →</Link>
                ) : (
                  <a href={item.href}>{item.name} →</a>
                )}
              </h3>
              <span className="project-stack">{item.stack}</span>
              <p>{item.summary}</p>
            </div>
          ))}
        </div>
      </section>
    </article>
  );
}
