import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Resume & Capabilities',
  description:
    'Detailed Azure Landing Zones (CAF), subscription/IAM/policy vending, AI Landing Zones & Microsoft Foundry, event-driven policy testing/reporting, IPAM/vWAN networking, FinOps, self-hosted CI/CD, and ADRs by Sunny Bharne.',
  alternates: { canonical: '/resume/' },
  openGraph: {
    title: 'Resume & Capabilities — Sunny Bharne',
    description:
      'Senior Azure Platform Engineer in Helsinki — CAF Azure Landing Zones, Microsoft Foundry & AI Landing Zones, event-driven policy governance, Terraform, Bicep, Entra ID federation, FinOps, and self-hosted CI/CD.',
    url: '/resume/',
  },
};

const skillGroups = [
  {
    area: 'Azure, CAF & Migrations',
    items: [
      'Azure Landing Zones (ALZ) & CAF / WAF',
      'Management Group Hierarchy & Migration',
      'Subscription Re-Parenting (MG-to-MG)',
      'AWS-to-Azure & On-Prem-to-Azure Migrations',
      'Platform, Shared & App Landing Zones',
      'Architecture Decision Records (ADRs)',
    ],
  },
  {
    area: 'AI Landing Zones & Foundry',
    items: [
      'Microsoft Foundry / Azure OpenAI',
      'AI Landing Zones & AI Vending',
      'AI Policies & Private Network Controls',
      'Entra-Only AI Auth & Custom Inference RBAC',
      'Content Filters & Quota Governance',
    ],
  },
  {
    area: 'Vending & IaC',
    items: [
      'Subscription Vending',
      'IAM & Entra OIDC Federation Vending',
      'Policy & Budget Vending',
      'Terraform (azurerm + azapi)',
      'HCP Terraform & Azure Bicep',
      'PowerShell & Python',
    ],
  },
  {
    area: 'Event-Driven Policy & Security',
    items: [
      'Multi-Phase Policy Releases (DoNotEnforce → Enforce)',
      'Event-Driven Policy Reports & Inventory',
      'Event-Driven Policy Testing & Verification',
      'GitOps Policy Exemptions',
      'Machine Configuration (PowerShell DSC)',
      'Defender for Cloud & MCSB',
    ],
  },
  {
    area: 'Networking & IPAM',
    items: [
      'Hub-and-Spoke Topology',
      'Azure Virtual WAN (vWAN)',
      'VNet Peering & AVNM IPAM',
      'Deterministic CIDR Planning',
      'Delegated Subnets & Service Endpoints',
      'Azure Bastion & Default-Deny Firewalls',
    ],
  },
  {
    area: 'FinOps, CI/CD & Testing',
    items: [
      'FinOps Budgets & Mandatory Chargeback Tags',
      'Self-Hosted Azure Pipelines Agent Pools',
      'Azure DevOps & Service Connections',
      'GitHub Actions (OIDC & Runners)',
      'JFrog Artifactory & SHA-256 Verification',
      'Backstage IDP, Pester, Terraform Tests & Robot Framework',
    ],
  },
  {
    area: 'Multi-Cloud (AWS) & QA',
    items: [
      'AWS CDK & Control Tower',
      'AWS Organizations & IAM',
      'CloudWatch Alarms & Splunk Dashboards',
      '50+ CI/CD Pipelines & Multi-Team QA Lead',
      'Java, Selenium, Appium, TestNG, Cucumber & SoapUI',
      'Playwright, SQL Server, PostgreSQL & MySQL',
    ],
  },
  {
    area: 'Languages & Full-Stack',
    items: [
      'C# / .NET 10 & ASP.NET Core',
      'Avalonia Cross-Platform Desktop UI',
      'TypeScript, React, Next.js & Astro',
      'Python, PowerShell & Bash',
      'Swift / SwiftUI (macOS)',
      'Lua / Neovim, Docker, Lima VM & Tailscale',
    ],
  },
];

const capabilityDeepDives = [
  {
    title: 'Cloud Adoption Framework (CAF), Migrations & Management Group Re-Parenting',
    summary: 'AWS-to-Azure & on-prem migrations, CAF management group restructuring, and zero-downtime subscription moves.',
    defaultOpen: true,
    bullets: [
      'Designed and maintained a CAF- and Well-Architected Framework (WAF)–aligned management group hierarchy separating Platform (Connectivity, Identity, Management, Security), Landing Zones (Corp, Online, Local), Sandboxes, and Decommissioned scopes.',
      'Executed AWS-to-Azure and on-premises-to-Azure migrations — mapping AWS Organizations, Control Tower, IAM, VPCs, and CI/CD pipelines onto governed Azure Landing Zones, Entra ID/RBAC, private hub-spoke networking, and Terraform/Bicep.',
      'Led management group migrations and subscription-to-management-group re-parenting safely without workload disruption: running pre-move Azure Policy and RBAC inheritance impact assessments, validating parity in DoNotEnforce mode, staging temporary scoped exemptions where needed, and verifying post-move compliance.',
      'Structured IaC parameter directories to mirror the live Azure management group tree so scope, ownership, and governance transitions remain auditable in Git.',
    ],
  },
  {
    title: 'Platform, Shared & Application Landing Zones',
    summary: 'Lifecycle deployment and management of platform, shared services, and workload subscriptions.',
    bullets: [
      'Built and operated Platform Landing Zones (connectivity, identity, management, security) and Application Landing Zones (Corp and Online workload subscriptions) for enterprise on-premises-to-Azure migrations.',
      'Managed shared platform landing zone services — VNet-integrated App Service hosting, shared PostgreSQL Flexible Server with Entra AD auth, default-deny StorageV2, Event Hubs, and Microsoft Foundry endpoints — with per-workload RBAC boundaries.',
      'Adopted brownfield subscriptions into declarative IaC using Terraform native import blocks and lifecycle prevent_destroy safeguards.',
    ],
  },
  {
    title: 'Subscription, IAM (Entra ID Federation) & Policy Vending',
    summary: 'Zero-touch vending for subscriptions, workload identity federation (OIDC), RBAC, budgets, and guardrails.',
    bullets: [
      'Subscription vending: Reusable Terraform and Bicep modules provisioning subscriptions via billing scopes/aliases, placing them into target management groups, and validating mandatory ownership/cost tags at plan time.',
      'IAM & Entra ID federation vending: Automated per-subscription User-Assigned Managed Identities (separated by Contributor deploy vs. Reader audit roles), scoped Azure RBAC/custom roles, and passwordless Entra Workload Identity Federation (OIDC / api://AzureADTokenExchange) credentials for GitHub Actions and Azure DevOps.',
      'Policy vending: Parameter-driven Azure Policy assignments, 34+ deny-public-access controls, Modify private-disk defaults, and GitOps-reviewed time-limited exemptions with mandatory compensating controls.',
    ],
  },
  {
    title: 'Microsoft Foundry, AI Landing Zones & AI Policy Management',
    summary: 'Enterprise AI landing zones, Foundry vending, Entra-only inference access, and AI governance policies.',
    bullets: [
      'Implemented Microsoft Foundry (Azure OpenAI) platform solutions in Terraform — provisioning Foundry accounts, platform projects, regional model deployments, and Microsoft.DefaultV2 content filters.',
      'Built AI Landing Zone & workload vending patterns with dedicated network perimeters (Microsoft.CognitiveServices service endpoints on delegated app subnets), Entra-only authentication with API keys disabled, and least-privilege chat-completions-only RBAC for runtime managed identities.',
      'Managed AI policies and governance controls including custom ai-private-network policy definitions, scoped waivers, pre-apply CI firewall/subnet/model validation, and per-workload usage quota reservations.',
    ],
  },
  {
    title: 'Event-Driven Policy Reports, Policy Testing & Multi-Phase Releases',
    summary: 'Automated event-driven compliance reporting, live policy verification, and phased policy rollouts.',
    bullets: [
      'Event-driven policy report generation: Built an Azure Event Grid → Event Hubs → Python Azure Functions pipeline that captures policy assignment events, fetches authoritative ARM records, opens validated PRs into a central inventory repository, and surfaces live compliance/policy state in Backstage.',
      'Event-driven policy testing & verification: Automated end-to-end validation of policy definitions, initiative member reference IDs, live assignment creation/convergence, and regression checks using Pester, Python unittest, and Terraform plan assertions.',
      'Multi-phase policy release governance: Executed structured rollouts across regulated banking environments — Phase 1: DoNotEnforce audit deployment → Phase 2: automated compliance reporting and remediation with workload teams → Phase 3: staged enforcement via SAFe releases, ServiceNow change records, and GitOps-managed time-bound exemptions.',
      'Authored custom Azure Machine Configuration / PowerShell DSC modules and MOF schemas for Windows (Firewall, Script Block Logging) and Linux (Ubuntu kernel hardening: kernel.randomize_va_space, fs.suid_dumpable) with management-group audit and autocorrection.',
    ],
  },
  {
    title: 'Enterprise Networking, IPAM, Hub-and-Spoke & Virtual WAN (vWAN)',
    summary: 'Hub-spoke and vWAN topology evaluation, AVNM IPAM, fixed CIDR allocation, and private perimeters.',
    bullets: [
      'Designed enterprise hub-and-spoke network architectures and evaluated Azure Virtual WAN (vWAN) vs. classic hub-and-spoke VNet peering to balance routing control, operational simplicity, and cost.',
      'Implemented IPAM and enterprise address-space planning — using Azure Virtual Network Manager IPAM and deterministic non-overlapping CIDR ranges across dev, test, prod, and shared environments with automated CI overlap checks — enabling topology transitions without renumbering spokes.',
      'Configured VNet peering, App Service VNet integration, delegated subnets, Service Endpoints, Azure Bastion access patterns, and default-deny PaaS firewalls.',
    ],
  },
  {
    title: 'FinOps & Cloud Cost Governance',
    summary: 'Automated subscription budgets, enforced chargeback tags, SKU right-sizing, and decommissioning.',
    bullets: [
      'Embedded FinOps guardrails directly into subscription vending by automatically provisioning monthly Azure Consumption Budgets with actual and forecasted threshold alerts on every subscription.',
      'Enforced mandatory FinOps tagging (costCenter, ownerTeam, application, system, environment, purpose) in IaC validation for accurate cost attribution and chargeback.',
      'Managed PaaS SKU right-sizing, Logic Apps and hosting cost modeling, atomic usage quotas, and verified decommissioning workflows for retired workloads.',
    ],
  },
  {
    title: 'Self-Hosted CI/CD Architecture (Azure DevOps, GitHub Actions & Artifacts)',
    summary: 'Self-hosted Azure Pipelines agent pools, OIDC workflows, JFrog Artifactory, and supply-chain verification.',
    bullets: [
      'Designed and operated self-hosted Azure Pipelines agent pools, least-privilege service connections, and reusable pipeline templates for infrastructure and policy releases.',
      'Built GitHub Actions workflows with keyless OIDC federation, scoped GitHub App tokens, pinned Terraform lockfiles, and automated Azure-vs-Terraform drift checks.',
      'Operated private artifact delivery with JFrog Artifactory (including self-hosted ARM64 Lima/Docker infrastructure over Tailscale) with SHA-256 checksum verification on release packages.',
    ],
  },
  {
    title: 'Architecture Decision Records (ADRs), Security Reviews & Infra Testing',
    summary: 'ADRs, multi-repo security reviews, Pester, Terraform plan guards, and Robot Framework.',
    bullets: [
      'Authored Architecture Decision Records (ADRs), operational runbooks, and structured multi-repo security reviews covering supply-chain boundaries, RBAC readiness, dependency/secret scanning, and recovery gaps.',
      'Built test-first infrastructure gates using Pester, custom Terraform plan-safety validators (blocking unintended deletes/replacements), Python unittest suites, Playwright smoke tests, and the open-source Robot Framework AzureProbe library.',
    ],
  },
];

const experience = [
  {
    role: 'Senior Azure Developer',
    company: 'OP Financial Group',
    period: 'Mar 2024 – Present',
    location: 'Helsinki, Finland',
    bullets: [
      'Architect and operate CAF/WAF-aligned Platform and Application Landing Zones in Terraform and Bicep supporting AWS-to-Azure and on-premises-to-Azure migrations in regulated banking.',
      'Lead management group restructuring and zero-downtime subscription migrations across management groups (policy/RBAC inheritance impact analysis, compliance validation, and IaC state adoption).',
      'Automate subscription vending, Entra ID / Azure RBAC access controls, and VNet / IPAM CIDR allocation for onboarding workloads.',
      'Design and maintain self-hosted Azure Pipelines agent pools, service connections, GitHub Actions runners, and JFrog Artifactory release packaging.',
      'Drive multi-phase Azure Policy rollouts (DoNotEnforce → compliance reporting → enforcement) through SAFe and ServiceNow, backed by Pester, Terraform tests, and ADRs.',
    ],
  },
  {
    role: 'Test Automation Technical Lead',
    company: 'Accenture (OP Financial Group Finland)',
    period: 'Nov 2018 – Mar 2024',
    location: 'Helsinki, Finland',
    bullets: [
      'Led three QA and DevOps teams operating 50 AWS CI/CD pipelines across dev, test, staging, and production environments.',
      'Managed AWS CDK infrastructure, IAM roles, AWS Control Tower, AWS Organizations, CloudWatch alarms, and Splunk dashboards.',
      'Built Java and Selenium automation frameworks, reporting solutions, and environment tooling for card and credit applications.',
    ],
  },
  {
    role: 'Senior Selenium Automation Expert',
    company: 'Tata Consultancy Services (Bank of Montreal)',
    period: 'Oct 2017 – Oct 2018',
    location: 'Pune, India',
    bullets: [
      'Built data-driven Selenium (POM, TestNG, Extent Reports), Appium/BrowserStack mobile, API, and SQL database automation frameworks.',
      'Mentored QA engineers in automation architecture, test planning, defect triage, and Agile testing.',
    ],
  },
  {
    role: 'Software Quality Assurance Analyst',
    company: 'BNY Mellon (JPMC, E-Trade, PNC, Citi)',
    period: 'May 2015 – Oct 2017',
    location: 'Pune, India',
    bullets: [
      'Built 50% of the MI Selenium framework, migrated 1,000+ QTP/UFT test cases to Selenium, and authored 500+ regression scripts.',
      'Executed 2,000+ functional, regression, and mobile test cases across dev, QA, and UAT environments.',
    ],
  },
];

export default function ResumePage() {
  return (
    <article className="page-shell resume-page">
      <header className="page-heading">
        <span className="eyebrow">Resume &amp; Technical Capabilities</span>
        <h1>Sunny Bharne</h1>
        <p className="page-intro">
          Senior Azure Platform Engineer in Helsinki with 11+ years in regulated banking and financial services.
          Specializing in CAF Azure Landing Zones, AI Landing Zones &amp; Microsoft Foundry, automated vending
          (subscriptions, Entra ID OIDC, policy, FinOps), event-driven policy governance, enterprise networking, and self-hosted CI/CD.
        </p>
        <nav className="project-links" aria-label="Resume links">
          <Link className="text-link" href="/projects/">Personal projects</Link>
          <a className="text-link" href="https://www.linkedin.com/in/sunnybharne/">LinkedIn</a>
          <a className="text-link" href="https://github.com/sunnybharne">GitHub</a>
          <a className="text-link" href="mailto:sunny@papliba.com">Email</a>
          <Link className="text-link" href="/about/">Short bio</Link>
        </nav>
      </header>

      <section className="page-section resume-section" aria-labelledby="skills-matrix-heading">
        <h2 id="skills-matrix-heading">Core skills matrix</h2>
        <div className="resume-matrix">
          {skillGroups.map((group) => (
            <div className="resume-matrix-row" key={group.area}>
              <h3>{group.area}</h3>
              <ul className="stack-chips">
                {group.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="page-section resume-section" aria-labelledby="capabilities-heading">
        <h2 id="capabilities-heading">Azure platform, AI &amp; CAF capabilities</h2>
        <p className="resume-section-note">
          Core domains are expanded below; click any section to expand or collapse details. Print this page to save a clean PDF copy.
        </p>
        <div className="resume-capabilities">
          {capabilityDeepDives.map((cap) => (
            <details className="policy-group resume-capability" key={cap.title} open={cap.defaultOpen}>
              <summary>
                <span className="resume-capability-head">
                  <span className="resume-capability-title">{cap.title}</span>
                  <span className="resume-capability-summary">{cap.summary}</span>
                </span>
              </summary>
              <ul className="resume-bullets">
                {cap.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      </section>

      <section className="page-section resume-section" aria-labelledby="experience-heading">
        <h2 id="experience-heading">Experience</h2>
        <ol className="resume-timeline">
          {experience.map((job) => (
            <li className="resume-role" key={`${job.company}-${job.period}`}>
              <div className="resume-role-meta">
                <span className="resume-role-period">{job.period}</span>
                <span>{job.location}</span>
              </div>
              <div className="resume-role-body">
                <h3>
                  {job.role} <span className="resume-role-company">· {job.company}</span>
                </h3>
                <ul className="resume-bullets">
                  {job.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="page-section resume-section" aria-labelledby="personal-platform-heading">
        <h2 id="personal-platform-heading">Personal architecture project</h2>
        <div className="resume-project-card">
          <h3>
            <Link href="/articles/papliba/">Papliba — Azure Enterprise Platform, AI Landing Zone &amp; Backstage IDP</Link>
          </h3>
          <ul className="resume-bullets">
            <li>
              Engineered an end-to-end CAF Azure Landing Zone across five subscriptions with Terraform (<code>azurerm</code> + <code>azapi</code>),
              HCP Terraform, and keyless GitHub Actions OIDC — automating subscription, FinOps budget, and per-workload managed identity vending.
            </li>
            <li>
              Built hub-and-spoke networking (evaluating vWAN vs. classic hub-spoke and AVNM IPAM → fixed CIDRs),
              a 34-control deny-public-access policy initiative, PowerShell DSC Windows/Linux baselines, and GitOps time-bound policy exemptions.
            </li>
            <li>
              Implemented Microsoft Foundry AI landing zone infrastructure (Entra-only auth, private subnet endpoints, custom <code>ai-private-network</code> policy)
              and an event-driven governance pipeline (Event Grid → Event Hubs → Python Azure Functions → Backstage developer portal).
            </li>
          </ul>
        </div>
      </section>

      <section className="page-section resume-section" aria-labelledby="education-heading">
        <h2 id="education-heading">Education &amp; background</h2>
        <p className="prose-copy">
          <strong>B.E., Mechanical Engineering</strong> (2011–2015) · Datta Meghe Institute of Engineering, Technology and Research.
          Previously held AWS Certified Solutions Architect – Associate (2020–2023).
        </p>
      </section>
    </article>
  );
}
