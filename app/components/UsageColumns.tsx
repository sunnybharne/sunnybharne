'use client';

import { useState } from 'react';
import { inDays, money, providers, ticks, total, type Bucket } from '@/lib/usage';
import styles from './Usage.module.css';

const swatches = [styles.codex, styles.antigravity, styles.claude];

export function Swatch({ provider }: { provider: number }) {
  return <span className={`${styles.swatch} ${swatches[provider]}`} aria-hidden="true" />;
}

/**
 * One column per bucket, as high as its cost. `stacked` gives each tool its own colour.
 * With `tool`, a small chart of the days a week that one tool was used.
 */
export default function UsageColumns({ buckets, label, stacked, tool }: { buckets: Bucket[]; label: string; stacked?: boolean; tool?: number }) {
  const [active, setActive] = useState<number | null>(null);
  const small = tool !== undefined;
  const heights = buckets.map(({ values, days }) => (small ? days[tool] : total(values)));
  const read = (value: number, digits = 0) => (small ? inDays(value) : money(value, digits));
  const max = Math.max(...heights);
  const lines = small ? [0, 7] : ticks(max, stacked ? 5 : 2);
  const top = lines[lines.length - 1];
  // Name each month at its first column, or every second or third month once there are many.
  const months = buckets.map(({ month }, i) => ({ month, i })).filter(({ month, i }) => month !== buckets[i - 1]?.month);
  const every = Math.ceil(months.length / 8);

  const last = buckets.length - 1;
  const move = (step: number) => setActive((now) => Math.min(last, Math.max(0, (now ?? (step > 0 ? -1 : last + 1)) + step)));
  const shown = active === null ? undefined : buckets[active];
  const middle = (((active ?? 0) + 0.5) / buckets.length) * 100;
  const beside = (share: number) => `clamp(0px, ${share}% + 18px, 100% - 220px)`;

  return (
    <div className={styles.chart} data-small={small || undefined}>
      <div className={styles.plot}>
        {lines.map((line) => (
          <div className={styles.gridline} key={line} style={{ bottom: `${(line / top) * 100}%` }}>
            {line > 0 ? <span>{read(line)}</span> : null}
          </div>
        ))}
        <div
          className={styles.columns}
          style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}
          data-reading={active !== null || undefined}
          role="group"
          aria-label={`${label}. Use the left and right arrow keys to read each column.`}
          tabIndex={0}
          onPointerMove={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            const index = Math.floor(((event.clientX - box.left) / box.width) * buckets.length);
            setActive(Math.min(last, Math.max(0, index)));
          }}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            event.preventDefault();
            move(event.key === 'ArrowRight' ? 1 : -1);
          }}
        >
          {buckets.map((bucket, i) => (
            <div className={styles.column} key={bucket.key} data-active={i === active || undefined}>
              {heights[i] > 0 ? (
                <div className={styles.bar} style={{ height: `${(heights[i] / top) * 100}%` }}>
                  {!small && (buckets.length <= 8 || heights[i] === max) ? <span className={styles.value}>{read(heights[i])}</span> : null}
                  <div className={styles.stack} data-thin={heights[i] / top < 0.03 || undefined}>
                    {stacked ? bucket.values.map((value, provider) => (value > 0 ? (
                      <i className={swatches[provider]} key={providers[provider]} style={{ flexGrow: value / heights[i] }} />
                    ) : null)).reverse() : null}
                  </div>
                </div>
              ) : null}
            </div>
          ))}
          {shown && active !== null ? (
            <div className={styles.tooltip} style={middle < 50 ? { left: beside(middle) } : { right: beside(100 - middle) }}>
              <strong>{read(heights[active], 2)}</strong>
              <span>{shown.title}</span>
              <ul>
                {shown.values.map((value, provider) => (value > 0 && (!small || provider === tool) ? (
                  <li key={providers[provider]}>{stacked ? <Swatch provider={provider} /> : null}<b>{money(value)}</b> {providers[provider]}</li>
                ) : null))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
      {small ? (
        <div className={styles.axis} aria-hidden="true"><span>{buckets[0].month}</span><span>Now</span></div>
      ) : (
        <div className={styles.axis} data-long={months.length > 6 || undefined} style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }} aria-hidden="true">
          {months.filter((_, n) => n % every === 0).map(({ month, i }) => <span key={i} style={{ gridColumnStart: i + 1 }}>{month}</span>)}
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        {shown && active !== null ? `${shown.title}: ${read(heights[active], 2)}` : ''}
      </p>
    </div>
  );
}
