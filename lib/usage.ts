// Shared by the server pages and the browser. The ledger itself is read in usage-data.ts.

export const providers = ['Codex', 'Antigravity', 'Claude Code'] as const;

/** One row per day, machine and provider. These are the column positions. */
export const col = {
  day: 0, machine: 1, provider: 2, cost: 3, tokens: 4, sessions: 5, saved: 6,
  costInput: 7, costCached: 8, costWrite: 9, costOutput: 10, costFast: 11, costUltrafast: 12,
  input: 13, cached: 14, write: 15, output: 16,
} as const;

export type Row = number[];
export type UsageData = {
  start: string;
  days: number;
  machines: { label: string; synced: string }[];
  rows: Row[];
};
export type Measure = 'cost' | 'tokens';
export type Unit = 'day' | 'week' | 'month' | 'quarter' | 'year';
export type Bucket = { key: string; tick: string; title: string; values: number[]; tokens: number; sessions: number; cost: number };

const DAY = 86_400_000;

export function dateAt(start: string, day: number) {
  return new Date(Date.parse(`${start}T00:00:00Z`) + day * DAY);
}

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options });
  return (date: Date) => formatter.format(date);
};
const month = format({ month: 'short' });
const monthYear = format({ month: 'long', year: 'numeric' });
const dayMonth = format({ day: 'numeric', month: 'short' });
export const longDate = format({ day: 'numeric', month: 'short', year: 'numeric' });
export const weekday = format({ weekday: 'long' });

function bucketStart(date: Date, unit: Unit) {
  const year = date.getUTCFullYear();
  const first = {
    day: () => date,
    week: () => new Date(date.getTime() - ((date.getUTCDay() + 6) % 7) * DAY),
    month: () => new Date(Date.UTC(year, date.getUTCMonth(), 1)),
    quarter: () => new Date(Date.UTC(year, Math.floor(date.getUTCMonth() / 3) * 3, 1)),
    year: () => new Date(Date.UTC(year, 0, 1)),
  };
  return first[unit]();
}

function names(date: Date, unit: Unit) {
  const quarter = `Q${Math.floor(date.getUTCMonth() / 3) + 1}`;
  const labels: Record<Unit, [string, string]> = {
    day: [dayMonth(date), `${weekday(date)} ${longDate(date)}`],
    week: [dayMonth(date), `Week of ${longDate(date)}`],
    month: [date.getUTCMonth() === 0 ? String(date.getUTCFullYear()) : month(date), monthYear(date)],
    quarter: [`${quarter} ${date.getUTCFullYear()}`, `${quarter} ${date.getUTCFullYear()}`],
    year: [String(date.getUTCFullYear()), String(date.getUTCFullYear())],
  };
  return labels[unit];
}

/** Adds rows up into days, weeks, months, quarters or years. Days without usage stay as empty buckets. */
export function group(rows: Row[], { start, from, to, unit, measure }: { start: string; from: number; to: number; unit: Unit; measure: Measure }): Bucket[] {
  const buckets = new Map<string, Bucket>();
  const keyOf: string[] = [];
  for (let day = from; day <= to; day += 1) {
    const first = bucketStart(dateAt(start, day), unit);
    const key = first.toISOString().slice(0, 10);
    keyOf[day] = key;
    if (!buckets.has(key)) {
      const [tick, title] = names(first, unit);
      buckets.set(key, { key, tick, title, values: providers.map(() => 0), tokens: 0, sessions: 0, cost: 0 });
    }
  }
  for (const row of rows) {
    const bucket = buckets.get(keyOf[row[col.day]]);
    if (!bucket) continue;
    bucket.values[row[col.provider]] += row[col[measure]];
    bucket.cost += row[col.cost];
    bucket.tokens += row[col.tokens];
    bucket.sessions += row[col.sessions];
  }
  return [...buckets.values()];
}

export const sum = (rows: Row[], column: keyof typeof col) => rows.reduce((total, row) => total + row[col[column]], 0);
export const total = (values: number[]) => values.reduce((a, b) => a + b, 0);
export const count = (value: number) => Math.round(value).toLocaleString('en-US');

export function money(value: number, digits = 2) {
  return `$${value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

export function compactTokens(value: number) {
  const [size, suffix] = ([[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']] as const).find(([unit]) => value >= unit * 0.9995) ?? [1, ''];
  const scaled = value / size;
  return `${scaled.toLocaleString('en-US', { maximumFractionDigits: scaled >= 100 || size === 1 ? 0 : 1 })}${suffix}`;
}

/** 26273100156 as "26.3 billion" */
export function inWords(value: number) {
  return value.toLocaleString('en-US', { notation: 'compact', compactDisplay: 'long', maximumFractionDigits: 1 });
}

export function show(value: number, measure: Measure, digits = 0) {
  return measure === 'cost' ? money(value, digits) : compactTokens(value);
}

/** Up to five round steps that just cover the tallest column. */
export function ticks(max: number) {
  if (max <= 0) return [0, 1];
  const power = 10 ** Math.floor(Math.log10(max / 5));
  const step = [1, 2, 2.5, 5].map((n) => n * power).find((n) => n * 5 >= max) ?? 10 * power;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}
