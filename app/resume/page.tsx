import Link from 'next/link';
import PageHead from '@/app/components/PageHead';
import PrintButton from '@/app/components/PrintButton';
import { pageMetadata } from '@/lib/metadata';
import styles from './resume.module.css';

export const metadata = pageMetadata({
  title: 'Resume',
  description: 'Resume of Sunny Bharne, Senior Azure Developer in Helsinki, working on software for banks since 2015.',
  path: '/resume/',
});

const skillGroups = [
  {
    area: 'Azure',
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
    area: 'AI on Azure',
    items: [
      'Microsoft Foundry / Azure OpenAI',
      'AI Landing Zones & AI Vending',
      'AI Policies & Private Network Controls',
      'Entra-Only AI Auth & Custom Inference RBAC',
      'Content Filters & Quota Governance',
    ],
  },
  {
    area: 'Automation',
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
    area: 'Rules and security',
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
    area: 'Networks',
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
    area: 'Costs, releases and testing',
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
    area: 'AWS and software testing',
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
    area: 'Programming',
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
    title: 'Moving to Azure',
    summary: 'Moving apps from AWS and company servers to Azure, and reorganising accounts without downtime.',
    bullets: [
      'Designed and maintained a CAF- and Well-Architected Framework (WAF)–aligned management group hierarchy separating Platform (Connectivity, Identity, Management, Security), Landing Zones (Corp, Online, Local), Sandboxes, and Decommissioned scopes.',
      'Executed AWS-to-Azure and on-premises-to-Azure migrations — mapping AWS Organizations, Control Tower, IAM, VPCs, and CI/CD pipelines onto governed Azure Landing Zones, Entra ID/RBAC, private hub-spoke networking, and Terraform/Bicep.',
      'Led management group migrations and subscription-to-management-group re-parenting safely without workload disruption: running pre-move Azure Policy and RBAC inheritance impact assessments, validating parity in DoNotEnforce mode, staging temporary scoped exemptions where needed, and verifying post-move compliance.',
      'Structured IaC parameter directories to mirror the live Azure management group tree so scope, ownership, and governance transitions remain auditable in Git.',
    ],
  },
  {
    title: 'The base every app sits on',
    summary: 'Setting up and running the parts of the cloud that all teams share.',
    bullets: [
      'Built and operated Platform Landing Zones (connectivity, identity, management, security) and Application Landing Zones (Corp and Online workload subscriptions) for enterprise on-premises-to-Azure migrations.',
      'Managed shared platform landing zone services — VNet-integrated App Service hosting, shared PostgreSQL Flexible Server with Entra AD auth, default-deny StorageV2, Event Hubs, and Microsoft Foundry endpoints — with per-workload RBAC boundaries.',
      'Adopted brownfield subscriptions into declarative IaC using Terraform native import blocks and lifecycle prevent_destroy safeguards.',
    ],
  },
  {
    title: 'Ready-made cloud accounts',
    summary: 'A new team gets its account automatically, with sign-in, access, a budget and safety rules in place.',
    bullets: [
      'Subscription vending: Reusable Terraform and Bicep modules provisioning subscriptions via billing scopes/aliases, placing them into target management groups, and validating mandatory ownership/cost tags at plan time.',
      'IAM & Entra ID federation vending: Automated per-subscription User-Assigned Managed Identities (separated by Contributor deploy vs. Reader audit roles), scoped Azure RBAC/custom roles, and passwordless Entra Workload Identity Federation (OIDC / api://AzureADTokenExchange) credentials for GitHub Actions and Azure DevOps.',
      'Policy vending: Parameter-driven Azure Policy assignments, 34+ deny-public-access controls, Modify private-disk defaults, and GitOps-reviewed time-limited exemptions with mandatory compensating controls.',
    ],
  },
  {
    title: 'AI on Azure',
    summary: 'Safe places to run AI models, with private access and limits on use.',
    bullets: [
      'Implemented Microsoft Foundry (Azure OpenAI) platform solutions in Terraform — provisioning Foundry accounts, platform projects, regional model deployments, and Microsoft.DefaultV2 content filters.',
      'Built AI Landing Zone & workload vending patterns with dedicated network perimeters (Microsoft.CognitiveServices service endpoints on delegated app subnets), Entra-only authentication with API keys disabled, and least-privilege chat-completions-only RBAC for runtime managed identities.',
      'Managed AI policies and governance controls including custom ai-private-network policy definitions, scoped waivers, pre-apply CI firewall/subnet/model validation, and per-workload usage quota reservations.',
    ],
  },
  {
    title: 'Safety rules',
    summary: 'Rules that are tested first, switched on in steps, and reported on automatically.',
    bullets: [
      'Event-driven policy report generation: Built an Azure Event Grid → Event Hubs → Python Azure Functions pipeline that captures policy assignment events, fetches authoritative ARM records, opens validated PRs into a central inventory repository, and surfaces live compliance/policy state in Backstage.',
      'Event-driven policy testing & verification: Automated end-to-end validation of policy definitions, initiative member reference IDs, live assignment creation/convergence, and regression checks using Pester, Python unittest, and Terraform plan assertions.',
      'Multi-phase policy release governance: Executed structured rollouts across regulated banking environments — Phase 1: DoNotEnforce audit deployment → Phase 2: automated compliance reporting and remediation with workload teams → Phase 3: staged enforcement via SAFe releases, ServiceNow change records, and GitOps-managed time-bound exemptions.',
      'Authored custom Azure Machine Configuration / PowerShell DSC modules and MOF schemas for Windows (Firewall, Script Block Logging) and Linux (Ubuntu kernel hardening: kernel.randomize_va_space, fs.suid_dumpable) with management-group audit and autocorrection.',
    ],
  },
  {
    title: 'Networks',
    summary: 'Joining cloud networks, planning their addresses and keeping them private.',
    bullets: [
      'Designed enterprise hub-and-spoke network architectures and evaluated Azure Virtual WAN (vWAN) vs. classic hub-and-spoke VNet peering to balance routing control, operational simplicity, and cost.',
      'Implemented IPAM and enterprise address-space planning — using Azure Virtual Network Manager IPAM and deterministic non-overlapping CIDR ranges across dev, test, prod, and shared environments with automated CI overlap checks — enabling topology transitions without renumbering spokes.',
      'Configured VNet peering, App Service VNet integration, delegated subnets, Service Endpoints, Azure Bastion access patterns, and default-deny PaaS firewalls.',
    ],
  },
  {
    title: 'Costs',
    summary: 'A budget, alerts and cost labels on every account, and shutting down what nobody uses.',
    bullets: [
      'Embedded FinOps guardrails directly into subscription vending by automatically provisioning monthly Azure Consumption Budgets with actual and forecasted threshold alerts on every subscription.',
      'Enforced mandatory FinOps tagging (costCenter, ownerTeam, application, system, environment, purpose) in IaC validation for accurate cost attribution and chargeback.',
      'Managed PaaS SKU right-sizing, Logic Apps and hosting cost modeling, atomic usage quotas, and verified decommissioning workflows for retired workloads.',
    ],
  },
  {
    title: 'Builds and releases',
    summary: 'Running the machines and pipelines that build, check and ship changes.',
    bullets: [
      'Designed and operated self-hosted Azure Pipelines agent pools, least-privilege service connections, and reusable pipeline templates for infrastructure and policy releases.',
      'Built GitHub Actions workflows with keyless OIDC federation, scoped GitHub App tokens, pinned Terraform lockfiles, and automated Azure-vs-Terraform drift checks.',
      'Operated private artifact delivery with JFrog Artifactory (including self-hosted ARM64 Lima/Docker infrastructure over Tailscale) with SHA-256 checksum verification on release packages.',
    ],
  },
  {
    title: 'Testing and reviews',
    summary: 'Testing cloud changes before they go live, reviewing security, and writing down decisions.',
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
      'Build and run the bank’s shared Azure setup (landing zones) in Terraform and Bicep, for apps moving in from AWS and from the bank’s own servers.',
      'Lead moves of Azure subscriptions between management groups without downtime, after checking how the rules (Azure Policy) and access (RBAC) will change.',
      'Automate what a new team needs: its subscription, sign-in and access (Entra ID, RBAC) and network addresses (VNet, IPAM).',
      'Look after the machines that build and release changes: self-hosted Azure Pipelines agents, GitHub Actions runners and JFrog Artifactory.',
      'Switch on Azure Policy rules in steps: report first, then enforce. Changes go through SAFe and ServiceNow, are tested with Pester and Terraform, and are written down as decision records (ADRs).',
    ],
  },
  {
    role: 'Test Automation Technical Lead',
    company: 'Accenture (OP Financial Group Finland)',
    period: 'Nov 2018 – Mar 2024',
    location: 'Helsinki, Finland',
    bullets: [
      'Led three testing and DevOps teams that ran 50 release pipelines (CI/CD) on AWS, from development to production.',
      'Looked after the AWS setup: accounts (Control Tower, Organizations), access (IAM), infrastructure code (CDK), alarms (CloudWatch) and dashboards (Splunk).',
      'Built test tools and reports in Java and Selenium for the card and credit apps.',
    ],
  },
  {
    role: 'Senior Selenium Automation Expert',
    company: 'Tata Consultancy Services (Bank of Montreal)',
    period: 'Oct 2017 – Oct 2018',
    location: 'Pune, India',
    bullets: [
      'Built automatic tests for web (Selenium, TestNG, Extent Reports), phones (Appium, BrowserStack), APIs and SQL databases.',
      'Coached other testers in test design, planning, sorting out bugs and Agile testing.',
    ],
  },
  {
    role: 'Software Quality Assurance Analyst',
    company: 'BNY Mellon (JPMC, E-Trade, PNC, Citi)',
    period: 'May 2015 – Oct 2017',
    location: 'Pune, India',
    bullets: [
      'Built half of the MI Selenium framework, moved more than 1,000 tests to it from QTP/UFT, and wrote more than 500 regression tests.',
      'Ran more than 2,000 functional, regression and mobile tests in the development, QA and UAT environments.',
    ],
  },
];

export default function ResumePage() {
  return (
    <div className="resume">
      <PageHead title="Sunny Bharne">
        <p className="lead">
          <b>Senior Azure Developer</b> in Helsinki. I’ve worked on software for banks since 2015: first testing it, then
          leading test teams, and now building the cloud it runs on.
        </p>
        <div className="buttons">
          <PrintButton />
          <a className="button quiet" href="mailto:sunny.bharne@outlook.com">sunny.bharne@outlook.com</a>
          <a className="button quiet" href="https://www.linkedin.com/in/sunnybharne/">LinkedIn</a>
          <a className="button quiet" href="https://github.com/sunnybharne">GitHub</a>
        </div>
      </PageHead>

      <section className="wrap section" aria-labelledby="experience-heading">
        <h2 id="experience-heading">Experience</h2>
        <ol className={styles.jobs}>
          {experience.map((job) => (
            <li key={`${job.company}-${job.period}`}>
              <div>
                <h3>{job.role}</h3>
                <p>{job.company}</p>
                <p className="muted">{job.period}<br />{job.location}</p>
              </div>
              <ul>
                {job.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
              </ul>
            </li>
          ))}
        </ol>
      </section>

      <section className="wrap section" aria-labelledby="capabilities-heading">
        <h2 id="capabilities-heading">What I can do</h2>
        <p className={`muted no-print ${styles.hint}`}>Open a line for the technical detail.</p>
        <div className={styles.capabilities}>
          {capabilityDeepDives.map((cap) => (
            <details key={cap.title}>
              <summary>
                <h3>{cap.title}</h3>
                <span>{cap.summary}</span>
              </summary>
              <ul>
                {cap.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
              </ul>
            </details>
          ))}
        </div>
      </section>

      <section className="wrap section" aria-labelledby="skills-heading">
        <h2 id="skills-heading">Skills</h2>
        <dl className={styles.skills}>
          {skillGroups.map((group) => (
            <div key={group.area}>
              <dt>{group.area}</dt>
              <dd>{group.items.join(', ')}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="wrap section" aria-labelledby="lab-heading">
        <h2 id="lab-heading">My practice cloud</h2>
        <ul className={styles.lab}>
          <li>
            Built an Azure landing zone with five subscriptions in Terraform (<code>azurerm</code> and <code>azapi</code>) and HCP Terraform. New
            subscriptions arrive with a budget and their own managed identities, and GitHub Actions signs in without stored passwords (OIDC).
          </li>
          <li>
            Joined its networks hub-and-spoke, after comparing vWAN and AVNM IPAM. 34 policy controls block public access, PowerShell DSC keeps
            Windows and Linux settings right, and exceptions are reviewed in Git and have an end date.
          </li>
          <li>
            Runs Microsoft Foundry models on a private network with Entra ID sign-in only. Policy changes flow from Event Grid through Event
            Hubs and Python Azure Functions into a list shown in a Backstage portal.
          </li>
        </ul>
        <p className="no-print"><Link href="/projects/">See it and the other things I’ve made</Link></p>
      </section>

      <section className="wrap section" aria-labelledby="education-heading">
        <h2 id="education-heading">Education</h2>
        <p className={styles.education}>
          <strong>B.E., Mechanical Engineering</strong>, 2011–2015. Datta Meghe Institute of Engineering, Technology and Research.
          Previously held AWS Certified Solutions Architect – Associate (2020–2023).
        </p>
      </section>
    </div>
  );
}
