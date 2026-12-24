'use client';

import { useState } from 'react';
import { providers, show, ticks, total, type Bucket, type Measure } from '@/lib/usage';
import styles from './Usage.module.css';

const swatches = [styles.codex, styles.antigravity, styles.claude];

export function Swatch({ provider }: { provider: number }) {
  return <span className={`${styles.swatch} ${swatches[provider]}`} aria-hidden="true" />;
}

/** Stacked columns, one per bucket. Few buckets get a value on every column, many get one on the tallest. */
export default function UsageColumns({ buckets, measure, label }: { buckets: Bucket[]; measure: Measure; label: string }) {
  const [active, setActive] = useState<number | null>(null);
  const totals = buckets.map(({ values }) => total(values));
  const max = Math.max(...totals);
  const lines = ticks(max);
  const top = lines[lines.length - 1];
  const every = Math.ceil(buckets.length / 8);
  const shown = active === null ? undefined : buckets[active];
  const move = (step: number) => setActive((now) => Math.min(buckets.length - 1, Math.max(0, (now ?? (step > 0 ? -1 : buckets.length)) + step)));

  return (
    <div className={styles.chart}>
      <div
        className={styles.plot}
        role="group"
        aria-label={`${label}. Use the left and right arrow keys to read each column.`}
        tabIndex={0}
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const index = Math.floor(((event.clientX - box.left) / box.width) * buckets.length);
          setActive(Math.min(buckets.length - 1, Math.max(0, index)));
        }}
        onPointerLeave={() => setActive(null)}
        onBlur={() => setActive(null)}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
          event.preventDefault();
          move(event.key === 'ArrowRight' ? 1 : -1);
        }}
      >
        {lines.map((line) => (
          <div className={styles.gridline} key={line} style={{ bottom: `${(line / top) * 100}%` }}>
            {line > 0 ? <span>{show(line, measure)}</span> : null}
          </div>
        ))}
        <div className={styles.columns} style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}>
          {buckets.map((bucket, i) => (
            <div className={styles.column} key={bucket.key} data-active={i === active || undefined}>
              {totals[i] > 0 ? (
                <div className={styles.bar} style={{ height: `${(totals[i] / top) * 100}%` }}>
                  {buckets.length <= 8 || totals[i] === max ? <span className={styles.value}>{show(totals[i], measure)}</span> : null}
                  <div className={styles.stack} data-thin={totals[i] / top < 0.03 || undefined}>
                    {bucket.values.map((value, provider) => (value > 0 ? (
                      <i className={swatches[provider]} key={providers[provider]} style={{ flexGrow: value / totals[i] }} />
                    ) : null)).reverse()}
                  </div>
                </div>
              ) : null}
            </div>
          ))}
        </div>
        {shown && active !== null ? (
          <div className={styles.tooltip} style={{ left: `clamp(104px, ${((active + 0.5) / buckets.length) * 100}%, calc(100% - 104px))` }}>
            <strong>{show(totals[active], measure, 2)}</strong>
            <span>{shown.title}</span>
            <ul>
              {shown.values.map((value, provider) => (value > 0 ? (
                <li key={providers[provider]}><Swatch provider={provider} /><b>{show(value, measure, 2)}</b> {providers[provider]}</li>
              ) : null))}
            </ul>
          </div>
        ) : null}
      </div>
      <div className={styles.axis} data-long={buckets.length > 6 || undefined} style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }} aria-hidden="true">
        {buckets.map((bucket, i) => (i % every === 0 ? (
          <span key={bucket.key} style={{ gridColumnStart: i + 1 }}>{bucket.tick}</span>
        ) : null))}
      </div>
      <p className="sr-only" aria-live="polite">
        {shown && active !== null ? `${shown.title}: ${show(totals[active], measure, 2)}` : ''}
      </p>
    </div>
  );
}
