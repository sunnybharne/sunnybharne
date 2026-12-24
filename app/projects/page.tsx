import Link from 'next/link';
import { Arrow, WorkbenchMark } from '@/app/components/Icons';
import PageHead from '@/app/components/PageHead';
import { pageMetadata } from '@/lib/metadata';
import styles from './projects.module.css';

export const metadata = pageMetadata({
  title: 'Things I’ve made',
  description: 'Apps and tools Sunny Bharne builds after work: Papliba Workbench, a practice cloud on Azure, and small tools on GitHub.',
  path: '/projects/',
});

const small = [
  {
    name: 'A front page for my cloud',
    href: '/articles/azure-landing-zone-lab/',
    text: 'One page that shows what runs in my practice cloud and which safety rules are on.',
  },
  {
    name: 'A list of rules that updates itself',
    href: '/articles/azure-landing-zone-lab/',
    text: 'Notices when a safety rule changes, checks the change and updates the list.',
  },
  {
    name: 'tokenheat',
    href: 'https://github.com/sunnybharne/tokenheat',
    text: 'Draws a calendar of how much AI I use each day. My AI usage page grew out of it.',
  },
  {
    name: 'AzureProbe',
    href: 'https://github.com/sunnybharne/robotframework-azureprobe',
    text: 'Checks a cloud computer without changing anything: is it there, is it on, is it set up right?',
  },
  {
    name: 'pi-agent.nvim',
    href: 'https://github.com/sunnybharne/pi-agent.nvim',
    text: 'Connects Neovim, a text editor, to Codex, an AI that writes code.',
  },
];

/** The app's panel, with the words papliba.com shows in it. */
function WorkbenchWindow() {
  return (
    <div className={styles.stage} role="img" aria-label="The Papliba Workbench panel. It says: Hello World, your panel is live in Copilot.">
      <div className={`panel ${styles.window}`} aria-hidden="true">
        <div className={styles.brand}><WorkbenchMark /> Papliba Workbench <span className="chip">Connected</span></div>
        <strong>Hello World</strong>
        <p>Your panel is live in Copilot</p>
        <span className={styles.fakeButton}>Ping Extension</span>
        <span className={styles.fakeButton}>Refresh State</span>
      </div>
    </div>
  );
}

/** Four networks around one hub, in the four colours of the app icon. */
function CloudPicture() {
  const rooms = [['Try', 1, 1], ['Test', 329, 1], ['Live', 1, 219], ['Shared', 329, 219]] as const;
  return (
    <div className={styles.stage}>
      <svg className={styles.cloud} viewBox="0 0 480 290" role="img" aria-label="Four networks, called Try, Test, Live and Shared, each joined to one main network in the middle.">
        <path className={styles.wire} d="M150 36H240V254H150M330 36H240V254H330" />
        {rooms.map(([name, x, y], i) => (
          <g key={name} transform={`translate(${x} ${y})`}>
            <rect className={styles.room} width="150" height="70" rx="16" />
            <rect className={styles[`dot${i}`]} x="20" y="25" width="20" height="20" rx="5" />
            <text x="54" y="43">{name}</text>
          </g>
        ))}
        <rect className={styles.hub} x="145" y="105" width="190" height="80" rx="18" />
        <text className={styles.hubText} x="240" y="153" textAnchor="middle">Main network</text>
      </svg>
    </div>
  );
}

export default function ProjectsPage() {
  return (
    <>
      <PageHead title="Things I’ve made">
        <p className="lead">I build these in my own time. None of it uses my employer’s systems.</p>
      </PageHead>

      <div className={`wrap ${styles.big}`}>
        <section className="panel">
          <WorkbenchWindow />
          <div className={styles.text}>
            <h2>Papliba Workbench</h2>
            <p>
              My latest app. It adds your own panel to GitHub Copilot, the AI helper many programmers use, so the
              things you need sit next to the chat.
            </p>
            <a className="button" href="https://papliba.com/">Visit papliba.com <Arrow /></a>
          </div>
        </section>
        <section className="panel">
          <CloudPicture />
          <div className={styles.text}>
            <h2>My practice cloud</h2>
            <p>
              A small copy of what a big company runs on Azure, Microsoft’s cloud. I use it to try ideas from start to
              finish, away from anyone’s real systems.
            </p>
            <Link className="button" href="/articles/azure-landing-zone-lab/">How I built it <Arrow /></Link>
          </div>
        </section>
      </div>

      <section className={`wrap section ${styles.small}`} aria-labelledby="small-title">
        <div className="section-title"><h2 id="small-title">Smaller things</h2></div>
        <ul className="article-list">
          {small.map(({ name, href, text }) => (
            <li key={name}>
              <h3>{href.startsWith('/') ? <Link href={href}>{name}</Link> : <a href={href}>{name}</a>}</h3>
              <p>{text}</p>
              <span>{href.startsWith('/') ? 'Article' : 'GitHub'}</span>
            </li>
          ))}
        </ul>
        <p className="more"><a className="button quiet" href="https://github.com/sunnybharne?tab=repositories">All my code on GitHub</a></p>
      </section>
    </>
  );
}
