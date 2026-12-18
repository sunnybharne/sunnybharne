'use client';

import { type CSSProperties, useMemo, useState } from 'react';
import usageData from '@/data/ai-usage.json';

type ProviderKey = 'all' | 'codex' | 'claude' | 'antigravity';
type ConcreteProvider = Exclude<ProviderKey, 'all'>;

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

function formatTokens(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e8) return `${Math.round(n / 1e6)}M`;
  if (n >= 1e7) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(Math.round(n));
}

function formatDateFull(iso: string): string {
  const dt = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return `${DAYS[dt.getUTCDay()]}, ${MONTHS[dt.getUTCMonth()]} ${dt.getUTCDate()}, ${dt.getUTCFullYear()}`;
}

function formatMonthDay(iso: string): string {
  const dt = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return `${MONTHS[dt.getUTCMonth()]} ${dt.getUTCDate()}`;
}

function formatDateRange(startIso: string, endIso: string): string {
  const start = new Date(`${startIso.slice(0, 10)}T00:00:00Z`);
  const end = new Date(`${endIso.slice(0, 10)}T00:00:00Z`);
  const sy = start.getUTCFullYear();
  const ey = end.getUTCFullYear();
  const sm = MONTHS[start.getUTCMonth()];
  const em = MONTHS[end.getUTCMonth()];
  if (sy === ey) {
    return sm === em ? `${em} ${ey}` : `${sm}–${em} ${ey}`;
  }
  return `${sm} ${sy}–${em} ${ey}`;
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

function buildCalendar(startIso: string, endIso: string, dailyMap: Map<string, DailyEntry>) {
  const startMs = Date.parse(`${startIso.slice(0, 10)}T00:00:00Z`);
  const endMs = Date.parse(`${endIso.slice(0, 10)}T00:00:00Z`);
  const dayMs = 86400000;
  const cells: CalendarDay[] = [];
  const monthLabels: { col: number; label: string }[] = [];
  const seenMonths = new Set<string>();

  let cursor = startMs;
  let col = 0;

  while (cursor <= endMs) {
    for (let row = 0; row < 7; row += 1) {
      const cellMs = cursor + row * dayMs;
      if (cellMs > endMs) continue;
      const dt = new Date(cellMs);
      const iso = dt.toISOString().slice(0, 10);
      cells.push({ iso, row, col, entry: dailyMap.get(iso) ?? null });

      const key = `${dt.getUTCFullYear()}-${dt.getUTCMonth()}`;
      if (col === 0 && row === 0 && dt.getUTCDate() <= 14) {
        seenMonths.add(key);
        monthLabels.push({ col: 0, label: MONTHS[dt.getUTCMonth()] });
      } else if (dt.getUTCDate() === 1 && !seenMonths.has(key)) {
        seenMonths.add(key);
        const labelCol = row >= 5 ? col + 1 : col;
        monthLabels.push({ col: labelCol, label: MONTHS[dt.getUTCMonth()] });
      }
    }
    cursor += 7 * dayMs;
    col += 1;
  }

  return { cells, monthLabels, totalCols: col };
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
      .map((key) => `${usageData.providers[key].label}: ${formatTokens(entry[key])}`)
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
  const [filter, setFilter] = useState<ProviderKey>('all');
  const [selectedIso, setSelectedIso] = useState<string | null>(null);
  const [hoveredIso, setHoveredIso] = useState<string | null>(null);

  const dailyList = usageData.daily as DailyEntry[];
  const dailyMap = useMemo(() => new Map(dailyList.map((d) => [d.date, d])), [dailyList]);

  const calendar = useMemo(
    () => buildCalendar(usageData.window.start, usageData.window.end, dailyMap),
    [dailyMap]
  );

  const cellsByIso = useMemo(
    () => new Map(calendar.cells.map((c) => [c.iso, c])),
    [calendar.cells]
  );

  const thresholds = useMemo(
    () => computeLogThresholds(dailyList.map((d) => getValueForFilter(d, filter))),
    [dailyList, filter]
  );

  const dateRange = useMemo(() => {
    const first = dailyList[0]?.date ?? usageData.window.start;
    const last = dailyList[dailyList.length - 1]?.date ?? usageData.window.end;
    return formatDateRange(first, last);
  }, [dailyList]);

  const summary = useMemo(() => {
    if (filter === 'all') {
      return {
        totalTokens: usageData.totals.totalTokens,
        activeDays: usageData.totals.activeDays,
        cacheHitRatePct: usageData.totals.cacheHitRatePct,
        longestStreakDays: usageData.totals.longestStreakDays,
        outputTokens: usageData.totals.outputTokens,
        peakDate: usageData.totals.peakDay.date as string | null,
        subtitle: `across ${usageData.totals.activeDays} active days · ${dateRange}`,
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
      subtitle: `across ${p.activeDays} active days · ${p.modelFamily} family`,
    };
  }, [dateRange, filter]);

  const fallbackCell = calendar.cells[calendar.cells.length - 1];
  const activeIso = hoveredIso ?? selectedIso ?? summary.peakDate ?? fallbackCell.iso;
  const activeDay = cellsByIso.get(activeIso) ?? fallbackCell;
  const isDefaultReadout = hoveredIso === null && selectedIso === null;
  const readoutText = formatDayReadout(activeDay, filter, isDefaultReadout);

  const totalTokens = usageData.totals.totalTokens;

  const filterButtons: { key: ProviderKey; label: string; dotClass?: string }[] = [
    { key: 'all', label: `All (${formatTokens(usageData.totals.totalTokens)})` },
    { key: 'codex', label: `Codex (${formatTokens(usageData.providers.codex.totalTokens)})`, dotClass: 'ai-dot-codex' },
    { key: 'claude', label: `Claude (${formatTokens(usageData.providers.claude.totalTokens)})`, dotClass: 'ai-dot-claude' },
    {
      key: 'antigravity',
      label: `Antigravity (${formatTokens(usageData.providers.antigravity.totalTokens)})`,
      dotClass: 'ai-dot-antigravity',
    },
  ];

  const handleFilterChange = (next: ProviderKey) => {
    setFilter(next);
    setSelectedIso(null);
    setHoveredIso(null);
  };

  return (
    <div className="ai-usage-card">
      <div className="ai-usage-header">
        <div className="ai-usage-headline">
          <span className="ai-usage-total">{formatTokens(summary.totalTokens)} tokens</span>
          <span className="ai-usage-sub">{summary.subtitle}</span>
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
            const share = totalTokens > 0 ? (usageData.providers[key].totalTokens / totalTokens) * 100 : 0;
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
        <div className="ai-provider-shares">
          {PROVIDERS.map((key) => {
            const p = usageData.providers[key];
            const pct = totalTokens > 0 ? ((p.totalTokens / totalTokens) * 100).toFixed(1) : '0.0';
            const dimmed = filter !== 'all' && filter !== key;
            return (
              <span key={key} className={`ai-share-item${dimmed ? ' ai-share-dim' : ''}`}>
                <span className={`ai-dot ai-dot-${key}`} aria-hidden="true" />
                <strong>{p.label}</strong>
                <span>{pct}%</span>
              </span>
            );
          })}
        </div>
      </div>

      <div className="ai-usage-main">
        <div className="ai-heatmap-panel">
          <div className="ai-heatmap-scroll">
            <div
              className="ai-heatmap-board"
              role="grid"
              aria-label={`Daily AI token usage (${dateRange})`}
              style={{ '--ai-cols': calendar.totalCols } as CSSProperties}
              onMouseLeave={() => setHoveredIso(null)}
            >
              {calendar.monthLabels
                .filter((m) => m.col < calendar.totalCols)
                .map((m) => (
                  <span
                    key={`${m.label}-${m.col}`}
                    className="ai-month-label"
                    style={{ gridColumn: `${m.col + 2} / span 3`, gridRow: 1 }}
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

          <p className="ai-readout" aria-live="polite">
            {readoutText}
          </p>
        </div>

        <ul className="ai-metrics-grid" aria-label="AI usage summary metrics">
          <li>
            <span className="ai-metric-value">{formatTokens(summary.totalTokens)}</span>
            <span className="ai-metric-label">Total tokens</span>
          </li>
          <li>
            <span className="ai-metric-value">{summary.cacheHitRatePct.toFixed(1)}%</span>
            <span className="ai-metric-label">Cache hit rate</span>
          </li>
          <li>
            <span className="ai-metric-value">{summary.longestStreakDays}d</span>
            <span className="ai-metric-label">Best streak</span>
          </li>
          <li>
            <span className="ai-metric-value">{formatTokens(summary.outputTokens)}</span>
            <span className="ai-metric-label">Output tokens</span>
          </li>
        </ul>
      </div>

      <div className="ai-usage-footer">
        <p className="ai-usage-footnote">
          {usageData.scopeNote} · Updated {formatMonthDay(usageData.updatedAt)}, {usageData.updatedAt.slice(0, 4)} ·{' '}
          <a href="https://github.com/sunnybharne/tokenheat">tokenheat</a>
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
  );
}
