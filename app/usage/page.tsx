import Band from '@/app/components/Band';
import UsageExplorer from '@/app/components/UsageExplorer';
import { pageMetadata } from '@/lib/metadata';
import { longDate } from '@/lib/usage';
import { usageData } from '@/lib/usage-data';

export const metadata = pageMetadata({
  title: 'AI coding usage',
  description: 'Every day of Codex, Antigravity and Claude Code usage by Sunny Bharne since July 2026, by day, week, month and quarter.',
  path: '/usage/',
});

export default function UsagePage() {
  return (
    <>
      <Band landmark="windsock" title="AI coding usage">
        <p className="lead">
          My tracked use of Codex, Antigravity and Claude Code since July 2026. T3 Code shows the last 90 days; this page keeps all of them.
        </p>
      </Band>
      <div className="wrap section">
        <UsageExplorer data={usageData} />
        <section className="usage-notes">
          <h2>How this is counted</h2>
          <ul>
            <li>The dollar figure prices every token at public API rates. It is an estimate, not a bill.</li>
            <li>Days before 23 September 2026 are estimated from local logs collected with <a href="https://github.com/sunnybharne/tokenheat">tokenheat</a>. Later days come from T3 Code.</li>
            <li>The record is updated every morning. Last reports: {usageData.machines.map(({ label, synced }) => `${label} on ${longDate(new Date(synced))}`).join(', ')}.</li>
          </ul>
        </section>
      </div>
    </>
  );
}
