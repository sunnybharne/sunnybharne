// Shared by the server pages and the browser. The ledger itself is read in usage-data.ts.

export const providers = ['Codex', 'Antigravity', 'Claude Code'] as const;

/** One day, with the cost of each of the `providers`. */
export type Day = { date: string; values: number[] };
export type Unit = 'day' | 'week' | 'month';
/** Some days added up: the cost of each of the `providers`, and on how many days it was used. */
export type Bucket = { key: string; month: string; title: string; values: number[]; days: number[] };

const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options });
const month = format({ month: 'short' });
const monthYear = format({ month: 'long', year: 'numeric' });
const dayMonthYear = format({ day: 'numeric', month: 'short', year: 'numeric' });
const weekday = format({ weekday: 'long' });
export const longDate = (date: Date) => dayMonthYear.format(date);

export const total = (values: number[]) => values.reduce((a, b) => a + b, 0);

function titleOf(first: Date, last: Date, unit: Unit) {
  if (unit === 'month') return monthYear.format(first);
  if (unit === 'week') return dayMonthYear.formatRange(first, last);
  return `${weekday.format(first)} ${longDate(first)}`;
}

/** Adds days up into weeks, from Monday, or months. */
export function group(days: Day[], unit: Unit): Bucket[] {
  const buckets = new Map<string, Day[]>();
  for (const day of days) {
    const start = new Date(day.date);
    if (unit === 'week') start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
    if (unit === 'month') start.setUTCDate(1);
    const key = start.toISOString().slice(0, 10);
    buckets.set(key, [...(buckets.get(key) ?? []), day]);
  }
  return [...buckets].map(([key, list]) => {
    const first = new Date(list[0].date);
    return {
      key,
      month: first.getUTCMonth() === 0 ? String(first.getUTCFullYear()) : month.format(first),
      title: titleOf(first, new Date(list[list.length - 1].date), unit),
      values: providers.map((_, i) => total(list.map(({ values }) => values[i]))),
      days: providers.map((_, i) => list.filter(({ values }) => values[i] > 0).length),
    };
  });
}

export function money(value: number, digits = 2) {
  return `$${value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

export const inDays = (count: number) => `${count} ${count === 1 ? 'day' : 'days'}`;

/** 26273100156 as "26.3 billion" */
export function inWords(value: number) {
  return value.toLocaleString('en-US', { notation: 'compact', compactDisplay: 'long', maximumFractionDigits: 1 });
}

/** A few round steps that just cover the tallest column. */
export function ticks(max: number, steps: number) {
  if (max <= 0) return [0, 1];
  const power = 10 ** Math.floor(Math.log10(max / steps));
  const step = [1, 2, 2.5, 3, 4, 5].map((n) => n * power).find((n) => n * steps >= max) ?? 10 * power;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}
