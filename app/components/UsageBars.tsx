'use client';

import { useEffect, useRef, useState } from 'react';
import { ticks, total, type Bucket } from '@/lib/usage';
import UsageColumns, { type Start } from './UsageColumns';
import styles from './Usage.module.css';

/** Each day as a slice of its week's bar, which is where the day's own bar comes from. */
function slices(weeks: Bucket[], days: Bucket[]): Start[] {
  const costs = weeks.map(({ values }) => total(values));
  const top = Math.max(...ticks(Math.max(...costs), 2));
  const weekOf = days.map(({ key }) => weeks.findLastIndex((week) => week.key <= key));
  return days.map((_, day) => {
    const week = weekOf[day];
    const first = weekOf.indexOf(week);
    const last = weekOf.lastIndexOf(week);
    return {
      height: costs[week] / top,
      away: ((week + 0.5) / weeks.length) * days.length - day - 0.5,
      place: last > first ? (day - first) / (last - first) - 0.5 : 0,
    };
  });
}

/** The big chart, with a switch between weeks and days. Each week opens up into its days, and folds back. */
export default function UsageBars({ weeks, days }: { weeks: Bucket[]; days: Bucket[] }) {
  const [unit, setUnit] = useState<'week' | 'day'>('week');
  const [drawn, setDrawn] = useState<'week' | 'day'>();
  const section = useRef<HTMLElement>(null);
  const daily = drawn === 'day';

  // The days are drawn until they have folded.
  useEffect(() => {
    if (unit === 'day' || !daily) return;
    let wanted = true;
    const moves = section.current!.getAnimations({ subtree: true }).map(({ finished }) => finished);
    Promise.allSettled(moves).then(() => { if (wanted) setDrawn('week'); });
    return () => { wanted = false; };
  }, [unit, daily]);

  return (
    <section ref={section}>
      <div className={styles.head}>
        <div>
          <h2>Each bar is one {unit}</h2>
          <p className="muted">What it would cost at <span className={styles.phrase}>pay-as-you-go</span> prices. It’s an estimate, not a bill.</p>
        </div>
        <div className={styles.choice} role="group" aria-label="Each bar is one">
          <button type="button" aria-pressed={unit === 'week'} onClick={() => setUnit('week')}>Weeks</button>
          <button type="button" aria-pressed={unit === 'day'} onClick={() => { setUnit('day'); setDrawn('day'); }}>Days</button>
        </div>
      </div>
      {daily ? (
        <UsageColumns key="day" buckets={days} label="Cost per day" bars={unit === 'day' ? 'opening' : 'folding'} from={slices(weeks, days)} />
      ) : (
        <UsageColumns key="week" buckets={weeks} label="Cost per week" bars={drawn && 'still'} />
      )}
    </section>
  );
}
