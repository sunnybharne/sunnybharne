import Link from 'next/link';
import AirfieldScene from '@/app/components/AirfieldScene';
import ArticleList from '@/app/components/ArticleList';
import LandingZoneMap from '@/app/components/LandingZoneMap';
import UsageColumns, { Swatch } from '@/app/components/UsageColumns';
import videoFeed from '@/data/videos.json';
import { getArticles } from '@/lib/articles';
import { compactTokens, count, group, money, providers } from '@/lib/usage';
import { usageData, usageTotals } from '@/lib/usage-data';
import styles from './home.module.css';

const work = [
  ['Landing zones', 'Subscriptions, networks and access, built in Terraform and Bicep for workloads moving in from AWS and on-premises.'],
  ['Policy', 'Azure Policy rolled out in stages: report first, fix it with the teams, then enforce.'],
  ['Pipelines', 'Self-hosted Azure Pipelines agents and GitHub Actions that release infrastructure and policy.'],
  ['Tests', 'Infrastructure tested with Pester and Terraform, and architecture decisions written down as records.'],
];

export default async function HomePage() {
  const articles = await getArticles();
  const videos = videoFeed.videos.slice(0, 3);
  const months = group(usageData.rows, { start: usageData.start, from: 0, to: usageData.days - 1, unit: 'month', measure: 'cost' });

  return (
    <>
      <section className={`hero ${styles.hero}`}>
        <AirfieldScene />
        <div className="wrap">
          <h1>I’m Sunny. I build Azure landing zones.</h1>
          <p className="lead">
            A landing zone is the airport for a company’s cloud apps: network, identity, policy and pipelines are in place
            before the first one arrives. I build them at OP Financial Group in Helsinki.
          </p>
          <div className="link-row">
            <Link className="button" href="/resume/">See my resume</Link>
            <Link href="/projects/">Tour my own landing zone</Link>
          </div>
        </div>
      </section>

      <section className={`wrap section ${styles.person}`} aria-labelledby="work-title">
        {/* eslint-disable-next-line @next/next/no-img-element -- static export serves images as they are */}
        <img src="/profile.jpg" alt="Sunny at a desk with a wall of monitors, filming with a phone on a gimbal" width={800} height={800} />
        <div>
          <h2 id="work-title">Senior Azure Developer, eleven years in banking and finance</h2>
          <p className="lead">
            At OP Financial Group I work on the platform that the bank’s teams build on.
          </p>
          <dl className={styles.work}>
            {work.map(([name, text]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
          <p>
            Before Azure I led three QA and DevOps teams running 50 AWS pipelines, and built test automation for banks from
            Pune and Helsinki.
          </p>
          <div className="link-row">
            <Link href="/about/">More about me</Link>
            <a href="https://www.linkedin.com/in/sunnybharne/">LinkedIn</a>
            <a href="https://github.com/sunnybharne">GitHub</a>
          </div>
        </div>
      </section>

      <section className="field section" aria-labelledby="lab-title">
        <div className="wrap">
          <div className={styles.intro}>
            <h2 id="lab-title">My own landing zone</h2>
            <p className="lead">
              I run a five-subscription lab outside work to try platform ideas end to end. Here it is as an airport.
            </p>
          </div>
          <LandingZoneMap />
          <div className={`link-row ${styles.after}`}>
            <Link className="button" href="/projects/">See the projects</Link>
            <Link href="/articles/azure-landing-zone-lab/">Read how the lab is built</Link>
          </div>
        </div>
      </section>

      <section className={`wrap section ${styles.usage}`} id="ai-activity" aria-labelledby="usage-title">
        <div>
          <h2 id="usage-title">AI coding, every month on record</h2>
          <p className="lead">
            Since July 2026 I have used {compactTokens(usageTotals.totalTokens)} tokens in {count(usageTotals.sessions)} sessions.
            At public API prices that is {money(usageTotals.costUsd, 0)}.
          </p>
          <ul className={styles.legend}>
            {providers.map((name, i) => <li key={name}><Swatch provider={i} />{name}</li>)}
          </ul>
          <Link className="button" href="/usage/">Open the full record</Link>
        </div>
        <UsageColumns buckets={months} measure="cost" label="Cost per month, stacked by tool" />
      </section>

      <section className="field section" aria-labelledby="articles-title">
        <div className="wrap">
          <div className="section-head">
            <h2 id="articles-title">Notes from the lab</h2>
            <Link href="/articles/">All {articles.length} articles</Link>
          </div>
          <ArticleList articles={articles.slice(0, 6)} heading="h3" />
        </div>
      </section>

      {videos.length > 0 ? (
        <section className="wrap section" aria-labelledby="videos-title">
          <div className="section-head">
            <h2 id="videos-title">On YouTube</h2>
            <a href="https://www.youtube.com/@sunnybharne" rel="me">All videos</a>
          </div>
          <ul className={styles.videos}>
            {videos.map((video) => (
              <li key={video.id}>
                <a href={video.url}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- external YouTube thumbnail */}
                  <img src={video.thumbnail.replace('hqdefault', 'maxresdefault')} alt="" width={1280} height={720} loading="lazy" />
                  <h3>{video.title}</h3>
                </a>
                <p className="muted">{[video.views && `${video.views} views`, video.published].filter(Boolean).join(', ')}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
