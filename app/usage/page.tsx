import PageHead from '@/app/components/PageHead';
import UsageExplorer from '@/app/components/UsageExplorer';
import { pageMetadata } from '@/lib/metadata';
import { longDate } from '@/lib/usage';
import { usageData } from '@/lib/usage-data';
import styles from '@/app/components/Usage.module.css';

export const metadata = pageMetadata({
  title: 'How much I code with AI',
  description: 'Every day of Sunny Bharne’s AI coding since July 2026, with Codex, Antigravity and Claude Code.',
  path: '/usage/',
});

export default function UsagePage() {
  return (
    <>
      <PageHead title="How much I code with AI">
        <p className="lead">Every day since July 2026, with Codex, Antigravity and Claude Code. Updated each morning.</p>
      </PageHead>
      <div className="wrap">
        <UsageExplorer data={usageData} />
        <section className={styles.notes}>
          <h2>How I count</h2>
          <ul>
            <li>A <b>token</b> is a short piece of text, about three quarters of a word. AI tools charge by the token.</li>
            <li>The <b>cost</b> is what my tokens would come to at public pay-as-you-go prices. It’s an estimate, not a bill.</li>
            <li>Tools often read the same text again, and that costs much less. The <b>repeat discount</b> shows how much less.</li>
            <li>T3 Code, the app I run these tools in, shows the last 90 days. This page keeps every day.</li>
            <li>Days before 23 September 2026 are estimated from files on my computers, using <a href="https://github.com/sunnybharne/tokenheat">tokenheat</a>.</li>
            <li>Last update: {usageData.machines.map(({ label, synced }) => `${label} on ${longDate(new Date(synced))}`).join(', ')}.</li>
          </ul>
        </section>
      </div>
    </>
  );
}
