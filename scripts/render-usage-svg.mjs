#!/usr/bin/env node
// Renders GitHub-Camo-safe dark & light usage dashboard SVGs from data/t3-usage.json
// matching T3 Code's Usage dashboard 1:1, and updates README.md strictly inside
// <!-- TOKENHEAT:START --> ... <!-- TOKENHEAT:END -->.
// Zero external dependencies; pure static SVG (no <script>, no external URLs/fonts, no animations).

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const LEDGER_PATH = path.join(ROOT, 'data', 't3-usage.json');
const DARK_SVG_PATH = path.join(ROOT, 'assets', 'ai-usage-dark.svg');
const LIGHT_SVG_PATH = path.join(ROOT, 'assets', 'ai-usage-light.svg');
const README_PATH = path.join(ROOT, 'README.md');
const SITE_URL = 'https://www.sunnybharne.com/#ai-activity';

const WIDTH = 900;
const PAD_X = 28;
const CONTENT_W = WIDTH - PAD_X * 2; // 844
const RIGHT_X = WIDTH - PAD_X; // 872
const MS_PER_DAY = 86_400_000;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const PROVIDER_KEYS = ['codex', 'antigravity', 'claude'];
const README_PROVIDER_ORDER = ['codex', 'claude', 'antigravity'];

const SANS =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif";

export const THEMES = {
  dark: {
    id: 'dark',
    bg: '#000000',
    border: 'rgba(255,255,255,0.10)',
    divider: 'rgba(255,255,255,0.08)',
    rowDivider: 'rgba(255,255,255,0.05)',
    text: '#f5f5f5',
    muted: '#a1a1a1',
    slash: 'rgba(255,255,255,0.34)',
    trackBg: '#111113',
    pillBg: '#1f1f23',
    pillBorder: 'rgba(255,255,255,0.12)',
    pillText: '#f5f5f5',
    providers: {
      codex: { color: '#f5f5f5', fillOpacity: 0.12 },
      antigravity: { color: '#8c7bd1', fillOpacity: 0.12 },
      claude: { color: '#d97757', fillOpacity: 0.12 },
    },
    mono: {
      p30: '#4d4d4d',
      p34: '#575757',
      p44: '#707070',
      p60: '#999999',
      p66: '#a8a8a8',
      p72: '#b8b8b8',
      p100: '#f5f5f5',
    },
  },
  light: {
    id: 'light',
    bg: '#fcfcfc',
    border: '#e4e4e7',
    divider: '#e4e4e7',
    rowDivider: '#f0f0f2',
    text: '#18181b',
    muted: '#71717b',
    slash: '#a1a1aa',
    trackBg: '#f1f1f3',
    pillBg: '#ffffff',
    pillBorder: '#d4d4d8',
    pillText: '#18181b',
    providers: {
      codex: { color: '#18181b', fillOpacity: 0.12 },
      antigravity: { color: '#8c7bd1', fillOpacity: 0.12 },
      claude: { color: '#d97757', fillOpacity: 0.12 },
    },
    mono: {
      p30: '#b8b8bc',
      p34: '#adadb2',
      p44: '#97979d',
      p60: '#74747a',
      p66: '#66666d',
      p72: '#57575e',
      p100: '#18181b',
    },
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

function estimateSansWidth(text, fontSize = 12, isMedium = false) {
  const scale = isMedium ? 1.05 : 1.02;
  let units = 0;
  for (const ch of String(text || '')) {
    if (ch === ' ') units += 0.28;
    else if ('ilI.,:;·|!'.includes(ch)) units += 0.3;
    else if ('tfjr()[]'.includes(ch)) units += 0.38;
    else if ('mwMW'.includes(ch)) units += 0.84;
    else if (ch >= '0' && ch <= '9') units += 0.62;
    else if (ch === '$') units += 0.62;
    else if (ch >= 'A' && ch <= 'Z') units += 0.68;
    else units += 0.56;
  }
  return units * fontSize * scale;
}

// Matches T3 Code's compact token formatter (Ce): dynamic precision, strips trailing zeros
function formatTokens(raw) {
  const n = Math.max(0, num(raw));
  if (n < 1000) return Math.round(n).toLocaleString('en-US');
  const units = ['K', 'M', 'B', 'T'];
  let val = n;
  let unitIdx = -1;
  while (val >= 1000 && unitIdx < units.length - 1) {
    val /= 1000;
    unitIdx += 1;
  }
  if (val >= 999.5 && unitIdx < units.length - 1) {
    val /= 1000;
    unitIdx += 1;
  }
  const decimals = val >= 100 ? 0 : val >= 10 ? 1 : 2;
  const formatted = val
    .toFixed(decimals)
    .replace(/\.0+$/, '')
    .replace(/(\.\d*[1-9])0+$/, '$1');
  return `${formatted}${units[unitIdx]}`;
}

function formatInt(raw) {
  return Math.round(Math.max(0, num(raw))).toLocaleString('en-US');
}

function formatPct(raw) {
  const n = Math.max(0, num(raw));
  if (n > 0 && n < 0.1) return '<0.1%';
  if (n > 99.9 && n < 100) return '>99.9%';
  return `${n.toFixed(1)}%`;
}

function formatUsd(raw) {
  const n = Math.max(0, num(raw));
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatUsdAxisTick(raw) {
  const n = Math.max(0, num(raw));
  if (n === 0) return '0';
  return formatUsd(n);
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

function emptyDailyEntry(date) {
  return {
    date,
    total: 0,
    costUsd: 0,
    calls: 0,
    sessions: 0,
    codexCost: 0,
    antigravityCost: 0,
    claudeCost: 0,
    codexTokens: 0,
    antigravityTokens: 0,
    claudeTokens: 0,
  };
}

function buildContinuousDaily(dailyRaw) {
  const sorted = [...(Array.isArray(dailyRaw) ? dailyRaw : [])]
    .filter((entry) => entry && typeof entry.date === 'string')
    .sort((a, b) => a.date.localeCompare(b.date));

  if (sorted.length === 0) {
    return [emptyDailyEntry('2026-01-01')];
  }

  const byDate = new Map();
  for (const entry of sorted) {
    const key = entry.date.slice(0, 10);
    const provs = entry.providers || {};
    byDate.set(key, {
      date: key,
      total: num(entry.total),
      costUsd: num(entry.costUsd),
      calls: num(entry.calls),
      sessions: num(entry.sessions),
      codexCost: num(provs.codex?.costUsd),
      antigravityCost: num(provs.antigravity?.costUsd),
      claudeCost: num(provs.claude?.costUsd),
      codexTokens: num(provs.codex?.total),
      antigravityTokens: num(provs.antigravity?.total),
      claudeTokens: num(provs.claude?.total),
    });
  }

  const startNum = isoToDayNum(sorted[0].date);
  const endNum = isoToDayNum(sorted[sorted.length - 1].date);
  const out = [];
  for (let d = startNum; d <= endNum; d += 1) {
    const iso = dayNumToIso(d);
    out.push(byDate.get(iso) || emptyDailyEntry(iso));
  }
  return out;
}

// Exact T3 Code Y-axis scale algorithm (Ln): 4 target intervals -> 5 crisp ticks including 0
function computeNiceYAxis(maxValue, targetIntervals = 4, minStep = 0.01) {
  const safeMax = Math.max(0, num(maxValue));
  if (safeMax <= 0) {
    return { yMax: 4, ticks: [0, 1, 2, 3, 4] };
  }
  const rawStep = safeMax / targetIntervals;
  const mag = 10 ** Math.floor(Math.log10(rawStep));
  const norm = rawStep / mag;
  const step = Math.max((norm > 5 ? 10 : norm > 2 ? 5 : norm > 1 ? 2 : 1) * mag, minStep);
  const yMax = Math.ceil(safeMax / step) * step;
  const ticks = [];
  for (let t = 0; t <= yMax + step * 1e-6; t += step) {
    ticks.push(Math.round(t * 100) / 100);
  }
  return { yMax, ticks };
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

  const d = new Array(n - 1).fill(0);
  const h = new Array(n - 1).fill(1);
  for (let i = 0; i < n - 1; i += 1) {
    h[i] = Math.max(1e-6, xs[i + 1] - xs[i]);
    d[i] = (clamped[i + 1] - clamped[i]) / h[i];
  }

  const m = new Array(n).fill(0);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i += 1) {
    if (d[i - 1] * d[i] <= 0) {
      m[i] = 0;
    } else {
      m[i] = (d[i - 1] + d[i]) / 2;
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

function allocateSegmentWidths(segments, totalWidth, gap = 2, minWidth = 6) {
  const active = segments.filter((s) => s.value > 0);
  if (active.length === 0) return [];
  const totalValue = active.reduce((acc, s) => acc + s.value, 0);
  if (totalValue <= 0) return [];

  const avail = Math.max(0, totalWidth - gap * (active.length - 1));
  const effMin = Math.min(minWidth, avail / active.length);
  const widths = active.map((s) => (s.value / totalValue) * avail);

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

// Asymmetric rounded rectangle path for T3 Code's pill-ended segmented bars
// (rounded-xs inner corners, rounded-l-full / rounded-r-full outer ends)
function roundedRectPath(x, y, w, h, tl, tr, br, bl) {
  const maxR = Math.min(w / 2, h / 2);
  const rTL = Math.min(tl, maxR);
  const rTR = Math.min(tr, maxR);
  const rBR = Math.min(br, maxR);
  const rBL = Math.min(bl, maxR);
  return [
    `M ${fmtNum(x + rTL)} ${fmtNum(y)}`,
    `H ${fmtNum(x + w - rTR)}`,
    rTR > 0 ? `A ${fmtNum(rTR)} ${fmtNum(rTR)} 0 0 1 ${fmtNum(x + w)} ${fmtNum(y + rTR)}` : '',
    `V ${fmtNum(y + h - rBR)}`,
    rBR > 0 ? `A ${fmtNum(rBR)} ${fmtNum(rBR)} 0 0 1 ${fmtNum(x + w - rBR)} ${fmtNum(y + h)}` : '',
    `H ${fmtNum(x + rBL)}`,
    rBL > 0 ? `A ${fmtNum(rBL)} ${fmtNum(rBL)} 0 0 1 ${fmtNum(x)} ${fmtNum(y + h - rBL)}` : '',
    `V ${fmtNum(y + rTL)}`,
    rTL > 0 ? `A ${fmtNum(rTL)} ${fmtNum(rTL)} 0 0 1 ${fmtNum(x + rTL)} ${fmtNum(y)}` : '',
    'Z',
  ]
    .filter(Boolean)
    .join(' ');
}

function renderSegmentedBar(segments, startX, y, height) {
  const out = [];
  const count = segments.length;
  const outerR = height / 2;
  const innerR = 1.5;
  segments.forEach((seg, idx) => {
    const isFirst = idx === 0;
    const isLast = idx === count - 1;
    const tl = isFirst ? outerR : innerR;
    const bl = isFirst ? outerR : innerR;
    const tr = isLast ? outerR : innerR;
    const br = isLast ? outerR : innerR;
    const d = roundedRectPath(startX + seg.x, y, seg.width, height, tl, tr, br, bl);
    out.push(`<path d="${d}" fill="${seg.color}"/>`);
  });
  return out;
}

function layoutFlexLegend(items, startX, startY, maxWidth, rowStepY = 17, gapX = 16) {
  const placed = [];
  let cursorX = 0;
  let row = 0;
  const safeMaxW = maxWidth - 8;

  for (const item of items) {
    const labelW = estimateSansWidth(item.label, 11.5, false);
    const valW = estimateSansWidth(item.valueText, 11.5, true);
    const itemW = 8 + 6 + labelW + 5 + valW;

    if (cursorX > 0 && cursorX + itemW > safeMaxW) {
      cursorX = 0;
      row += 1;
    }

    placed.push({
      ...item,
      x: startX + cursorX,
      y: startY + row * rowStepY,
    });
    cursorX += itemW + gapX;
  }

  return placed;
}

function buildMonthlyBreakdown(dailyRaw, totalCostUsd) {
  const byMonth = new Map();
  for (const entry of Array.isArray(dailyRaw) ? dailyRaw : []) {
    if (!entry || typeof entry.date !== 'string') continue;
    const ym = entry.date.slice(0, 7);
    const total = num(entry.total);
    const cost = num(entry.costUsd);
    if (!byMonth.has(ym)) {
      byMonth.set(ym, {
        ym,
        label: formatMonthYear(ym),
        total: 0,
        cost: 0,
        calls: 0,
        activeDays: 0,
        providerCost: { codex: 0, antigravity: 0, claude: 0 },
        providerTokens: { codex: 0, antigravity: 0, claude: 0 },
      });
    }
    const bucket = byMonth.get(ym);
    const provs = entry.providers || {};
    bucket.total += total;
    bucket.cost += cost;
    bucket.calls += num(entry.calls);
    for (const key of PROVIDER_KEYS) {
      bucket.providerCost[key] += num(provs[key]?.costUsd);
      bucket.providerTokens[key] += num(provs[key]?.total);
    }
    if (total > 0 || cost > 0) bucket.activeDays += 1;
  }

  const totalCostDenom = Math.max(1e-6, num(totalCostUsd));
  return Array.from(byMonth.values())
    .filter((row) => row.total > 0 || row.cost > 0)
    .map((row) => {
      let dominant = 'codex';
      let bestCost = -1;
      let bestTokens = -1;
      for (const key of PROVIDER_KEYS) {
        const c = row.providerCost[key];
        const t = row.providerTokens[key];
        if (c > bestCost || (c === bestCost && t > bestTokens)) {
          bestCost = c;
          bestTokens = t;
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

function renderChevronDown(x, y, color, opacity = 0.65) {
  return `<g transform="translate(${fmtNum(x)}, ${fmtNum(y)})" fill="none" stroke="${color}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}"><path d="M 3 4.5 L 6 7.5 L 9 4.5"/></g>`;
}

function renderInfoIcon(x, y, color) {
  return [
    `<g transform="translate(${fmtNum(x)}, ${fmtNum(y)})">`,
    `  <circle cx="6" cy="6" r="4.85" fill="none" stroke="${color}" stroke-width="1.1"/>`,
    `  <line x1="6" y1="8.35" x2="6" y2="5.6" stroke="${color}" stroke-width="1.1" stroke-linecap="round"/>`,
    `  <circle cx="6" cy="3.8" r="0.6" fill="${color}"/>`,
    '</g>',
  ].join('\n');
}

function renderProviderIcon(providerKey, x, y, color, opacity = 1) {
  const opAttr = opacity < 1 ? ` opacity="${opacity}"` : '';
  if (providerKey === 'codex') {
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
    return [
      `<g transform="translate(${fmtNum(x)}, ${fmtNum(y)})"${opAttr}>`,
      `  <path d="M 2.1 11.75 C 3.85 6.45 5.25 1.95 7 1.95 C 8.75 1.95 10.15 6.45 11.9 11.75 C 12.05 12.22 11.42 12.55 10.85 11.92 C 9.6 10.55 8.5 8.85 7 8.85 C 5.5 8.85 4.4 10.55 3.15 11.92 C 2.58 12.55 1.95 12.22 2.1 11.75 Z" fill="${color}"/>`,
      '</g>',
    ].join('\n');
  }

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

// T3 Code segmented control track (rounded-lg bg-input/40 p-0.5, elevated active pill)
function renderSegmentedTrack(items, rightX, y, h, theme) {
  const pad = 2;
  const gap = 2;
  const innerW =
    items.reduce((sum, item) => sum + item.w, 0) + gap * Math.max(0, items.length - 1);
  const totalW = innerW + pad * 2;
  const trackX = rightX - totalW;

  const out = [
    `<rect x="${fmtNum(trackX)}" y="${fmtNum(y)}" width="${fmtNum(totalW)}" height="${fmtNum(h)}" rx="8" fill="${theme.trackBg}"/>`,
  ];

  let cursor = trackX + pad;
  for (const item of items) {
    if (item.active) {
      out.push(
        `<rect x="${fmtNum(cursor)}" y="${fmtNum(y + pad)}" width="${fmtNum(item.w)}" height="${fmtNum(h - pad * 2)}" rx="6" fill="${theme.pillBg}" stroke="${theme.pillBorder}" stroke-width="1"/>`,
      );
    }
    out.push(
      `<text x="${fmtNum(cursor + item.w / 2)}" y="${fmtNum(y + h / 2 + 4)}" text-anchor="middle" font-family="${SANS}" font-size="11.5" font-weight="${item.active ? '600' : '500'}" fill="${item.active ? theme.pillText : theme.muted}">${esc(item.label)}</text>`,
    );
    cursor += item.w + gap;
  }

  return { svg: out.join('\n'), leftX: trackX, width: totalW };
}

export function renderSvg(ledger, theme) {
  const totals = ledger.totals || {};
  const providersMap = ledger.providers || {};
  const totalTokens = num(totals.totalTokens);
  const inputCached = num(totals.inputCached);
  const inputUncached = num(totals.inputUncached);
  const outputTokens = num(totals.outputTokens);
  const sessions = num(totals.sessions);
  const activeDays = num(totals.activeDays);

  const totalCostUsd = num(totals.costUsd);
  const cacheSavingsUsd = num(totals.cacheSavingsUsd);
  const costInputUsd = num(totals.costInputUsd);
  const costCacheReadUsd = num(totals.costCacheReadUsd);
  const costCacheWriteUsd = num(totals.costCacheWriteUsd);
  const costOutputUsd = num(totals.costOutputUsd);
  const costStandardUsd = num(totals.costStandardUsd);
  const costFastUsd = num(totals.costFastUsd);
  const costUltrafastUsd = num(totals.costUltrafastUsd);
  const speedPremiumUsd = num(totals.speedPremiumUsd);
  const unsplitCostUsd = Math.max(
    0,
    totalCostUsd - (costInputUsd + costCacheReadUsd + costCacheWriteUsd + costOutputUsd),
  );

  const continuousDaily = buildContinuousDaily(ledger.daily);
  const firstIso = continuousDaily[0].date;
  const lastIso = continuousDaily[continuousDaily.length - 1].date;
  const midIso = continuousDaily[Math.floor(continuousDaily.length / 2)].date;
  const dateRangeLabel = formatDateRange(firstIso, lastIso);

  const envCount = Array.isArray(ledger.environments)
    ? ledger.environments.length
    : Math.max(1, Math.round(num(ledger.environments)) || 1);

  const providerRows = PROVIDER_KEYS.map((key) => {
    const raw = providersMap[key] || {};
    const tokens = num(raw.totalTokens);
    const pCost = num(raw.costUsd);
    return {
      key,
      label: raw.label || key[0].toUpperCase() + key.slice(1),
      totalTokens: tokens,
      cost: pCost,
      costSharePct: totalCostUsd > 0 ? (pCost / totalCostUsd) * 100 : 0,
      sessions: num(raw.sessions),
      color: theme.providers[key].color,
      fillOpacity: theme.providers[key].fillOpacity,
    };
  })
    .filter((p) => p.totalTokens > 0 || p.cost > 0)
    .sort((a, b) => b.cost - a.cost || b.totalTokens - a.totalTokens);

  const monthlyRows = buildMonthlyBreakdown(ledger.daily, totalCostUsd);
  const maxMonthCost = Math.max(1e-6, ...monthlyRows.map((r) => r.cost));

  // Vertical layout coordinates (exact 900 x 720 for 6 monthly rows)
  const headerH = 50;

  const heroRightX = 316; // 18rem left column (28..316 = 288px)
  const chartTitleX = 340;
  const plotX = 406;
  const plotRight = RIGHT_X;
  const plotW = plotRight - plotX; // 466
  const plotY = 98;
  const plotBottom = 240;
  const plotH = plotBottom - plotY; // 142

  const divider1Y = 274;
  const totalsTitleY = 296;
  const totalsLabelY = 317;
  const totalsValueY = 338;

  const divider2Y = 354;
  const barsTitleY = 376;
  const barsY = 388;
  const barH = 8;
  const legendStartY = 413;

  const divider3Y = 446;
  const breakdownTitleY = 472;
  const colHeaderY = 497;
  const tableHeaderRuleY = 505;
  const rowH = 30;
  const tableBottomY = tableHeaderRuleY + Math.max(1, monthlyRows.length) * rowH;
  const footerDividerY = tableBottomY;
  const footerTextY = tableBottomY + 22;
  const height = tableBottomY + 35; // 720 when 6 rows

  // Chart math (exact daily costUsd per provider)
  const dayCount = continuousDaily.length;
  const xs = continuousDaily.map((_, idx) =>
    dayCount > 1 ? plotX + (idx / (dayCount - 1)) * plotW : plotX + plotW / 2,
  );
  const providerCostField = {
    codex: 'codexCost',
    antigravity: 'antigravityCost',
    claude: 'claudeCost',
  };

  let maxDailyProviderCost = 0;
  for (const day of continuousDaily) {
    for (const key of PROVIDER_KEYS) {
      const val = day[providerCostField[key]];
      if (val > maxDailyProviderCost) maxDailyProviderCost = val;
    }
  }
  const { yMax, ticks } = computeNiceYAxis(maxDailyProviderCost, 4, 0.01);

  // Paint order matching T3 Code Vn: sorted descending by period total (smaller series on top)
  const seriesPaths = PROVIDER_KEYS.map((key) => {
    const vals = continuousDaily.map((d) => d[providerCostField[key]]);
    const total = vals.reduce((acc, v) => acc + v, 0);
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
      total,
      color: theme.providers[key].color,
      fillOpacity: theme.providers[key].fillOpacity,
      strokePath,
      areaPath,
    };
  })
    .filter((s) => s.total > 0)
    .sort((a, b) => b.total - a.total);

  // 5-column Totals strip matching T3 Code 1:1
  const totalMetrics = [
    { label: 'Processed tokens', value: formatTokens(totalTokens) },
    { label: 'Cached input', value: formatTokens(inputCached) },
    { label: 'Uncached input', value: formatTokens(inputUncached) },
    { label: 'Output', value: formatTokens(outputTokens) },
    { label: 'Cache savings', value: formatUsd(cacheSavingsUsd) },
  ];

  // Two-column segmented pill bars (x=28..432 and x=468..872, colW=404, 36px gutter)
  const colW = 404;
  const leftBarX = PAD_X;
  const rightBarX = RIGHT_X - colW; // 468

  const rawTypeSegments = [
    { label: 'Input', value: costInputUsd, color: theme.mono.p60 },
    { label: 'Cache read', value: costCacheReadUsd, color: theme.mono.p30 },
    { label: 'Cache write', value: costCacheWriteUsd, color: theme.mono.p72 },
    { label: 'Output', value: costOutputUsd, color: theme.mono.p100 },
  ];
  if (unsplitCostUsd >= 0.005) {
    rawTypeSegments.push({ label: 'Other', value: unsplitCostUsd, color: theme.mono.p44 });
  }
  const typeSegments = allocateSegmentWidths(rawTypeSegments, colW, 2, 6);
  const typeLegendItems = layoutFlexLegend(
    typeSegments.map((seg) => ({
      label: seg.label,
      valueText: formatUsd(seg.value),
      color: seg.color,
    })),
    leftBarX,
    legendStartY,
    colW,
    17,
    18,
  );

  const showSpeedBar = costFastUsd + costUltrafastUsd > 0;
  const rawSpeedSegments = [
    { label: 'Standard', value: costStandardUsd, color: theme.mono.p34 },
    { label: 'Fast', value: costFastUsd, color: theme.mono.p66 },
    { label: 'Ultrafast', value: costUltrafastUsd, color: theme.mono.p100 },
  ];
  const speedSegments = showSpeedBar ? allocateSegmentWidths(rawSpeedSegments, colW, 2, 6) : [];
  const speedLegendItems = showSpeedBar
    ? layoutFlexLegend(
        speedSegments.map((seg) => ({
          label: seg.label,
          valueText: formatUsd(seg.value),
          color: seg.color,
        })),
        rightBarX,
        legendStartY,
        colW,
        17,
        18,
      )
    : [];

  const updatedIso =
    ledger.updatedAt && ledger.updatedAt.slice(0, 10) > lastIso
      ? ledger.updatedAt.slice(0, 10)
      : lastIso;
  const updatedLabel = formatDateFull(updatedIso);
  const ariaLabel = `AI usage dashboard across all providers: ${formatUsd(totalCostUsd)} API estimate, ${formatTokens(totalTokens)} tokens across ${formatInt(sessions)} sessions (${dateRangeLabel})`;

  const lines = [];
  lines.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}" role="img" aria-label="${esc(ariaLabel)}">`,
  );
  lines.push(`  <title>${esc(ariaLabel)}</title>`);
  lines.push(
    `  <desc>${esc(`Estimated API cost ${formatUsd(totalCostUsd)} across ${formatTokens(totalTokens)} tokens, ${formatUsd(cacheSavingsUsd)} cache savings, ${formatInt(activeDays)} active days.`)}</desc>`,
  );

  lines.push('  <defs>');
  lines.push('    <style>.tnum { font-variant-numeric: tabular-nums; }</style>');
  lines.push(
    `    <clipPath id="card-clip"><rect x="0.5" y="0.5" width="${WIDTH - 1}" height="${height - 1}" rx="12"/></clipPath>`,
  );
  lines.push(
    `    <clipPath id="plot-clip"><rect x="${plotX - 1}" y="${plotY - 2}" width="${plotW + 2}" height="${plotH + 3}"/></clipPath>`,
  );
  lines.push('  </defs>');

  // Outer card background
  lines.push(
    `  <rect x="0.5" y="0.5" width="${WIDTH - 1}" height="${height - 1}" rx="12" fill="${theme.bg}" stroke="${theme.border}" stroke-width="1"/>`,
  );

  lines.push('  <g clip-path="url(#card-clip)">');

  // 1. Top Header Bar (y=0..50): Breadcrumb + Timeframe & Metric segmented pills
  const headerTextY = 29.5;
  const headerChevY = 19.5;
  const usageLabel = 'Usage';
  const envLabel = 'All environments';
  const provLabel = 'All providers';

  const usageX = PAD_X;
  const slash1X = usageX + estimateSansWidth(usageLabel, 13, true) + 9;
  const envX = slash1X + 10;
  const chev1X = envX + estimateSansWidth(envLabel, 13, true) + 2;
  const slash2X = chev1X + 12 + 9;
  const provX = slash2X + 10;
  const chev2X = provX + estimateSansWidth(provLabel, 13, true) + 2;

  lines.push(
    `    <text x="${fmtNum(usageX)}" y="${headerTextY}" font-family="${SANS}" font-size="13" font-weight="500" fill="${theme.muted}">${usageLabel}</text>`,
  );
  lines.push(
    `    <text x="${fmtNum(slash1X)}" y="${headerTextY}" text-anchor="middle" font-family="${SANS}" font-size="13" font-weight="400" fill="${theme.slash}">/</text>`,
  );
  lines.push(
    `    <text x="${fmtNum(envX)}" y="${headerTextY}" font-family="${SANS}" font-size="13" font-weight="500" fill="${theme.muted}">${envLabel}</text>`,
  );
  lines.push(`    ${renderChevronDown(chev1X, headerChevY, theme.muted, 0.65)}`);
  lines.push(
    `    <text x="${fmtNum(slash2X)}" y="${headerTextY}" text-anchor="middle" font-family="${SANS}" font-size="13" font-weight="400" fill="${theme.slash}">/</text>`,
  );
  lines.push(
    `    <text x="${fmtNum(provX)}" y="${headerTextY}" font-family="${SANS}" font-size="13" font-weight="500" fill="${theme.text}">${provLabel}</text>`,
  );
  lines.push(`    ${renderChevronDown(chev2X, headerChevY, theme.muted, 0.65)}`);

  const metricTrack = renderSegmentedTrack(
    [
      { label: 'Cost', w: 46, active: true },
      { label: 'Tokens', w: 56, active: false },
    ],
    RIGHT_X,
    12,
    26,
    theme,
  );
  const timeframeTrack = renderSegmentedTrack(
    [
      { label: '7d', w: 34, active: false },
      { label: '30d', w: 40, active: false },
      { label: '60d', w: 40, active: false },
      { label: '90d', w: 40, active: false },
      { label: 'Lifetime', w: 62, active: true },
    ],
    metricTrack.leftX - 8,
    12,
    26,
    theme,
  );
  lines.push(
    timeframeTrack.svg
      .split('\n')
      .map((line) => `    ${line}`)
      .join('\n'),
  );
  lines.push(
    metricTrack.svg
      .split('\n')
      .map((line) => `    ${line}`)
      .join('\n'),
  );
  lines.push(
    `    <line x1="1" y1="${headerH}" x2="${WIDTH - 1}" y2="${headerH}" stroke="${theme.divider}" stroke-width="1"/>`,
  );

  // 2. Hero Left Column (x=28..316)
  lines.push(
    `    <text x="${PAD_X}" y="104" class="tnum" font-family="${SANS}" font-size="36" font-weight="600" letter-spacing="-0.025em" fill="${theme.text}">${esc(formatUsd(totalCostUsd))}</text>`,
  );
  const sessionWordHero = sessions === 1 ? 'session' : 'sessions';
  const heroSubtitle = `${formatInt(sessions)} ${sessionWordHero} · API estimate`;
  const infoIconX = PAD_X + estimateSansWidth(heroSubtitle, 12, false) - 2;
  lines.push(
    `    <text x="${PAD_X}" y="123" class="tnum" font-family="${SANS}" font-size="12" font-weight="400" fill="${theme.muted}">${esc(heroSubtitle)}</text>`,
  );
  lines.push(
    renderInfoIcon(infoIconX, 113.2, theme.muted)
      .split('\n')
      .map((line) => `    ${line}`)
      .join('\n'),
  );

  const providerStartY = 156;
  const providerStepY = 42;
  providerRows.forEach((p, idx) => {
    const rowY = providerStartY + idx * providerStepY;
    const sessionWord = p.sessions === 1 ? 'session' : 'sessions';
    const tokenWord = Math.round(p.totalTokens) === 1 ? 'token' : 'tokens';
    lines.push(
      `    <circle cx="${PAD_X + 4}" cy="${fmtNum(rowY - 4.2)}" r="4" fill="${p.color}"/>`,
    );
    lines.push(
      renderProviderIcon(p.key, PAD_X + 16, rowY - 11.2, theme.text, 0.9)
        .split('\n')
        .map((line) => `    ${line}`)
        .join('\n'),
    );
    lines.push(
      `    <text x="${PAD_X + 38}" y="${rowY}" font-family="${SANS}" font-size="13" font-weight="500" fill="${theme.text}">${esc(p.label)}<tspan class="tnum" font-size="11" font-weight="400" fill="${theme.muted}" dx="6">${esc(`${formatInt(p.sessions)} ${sessionWord}`)}</tspan></text>`,
    );
    lines.push(
      `    <text x="${heroRightX}" y="${rowY}" text-anchor="end" class="tnum" font-family="${SANS}" font-size="13" font-weight="600" fill="${theme.text}">${esc(formatUsd(p.cost))}</text>`,
    );
    lines.push(
      `    <text x="${PAD_X}" y="${rowY + 16}" class="tnum" font-family="${SANS}" font-size="11.5" font-weight="400" fill="${theme.muted}">${esc(`${formatPct(p.costSharePct)} of cost · ${formatTokens(p.totalTokens)} ${tokenWord}`)}</text>`,
    );
  });

  // 2b. Daily Cost Chart (Right Column: x=340..872)
  lines.push(
    `    <text x="${chartTitleX}" y="82" font-family="${SANS}" font-size="13.5" font-weight="500" fill="${theme.text}">Daily cost</text>`,
  );

  // 5 horizontal gridlines (including 0 at bottom) & Y-axis labels
  for (const tick of ticks) {
    const ty = plotBottom - (tick / yMax) * plotH;
    lines.push(
      `    <line x1="${plotX}" y1="${fmtNum(ty)}" x2="${plotRight}" y2="${fmtNum(ty)}" stroke="${theme.divider}" stroke-width="1"/>`,
    );
    lines.push(
      `    <text x="${plotX - 8}" y="${fmtNum(ty + 3.5)}" text-anchor="end" class="tnum" font-family="${SANS}" font-size="10" font-weight="400" fill="${theme.muted}">${esc(formatUsdAxisTick(tick))}</text>`,
    );
  }

  // Flat solid fill-opacity="0.12" areas first, then 2px monotone spline strokes on top
  lines.push('    <g clip-path="url(#plot-clip)">');
  for (const s of seriesPaths) {
    if (s.areaPath) {
      lines.push(
        `      <path d="${s.areaPath}" fill="${s.color}" fill-opacity="${fmtNum(s.fillOpacity, 2)}"/>`,
      );
    }
  }
  for (const s of seriesPaths) {
    if (s.strokePath) {
      lines.push(
        `      <path d="${s.strokePath}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
      );
    }
  }
  lines.push('    </g>');

  // 3 uppercase X-axis dates
  const xAxisY = plotBottom + 16;
  lines.push(
    `    <text x="${plotX}" y="${xAxisY}" text-anchor="start" font-family="${SANS}" font-size="10" font-weight="400" letter-spacing="0.02em" fill="${theme.muted}">${esc(formatAxisDate(firstIso))}</text>`,
  );
  lines.push(
    `    <text x="${fmtNum(plotX + plotW / 2)}" y="${xAxisY}" text-anchor="middle" font-family="${SANS}" font-size="10" font-weight="400" letter-spacing="0.02em" fill="${theme.muted}">${esc(formatAxisDate(midIso))}</text>`,
  );
  lines.push(
    `    <text x="${plotRight}" y="${xAxisY}" text-anchor="end" font-family="${SANS}" font-size="10" font-weight="400" letter-spacing="0.02em" fill="${theme.muted}">${esc(formatAxisDate(lastIso))}</text>`,
  );

  // 3. 5-Column Totals Strip
  lines.push(
    `    <line x1="${PAD_X}" y1="${divider1Y}" x2="${RIGHT_X}" y2="${divider1Y}" stroke="${theme.divider}" stroke-width="1"/>`,
  );
  lines.push(
    `    <text x="${PAD_X}" y="${totalsTitleY}" font-family="${SANS}" font-size="13.5" font-weight="500" fill="${theme.text}">Totals</text>`,
  );
  const metricStep = CONTENT_W / totalMetrics.length;
  totalMetrics.forEach((metric, idx) => {
    const mx = PAD_X + idx * metricStep;
    lines.push(
      `    <text x="${fmtNum(mx)}" y="${totalsLabelY}" font-family="${SANS}" font-size="11.5" font-weight="400" fill="${theme.muted}">${esc(metric.label)}</text>`,
    );
    lines.push(
      `    <text x="${fmtNum(mx)}" y="${totalsValueY}" class="tnum" font-family="${SANS}" font-size="15.5" font-weight="500" fill="${theme.text}">${esc(metric.value)}</text>`,
    );
  });

  // 4. Two-Column Segmented Pill Bars (Cost by type & Cost by speed)
  lines.push(
    `    <line x1="${PAD_X}" y1="${divider2Y}" x2="${RIGHT_X}" y2="${divider2Y}" stroke="${theme.divider}" stroke-width="1"/>`,
  );

  // Left: Cost by type (exact T3 Code: no right badge, 8px height, 2px gaps, pill ends)
  lines.push(
    `    <text x="${leftBarX}" y="${barsTitleY}" font-family="${SANS}" font-size="13.5" font-weight="500" fill="${theme.text}">Cost by type</text>`,
  );
  for (const segPath of renderSegmentedBar(typeSegments, leftBarX, barsY, barH)) {
    lines.push(`    ${segPath}`);
  }
  for (const item of typeLegendItems) {
    lines.push(
      `    <rect x="${fmtNum(item.x)}" y="${fmtNum(item.y - 8)}" width="8" height="8" rx="2" fill="${item.color}"/>`,
    );
    lines.push(
      `    <text x="${fmtNum(item.x + 14)}" y="${fmtNum(item.y)}" font-family="${SANS}" font-size="11.5" font-weight="400" fill="${theme.muted}">${esc(item.label)}<tspan class="tnum" font-weight="500" fill="${theme.text}" dx="5">${esc(item.valueText)}</tspan></text>`,
    );
  }

  // Right: Cost by speed (with Premium $X,XXX.XX aside, no extra streak lines)
  if (showSpeedBar) {
    lines.push(
      `    <text x="${rightBarX}" y="${barsTitleY}" font-family="${SANS}" font-size="13.5" font-weight="500" fill="${theme.text}">Cost by speed</text>`,
    );
    lines.push(
      `    <text x="${RIGHT_X}" y="${barsTitleY}" text-anchor="end" font-family="${SANS}" font-size="11.5" font-weight="400" fill="${theme.muted}">Premium<tspan class="tnum" font-weight="500" fill="${theme.text}" dx="5">${esc(formatUsd(speedPremiumUsd))}</tspan></text>`,
    );
    for (const segPath of renderSegmentedBar(speedSegments, rightBarX, barsY, barH)) {
      lines.push(`    ${segPath}`);
    }
    for (const item of speedLegendItems) {
      lines.push(
        `    <rect x="${fmtNum(item.x)}" y="${fmtNum(item.y - 8)}" width="8" height="8" rx="2" fill="${item.color}"/>`,
      );
      lines.push(
        `    <text x="${fmtNum(item.x + 14)}" y="${fmtNum(item.y)}" font-family="${SANS}" font-size="11.5" font-weight="400" fill="${theme.muted}">${esc(item.label)}<tspan class="tnum" font-weight="500" fill="${theme.text}" dx="5">${esc(item.valueText)}</tspan></text>`,
      );
    }
  }

  // 5. Breakdown Table (Provider | Month | Day pill indicator with Month active)
  lines.push(
    `    <line x1="${PAD_X}" y1="${divider3Y}" x2="${RIGHT_X}" y2="${divider3Y}" stroke="${theme.divider}" stroke-width="1"/>`,
  );
  lines.push(
    `    <text x="${PAD_X}" y="${breakdownTitleY}" font-family="${SANS}" font-size="13.5" font-weight="500" fill="${theme.text}">Breakdown</text>`,
  );
  const breakdownTrack = renderSegmentedTrack(
    [
      { label: 'Provider', w: 62, active: false },
      { label: 'Month', w: 52, active: true },
      { label: 'Day', w: 38, active: false },
    ],
    RIGHT_X,
    454,
    26,
    theme,
  );
  lines.push(
    breakdownTrack.svg
      .split('\n')
      .map((line) => `    ${line}`)
      .join('\n'),
  );

  // Table Column Headers (# | Month | Cost | Share | Tokens)
  lines.push(
    `    <text x="${PAD_X}" y="${colHeaderY}" font-family="${SANS}" font-size="11.5" font-weight="400" fill="${theme.muted}">#</text>`,
  );
  lines.push(
    `    <text x="56" y="${colHeaderY}" font-family="${SANS}" font-size="11.5" font-weight="400" fill="${theme.muted}">Month</text>`,
  );
  lines.push(
    `    <text x="696" y="${colHeaderY}" text-anchor="end" font-family="${SANS}" font-size="11.5" font-weight="400" fill="${theme.muted}">Cost</text>`,
  );
  lines.push(
    `    <text x="784" y="${colHeaderY}" text-anchor="end" font-family="${SANS}" font-size="11.5" font-weight="400" fill="${theme.muted}">Share</text>`,
  );
  lines.push(
    `    <text x="${RIGHT_X}" y="${colHeaderY}" text-anchor="end" font-family="${SANS}" font-size="11.5" font-weight="400" fill="${theme.muted}">Tokens</text>`,
  );
  lines.push(
    `    <line x1="${PAD_X}" y1="${tableHeaderRuleY}" x2="${RIGHT_X}" y2="${tableHeaderRuleY}" stroke="${theme.divider}" stroke-width="1"/>`,
  );

  monthlyRows.forEach((row, idx) => {
    const yTop = tableHeaderRuleY + idx * rowH;
    const yBottom = yTop + rowH;
    const textY = yTop + 17;
    const barW = Math.max(8, (row.cost / maxMonthCost) * 192);
    const domColor = theme.providers[row.dominant]?.color || theme.text;

    lines.push(
      `    <text x="${PAD_X}" y="${fmtNum(textY)}" class="tnum" font-family="${SANS}" font-size="11.5" font-weight="400" fill="${theme.muted}">${idx + 1}</text>`,
    );
    lines.push(
      renderProviderIcon(row.dominant, 56, textY - 11, domColor, 0.95)
        .split('\n')
        .map((line) => `    ${line}`)
        .join('\n'),
    );
    lines.push(
      `    <text x="78" y="${fmtNum(textY)}" font-family="${SANS}" font-size="13" font-weight="500" fill="${theme.text}">${esc(row.label)}<tspan class="tnum" font-size="11" font-weight="400" fill="${theme.muted}" dx="7">${esc(`${row.activeDays}d`)}</tspan></text>`,
    );
    lines.push(
      `    <rect x="56" y="${fmtNum(yTop + 23.5)}" width="${fmtNum(barW, 1)}" height="2" rx="1" fill="${domColor}"/>`,
    );
    lines.push(
      `    <text x="696" y="${fmtNum(textY)}" text-anchor="end" class="tnum" font-family="${SANS}" font-size="12.5" font-weight="500" fill="${theme.text}">${esc(formatUsd(row.cost))}</text>`,
    );
    lines.push(
      `    <text x="784" y="${fmtNum(textY)}" text-anchor="end" class="tnum" font-family="${SANS}" font-size="12.5" font-weight="400" fill="${theme.muted}">${esc(formatPct(row.sharePct))}</text>`,
    );
    lines.push(
      `    <text x="${RIGHT_X}" y="${fmtNum(textY)}" text-anchor="end" class="tnum" font-family="${SANS}" font-size="12.5" font-weight="400" fill="${theme.muted}">${esc(formatTokens(row.total))}</text>`,
    );

    if (idx < monthlyRows.length - 1) {
      lines.push(
        `    <line x1="${PAD_X}" y1="${yBottom}" x2="${RIGHT_X}" y2="${yBottom}" stroke="${theme.rowDivider}" stroke-width="1"/>`,
      );
    }
  });

  // 6. Footer
  const trackedSince = formatMonthYear(firstIso.slice(0, 7));
  const envPhrase = `${envCount} ${envCount === 1 ? 'environment' : 'environments'}`;
  lines.push(
    `    <line x1="1" y1="${footerDividerY}" x2="${WIDTH - 1}" y2="${footerDividerY}" stroke="${theme.divider}" stroke-width="1"/>`,
  );
  lines.push(
    `    <text x="${PAD_X}" y="${footerTextY}" font-family="${SANS}" font-size="10.5" font-weight="400" fill="${theme.muted}">${esc(`Tracked since ${trackedSince} · ${envPhrase} · Updated ${updatedLabel}`)}</text>`,
  );
  lines.push(
    `    <text x="${RIGHT_X}" y="${footerTextY}" text-anchor="end" font-family="${SANS}" font-size="10.5" font-weight="400" fill="${theme.muted}">Synced daily from T3 Code</text>`,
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
  const continuousDaily = buildContinuousDaily(ledger.daily);
  const span = formatReadmeSpan(
    continuousDaily[0].date,
    continuousDaily[continuousDaily.length - 1].date,
  );
  const totalLabel = formatTokens(totals.totalTokens);
  const costLabel = formatUsd(totals.costUsd);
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
    `<sub>${esc(costLabel)} API estimate · ${esc(totalLabel)} tokens across ${esc(providerList)} (${esc(span)}) · <a href="${SITE_URL}">interactive Cost &amp; Tokens breakdown on sunnybharne.com</a> · Synced daily from T3 Code</sub>`,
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

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error('[render-usage-svg] failed:', err);
    process.exit(1);
  });
}
