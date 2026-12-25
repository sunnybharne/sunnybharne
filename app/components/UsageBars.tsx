'use client';

import { useState } from 'react';
import type { Bucket } from '@/lib/usage';
import UsageColumns from './UsageColumns';
import styles from './Usage.module.css';

/** The big chart, with a switch between weeks and days. */
export default function UsageBars({ weeks, days }: { weeks: Bucket[]; days: Bucket[] }) {
  const [unit, setUnit] = useState<'week' | 'day'>('week');
  return (
    <section>
      <div className={styles.head}>
        <div>
          <h2>Each bar is one {unit}</h2>
          <p className="muted">What it would cost at <span className={styles.phrase}>pay-as-you-go</span> prices. It’s an estimate, not a bill.</p>
        </div>
        <div className={styles.choice} role="group" aria-label="Each bar is one">
          <button type="button" aria-pressed={unit === 'week'} onClick={() => setUnit('week')}>Weeks</button>
          <button type="button" aria-pressed={unit === 'day'} onClick={() => setUnit('day')}>Days</button>
        </div>
      </div>
      <UsageColumns key={unit} buckets={unit === 'week' ? weeks : days} label={`Cost per ${unit}`} />
    </section>
  );
}
