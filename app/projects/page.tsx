import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Projects',
  description:
    'Personal Azure Enterprise Platform (Papliba), AI Landing Zones, Backstage IDP, .NET desktop & web apps, open-source AzureProbe, and Neovim/macOS tooling by Sunny Bharne.',
  alternates: { canonical: '/projects/' },
  openGraph: {
    title: 'Projects — Sunny Bharne',
    description:
      'Papliba Azure Enterprise Platform, Backstage IDP, .NET 10 apps, AzureProbe Robot Framework library, and developer tooling.',
    url: '/projects/',
  },
};

const platformHighlights = [
  {
    label: 'Landing Zones & Vending',
    detail:
      '5-subscription CAF hierarchy with Terraform (azurerm + azapi), HCP Terraform workspaces, billing aliases, mandatory FinOps tags, monthly budgets, and per-workload Entra OIDC managed identities.',
  },
  {
    label: 'AI Landing Zones & Foundry',
    detail:
      'Microsoft Foundry (Azure OpenAI) accounts, projects, model deployments, DefaultV2 content filters, Entra-only auth (API keys disabled), VNet service endpoints, and custom ai-private-network policy.',
  },
  {
    label: 'Event-Driven Governance & DSC',
    detail:
      '34-control deny-public-access policy initiative, GitOps time-bound exemptions, PowerShell DSC Windows/Linux autocorrection baselines, and Event Grid → Event Hubs → Python Functions syncing live inventory to Git.',
  },
  {
    label: 'Networking & Self-Hosted Supply Chain',
    detail:
      'Evaluated Azure Virtual WAN vs. classic hub-spoke and AVNM IPAM → deterministic non-overlapping CIDRs without renumbering spokes, plus SHA-256 verified artifacts and multi-repo security reviews.',
  },
];

const paplibaApps = [
  {
    name: 'Papliba Backstage IDP',
    stack: 'Backstage · TypeScript · React · Entra ID · MkDocs',
    summary:
      'Internal developer portal with Microsoft Entra SSO, live landing-zone & Azure Policy inventory views, and self-service GitOps policy exemption PR workflows.',
  },
  {
    name: 'Papliba Triggers',
    stack: '.NET 10 · ASP.NET Core · PostgreSQL · Foundry AI',
    summary:
      'Workflow automation engine triggered by Jira Cloud events or UTC schedules, backed by PostgreSQL, ECDSA P-256 offline licensing, and Foundry AI test-design assistance.',
  },
  {
    name: 'Papliba Call Assistant',
    stack: '.NET 10 · Avalonia UI · macOS / Windows / Linux',
    summary:
      'Local-first cross-platform desktop meeting assistant for structured notes and follow-ups, keeping audio processing strictly on-device.',
  },
  {
    name: 'Papliba Mail',
    stack: '.NET 10 · Avalonia UI · Gmail & Microsoft 365',
    summary:
      'Cross-platform desktop email and calendar client unifying Gmail, Outlook.com, and Microsoft 365 mailboxes with local caching and drafts.',
  },
  {
    name: 'Papliba Relay',
    stack: 'SwiftUI · TypeScript · WebSockets · macOS',
    summary:
      'Native macOS menu-bar notification app and session relay for interactive Codex and Claude Code terminal turns with inline reply support.',
  },
  {
    name: 'Papliba.com & Product Pilots',
    stack: 'Next.js · Azure Static Web Apps · App Service · Playwright',
    summary:
      'Static product site on Azure Static Web Apps plus five multi-tenant .NET 10 operator pilots with Entra auth, Table Storage quota reservations, and Playwright checks.',
  },
];

const openSourceAndTools = [
  {
    name: 'AzureProbe',
    href: 'https://github.com/sunnybharne/robotframework-azureprobe',
    stack: 'Python · Robot Framework · PowerShell (Az.Compute)',
    summary:
      'Open-source Robot Framework keyword library for read-only verification of Azure VM existence, power state, properties, and tags through PowerShell.',
  },
  {
    name: 'pi-agent.nvim & Neovim Config',
    href: 'https://github.com/sunnybharne/pi-agent.nvim',
    stack: 'Lua · Neovim · AI Coding Agents',
    summary:
      'Focused coding-agent plugin for Neovim alongside my custom keyboard-first Neovim configuration and notraycast.vim command surface.',
  },
  {
    name: 'TakeDesk',
    href: 'https://github.com/sunnybharne',
    stack: 'Swift · macOS · Sony ZV-E10 II',
    summary:
      'Native Mac camera monitor combining wired Cam Link 4K preview and audio meters with wireless SD-card recording controls.',
  },
  {
    name: 'YouTube & Sunny’s Mod Garage',
    href: 'https://www.youtube.com/@sunnybharne',
    stack: 'Astro · Azure Static Web Apps · Unity / C# · DaVinci Resolve Python',
    summary:
      'Technical videos on Azure, AI workflows, and developer tools (@sunnybharne), plus GTA mod tooling (@SunnysModGarage), Unity games, and Python video automation.',
  },
];

export default function ProjectsPage() {
  return (
    <article className="page-shell">
      <header className="page-heading">
        <span className="eyebrow">Personal Projects &amp; Open Source</span>
        <h1>What I build outside work.</h1>
        <p className="page-intro">
          Personal cloud architecture, developer portals, cross-platform .NET and macOS apps, and open-source testing tools — kept distinct from my day job at OP Financial Group.
        </p>
        <nav className="project-links" aria-label="Project links">
          <Link className="text-link" href="/resume/">Resume &amp; capabilities</Link>
          <a className="text-link" href="https://github.com/sunnybharne">GitHub</a>
          <a className="text-link" href="https://github.com/papliba">Papliba GitHub org</a>
          <a className="text-link" href="https://www.youtube.com/@sunnybharne" rel="me">YouTube</a>
        </nav>
      </header>

      <section className="page-section" aria-labelledby="flagship-heading">
        <div className="section-heading">
          <h2 id="flagship-heading">01 · Flagship personal cloud platform</h2>
          <Link className="text-link" href="/articles/papliba/">Architecture overview →</Link>
        </div>
        <div className="project-flagship">
          <div className="project-flagship-head">
            <div>
              <h3>Papliba — Azure Enterprise Platform &amp; AI Landing Zone</h3>
              <p>End-to-end CAF landing zone, automated vending, event-driven policy inventory, and Foundry AI governance in Git.</p>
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

      <section className="page-section" aria-labelledby="apps-heading">
        <div className="section-heading">
          <h2 id="apps-heading">02 · Papliba portal &amp; applications</h2>
          <a className="text-link" href="https://papliba.com/">papliba.com →</a>
        </div>
        <div className="project-card-grid">
          {paplibaApps.map((app) => (
            <div className="project-card" key={app.name}>
              <h3>{app.name}</h3>
              <span className="project-stack">{app.stack}</span>
              <p>{app.summary}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="page-section" aria-labelledby="oss-heading">
        <div className="section-heading">
          <h2 id="oss-heading">03 · Open source, tooling &amp; media</h2>
          <a className="text-link" href="https://github.com/sunnybharne?tab=repositories">All public repos →</a>
        </div>
        <div className="project-card-grid project-card-grid-two">
          {openSourceAndTools.map((tool) => (
            <div className="project-card" key={tool.name}>
              <h3>
                <a href={tool.href}>{tool.name} →</a>
              </h3>
              <span className="project-stack">{tool.stack}</span>
              <p>{tool.summary}</p>
            </div>
          ))}
        </div>
      </section>
    </article>
  );
}
