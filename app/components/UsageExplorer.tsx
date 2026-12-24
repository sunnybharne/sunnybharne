'use client';

import { useMemo, useState } from 'react';
import {
  col, compactTokens, count, dateAt, group, longDate, money, providers, show, sum, total, weekday,
  type Bucket, type Measure, type Row, type Unit, type UsageData,
} from '@/lib/usage';
import UsageColumns, { Swatch } from './UsageColumns';
import styles from './Usage.module.css';

type Period = { label: string; from: number; to: number; unit: Unit };

function Choice<T extends string>({ label, options, value, onChange }: {
  label: string;
  options: { value: T; label: string; disabled?: boolean }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className={styles.choice} role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} type="button" aria-pressed={option.value === value} disabled={option.disabled} onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

function periodsOf({ start, days }: UsageData): Period[] {
  const last = days - 1;
  const recent = [7, 30, 90].filter((n) => n < days)
    .map((n): Period => ({ label: `${n} days`, from: days - n, to: last, unit: 'day' }));
  const years = new Map<number, [number, number]>();
  for (let day = 0; day < days; day += 1) {
    const year = dateAt(start, day).getUTCFullYear();
    years.set(year, [years.get(year)?.[0] ?? day, day]);
  }
  // Calendar years only add something once there is more than one.
  const calendar = years.size > 1
    ? [...years].map(([year, [from, to]]): Period => ({ label: String(year), from, to, unit: to - from > 60 ? 'week' : 'day' }))
    : [];
  return [...recent, ...calendar, { label: 'Lifetime', from: 0, to: last, unit: days > 800 ? 'month' : 'week' }];
}

function runningTotal(buckets: Bucket[]): Bucket[] {
  const sofar = providers.map(() => 0);
  return buckets.map((bucket) => ({ ...bucket, values: bucket.values.map((value, i) => (sofar[i] += value)) }));
}

function Split({ title, items, measure }: { title: string; items: [string, number][]; measure: Measure }) {
  const sorted = items.filter(([, value]) => value > 0).sort((a, b) => b[1] - a[1]);
  const all = total(sorted.map(([, value]) => value));
  return (
    <section>
      <h3>{title}</h3>
      <ul className={styles.split}>
        {sorted.map(([name, value]) => (
          <li key={name}>
            <span>{name}</span>
            <b>{show(value, measure)}</b>
            <i style={{ width: `${(value / sorted[0][1]) * 100}%` }} />
            <small>{((value / all) * 100).toFixed(value / all < 0.1 ? 1 : 0)}%</small>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Calendar({ rows, data, measure }: { rows: Row[]; data: UsageData; measure: Measure }) {
  const [active, setActive] = useState<number | null>(null);
  const values = useMemo(() => {
    const byDay = Array.from({ length: data.days }, () => 0);
    rows.forEach((row) => { byDay[row[col.day]] += row[col[measure]]; });
    return byDay;
  }, [rows, data.days, measure]);
  // Five equal groups of active days, lightest to darkest
  const steps = useMemo(() => {
    const used = values.filter((value) => value > 0).sort((a, b) => a - b);
    return [0.2, 0.4, 0.6, 0.8].map((share) => used[Math.floor(used.length * share)] ?? 0);
  }, [values]);
  const years = new Map<number, number[]>();
  values.forEach((_, day) => {
    const year = dateAt(data.start, day).getUTCFullYear();
    years.set(year, [...(years.get(year) ?? []), day]);
  });
  const level = (value: number) => (value > 0 ? 1 + steps.filter((step) => value >= step).length : 0);

  return (
    <div onPointerLeave={() => setActive(null)}>
      {[...years].reverse().map(([year, days]) => {
        // Once there is more than one year, every grid runs from 1 January so the years line up.
        const newYear = Math.round((Date.UTC(year, 0, 1) - dateAt(data.start, 0).getTime()) / 86_400_000);
        const origin = years.size > 1 ? newYear : days[0];
        const offset = (dateAt(data.start, origin).getUTCDay() + 6) % 7;
        const weekOf = (day: number) => Math.floor((day - origin + offset) / 7) + 1;
        // Label each month at its first day; skip a short first month that would collide with the next label.
        const firsts = days.filter((day) => day === days[0] || dateAt(data.start, day).getUTCDate() === 1)
          .filter((day, i, list) => i > 0 || !list[1] || weekOf(list[1]) - weekOf(day) > 2);
        return (
          <div className={styles.calendar} key={year} style={{ '--weeks': years.size > 1 ? 53 : weekOf(days[days.length - 1]) } as React.CSSProperties}>
            {years.size > 1 ? <h3>{year}</h3> : null}
            <div className={styles.months} aria-hidden="true">
              {firsts.map((day) => (
                <span key={day} style={{ gridColumnStart: weekOf(day) }}>
                  {dateAt(data.start, day).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })}
                </span>
              ))}
            </div>
            <div className={styles.days} role="img" aria-label={`Usage on each day of ${year}. The table below has the same numbers.`}>
              {days.map((day) => (
                <i
                  key={day}
                  data-level={level(values[day])}
                  data-active={day === active || undefined}
                  style={{ gridColumnStart: weekOf(day), gridRowStart: ((dateAt(data.start, day).getUTCDay() + 6) % 7) + 1 }}
                  onPointerEnter={() => setActive(day)}
                />
              ))}
            </div>
          </div>
        );
      })}
      <div className={styles.calendarNote}>
        <p>
          {active === null ? 'Hover over or tap a day for its total.' : (
            <><strong>{show(values[active], measure, 2)}</strong> on {weekday(dateAt(data.start, active))} {longDate(dateAt(data.start, active))}</>
          )}
        </p>
        <p className={styles.scale}>Less {[0, 1, 2, 3, 4, 5].map((n) => <i data-level={n} key={n} />)} More</p>
      </div>
    </div>
  );
}

function records(rows: Row[], data: UsageData) {
  const perDay = Array.from({ length: data.days }, () => 0);
  rows.forEach((row) => { perDay[row[col.day]] += row[col.cost]; });
  const activeDays = new Set(rows.filter((row) => row[col.tokens] > 0).map((row) => row[col.day]));
  const best = perDay.indexOf(Math.max(...perDay));
  const weekdays = Array.from({ length: 7 }, () => 0);
  perDay.forEach((value, day) => { weekdays[dateAt(data.start, day).getUTCDay()] += value; });
  const busiest = weekdays.indexOf(Math.max(...weekdays));
  let run = 0;
  let longest = 0;
  for (let day = 0; day < data.days; day += 1) {
    run = activeDays.has(day) ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  return {
    activeDays: activeDays.size,
    longest,
    best: { cost: perDay[best], date: dateAt(data.start, best) },
    busiest: { cost: weekdays[busiest], name: weekday(new Date(Date.UTC(2026, 1, 1 + busiest))) },
  };
}

export default function UsageExplorer({ data }: { data: UsageData }) {
  const periods = useMemo(() => periodsOf(data), [data]);
  const [periodLabel, setPeriodLabel] = useState('Lifetime');
  const period = periods.find(({ label }) => label === periodLabel) ?? periods[periods.length - 1];
  const [unit, setUnit] = useState<Unit>(period.unit);
  const [measure, setMeasure] = useState<Measure>('cost');
  const [running, setRunning] = useState<'each' | 'running'>('each');
  const [machine, setMachine] = useState('all');
  const [hidden, setHidden] = useState<number[]>([]);
  const [allRows, setAllRows] = useState(false);

  const onMachine = useMemo(
    () => (machine === 'all' ? data.rows : data.rows.filter((row) => row[col.machine] === Number(machine))),
    [data.rows, machine],
  );
  const kept = useMemo(() => onMachine.filter((row) => !hidden.includes(row[col.provider])), [onMachine, hidden]);
  const inPeriod = (row: Row) => row[col.day] >= period.from && row[col.day] <= period.to;
  const rows = kept.filter(inPeriod);
  const range = { start: data.start, from: period.from, to: period.to };
  const buckets = group(rows, { ...range, unit, measure });
  const units = (['day', 'week', 'month', 'quarter', 'year'] as const).filter((name) => name !== 'year' || periods.some(({ label }) => /^\d{4}$/.test(label)));
  const byProvider = providers.map((_, i) => sum(onMachine.filter(inPeriod).filter((row) => row[col.provider] === i), measure));
  const facts = records(kept, data);
  const span = `${longDate(dateAt(data.start, period.from))} to ${longDate(dateAt(data.start, period.to))}`;

  const toDate = runningTotal(group(kept, { start: data.start, from: 0, to: period.to, unit, measure: 'cost' }));
  const sofar = new Map(toDate.map((bucket) => [bucket.key, total(bucket.values)]));
  const table = [...buckets].reverse();
  const tableRows = allRows ? table : table.slice(0, 12);

  const pickPeriod = (label: string) => {
    setPeriodLabel(label);
    setUnit(periods.find((option) => option.label === label)?.unit ?? 'day');
    setAllRows(false);
  };

  return (
    <div className={styles.usage}>
      <section className={`panel ${styles.main}`} aria-label="Usage">
        <div className={styles.controls}>
          <Choice label="Period" value={period.label} onChange={pickPeriod} options={periods.map(({ label }) => ({ value: label, label }))} />
          <Choice
            label="Group by"
            value={unit}
            onChange={(next) => { setUnit(next); setAllRows(false); }}
            options={units.map((name) => ({
              value: name,
              label: name[0].toUpperCase() + name.slice(1),
              disabled: group([], { ...range, unit: name, measure }).length < 2,
            }))}
          />
          <Choice label="Measure" value={measure} onChange={setMeasure} options={[{ value: 'cost', label: 'Cost' }, { value: 'tokens', label: 'Tokens' }]} />
          <label className={styles.select}>
            <span className="sr-only">Computer</span>
            <select value={machine} onChange={(event) => setMachine(event.target.value)}>
              <option value="all">All computers</option>
              {data.machines.map(({ label }, i) => <option key={label} value={i}>{label}</option>)}
            </select>
          </label>
        </div>

        <div className={styles.summary}>
          <div>
            <p className={styles.hero} data-testid="usage-total">{show(sum(rows, measure), measure, 2)}</p>
            <p className="muted">{measure === 'cost' ? 'at pay-as-you-go prices' : 'tokens read and written'}, {span}</p>
          </div>
          <dl className={styles.facts}>
            {measure === 'cost'
              ? <div><dt>Tokens</dt><dd>{compactTokens(sum(rows, 'tokens'))}</dd></div>
              : <div><dt>Cost</dt><dd>{money(sum(rows, 'cost'), 0)}</dd></div>}
            <div><dt>Sessions</dt><dd>{count(sum(rows, 'sessions'))}</dd></div>
            <div><dt>Days used</dt><dd>{new Set(rows.map((row) => row[col.day])).size} of {period.to - period.from + 1}</dd></div>
            <div><dt>Repeat discount</dt><dd>{money(sum(rows, 'saved'), 0)}</dd></div>
          </dl>
        </div>

        <div className={styles.chartHead}>
          <div className={styles.legend} role="group" aria-label="Tools">
            {providers.map((name, i) => (
              <button
                key={name}
                type="button"
                aria-pressed={!hidden.includes(i)}
                onClick={() => setHidden((now) => (now.includes(i) ? now.filter((n) => n !== i) : now.length === providers.length - 1 ? [] : [...now, i]))}
              >
                <Swatch provider={i} />{name} <b>{show(byProvider[i], measure)}</b>
              </button>
            ))}
          </div>
          <Choice label="Chart" value={running} onChange={setRunning} options={[{ value: 'each', label: `Per ${unit}` }, { value: 'running', label: 'Running total' }]} />
        </div>
        <UsageColumns
          buckets={running === 'running' ? runningTotal(buckets) : buckets}
          measure={measure}
          label={`${measure === 'cost' ? 'Cost' : 'Tokens'} per ${unit}, stacked by tool, ${span}`}
        />
      </section>

      <section className={`panel ${styles.block}`}>
        <h2>Every day since {longDate(dateAt(data.start, 0))}</h2>
        <div className={styles.lifetime}>
          <Calendar rows={kept} data={data} measure={measure} />
          <dl className={styles.records}>
            <div><dt>Most in one day</dt><dd>{money(facts.best.cost, 0)}<small>{longDate(facts.best.date)}</small></dd></div>
            <div><dt>Busiest weekday</dt><dd>{facts.busiest.name}<small>{money(facts.busiest.cost, 0)} in total</small></dd></div>
            <div><dt>Longest streak</dt><dd>{facts.longest} days<small>{facts.activeDays} days used in all</small></dd></div>
          </dl>
        </div>
      </section>

      <section className={`panel ${styles.block}`}>
        <h2>Where it goes</h2>
        <p className="muted">{span}</p>
        <div className={styles.splits}>
          {measure === 'cost' ? (
            <>
              <Split title="What it read and wrote" measure="cost" items={[['Text it had read before', sum(rows, 'costCached')], ['New text', sum(rows, 'costInput')], ['Its answers', sum(rows, 'costOutput')], ['Text saved for later', sum(rows, 'costWrite')]]} />
              <Split title="Speed" measure="cost" items={[['Fast', sum(rows, 'costFast')], ['Ultrafast', sum(rows, 'costUltrafast')], ['Standard', sum(rows, 'cost') - sum(rows, 'costFast') - sum(rows, 'costUltrafast')]]} />
            </>
          ) : (
            <Split title="What it read and wrote" measure="tokens" items={[['Text it had read before', sum(rows, 'cached')], ['New text', sum(rows, 'input')], ['Its answers', sum(rows, 'output')], ['Text saved for later', sum(rows, 'write')]]} />
          )}
          <Split title="Computer" measure={measure} items={data.machines.map(({ label }, i) => [label, sum(rows.filter((row) => row[col.machine] === i), measure)])} />
        </div>
      </section>

      <section className={`panel ${styles.block}`}>
        <h2>Usage by {unit}</h2>
        <div className={styles.tableWrap} role="region" aria-label={`Usage by ${unit}`} tabIndex={0}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">{unit[0].toUpperCase() + unit.slice(1)}</th>
                {providers.map((name, i) => <th scope="col" key={name}><Swatch provider={i} />{name}</th>)}
                <th scope="col">Total</th>
                <th scope="col">{measure === 'cost' ? 'Tokens' : 'Cost'}</th>
                <th scope="col">Sessions</th>
                <th scope="col">Cost so far</th>
              </tr>
            </thead>
            <tbody>
              {tableRows.map((bucket) => (
                <tr key={bucket.key}>
                  <th scope="row">{bucket.title}</th>
                  {bucket.values.map((value, i) => <td key={providers[i]}>{value > 0 ? show(value, measure, 2) : '–'}</td>)}
                  <td><strong>{show(total(bucket.values), measure, 2)}</strong></td>
                  <td>{measure === 'cost' ? compactTokens(bucket.tokens) : money(bucket.cost)}</td>
                  <td>{count(bucket.sessions)}</td>
                  <td>{money(sofar.get(bucket.key) ?? 0, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {table.length > 12 ? (
          <button type="button" className="button quiet" onClick={() => setAllRows((now) => !now)}>
            {allRows ? 'Show the latest 12' : `Show all ${table.length}`}
          </button>
        ) : null}
      </section>
    </div>
  );
}
