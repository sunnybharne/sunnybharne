import type { CSSProperties } from 'react';
import UsageBars from '@/app/components/UsageBars';
import UsageColumns from '@/app/components/UsageColumns';
import styles from '@/app/components/Usage.module.css';
import { pageMetadata } from '@/lib/metadata';
import { group, inDays, inWords, longDate, money, providers, total } from '@/lib/usage';
import { computersUpdated, usageDays, usageTotals } from '@/lib/usage-data';

export const metadata = pageMetadata({
  title: 'How much I code with AI',
  description: 'Every day of Sunny Bharne’s AI coding since July 2026, with Codex, Antigravity and Claude Code.',
  path: '/usage/',
});

/** Rolls the digits of a number into place. The number itself stays in the text, to read out and to copy. */
function Roll({ children }: { children: string }) {
  return (
    <span className={styles.roll}>
      {children}
      <span aria-hidden="true">
        {[...children].map((mark, i) => (
          <i key={i} data-mark={mark} data-digit={/\d/.test(mark) || undefined} style={{ '--digit': mark, '--order': i } as CSSProperties} />
        ))}
      </span>
    </span>
  );
}

export default function UsagePage() {
  const weeks = group(usageDays, 'week');
  const { activeDays, longestStreakDays, currentStreakDays, totalTokens, costUsd } = usageTotals;
  const costs = providers.map((_, i) => total(weeks.map(({ values }) => values[i])));
  const favourite = providers[costs.indexOf(Math.max(...costs))];
  const [tokens, unit] = inWords(totalTokens).split(' ');

  return (
    <div className={`wrap ${styles.usage}`}>
      <header className={styles.hero}>
        <div>
          <h1><span>Hi, I’m Sunny. </span><span>I use AI almost every day.</span></h1>
          <p className="lead">
            <b><Roll>{String(activeDays)}</Roll> of the last {usageDays.length} days</b>, and <Roll>{String(longestStreakDays)}</Roll> in a row
            {currentStreakDays === longestStreakDays ? ' so far' : ''}. Mostly <b>{favourite}</b>. It adds up to{' '}
            <Roll>{tokens}</Roll> {unit} tokens, or <b><Roll>{money(costUsd, 0)}</Roll></b> at <span className={styles.phrase}>pay-as-you-go</span> prices.
          </p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- static export serves images as they are */}
        <img src="/profile.webp" alt="Sunny at a desk, filming with a phone on a hand-held stand" width={1280} height={1280} />
      </header>

      <UsageBars weeks={weeks} days={group(usageDays, 'day')} />

      <section>
        <h2>Days a week with each AI</h2>
        <div className={styles.tools}>
          {providers.map((name, i) => (
            <div key={name}>
              <h3>{name} <span>{money(costs[i], 0)}</span></h3>
              <UsageColumns buckets={weeks} tool={i} label={`Days a week with ${name}`} />
            </div>
          ))}
        </div>
      </section>

      <section className={styles.more}>
        <details>
          <summary>Every week as a table</summary>
          <div className={styles.tableWrap} role="region" aria-label="Every week" tabIndex={0}>
            <table className={styles.table}>
              <thead>
                <tr><th scope="col">Week</th><th scope="col">Total</th>{providers.map((name) => <th scope="col" key={name}>{name}</th>)}</tr>
              </thead>
              <tbody>
                {[...weeks].reverse().map(({ key, title, values, days }) => (
                  <tr key={key}>
                    <th scope="row">{title}</th>
                    <td><b>{money(total(values))}</b></td>
                    {values.map((value, i) => <td key={providers[i]}>{days[i] > 0 ? <><small>{inDays(days[i])}</small> {money(value)}</> : '–'}</td>)}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr><th scope="row">All {weeks.length} weeks</th><td>{money(costUsd)}</td>{costs.map((cost, i) => <td key={providers[i]}>{money(cost)}</td>)}</tr>
              </tfoot>
            </table>
          </div>
        </details>
        <details>
          <summary>How I count</summary>
          <ul>
            <li>A <b>token</b> is a short piece of text, about three quarters of a word. AI tools charge by the token.</li>
            <li>The <b>cost</b> is what my tokens would come to at public pay-as-you-go prices. It’s an estimate, not a bill.</li>
            <li>T3 Code, the app I run these tools in, shows the last 90 days. This page keeps every day.</li>
            <li>Days before 23 September 2026 are estimated from files on my computers, using <a href="https://github.com/sunnybharne/tokenheat">tokenheat</a>.</li>
            <li>Last update: {computersUpdated.map((date, i) => `Computer ${i + 1} on ${longDate(date)}`).join(', ')}.</li>
          </ul>
        </details>
      </section>
    </div>
  );
}
