#!/usr/bin/env node
// Renders GitHub-Camo-safe dark & light usage dashboard SVGs from data/ai-usage.json
// and updates README.md strictly inside <!-- TOKENHEAT:START --> ... <!-- TOKENHEAT:END -->.
// Zero external dependencies; pure static SVG (no <script>, no external URLs/fonts, no animations).

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const LEDGER_PATH = path.join(ROOT, 'data', 'ai-usage.json');
const DARK_SVG_PATH = path.join(ROOT, 'assets', 'ai-usage-dark.svg');
const LIGHT_SVG_PATH = path.join(ROOT, 'assets', 'ai-usage-light.svg');
const README_PATH = path.join(ROOT, 'README.md');
const SITE_URL = 'https://www.sunnybharne.com/#ai-activity';
const TOKENHEAT_URL = 'https://github.com/sunnybharne/tokenheat';

const WIDTH = 900;
const PAD_X = 28;
const CONTENT_W = WIDTH - PAD_X * 2; // 844
const RIGHT_X = WIDTH - PAD_X; // 872
const MS_PER_DAY = 86_400_000;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const PROVIDER_KEYS = ['codex', 'antigravity', 'claude'];
const README_PROVIDER_ORDER = ['codex', 'claude', 'antigravity'];

// Standard public API list rates ($ per 1M tokens) used strictly at render time
// for API cost estimates (data/ai-usage.json remains strictly counter-only).
const API_RATES_PER_M = {
  codex: { input: 2.5, cacheRead: 0.25, cacheWrite: 2.5, output: 15.0 },
  antigravity: { input: 2.0, cacheRead: 0.2, cacheWrite: 2.0, output: 12.0 },
  claude: { input: 3.0, cacheRead: 0.3, cacheWrite: 3.75, output: 15.0 },
};

const SANS =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif";
const MONO =
  "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace";

const THEMES = {
  dark: {
    id: 'dark',
    bg: '#090c10',
    border: '#21262d',
    divider: '#1b2028',
    gridline: '#161b22',
    axisLine: '#21262d',
    text: '#f0f6fc',
    muted: '#8b949e',
    mutedSoft: '#6e7681',
    pillBg: '#21262d',
    pillBorder: '#30363d',
    pillText: '#f0f6fc',
    providers: {
      codex: { color: '#f0f6fc', fillOpacity: 0.14 },
      antigravity: { color: '#7c84f8', fillOpacity: 0.22 },
      claude: { color: '#e07a5f', fillOpacity: 0.2 },
    },
    segments: ['#3b424c', '#626b77', '#959fa9', '#f0f6fc'],
    underline: '#e6edf3',
  },
  light: {
    id: 'light',
    bg: '#ffffff',
    border: '#d8dee4',
    divider: '#eaeef2',
    gridline: '#f1f5f9',
    axisLine: '#d8dee4',
    text: '#0f172a',
    muted: '#475569',
    mutedSoft: '#64748b',
    pillBg: '#f1f5f9',
    pillBorder: '#cbd5e1',
    pillText: '#0f172a',
    providers: {
      codex: { color: '#1f2328', fillOpacity: 0.09 },
      antigravity: { color: '#5558e6', fillOpacity: 0.14 },
      claude: { color: '#d16042', fillOpacity: 0.14 },
    },
    segments: ['#cbd5e1', '#94a3b8', '#64748b', '#0f172a'],
    underline: '#0f172a',
  },
};

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function fmtNum(v, digits = 2) {
  const n = Number(v);
  if (!Number.isFinite(n)) return '0';
  return Number(n.toFixed(digits)).toString();
}

function formatTokens(raw) {
  const n = Math.max(0, num(raw));
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e8) return `${Math.round(n / 1e6)}M`;
  if (n >= 1e7) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(Math.round(n));
}

function formatInt(raw) {
  return Math.round(Math.max(0, num(raw))).toLocaleString('en-US');
}

function formatPct(raw) {
  return `${Math.max(0, num(raw)).toFixed(1)}%`;
}

function formatUsd(raw) {
  const n = Math.max(0, num(raw));
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatUsdAxisTick(raw) {
  const n = Math.max(0, num(raw));
  if (n === 0) return '0';
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function computeProviderCosts(ledger) {
  const providersMap = ledger.providers || {};
  const byProvider = {};
  let totalCost = 0;
  let totalSavings = 0;
  let costInput = 0;
  let costCacheRead = 0;
  let costCacheWrite = 0;
  let costOutput = 0;
  let costThinking = 0;

  for (const key of PROVIDER_KEYS) {
    const p = providersMap[key] || {};
    const r = API_RATES_PER_M[key];
    const inputUncached = num(p.inputUncached);
    const inputCached = num(p.inputCached);
    const cacheWrite = num(p.cacheWrite);
    const outputTokens = num(p.outputTokens);
    const thinkingTokens = Math.min(outputTokens, Math.max(0, num(p.thinkingTokens)));
    const totalTokens = num(p.totalTokens);

    const cIn = (inputUncached / 1e6) * r.input;
    const cRead = (inputCached / 1e6) * r.cacheRead;
    const cWrite = (cacheWrite / 1e6) * r.cacheWrite;
    const cOut = (outputTokens / 1e6) * r.output;
    const cThink = (thinkingTokens / 1e6) * r.output;
    const cost = cIn + cRead + cWrite + cOut;
    const savings = (inputCached / 1e6) * Math.max(0, r.input - r.cacheRead);
    const blendedPerToken = totalTokens > 0 ? cost / totalTokens : 0;

    byProvider[key] = {
      cost,
      savings,
      costInput: cIn,
      costCacheRead: cRead,
      costCacheWrite: cWrite,
      costOutput: cOut,
      costThinking: cThink,
      blendedPerToken,
    };

    totalCost += cost;
    totalSavings += savings;
    costInput += cIn;
    costCacheRead += cRead;
    costCacheWrite += cWrite;
    costOutput += cOut;
    costThinking += cThink;
  }

  return {
    byProvider,
    totalCost,
    totalSavings,
    costInput,
    costCacheRead,
    costCacheWrite,
    costOutput,
    costThinking,
    costResponse: Math.max(0, costOutput - costThinking),
  };
}

function parseIsoParts(iso) {
  const [y, m, d] = String(iso || '1970-01-01')
    .slice(0, 10)
    .split('-')
    .map((part) => Number(part) || 0);
  return { y, m, d };
}

function isoToDayNum(iso) {
  const { y, m, d } = parseIsoParts(iso);
  return Math.floor(Date.UTC(y, m - 1, d) / MS_PER_DAY);
}

function dayNumToIso(dayNum) {
  return new Date(dayNum * MS_PER_DAY).toISOString().slice(0, 10);
}

function formatDateFull(iso) {
  const { y, m, d } = parseIsoParts(iso);
  return `${MONTHS[m - 1] || 'Jan'} ${d}, ${y}`;
}

function formatMonthDay(iso) {
  const { m, d } = parseIsoParts(iso);
  return `${MONTHS[m - 1] || 'Jan'} ${d}`;
}

function formatAxisDate(iso) {
  const { m, d } = parseIsoParts(iso);
  return `${(MONTHS[m - 1] || 'JAN').toUpperCase()} ${d}`;
}

function formatDateRange(startIso, endIso) {
  const s = parseIsoParts(startIso);
  const e = parseIsoParts(endIso);
  if (startIso === endIso) return formatDateFull(startIso);
  if (s.y === e.y) {
    return `${MONTHS[s.m - 1]} ${s.d} – ${MONTHS[e.m - 1]} ${e.d}, ${e.y}`;
  }
  return `${MONTHS[s.m - 1]} ${s.d}, ${s.y} – ${MONTHS[e.m - 1]} ${e.d}, ${e.y}`;
}

function formatReadmeSpan(startIso, endIso) {
  const s = parseIsoParts(startIso);
  const e = parseIsoParts(endIso);
  if (s.y === e.y && s.m === e.m) return `${MONTHS[e.m - 1]} ${e.y}`;
  if (s.y === e.y) return `${MONTHS[s.m - 1]}–${MONTHS[e.m - 1]} ${e.y}`;
  return `${MONTHS[s.m - 1]} ${s.y}–${MONTHS[e.m - 1]} ${e.y}`;
}

function formatMonthYear(ym) {
  const [y, m] = String(ym).split('-').map(Number);
  return `${MONTHS[(m || 1) - 1]} ${y}`;
}

function buildContinuousDaily(dailyRaw) {
  const sorted = [...(Array.isArray(dailyRaw) ? dailyRaw : [])]
    .filter((entry) => entry && typeof entry.date === 'string')
    .sort((a, b) => a.date.localeCompare(b.date));

  if (sorted.length === 0) {
    const fallback = '2026-01-01';
    return [{ date: fallback, total: 0, codex: 0, antigravity: 0, claude: 0, calls: 0 }];
  }

  const byDate = new Map();
  for (const entry of sorted) {
    const key = entry.date.slice(0, 10);
    byDate.set(key, {
      date: key,
      total: num(entry.total),
      codex: num(entry.codex),
      antigravity: num(entry.antigravity),
      claude: num(entry.claude),
      calls: num(entry.calls),
    });
  }

  const startNum = isoToDayNum(sorted[0].date);
  const endNum = isoToDayNum(sorted[sorted.length - 1].date);
  const out = [];
  for (let d = startNum; d <= endNum; d += 1) {
    const iso = dayNumToIso(d);
    out.push(
      byDate.get(iso) || {
        date: iso,
        total: 0,
        codex: 0,
        antigravity: 0,
        claude: 0,
        calls: 0,
      },
    );
  }
  return out;
}

function computeNiceYAxis(maxValue) {
  const safeMax = Math.max(0, num(maxValue));
  if (safeMax <= 0) {
    return { yMax: 1, ticks: [0, 1] };
  }

  const candidates = [];
  const expBase = Math.floor(Math.log10(safeMax));
  for (let exp = expBase - 1; exp <= expBase + 1; exp += 1) {
    const mag = 10 ** exp;
    for (const mult of [1, 1.25, 2, 2.5, 5]) {
      const step = mult * mag;
      const count = Math.ceil(safeMax / step);
      if (count >= 3 && count <= 5) {
        const yMax = count * step;
        const waste = (yMax - safeMax) / yMax;
        candidates.push({ step, count, yMax, waste });
      }
    }
  }

  candidates.sort((a, b) => a.waste - b.waste || a.count - b.count);
  const best = candidates[0] || {
    step: safeMax / 3,
    count: 3,
    yMax: safeMax,
  };

  const ticks = [];
  for (let i = 0; i <= best.count; i += 1) {
    ticks.push(i * best.step);
  }
  return { yMax: best.yMax, ticks };
}

/**
 * Fritsch-Carlson monotone cubic Hermite interpolation strictly clamped to [0, yMax].
 * Emits clean stroke subpaths for active runs (rising from 0 and returning to 0)
 * plus closed area-fill subpaths anchored to the baseline.
 */
function buildMonotoneSplinePaths(xs, values, yMax, plotBottom, plotH, continuousStroke = false) {
  const n = values.length;
  if (n === 0 || yMax <= 0) return { strokePath: '', areaPath: '' };

  const clamped = values.map((v) => Math.max(0, Math.min(yMax, num(v))));
  const toY = (v) => plotBottom - (Math.max(0, Math.min(yMax, v)) / yMax) * plotH;

  if (n === 1) {
    if (clamped[0] <= 0) return { strokePath: '', areaPath: '' };
    const x0 = fmtNum(xs[0]);
    const y0 = fmtNum(toY(clamped[0]));
    return {
      strokePath: `M ${x0} ${y0} L ${x0} ${y0}`,
      areaPath: '',
    };
  }

  // Secant slopes
  const d = new Array(n - 1).fill(0);
  const h = new Array(n - 1).fill(1);
  for (let i = 0; i < n - 1; i += 1) {
    h[i] = Math.max(1e-6, xs[i + 1] - xs[i]);
    d[i] = (clamped[i + 1] - clamped[i]) / h[i];
  }

  // Initial tangents (harmonic mean where monotonic, 0 at local extrema / flat transitions)
  const m = new Array(n).fill(0);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i += 1) {
    if (d[i - 1] * d[i] <= 0) {
      m[i] = 0;
    } else {
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }

  // Fritsch-Carlson monotonicity clamp
  for (let i = 0; i < n - 1; i += 1) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
    } else {
      const alpha = m[i] / d[i];
      const beta = m[i + 1] / d[i];
      if (alpha < 0) m[i] = 0;
      if (beta < 0) m[i + 1] = 0;
      const dist = Math.hypot(m[i] / d[i], m[i + 1] / d[i]);
      if (dist > 3) {
        const tau = 3 / dist;
        m[i] = tau * (m[i] / d[i]) * d[i];
        m[i + 1] = tau * (m[i + 1] / d[i]) * d[i];
      }
    }
  }

  // Partition into contiguous active runs (segments where either endpoint > 0)
  const runs = [];
  let i = 0;
  while (i < n - 1) {
    if (clamped[i] > 0 || clamped[i + 1] > 0) {
      const start = i;
      while (i < n - 1 && (clamped[i] > 0 || clamped[i + 1] > 0)) {
        i += 1;
      }
      runs.push([start, i]);
    } else {
      i += 1;
    }
  }

  const strokeParts = [];
  const areaParts = [];

  if (continuousStroke && runs.length > 0) {
    const fullCommands = [`M ${fmtNum(xs[0])} ${fmtNum(toY(clamped[0]))}`];
    for (let k = 0; k < n - 1; k += 1) {
      const x0 = xs[k];
      const x1 = xs[k + 1];
      const v0 = clamped[k];
      const v1 = clamped[k + 1];
      if (v0 === 0 && v1 === 0) {
        fullCommands.push(`L ${fmtNum(x1)} ${fmtNum(plotBottom)}`);
        continue;
      }
      const dx = x1 - x0;
      const lo = Math.min(v0, v1);
      const hi = Math.max(v0, v1);
      const cp1x = x0 + dx / 3;
      const cp2x = x1 - dx / 3;
      const cp1v = Math.max(lo, Math.min(hi, v0 + (m[k] * dx) / 3));
      const cp2v = Math.max(lo, Math.min(hi, v1 - (m[k + 1] * dx) / 3));
      fullCommands.push(
        `C ${fmtNum(cp1x)} ${fmtNum(toY(cp1v))} ${fmtNum(cp2x)} ${fmtNum(toY(cp2v))} ${fmtNum(x1)} ${fmtNum(toY(v1))}`,
      );
    }
    strokeParts.push(fullCommands.join(' '));
  }

  for (const [start, end] of runs) {
    const segCommands = [`M ${fmtNum(xs[start])} ${fmtNum(toY(clamped[start]))}`];
    for (let k = start; k < end; k += 1) {
      const x0 = xs[k];
      const x1 = xs[k + 1];
      const v0 = clamped[k];
      const v1 = clamped[k + 1];
      const dx = x1 - x0;
      const lo = Math.min(v0, v1);
      const hi = Math.max(v0, v1);

      const cp1x = x0 + dx / 3;
      const cp2x = x1 - dx / 3;
      const cp1v = Math.max(lo, Math.min(hi, v0 + (m[k] * dx) / 3));
      const cp2v = Math.max(lo, Math.min(hi, v1 - (m[k + 1] * dx) / 3));

      segCommands.push(
        `C ${fmtNum(cp1x)} ${fmtNum(toY(cp1v))} ${fmtNum(cp2x)} ${fmtNum(toY(cp2v))} ${fmtNum(x1)} ${fmtNum(toY(v1))}`,
      );
    }

    const curve = segCommands.join(' ');
    if (!continuousStroke) strokeParts.push(curve);
    areaParts.push(
      `${curve} L ${fmtNum(xs[end])} ${fmtNum(plotBottom)} L ${fmtNum(xs[start])} ${fmtNum(plotBottom)} Z`,
    );
  }

  return {
    strokePath: strokeParts.join(' '),
    areaPath: areaParts.join(' '),
  };
}

function allocateSegmentWidths(segments, totalWidth, gap = 3, minWidth = 10) {
  const active = segments.filter((s) => s.value > 0);
  if (active.length === 0) return [];
  const totalValue = active.reduce((acc, s) => acc + s.value, 0);
  if (totalValue <= 0) return [];

  const avail = Math.max(0, totalWidth - gap * (active.length - 1));
  const effMin = Math.min(minWidth, avail / active.length);
  const widths = active.map((s) => (s.value / totalValue) * avail);

  // Enforce visual minimum width while preserving exact total width
  for (let pass = 0; pass < active.length + 2; pass += 1) {
    let deficit = 0;
    const locked = new Array(active.length).fill(false);
    for (let i = 0; i < widths.length; i += 1) {
      if (widths[i] < effMin - 1e-6) {
        deficit += effMin - widths[i];
        widths[i] = effMin;
        locked[i] = true;
      } else if (widths[i] <= effMin + 1e-6) {
        locked[i] = true;
      }
    }
    if (deficit <= 1e-6) break;
    const headroom = widths.reduce((sum, w, i) => sum + (locked[i] ? 0 : w - effMin), 0);
    if (headroom <= 1e-6) break;
    for (let i = 0; i < widths.length; i += 1) {
      if (!locked[i]) {
        const share = (widths[i] - effMin) / headroom;
        widths[i] -= deficit * share;
      }
    }
  }

  let cursor = 0;
  return active.map((seg, idx) => {
    const w = idx === active.length - 1 ? Math.max(0, totalWidth - cursor) : widths[idx];
    const out = { ...seg, x: cursor, width: w };
    cursor += w + gap;
    return out;
  });
}

function buildMonthlyBreakdown(dailyRaw, costModel) {
  const byMonth = new Map();
  for (const entry of Array.isArray(dailyRaw) ? dailyRaw : []) {
    if (!entry || typeof entry.date !== 'string') continue;
    const ym = entry.date.slice(0, 7);
    const total = num(entry.total);
    if (!byMonth.has(ym)) {
      byMonth.set(ym, {
        ym,
        label: formatMonthYear(ym),
        total: 0,
        cost: 0,
        calls: 0,
        activeDays: 0,
        codex: 0,
        antigravity: 0,
        claude: 0,
      });
    }
    const bucket = byMonth.get(ym);
    const codexT = num(entry.codex);
    const agyT = num(entry.antigravity);
    const claudeT = num(entry.claude);
    bucket.total += total;
    bucket.calls += num(entry.calls);
    bucket.codex += codexT;
    bucket.antigravity += agyT;
    bucket.claude += claudeT;
    bucket.cost +=
      codexT * costModel.byProvider.codex.blendedPerToken +
      agyT * costModel.byProvider.antigravity.blendedPerToken +
      claudeT * costModel.byProvider.claude.blendedPerToken;
    if (total > 0) bucket.activeDays += 1;
  }

  const totalCostDenom = Math.max(1e-6, costModel.totalCost);
  return Array.from(byMonth.values())
    .filter((row) => row.total > 0)
    .map((row) => {
      let dominant = 'codex';
      let best = -1;
      for (const key of PROVIDER_KEYS) {
        if (row[key] > best) {
          best = row[key];
          dominant = key;
        }
      }
      return {
        ...row,
        dominant,
        sharePct: (row.cost / totalCostDenom) * 100,
      };
    })
    .sort((a, b) => b.cost - a.cost || b.total - a.total || b.ym.localeCompare(a.ym))
    .slice(0, 6);
}

function renderProviderIcon(providerKey, x, y, color, opacity = 1) {
  const opAttr = opacity < 1 ? ` opacity="${opacity}"` : '';
  if (providerKey === 'codex') {
    // 6-petal geometric rosette/knot centered at (7, 7) inside 14x14
    const petals = [];
    for (let deg = 0; deg < 360; deg += 60) {
      petals.push(
        `<path d="M 5.45 7.9 L 5.45 3.6 A 2.15 2.15 0 0 1 9.45 2.52" transform="rotate(${deg} 7 7)"/>`,
      );
    }
    return [
      `<g transform="translate(${fmtNum(x)}, ${fmtNum(y)})" fill="none" stroke="${color}" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"${opAttr}>`,
      ...petals.map((p) => `  ${p}`),
      '</g>',
    ].join('\n');
  }

  if (providerKey === 'antigravity') {
    // Sculpted minimalist Antigravity arch / A-chevron inside 14x14
    return [
      `<g transform="translate(${fmtNum(x)}, ${fmtNum(y)})"${opAttr}>`,
      `  <path d="M 2.1 11.75 C 3.85 6.45 5.25 1.95 7 1.95 C 8.75 1.95 10.15 6.45 11.9 11.75 C 12.05 12.22 11.42 12.55 10.85 11.92 C 9.6 10.55 8.5 8.85 7 8.85 C 5.5 8.85 4.4 10.55 3.15 11.92 C 2.58 12.55 1.95 12.22 2.1 11.75 Z" fill="${color}"/>`,
      '</g>',
    ].join('\n');
  }

  // Claude: crisp 8-ray starburst centered at (7, 7) inside 14x14
  const rays = [];
  for (let i = 0; i < 8; i += 1) {
    const angle = (i * Math.PI) / 4;
    const len = i % 2 === 0 ? 5.5 : 4.75;
    const x2 = 7 + Math.cos(angle) * len;
    const y2 = 7 + Math.sin(angle) * len;
    rays.push(`<line x1="7" y1="7" x2="${fmtNum(x2)}" y2="${fmtNum(y2)}"/>`);
  }
  return [
    `<g transform="translate(${fmtNum(x)}, ${fmtNum(y)})" stroke="${color}" stroke-width="1.45" stroke-linecap="round"${opAttr}>`,
    ...rays.map((r) => `  ${r}`),
    '</g>',
  ].join('\n');
}

function renderTabBar(items, rightX, y, h, theme) {
  // Renders a sleek T3-Code-style tab strip right-aligned at rightX
  const out = [];
  const gap = 4;
  const totalW = items.reduce((sum, it) => sum + it.w, 0) + gap * Math.max(0, items.length - 1);
  let cursor = rightX - totalW;
  for (const item of items) {
    if (item.divider) {
      out.push(
        `<line x1="${fmtNum(cursor + item.w / 2)}" y1="${fmtNum(y + 4)}" x2="${fmtNum(cursor + item.w / 2)}" y2="${fmtNum(y + h - 4)}" stroke="${theme.divider}" stroke-width="1"/>`,
      );
    } else if (item.active) {
      out.push(
        `<rect x="${fmtNum(cursor)}" y="${fmtNum(y)}" width="${fmtNum(item.w)}" height="${fmtNum(h)}" rx="6" fill="${theme.pillBg}" stroke="${theme.pillBorder}" stroke-width="1"/>`,
      );
      out.push(
        `<text x="${fmtNum(cursor + item.w / 2)}" y="${fmtNum(y + h / 2 + 4)}" text-anchor="middle" font-family="${SANS}" font-size="11.5" font-weight="600" fill="${theme.pillText}">${esc(item.label)}</text>`,
      );
    } else {
      out.push(
        `<text x="${fmtNum(cursor + item.w / 2)}" y="${fmtNum(y + h / 2 + 4)}" text-anchor="middle" font-family="${SANS}" font-size="11.5" font-weight="500" fill="${theme.muted}">${esc(item.label)}</text>`,
      );
    }
    cursor += item.w + gap;
  }
  return out.join('\n');
}

function renderSegmentedToggle(leftLabel, rightLabel, activeSide, rightX, y, h, theme) {
  const leftW = 54;
  const rightW = 42;
  const pad = 2;
  const totalW = leftW + rightW + pad * 2;
  const x = rightX - totalW;
  const activeX = activeSide === 'left' ? x + pad : x + pad + leftW;
  const activeW = activeSide === 'left' ? leftW : rightW;
  return [
    `<rect x="${fmtNum(x)}" y="${fmtNum(y)}" width="${fmtNum(totalW)}" height="${fmtNum(h)}" rx="7" fill="${theme.gridline}" stroke="${theme.divider}" stroke-width="1"/>`,
    `<rect x="${fmtNum(activeX)}" y="${fmtNum(y + pad)}" width="${fmtNum(activeW)}" height="${fmtNum(h - pad * 2)}" rx="5" fill="${theme.pillBg}" stroke="${theme.pillBorder}" stroke-width="1"/>`,
    `<text x="${fmtNum(x + pad + leftW / 2)}" y="${fmtNum(y + h / 2 + 4)}" text-anchor="middle" font-family="${SANS}" font-size="11.5" font-weight="${activeSide === 'left' ? '600' : '500'}" fill="${activeSide === 'left' ? theme.pillText : theme.muted}">${esc(leftLabel)}</text>`,
    `<text x="${fmtNum(x + pad + leftW + rightW / 2)}" y="${fmtNum(y + h / 2 + 4)}" text-anchor="middle" font-family="${SANS}" font-size="11.5" font-weight="${activeSide === 'right' ? '600' : '500'}" fill="${activeSide === 'right' ? theme.pillText : theme.muted}">${esc(rightLabel)}</text>`,
  ].join('\n');
}

function renderSvg(ledger, theme) {
  const totals = ledger.totals || {};
  const providersMap = ledger.providers || {};
  const totalTokens = num(totals.totalTokens);
  const inputCached = num(totals.inputCached);
  const inputUncached = num(totals.inputUncached);
  const outputTokens = num(totals.outputTokens);
  const cacheHitRatePct = num(totals.cacheHitRatePct);
  const sessions = num(totals.sessions);
  const activeDays = num(totals.activeDays);
  const longestStreakDays = num(totals.longestStreakDays);

  const costModel = computeProviderCosts(ledger);
  const continuousDaily = buildContinuousDaily(ledger.daily);
  const firstIso = continuousDaily[0].date;
  const lastIso = continuousDaily[continuousDaily.length - 1].date;
  const midIso = continuousDaily[Math.floor((continuousDaily.length - 1) / 2)].date;
  const dateRangeLabel = formatDateRange(firstIso, lastIso);

  // Per-day cost per provider using each provider's exact blended rate
  const dailyCosts = continuousDaily.map((d) => {
    const codex = d.codex * costModel.byProvider.codex.blendedPerToken;
    const antigravity = d.antigravity * costModel.byProvider.antigravity.blendedPerToken;
    const claude = d.claude * costModel.byProvider.claude.blendedPerToken;
    return { date: d.date, codex, antigravity, claude, total: codex + antigravity + claude };
  });

  let peakCostDay = dailyCosts[0] || { date: lastIso, total: 0 };
  for (const dc of dailyCosts) {
    if (dc.total > peakCostDay.total) peakCostDay = dc;
  }

  // Sorted providers (descending by estimated cost)
  const providerRows = PROVIDER_KEYS.map((key) => {
    const raw = providersMap[key] || {};
    const tokens = num(raw.totalTokens);
    const pCost = costModel.byProvider[key].cost;
    return {
      key,
      label: raw.label || key[0].toUpperCase() + key.slice(1),
      totalTokens: tokens,
      cost: pCost,
      costSharePct: costModel.totalCost > 0 ? (pCost / costModel.totalCost) * 100 : 0,
      sessions: num(raw.sessions),
      color: theme.providers[key].color,
      fillOpacity: theme.providers[key].fillOpacity,
    };
  }).sort((a, b) => b.cost - a.cost || b.totalTokens - a.totalTokens);

  // Monthly breakdown (sorted by estimated cost)
  const monthlyRows = buildMonthlyBreakdown(ledger.daily, costModel);
  const maxMonthCost = Math.max(1e-6, ...monthlyRows.map((r) => r.cost));

  // Vertical layout coordinates (exact 900 x 720 for 6 rows)
  const headerH = 42;
  const plotX = 398;
  const plotRight = RIGHT_X;
  const plotW = plotRight - plotX; // 474
  const plotY = 84;
  const plotBottom = 228;
  const plotH = plotBottom - plotY; // 144

  const divider1Y = 262;
  const totalsTitleY = 284;
  const totalsLabelY = 306;
  const totalsValueY = 327;

  const divider2Y = 344;
  const barsTitleY = 366;
  const barsY = 378;
  const barH = 8;
  const legendRow1Y = 404;
  const legendRow2Y = 422;

  const divider3Y = 438;
  const breakdownTitleY = 461;
  const colHeaderY = 484;
  const tableHeaderRuleY = 493;
  const rowH = 32;
  const tableBottomY = tableHeaderRuleY + Math.max(1, monthlyRows.length) * rowH;
  const footerDividerY = tableBottomY + 4;
  const footerTextY = tableBottomY + 23;
  const height = tableBottomY + 35; // 720 when 6 rows

  // Chart math (Daily cost per provider)
  const dayCount = dailyCosts.length;
  const xs = dailyCosts.map((_, idx) =>
    dayCount > 1 ? plotX + (idx / (dayCount - 1)) * plotW : plotX + plotW / 2,
  );
  let maxDailyProviderCost = 0;
  for (const day of dailyCosts) {
    for (const key of PROVIDER_KEYS) {
      if (day[key] > maxDailyProviderCost) maxDailyProviderCost = day[key];
    }
  }
  const { yMax, ticks } = computeNiceYAxis(maxDailyProviderCost);

  // Draw order: Codex first, then Claude, then Antigravity so accent spikes stay crisp
  const chartOrder = ['codex', 'claude', 'antigravity'];
  const seriesPaths = chartOrder.map((key) => {
    const vals = dailyCosts.map((d) => d[key]);
    const { strokePath, areaPath } = buildMonotoneSplinePaths(
      xs,
      vals,
      yMax,
      plotBottom,
      plotH,
      key === 'codex',
    );
    return {
      key,
      color: theme.providers[key].color,
      fillOpacity: theme.providers[key].fillOpacity,
      strokePath,
      areaPath,
    };
  });

  // Totals strip data (5 columns matching T3 Code 1:1)
  const totalMetrics = [
    { label: 'Processed tokens', value: formatTokens(totalTokens) },
    { label: 'Cached input', value: formatTokens(inputCached) },
    { label: 'Uncached input', value: formatTokens(inputUncached) },
    { label: 'Output', value: formatTokens(outputTokens) },
    { label: 'Cache savings', value: formatUsd(costModel.totalSavings) },
  ];

  // Segmented bars (two 406px columns: x=28..434 and x=466..872)
  const colW = 406;
  const leftBarX = PAD_X;
  const rightBarX = RIGHT_X - colW; // 466

  const typeSegments = allocateSegmentWidths(
    [
      { label: 'Input', value: costModel.costInput, color: theme.segments[1] },
      { label: 'Cache read', value: costModel.costCacheRead, color: theme.segments[0] },
      { label: 'Cache write', value: costModel.costCacheWrite, color: theme.segments[2] },
      { label: 'Output', value: costModel.costOutput, color: theme.segments[3] },
    ],
    colW,
    3,
    12,
  );

  const outputSegments = allocateSegmentWidths(
    [
      { label: 'Response', value: costModel.costResponse, color: theme.segments[1] },
      { label: 'Thinking', value: costModel.costThinking, color: theme.segments[3] },
    ],
    colW,
    3,
    10,
  );

  const typeLegendItems = [
    { label: 'Input', value: formatUsd(costModel.costInput), color: theme.segments[1], x: leftBarX, y: legendRow1Y },
    { label: 'Cache read', value: formatUsd(costModel.costCacheRead), color: theme.segments[0], x: leftBarX + 188, y: legendRow1Y },
    { label: 'Cache write', value: formatUsd(costModel.costCacheWrite), color: theme.segments[2], x: leftBarX, y: legendRow2Y },
    { label: 'Output', value: formatUsd(costModel.costOutput), color: theme.segments[3], x: leftBarX + 188, y: legendRow2Y },
  ];

  const outputLegendItems = [
    { label: 'Response', value: formatUsd(costModel.costResponse), color: theme.segments[1], x: rightBarX, y: legendRow1Y },
    { label: 'Thinking', value: formatUsd(costModel.costThinking), color: theme.segments[3], x: rightBarX + 196, y: legendRow1Y },
  ];

  const updatedLabel = ledger.updatedAt ? formatDateFull(ledger.updatedAt) : formatDateFull(lastIso);
  const ariaLabel = `AI usage dashboard across all providers: ${formatUsd(costModel.totalCost)} API estimate, ${formatTokens(totalTokens)} tokens across ${formatInt(sessions)} sessions (${dateRangeLabel})`;

  const lines = [];
  lines.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}" role="img" aria-label="${esc(ariaLabel)}">`,
  );
  lines.push(`  <title>${esc(ariaLabel)}</title>`);
  lines.push(
    `  <desc>${esc(`Estimated API cost ${formatUsd(costModel.totalCost)} across ${formatTokens(totalTokens)} tokens, ${formatUsd(costModel.totalSavings)} cache savings, ${formatInt(activeDays)} active days.`)}</desc>`,
  );

  // Defs: card clip, plot clip, provider area gradients
  lines.push('  <defs>');
  lines.push(
    `    <clipPath id="card-clip"><rect x="0.5" y="0.5" width="${WIDTH - 1}" height="${height - 1}" rx="12"/></clipPath>`,
  );
  lines.push(
    `    <clipPath id="plot-clip"><rect x="${plotX - 1}" y="${plotY - 2}" width="${plotW + 2}" height="${plotH + 3}"/></clipPath>`,
  );
  for (const s of seriesPaths) {
    lines.push(`    <linearGradient id="grad-${s.key}" x1="0" y1="0" x2="0" y2="1">`);
    lines.push(
      `      <stop offset="0%" stop-color="${s.color}" stop-opacity="${fmtNum(s.fillOpacity, 3)}"/>`,
    );
    lines.push(
      `      <stop offset="70%" stop-color="${s.color}" stop-opacity="${fmtNum(s.fillOpacity * 0.25, 3)}"/>`,
    );
    lines.push(`      <stop offset="100%" stop-color="${s.color}" stop-opacity="0"/>`);
    lines.push('    </linearGradient>');
  }
  lines.push('  </defs>');

  // Outer card background
  lines.push(
    `  <rect x="0.5" y="0.5" width="${WIDTH - 1}" height="${height - 1}" rx="12" fill="${theme.bg}" stroke="${theme.border}" stroke-width="1"/>`,
  );

  lines.push('  <g clip-path="url(#card-clip)">');

  // 1. Top Header Strip (T3 Code breadcrumb + timeframe & Cost/Tokens tabs)
  lines.push(
    `    <text x="${PAD_X}" y="25" font-family="${SANS}" font-size="12.5" font-weight="500" fill="${theme.muted}">Usage<tspan fill="${theme.mutedSoft}" dx="6">/</tspan><tspan fill="${theme.text}" font-weight="600" dx="6">All providers</tspan></text>`,
  );
  const topTabs = renderTabBar(
    [
      { label: '30 days', w: 54, active: false },
      { label: '60 days', w: 54, active: false },
      { label: '90 days', w: 54, active: false },
      { label: 'Lifetime', w: 60, active: true },
      { divider: true, w: 10 },
      { label: 'Cost', w: 46, active: true },
      { label: 'Tokens', w: 52, active: false },
    ],
    RIGHT_X,
    10,
    22,
    theme,
  );
  lines.push(
    topTabs
      .split('\n')
      .map((line) => `    ${line}`)
      .join('\n'),
  );
  lines.push(
    `    <line x1="1" y1="${headerH}" x2="${WIDTH - 1}" y2="${headerH}" stroke="${theme.divider}" stroke-width="1"/>`,
  );

  // 2. Hero Left Column (x=28..308)
  lines.push(
    `    <text x="${PAD_X}" y="86" font-family="${SANS}" font-size="34" font-weight="700" letter-spacing="-0.03em" fill="${theme.text}">${esc(formatUsd(costModel.totalCost))}</text>`,
  );
  lines.push(
    `    <text x="${PAD_X}" y="106" font-family="${SANS}" font-size="11.5" fill="${theme.muted}">${esc(`${formatInt(sessions)} sessions · API estimate · ${formatTokens(totalTokens)} tokens`)}</text>`,
  );

  const providerStartY = 138;
  const providerStepY = 42;
  const heroRightX = 310;
  providerRows.forEach((p, idx) => {
    const rowY = providerStartY + idx * providerStepY;
    const sessionWord = p.sessions === 1 ? 'session' : 'sessions';
    lines.push(
      `    <circle cx="${PAD_X + 3.5}" cy="${rowY - 4}" r="3.5" fill="${p.color}"/>`,
    );
    lines.push(
      renderProviderIcon(p.key, PAD_X + 14, rowY - 11, theme.text, 0.85)
        .split('\n')
        .map((line) => `    ${line}`)
        .join('\n'),
    );
    lines.push(
      `    <text x="${PAD_X + 34}" y="${rowY}" font-family="${SANS}" font-size="12.5" font-weight="600" fill="${theme.text}">${esc(p.label)}<tspan font-size="11.5" font-weight="400" fill="${theme.muted}" dx="6">${esc(`${formatInt(p.sessions)} ${sessionWord}`)}</tspan></text>`,
    );
    lines.push(
      `    <text x="${heroRightX}" y="${rowY}" text-anchor="end" font-family="${MONO}" font-size="12.5" font-weight="600" fill="${theme.text}">${esc(formatUsd(p.cost))}</text>`,
    );
    lines.push(
      `    <text x="${PAD_X}" y="${rowY + 15}" font-family="${SANS}" font-size="11" fill="${theme.muted}">${esc(`${formatPct(p.costSharePct)} of cost · ${formatTokens(p.totalTokens)} tokens`)}</text>`,
    );
  });

  // 2b. Daily Cost Chart (Right Column: x=338..872)
  lines.push(
    `    <text x="338" y="68" font-family="${SANS}" font-size="12.5" font-weight="600" fill="${theme.text}">Daily cost</text>`,
  );
  lines.push(
    `    <text x="${RIGHT_X}" y="68" text-anchor="end" font-family="${MONO}" font-size="11" fill="${theme.muted}">${esc(`Peak ${formatUsd(peakCostDay.total)} · ${formatMonthDay(peakCostDay.date)}`)}</text>`,
  );

  // Horizontal gridlines & Y-axis tick labels
  for (const tick of ticks) {
    const ty = plotBottom - (tick / yMax) * plotH;
    const isBase = tick === 0;
    lines.push(
      `    <line x1="${plotX}" y1="${fmtNum(ty)}" x2="${plotRight}" y2="${fmtNum(ty)}" stroke="${isBase ? theme.axisLine : theme.gridline}" stroke-width="1"/>`,
    );
    lines.push(
      `    <text x="${plotX - 8}" y="${fmtNum(ty + 3.5)}" text-anchor="end" font-family="${MONO}" font-size="9.5" fill="${theme.mutedSoft}">${esc(formatUsdAxisTick(tick))}</text>`,
    );
  }

  // Area fills first, then crisp strokes on top
  lines.push('    <g clip-path="url(#plot-clip)">');
  for (const s of seriesPaths) {
    if (s.areaPath) {
      lines.push(`      <path d="${s.areaPath}" fill="url(#grad-${s.key})"/>`);
    }
  }
  for (const s of seriesPaths) {
    if (s.strokePath) {
      lines.push(
        `      <path d="${s.strokePath}" fill="none" stroke="${s.color}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>`,
      );
    }
  }
  lines.push('    </g>');

  // X-axis labels (uppercase)
  const xAxisY = plotBottom + 18;
  lines.push(
    `    <text x="${plotX}" y="${xAxisY}" text-anchor="start" font-family="${MONO}" font-size="10" fill="${theme.mutedSoft}">${esc(formatAxisDate(firstIso))}</text>`,
  );
  lines.push(
    `    <text x="${fmtNum(plotX + plotW / 2)}" y="${xAxisY}" text-anchor="middle" font-family="${MONO}" font-size="10" fill="${theme.mutedSoft}">${esc(formatAxisDate(midIso))}</text>`,
  );
  lines.push(
    `    <text x="${plotRight}" y="${xAxisY}" text-anchor="end" font-family="${MONO}" font-size="10" fill="${theme.mutedSoft}">${esc(formatAxisDate(lastIso))}</text>`,
  );

  // 3. Totals Strip
  lines.push(
    `    <line x1="${PAD_X}" y1="${divider1Y}" x2="${RIGHT_X}" y2="${divider1Y}" stroke="${theme.divider}" stroke-width="1"/>`,
  );
  lines.push(
    `    <text x="${PAD_X}" y="${totalsTitleY}" font-family="${SANS}" font-size="12.5" font-weight="600" fill="${theme.text}">Totals</text>`,
  );
  const metricStep = CONTENT_W / totalMetrics.length;
  totalMetrics.forEach((metric, idx) => {
    const mx = PAD_X + idx * metricStep;
    lines.push(
      `    <text x="${fmtNum(mx)}" y="${totalsLabelY}" font-family="${SANS}" font-size="11" fill="${theme.muted}">${esc(metric.label)}</text>`,
    );
    lines.push(
      `    <text x="${fmtNum(mx)}" y="${totalsValueY}" font-family="${SANS}" font-size="15.5" font-weight="600" letter-spacing="-0.01em" fill="${theme.text}">${esc(metric.value)}</text>`,
    );
  });

  // 4. Two-Column Segmented Pill Bars
  lines.push(
    `    <line x1="${PAD_X}" y1="${divider2Y}" x2="${RIGHT_X}" y2="${divider2Y}" stroke="${theme.divider}" stroke-width="1"/>`,
  );

  // Left: Cost by type
  lines.push(
    `    <text x="${leftBarX}" y="${barsTitleY}" font-family="${SANS}" font-size="12.5" font-weight="600" fill="${theme.text}">Cost by type</text>`,
  );
  lines.push(
    `    <text x="${leftBarX + colW}" y="${barsTitleY}" text-anchor="end" font-family="${SANS}" font-size="11.5" fill="${theme.muted}">${esc(`${formatPct(cacheHitRatePct)} cached`)}</text>`,
  );
  for (const seg of typeSegments) {
    lines.push(
      `    <rect x="${fmtNum(leftBarX + seg.x)}" y="${barsY}" width="${fmtNum(seg.width)}" height="${barH}" rx="4" fill="${seg.color}"/>`,
    );
  }
  for (const item of typeLegendItems) {
    lines.push(
      `    <rect x="${fmtNum(item.x)}" y="${fmtNum(item.y - 7.5)}" width="7" height="7" rx="1.5" fill="${item.color}"/>`,
    );
    lines.push(
      `    <text x="${fmtNum(item.x + 12)}" y="${item.y}" font-family="${SANS}" font-size="11" fill="${theme.muted}">${esc(item.label)}<tspan font-family="${MONO}" font-weight="500" fill="${theme.text}" dx="6">${esc(item.value)}</tspan></text>`,
    );
  }

  // Right: Output cost
  lines.push(
    `    <text x="${rightBarX}" y="${barsTitleY}" font-family="${SANS}" font-size="12.5" font-weight="600" fill="${theme.text}">Output cost</text>`,
  );
  lines.push(
    `    <text x="${RIGHT_X}" y="${barsTitleY}" text-anchor="end" font-family="${SANS}" font-size="11.5" fill="${theme.muted}">${esc(`Output ${formatUsd(costModel.costOutput)}`)}</text>`,
  );
  for (const seg of outputSegments) {
    lines.push(
      `    <rect x="${fmtNum(rightBarX + seg.x)}" y="${barsY}" width="${fmtNum(seg.width)}" height="${barH}" rx="4" fill="${seg.color}"/>`,
    );
  }
  for (const item of outputLegendItems) {
    lines.push(
      `    <rect x="${fmtNum(item.x)}" y="${fmtNum(item.y - 7.5)}" width="7" height="7" rx="1.5" fill="${item.color}"/>`,
    );
    lines.push(
      `    <text x="${fmtNum(item.x + 12)}" y="${item.y}" font-family="${SANS}" font-size="11" fill="${theme.muted}">${esc(item.label)}<tspan font-family="${MONO}" font-weight="500" fill="${theme.text}" dx="6">${esc(item.value)}</tspan></text>`,
    );
  }
  lines.push(
    `    <text x="${rightBarX}" y="${legendRow2Y}" font-family="${SANS}" font-size="11" fill="${theme.muted}">Active days<tspan font-family="${MONO}" font-weight="500" fill="${theme.text}" dx="6">${esc(`${formatInt(activeDays)}d`)}</tspan></text>`,
  );
  lines.push(
    `    <text x="${rightBarX + 196}" y="${legendRow2Y}" font-family="${SANS}" font-size="11" fill="${theme.muted}">Best streak<tspan font-family="${MONO}" font-weight="500" fill="${theme.text}" dx="6">${esc(`${formatInt(longestStreakDays)}d`)}</tspan></text>`,
  );

  // 5. Breakdown Table
  lines.push(
    `    <line x1="${PAD_X}" y1="${divider3Y}" x2="${RIGHT_X}" y2="${divider3Y}" stroke="${theme.divider}" stroke-width="1"/>`,
  );
  lines.push(
    `    <text x="${PAD_X}" y="${breakdownTitleY}" font-family="${SANS}" font-size="12.5" font-weight="600" fill="${theme.text}">Breakdown</text>`,
  );
  lines.push(
    renderSegmentedToggle('Month', 'Day', 'left', RIGHT_X, breakdownTitleY - 16, 24, theme)
      .split('\n')
      .map((line) => `    ${line}`)
      .join('\n'),
  );

  // Table Column Headers (# | Month | Cost | Share | Tokens)
  lines.push(
    `    <text x="${PAD_X}" y="${colHeaderY}" font-family="${SANS}" font-size="11" fill="${theme.muted}">#</text>`,
  );
  lines.push(
    `    <text x="58" y="${colHeaderY}" font-family="${SANS}" font-size="11" fill="${theme.muted}">Month</text>`,
  );
  lines.push(
    `    <text x="698" y="${colHeaderY}" text-anchor="end" font-family="${SANS}" font-size="11" fill="${theme.muted}">Cost</text>`,
  );
  lines.push(
    `    <text x="784" y="${colHeaderY}" text-anchor="end" font-family="${SANS}" font-size="11" fill="${theme.muted}">Share</text>`,
  );
  lines.push(
    `    <text x="${RIGHT_X}" y="${colHeaderY}" text-anchor="end" font-family="${SANS}" font-size="11" fill="${theme.muted}">Tokens</text>`,
  );
  lines.push(
    `    <line x1="${PAD_X}" y1="${tableHeaderRuleY}" x2="${RIGHT_X}" y2="${tableHeaderRuleY}" stroke="${theme.divider}" stroke-width="1"/>`,
  );

  monthlyRows.forEach((row, idx) => {
    const yTop = tableHeaderRuleY + idx * rowH;
    const yBottom = yTop + rowH;
    const textY = yTop + 17.5;
    const barW = Math.max(4, (row.cost / maxMonthCost) * 220);
    const domColor = theme.providers[row.dominant]?.color || theme.text;

    lines.push(
      `    <text x="${PAD_X}" y="${fmtNum(textY)}" font-family="${MONO}" font-size="11.5" fill="${theme.mutedSoft}">${idx + 1}</text>`,
    );
    lines.push(
      renderProviderIcon(row.dominant, 58, textY - 11, domColor, 0.95)
        .split('\n')
        .map((line) => `    ${line}`)
        .join('\n'),
    );
    lines.push(
      `    <text x="80" y="${fmtNum(textY)}" font-family="${SANS}" font-size="12.5" font-weight="500" fill="${theme.text}">${esc(row.label)}<tspan font-size="11" font-weight="400" fill="${theme.mutedSoft}" dx="8">${esc(`${row.activeDays}d`)}</tspan></text>`,
    );
    lines.push(
      `    <rect x="58" y="${fmtNum(textY + 6.5)}" width="${fmtNum(barW, 1)}" height="2" rx="1" fill="${theme.underline}"/>`,
    );
    lines.push(
      `    <text x="698" y="${fmtNum(textY)}" text-anchor="end" font-family="${MONO}" font-size="12" font-weight="600" fill="${theme.text}">${esc(formatUsd(row.cost))}</text>`,
    );
    lines.push(
      `    <text x="784" y="${fmtNum(textY)}" text-anchor="end" font-family="${MONO}" font-size="12" fill="${theme.muted}">${esc(formatPct(row.sharePct))}</text>`,
    );
    lines.push(
      `    <text x="${RIGHT_X}" y="${fmtNum(textY)}" text-anchor="end" font-family="${MONO}" font-size="12" fill="${theme.muted}">${esc(formatTokens(row.total))}</text>`,
    );

    if (idx < monthlyRows.length - 1) {
      lines.push(
        `    <line x1="${PAD_X}" y1="${yBottom}" x2="${RIGHT_X}" y2="${yBottom}" stroke="${theme.divider}" stroke-width="1"/>`,
      );
    }
  });

  // 6. Footer
  lines.push(
    `    <line x1="1" y1="${footerDividerY}" x2="${WIDTH - 1}" y2="${footerDividerY}" stroke="${theme.divider}" stroke-width="1"/>`,
  );
  lines.push(
    `    <text x="${PAD_X}" y="${footerTextY}" font-family="${SANS}" font-size="10.5" fill="${theme.mutedSoft}">${esc(`API estimate from public list rates · Local telemetry · Updated ${updatedLabel}`)}</text>`,
  );
  lines.push(
    `    <text x="${RIGHT_X}" y="${footerTextY}" text-anchor="end" font-family="${MONO}" font-size="10.5" fill="${theme.mutedSoft}">tokenheat</text>`,
  );

  lines.push('  </g>');
  lines.push('</svg>');

  return { svg: lines.join('\n') + '\n', width: WIDTH, height };
}

function formatProviderList(providersMap) {
  const names = README_PROVIDER_ORDER.map((key) => {
    const p = providersMap?.[key];
    return p?.label || key[0].toUpperCase() + key.slice(1);
  });
  if (names.length <= 1) return names[0] || 'AI providers';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

function renderReadmeBlock(ledger) {
  const totals = ledger.totals || {};
  const costModel = computeProviderCosts(ledger);
  const continuousDaily = buildContinuousDaily(ledger.daily);
  const span = formatReadmeSpan(
    continuousDaily[0].date,
    continuousDaily[continuousDaily.length - 1].date,
  );
  const totalLabel = formatTokens(totals.totalTokens);
  const costLabel = formatUsd(costModel.totalCost);
  const activeDays = formatInt(totals.activeDays);
  const providerList = formatProviderList(ledger.providers);
  const alt = `AI coding usage dashboard across ${providerList}: ${costLabel} API estimate, ${totalLabel} tokens over ${activeDays} active days (${span})`;

  return [
    `<a href="${SITE_URL}">`,
    '  <picture>',
    '    <source media="(prefers-color-scheme: dark)" srcset="assets/ai-usage-dark.svg">',
    '    <source media="(prefers-color-scheme: light)" srcset="assets/ai-usage-light.svg">',
    `    <img src="assets/ai-usage-light.svg" alt="${esc(alt)}" width="100%">`,
    '  </picture>',
    '</a>',
    '',
    `<sub>${esc(costLabel)} API estimate · ${esc(totalLabel)} tokens across ${esc(providerList)} (${esc(span)}) · <a href="${SITE_URL}">interactive Cost &amp; Tokens breakdown on sunnybharne.com</a> · Generated with <a href="${TOKENHEAT_URL}">tokenheat</a></sub>`,
  ].join('\n');
}

async function updateReadme(ledger) {
  const START = '<!-- TOKENHEAT:START -->';
  const END = '<!-- TOKENHEAT:END -->';
  const current = await fs.readFile(README_PATH, 'utf8');
  const startIdx = current.indexOf(START);
  const endIdx = current.indexOf(END);
  if (startIdx < 0 || endIdx < 0 || endIdx < startIdx) {
    throw new Error('README.md is missing <!-- TOKENHEAT:START --> / <!-- TOKENHEAT:END --> markers');
  }
  const block = renderReadmeBlock(ledger);
  const next =
    current.slice(0, startIdx + START.length) + '\n' + block + '\n' + current.slice(endIdx);
  if (next !== current) {
    await fs.writeFile(README_PATH, next, 'utf8');
    console.log('[render-usage-svg] updated README.md');
  } else {
    console.log('[render-usage-svg] README.md already up to date');
  }
}

async function main() {
  const raw = await fs.readFile(LEDGER_PATH, 'utf8');
  const ledger = JSON.parse(raw);

  const dark = renderSvg(ledger, THEMES.dark);
  const light = renderSvg(ledger, THEMES.light);

  await fs.mkdir(path.dirname(DARK_SVG_PATH), { recursive: true });
  await Promise.all([
    fs.writeFile(DARK_SVG_PATH, dark.svg, 'utf8'),
    fs.writeFile(LIGHT_SVG_PATH, light.svg, 'utf8'),
  ]);
  console.log(
    `[render-usage-svg] wrote assets/ai-usage-dark.svg and assets/ai-usage-light.svg (${dark.width}x${dark.height})`,
  );

  await updateReadme(ledger);
}

main().catch((err) => {
  console.error('[render-usage-svg] failed:', err);
  process.exit(1);
});
