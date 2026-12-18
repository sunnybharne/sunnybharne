'use client';

import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import usageData from '@/data/ai-usage.json';

type ProviderKey = 'all' | 'codex' | 'claude' | 'antigravity';
type ConcreteProvider = Exclude<ProviderKey, 'all'>;
type RangeMode = 'rolling' | `${number}`;

type DailyEntry = {
  date: string;
  total: number;
  codex: number;
  claude: number;
  antigravity: number;
  calls: number;
  output: number;
};

type CalendarDay = {
  iso: string;
  row: number;
  col: number;
  entry: DailyEntry | null;
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const PROVIDERS: ConcreteProvider[] = ['codex', 'claude', 'antigravity'];
const MS_PER_DAY = 86_400_000;

function formatTokens(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e8) return `${Math.round(n / 1e6)}M`;
  if (n >= 1e7) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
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

function getValueForFilter(entry: DailyEntry | null, filter: ProviderKey): number {
  if (!entry) return 0;
  return filter === 'all' ? entry.total : entry[filter];
}

function computeLogThresholds(values: number[]): [number, number, number] {
  const sorted = values.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  if (sorted.length === 0) return [0, 0, 0];
  const minVal = sorted[0];
  const maxVal = sorted[sorted.length - 1];
  if (minVal === maxVal) {
    return [maxVal * 0.25, maxVal * 0.5, maxVal * 0.75];
  }
  let lo =
    sorted.length >= 8
      ? Math.log10(sorted[Math.floor((sorted.length - 1) * 0.05)])
      : Math.log10(minVal);
  let hi =
    sorted.length >= 8
      ? Math.log10(sorted[Math.floor((sorted.length - 1) * 0.95)])
      : Math.log10(maxVal);
  if (hi <= lo) {
    lo = Math.log10(minVal);
    hi = Math.log10(maxVal);
  }
  const span = hi - lo;
  return [10 ** (lo + span * 0.25), 10 ** (lo + span * 0.5), 10 ** (lo + span * 0.75)];
}

function getLevel(value: number, thresholds: [number, number, number]): 0 | 1 | 2 | 3 | 4 {
  if (value <= 0) return 0;
  if (value <= thresholds[0]) return 1;
  if (value <= thresholds[1]) return 2;
  if (value <= thresholds[2]) return 3;
  return 4;
}

function computeLongestStreak(dates: string[]): number {
  if (dates.length === 0) return 0;
  const nums = Array.from(new Set(dates)).sort().map(isoToDayNum);
  let best = 1;
  let run = 1;
  for (let i = 1; i < nums.length; i += 1) {
    if (nums[i] === nums[i - 1] + 1) {
      run += 1;
      if (run > best) best = run;
    } else {
      run = 1;
    }
  }
  return best;
}

function buildYearCalendar(year: number, dailyMap: Map<string, DailyEntry>) {
  const jan1Num = isoToDayNum(`${year}-01-01`);
  const dec31Num = isoToDayNum(`${year}-12-31`);
  const jan1Dow = new Date(jan1Num * MS_PER_DAY).getUTCDay();
  const gridStartNum = jan1Num - jan1Dow;

  const cells: CalendarDay[] = [];
  const monthLabels: { col: number; label: string }[] = [];
  const seenMonths = new Set<string>();

  let cursor = gridStartNum;
  let col = 0;

  while (cursor <= dec31Num) {
    for (let row = 0; row < 7; row += 1) {
      const dayNum = cursor + row;
      if (dayNum < jan1Num || dayNum > dec31Num) continue;
      const dt = new Date(dayNum * MS_PER_DAY);
      const iso = dt.toISOString().slice(0, 10);
      cells.push({ iso, row, col, entry: dailyMap.get(iso) ?? null });

      const monthKey = `${dt.getUTCFullYear()}-${dt.getUTCMonth()}`;
      if (dt.getUTCDate() === 1 && !seenMonths.has(monthKey)) {
        seenMonths.add(monthKey);
        const labelCol = col === 0 ? 0 : row >= 5 ? col + 1 : col;
        const prev = monthLabels[monthLabels.length - 1];
        if (!prev || labelCol - prev.col >= 3) {
          monthLabels.push({ col: labelCol, label: MONTHS[dt.getUTCMonth()] });
        }
      }
    }
    cursor += 7;
    col += 1;
  }

  return {
    cells,
    monthLabels: monthLabels.filter((m) => m.col < col),
    totalCols: col,
    startIso: `${year}-01-01`,
    endIso: `${year}-12-31`,
  };
}

function buildRollingCalendar(endIso: string, weeks: number, dailyMap: Map<string, DailyEntry>) {
  const endNum = isoToDayNum(endIso);
  const endDow = new Date(endNum * MS_PER_DAY).getUTCDay();
  const endSundayNum = endNum - endDow;
  const startSundayNum = endSundayNum - (weeks - 1) * 7;

  const cells: CalendarDay[] = [];
  const monthLabels: { col: number; label: string }[] = [];
  const seenMonths = new Set<string>();

  let cursor = startSundayNum;
  let col = 0;

  while (cursor <= endNum) {
    for (let row = 0; row < 7; row += 1) {
      const dayNum = cursor + row;
      if (dayNum > endNum) continue;
      const dt = new Date(dayNum * MS_PER_DAY);
      const iso = dt.toISOString().slice(0, 10);
      cells.push({ iso, row, col, entry: dailyMap.get(iso) ?? null });

      const monthKey = `${dt.getUTCFullYear()}-${dt.getUTCMonth()}`;
      if (col === 0 && row === 0 && dt.getUTCDate() <= 14) {
        seenMonths.add(monthKey);
        monthLabels.push({ col: 0, label: MONTHS[dt.getUTCMonth()] });
      } else if (dt.getUTCDate() === 1 && !seenMonths.has(monthKey)) {
        seenMonths.add(monthKey);
        const labelCol = row >= 5 ? col + 1 : col;
        const prev = monthLabels[monthLabels.length - 1];
        if (!prev || labelCol - prev.col >= 3) {
          monthLabels.push({ col: labelCol, label: MONTHS[dt.getUTCMonth()] });
        }
      }
    }
    cursor += 7;
    col += 1;
  }

  return {
    cells,
    monthLabels: monthLabels.filter((m) => m.col < col),
    totalCols: col,
    startIso: dayNumToIso(startSundayNum),
    endIso,
  };
}

function formatDayReadout(day: CalendarDay, filter: ProviderKey, isDefault: boolean): string {
  const prefix = isDefault ? 'Peak · ' : '';
  const dateLabel = formatDateFull(day.iso);
  const entry = day.entry;
  const value = getValueForFilter(entry, filter);

  if (!entry || value <= 0) {
    const scope = filter === 'all' ? '' : ` for ${usageData.providers[filter].label}`;
    return `${dateLabel} — No logged activity${scope}`;
  }

  if (filter === 'all') {
    const breakdown = PROVIDERS
      .filter((key) => entry[key] > 0)
      .sort((a, b) => entry[b] - entry[a])
      .map((key) => `${usageData.providers[key].label} ${formatTokens(entry[key])}`)
      .join(' · ');
    return `${prefix}${dateLabel} — ${formatTokens(value)} tokens · ${entry.calls.toLocaleString('en-US')} calls (${breakdown})`;
  }

  const providerLabel = usageData.providers[filter].label;
  if (value === entry.total) {
    return `${prefix}${dateLabel} — ${formatTokens(value)} ${providerLabel} tokens · ${entry.calls.toLocaleString('en-US')} calls`;
  }
  const dayTotalLabel = formatTokens(entry.total);
  if (dayTotalLabel === formatTokens(value)) {
    const sharePct = ((value / entry.total) * 100).toFixed(1);
    return `${prefix}${dateLabel} — ${formatTokens(value)} ${providerLabel} tokens · ${sharePct}% of day`;
  }
  return `${prefix}${dateLabel} — ${formatTokens(value)} ${providerLabel} tokens (${dayTotalLabel} day total)`;
}

export default function AiUsageHeatmap() {
  const dailyList = usageData.daily as DailyEntry[];

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    for (const row of dailyList) {
      years.add(Number(row.date.slice(0, 4)));
    }
    if (years.size === 0) {
      years.add(Number(usageData.window.end.slice(0, 4)));
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [dailyList]);

  const latestYear = availableYears[0];
  const [rangeMode, setRangeMode] = useState<RangeMode>(`${latestYear}`);
  const [filter, setFilter] = useState<ProviderKey>('all');
  const [selectedIso, setSelectedIso] = useState<string | null>(null);
  const [hoveredIso, setHoveredIso] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el && el.scrollWidth > el.clientWidth) {
      el.scrollLeft = el.scrollWidth;
    }
  }, [rangeMode]);

  const dailyMap = useMemo(() => new Map(dailyList.map((d) => [d.date, d])), [dailyList]);

  const calendar = useMemo(() => {
    if (rangeMode === 'rolling') {
      return buildRollingCalendar(usageData.window.end, 53, dailyMap);
    }
    return buildYearCalendar(Number(rangeMode), dailyMap);
  }, [dailyMap, rangeMode]);

  const cellsByIso = useMemo(
    () => new Map(calendar.cells.map((c) => [c.iso, c])),
    [calendar.cells]
  );

  const scopedDaily = useMemo(
    () => dailyList.filter((d) => d.date >= calendar.startIso && d.date <= calendar.endIso),
    [calendar.endIso, calendar.startIso, dailyList]
  );

  const coversAllData = scopedDaily.length === dailyList.length;

  const thresholds = useMemo(
    () => computeLogThresholds(scopedDaily.map((d) => getValueForFilter(d, filter))),
    [filter, scopedDaily]
  );

  const rangeTotals = useMemo(() => {
    if (coversAllData) {
      return {
        all: usageData.totals.totalTokens,
        codex: usageData.providers.codex.totalTokens,
        claude: usageData.providers.claude.totalTokens,
        antigravity: usageData.providers.antigravity.totalTokens,
      };
    }
    const acc = { all: 0, codex: 0, claude: 0, antigravity: 0 };
    for (const d of scopedDaily) {
      acc.all += d.total;
      acc.codex += d.codex;
      acc.claude += d.claude;
      acc.antigravity += d.antigravity;
    }
    return acc;
  }, [coversAllData, scopedDaily]);

  const summary = useMemo(() => {
    if (coversAllData) {
      if (filter === 'all') {
        return {
          totalTokens: usageData.totals.totalTokens,
          activeDays: usageData.totals.activeDays,
          cacheHitRatePct: usageData.totals.cacheHitRatePct,
          longestStreakDays: usageData.totals.longestStreakDays,
          outputTokens: usageData.totals.outputTokens,
          peakDate: usageData.totals.peakDay.date as string | null,
          peakTokens: usageData.totals.peakDay.total,
        };
      }
      const p = usageData.providers[filter];
      return {
        totalTokens: p.totalTokens,
        activeDays: p.activeDays,
        cacheHitRatePct: p.cacheHitRatePct,
        longestStreakDays: p.longestStreakDays,
        outputTokens: p.outputTokens,
        peakDate: p.peakDay.date as string | null,
        peakTokens: p.peakDay.total,
      };
    }

    let totalTokens = 0;
    let outputTokens = 0;
    let peakDate: string | null = null;
    let peakTokens = 0;
    const activeDates: string[] = [];

    for (const d of scopedDaily) {
      const val = getValueForFilter(d, filter);
      if (val <= 0) continue;
      totalTokens += val;
      activeDates.push(d.date);
      outputTokens += filter === 'all' ? d.output : Math.round((d.output * val) / Math.max(1, d.total));
      if (val > peakTokens) {
        peakTokens = val;
        peakDate = d.date;
      }
    }

    const cacheHitRatePct =
      filter === 'all' ? usageData.totals.cacheHitRatePct : usageData.providers[filter].cacheHitRatePct;

    return {
      totalTokens,
      activeDays: activeDates.length,
      cacheHitRatePct,
      longestStreakDays: computeLongestStreak(activeDates),
      outputTokens,
      peakDate,
      peakTokens,
    };
  }, [coversAllData, filter, scopedDaily]);

  const fallbackCell = calendar.cells[calendar.cells.length - 1];
  const activeIso = hoveredIso ?? selectedIso ?? summary.peakDate ?? fallbackCell.iso;
  const activeDay = cellsByIso.get(activeIso) ?? fallbackCell;
  const isDefaultReadout = hoveredIso === null && selectedIso === null;
  const readoutText = formatDayReadout(activeDay, filter, isDefaultReadout);

  const rangeHeadline =
    rangeMode === 'rolling'
      ? `${formatTokens(summary.totalTokens)} tokens in the last year`
      : `${formatTokens(summary.totalTokens)} tokens in ${rangeMode}`;

  const filterButtons: { key: ProviderKey; label: string; dotClass?: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'codex', label: 'Codex', dotClass: 'ai-dot-codex' },
    { key: 'claude', label: 'Claude', dotClass: 'ai-dot-claude' },
    { key: 'antigravity', label: 'Antigravity', dotClass: 'ai-dot-antigravity' },
  ];

  const railOptions: { key: RangeMode; label: string }[] = [
    ...availableYears.map((y) => ({ key: `${y}` as RangeMode, label: String(y) })),
    { key: 'rolling', label: 'Last 12m' },
  ];

  const handleFilterChange = (next: ProviderKey) => {
    setFilter(next);
    setSelectedIso(null);
    setHoveredIso(null);
  };

  const handleRangeChange = (next: RangeMode) => {
    setRangeMode(next);
    setSelectedIso(null);
    setHoveredIso(null);
  };

  const providerDenom = rangeTotals.all;

  return (
    <div className="ai-usage-card">
      <div className="ai-usage-header">
        <div className="ai-usage-headline">
          <span className="ai-usage-total">{rangeHeadline}</span>
          <span className="ai-usage-sub">
            {summary.activeDays} active {summary.activeDays === 1 ? 'day' : 'days'}
            {filter !== 'all' ? ` · ${usageData.providers[filter].label}` : ''}
          </span>
        </div>

        <div className="ai-filter-group" role="group" aria-label="Filter by AI provider">
          {filterButtons.map((btn) => {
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

      <div className="ai-provider-bar-wrap">
        <div className="ai-provider-bar" aria-hidden="true">
          {PROVIDERS.map((key) => {
            const share = providerDenom > 0 ? (rangeTotals[key] / providerDenom) * 100 : 0;
            const dimmed = filter !== 'all' && filter !== key;
            return (
              <span
                key={key}
                className={`ai-bar-seg ai-bar-${key}${dimmed ? ' ai-bar-dim' : ''}`}
                style={{ width: `${share}%` }}
              />
            );
          })}
        </div>

        <div className="ai-meta-row">
          <div className="ai-provider-shares">
            {PROVIDERS.map((key) => {
              const p = usageData.providers[key];
              const count = rangeTotals[key];
              const pct = providerDenom > 0 ? ((count / providerDenom) * 100).toFixed(1) : '0.0';
              const dimmed = filter !== 'all' && filter !== key;
              return (
                <span key={key} className={`ai-share-item${dimmed ? ' ai-share-dim' : ''}`}>
                  <span className={`ai-dot ai-dot-${key}`} aria-hidden="true" />
                  <strong>{p.label}</strong>
                  <span>{formatTokens(count)} ({pct}%)</span>
                </span>
              );
            })}
          </div>

          <ul className="ai-stat-strip" aria-label="AI usage summary stats">
            <li>{summary.cacheHitRatePct.toFixed(1)}% cached</li>
            <li>{summary.longestStreakDays}d streak</li>
            <li>{formatTokens(summary.outputTokens)} out</li>
            <li>{formatTokens(summary.peakTokens)} peak</li>
          </ul>
        </div>
      </div>

      <div className="ai-graph-layout">
        <div className="ai-matrix-frame">
          <div className="ai-heatmap-scroll" ref={scrollRef}>
            <div
              className="ai-heatmap-board"
              role="grid"
              aria-label={
                rangeMode === 'rolling'
                  ? 'Daily AI token usage over the last 12 months'
                  : `Daily AI token usage in ${rangeMode}`
              }
              style={{ '--ai-cols': calendar.totalCols } as CSSProperties}
              onMouseLeave={() => setHoveredIso(null)}
            >
              {calendar.monthLabels.map((m) => (
                <span
                  key={`${m.label}-${m.col}`}
                  className="ai-month-label"
                  style={{ gridColumn: `${m.col + 2} / span 4`, gridRow: 1 }}
                >
                  {m.label}
                </span>
              ))}

              <span className="ai-day-label" style={{ gridColumn: 1, gridRow: 3 }}>Mon</span>
              <span className="ai-day-label" style={{ gridColumn: 1, gridRow: 5 }}>Wed</span>
              <span className="ai-day-label" style={{ gridColumn: 1, gridRow: 7 }}>Fri</span>

              {calendar.cells.map((day) => {
                const value = getValueForFilter(day.entry, filter);
                const level = getLevel(value, thresholds);
                const isActive = day.iso === activeDay.iso && !isDefaultReadout;
                const ariaLabel = formatDayReadout(day, filter, false);

                return (
                  <button
                    key={day.iso}
                    type="button"
                    className={`ai-cell ai-level-${level}${isActive ? ' ai-cell-active' : ''}`}
                    style={{ gridColumn: day.col + 2, gridRow: day.row + 2 }}
                    aria-label={ariaLabel}
                    title={ariaLabel}
                    onMouseEnter={() => setHoveredIso(day.iso)}
                    onFocus={() => setHoveredIso(day.iso)}
                    onBlur={() => setHoveredIso(null)}
                    onClick={() => setSelectedIso(day.iso)}
                  />
                );
              })}
            </div>
          </div>

          <div className="ai-matrix-footer">
            <p className="ai-readout" aria-live="polite">
              {readoutText}
            </p>
            <div className="ai-legend" aria-hidden="true">
              <span>Less</span>
              {[0, 1, 2, 3, 4].map((lvl) => (
                <span key={lvl} className={`ai-legend-swatch ai-level-${lvl}`} />
              ))}
              <span>More</span>
            </div>
          </div>
        </div>

        <nav className="ai-year-rail" aria-label="Activity timeframe">
          {railOptions.map((opt) => {
            const active = rangeMode === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                className={`ai-year-pill${active ? ' ai-year-pill-active' : ''}`}
                aria-pressed={active}
                onClick={() => handleRangeChange(opt.key)}
              >
                {opt.label}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="ai-usage-footer">
        <p className="ai-usage-footnote">
          {usageData.scopeNote} · Updated {formatMonthDay(usageData.updatedAt)}, {usageData.updatedAt.slice(0, 4)} ·{' '}
          <a href="https://github.com/sunnybharne/tokenheat">tokenheat</a>
        </p>
      </div>
    </div>
  );
}
