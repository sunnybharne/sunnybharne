'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { inDays, money, providers, ticks, total, type Bucket } from '@/lib/usage';
import styles from './Usage.module.css';

const swatches = [styles.codex, styles.antigravity, styles.claude];
const percent = (share: number) => `${share * 100}%`;

export function Swatch({ provider }: { provider: number }) {
  return <span className={`${styles.swatch} ${swatches[provider]}`} aria-hidden="true" />;
}

/** Where a day's bar comes from: how high its week's bar is, how many columns away, and which part of it, from -0.5 to 0.5. */
export type Start = { height: number; away: number; place: number };
type Props = {
  buckets: Bucket[];
  label: string;
  stacked?: boolean;
  tool?: number;
  /** How the bars move on the usage page. By default they grow, once half of the chart is on screen. */
  bars?: 'opening' | 'folding' | 'still';
  from?: Start[];
};

/**
 * One column per bucket, as high as its cost. `stacked` gives each tool its own colour.
 * With `tool`, a small chart of the days a week that one tool was used.
 */
export default function UsageColumns({ buckets, label, stacked, tool, bars, from }: Props) {
  const [active, setActive] = useState<number | null>(null);
  const [growth, setGrowth] = useState<'waiting' | 'growing'>();
  const chart = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = chart.current;
    if (!node) return;
    const [first] = node.getAnimations({ subtree: true });
    const moving = !first || first.effect!.getComputedTiming().progress! > 0;
    // Never take back bars that a visitor has already seen, as after a slow start.
    if (bars || (moving && node.getBoundingClientRect().top < window.innerHeight)) return;
    const observer = new IntersectionObserver(([{ intersectionRatio }]) => {
      if (intersectionRatio < 0.5) return setGrowth('waiting');
      setGrowth((now) => now && 'growing');
      observer.disconnect();
    }, { threshold: 0.5 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [bars]);

  if (buckets.length === 0) return null;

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
    <div className={styles.chart} ref={chart} data-small={small || undefined} data-bars={bars ?? growth}>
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
            <div
              className={styles.column}
              key={bucket.key}
              data-active={i === active || undefined}
              style={{
                '--height': percent(heights[i] ? Math.max(heights[i] / top, 0.008) : -0.01),
                '--order': last > 0 ? i / last : 0,
                ...(from ? { '--from': percent(from[i].height), '--away': from[i].away, '--place': from[i].place } : null),
              } as CSSProperties}
            >
              <div className={styles.bar}>
                {!small && heights[i] > 0 && (buckets.length <= 8 || heights[i] === max) ? <span className={styles.value}>{read(heights[i])}</span> : null}
                <div className={styles.stack} data-thin={heights[i] / top < 0.03 || undefined}>
                  {stacked ? bucket.values.map((value, provider) => (value > 0 ? (
                    <i className={swatches[provider]} key={providers[provider]} style={{ flexGrow: value / heights[i] }} />
                  ) : null)).reverse() : null}
                </div>
              </div>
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
