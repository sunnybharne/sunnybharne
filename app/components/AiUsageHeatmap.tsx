'use client';

import { useMemo, useState } from 'react';
import usageData from '@/data/ai-usage.json';

type ProviderKey = 'all' | 'codex' | 'antigravity' | 'claude';
type ConcreteProvider = Exclude<ProviderKey, 'all'>;
type TimeRange = '30d' | '60d' | '90d' | 'lifetime';
type MetricMode = 'cost' | 'tokens';
type BreakdownMode = 'month' | 'day';

type DailyEntry = {
  date: string;
  total: number;
  codex: number;
  claude: number;
  antigravity: number;
  calls: number;
  output: number;
};

type SeriesPoint = {
  iso: string;
  entry: DailyEntry | null;
  total: number;
  codex: number;
  antigravity: number;
  claude: number;
  costTotal: number;
  costCodex: number;
  costAntigravity: number;
  costClaude: number;
};

type UsageSummary = {
  totalTokens: number;
  inputCached: number;
  inputUncached: number;
  cacheWrite: number;
  outputTokens: number;
  thinkingTokens: number;
  cacheHitRatePct: number;
  apiCalls: number;
  sessions: number;
  activeDays: number;
  peakTokenDate: string | null;
  peakTokens: number;
  peakCostDate: string | null;
  peakCost: number;
  totalCost: number;
  cacheSavings: number;
  costInput: number;
  costCacheRead: number;
  costCacheWrite: number;
  costOutput: number;
  costThinking: number;
};

type PillSegment = {
  className: string;
  value: number;
};

// Standard public API list rates ($ per 1M tokens) used strictly at render time
// for API cost estimates; data/ai-usage.json remains strictly counter-only.
const API_RATES_PER_M: Record<
  ConcreteProvider,
  { input: number; cacheRead: number; cacheWrite: number; output: number }
> = {
  codex: { input: 2.5, cacheRead: 0.25, cacheWrite: 2.5, output: 15.0 },
  antigravity: { input: 2.0, cacheRead: 0.2, cacheWrite: 2.0, output: 12.0 },
  claude: { input: 3.0, cacheRead: 0.3, cacheWrite: 3.75, output: 15.0 },
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const PROVIDER_ORDER: ConcreteProvider[] = ['codex', 'antigravity', 'claude'];
const MS_PER_DAY = 86_400_000;

const PLOT_LEFT = 58;
const PLOT_RIGHT = 550;
const PLOT_TOP = 14;
const PLOT_BOTTOM = 178;
const PLOT_WIDTH = PLOT_RIGHT - PLOT_LEFT;
const PLOT_HEIGHT = PLOT_BOTTOM - PLOT_TOP;

const FILTER_BUTTONS: { key: ProviderKey; label: string; dotClass?: string }[] = [
  { key: 'all', label: 'All providers' },
  { key: 'codex', label: 'Codex', dotClass: 'ai-dot-codex' },
  { key: 'antigravity', label: 'Antigravity', dotClass: 'ai-dot-antigravity' },
  { key: 'claude', label: 'Claude', dotClass: 'ai-dot-claude' },
];

const RANGE_OPTIONS: { key: TimeRange; label: string }[] = [
  { key: '30d', label: '30 days' },
  { key: '60d', label: '60 days' },
  { key: '90d', label: '90 days' },
  { key: 'lifetime', label: 'Lifetime' },
];

const RANGE_LABELS: Record<Exclude<TimeRange, 'lifetime'>, string> = {
  '30d': 'Last 30 days',
  '60d': 'Last 60 days',
  '90d': 'Last 90 days',
};

function formatTokens(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e8) return `${Math.round(n / 1e6)}M`;
  if (n >= 1e7) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(Math.round(n));
}

function formatUsd(n: number): string {
  const safe = Number.isFinite(n) && n > 0 ? n : 0;
  return `$${safe.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatCount(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e5) return `${Math.round(n / 1e3)}K`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return Math.round(n).toLocaleString('en-US');
}

function formatAxisTick(n: number, metricMode: MetricMode): string {
  if (n <= 0) return '0';
  if (metricMode === 'cost') {
    return formatUsd(n);
  }
  if (n >= 1e9) {
    const v = Number((n / 1e9).toFixed(1));
    return `${v}B`;
  }
  if (n >= 1e6) {
    const v = Number((n / 1e6).toFixed(1));
    return `${v}M`;
  }
  if (n >= 1e3) {
    const v = Number((n / 1e3).toFixed(1));
    return `${v}K`;
  }
  return String(Math.round(n));
}

function isoToDayNum(iso: string): number {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / MS_PER_DAY);
}

function dayNumToIso(dayNum: number): string {
  return new Date(dayNum * MS_PER_DAY).toISOString().slice(0, 10);
}

function formatDateFull(iso: string): string {
  const dt = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return `${DAYS[dt.getUTCDay()]}, ${MONTHS[dt.getUTCMonth()]} ${dt.getUTCDate()}, ${dt.getUTCFullYear()}`;
}

function formatMonthDay(iso: string): string {
  const dt = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return `${MONTHS[dt.getUTCMonth()]} ${dt.getUTCDate()}`;
}

function formatMonthYear(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTHS[(m ?? 1) - 1]} ${y}`;
}

function formatAxisDate(iso: string): string {
  const dt = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return `${MONTHS[dt.getUTCMonth()].toUpperCase()} ${dt.getUTCDate()}`;
}

function getWeekdayShort(iso: string): string {
  const dt = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return DAYS[dt.getUTCDay()];
}

function getValueForFilter(entry: DailyEntry | null, filter: ProviderKey): number {
  if (!entry) return 0;
  return filter === 'all' ? entry.total : entry[filter];
}

function getDominantProvider(
  totals: Record<ConcreteProvider, number>,
  filter: ProviderKey
): ConcreteProvider {
  if (filter !== 'all') return filter;
  let best: ConcreteProvider = PROVIDER_ORDER[0];
  let bestVal = -1;
  for (const key of PROVIDER_ORDER) {
    if (totals[key] > bestVal) {
      bestVal = totals[key];
      best = key;
    }
  }
  return best;
}

function computeNiceYAxis(maxValue: number): { yMax: number; ticks: number[] } {
  if (!Number.isFinite(maxValue) || maxValue <= 0) {
    return { yMax: 4, ticks: [0, 1, 2, 3, 4] };
  }
  const candidates: { step: number; count: number; yMax: number; waste: number }[] = [];
  const expBase = Math.floor(Math.log10(maxValue));
  for (let exp = expBase - 1; exp <= expBase + 1; exp += 1) {
    const mag = 10 ** exp;
    for (const mult of [1, 1.25, 2, 2.5, 5]) {
      const step = mult * mag;
      const count = Math.ceil(maxValue / step);
      if (count >= 3 && count <= 5) {
        const yMax = count * step;
        const waste = (yMax - maxValue) / yMax;
        candidates.push({ step, count, yMax, waste });
      }
    }
  }
  candidates.sort((a, b) => a.waste - b.waste || a.count - b.count);
  const best = candidates[0] ?? { step: maxValue / 4, count: 4, yMax: maxValue };
  const ticks: number[] = [];
  for (let i = 0; i <= best.count; i += 1) {
    ticks.push(i * best.step);
  }
  return { yMax: best.yMax, ticks };
}

/**
 * Fritsch-Carlson monotone cubic Hermite spline strictly clamped to [0, yMax].
 * Never undershoots below 0 or overshoots above yMax.
 */
function buildMonotoneSplinePaths(
  xs: number[],
  values: number[],
  yMax: number,
  continuousStroke = false
): { linePath: string; areaPath: string } {
  const n = xs.length;
  if (n === 0 || yMax <= 0) return { linePath: '', areaPath: '' };

  const safeYMax = yMax > 0 ? yMax : 1;
  const clampVal = (v: number) => Math.max(0, Math.min(safeYMax, v));
  const toSvgY = (v: number) => PLOT_BOTTOM - (clampVal(v) / safeYMax) * PLOT_HEIGHT;

  const vs = values.map(clampVal);
  if (n === 1) {
    if (vs[0] <= 0 && !continuousStroke) return { linePath: '', areaPath: '' };
    const x0 = xs[0].toFixed(1);
    const y0 = toSvgY(vs[0]).toFixed(1);
    return { linePath: `M${x0} ${y0}`, areaPath: '' };
  }

  const h: number[] = new Array(n - 1);
  const delta: number[] = new Array(n - 1);
  for (let i = 0; i < n - 1; i += 1) {
    h[i] = Math.max(1e-6, xs[i + 1] - xs[i]);
    delta[i] = (vs[i + 1] - vs[i]) / h[i];
  }

  const m: number[] = new Array(n).fill(0);
  m[0] = delta[0];
  m[n - 1] = delta[n - 2];

  for (let i = 1; i < n - 1; i += 1) {
    if (delta[i - 1] * delta[i] <= 0) {
      m[i] = 0;
    } else {
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      m[i] = (w1 + w2) / (w1 / delta[i - 1] + w2 / delta[i]);
    }
  }

  for (let i = 0; i < n - 1; i += 1) {
    if (delta[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    let alpha = m[i] / delta[i];
    let beta = m[i + 1] / delta[i];
    if (alpha < 0) {
      m[i] = 0;
      alpha = 0;
    }
    if (beta < 0) {
      m[i + 1] = 0;
      beta = 0;
    }
    const sumSq = alpha * alpha + beta * beta;
    if (sumSq > 9) {
      const tau = 3 / Math.sqrt(sumSq);
      m[i] = tau * alpha * delta[i];
      m[i + 1] = tau * beta * delta[i];
    }
  }

  const runs: [number, number][] = [];
  let idx = 0;
  while (idx < n - 1) {
    if (vs[idx] > 0 || vs[idx + 1] > 0) {
      const start = idx;
      while (idx < n - 1 && (vs[idx] > 0 || vs[idx + 1] > 0)) {
        idx += 1;
      }
      runs.push([start, idx]);
    } else {
      idx += 1;
    }
  }

  const strokeParts: string[] = [];
  const areaParts: string[] = [];

  if (continuousStroke && runs.length > 0) {
    const fullCmds: string[] = [`M${xs[0].toFixed(1)} ${toSvgY(vs[0]).toFixed(1)}`];
    for (let k = 0; k < n - 1; k += 1) {
      if (vs[k] === 0 && vs[k + 1] === 0) {
        fullCmds.push(`L${xs[k + 1].toFixed(1)} ${PLOT_BOTTOM}`);
        continue;
      }
      const hi = h[k];
      const lo = Math.min(vs[k], vs[k + 1]);
      const hiVal = Math.max(vs[k], vs[k + 1]);
      const cx1 = xs[k] + hi / 3;
      const cv1 = Math.max(lo, Math.min(hiVal, vs[k] + (m[k] * hi) / 3));
      const cx2 = xs[k + 1] - hi / 3;
      const cv2 = Math.max(lo, Math.min(hiVal, vs[k + 1] - (m[k + 1] * hi) / 3));
      fullCmds.push(
        `C${cx1.toFixed(1)} ${toSvgY(cv1).toFixed(1)},${cx2.toFixed(1)} ${toSvgY(cv2).toFixed(1)},${xs[k + 1].toFixed(1)} ${toSvgY(vs[k + 1]).toFixed(1)}`
      );
    }
    strokeParts.push(fullCmds.join(''));
  }

  for (const [start, end] of runs) {
    const segCmds: string[] = [`M${xs[start].toFixed(1)} ${toSvgY(vs[start]).toFixed(1)}`];
    for (let k = start; k < end; k += 1) {
      const hi = h[k];
      const lo = Math.min(vs[k], vs[k + 1]);
      const hiVal = Math.max(vs[k], vs[k + 1]);
      const cx1 = xs[k] + hi / 3;
      const cv1 = Math.max(lo, Math.min(hiVal, vs[k] + (m[k] * hi) / 3));
      const cx2 = xs[k + 1] - hi / 3;
      const cv2 = Math.max(lo, Math.min(hiVal, vs[k + 1] - (m[k + 1] * hi) / 3));
      segCmds.push(
        `C${cx1.toFixed(1)} ${toSvgY(cv1).toFixed(1)},${cx2.toFixed(1)} ${toSvgY(cv2).toFixed(1)},${xs[k + 1].toFixed(1)} ${toSvgY(vs[k + 1]).toFixed(1)}`
      );
    }
    const curve = segCmds.join('');
    if (!continuousStroke) strokeParts.push(curve);
    areaParts.push(
      `${curve}L${xs[end].toFixed(1)} ${PLOT_BOTTOM}L${xs[start].toFixed(1)} ${PLOT_BOTTOM}Z`
    );
  }

  return { linePath: strokeParts.join(' '), areaPath: areaParts.join(' ') };
}

function computePillWidths(
  segments: PillSegment[],
  minFloorPct = 2.5
): { className: string; widthPct: number }[] {
  const nonZero = segments.filter((s) => s.value > 0);
  if (nonZero.length === 0) return [];
  const total = nonZero.reduce((sum, s) => sum + s.value, 0);
  if (total <= 0) return [];

  const widths = nonZero.map((s) => ({
    className: s.className,
    widthPct: (s.value / total) * 100,
  }));

  const effectiveFloor = Math.min(minFloorPct, 100 / widths.length);
  let deficit = 0;
  for (const item of widths) {
    if (item.widthPct < effectiveFloor) {
      deficit += effectiveFloor - item.widthPct;
      item.widthPct = effectiveFloor;
    }
  }

  if (deficit > 0) {
    let remaining = deficit;
    const donors = widths
      .filter((item) => item.widthPct > effectiveFloor)
      .sort((a, b) => b.widthPct - a.widthPct);

    for (const donor of donors) {
      if (remaining <= 0) break;
      const available = donor.widthPct - effectiveFloor;
      const take = Math.min(available, remaining);
      donor.widthPct -= take;
      remaining -= take;
    }
  }

  return widths;
}

function ProviderIcon({ provider }: { provider: ConcreteProvider }) {
  if (provider === 'codex') {
    return (
      <svg
        width={14}
        height={14}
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
        width={14}
        height={14}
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
      width={14}
      height={14}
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

export default function AiUsageHeatmap() {
  const dailyList = usageData.daily as DailyEntry[];

  const [filter, setFilter] = useState<ProviderKey>('all');
  const [range, setRange] = useState<TimeRange>('lifetime');
  const [metricMode, setMetricMode] = useState<MetricMode>('cost');
  const [breakdownMode, setBreakdownMode] = useState<BreakdownMode>('month');
  const [selectedIso, setSelectedIso] = useState<string | null>(null);
  const [hoveredIso, setHoveredIso] = useState<string | null>(null);

  const dailyMap = useMemo(() => new Map(dailyList.map((d) => [d.date, d])), [dailyList]);

  // Precompute exact per-provider all-time API cost estimates & blended per-token rates
  const providerCostMeta = useMemo(() => {
    const out = {} as Record<
      ConcreteProvider,
      {
        cost: number;
        savings: number;
        costInput: number;
        costCacheRead: number;
        costCacheWrite: number;
        costOutput: number;
        costThinking: number;
        blendedPerToken: number;
      }
    >;

    for (const key of PROVIDER_ORDER) {
      const p = usageData.providers[key];
      const r = API_RATES_PER_M[key];
      const cIn = (p.inputUncached / 1e6) * r.input;
      const cRead = (p.inputCached / 1e6) * r.cacheRead;
      const cWrite = (p.cacheWrite / 1e6) * r.cacheWrite;
      const cOut = (p.outputTokens / 1e6) * r.output;
      const cThink = (Math.min(p.outputTokens, p.thinkingTokens) / 1e6) * r.output;
      const cost = cIn + cRead + cWrite + cOut;
      const savings = (p.inputCached / 1e6) * Math.max(0, r.input - r.cacheRead);
      out[key] = {
        cost,
        savings,
        costInput: cIn,
        costCacheRead: cRead,
        costCacheWrite: cWrite,
        costOutput: cOut,
        costThinking: cThink,
        blendedPerToken: p.totalTokens > 0 ? cost / p.totalTokens : 0,
      };
    }
    return out;
  }, []);

  const dateBounds = useMemo(() => {
    const firstIso = dailyList.length > 0 ? dailyList[0].date : usageData.window.start;
    const lastIso = dailyList.length > 0 ? dailyList[dailyList.length - 1].date : usageData.window.end;
    const endNum = isoToDayNum(lastIso);
    let startNum = isoToDayNum(firstIso);
    if (range === '30d') startNum = endNum - 29;
    else if (range === '60d') startNum = endNum - 59;
    else if (range === '90d') startNum = endNum - 89;
    return {
      startNum,
      endNum,
      startIso: dayNumToIso(startNum),
      endIso: lastIso,
    };
  }, [dailyList, range]);

  const scopedDaily = useMemo(
    () => dailyList.filter((d) => d.date >= dateBounds.startIso && d.date <= dateBounds.endIso),
    [dailyList, dateBounds.endIso, dateBounds.startIso]
  );

  const rangeTotals = useMemo(() => {
    if (range === 'lifetime') {
      return {
        all: usageData.totals.totalTokens,
        codex: usageData.providers.codex.totalTokens,
        antigravity: usageData.providers.antigravity.totalTokens,
        claude: usageData.providers.claude.totalTokens,
      };
    }
    const acc = { all: 0, codex: 0, antigravity: 0, claude: 0 };
    for (const d of scopedDaily) {
      acc.all += d.total;
      acc.codex += d.codex;
      acc.antigravity += d.antigravity;
      acc.claude += d.claude;
    }
    return acc;
  }, [range, scopedDaily]);

  const rangeCosts = useMemo(() => {
    const codex = rangeTotals.codex * providerCostMeta.codex.blendedPerToken;
    const antigravity = rangeTotals.antigravity * providerCostMeta.antigravity.blendedPerToken;
    const claude = rangeTotals.claude * providerCostMeta.claude.blendedPerToken;
    return {
      all: codex + antigravity + claude,
      codex,
      antigravity,
      claude,
    };
  }, [providerCostMeta, rangeTotals]);

  const providerActiveDays = useMemo(() => {
    if (range === 'lifetime') {
      return {
        codex: usageData.providers.codex.activeDays,
        antigravity: usageData.providers.antigravity.activeDays,
        claude: usageData.providers.claude.activeDays,
      };
    }
    const acc = { codex: 0, antigravity: 0, claude: 0 };
    for (const d of scopedDaily) {
      if (d.codex > 0) acc.codex += 1;
      if (d.antigravity > 0) acc.antigravity += 1;
      if (d.claude > 0) acc.claude += 1;
    }
    return acc;
  }, [range, scopedDaily]);

  const sortedProviders = useMemo(() => {
    return [...PROVIDER_ORDER].sort((a, b) => {
      const diff =
        metricMode === 'cost'
          ? rangeCosts[b] - rangeCosts[a]
          : rangeTotals[b] - rangeTotals[a];
      if (diff !== 0) return diff;
      return PROVIDER_ORDER.indexOf(a) - PROVIDER_ORDER.indexOf(b);
    });
  }, [metricMode, rangeCosts, rangeTotals]);

  const summary: UsageSummary = useMemo(() => {
    let peakCostDate: string | null = null;
    let peakCost = 0;
    for (const d of scopedDaily) {
      const dayCost =
        filter === 'all'
          ? d.codex * providerCostMeta.codex.blendedPerToken +
            d.antigravity * providerCostMeta.antigravity.blendedPerToken +
            d.claude * providerCostMeta.claude.blendedPerToken
          : d[filter] * providerCostMeta[filter].blendedPerToken;
      if (dayCost > peakCost) {
        peakCost = dayCost;
        peakCostDate = d.date;
      }
    }

    if (range === 'lifetime') {
      if (filter === 'all') {
        const t = usageData.totals;
        let totalCost = 0;
        let cacheSavings = 0;
        let costInput = 0;
        let costCacheRead = 0;
        let costCacheWrite = 0;
        let costOutput = 0;
        let costThinking = 0;
        for (const key of PROVIDER_ORDER) {
          const pm = providerCostMeta[key];
          totalCost += pm.cost;
          cacheSavings += pm.savings;
          costInput += pm.costInput;
          costCacheRead += pm.costCacheRead;
          costCacheWrite += pm.costCacheWrite;
          costOutput += pm.costOutput;
          costThinking += pm.costThinking;
        }
        return {
          totalTokens: t.totalTokens,
          inputCached: t.inputCached,
          inputUncached: t.inputUncached,
          cacheWrite: t.cacheWrite,
          outputTokens: t.outputTokens,
          thinkingTokens: t.thinkingTokens,
          cacheHitRatePct: t.cacheHitRatePct,
          apiCalls: t.apiCalls,
          sessions: t.sessions,
          activeDays: t.activeDays,
          peakTokenDate: t.peakDay.date,
          peakTokens: t.peakDay.total,
          peakCostDate,
          peakCost,
          totalCost,
          cacheSavings,
          costInput,
          costCacheRead,
          costCacheWrite,
          costOutput,
          costThinking,
        };
      }
      const p = usageData.providers[filter];
      const pm = providerCostMeta[filter];
      return {
        totalTokens: p.totalTokens,
        inputCached: p.inputCached,
        inputUncached: p.inputUncached,
        cacheWrite: p.cacheWrite,
        outputTokens: p.outputTokens,
        thinkingTokens: p.thinkingTokens,
        cacheHitRatePct: p.cacheHitRatePct,
        apiCalls: p.apiCalls,
        sessions: p.sessions,
        activeDays: p.activeDays,
        peakTokenDate: p.peakDay.date,
        peakTokens: p.peakDay.total,
        peakCostDate,
        peakCost,
        totalCost: pm.cost,
        cacheSavings: pm.savings,
        costInput: pm.costInput,
        costCacheRead: pm.costCacheRead,
        costCacheWrite: pm.costCacheWrite,
        costOutput: pm.costOutput,
        costThinking: pm.costThinking,
      };
    }

    let totalTokens = 0;
    let rawCalls = 0;
    let rawOutput = 0;
    let activeDays = 0;
    let peakTokenDate: string | null = null;
    let peakTokens = 0;

    for (const d of scopedDaily) {
      const val = getValueForFilter(d, filter);
      if (val <= 0) continue;
      totalTokens += val;
      activeDays += 1;
      if (filter === 'all') {
        rawCalls += d.calls;
        rawOutput += d.output;
      } else if (d.total > 0) {
        const dayShare = val / d.total;
        rawCalls += d.calls * dayShare;
        rawOutput += d.output * dayShare;
      }
      if (val > peakTokens) {
        peakTokens = val;
        peakTokenDate = d.date;
      }
    }

    const outputTokens = Math.round(rawOutput);
    const apiCalls = Math.round(rawCalls);
    const activeProviders: ConcreteProvider[] = filter === 'all' ? PROVIDER_ORDER : [filter];

    let rawCached = 0;
    let rawUncached = 0;
    let rawCacheWrite = 0;
    let rawThinking = 0;
    let totalCost = 0;
    let cacheSavings = 0;
    let costInput = 0;
    let costCacheRead = 0;
    let costCacheWrite = 0;
    let costOutput = 0;
    let costThinking = 0;

    for (const key of activeProviders) {
      const prov = usageData.providers[key];
      const pm = providerCostMeta[key];
      const provTokens = rangeTotals[key];
      if (prov.totalTokens > 0 && provTokens > 0) {
        const scale = provTokens / prov.totalTokens;
        rawCached += prov.inputCached * scale;
        rawUncached += prov.inputUncached * scale;
        rawCacheWrite += prov.cacheWrite * scale;
        rawThinking += prov.thinkingTokens * scale;
        totalCost += pm.cost * scale;
        cacheSavings += pm.savings * scale;
        costInput += pm.costInput * scale;
        costCacheRead += pm.costCacheRead * scale;
        costCacheWrite += pm.costCacheWrite * scale;
        costOutput += pm.costOutput * scale;
        costThinking += pm.costThinking * scale;
      }
    }

    const inputCached = Math.round(rawCached);
    const inputUncached = Math.round(rawUncached);
    const cacheWrite = Math.round(rawCacheWrite);
    const thinkingTokens = Math.min(outputTokens, Math.round(rawThinking));
    const inputDenom = inputCached + inputUncached + cacheWrite;
    const cacheHitRatePct = inputDenom > 0 ? (inputCached / inputDenom) * 100 : 0;

    return {
      totalTokens,
      inputCached,
      inputUncached,
      cacheWrite,
      outputTokens,
      thinkingTokens,
      cacheHitRatePct,
      apiCalls,
      sessions: 0,
      activeDays,
      peakTokenDate,
      peakTokens,
      peakCostDate,
      peakCost,
      totalCost,
      cacheSavings,
      costInput,
      costCacheRead,
      costCacheWrite,
      costOutput,
      costThinking,
    };
  }, [filter, providerCostMeta, range, rangeTotals, scopedDaily]);

  const series: SeriesPoint[] = useMemo(() => {
    const points: SeriesPoint[] = [];
    for (let dayNum = dateBounds.startNum; dayNum <= dateBounds.endNum; dayNum += 1) {
      const iso = dayNumToIso(dayNum);
      const entry = dailyMap.get(iso) ?? null;
      const codex = entry ? entry.codex : 0;
      const antigravity = entry ? entry.antigravity : 0;
      const claude = entry ? entry.claude : 0;
      const costCodex = codex * providerCostMeta.codex.blendedPerToken;
      const costAntigravity = antigravity * providerCostMeta.antigravity.blendedPerToken;
      const costClaude = claude * providerCostMeta.claude.blendedPerToken;
      points.push({
        iso,
        entry,
        total: entry ? entry.total : 0,
        codex,
        antigravity,
        claude,
        costCodex,
        costAntigravity,
        costClaude,
        costTotal: costCodex + costAntigravity + costClaude,
      });
    }
    return points;
  }, [dailyMap, dateBounds.endNum, dateBounds.startNum, providerCostMeta]);

  const seriesByIso = useMemo(() => {
    const map = new Map<string, { point: SeriesPoint; index: number }>();
    series.forEach((point, index) => {
      map.set(point.iso, { point, index });
    });
    return map;
  }, [series]);

  const activeSeriesKeys: ConcreteProvider[] = useMemo(
    () => (filter === 'all' ? ['codex', 'claude', 'antigravity'] : [filter]),
    [filter]
  );

  const getPointProviderMetric = (pt: SeriesPoint, key: ConcreteProvider): number => {
    if (metricMode === 'cost') {
      if (key === 'codex') return pt.costCodex;
      if (key === 'antigravity') return pt.costAntigravity;
      return pt.costClaude;
    }
    return pt[key];
  };

  const chartGeometry = useMemo(() => {
    const n = series.length;
    const xs = series.map((_, i) =>
      n > 1 ? PLOT_LEFT + (i / (n - 1)) * PLOT_WIDTH : PLOT_LEFT + PLOT_WIDTH / 2
    );

    const readVal = (pt: SeriesPoint, key: ConcreteProvider) => {
      if (metricMode === 'cost') {
        if (key === 'codex') return pt.costCodex;
        if (key === 'antigravity') return pt.costAntigravity;
        return pt.costClaude;
      }
      return pt[key];
    };

    let maxVal = 0;
    for (const pt of series) {
      for (const key of activeSeriesKeys) {
        const v = readVal(pt, key);
        if (v > maxVal) maxVal = v;
      }
    }

    const { yMax, ticks } = computeNiceYAxis(maxVal);

    const curves = activeSeriesKeys.map((key) => {
      const vals = series.map((pt) => readVal(pt, key));
      const continuous = filter !== 'all' || key === 'codex';
      const { linePath, areaPath } = buildMonotoneSplinePaths(xs, vals, yMax, continuous);
      return { key, linePath, areaPath };
    });

    const xLabelIndices =
      n <= 1 ? [0] : n === 2 ? [0, 1] : [0, Math.floor((n - 1) / 2), n - 1];

    const xLabels = xLabelIndices.map((idx, pos) => ({
      iso: series[idx].iso,
      x: xs[idx],
      label: formatAxisDate(series[idx].iso),
      anchor: (pos === 0 ? 'start' : pos === xLabelIndices.length - 1 ? 'end' : 'middle') as
        | 'start'
        | 'middle'
        | 'end',
    }));

    const hitRects = series.map((pt, i) => {
      const left = i === 0 ? PLOT_LEFT : (xs[i - 1] + xs[i]) / 2;
      const right = i === n - 1 ? PLOT_RIGHT : (xs[i] + xs[i + 1]) / 2;
      return {
        iso: pt.iso,
        x: left,
        width: Math.max(1, right - left),
      };
    });

    return { xs, yMax, ticks, curves, xLabels, hitRects };
  }, [activeSeriesKeys, filter, metricMode, series]);

  const activeInspectIso = hoveredIso ?? selectedIso;
  const activeInspect = activeInspectIso ? seriesByIso.get(activeInspectIso) ?? null : null;

  const chartReadout = useMemo(() => {
    if (activeInspect) {
      const { point } = activeInspect;
      if (metricMode === 'cost') {
        const dayVal =
          filter === 'all'
            ? point.costTotal
            : filter === 'codex'
              ? point.costCodex
              : filter === 'antigravity'
                ? point.costAntigravity
                : point.costClaude;
        const base = `${formatDateFull(point.iso)} — ${formatUsd(dayVal)}`;
        if (filter === 'all' && point.entry) {
          const parts = PROVIDER_ORDER.map((key) => ({
            key,
            val:
              key === 'codex'
                ? point.costCodex
                : key === 'antigravity'
                  ? point.costAntigravity
                  : point.costClaude,
          }))
            .filter((item) => item.val > 0)
            .sort((a, b) => b.val - a.val)
            .map((item) => `${usageData.providers[item.key].label} ${formatUsd(item.val)}`);
          if (parts.length > 0) return `${base} (${parts.join(' · ')})`;
        }
        return base;
      }

      const val = getValueForFilter(point.entry, filter);
      const base = `${formatDateFull(point.iso)} — ${formatTokens(val)} tokens`;
      if (filter === 'all' && point.entry) {
        const parts = PROVIDER_ORDER.filter((key) => point.entry![key] > 0)
          .sort((a, b) => point.entry![b] - point.entry![a])
          .map((key) => `${usageData.providers[key].label} ${formatTokens(point.entry![key])}`);
        if (parts.length > 0) return `${base} (${parts.join(' · ')})`;
      }
      return base;
    }

    if (metricMode === 'cost') {
      if (summary.peakCostDate && summary.peakCost > 0) {
        return `Peak · ${formatDateFull(summary.peakCostDate)} — ${formatUsd(summary.peakCost)}`;
      }
      return 'No activity in range';
    }

    if (summary.peakTokenDate && summary.peakTokens > 0) {
      return `Peak · ${formatDateFull(summary.peakTokenDate)} — ${formatTokens(summary.peakTokens)} tokens`;
    }
    return 'No activity in range';
  }, [
    activeInspect,
    filter,
    metricMode,
    summary.peakCost,
    summary.peakCostDate,
    summary.peakTokenDate,
    summary.peakTokens,
  ]);

  const typePills = useMemo(() => {
    if (metricMode === 'cost') {
      return computePillWidths([
        { className: 'ai-pill-seg-2', value: summary.costInput },
        { className: 'ai-pill-seg-1', value: summary.costCacheRead },
        { className: 'ai-pill-seg-3', value: summary.costCacheWrite },
        { className: 'ai-pill-seg-4', value: summary.costOutput },
      ]);
    }
    return computePillWidths([
      { className: 'ai-pill-seg-1', value: summary.inputCached },
      { className: 'ai-pill-seg-2', value: summary.inputUncached },
      { className: 'ai-pill-seg-3', value: summary.cacheWrite },
      { className: 'ai-pill-seg-4', value: summary.outputTokens },
    ]);
  }, [
    metricMode,
    summary.cacheWrite,
    summary.costCacheRead,
    summary.costCacheWrite,
    summary.costInput,
    summary.costOutput,
    summary.inputCached,
    summary.inputUncached,
    summary.outputTokens,
  ]);

  const responseTokens = Math.max(0, summary.outputTokens - summary.thinkingTokens);
  const costResponse = Math.max(0, summary.costOutput - summary.costThinking);
  const thinkingPct =
    summary.outputTokens > 0 ? (summary.thinkingTokens / summary.outputTokens) * 100 : 0;

  const outputPills = useMemo(() => {
    if (metricMode === 'cost') {
      return computePillWidths([
        { className: 'ai-pill-seg-2', value: costResponse },
        { className: 'ai-pill-seg-4', value: summary.costThinking },
      ]);
    }
    return computePillWidths([
      { className: 'ai-pill-seg-2', value: responseTokens },
      { className: 'ai-pill-seg-4', value: summary.thinkingTokens },
    ]);
  }, [costResponse, metricMode, responseTokens, summary.costThinking, summary.thinkingTokens]);

  const monthRows = useMemo(() => {
    const buckets = new Map<
      string,
      {
        ym: string;
        tokens: number;
        cost: number;
        calls: number;
        activeDays: number;
        providers: Record<ConcreteProvider, number>;
      }
    >();

    for (const d of scopedDaily) {
      const val = getValueForFilter(d, filter);
      if (val <= 0) continue;
      const dayCost =
        filter === 'all'
          ? d.codex * providerCostMeta.codex.blendedPerToken +
            d.antigravity * providerCostMeta.antigravity.blendedPerToken +
            d.claude * providerCostMeta.claude.blendedPerToken
          : d[filter] * providerCostMeta[filter].blendedPerToken;

      const ym = d.date.slice(0, 7);
      let bucket = buckets.get(ym);
      if (!bucket) {
        bucket = {
          ym,
          tokens: 0,
          cost: 0,
          calls: 0,
          activeDays: 0,
          providers: { codex: 0, antigravity: 0, claude: 0 },
        };
        buckets.set(ym, bucket);
      }
      bucket.tokens += val;
      bucket.cost += dayCost;
      bucket.activeDays += 1;
      bucket.calls += filter === 'all' ? d.calls : d.total > 0 ? d.calls * (val / d.total) : 0;
      bucket.providers.codex += d.codex;
      bucket.providers.antigravity += d.antigravity;
      bucket.providers.claude += d.claude;
    }

    const sorted = Array.from(buckets.values())
      .sort((a, b) =>
        metricMode === 'cost'
          ? b.cost - a.cost || b.tokens - a.tokens
          : b.tokens - a.tokens || b.ym.localeCompare(a.ym)
      )
      .slice(0, 12);

    const maxPrimary = sorted[0]
      ? metricMode === 'cost'
        ? sorted[0].cost
        : sorted[0].tokens
      : 1;

    return sorted.map((b) => {
      const primary = metricMode === 'cost' ? b.cost : b.tokens;
      const denom = metricMode === 'cost' ? summary.totalCost : summary.totalTokens;
      return {
        ym: b.ym,
        label: formatMonthYear(b.ym),
        activeDays: b.activeDays,
        calls: Math.round(b.calls),
        cost: b.cost,
        tokens: b.tokens,
        sharePct: denom > 0 ? (primary / denom) * 100 : 0,
        barPct: maxPrimary > 0 ? Math.max(2, (primary / maxPrimary) * 100) : 0,
        dominantProvider: getDominantProvider(b.providers, filter),
      };
    });
  }, [filter, metricMode, providerCostMeta, scopedDaily, summary.totalCost, summary.totalTokens]);

  const dayRows = useMemo(() => {
    const filtered = scopedDaily
      .map((d) => {
        const tokens = getValueForFilter(d, filter);
        const cost =
          filter === 'all'
            ? d.codex * providerCostMeta.codex.blendedPerToken +
              d.antigravity * providerCostMeta.antigravity.blendedPerToken +
              d.claude * providerCostMeta.claude.blendedPerToken
            : d[filter] * providerCostMeta[filter].blendedPerToken;
        return { entry: d, tokens, cost };
      })
      .filter((item) => item.tokens > 0)
      .sort((a, b) =>
        metricMode === 'cost'
          ? b.cost - a.cost || b.tokens - a.tokens
          : b.tokens - a.tokens || b.entry.date.localeCompare(a.entry.date)
      )
      .slice(0, 8);

    const maxPrimary = filtered[0]
      ? metricMode === 'cost'
        ? filtered[0].cost
        : filtered[0].tokens
      : 1;

    return filtered.map(({ entry, tokens, cost }) => {
      const primary = metricMode === 'cost' ? cost : tokens;
      const denom = metricMode === 'cost' ? summary.totalCost : summary.totalTokens;
      return {
        iso: entry.date,
        label: `${formatMonthDay(entry.date)}, ${entry.date.slice(0, 4)}`,
        weekday: getWeekdayShort(entry.date),
        calls:
          filter === 'all'
            ? entry.calls
            : entry.total > 0
              ? Math.max(1, Math.round(entry.calls * (tokens / entry.total)))
              : 0,
        cost,
        tokens,
        sharePct: denom > 0 ? (primary / denom) * 100 : 0,
        barPct: maxPrimary > 0 ? Math.max(2, (primary / maxPrimary) * 100) : 0,
        dominantProvider: getDominantProvider(
          {
            codex: entry.codex,
            antigravity: entry.antigravity,
            claude: entry.claude,
          },
          filter
        ),
      };
    });
  }, [filter, metricMode, providerCostMeta, scopedDaily, summary.totalCost, summary.totalTokens]);

  const handleFilterChange = (next: ProviderKey) => {
    setFilter(next);
    setSelectedIso(null);
    setHoveredIso(null);
  };

  const handleRangeChange = (next: TimeRange) => {
    setRange(next);
    setSelectedIso(null);
    setHoveredIso(null);
  };

  const handleToggleDay = (iso: string) => {
    setSelectedIso((prev) => (prev === iso ? null : iso));
  };

  const toSvgY = (val: number) =>
    PLOT_BOTTOM - (Math.max(0, Math.min(chartGeometry.yMax, val)) / chartGeometry.yMax) * PLOT_HEIGHT;

  return (
    <div className="ai-usage-card">
      <div className="ai-toolbar">
        <div className="ai-toolbar-left">
          <span className="ai-breadcrumb-root" aria-hidden="true">
            Usage <span>/</span>
          </span>
          <div className="ai-filter-group" role="group" aria-label="Filter by AI provider">
            {FILTER_BUTTONS.map((btn) => {
              const active = filter === btn.key;
              return (
                <button
                  key={btn.key}
                  type="button"
                  className={`ai-filter-pill${active ? ' ai-filter-pill-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => handleFilterChange(btn.key)}
                >
                  {btn.dotClass ? <span className={`ai-dot ${btn.dotClass}`} aria-hidden="true" /> : null}
                  <span>{btn.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="ai-toolbar-controls">
          <div className="ai-range-group" role="group" aria-label="Activity timeframe">
            {RANGE_OPTIONS.map((opt) => {
              const active = range === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  className={`ai-seg-btn${active ? ' ai-seg-btn-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => handleRangeChange(opt.key)}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="ai-seg-group" role="group" aria-label="Metric view">
            <button
              type="button"
              className={`ai-seg-btn${metricMode === 'cost' ? ' ai-seg-btn-active' : ''}`}
              aria-pressed={metricMode === 'cost'}
              onClick={() => setMetricMode('cost')}
            >
              Cost
            </button>
            <button
              type="button"
              className={`ai-seg-btn${metricMode === 'tokens' ? ' ai-seg-btn-active' : ''}`}
              aria-pressed={metricMode === 'tokens'}
              onClick={() => setMetricMode('tokens')}
            >
              Tokens
            </button>
          </div>
        </div>
      </div>

      <div className="ai-hero-split">
        <div className="ai-summary-col">
          <div className="ai-hero-metric">
            <span className="ai-usage-total">
              {metricMode === 'cost' ? formatUsd(summary.totalCost) : formatTokens(summary.totalTokens)}
            </span>
            {metricMode === 'tokens' ? <span className="ai-usage-unit">tokens</span> : null}
          </div>
          <p className="ai-usage-sub">
            {metricMode === 'cost'
              ? range === 'lifetime'
                ? `${summary.sessions.toLocaleString('en-US')} sessions · API estimate · ${summary.activeDays} active ${summary.activeDays === 1 ? 'day' : 'days'}`
                : `${formatCount(summary.apiCalls)} calls · API estimate · ${summary.activeDays} active ${summary.activeDays === 1 ? 'day' : 'days'} · ${RANGE_LABELS[range]}`
              : range === 'lifetime'
                ? `${summary.sessions.toLocaleString('en-US')} sessions · ${formatCount(summary.apiCalls)} calls · ${summary.activeDays} active ${summary.activeDays === 1 ? 'day' : 'days'}`
                : `${formatCount(summary.apiCalls)} calls · ${summary.activeDays} active ${summary.activeDays === 1 ? 'day' : 'days'} · ${RANGE_LABELS[range]}`}
          </p>

          <div className="ai-provider-list">
            {sortedProviders.map((key) => {
              const prov = usageData.providers[key];
              const tokens = rangeTotals[key];
              const cost = rangeCosts[key];
              const sharePct =
                metricMode === 'cost'
                  ? rangeCosts.all > 0
                    ? ((cost / rangeCosts.all) * 100).toFixed(1)
                    : '0.0'
                  : rangeTotals.all > 0
                    ? ((tokens / rangeTotals.all) * 100).toFixed(1)
                    : '0.0';
              const isActive = filter === key;
              const isDim = filter !== 'all' && !isActive;
              const daysCount = providerActiveDays[key];

              return (
                <button
                  key={key}
                  type="button"
                  className={`ai-provider-row${isActive ? ' ai-provider-row-active' : ''}${isDim ? ' ai-provider-row-dim' : ''}`}
                  aria-pressed={isActive}
                  onClick={() => handleFilterChange(isActive ? 'all' : key)}
                >
                  <div className="ai-provider-row-top">
                    <span className="ai-provider-id">
                      <span className={`ai-dot ai-dot-${key}`} aria-hidden="true" />
                      <ProviderIcon provider={key} />
                      <span className="ai-provider-name">{prov.label}</span>
                      <span className="ai-provider-meta">
                        {range === 'lifetime'
                          ? `${prov.sessions.toLocaleString('en-US')} sessions`
                          : `${daysCount}d`}
                      </span>
                    </span>
                    <span className="ai-provider-value">
                      {metricMode === 'cost' ? formatUsd(cost) : formatTokens(tokens)}
                    </span>
                  </div>
                  <div className="ai-provider-row-sub">
                    {metricMode === 'cost'
                      ? `${sharePct}% of cost · ${formatTokens(tokens)} tokens`
                      : `${sharePct}% of tokens · ${range === 'lifetime' ? `${formatCount(prov.apiCalls)} calls` : `${daysCount} active ${daysCount === 1 ? 'day' : 'days'}`}`}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="ai-chart-col">
          <div className="ai-chart-header">
            <span className="ai-section-label">
              {metricMode === 'cost' ? 'Daily cost' : 'Daily tokens'}
            </span>
            <span className="ai-chart-readout" aria-live="polite">
              {chartReadout}
            </span>
          </div>

          <div className="ai-chart-frame">
            <svg
              className="ai-chart-svg"
              viewBox="0 0 560 206"
              role="img"
              aria-label={
                metricMode === 'cost'
                  ? 'Daily estimated API cost chart'
                  : 'Daily AI token usage chart'
              }
              onMouseLeave={() => setHoveredIso(null)}
            >
              <defs>
                <linearGradient id="ai-grad-codex" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--ai-codex)" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="var(--ai-codex)" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="ai-grad-antigravity" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--ai-antigravity)" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="var(--ai-antigravity)" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="ai-grad-claude" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--ai-claude)" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="var(--ai-claude)" stopOpacity="0" />
                </linearGradient>
              </defs>

              {chartGeometry.ticks.map((tickVal) => {
                const y = toSvgY(tickVal);
                return (
                  <g key={tickVal}>
                    <line
                      x1={PLOT_LEFT}
                      y1={y}
                      x2={PLOT_RIGHT}
                      y2={y}
                      className="ai-chart-gridline"
                    />
                    <text
                      x={PLOT_LEFT - 8}
                      y={y}
                      textAnchor="end"
                      dominantBaseline="middle"
                      className="ai-chart-axis-text"
                    >
                      {formatAxisTick(tickVal, metricMode)}
                    </text>
                  </g>
                );
              })}

              {chartGeometry.curves.map((curve) =>
                curve.areaPath ? (
                  <path
                    key={`area-${curve.key}`}
                    d={curve.areaPath}
                    fill={`url(#ai-grad-${curve.key})`}
                    className={`ai-chart-area ai-area-${curve.key}`}
                    pointerEvents="none"
                  />
                ) : null
              )}

              {chartGeometry.curves.map((curve) =>
                curve.linePath ? (
                  <path
                    key={`line-${curve.key}`}
                    d={curve.linePath}
                    fill="none"
                    stroke={`var(--ai-${curve.key})`}
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={`ai-chart-line ai-line-${curve.key}`}
                    pointerEvents="none"
                  />
                ) : null
              )}

              {chartGeometry.xLabels.map((item) => (
                <text
                  key={item.iso}
                  x={item.x}
                  y={198}
                  textAnchor={item.anchor}
                  className="ai-chart-axis-text"
                >
                  {item.label}
                </text>
              ))}

              {activeInspect ? (
                <g pointerEvents="none">
                  <line
                    x1={chartGeometry.xs[activeInspect.index]}
                    y1={PLOT_TOP}
                    x2={chartGeometry.xs[activeInspect.index]}
                    y2={PLOT_BOTTOM}
                    className="ai-chart-crosshair"
                  />
                  {activeSeriesKeys.map((key) => {
                    const val = getPointProviderMetric(activeInspect.point, key);
                    if (filter === 'all' && val <= 0) return null;
                    return (
                      <circle
                        key={`dot-${key}`}
                        cx={chartGeometry.xs[activeInspect.index]}
                        cy={toSvgY(val)}
                        r={3.5}
                        fill={`var(--ai-${key})`}
                        stroke="var(--ai-bg)"
                        strokeWidth="1.5"
                        className={`ai-chart-dot ai-chart-dot-${key}`}
                      />
                    );
                  })}
                </g>
              ) : null}

              {chartGeometry.hitRects.map((rect) => (
                <rect
                  key={rect.iso}
                  x={rect.x}
                  y={PLOT_TOP}
                  width={rect.width}
                  height={PLOT_HEIGHT}
                  fill="transparent"
                  data-date={rect.iso}
                  style={{ cursor: 'crosshair' }}
                  onMouseEnter={() => setHoveredIso(rect.iso)}
                  onClick={() => handleToggleDay(rect.iso)}
                />
              ))}
            </svg>
          </div>
        </div>
      </div>

      <div className="ai-totals-section">
        <h3 className="ai-section-label">Totals</h3>
        <dl className="ai-totals-grid">
          <div className="ai-total-item">
            <dt>Processed tokens</dt>
            <dd>{formatTokens(summary.totalTokens)}</dd>
          </div>
          <div className="ai-total-item">
            <dt>Cached input</dt>
            <dd>{formatTokens(summary.inputCached)}</dd>
          </div>
          <div className="ai-total-item">
            <dt>Uncached input</dt>
            <dd>{formatTokens(summary.inputUncached)}</dd>
          </div>
          <div className="ai-total-item">
            <dt>Output</dt>
            <dd>{formatTokens(summary.outputTokens)}</dd>
          </div>
          <div className="ai-total-item">
            <dt>{metricMode === 'cost' ? 'Cache savings' : 'Cache hit rate'}</dt>
            <dd>
              {metricMode === 'cost'
                ? formatUsd(summary.cacheSavings)
                : `${summary.cacheHitRatePct.toFixed(1)}%`}
            </dd>
          </div>
        </dl>
      </div>

      <div className="ai-bars-grid">
        <div className="ai-bar-block">
          <div className="ai-bar-header">
            <span className="ai-section-label">
              {metricMode === 'cost' ? 'Cost by type' : 'Tokens by type'}
            </span>
            <span className="ai-bar-badge">{summary.cacheHitRatePct.toFixed(1)}% cached</span>
          </div>
          <div className="ai-pill-bar" aria-hidden="true">
            {typePills.map((seg) => (
              <span
                key={seg.className}
                className={`ai-pill-seg ${seg.className}`}
                style={{ width: `${seg.widthPct.toFixed(2)}%` }}
              />
            ))}
          </div>
          {metricMode === 'cost' ? (
            <ul className="ai-bar-legend">
              <li>
                <span className="ai-swatch ai-swatch-2" aria-hidden="true" />
                <span>Input</span>
                <span className="ai-legend-val">{formatUsd(summary.costInput)}</span>
              </li>
              <li>
                <span className="ai-swatch ai-swatch-1" aria-hidden="true" />
                <span>Cache read</span>
                <span className="ai-legend-val">{formatUsd(summary.costCacheRead)}</span>
              </li>
              <li>
                <span className="ai-swatch ai-swatch-3" aria-hidden="true" />
                <span>Cache write</span>
                <span className="ai-legend-val">{formatUsd(summary.costCacheWrite)}</span>
              </li>
              <li>
                <span className="ai-swatch ai-swatch-4" aria-hidden="true" />
                <span>Output</span>
                <span className="ai-legend-val">{formatUsd(summary.costOutput)}</span>
              </li>
            </ul>
          ) : (
            <ul className="ai-bar-legend">
              <li>
                <span className="ai-swatch ai-swatch-1" aria-hidden="true" />
                <span>Cache read</span>
                <span className="ai-legend-val">{formatTokens(summary.inputCached)}</span>
              </li>
              <li>
                <span className="ai-swatch ai-swatch-2" aria-hidden="true" />
                <span>Uncached input</span>
                <span className="ai-legend-val">{formatTokens(summary.inputUncached)}</span>
              </li>
              <li>
                <span className="ai-swatch ai-swatch-3" aria-hidden="true" />
                <span>Cache write</span>
                <span className="ai-legend-val">{formatTokens(summary.cacheWrite)}</span>
              </li>
              <li>
                <span className="ai-swatch ai-swatch-4" aria-hidden="true" />
                <span>Output</span>
                <span className="ai-legend-val">{formatTokens(summary.outputTokens)}</span>
              </li>
            </ul>
          )}
        </div>

        <div className="ai-bar-block">
          <div className="ai-bar-header">
            <span className="ai-section-label">
              {metricMode === 'cost' ? 'Output cost' : 'Output breakdown'}
            </span>
            <span className="ai-bar-badge">
              {metricMode === 'cost'
                ? `Output ${formatUsd(summary.costOutput)}`
                : `${thinkingPct.toFixed(1)}% thinking`}
            </span>
          </div>
          <div className="ai-pill-bar" aria-hidden="true">
            {outputPills.map((seg) => (
              <span
                key={seg.className}
                className={`ai-pill-seg ${seg.className}`}
                style={{ width: `${seg.widthPct.toFixed(2)}%` }}
              />
            ))}
          </div>
          <ul className="ai-bar-legend">
            <li>
              <span className="ai-swatch ai-swatch-2" aria-hidden="true" />
              <span>Response</span>
              <span className="ai-legend-val">
                {metricMode === 'cost' ? formatUsd(costResponse) : formatTokens(responseTokens)}
              </span>
            </li>
            <li>
              <span className="ai-swatch ai-swatch-4" aria-hidden="true" />
              <span>Thinking</span>
              <span className="ai-legend-val">
                {metricMode === 'cost'
                  ? formatUsd(summary.costThinking)
                  : formatTokens(summary.thinkingTokens)}
              </span>
            </li>
          </ul>
        </div>
      </div>

      <div className="ai-breakdown-section">
        <div className="ai-breakdown-header">
          <h3 className="ai-section-label">Breakdown</h3>
          <div className="ai-seg-group" role="group" aria-label="Breakdown view">
            <button
              type="button"
              className={`ai-seg-btn${breakdownMode === 'month' ? ' ai-seg-btn-active' : ''}`}
              aria-pressed={breakdownMode === 'month'}
              onClick={() => setBreakdownMode('month')}
            >
              Month
            </button>
            <button
              type="button"
              className={`ai-seg-btn${breakdownMode === 'day' ? ' ai-seg-btn-active' : ''}`}
              aria-pressed={breakdownMode === 'day'}
              onClick={() => setBreakdownMode('day')}
            >
              Day
            </button>
          </div>
        </div>

        <div className="ai-table-wrap">
          <table className="ai-breakdown-table">
            <thead>
              <tr>
                <th scope="col" className="ai-col-rank">#</th>
                <th scope="col" className="ai-col-name">
                  {breakdownMode === 'month' ? 'Month' : 'Day'}
                </th>
                <th scope="col" className="ai-col-num">
                  {metricMode === 'cost' ? 'Cost' : 'Calls'}
                </th>
                <th scope="col" className="ai-col-num">Share</th>
                <th scope="col" className="ai-col-num">Tokens</th>
              </tr>
            </thead>
            <tbody>
              {breakdownMode === 'month' ? (
                monthRows.length > 0 ? (
                  monthRows.map((row, index) => (
                    <tr key={row.ym}>
                      <td className="ai-col-rank">{index + 1}</td>
                      <td className="ai-col-name">
                        <div className="ai-row-label">
                          <ProviderIcon provider={row.dominantProvider} />
                          <span>{row.label}</span>
                          <span className="ai-row-sub">{row.activeDays}d</span>
                        </div>
                        <div className="ai-row-bar-track" aria-hidden="true">
                          <span
                            className="ai-row-bar-fill"
                            style={{ width: `${row.barPct.toFixed(1)}%` }}
                          />
                        </div>
                      </td>
                      <td
                        className={`ai-col-num${metricMode === 'cost' ? ' ai-col-strong' : ' ai-col-muted'}`}
                      >
                        {metricMode === 'cost' ? formatUsd(row.cost) : formatCount(row.calls)}
                      </td>
                      <td className="ai-col-num ai-col-muted">{row.sharePct.toFixed(1)}%</td>
                      <td
                        className={`ai-col-num${metricMode === 'tokens' ? ' ai-col-strong' : ' ai-col-muted'}`}
                      >
                        {formatTokens(row.tokens)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="ai-col-muted">
                      No activity in range
                    </td>
                  </tr>
                )
              ) : dayRows.length > 0 ? (
                dayRows.map((row, index) => {
                  const isSelected = selectedIso === row.iso;
                  return (
                    <tr
                      key={row.iso}
                      className={isSelected ? 'ai-breakdown-row-active' : undefined}
                      onClick={() => handleToggleDay(row.iso)}
                    >
                      <td className="ai-col-rank">{index + 1}</td>
                      <td className="ai-col-name">
                        <button
                          type="button"
                          className="ai-breakdown-row-btn"
                          aria-pressed={isSelected}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleDay(row.iso);
                          }}
                        >
                          <ProviderIcon provider={row.dominantProvider} />
                          <span>{row.label}</span>
                          <span className="ai-row-sub">{row.weekday}</span>
                        </button>
                        <div className="ai-row-bar-track" aria-hidden="true">
                          <span
                            className="ai-row-bar-fill"
                            style={{ width: `${row.barPct.toFixed(1)}%` }}
                          />
                        </div>
                      </td>
                      <td
                        className={`ai-col-num${metricMode === 'cost' ? ' ai-col-strong' : ' ai-col-muted'}`}
                      >
                        {metricMode === 'cost' ? formatUsd(row.cost) : formatCount(row.calls)}
                      </td>
                      <td className="ai-col-num ai-col-muted">{row.sharePct.toFixed(1)}%</td>
                      <td
                        className={`ai-col-num${metricMode === 'tokens' ? ' ai-col-strong' : ' ai-col-muted'}`}
                      >
                        {formatTokens(row.tokens)}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="ai-col-muted">
                    No activity in range
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="ai-usage-footer">
        <p className="ai-usage-footnote">
          {metricMode === 'cost'
            ? 'API estimate from public list rates · '
            : ''}
          {usageData.scopeNote} · Updated {formatMonthDay(usageData.updatedAt)},{' '}
          {usageData.updatedAt.slice(0, 4)} ·{' '}
          <a href="https://github.com/sunnybharne/tokenheat">tokenheat</a>
        </p>
      </div>
    </div>
  );
}
