import Link from 'next/link';
import ArticleList from '@/app/components/ArticleList';
import { Arrow, WorkbenchMark } from '@/app/components/Icons';
import UsageColumns, { Swatch } from '@/app/components/UsageColumns';
import videoFeed from '@/data/videos.json';
import { getArticles } from '@/lib/articles';
import { group, inWords, longDate, money, providers } from '@/lib/usage';
import { usageData, usageTotals, usageUpdated } from '@/lib/usage-data';
import styles from './home.module.css';

const units: Record<string, string> = { h: 'hour', d: 'day', w: 'week', mo: 'month', y: 'year' };

/** YouTube shortens the age of a video to "4mo ago". */
function spellOut(published: string) {
  const [, number, unit] = /^(\d+)(mo|h|d|w|y)\b/.exec(published) ?? [];
  return unit ? `${number} ${units[unit]}${number === '1' ? '' : 's'} ago` : published;
}

export default async function HomePage() {
  const articles = await getArticles();
  const videos = videoFeed.videos.slice(0, 3);
  const months = group(usageData.rows, { start: usageData.start, from: 0, to: usageData.days - 1, unit: 'month', measure: 'cost' });

  return (
    <>
      <section className={`wrap ${styles.hero}`}>
        <div>
          <h1>Hi, I’m Sunny.</h1>
          <p className="lead">
            I help build the <b>cloud</b> that a <b>bank in Helsinki</b> runs its apps on. After work, I make{' '}
            <b>YouTube videos</b> about AI and coding.
          </p>
          <div className="buttons">
            <Link className="button" href="/resume/">See my resume <Arrow /></Link>
            <a className="button quiet" href="https://www.youtube.com/@sunnybharne" rel="me">Watch my videos</a>
          </div>
        </div>
        <div className={styles.photo}>
          {/* eslint-disable-next-line @next/next/no-img-element -- static export serves images as they are */}
          <img src="/profile.webp" alt="Sunny at a desk, filming with a phone on a hand-held stand" width={1280} height={1280} />
          <a className={`panel ${styles.app}`} href="https://papliba.com/">
            <span className={styles.appName}><WorkbenchMark /> Papliba Workbench</span>
            <span className="chip">New</span>
            <strong>My latest app</strong>
            <span>Your own panel in GitHub Copilot</span>
          </a>
        </div>
      </section>

      <section className={`wrap ${styles.worked}`} aria-labelledby="worked-title">
        <h2 id="worked-title">Where I’ve worked</h2>
        <ul>
          <li>OP Financial Group</li>
          <li>Accenture</li>
          <li>Tata Consultancy Services</li>
          <li>BNY Mellon</li>
        </ul>
      </section>

      {videos.length > 0 ? (
        <section className="wrap section" aria-labelledby="videos-title">
          <div className="section-title"><h2 id="videos-title">Latest videos</h2></div>
          <ul className={styles.videos}>
            {videos.map((video) => (
              <li key={video.id}>
                <a className="panel" href={video.url}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- external YouTube thumbnail */}
                  <img src={video.thumbnail.replace('hqdefault', 'maxresdefault')} alt="" width={1280} height={720} loading="lazy" />
                  <h3>{video.title}</h3>
                  <p>{[video.views && `${video.views} views`, video.published && spellOut(video.published)].filter(Boolean).join(', ')}</p>
                </a>
              </li>
            ))}
          </ul>
          <p className="more"><a className="button quiet" href="https://www.youtube.com/@sunnybharne" rel="me">All videos on YouTube</a></p>
        </section>
      ) : null}

      <section className="wrap section" id="ai-activity" aria-labelledby="usage-title">
        <div className="section-title">
          <h2 id="usage-title">How much I code with AI</h2>
        </div>
        <div className={`panel ${styles.usage}`}>
          <div>
            <p className="chip">Updated {longDate(usageUpdated)}</p>
            <p className={styles.total}>{money(usageTotals.costUsd, 0)}</p>
            <p>
              That’s what all my AI coding since July 2026 would cost at pay-as-you-go prices. It adds up to{' '}
              {inWords(usageTotals.totalTokens)} tokens, the small pieces of text that AI reads and writes.
            </p>
            <Link className="button" href="/usage/">See every day <Arrow /></Link>
          </div>
          <div>
            <ul className={styles.legend}>
              {providers.map((name, i) => <li key={name}><Swatch provider={i} />{name}</li>)}
            </ul>
            <UsageColumns buckets={months} measure="cost" label="Cost per month, stacked by tool" />
          </div>
        </div>
      </section>

      <section className="wrap section" aria-labelledby="articles-title">
        <div className="section-title"><h2 id="articles-title">What I’ve written</h2></div>
        <div className={styles.articles}>
          <ArticleList articles={articles.slice(0, 4)} heading="h3" />
        </div>
        <p className="more"><Link className="button quiet" href="/articles/">All {articles.length} articles</Link></p>
      </section>
    </>
  );
}
