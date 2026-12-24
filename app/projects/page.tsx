import Link from 'next/link';
import Band from '@/app/components/Band';
import LandingZoneMap from '@/app/components/LandingZoneMap';
import { pageMetadata } from '@/lib/metadata';
import styles from './projects.module.css';

export const metadata = pageMetadata({
  title: 'Projects',
  description: 'A five-subscription Azure landing zone and AI lab, a Backstage portal, event-driven policy inventory, and open-source tools by Sunny Bharne.',
  path: '/projects/',
});

const inside = [
  ['Landing zones and vending', 'Terraform (azurerm and azapi) with HCP Terraform workspaces places five subscriptions in a CAF hierarchy. Each one comes with billing aliases, mandatory cost tags, a monthly budget and managed identities per workload.'],
  ['AI landing zone', 'Microsoft Foundry accounts, projects and model deployments use Entra sign-in only, DefaultV2 content filters, VNet service endpoints and a custom ai-private-network policy.'],
  ['Policy and hardening', 'A 34-control deny-public-access initiative, time-limited exemptions reviewed in Git, and PowerShell DSC baselines that correct drift on Windows and Linux.'],
  ['Networking', 'I compared Azure Virtual WAN with hub-and-spoke and tried AVNM IPAM, then settled on fixed address ranges that never overlap. No spoke had to be renumbered.'],
];

type Project = { name: string; href: string; link: string; stack: string; summary: string };

const projects: Project[] = [
  {
    name: 'Backstage developer portal',
    href: '/articles/azure-landing-zone-lab/',
    link: 'Read about the lab',
    stack: 'Backstage, TypeScript, React, Entra ID, MkDocs',
    summary: 'The front door to the lab. It signs people in with Entra ID, shows live landing zones and policy state, and turns an exemption request into a pull request.',
  },
  {
    name: 'Event-driven policy inventory',
    href: '/resume/',
    link: 'See the scope in my resume',
    stack: 'Event Grid, Event Hubs, Python Functions, GitHub Apps',
    summary: 'Catches each policy assignment change, reads the full record from Azure, checks it against a schema and merges it into an inventory repository by pull request.',
  },
  {
    name: 'tokenheat',
    href: 'https://github.com/sunnybharne/tokenheat',
    link: 'Code on GitHub',
    stack: 'JavaScript',
    summary: 'Draws a GitHub-style heatmap of the AI tokens I use each day in Codex, Claude and Antigravity. The usage page on this site grew out of it.',
  },
  {
    name: 'AzureProbe',
    href: 'https://github.com/sunnybharne/robotframework-azureprobe',
    link: 'Code on GitHub',
    stack: 'Python, Robot Framework, PowerShell',
    summary: 'Robot Framework keywords that check an Azure VM without changing it: whether it exists, its power state, its properties and its tags.',
  },
  {
    name: 'pi-agent.nvim',
    href: 'https://github.com/sunnybharne/pi-agent.nvim',
    link: 'Code on GitHub',
    stack: 'Lua, Neovim',
    summary: 'A bridge from Neovim to the Codex CLI, made for my own editor setup.',
  },
  {
    name: 'YouTube channel',
    href: 'https://www.youtube.com/@sunnybharne',
    link: 'Watch on YouTube',
    stack: 'Azure, AI coding agents, developer tools',
    summary: 'Walkthroughs of Azure platform work, coding agents and the desk I do it from.',
  },
];

export default function ProjectsPage() {
  return (
    <>
      <Band landmark="airliner" title="Projects">
        <p className="lead">
          Things I build on my own time to try ideas from start to finish. None of it uses my employer’s systems.
        </p>
      </Band>

      <section className="field section" aria-labelledby="lab-title">
        <div className="wrap">
          <div className={styles.intro}>
            <h2 id="lab-title">The Azure landing zone and AI lab</h2>
            <p className="lead">Five subscriptions, all in Git. If a landing zone is an airport, this is mine.</p>
          </div>
          <LandingZoneMap />
        </div>
      </section>

      <section className="wrap section" aria-labelledby="inside-title">
        <div className="section-head">
          <h2 id="inside-title">How the lab is built</h2>
          <Link href="/articles/azure-landing-zone-lab/">Read the full write-up</Link>
        </div>
        <dl className={styles.inside}>
          {inside.map(([name, text]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="wrap" aria-labelledby="tools-title">
        <div className="section-head">
          <h2 id="tools-title">Parts and tools</h2>
          <a href="https://github.com/sunnybharne?tab=repositories">All public repositories</a>
        </div>
        <ul className={styles.projects}>
          {projects.map(({ name, href, link, stack, summary }) => (
            <li key={name}>
              <h3>{name}</h3>
              <p>{summary}</p>
              <p className={styles.stack}>{stack}</p>
              {href.startsWith('/') ? <Link href={href}>{link}</Link> : <a href={href}>{link}</a>}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
