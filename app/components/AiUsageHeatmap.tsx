'use client';

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import usageData from '@/data/t3-usage.json';

type ConcreteProvider = 'codex' | 'antigravity' | 'claude';
type TimeRange = '7d' | '30d' | '60d' | '90d' | 'lifetime';
type MetricMode = 'cost' | 'tokens';
type BreakdownTab = 'provider' | 'month' | 'day';
type OpenMenu = 'env' | 'provider' | null;

type DetailTarget =
  | { kind: 'provider'; key: ConcreteProvider }
  | { kind: 'month'; ym: string };

type ProviderBucket = {
  total: number;
  inputUncached: number;
  inputCached: number;
  cacheWrite: number;
  output: number;
  reasoning: number;
  calls: number;
  sessions: number;
  costUsd: number;
  cacheSavingsUsd: number;
  costInputUsd: number;
  costCacheReadUsd: number;
  costCacheWriteUsd: number;
  costOutputUsd: number;
  costFastUsd: number;
  costUltrafastUsd: number;
  speedPremiumUsd: number;
};

type DailyEntry = ProviderBucket & {
  date: string;
  providers?: Partial<Record<ConcreteProvider, ProviderBucket>>;
  byEnv?: Partial<Record<string, Partial<Record<ConcreteProvider, ProviderBucket>>>>;
};

type EnvironmentEntry = {
  id: string;
  label: string;
  updatedAt: string;
  activeDays: number;
  sessions: number;
  costUsd: number;
  totalTokens: number;
};

type TotalsRecord = {
  totalTokens: number;
  inputUncached: number;
  inputCached: number;
  cacheWrite: number;
  outputTokens: number;
  reasoningTokens: number;
  cacheHitRatePct: number;
  apiCalls: number;
  sessions: number;
  activeDays: number;
  costUsd: number;
  cacheSavingsUsd: number;
  costInputUsd: number;
  costCacheReadUsd: number;
  costCacheWriteUsd: number;
  costOutputUsd: number;
  costStandardUsd: number;
  costFastUsd: number;
  costUltrafastUsd: number;
  speedPremiumUsd: number;
};

type ProviderRecord = TotalsRecord & {
  label: string;
};

type UsageDataset = {
  updatedAt: string;
  scopeNote: string;
  environments: number;
  environmentList?: EnvironmentEntry[];
  window: { start: string; end: string };
  totals: TotalsRecord;
  providers: Record<ConcreteProvider, ProviderRecord>;
  daily: DailyEntry[];
};

type AggregatedStats = {
  totalTokens: number;
  inputUncached: number;
  inputCached: number;
  cacheWrite: number;
  outputTokens: number;
  reasoningTokens: number;
  apiCalls: number;
  sessions: number;
  activeDays: number;
  costUsd: number;
  cacheSavingsUsd: number;
  costInputUsd: number;
  costCacheReadUsd: number;
  costCacheWriteUsd: number;
  costOutputUsd: number;
  costStandardUsd: number;
  costFastUsd: number;
  costUltrafastUsd: number;
  speedPremiumUsd: number;
};

type ChartSeries = {
  key: string;
  label: string;
  color: string;
  provider?: ConcreteProvider;
  values: number[];
};

type ChartHover = {
  index: number;
  cursorX: number;
  cursorY: number;
  plotW: number;
  plotH: number;
};

type BarSegment = {
  label: string;
  value: number;
  color: string;
};

const DATA: UsageDataset = usageData;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const PROVIDER_ORDER: readonly ConcreteProvider[] = ['codex', 'antigravity', 'claude'];
const MS_PER_DAY = 86_400_000;

const CHART_W = 960;
const CHART_H = 260;
const CHART_TOP_PAD = 8;
const CHART_PLOT_H = CHART_H - CHART_TOP_PAD;
const TARGET_TICKS = 4;

const PROVIDER_META: Record<ConcreteProvider, { label: string; color: string }> = {
  codex: {
    label: DATA.providers.codex.label || 'Codex',
    color: 'var(--ai-codex)',
  },
  antigravity: {
    label: DATA.providers.antigravity.label || 'Antigravity',
    color: 'var(--ai-antigravity)',
  },
  claude: {
    label: DATA.providers.claude.label || 'Claude Code',
    color: 'var(--ai-claude)',
  },
};

const RANGE_OPTIONS: readonly { key: TimeRange; label: string }[] = [
  { key: '7d', label: '7 days' },
  { key: '30d', label: '30 days' },
  { key: '60d', label: '60 days' },
  { key: '90d', label: '90 days' },
  { key: 'lifetime', label: 'Lifetime' },
];

const METRIC_OPTIONS: readonly { key: MetricMode; label: string }[] = [
  { key: 'cost', label: 'Cost' },
  { key: 'tokens', label: 'Tokens' },
];

const BREAKDOWN_OPTIONS: readonly { key: BreakdownTab; label: string }[] = [
  { key: 'provider', label: 'Provider' },
  { key: 'month', label: 'Month' },
  { key: 'day', label: 'Day' },
];

const USD_FORMATTER = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatUsd(value: number): string {
  const safe = Number.isFinite(value) && value > 0 ? value : 0;
  return USD_FORMATTER.format(safe);
}

function formatCompactTokens(value: number): string {
  const safe = Number.isFinite(value) && value > 0 ? value : 0;
  if (safe < 1000) return Math.round(safe).toLocaleString('en-US');

  const suffixes = ['K', 'M', 'B', 'T'] as const;
  let scaled = safe / 1000;
  let suffixIdx = 0;

  while (scaled >= 1000 && suffixIdx < suffixes.length - 1) {
    scaled /= 1000;
    suffixIdx += 1;
  }

  let decimals = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
  let fixed = scaled.toFixed(decimals);

  if (Number(fixed) >= 1000 && suffixIdx < suffixes.length - 1) {
    scaled /= 1000;
    suffixIdx += 1;
    decimals = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
    fixed = scaled.toFixed(decimals);
  }

  const trimmed = fixed.replace(/(\.\d*[1-9])0+$/, '$1').replace(/\.0+$/, '');
  return `${trimmed}${suffixes[suffixIdx]}`;
}

function formatShare(ratio: number): string {
  if (!Number.isFinite(ratio) || ratio <= 0) return '0%';
  const pct = ratio * 100;
  if (pct < 0.1) return '<0.1%';
  if (pct > 99.9 && pct < 100) return '>99.9%';
  if (pct >= 100) return '100%';
  return `${pct.toFixed(1)}%`;
}

function isoToDayNum(iso: string): number {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return Math.floor(Date.UTC(y, (m || 1) - 1, d || 1) / MS_PER_DAY);
}

function dayNumToIso(dayNum: number): string {
  return new Date(dayNum * MS_PER_DAY).toISOString().slice(0, 10);
}

function formatMonthDay(iso: string): string {
  const dt = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return `${MONTHS[dt.getUTCMonth()]} ${dt.getUTCDate()}`;
}

function formatMonthDayYear(iso: string): string {
  const dt = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return `${MONTHS[dt.getUTCMonth()]} ${dt.getUTCDate()}, ${dt.getUTCFullYear()}`;
}

function formatMonthYear(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTHS[(m || 1) - 1]} ${y}`;
}

function getMonthDayRange(ym: string): { firstNum: number; lastNum: number } {
  const [y, m] = ym.split('-').map(Number);
  const firstMs = Date.UTC(y, (m || 1) - 1, 1);
  const lastMs = Date.UTC(y, m || 1, 0);
  return {
    firstNum: Math.floor(firstMs / MS_PER_DAY),
    lastNum: Math.floor(lastMs / MS_PER_DAY),
  };
}

function createEmptyStats(): AggregatedStats {
  return {
    totalTokens: 0,
    inputUncached: 0,
    inputCached: 0,
    cacheWrite: 0,
    outputTokens: 0,
    reasoningTokens: 0,
    apiCalls: 0,
    sessions: 0,
    activeDays: 0,
    costUsd: 0,
    cacheSavingsUsd: 0,
    costInputUsd: 0,
    costCacheReadUsd: 0,
    costCacheWriteUsd: 0,
    costOutputUsd: 0,
    costStandardUsd: 0,
    costFastUsd: 0,
    costUltrafastUsd: 0,
    speedPremiumUsd: 0,
  };
}

function statsFromTotalsRecord(src: TotalsRecord): AggregatedStats {
  const reasoningClamped = Math.min(src.outputTokens, src.reasoningTokens);
  const costStandardUsd =
    Number.isFinite(src.costStandardUsd) && src.costStandardUsd >= 0
      ? src.costStandardUsd
      : Math.max(0, src.costUsd - src.costFastUsd - src.costUltrafastUsd);

  return {
    totalTokens: src.totalTokens,
    inputUncached: src.inputUncached,
    inputCached: src.inputCached,
    cacheWrite: src.cacheWrite,
    outputTokens: src.outputTokens,
    reasoningTokens: reasoningClamped,
    apiCalls: src.apiCalls,
    sessions: src.sessions,
    activeDays: src.activeDays,
    costUsd: src.costUsd,
    cacheSavingsUsd: src.cacheSavingsUsd,
    costInputUsd: src.costInputUsd,
    costCacheReadUsd: src.costCacheReadUsd,
    costCacheWriteUsd: src.costCacheWriteUsd,
    costOutputUsd: src.costOutputUsd,
    costStandardUsd,
    costFastUsd: src.costFastUsd,
    costUltrafastUsd: src.costUltrafastUsd,
    speedPremiumUsd: src.speedPremiumUsd,
  };
}

function addBucketIntoStats(target: AggregatedStats, bucket: ProviderBucket): void {
  target.totalTokens += bucket.total;
  target.inputUncached += bucket.inputUncached;
  target.inputCached += bucket.inputCached;
  target.cacheWrite += bucket.cacheWrite;
  target.outputTokens += bucket.output;
  target.reasoningTokens += bucket.reasoning;
  target.apiCalls += bucket.calls;
  target.sessions += bucket.sessions;
  target.costUsd += bucket.costUsd;
  target.cacheSavingsUsd += bucket.cacheSavingsUsd;
  target.costInputUsd += bucket.costInputUsd;
  target.costCacheReadUsd += bucket.costCacheReadUsd;
  target.costCacheWriteUsd += bucket.costCacheWriteUsd;
  target.costOutputUsd += bucket.costOutputUsd;
  target.costFastUsd += bucket.costFastUsd;
  target.costUltrafastUsd += bucket.costUltrafastUsd;
  target.speedPremiumUsd += bucket.speedPremiumUsd;
}

function finalizeStats(stats: AggregatedStats): AggregatedStats {
  stats.reasoningTokens = Math.min(stats.outputTokens, stats.reasoningTokens);
  stats.costStandardUsd = Math.max(0, stats.costUsd - stats.costFastUsd - stats.costUltrafastUsd);
  return stats;
}

function mergeStatsList(list: AggregatedStats[]): AggregatedStats {
  const out = createEmptyStats();
  for (const item of list) {
    out.totalTokens += item.totalTokens;
    out.inputUncached += item.inputUncached;
    out.inputCached += item.inputCached;
    out.cacheWrite += item.cacheWrite;
    out.outputTokens += item.outputTokens;
    out.reasoningTokens += item.reasoningTokens;
    out.apiCalls += item.apiCalls;
    out.sessions += item.sessions;
    out.activeDays = Math.max(out.activeDays, item.activeDays);
    out.costUsd += item.costUsd;
    out.cacheSavingsUsd += item.cacheSavingsUsd;
    out.costInputUsd += item.costInputUsd;
    out.costCacheReadUsd += item.costCacheReadUsd;
    out.costCacheWriteUsd += item.costCacheWriteUsd;
    out.costOutputUsd += item.costOutputUsd;
    out.costStandardUsd += item.costStandardUsd;
    out.costFastUsd += item.costFastUsd;
    out.costUltrafastUsd += item.costUltrafastUsd;
    out.speedPremiumUsd += item.speedPremiumUsd;
  }
  return finalizeStats(out);
}

function hasBucketActivity(bucket: ProviderBucket | null): bucket is ProviderBucket {
  return bucket !== null && (bucket.total > 0 || bucket.costUsd > 0 || bucket.calls > 0);
}

function sumBuckets(buckets: ProviderBucket[]): ProviderBucket | null {
  if (buckets.length === 0) return null;
  if (buckets.length === 1) return buckets[0];

  const acc: ProviderBucket = {
    total: 0,
    inputUncached: 0,
    inputCached: 0,
    cacheWrite: 0,
    output: 0,
    reasoning: 0,
    calls: 0,
    sessions: 0,
    costUsd: 0,
    cacheSavingsUsd: 0,
    costInputUsd: 0,
    costCacheReadUsd: 0,
    costCacheWriteUsd: 0,
    costOutputUsd: 0,
    costFastUsd: 0,
    costUltrafastUsd: 0,
    speedPremiumUsd: 0,
  };

  for (const b of buckets) {
    acc.total += b.total;
    acc.inputUncached += b.inputUncached;
    acc.inputCached += b.inputCached;
    acc.cacheWrite += b.cacheWrite;
    acc.output += b.output;
    acc.reasoning += b.reasoning;
    acc.calls += b.calls;
    acc.sessions += b.sessions;
    acc.costUsd += b.costUsd;
    acc.cacheSavingsUsd += b.cacheSavingsUsd;
    acc.costInputUsd += b.costInputUsd;
    acc.costCacheReadUsd += b.costCacheReadUsd;
    acc.costCacheWriteUsd += b.costCacheWriteUsd;
    acc.costOutputUsd += b.costOutputUsd;
    acc.costFastUsd += b.costFastUsd;
    acc.costUltrafastUsd += b.costUltrafastUsd;
    acc.speedPremiumUsd += b.speedPremiumUsd;
  }

  return acc;
}

function getDayProviderBucket(
  entry: DailyEntry | undefined,
  provider: ConcreteProvider,
  selectedEnvIds: Set<string> | null,
  hasByEnv: boolean
): ProviderBucket | null {
  if (!entry) return null;
  if (selectedEnvIds === null) {
    return entry.providers?.[provider] ?? null;
  }
  if (selectedEnvIds.size === 0) {
    return null;
  }
  if (!hasByEnv) {
    return entry.providers?.[provider] ?? null;
  }
  const byEnv = entry.byEnv;
  if (!byEnv) return null;

  const matched: ProviderBucket[] = [];
  for (const envId of selectedEnvIds) {
    const bucket = byEnv[envId]?.[provider];
    if (bucket) matched.push(bucket);
  }
  return sumBuckets(matched);
}

function computeNiceScale(peak: number, minStep: number): { max: number; ticks: number[] } {
  if (!Number.isFinite(peak) || peak <= 0) {
    return { max: 0, ticks: [0] };
  }
  const rawStep = peak / TARGET_TICKS;
  const mag = 10 ** Math.floor(Math.log10(rawStep));
  const norm = rawStep / mag;
  const niceMult = norm > 5 ? 10 : norm > 2 ? 5 : norm > 1 ? 2 : 1;
  const step = Math.max(niceMult * mag, minStep);
  const max = Math.ceil(peak / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= max + step * 1e-6; v += step) {
    ticks.push(v);
  }
  return { max, ticks };
}

function valueToSvgY(value: number, max: number): number {
  if (max <= 0) return CHART_H;
  const y = CHART_H - (Math.max(0, value) / max) * CHART_PLOT_H;
  return Math.max(CHART_TOP_PAD, Math.min(CHART_H, y));
}

function buildMonotoneSpline(points: { x: number; y: number }[]): { line: string; area: string } {
  const n = points.length;
  if (n === 0) return { line: '', area: '' };
  if (n === 1) {
    const p0 = points[0];
    return { line: `M${p0.x.toFixed(2)},${p0.y.toFixed(2)}`, area: '' };
  }

  const secants: number[] = [];
  for (let i = 0; i < n - 1; i += 1) {
    const dx = points[i + 1].x - points[i].x;
    const dy = points[i + 1].y - points[i].y;
    secants.push(dx === 0 ? 0 : dy / dx);
  }

  const tangents = new Array<number>(n).fill(0);
  tangents[0] = secants[0];
  tangents[n - 1] = secants[n - 2];

  for (let i = 1; i < n - 1; i += 1) {
    const prev = secants[i - 1];
    const next = secants[i];
    tangents[i] = prev * next <= 0 ? 0 : (prev + next) / 2;
  }

  for (let i = 0; i < n - 1; i += 1) {
    const m = secants[i];
    if (m === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
      continue;
    }
    const alpha = tangents[i] / m;
    const beta = tangents[i + 1] / m;
    const sumSq = alpha * alpha + beta * beta;
    if (sumSq > 9) {
      const tau = 3 / Math.sqrt(sumSq);
      tangents[i] = tau * alpha * m;
      tangents[i + 1] = tau * beta * m;
    }
  }

  let line = `M${points[0].x.toFixed(2)},${points[0].y.toFixed(2)}`;
  for (let i = 0; i < n - 1; i += 1) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const dx = p1.x - p0.x;
    const c1x = p0.x + dx / 3;
    const c1y = Math.max(CHART_TOP_PAD, Math.min(CHART_H, p0.y + (tangents[i] * dx) / 3));
    const c2x = p1.x - dx / 3;
    const c2y = Math.max(CHART_TOP_PAD, Math.min(CHART_H, p1.y - (tangents[i + 1] * dx) / 3));
    line += ` C${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(2)} ${p1.x.toFixed(2)},${p1.y.toFixed(2)}`;
  }

  const area = `${line} L${CHART_W},${CHART_H} L0,${CHART_H} Z`;
  return { line, area };
}

function buildCostByTypeSegments(stats: AggregatedStats): BarSegment[] {
  const splitSum =
    stats.costInputUsd + stats.costCacheReadUsd + stats.costCacheWriteUsd + stats.costOutputUsd;
  const unsplit = Math.max(0, stats.costUsd - splitSum);
  return [
    { label: 'Input', value: stats.costInputUsd, color: 'var(--ai-mix-60)' },
    { label: 'Cache read', value: stats.costCacheReadUsd, color: 'var(--ai-mix-30)' },
    { label: 'Cache write', value: stats.costCacheWriteUsd, color: 'var(--ai-mix-72)' },
    { label: 'Output', value: stats.costOutputUsd, color: 'var(--ai-mix-100)' },
    { label: 'Other', value: unsplit >= 0.005 ? unsplit : 0, color: 'var(--ai-mix-44)' },
  ];
}

function buildCostBySpeedSegments(stats: AggregatedStats): BarSegment[] {
  return [
    { label: 'Standard', value: stats.costStandardUsd, color: 'var(--ai-mix-34)' },
    { label: 'Fast', value: stats.costFastUsd, color: 'var(--ai-mix-66)' },
    { label: 'Ultrafast', value: stats.costUltrafastUsd, color: 'var(--ai-mix-100)' },
  ];
}

function buildTokensByTypeSegments(stats: AggregatedStats): BarSegment[] {
  const thinking = Math.min(stats.outputTokens, stats.reasoningTokens);
  const otherOutput = Math.max(0, stats.outputTokens - thinking);
  return [
    { label: 'Input', value: stats.inputUncached, color: 'var(--ai-mix-60)' },
    { label: 'Cache read', value: stats.inputCached, color: 'var(--ai-mix-30)' },
    { label: 'Cache write', value: stats.cacheWrite, color: 'var(--ai-mix-72)' },
    { label: 'Thinking', value: thinking, color: 'var(--ai-mix-44)' },
    {
      label: thinking > 0 ? 'Other output' : 'Output',
      value: otherOutput,
      color: 'var(--ai-mix-100)',
    },
  ];
}

function ProviderIcon({ provider, size = 14 }: { provider: ConcreteProvider; size?: number }) {
  if (provider === 'codex') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="ai-provider-icon"
        aria-hidden="true"
      >
        <path d="M6.15 9.07L6.15 4.75A2.65 2.65 0 0 1 11.43 4.43M6.15 6.93L9.89 4.77A2.65 2.65 0 0 1 12.81 9.18M8 5.86L11.74 8.02A2.65 2.65 0 0 1 9.38 12.76M9.85 6.93L9.85 11.25A2.65 2.65 0 0 1 4.57 11.57M9.85 9.07L6.11 11.23A2.65 2.65 0 0 1 3.19 6.82M8 10.14L4.26 7.98A2.65 2.65 0 0 1 6.62 3.24" />
      </svg>
    );
  }
  if (provider === 'antigravity') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 14 14"
        fill="currentColor"
        className="ai-provider-icon"
        aria-hidden="true"
      >
        <path d="M2.1 11.75C3.85 6.45 5.25 1.95 7 1.95C8.75 1.95 10.15 6.45 11.9 11.75C12.05 12.22 11.42 12.55 10.85 11.92C9.6 10.55 8.5 8.85 7 8.85C5.5 8.85 4.4 10.55 3.15 11.92C2.58 12.55 1.95 12.22 2.1 11.75Z" />
      </svg>
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinecap="round"
      className="ai-provider-icon"
      aria-hidden="true"
    >
      <path d="M8 2v12M2 8h12M3.76 3.76l8.48 8.48M12.24 3.76l-8.48 8.48" />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg
      width={14}
      height={14}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="ai-chevron"
      aria-hidden="true"
    >
      <path d="M4 6l4 4 4-4" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width={14}
      height={14}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3.5 8.5l3 3 6-6.5" />
    </svg>
  );
}

function InfoCircleIcon() {
  return (
    <svg
      width={12}
      height={12}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="6.25" />
      <path d="M8 7.25v3.5" />
      <circle cx="8" cy="4.9" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      width={16}
      height={16}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  );
}

function SegmentedBar({
  title,
  segments,
  formatValue,
  aside,
}: {
  title: string;
  segments: BarSegment[];
  formatValue: (value: number) => string;
  aside?: ReactNode;
}) {
  const positive = segments.filter((seg) => seg.value > 0);
  const sum = positive.reduce((acc, seg) => acc + seg.value, 0);
  if (sum <= 0) return null;

  return (
    <div className="ai-bar-block">
      <div className="ai-bar-header">
        <h3 className="ai-section-title">{title}</h3>
        {aside ? <span className="ai-bar-aside">{aside}</span> : null}
      </div>
      <div className="ai-pill-bar">
        {positive.map((seg) => {
          const share = seg.value / sum;
          const tooltipText = `${seg.label} · ${formatValue(seg.value)} · ${formatShare(share)}`;
          return (
            <div
              key={seg.label}
              className="ai-bar-seg-wrap"
              style={{ flex: `${(share * 100).toFixed(4)} 1 0` }}
              tabIndex={0}
              aria-label={tooltipText}
            >
              <div className="ai-bar-seg" style={{ backgroundColor: seg.color }} />
              <span className="ai-bar-tooltip" role="tooltip">
                {tooltipText}
              </span>
            </div>
          );
        })}
      </div>
      <ul className="ai-bar-legend" aria-label={title}>
        {positive.map((seg) => {
          const share = seg.value / sum;
          return (
            <li key={seg.label}>
              <span className="ai-swatch" style={{ backgroundColor: seg.color }} aria-hidden="true" />
              <span className="ai-legend-label">{seg.label}</span>
              <span className="ai-legend-val">{formatValue(seg.value)}</span>
              <span className="sr-only">, {formatShare(share)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function UsageSplineChart({
  days,
  seriesList,
  metric,
  srCaption,
}: {
  days: string[];
  seriesList: ChartSeries[];
  metric: MetricMode;
  srCaption: string;
}) {
  const [hover, setHover] = useState<ChartHover | null>(null);
  const plotRef = useRef<HTMLDivElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);

  const formatVal = metric === 'cost' ? formatUsd : formatCompactTokens;
  const crossYear =
    days.length > 1 && days[0].slice(0, 4) !== days[days.length - 1].slice(0, 4);

  const { scale, stepX, paintedPaths } = useMemo(() => {
    let peak = 0;
    for (const s of seriesList) {
      for (const v of s.values) {
        if (v > peak) peak = v;
      }
    }

    const computedScale = computeNiceScale(peak, metric === 'tokens' ? 1 : 0.01);
    const computedStepX = days.length < 2 ? 0 : CHART_W / (days.length - 1);

    const built = seriesList
      .map((s) => {
        const total = s.values.reduce((acc, v) => acc + v, 0);
        const pts = days.map((_, idx) => ({
          x: days.length < 2 ? CHART_W / 2 : idx * computedStepX,
          y: valueToSvgY(s.values[idx] ?? 0, computedScale.max),
        }));
        const { line, area } = buildMonotoneSpline(pts);
        return {
          key: s.key,
          color: s.color,
          total,
          line,
          area,
        };
      })
      .sort((a, b) => b.total - a.total);

    return {
      scale: computedScale,
      stepX: computedStepX,
      paintedPaths: built,
    };
  }, [days, metric, seriesList]);

  useLayoutEffect(() => {
    const plotEl = plotRef.current;
    const tipEl = tooltipRef.current;
    if (!plotEl || !tipEl || hover === null) return;

    const tipW = tipEl.offsetWidth;
    const tipH = tipEl.offsetHeight;
    const plotW = plotEl.clientWidth;
    const plotH = plotEl.clientHeight;

    const leftCandidate =
      hover.cursorX + 12 + tipW <= plotW ? hover.cursorX + 12 : hover.cursorX - 12 - tipW;
    const topCandidate =
      hover.cursorY + 12 + tipH <= plotH ? hover.cursorY + 12 : hover.cursorY - 12 - tipH;

    const clampedLeft = Math.min(Math.max(0, leftCandidate), Math.max(0, plotW - tipW));
    const clampedTop = Math.min(Math.max(0, topCandidate), Math.max(0, plotH - tipH));

    tipEl.style.left = `${clampedLeft}px`;
    tipEl.style.top = `${clampedTop}px`;
  }, [hover]);

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    const plotEl = plotRef.current;
    if (!plotEl || days.length === 0) return;
    const rect = plotEl.getBoundingClientRect();
    if (rect.width <= 0) return;

    const cursorX = Math.min(rect.width, Math.max(0, event.clientX - rect.left));
    const cursorY = Math.min(rect.height, Math.max(0, event.clientY - rect.top));
    const index =
      days.length <= 1
        ? 0
        : Math.min(days.length - 1, Math.round((cursorX / rect.width) * (days.length - 1)));

    setHover({
      index,
      cursorX,
      cursorY,
      plotW: rect.width,
      plotH: rect.height,
    });
  };

  const handleMouseLeave = () => {
    setHover(null);
  };

  const xLabels: [string, string, string] = useMemo(() => {
    if (days.length === 0) return ['', '', ''];
    if (days.length === 1) return [formatMonthDay(days[0]).toUpperCase(), '', ''];
    if (days.length === 2) {
      return [
        formatMonthDay(days[0]).toUpperCase(),
        '',
        formatMonthDay(days[1]).toUpperCase(),
      ];
    }
    const first = formatMonthDay(days[0]).toUpperCase();
    const mid = formatMonthDay(days[Math.floor(days.length / 2)]).toUpperCase();
    const last = formatMonthDay(days[days.length - 1]).toUpperCase();
    return [first, mid, last];
  }, [days]);

  const safeHoverIndex =
    hover !== null && days.length > 0 ? Math.min(hover.index, days.length - 1) : null;
  const hoveredDay = safeHoverIndex !== null ? days[safeHoverIndex] : null;
  const hoveredTotal =
    safeHoverIndex !== null
      ? seriesList.reduce((acc, s) => acc + (s.values[safeHoverIndex] ?? 0), 0)
      : 0;

  let initialTipLeft = 0;
  let initialTipTop = 0;
  if (hover !== null) {
    const estW = 176;
    const estH = 60 + seriesList.length * 22;
    const rawLeft = hover.cursorX > hover.plotW * 0.5 ? hover.cursorX - 12 - estW : hover.cursorX + 12;
    const rawTop = hover.cursorY > hover.plotH * 0.5 ? hover.cursorY - 12 - estH : hover.cursorY + 12;
    initialTipLeft = Math.min(Math.max(0, rawLeft), Math.max(0, hover.plotW - estW));
    initialTipTop = Math.min(Math.max(0, rawTop), Math.max(0, hover.plotH - estH));
  }

  return (
    <div className="ai-chart-frame">
      <div className="ai-y-axis" aria-hidden="true">
        {scale.ticks.map((tick) => {
          const y = valueToSvgY(tick, scale.max);
          return (
            <span
              key={tick}
              className="ai-y-tick"
              style={{ top: `${(y / CHART_H) * 100}%` }}
            >
              {tick === 0 ? '0' : formatVal(tick)}
            </span>
          );
        })}
      </div>

      <div
        ref={plotRef}
        className="ai-plot-wrap"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        <svg
          className="ai-chart-svg"
          viewBox={`0 0 ${CHART_W} ${CHART_H}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {scale.ticks.map((tick) => {
            const y = valueToSvgY(tick, scale.max);
            return (
              <line
                key={tick}
                x1={0}
                x2={CHART_W}
                y1={y}
                y2={y}
                stroke="currentColor"
                strokeWidth={1}
                className="ai-gridline"
                vectorEffect="non-scaling-stroke"
              />
            );
          })}

          {paintedPaths.map((item) =>
            item.area ? (
              <path
                key={`area-${item.key}`}
                d={item.area}
                fill={item.color}
                fillOpacity={0.12}
              />
            ) : null
          )}

          {paintedPaths.map((item) =>
            item.line ? (
              <path
                key={`line-${item.key}`}
                d={item.line}
                fill="none"
                stroke={item.color}
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
              />
            ) : null
          )}

          {safeHoverIndex !== null ? (
            <line
              className="ai-chart-crosshair"
              x1={days.length < 2 ? CHART_W / 2 : safeHoverIndex * stepX}
              x2={days.length < 2 ? CHART_W / 2 : safeHoverIndex * stepX}
              y1={CHART_TOP_PAD}
              y2={CHART_H}
              stroke="currentColor"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
          ) : null}
        </svg>

        {hoveredDay !== null && safeHoverIndex !== null ? (
          <div
            ref={tooltipRef}
            className="ai-chart-tooltip"
            style={{ left: `${initialTipLeft}px`, top: `${initialTipTop}px` }}
          >
            <div className="ai-tooltip-date">
              {crossYear ? formatMonthDayYear(hoveredDay) : formatMonthDay(hoveredDay)}
            </div>
            {seriesList.map((s) => (
              <div key={s.key} className="ai-tooltip-row">
                <span className="ai-tooltip-label">
                  {s.provider ? <ProviderIcon provider={s.provider} size={12} /> : null}
                  <span>{s.label}</span>
                </span>
                <span className="ai-tooltip-val">{formatVal(s.values[safeHoverIndex] ?? 0)}</span>
              </div>
            ))}
            <div className="ai-tooltip-total">
              <span>Total</span>
              <span className="ai-tooltip-val">{formatVal(hoveredTotal)}</span>
            </div>
          </div>
        ) : null}
      </div>

      <div className="ai-x-axis" aria-hidden="true">
        <span>{xLabels[0]}</span>
        <span>{xLabels[1]}</span>
        <span>{xLabels[2]}</span>
      </div>

      <div className="sr-only">
        <table>
          <caption>{srCaption}</caption>
          <thead>
            <tr>
              <th scope="col">Day</th>
              {seriesList.map((s) => (
                <th key={s.key} scope="col">
                  {s.label}
                </th>
              ))}
              {seriesList.length > 1 ? <th scope="col">Total</th> : null}
            </tr>
          </thead>
          <tbody>
            {days.map((iso, idx) => {
              const rowTotal = seriesList.reduce((acc, s) => acc + (s.values[idx] ?? 0), 0);
              return (
                <tr key={iso}>
                  <th scope="row">{formatMonthDayYear(iso)}</th>
                  {seriesList.map((s) => (
                    <td key={s.key}>{formatVal(s.values[idx] ?? 0)}</td>
                  ))}
                  {seriesList.length > 1 ? <td>{formatVal(rowTotal)}</td> : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function AiUsageHeatmap() {
  const dailyList = useMemo(
    () => [...DATA.daily].sort((a, b) => a.date.localeCompare(b.date)),
    []
  );

  const hasByEnv = useMemo(
    () => dailyList.some((entry) => entry.byEnv !== undefined && Object.keys(entry.byEnv).length > 0),
    [dailyList]
  );

  const envList = useMemo<EnvironmentEntry[]>(() => {
    if (DATA.environmentList && DATA.environmentList.length > 0) {
      return DATA.environmentList;
    }
    const count = Math.max(1, DATA.environments || 1);
    return Array.from({ length: count }, (_, idx) => ({
      id: `env-${idx + 1}`,
      label: `Environment ${idx + 1}`,
      updatedAt: DATA.updatedAt,
      activeDays: count === 1 ? DATA.totals.activeDays : 0,
      sessions: count === 1 ? DATA.totals.sessions : 0,
      costUsd: count === 1 ? DATA.totals.costUsd : 0,
      totalTokens: count === 1 ? DATA.totals.totalTokens : 0,
    }));
  }, []);

  const [selectedEnvIds, setSelectedEnvIds] = useState<Set<string> | null>(null);
  const [hiddenProviders, setHiddenProviders] = useState<Set<ConcreteProvider>>(() => new Set());
  const [range, setRange] = useState<TimeRange>('lifetime');
  const [metric, setMetric] = useState<MetricMode>('cost');
  const [breakdownTab, setBreakdownTab] = useState<BreakdownTab>('provider');
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const [infoPinned, setInfoPinned] = useState(false);
  const [infoHovered, setInfoHovered] = useState(false);
  const [infoFocused, setInfoFocused] = useState(false);
  const [detailTarget, setDetailTarget] = useState<DetailTarget | null>(null);

  const envDropdownRef = useRef<HTMLDivElement | null>(null);
  const envTriggerRef = useRef<HTMLButtonElement | null>(null);
  const envMenuRef = useRef<HTMLDivElement | null>(null);
  const providerDropdownRef = useRef<HTMLDivElement | null>(null);
  const providerTriggerRef = useRef<HTMLButtonElement | null>(null);
  const providerMenuRef = useRef<HTMLDivElement | null>(null);
  const infoWrapRef = useRef<HTMLSpanElement | null>(null);
  const modalRef = useRef<HTMLDivElement | null>(null);
  const lastFocusedBeforeModalRef = useRef<HTMLElement | null>(null);

  const infoOpen = infoPinned || infoHovered || infoFocused;

  const closeDetailModal = () => {
    setDetailTarget(null);
    const restoreEl = lastFocusedBeforeModalRef.current;
    lastFocusedBeforeModalRef.current = null;
    if (restoreEl && restoreEl.isConnected) {
      window.requestAnimationFrame(() => restoreEl.focus());
    }
  };

  const openDetailModal = (target: DetailTarget) => {
    lastFocusedBeforeModalRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setDetailTarget(target);
  };

  useEffect(() => {
    const handlePointerDown = (event: globalThis.MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;

      if (
        openMenu === 'env' &&
        envDropdownRef.current &&
        !envDropdownRef.current.contains(target)
      ) {
        setOpenMenu(null);
      } else if (
        openMenu === 'provider' &&
        providerDropdownRef.current &&
        !providerDropdownRef.current.contains(target)
      ) {
        setOpenMenu(null);
      }

      if (infoPinned && infoWrapRef.current && !infoWrapRef.current.contains(target)) {
        setInfoPinned(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (detailTarget !== null) {
          event.preventDefault();
          closeDetailModal();
        } else if (openMenu !== null) {
          event.preventDefault();
          const trigger =
            openMenu === 'env' ? envTriggerRef.current : providerTriggerRef.current;
          setOpenMenu(null);
          trigger?.focus();
        } else if (infoPinned || infoHovered || infoFocused) {
          setInfoPinned(false);
          setInfoHovered(false);
          setInfoFocused(false);
        }
        return;
      }

      if (event.key === 'Tab' && detailTarget !== null && modalRef.current) {
        const focusables = Array.from(
          modalRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) {
          event.preventDefault();
          modalRef.current.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (event.shiftKey) {
          if (!active || active === first || !modalRef.current.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (!active || active === last || !modalRef.current.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [detailTarget, infoFocused, infoHovered, infoPinned, openMenu]);

  useEffect(() => {
    if (detailTarget !== null) {
      const closeBtn = modalRef.current?.querySelector<HTMLButtonElement>('.ai-detail-close');
      (closeBtn ?? modalRef.current)?.focus({ preventScroll: true });
    }
  }, [detailTarget]);

  const handleMenuKeyDown = (
    event: ReactKeyboardEvent<HTMLDivElement>,
    menuKind: 'env' | 'provider'
  ) => {
    const menuEl = menuKind === 'env' ? envMenuRef.current : providerMenuRef.current;
    if (!menuEl) return;
    const items = Array.from(
      menuEl.querySelectorAll<HTMLButtonElement>('[role="menuitemcheckbox"]')
    );
    if (items.length === 0) return;

    const currentIdx = items.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      items[(currentIdx + 1 + items.length) % items.length]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      items[(currentIdx - 1 + items.length) % items.length]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      items[items.length - 1]?.focus();
    } else if (event.key === 'Tab') {
      setOpenMenu(null);
    }
  };

  const handleDropdownBlur = (
    event: FocusEvent<HTMLDivElement>,
    menuKind: 'env' | 'provider'
  ) => {
    const next = event.relatedTarget as Node | null;
    const container = menuKind === 'env' ? envDropdownRef.current : providerDropdownRef.current;
    if (openMenu === menuKind && container && (!next || !container.contains(next))) {
      setOpenMenu(null);
    }
  };

  const visibleProviders = useMemo(
    () => PROVIDER_ORDER.filter((key) => !hiddenProviders.has(key)),
    [hiddenProviders]
  );

  const dailyMap = useMemo(() => new Map(dailyList.map((d) => [d.date, d])), [dailyList]);

  const dateBounds = useMemo(() => {
    const firstIso = dailyList.length > 0 ? dailyList[0].date : DATA.window.start;
    // Windows count back from the day of the last sync, like T3 Code, even if that day has no usage.
    const lastIso = DATA.window.end;
    const endNum = isoToDayNum(lastIso);
    let startNum = isoToDayNum(firstIso);

    if (range === '7d') startNum = endNum - 6;
    else if (range === '30d') startNum = endNum - 29;
    else if (range === '60d') startNum = endNum - 59;
    else if (range === '90d') startNum = endNum - 89;

    return {
      startNum,
      endNum,
      startIso: dayNumToIso(startNum),
      endIso: lastIso,
    };
  }, [dailyList, range]);

  const calendarDays = useMemo(() => {
    const days: string[] = [];
    for (let dayNum = dateBounds.startNum; dayNum <= dateBounds.endNum; dayNum += 1) {
      days.push(dayNumToIso(dayNum));
    }
    return days;
  }, [dateBounds.endNum, dateBounds.startNum]);

  const scopedDaily = useMemo(
    () => dailyList.filter((d) => d.date >= dateBounds.startIso && d.date <= dateBounds.endIso),
    [dailyList, dateBounds.endIso, dateBounds.startIso]
  );

  const providerStats = useMemo<Record<ConcreteProvider, AggregatedStats>>(() => {
    if (range === 'lifetime' && selectedEnvIds === null) {
      return {
        codex: statsFromTotalsRecord(DATA.providers.codex),
        antigravity: statsFromTotalsRecord(DATA.providers.antigravity),
        claude: statsFromTotalsRecord(DATA.providers.claude),
      };
    }

    const acc: Record<ConcreteProvider, AggregatedStats> = {
      codex: createEmptyStats(),
      antigravity: createEmptyStats(),
      claude: createEmptyStats(),
    };

    for (const entry of scopedDaily) {
      for (const key of PROVIDER_ORDER) {
        const bucket = getDayProviderBucket(entry, key, selectedEnvIds, hasByEnv);
        if (hasBucketActivity(bucket)) {
          addBucketIntoStats(acc[key], bucket);
          acc[key].activeDays += 1;
        }
      }
    }

    finalizeStats(acc.codex);
    finalizeStats(acc.antigravity);
    finalizeStats(acc.claude);
    return acc;
  }, [hasByEnv, range, scopedDaily, selectedEnvIds]);

  const summary = useMemo<AggregatedStats>(() => {
    if (visibleProviders.length === 0) return createEmptyStats();

    if (range === 'lifetime' && selectedEnvIds === null) {
      if (visibleProviders.length === PROVIDER_ORDER.length) {
        return statsFromTotalsRecord(DATA.totals);
      }
      if (visibleProviders.length === 1) {
        return statsFromTotalsRecord(DATA.providers[visibleProviders[0]]);
      }
      return mergeStatsList(visibleProviders.map((key) => providerStats[key]));
    }

    const out = createEmptyStats();
    for (const entry of scopedDaily) {
      let dayHasAny = false;
      for (const key of visibleProviders) {
        const bucket = getDayProviderBucket(entry, key, selectedEnvIds, hasByEnv);
        if (hasBucketActivity(bucket)) {
          addBucketIntoStats(out, bucket);
          dayHasAny = true;
        }
      }
      if (dayHasAny) out.activeDays += 1;
    }
    return finalizeStats(out);
  }, [hasByEnv, providerStats, range, scopedDaily, selectedEnvIds, visibleProviders]);

  const activeVisibleProviders = useMemo(() => {
    return visibleProviders
      .filter((key) => {
        const s = providerStats[key];
        return s.totalTokens > 0 || s.costUsd > 0;
      })
      .sort((a, b) => {
        const diff =
          metric === 'cost'
            ? providerStats[b].costUsd - providerStats[a].costUsd
            : providerStats[b].totalTokens - providerStats[a].totalTokens;
        if (diff !== 0) return diff;
        return PROVIDER_ORDER.indexOf(a) - PROVIDER_ORDER.indexOf(b);
      });
  }, [metric, providerStats, visibleProviders]);

  const mainChartSeries = useMemo<ChartSeries[]>(() => {
    return visibleProviders.map((key) => ({
      key,
      label: PROVIDER_META[key].label,
      color: PROVIDER_META[key].color,
      provider: key,
      values: calendarDays.map((iso) => {
        const entry = dailyMap.get(iso);
        const bucket = getDayProviderBucket(entry, key, selectedEnvIds, hasByEnv);
        if (!bucket) return 0;
        return metric === 'cost' ? bucket.costUsd : bucket.total;
      }),
    }));
  }, [calendarDays, dailyMap, hasByEnv, metric, selectedEnvIds, visibleProviders]);

  const providerBreakdownRows = useMemo(() => {
    const primaryVals = activeVisibleProviders.map((key) =>
      metric === 'cost' ? providerStats[key].costUsd : providerStats[key].totalTokens
    );
    const maxPrimary = primaryVals.reduce((acc, v) => Math.max(acc, v), 0);
    const denom = metric === 'cost' ? summary.costUsd : summary.totalTokens;

    return activeVisibleProviders.map((key) => {
      const stats = providerStats[key];
      const primary = metric === 'cost' ? stats.costUsd : stats.totalTokens;
      return {
        key,
        label: PROVIDER_META[key].label,
        color: PROVIDER_META[key].color,
        costUsd: stats.costUsd,
        totalTokens: stats.totalTokens,
        shareRatio: denom > 0 ? primary / denom : 0,
        barPct: maxPrimary > 0 && primary > 0 ? (primary / maxPrimary) * 100 : 0,
      };
    });
  }, [activeVisibleProviders, metric, providerStats, summary.costUsd, summary.totalTokens]);

  const monthBreakdownRows = useMemo(() => {
    const map = new Map<
      string,
      {
        ym: string;
        stats: AggregatedStats;
        providerMetric: Record<ConcreteProvider, number>;
      }
    >();

    for (const entry of scopedDaily) {
      const ym = entry.date.slice(0, 7);
      let hasAny = false;
      for (const key of visibleProviders) {
        const bucket = getDayProviderBucket(entry, key, selectedEnvIds, hasByEnv);
        if (!hasBucketActivity(bucket)) continue;
        hasAny = true;

        let item = map.get(ym);
        if (!item) {
          item = {
            ym,
            stats: createEmptyStats(),
            providerMetric: { codex: 0, antigravity: 0, claude: 0 },
          };
          map.set(ym, item);
        }
        addBucketIntoStats(item.stats, bucket);
        item.providerMetric[key] += metric === 'cost' ? bucket.costUsd : bucket.total;
      }
      if (hasAny) {
        const item = map.get(ym);
        if (item) item.stats.activeDays += 1;
      }
    }

    const sorted = Array.from(map.values())
      .map((item) => ({ ...item, stats: finalizeStats(item.stats) }))
      .sort((a, b) =>
        metric === 'cost'
          ? b.stats.costUsd - a.stats.costUsd || b.stats.totalTokens - a.stats.totalTokens
          : b.stats.totalTokens - a.stats.totalTokens || b.stats.costUsd - a.stats.costUsd
      );

    const maxPrimary = sorted[0]
      ? metric === 'cost'
        ? sorted[0].stats.costUsd
        : sorted[0].stats.totalTokens
      : 0;
    const denom = metric === 'cost' ? summary.costUsd : summary.totalTokens;

    return sorted.map((item) => {
      let dominantProvider: ConcreteProvider = visibleProviders[0] ?? 'codex';
      let bestVal = -1;
      for (const key of visibleProviders) {
        if (item.providerMetric[key] > bestVal) {
          bestVal = item.providerMetric[key];
          dominantProvider = key;
        }
      }
      const primary = metric === 'cost' ? item.stats.costUsd : item.stats.totalTokens;
      return {
        ym: item.ym,
        label: formatMonthYear(item.ym),
        dominantProvider,
        color: PROVIDER_META[dominantProvider].color,
        stats: item.stats,
        costUsd: item.stats.costUsd,
        totalTokens: item.stats.totalTokens,
        shareRatio: denom > 0 ? primary / denom : 0,
        barPct: maxPrimary > 0 && primary > 0 ? (primary / maxPrimary) * 100 : 0,
      };
    });
  }, [hasByEnv, metric, scopedDaily, selectedEnvIds, summary.costUsd, summary.totalTokens, visibleProviders]);

  const dayBreakdownRows = useMemo(() => {
    const rows: {
      date: string;
      providerCosts: Record<ConcreteProvider, number>;
      costUsd: number;
      totalTokens: number;
    }[] = [];

    for (let i = scopedDaily.length - 1; i >= 0; i -= 1) {
      const entry = scopedDaily[i];
      const providerCosts: Record<ConcreteProvider, number> = {
        codex: 0,
        antigravity: 0,
        claude: 0,
      };
      let costUsd = 0;
      let totalTokens = 0;

      for (const key of visibleProviders) {
        const bucket = getDayProviderBucket(entry, key, selectedEnvIds, hasByEnv);
        if (bucket) {
          providerCosts[key] = bucket.costUsd;
          costUsd += bucket.costUsd;
          totalTokens += bucket.total;
        }
      }

      if (totalTokens > 0 || costUsd > 0) {
        rows.push({ date: entry.date, providerCosts, costUsd, totalTokens });
      }
    }

    return rows;
  }, [hasByEnv, scopedDaily, selectedEnvIds, visibleProviders]);

  const envTriggerLabel = useMemo(() => {
    if (selectedEnvIds === null) return 'All environments';
    if (selectedEnvIds.size === 0) return 'No environments';
    if (selectedEnvIds.size === 1) {
      const only = envList.find((env) => selectedEnvIds.has(env.id));
      return only ? only.label : '1 environment';
    }
    return `${selectedEnvIds.size} environments`;
  }, [envList, selectedEnvIds]);

  const providerTriggerLabel = useMemo(() => {
    if (visibleProviders.length === PROVIDER_ORDER.length) return 'All providers';
    if (visibleProviders.length === 0) return 'No providers';
    if (visibleProviders.length === 1) return PROVIDER_META[visibleProviders[0]].label;
    return `${visibleProviders.length} providers`;
  }, [visibleProviders]);

  const detailData = useMemo(() => {
    if (detailTarget === null) return null;

    if (detailTarget.kind === 'provider') {
      const key = detailTarget.key;
      const stats = providerStats[key];
      const costShare = summary.costUsd > 0 ? stats.costUsd / summary.costUsd : 0;
      const tokenShare = summary.totalTokens > 0 ? stats.totalTokens / summary.totalTokens : 0;
      const shareText =
        metric === 'cost'
          ? `${formatShare(costShare)} of cost`
          : `${formatShare(tokenShare)} of tokens`;

      const inputDenom = stats.inputUncached + stats.inputCached + stats.cacheWrite;
      const cacheHitRatio = inputDenom > 0 ? stats.inputCached / inputDenom : null;
      const perMillion = stats.totalTokens > 0 ? (stats.costUsd / stats.totalTokens) * 1e6 : 0;

      const series: ChartSeries[] = [
        {
          key,
          label: PROVIDER_META[key].label,
          color: PROVIDER_META[key].color,
          provider: key,
          values: calendarDays.map((iso) => {
            const entry = dailyMap.get(iso);
            const bucket = getDayProviderBucket(entry, key, selectedEnvIds, hasByEnv);
            if (!bucket) return 0;
            return metric === 'cost' ? bucket.costUsd : bucket.total;
          }),
        },
      ];

      return {
        title: PROVIDER_META[key].label,
        subtitle: `${envTriggerLabel} · ${shareText}`,
        iconProvider: key,
        stats,
        perMillionLabel: formatUsd(perMillion),
        cacheHitLabel: cacheHitRatio !== null ? formatShare(cacheHitRatio) : '—',
        days: calendarDays,
        series,
      };
    }

    const ym = detailTarget.ym;
    const monthRow = monthBreakdownRows.find((row) => row.ym === ym);
    const stats = monthRow ? monthRow.stats : createEmptyStats();
    const iconProvider: ConcreteProvider =
      monthRow?.dominantProvider ?? visibleProviders[0] ?? 'codex';

    const costShare = summary.costUsd > 0 ? stats.costUsd / summary.costUsd : 0;
    const tokenShare = summary.totalTokens > 0 ? stats.totalTokens / summary.totalTokens : 0;
    const shareText =
      metric === 'cost'
        ? `${formatShare(costShare)} of cost`
        : `${formatShare(tokenShare)} of tokens`;

    const inputDenom = stats.inputUncached + stats.inputCached + stats.cacheWrite;
    const cacheHitRatio = inputDenom > 0 ? stats.inputCached / inputDenom : null;
    const perMillion = stats.totalTokens > 0 ? (stats.costUsd / stats.totalTokens) * 1e6 : 0;

    const { firstNum, lastNum } = getMonthDayRange(ym);
    const clampedStart = Math.max(firstNum, dateBounds.startNum);
    const clampedEnd = Math.min(lastNum, dateBounds.endNum);
    const monthDays: string[] = [];
    for (let dayNum = clampedStart; dayNum <= clampedEnd; dayNum += 1) {
      monthDays.push(dayNumToIso(dayNum));
    }

    const monthTitle = formatMonthYear(ym);
    const series: ChartSeries[] = [
      {
        key: ym,
        label: monthTitle,
        color: PROVIDER_META[iconProvider].color,
        provider: iconProvider,
        values: monthDays.map((iso) => {
          const entry = dailyMap.get(iso);
          let sum = 0;
          for (const key of visibleProviders) {
            const bucket = getDayProviderBucket(entry, key, selectedEnvIds, hasByEnv);
            if (bucket) sum += metric === 'cost' ? bucket.costUsd : bucket.total;
          }
          return sum;
        }),
      },
    ];

    return {
      title: monthTitle,
      subtitle: `${envTriggerLabel} · ${shareText}`,
      iconProvider,
      stats,
      perMillionLabel: formatUsd(perMillion),
      cacheHitLabel: cacheHitRatio !== null ? formatShare(cacheHitRatio) : '—',
      days: monthDays,
      series,
    };
  }, [
    calendarDays,
    dailyMap,
    dateBounds.endNum,
    dateBounds.startNum,
    detailTarget,
    envTriggerLabel,
    hasByEnv,
    metric,
    monthBreakdownRows,
    providerStats,
    selectedEnvIds,
    summary.costUsd,
    summary.totalTokens,
    visibleProviders,
  ]);

  const handleToggleAllEnvs = () => {
    setSelectedEnvIds((prev) => (prev === null ? new Set<string>() : null));
  };

  const handleToggleEnv = (envId: string) => {
    setSelectedEnvIds((prev) => {
      const next = prev === null ? new Set(envList.map((e) => e.id)) : new Set(prev);
      if (next.has(envId)) {
        next.delete(envId);
      } else {
        next.add(envId);
      }
      return envList.length > 0 && next.size === envList.length ? null : next;
    });
  };

  const handleToggleAllProviders = () => {
    setHiddenProviders((prev) =>
      prev.size === 0 ? new Set<ConcreteProvider>(PROVIDER_ORDER) : new Set<ConcreteProvider>()
    );
  };

  const handleToggleProvider = (provider: ConcreteProvider) => {
    setHiddenProviders((prev) => {
      const next = new Set(prev);
      if (next.has(provider)) {
        next.delete(provider);
      } else {
        next.add(provider);
      }
      return next;
    });
  };

  const handleSoloProvider = (provider: ConcreteProvider) => {
    setHiddenProviders((prev) => {
      const currentlyVisible = PROVIDER_ORDER.filter((key) => !prev.has(key));
      if (currentlyVisible.length === 1 && currentlyVisible[0] === provider) {
        return new Set<ConcreteProvider>();
      }
      return new Set<ConcreteProvider>(PROVIDER_ORDER.filter((key) => key !== provider));
    });
  };

  const crossYearWindow = dateBounds.startIso.slice(0, 4) !== dateBounds.endIso.slice(0, 4);
  const envCount = envList.length > 0 ? envList.length : DATA.environments;
  const sinceLabel = formatMonthYear(DATA.window.start.slice(0, 7));
  const updatedIso =
    DATA.window.end > DATA.updatedAt.slice(0, 10) ? DATA.window.end : DATA.updatedAt.slice(0, 10);
  const updatedLabel = formatMonthDayYear(updatedIso);

  return (
    <div className="ai-usage-card">
      <header className="ai-header">
        <nav className="ai-breadcrumb" aria-label="Usage breadcrumb">
          <span className="ai-crumb-root">Usage</span>
          <span className="ai-crumb-sep" aria-hidden="true">/</span>

          <div
            className="ai-dropdown"
            ref={envDropdownRef}
            onBlur={(e) => handleDropdownBlur(e, 'env')}
          >
            <button
              ref={envTriggerRef}
              type="button"
              className="ai-dropdown-trigger"
              aria-haspopup="menu"
              aria-expanded={openMenu === 'env'}
              aria-label="Filter by environment"
              onClick={() => setOpenMenu((prev) => (prev === 'env' ? null : 'env'))}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setOpenMenu('env');
                  window.requestAnimationFrame(() => {
                    envMenuRef.current
                      ?.querySelector<HTMLButtonElement>('[role="menuitemcheckbox"]')
                      ?.focus();
                  });
                }
              }}
            >
              <span className="ai-dropdown-label">{envTriggerLabel}</span>
              <ChevronDownIcon />
            </button>

            {openMenu === 'env' ? (
              <div
                ref={envMenuRef}
                className="ai-dropdown-menu"
                role="menu"
                aria-label="Environments"
                onKeyDown={(e) => handleMenuKeyDown(e, 'env')}
              >
                <button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={selectedEnvIds === null}
                  className="ai-dropdown-item"
                  onClick={handleToggleAllEnvs}
                >
                  <span className="ai-dropdown-check" aria-hidden="true">
                    {selectedEnvIds === null ? <CheckIcon /> : null}
                  </span>
                  <span className="ai-dropdown-item-label">All environments</span>
                </button>
                <div className="ai-dropdown-sep" role="separator" />
                {envList.map((env) => {
                  const checked = selectedEnvIds === null || selectedEnvIds.has(env.id);
                  return (
                    <button
                      key={env.id}
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={checked}
                      className="ai-dropdown-item"
                      onClick={() => handleToggleEnv(env.id)}
                    >
                      <span className="ai-dropdown-check" aria-hidden="true">
                        {checked ? <CheckIcon /> : null}
                      </span>
                      <span className="ai-dropdown-item-label">{env.label}</span>
                      <span className="ai-dropdown-item-meta">Ready</span>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          <span className="ai-crumb-sep" aria-hidden="true">/</span>

          <div
            className="ai-dropdown"
            ref={providerDropdownRef}
            onBlur={(e) => handleDropdownBlur(e, 'provider')}
          >
            <button
              ref={providerTriggerRef}
              type="button"
              className="ai-dropdown-trigger ai-dropdown-current"
              aria-haspopup="menu"
              aria-expanded={openMenu === 'provider'}
              aria-label="Filter by AI provider"
              onClick={() => setOpenMenu((prev) => (prev === 'provider' ? null : 'provider'))}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setOpenMenu('provider');
                  window.requestAnimationFrame(() => {
                    providerMenuRef.current
                      ?.querySelector<HTMLButtonElement>('[role="menuitemcheckbox"]')
                      ?.focus();
                  });
                }
              }}
            >
              <span className="ai-dropdown-label">{providerTriggerLabel}</span>
              <ChevronDownIcon />
            </button>

            {openMenu === 'provider' ? (
              <div
                ref={providerMenuRef}
                className="ai-dropdown-menu"
                role="menu"
                aria-label="AI providers"
                onKeyDown={(e) => handleMenuKeyDown(e, 'provider')}
              >
                <button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={hiddenProviders.size === 0}
                  className="ai-dropdown-item"
                  onClick={handleToggleAllProviders}
                >
                  <span className="ai-dropdown-check" aria-hidden="true">
                    {hiddenProviders.size === 0 ? <CheckIcon /> : null}
                  </span>
                  <span className="ai-dropdown-item-label">All providers</span>
                </button>
                <div className="ai-dropdown-sep" role="separator" />
                {PROVIDER_ORDER.map((key) => {
                  const checked = !hiddenProviders.has(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={checked}
                      className="ai-dropdown-item"
                      onClick={() => handleToggleProvider(key)}
                    >
                      <span className="ai-dropdown-check" aria-hidden="true">
                        {checked ? <CheckIcon /> : null}
                      </span>
                      <ProviderIcon provider={key} size={14} />
                      <span className="ai-dropdown-item-label">{PROVIDER_META[key].label}</span>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        </nav>

        <span className="ai-header-range">
          {formatMonthDay(dateBounds.startIso)} to {formatMonthDay(dateBounds.endIso)}
        </span>

        <div className="ai-header-controls">
          <div className="ai-seg-group ai-range-group" role="group" aria-label="Usage period">
            {RANGE_OPTIONS.map((opt) => {
              const active = range === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  className={`ai-seg-btn${active ? ' ai-seg-btn-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => setRange(opt.key)}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="ai-seg-group ai-metric-group" role="group" aria-label="Usage metric">
            {METRIC_OPTIONS.map((opt) => {
              const active = metric === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  className={`ai-seg-btn${active ? ' ai-seg-btn-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => setMetric(opt.key)}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <div className="ai-body">
        <section className="ai-hero-split">
          <div className="ai-hero-left">
            <div className="ai-kpi-block">
              <p className="ai-usage-total">
                {metric === 'cost'
                  ? formatUsd(summary.costUsd)
                  : formatCompactTokens(summary.totalTokens)}
              </p>
              <div className="ai-usage-sub">
                <span>
                  {summary.sessions.toLocaleString('en-US')}{' '}
                  {summary.sessions === 1 ? 'session' : 'sessions'}
                </span>
                {metric === 'cost' ? (
                  <>
                    <span> · API estimate</span>
                    <span
                      className="ai-info-wrap"
                      ref={infoWrapRef}
                      onMouseEnter={() => setInfoHovered(true)}
                      onMouseLeave={() => setInfoHovered(false)}
                    >
                      <button
                        type="button"
                        className="ai-info-btn"
                        aria-label="API estimate details"
                        aria-expanded={infoOpen}
                        onClick={() => setInfoPinned((prev) => !prev)}
                        onFocus={() => setInfoFocused(true)}
                        onBlur={() => setInfoFocused(false)}
                      >
                        <InfoCircleIcon />
                      </button>
                      {infoOpen ? (
                        <span className="ai-info-popover" role="tooltip">
                          API estimate applies public per-token list rates across tracked local sessions.
                        </span>
                      ) : null}
                    </span>
                  </>
                ) : null}
              </div>
            </div>

            {activeVisibleProviders.length > 0 ? (
              <div className="ai-provider-list">
                {activeVisibleProviders.map((key) => {
                  const stats = providerStats[key];
                  const meta = PROVIDER_META[key];
                  const denom = metric === 'cost' ? summary.costUsd : summary.totalTokens;
                  const primary = metric === 'cost' ? stats.costUsd : stats.totalTokens;
                  const shareRatio = denom > 0 ? primary / denom : 0;
                  const isSolo = visibleProviders.length === 1 && visibleProviders[0] === key;

                  return (
                    <button
                      key={key}
                      type="button"
                      className={`ai-provider-row${isSolo ? ' ai-provider-row-solo' : ''}`}
                      aria-pressed={isSolo}
                      onClick={() => handleSoloProvider(key)}
                    >
                      <div className="ai-provider-top">
                        <span className="ai-provider-name">
                          <span
                            className="ai-dot"
                            style={{ backgroundColor: meta.color }}
                            aria-hidden="true"
                          />
                          <ProviderIcon provider={key} size={16} />
                          <span className="ai-provider-label">{meta.label}</span>
                          <span className="ai-provider-sessions">
                            {stats.sessions.toLocaleString('en-US')}{' '}
                            {stats.sessions === 1 ? 'session' : 'sessions'}
                          </span>
                        </span>
                        <span className="ai-provider-val">
                          {metric === 'cost'
                            ? formatUsd(stats.costUsd)
                            : formatCompactTokens(stats.totalTokens)}
                        </span>
                      </div>
                      <div className="ai-provider-sub">
                        {metric === 'cost'
                          ? `${formatShare(shareRatio)} of cost · ${formatCompactTokens(stats.totalTokens)} ${Math.round(stats.totalTokens) === 1 ? 'token' : 'tokens'}`
                          : `${formatShare(shareRatio)} of tokens · ${formatUsd(stats.costUsd)}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          <div className="ai-hero-chart">
            <h2 className="ai-section-title ai-chart-title">
              {metric === 'cost' ? 'Daily cost' : 'Daily processed tokens'}
            </h2>
            <UsageSplineChart
              days={calendarDays}
              seriesList={mainChartSeries}
              metric={metric}
              srCaption={
                metric === 'cost'
                  ? 'Daily cost by provider'
                  : 'Daily processed tokens by provider'
              }
            />
          </div>
        </section>

        <section className="ai-totals-section">
          <h2 className="ai-section-title">Totals</h2>
          <dl className="ai-totals-grid">
            <div className="ai-total-item">
              <dt>Processed tokens</dt>
              <dd>{formatCompactTokens(summary.totalTokens)}</dd>
            </div>
            <div className="ai-total-item">
              <dt>Cached input</dt>
              <dd>{formatCompactTokens(summary.inputCached)}</dd>
            </div>
            <div className="ai-total-item">
              <dt>Uncached input</dt>
              <dd>{formatCompactTokens(summary.inputUncached)}</dd>
            </div>
            <div className="ai-total-item">
              <dt>Output</dt>
              <dd>{formatCompactTokens(summary.outputTokens)}</dd>
            </div>
            <div className="ai-total-item">
              <dt>Cache savings</dt>
              <dd>{formatUsd(summary.cacheSavingsUsd)}</dd>
            </div>
          </dl>
        </section>

        {summary.totalTokens > 0 ? (
          <section className="ai-bars-grid">
            {metric === 'cost' ? (
              <>
                <SegmentedBar
                  title="Cost by type"
                  segments={buildCostByTypeSegments(summary)}
                  formatValue={formatUsd}
                />
                {summary.costFastUsd + summary.costUltrafastUsd > 0 ? (
                  <SegmentedBar
                    title="Cost by speed"
                    segments={buildCostBySpeedSegments(summary)}
                    formatValue={formatUsd}
                    aside={
                      <>
                        Premium <strong>{formatUsd(summary.speedPremiumUsd)}</strong>
                      </>
                    }
                  />
                ) : null}
              </>
            ) : (
              <SegmentedBar
                title="Tokens by type"
                segments={buildTokensByTypeSegments(summary)}
                formatValue={formatCompactTokens}
              />
            )}
          </section>
        ) : null}

        <section className="ai-breakdown-section">
          <div className="ai-breakdown-header">
            <h2 className="ai-section-title">Breakdown</h2>
            <div className="ai-seg-group" role="group" aria-label="Usage breakdown">
              {BREAKDOWN_OPTIONS.map((opt) => {
                const active = breakdownTab === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    className={`ai-seg-btn${active ? ' ai-seg-btn-active' : ''}`}
                    aria-pressed={active}
                    onClick={() => setBreakdownTab(opt.key)}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {breakdownTab === 'provider' ? (
            <table className="ai-breakdown-table">
              <thead>
                <tr>
                  <th scope="col" className="ai-col-rank">#</th>
                  <th scope="col" className="ai-col-name">Provider</th>
                  <th scope="col" className="ai-col-num">Cost</th>
                  <th scope="col" className="ai-col-num ai-col-share">Share</th>
                  <th scope="col" className="ai-col-num">Tokens</th>
                </tr>
              </thead>
              <tbody>
                {providerBreakdownRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="ai-empty-cell">
                      No activity in this window.
                    </td>
                  </tr>
                ) : (
                  providerBreakdownRows.map((row, idx) => (
                    <tr key={row.key} className="ai-breakdown-row">
                      <td className="ai-col-rank">{idx + 1}</td>
                      <td className="ai-col-name">
                        <button
                          type="button"
                          className="ai-breakdown-row-btn"
                          onClick={() => openDetailModal({ kind: 'provider', key: row.key })}
                        >
                          <ProviderIcon provider={row.key} size={14} />
                          <span>{row.label}</span>
                        </button>
                        {row.barPct > 0 ? (
                          <div className="ai-row-bar-track" aria-hidden="true">
                            <span
                              className="ai-row-bar-fill"
                              style={{
                                width: `max(0.5rem, ${row.barPct.toFixed(2)}%)`,
                                backgroundColor: row.color,
                              }}
                            />
                          </div>
                        ) : null}
                      </td>
                      <td className="ai-col-num ai-col-strong">{formatUsd(row.costUsd)}</td>
                      <td className="ai-col-num ai-col-muted ai-col-share">
                        {formatShare(row.shareRatio)}
                      </td>
                      <td className="ai-col-num ai-col-muted">
                        {formatCompactTokens(row.totalTokens)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : breakdownTab === 'month' ? (
            <table className="ai-breakdown-table">
              <thead>
                <tr>
                  <th scope="col" className="ai-col-rank">#</th>
                  <th scope="col" className="ai-col-name">Month</th>
                  <th scope="col" className="ai-col-num">Cost</th>
                  <th scope="col" className="ai-col-num ai-col-share">Share</th>
                  <th scope="col" className="ai-col-num">Tokens</th>
                </tr>
              </thead>
              <tbody>
                {monthBreakdownRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="ai-empty-cell">
                      No activity in this window.
                    </td>
                  </tr>
                ) : (
                  monthBreakdownRows.map((row, idx) => (
                    <tr key={row.ym} className="ai-breakdown-row">
                      <td className="ai-col-rank">{idx + 1}</td>
                      <td className="ai-col-name">
                        <button
                          type="button"
                          className="ai-breakdown-row-btn"
                          onClick={() => openDetailModal({ kind: 'month', ym: row.ym })}
                        >
                          <ProviderIcon provider={row.dominantProvider} size={14} />
                          <span>{row.label}</span>
                        </button>
                        {row.barPct > 0 ? (
                          <div className="ai-row-bar-track" aria-hidden="true">
                            <span
                              className="ai-row-bar-fill"
                              style={{
                                width: `max(0.5rem, ${row.barPct.toFixed(2)}%)`,
                                backgroundColor: row.color,
                              }}
                            />
                          </div>
                        ) : null}
                      </td>
                      <td className="ai-col-num ai-col-strong">{formatUsd(row.costUsd)}</td>
                      <td className="ai-col-num ai-col-muted ai-col-share">
                        {formatShare(row.shareRatio)}
                      </td>
                      <td className="ai-col-num ai-col-muted">
                        {formatCompactTokens(row.totalTokens)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <div
              className="ai-day-table-scroll"
              role="region"
              aria-label="Usage breakdown by time"
              tabIndex={0}
            >
              <table className="ai-breakdown-table ai-day-table">
                <thead>
                  <tr>
                    <th scope="col" className="ai-col-day">Day</th>
                    {visibleProviders.map((key) => (
                      <th key={key} scope="col" className="ai-col-num">
                        {PROVIDER_META[key].label}
                      </th>
                    ))}
                    <th scope="col" className="ai-col-num">Total</th>
                    <th scope="col" className="ai-col-num">Tokens</th>
                  </tr>
                </thead>
                <tbody>
                  {dayBreakdownRows.length === 0 ? (
                    <tr>
                      <td colSpan={visibleProviders.length + 3} className="ai-empty-cell">
                        No activity in this window.
                      </td>
                    </tr>
                  ) : (
                    dayBreakdownRows.map((row) => (
                      <tr key={row.date}>
                        <td className="ai-col-day">
                          {crossYearWindow
                            ? formatMonthDayYear(row.date)
                            : formatMonthDay(row.date)}
                        </td>
                        {visibleProviders.map((key) => (
                          <td key={key} className="ai-col-num ai-col-muted">
                            {formatUsd(row.providerCosts[key])}
                          </td>
                        ))}
                        <td className="ai-col-num ai-col-strong">{formatUsd(row.costUsd)}</td>
                        <td className="ai-col-num ai-col-muted">
                          {formatCompactTokens(row.totalTokens)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <footer className="ai-usage-footer">
        <p className="ai-usage-footnote">
          Tracked since {sinceLabel} · {envCount} {envCount === 1 ? 'environment' : 'environments'} · Updated{' '}
          {updatedLabel} ·{' '}
          <a href="https://github.com/sunnybharne/tokenheat">tokenheat</a>
        </p>
      </footer>

      {detailData !== null ? (
        <div
          className="ai-detail-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeDetailModal();
          }}
        >
          <div
            ref={modalRef}
            className="ai-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ai-detail-title"
            tabIndex={-1}
          >
            <div className="ai-detail-header">
              <div className="ai-detail-heading">
                <div className="ai-detail-title-row">
                  <ProviderIcon provider={detailData.iconProvider} size={20} />
                  <h2 id="ai-detail-title" className="ai-detail-title">
                    {detailData.title}
                  </h2>
                </div>
                <p className="ai-detail-sub">{detailData.subtitle}</p>
              </div>
              <button
                type="button"
                className="ai-detail-close"
                aria-label="Close details"
                onClick={closeDetailModal}
              >
                <CloseIcon />
              </button>
            </div>

            <div className="ai-detail-body">
              <dl className="ai-detail-kpis">
                <div className="ai-detail-kpi">
                  <dt>Cost</dt>
                  <dd>{formatUsd(detailData.stats.costUsd)}</dd>
                </div>
                <div className="ai-detail-kpi">
                  <dt>Tokens</dt>
                  <dd>{formatCompactTokens(detailData.stats.totalTokens)}</dd>
                </div>
                <div className="ai-detail-kpi">
                  <dt>Per 1M tokens</dt>
                  <dd>{detailData.perMillionLabel}</dd>
                </div>
                <div className="ai-detail-kpi">
                  <dt>Cache hit</dt>
                  <dd>{detailData.cacheHitLabel}</dd>
                </div>
              </dl>

              <UsageSplineChart
                days={detailData.days}
                seriesList={detailData.series}
                metric={metric}
                srCaption={
                  metric === 'cost'
                    ? `${detailData.title} daily cost`
                    : `${detailData.title} daily processed tokens`
                }
              />

              <div className="ai-detail-bars">
                <SegmentedBar
                  title="Cost by type"
                  segments={buildCostByTypeSegments(detailData.stats)}
                  formatValue={formatUsd}
                />
                <SegmentedBar
                  title="Tokens by type"
                  segments={buildTokensByTypeSegments(detailData.stats)}
                  formatValue={formatCompactTokens}
                />
                {detailData.stats.costFastUsd + detailData.stats.costUltrafastUsd > 0 ? (
                  <SegmentedBar
                    title="Cost by speed"
                    segments={buildCostBySpeedSegments(detailData.stats)}
                    formatValue={formatUsd}
                    aside={
                      <>
                        Premium <strong>{formatUsd(detailData.stats.speedPremiumUsd)}</strong>
                      </>
                    }
                  />
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
