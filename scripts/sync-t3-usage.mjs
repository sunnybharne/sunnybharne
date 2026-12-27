#!/usr/bin/env node
// Syncs live usage metrics from T3 Code's local usage-summary-cache-v1.json and any
// optional locally configured SSH peers into privacy-safe, monotonic per-machine shards
// (data/t3-usage/machines/m_<10hex>.json) and the merged public ledger (data/t3-usage.json).
//
// Remote peer definitions, machine-ID seeds/salts, and any extra local redaction patterns
// are loaded from an optional untracked config file (~/.config/t3-usage-sync/peers.json,
// or T3_USAGE_PEERS_FILE / T3_USAGE_PEERS_JSON) and never committed to this repo.
//
// A machine that T3 Code can see but this script cannot reach is read from a local snapshot of
// T3 Code's own Usage page instead (see t3-usage-page.mjs). When that snapshot is fresh, the
// finished ledger is also compared with the total T3 Code shows for all machines.
//
// Privacy contract:
// - Aggregates strictly by (day, provider) and anonymized environment IDs (env_1, env_2, ...)
//   — NEVER exports machineId hashes, sourcePath, hostId, usernames, emails, IPs, or
//   private/local identifiers into data/t3-usage.json.
// - Runs an automated privacy gate before writing any file to disk.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  compareWithPage,
  daysFromPage,
  loadPageSnapshot,
  pageMachine,
  sessionsFromPage,
  spreadSessions,
} from './t3-usage-page.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const LEGACY_TOKENHEAT_PATH = path.join(ROOT, 'data', 'ai-usage.json');
const MACHINES_DIR = path.join(ROOT, 'data', 't3-usage', 'machines');
const OUT_LEDGER_PATH = path.join(ROOT, 'data', 't3-usage.json');
// Written by a reader outside this repo; never committed.
const PAGE_SNAPSHOT_PATH = path.join(os.homedir(), '.local', 'share', 't3-usage-sync', 'page.json');
const DEFAULT_PEERS_CONFIG_PATH = path.join(os.homedir(), '.config', 't3-usage-sync', 'peers.json');
const DEFAULT_DENYLIST_PATH = path.join(os.homedir(), '.config', 't3-usage-sync', 'denylist.json');

const PROVIDERS = ['codex', 'antigravity', 'claude'];
const PROVIDER_LABELS = {
  codex: 'Codex',
  antigravity: 'Antigravity',
  claude: 'Claude Code',
};

// Standard public API list rates ($ per 1M tokens) used ONLY for optional
// pre-T3 historical days seeded from data/ai-usage.json before T3 Code's earliest day.
const LEGACY_RATES_PER_M = {
  codex: { input: 2.5, cacheRead: 0.25, cacheWrite: 2.5, output: 15.0 },
  antigravity: { input: 2.0, cacheRead: 0.2, cacheWrite: 2.0, output: 12.0 },
  claude: { input: 3.0, cacheRead: 0.3, cacheWrite: 3.75, output: 15.0 },
};

const MS_PER_DAY = 86_400_000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const BASE_FORBIDDEN_PATTERNS = [
  { name: 'filesystem-path', re: /(?:\/Users\/|\/home\/|\/Volumes\/|[A-Za-z]:\\Users\\|~\/)/i },
  { name: 'email', re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/ },
  { name: 'local-hostname', re: /\b[A-Za-z0-9-]+\.(?:local|ts\.net)\b/i },
  { name: 'ipv4', re: /\b(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}\b/ },
  { name: 'private-key', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: 'api-token', re: /\b(?:sk-[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{35})\b/ },
];

const PUBLIC_LEDGER_EXTRA_PATTERNS = [
  { name: 'machine-id-hash', re: /\bm_[0-9a-f]{10}\b/i },
  { name: 'machine-id-key', re: /"machineId"\s*:/ },
];

const DEFAULT_MACHINE_SALT = 't3-usage-v1';

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function roundInt(v) {
  return Math.max(0, Math.round(num(v)));
}

function roundUsd(v) {
  return Math.round(Math.max(0, num(v)) * 1_000_000) / 1_000_000;
}

function isoToDayNum(iso) {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / MS_PER_DAY);
}

function machineHash(seed, salt = DEFAULT_MACHINE_SALT) {
  const hex = createHash('sha256').update(`${salt}\0${seed}`).digest('hex').slice(0, 10);
  return `m_${hex}`;
}

function expandHome(value) {
  if (typeof value !== 'string') return value;
  if (value === '~') return os.homedir();
  if (value.startsWith('~/')) return path.join(os.homedir(), value.slice(2));
  return value;
}

function compileRegex(spec, defaultFlags = 'i') {
  if (!spec) return null;
  if (spec instanceof RegExp) return spec;
  if (typeof spec === 'string') return new RegExp(spec, defaultFlags);
  if (typeof spec === 'object' && typeof spec.pattern === 'string') {
    return new RegExp(spec.pattern, typeof spec.flags === 'string' ? spec.flags : defaultFlags);
  }
  return null;
}

async function readOptionalJsonFile(filePath, label) {
  try {
    return JSON.parse(await fs.readFile(expandHome(filePath), 'utf8'));
  } catch (err) {
    if (err?.code === 'ENOENT') return null;
    console.warn(`[sync-t3-usage] ignoring unreadable ${label} (${filePath}): ${err.message}`);
    return null;
  }
}

async function loadSyncConfig() {
  if (process.env.T3_USAGE_PEERS_JSON) {
    try {
      const parsed = JSON.parse(process.env.T3_USAGE_PEERS_JSON);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch (err) {
      console.warn(`[sync-t3-usage] invalid T3_USAGE_PEERS_JSON: ${err.message}`);
    }
  }
  const configPath = process.env.T3_USAGE_PEERS_FILE || DEFAULT_PEERS_CONFIG_PATH;
  const parsed = await readOptionalJsonFile(configPath, 'peers config');
  return parsed && typeof parsed === 'object' ? parsed : {};
}

function parsePatternEntries(entries, sourceLabel) {
  const out = [];
  if (!Array.isArray(entries)) return out;
  entries.forEach((entry, idx) => {
    try {
      if (typeof entry === 'string' && entry.trim()) {
        out.push({ name: `${sourceLabel}-${idx + 1}`, re: new RegExp(entry, 'i') });
      } else if (entry && typeof entry === 'object' && typeof entry.pattern === 'string' && entry.pattern.trim()) {
        out.push({
          name: typeof entry.name === 'string' && entry.name.trim() ? entry.name.trim() : `${sourceLabel}-${idx + 1}`,
          re: new RegExp(entry.pattern, typeof entry.flags === 'string' ? entry.flags : 'i'),
        });
      }
    } catch (err) {
      console.warn(`[sync-t3-usage] skipping invalid denylist regex (${sourceLabel}[${idx}]): ${err.message}`);
    }
  });
  return out;
}

async function loadForbiddenPatterns(config) {
  const extra = [];
  extra.push(...parsePatternEntries(config?.forbiddenPatterns, 'local-config'));

  if (process.env.T3_USAGE_DENYLIST_JSON) {
    try {
      const parsed = JSON.parse(process.env.T3_USAGE_DENYLIST_JSON);
      const list = Array.isArray(parsed) ? parsed : parsed?.patterns;
      extra.push(...parsePatternEntries(list, 'env-denylist'));
    } catch (err) {
      console.warn(`[sync-t3-usage] invalid T3_USAGE_DENYLIST_JSON: ${err.message}`);
    }
  }

  const denylistPath = process.env.T3_USAGE_DENYLIST_FILE || DEFAULT_DENYLIST_PATH;
  const fileData = await readOptionalJsonFile(denylistPath, 'denylist config');
  if (fileData) {
    const list = Array.isArray(fileData) ? fileData : fileData?.patterns;
    extra.push(...parsePatternEntries(list, 'file-denylist'));
  }

  return [...BASE_FORBIDDEN_PATTERNS, ...extra];
}

function normalizeSshAttempts(entry) {
  const raw = Array.isArray(entry.ssh) ? entry.ssh : entry.ssh ? [entry.ssh] : [];
  return raw
    .filter((item) => item && Array.isArray(item.args) && typeof item.command === 'string' && item.command.trim())
    .map((item) => ({
      args: item.args.map((arg) => expandHome(String(arg))),
      command: item.command,
    }));
}

function normalizeConfiguredMachines(config, salt) {
  const rawList = [
    ...(Array.isArray(config?.machines) ? config.machines : []),
    ...(Array.isArray(config?.peers) ? config.peers : []),
  ];
  const machines = [];
  for (let i = 0; i < rawList.length; i += 1) {
    const entry = rawList[i];
    if (!entry || typeof entry !== 'object') continue;
    const machineId =
      typeof entry.machineId === 'string' && entry.machineId.trim()
        ? entry.machineId.trim()
        : typeof entry.seed === 'string' && entry.seed.trim()
          ? machineHash(entry.seed.trim(), salt)
          : null;
    if (!machineId) continue;

    let pageNamePattern = null;
    try {
      pageNamePattern = compileRegex(entry.pageNamePattern, 'i');
    } catch (err) {
      console.warn(`[sync-t3-usage] ignoring invalid pageNamePattern on machine[${i}]: ${err.message}`);
    }

    machines.push({
      label: typeof entry.label === 'string' && entry.label.trim() ? entry.label.trim() : `peer-${i + 1}`,
      machineId,
      primary: entry.primary === true,
      hostMatch: typeof entry.hostMatch === 'string' && entry.hostMatch.trim() ? entry.hostMatch.trim().toLowerCase() : null,
      pageNamePattern,
      ssh: normalizeSshAttempts(entry),
      usagePageFallback: entry.usagePageFallback === true,
    });
  }
  return machines;
}

function normalizeProvider(raw) {
  const s = String(raw || '').toLowerCase();
  if (s === 'codex' || s === 'openai') return 'codex';
  if (s === 'antigravity' || s === 'gemini') return 'antigravity';
  if (s === 'claude' || s === 'claudeagent' || s === 'anthropic') return 'claude';
  return null;
}

function createEmptyBucket() {
  return {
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
}

function addBucket(target, src) {
  target.total += roundInt(src.total);
  target.inputUncached += roundInt(src.inputUncached);
  target.inputCached += roundInt(src.inputCached);
  target.cacheWrite += roundInt(src.cacheWrite);
  target.output += roundInt(src.output);
  target.reasoning += roundInt(src.reasoning);
  target.calls += roundInt(src.calls);
  target.sessions += roundInt(src.sessions);
  target.costUsd = roundUsd(target.costUsd + num(src.costUsd));
  target.cacheSavingsUsd = roundUsd(target.cacheSavingsUsd + num(src.cacheSavingsUsd));
  target.costInputUsd = roundUsd(target.costInputUsd + num(src.costInputUsd));
  target.costCacheReadUsd = roundUsd(target.costCacheReadUsd + num(src.costCacheReadUsd));
  target.costCacheWriteUsd = roundUsd(target.costCacheWriteUsd + num(src.costCacheWriteUsd));
  target.costOutputUsd = roundUsd(target.costOutputUsd + num(src.costOutputUsd));
  target.costFastUsd = roundUsd(target.costFastUsd + num(src.costFastUsd));
  target.costUltrafastUsd = roundUsd(target.costUltrafastUsd + num(src.costUltrafastUsd));
  target.speedPremiumUsd = roundUsd(target.speedPremiumUsd + num(src.speedPremiumUsd));
}

function cleanBucket(raw) {
  const inputUncached = roundInt(raw?.inputUncached);
  const inputCached = roundInt(raw?.inputCached);
  const cacheWrite = roundInt(raw?.cacheWrite);
  const output = roundInt(raw?.output);
  const reasoning = Math.min(output, roundInt(raw?.reasoning));
  const total = Math.max(roundInt(raw?.total), inputUncached + inputCached + cacheWrite + output);

  const costInputUsd = roundUsd(raw?.costInputUsd);
  const costCacheReadUsd = roundUsd(raw?.costCacheReadUsd);
  const costCacheWriteUsd = roundUsd(raw?.costCacheWriteUsd);
  const costOutputUsd = roundUsd(raw?.costOutputUsd);
  const catSum = roundUsd(costInputUsd + costCacheReadUsd + costCacheWriteUsd + costOutputUsd);
  const costUsd = roundUsd(Math.max(num(raw?.costUsd), catSum));
  const costFastUsd = Math.min(costUsd, roundUsd(raw?.costFastUsd));
  const costUltrafastUsd = Math.min(Math.max(0, roundUsd(costUsd - costFastUsd)), roundUsd(raw?.costUltrafastUsd));
  const speedPremiumUsd = Math.min(costUsd, roundUsd(raw?.speedPremiumUsd));

  return {
    total,
    inputUncached,
    inputCached,
    cacheWrite,
    output,
    reasoning,
    calls: roundInt(raw?.calls),
    sessions: roundInt(raw?.sessions),
    costUsd,
    cacheSavingsUsd: roundUsd(raw?.cacheSavingsUsd),
    costInputUsd,
    costCacheReadUsd,
    costCacheWriteUsd,
    costOutputUsd,
    costFastUsd,
    costUltrafastUsd,
    speedPremiumUsd,
  };
}

/**
 * Picks the freshest full-window (day granularity, all providers) summary entry
 * per enabled provider from a T3 Code usage-summary-cache-v1.json payload, so
 * temporarily disabling a provider in T3 Code settings never drops that provider
 * while still ingesting newer buckets from active providers.
 */
function pickBestSummaryEntry(cacheObj) {
  const entries = Array.isArray(cacheObj?.entries) ? cacheObj.entries : [];
  const candidates = [];

  for (const entry of entries) {
    const summary = entry?.summary;
    if (!summary || !Array.isArray(summary.buckets)) continue;
    let granularity = 'day';
    let providerFilter = null;
    const enabledProviders = new Set();
    if (typeof entry.key === 'string') {
      try {
        const parsedKey = JSON.parse(entry.key);
        if (Array.isArray(parsedKey)) {
          granularity = parsedKey[3] ?? 'day';
          providerFilter = parsedKey[4] ?? null;
          const opts = parsedKey[5];
          if (opts && Array.isArray(opts.providerInstances)) {
            for (const inst of opts.providerInstances) {
              if (Array.isArray(inst) && inst[2] === true) {
                const norm = normalizeProvider(inst[0] ?? inst[1]);
                if (norm) enabledProviders.add(norm);
              }
            }
          }
        }
      } catch {
        // Ignore unparseable key.
      }
    }
    if (granularity !== 'day' || providerFilter !== null) continue;
    // Fallback if providerInstances wasn't present in key: infer from bucket providers
    if (enabledProviders.size === 0) {
      for (const b of summary.buckets) {
        const norm = normalizeProvider(b?.provider);
        if (norm) enabledProviders.add(norm);
      }
    }
    const since = typeof summary.sinceDay === 'string' ? summary.sinceDay : '';
    const until = typeof summary.untilDay === 'string' ? summary.untilDay : '';
    const spanDays =
      DATE_RE.test(since) && DATE_RE.test(until)
        ? Math.max(0, isoToDayNum(until) - isoToDayNum(since) + 1)
        : 0;
    const readAtMs = Date.parse(summary.readAt || '') || 0;
    candidates.push({ summary, spanDays, readAtMs, enabledProviders });
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => {
    const aFull = a.spanDays >= 85 ? 1 : 0;
    const bFull = b.spanDays >= 85 ? 1 : 0;
    if (bFull !== aFull) return bFull - aFull;
    if (b.readAtMs !== a.readAtMs) return b.readAtMs - a.readAtMs;
    return b.spanDays - a.spanDays;
  });

  // For each provider, take buckets from the freshest full-window entry where that provider was enabled
  const mergedBuckets = [];
  let latestReadAtMs = 0;
  let latestReadAt = null;
  let sinceDay = null;
  let untilDay = null;

  for (const prov of PROVIDERS) {
    const match = candidates.find((c) => c.enabledProviders.has(prov));
    if (!match) continue;
    for (const b of match.summary.buckets) {
      if (normalizeProvider(b?.provider) === prov) {
        mergedBuckets.push(b);
      }
    }
    if (match.readAtMs >= latestReadAtMs) {
      latestReadAtMs = match.readAtMs;
      latestReadAt = match.summary.readAt;
    }
    if (DATE_RE.test(match.summary.sinceDay || '')) {
      if (!sinceDay || match.summary.sinceDay < sinceDay) sinceDay = match.summary.sinceDay;
    }
    if (DATE_RE.test(match.summary.untilDay || '')) {
      if (!untilDay || match.summary.untilDay > untilDay) untilDay = match.summary.untilDay;
    }
  }

  const base = candidates[0].summary;
  return {
    ...base,
    readAt: latestReadAt || base.readAt,
    sinceDay: sinceDay || base.sinceDay,
    untilDay: untilDay || base.untilDay,
    buckets: mergedBuckets.length > 0 ? mergedBuckets : base.buckets,
  };
}

/**
 * Sessions per provider as T3 Code shows them (each session once per window), for every
 * 7, 30 or 90 day window in the cache that ends on `untilDay`.
 */
function sessionCountsFromCache(cacheObj, untilDay) {
  const out = {};
  for (const { summary } of cacheObj?.entries ?? []) {
    if (summary?.untilDay !== untilDay || !DATE_RE.test(summary.sinceDay || '')) continue;
    const span = isoToDayNum(untilDay) - isoToDayNum(summary.sinceDay) + 1;
    if (![7, 30, 90].includes(span) || !Array.isArray(summary.sources)) continue;
    const counts = Object.fromEntries(PROVIDERS.map((p) => [p, 0]));
    for (const source of summary.sources) {
      const provider = normalizeProvider(source?.fingerprint?.provider);
      if (provider) counts[provider] += roundInt(source.distinctSessions);
    }
    out[span] = counts;
  }
  return out;
}

/**
 * Extracts strictly privacy-safe per-(day, provider) aggregates from a T3 Code summary.
 */
function extractShardFromT3Summary(machineId, summary, sessionCounts = {}) {
  const days = {};
  for (const b of summary.buckets || []) {
    const day = typeof b?.day === 'string' ? b.day.slice(0, 10) : '';
    if (!DATE_RE.test(day)) continue;
    const provider = normalizeProvider(b.provider);
    if (!provider) continue;

    const t = b.totals || {};
    const inputUncached = roundInt(t.uncachedInputTokens);
    const inputCached = roundInt(t.cachedInputTokens);
    const cacheWrite = roundInt(t.cacheCreationTokens);
    const output = roundInt(t.outputTokens);
    const reasoning = Math.min(output, roundInt(t.reasoningTokens));
    const total = inputUncached + inputCached + cacheWrite + output;
    if (total <= 0 && num(b.costUsd) <= 0 && roundInt(b.records) <= 0) continue;

    const cat = b.categoryCostUsd || {};
    const piece = cleanBucket({
      total,
      inputUncached,
      inputCached,
      cacheWrite,
      output,
      reasoning,
      calls: roundInt(b.records),
      sessions: roundInt(b.sessions),
      costUsd: num(b.costUsd),
      cacheSavingsUsd: num(b.cacheSavingsUsd),
      costInputUsd: num(cat.input),
      costCacheReadUsd: num(cat.cacheRead),
      costCacheWriteUsd: num(cat.cacheWrite),
      costOutputUsd: num(cat.output),
      costFastUsd: num(b.fastCostUsd),
      costUltrafastUsd: num(b.ultrafastCostUsd),
      speedPremiumUsd: num(b.speedPremiumUsd),
    });

    if (!days[day]) days[day] = {};
    if (!days[day][provider]) days[day][provider] = createEmptyBucket();
    addBucket(days[day][provider], piece);
  }
  if (sessionCounts[90]) spreadSessions(days, sessionCounts, summary.untilDay);

  return {
    schemaVersion: 1,
    source: 't3-code',
    machineId,
    updatedAt:
      typeof summary.readAt === 'string' && Number.isFinite(Date.parse(summary.readAt))
        ? new Date(summary.readAt).toISOString()
        : new Date().toISOString(),
    coveredSince:
      typeof summary.sinceDay === 'string' && DATE_RE.test(summary.sinceDay)
        ? summary.sinceDay
        : null,
    coveredUntil:
      typeof summary.untilDay === 'string' && DATE_RE.test(summary.untilDay)
        ? summary.untilDay
        : null,
    days,
  };
}

/**
 * Monotonically merges a freshly scanned machine shard with its previously stored shard:
 * - Days strictly older than `fresh.coveredSince` are preserved untouched (protects Lifetime
 *   when T3 Code's 90-day rolling cache moves forward).
 * - Days inside the fresh window take fresh values unless their token count shrank, which means a
 *   local transcript was pruned/deleted. Cost alone may go down: T3 Code re-prices past days when
 *   a model's rate changes, and the site has to follow it.
 * - Shards read off the Usage page (`basis: 'usage-page'`) have rounded token counts. A day is then
 *   taken from one side as a whole, never mixed field by field, and exact cache data wins a tie.
 */
function mergeMachineShardMonotonic(existing, fresh) {
  if (!existing) return fresh;
  const freshIsPage = fresh.basis === 'usage-page';
  const existingIsPage = existing.basis === 'usage-page';
  const allDates = new Set([
    ...Object.keys(existing.days || {}),
    ...Object.keys(fresh.days || {}),
  ]);
  const sortedDates = Array.from(allDates).sort();
  const mergedDays = {};

  for (const date of sortedDates) {
    const eDay = existing.days?.[date] || {};
    const fDay = fresh.days?.[date] || {};
    const insideFreshWindow =
      Boolean(fresh.coveredSince) &&
      date >= fresh.coveredSince &&
      (!fresh.coveredUntil || date <= fresh.coveredUntil);

    const outDay = {};
    for (const provider of PROVIDERS) {
      const e = eDay[provider] ? cleanBucket(eDay[provider]) : null;
      const f = fDay[provider] ? cleanBucket(fDay[provider]) : null;
      if (e && !f) {
        outDay[provider] = e;
      } else if (!e && f) {
        outDay[provider] = f;
      } else if (e && f) {
        if (existingIsPage && !freshIsPage) {
          // Exact cache data replaces rounded Usage-page estimates unless tokens dropped far past page rounding slack.
          const pruned = f.total < e.total * (insideFreshWindow ? 0.9 : 0.99);
          outDay[provider] = pruned ? e : f;
        } else if (freshIsPage) {
          const shrank = f.total < e.total * 0.99;
          const sameDay = Math.abs(f.costUsd - e.costUsd) <= 0.01 && Math.abs(f.total - e.total) <= e.total * 0.01;
          outDay[provider] = shrank || (sameDay && !existingIsPage) ? e : f;
        } else if (insideFreshWindow && f.total >= e.total) {
          outDay[provider] = f;
        } else {
          // High-water monotonic guard
          const best = cleanBucket({
            total: Math.max(e.total, f.total),
            inputUncached: Math.max(e.inputUncached, f.inputUncached),
            inputCached: Math.max(e.inputCached, f.inputCached),
            cacheWrite: Math.max(e.cacheWrite, f.cacheWrite),
            output: Math.max(e.output, f.output),
            reasoning: Math.max(e.reasoning, f.reasoning),
            calls: Math.max(e.calls, f.calls),
            sessions: Math.max(e.sessions, f.sessions),
            costUsd: Math.max(e.costUsd, f.costUsd),
            cacheSavingsUsd: Math.max(e.cacheSavingsUsd, f.cacheSavingsUsd),
            costInputUsd: Math.max(e.costInputUsd, f.costInputUsd),
            costCacheReadUsd: Math.max(e.costCacheReadUsd, f.costCacheReadUsd),
            costCacheWriteUsd: Math.max(e.costCacheWriteUsd, f.costCacheWriteUsd),
            costOutputUsd: Math.max(e.costOutputUsd, f.costOutputUsd),
            costFastUsd: Math.max(e.costFastUsd, f.costFastUsd),
            costUltrafastUsd: Math.max(e.costUltrafastUsd, f.costUltrafastUsd),
            speedPremiumUsd: Math.max(e.speedPremiumUsd, f.speedPremiumUsd),
          });
          outDay[provider] = best;
        }
      }
    }
    if (Object.keys(outDay).length > 0) {
      mergedDays[date] = outDay;
    }
  }

  const existingSince = DATE_RE.test(existing.coveredSince || '') ? existing.coveredSince : null;
  const freshSince = DATE_RE.test(fresh.coveredSince || '') ? fresh.coveredSince : null;
  const coveredSince =
    existingSince && freshSince
      ? existingSince < freshSince
        ? existingSince
        : freshSince
      : existingSince || freshSince || null;

  const existingUntil = DATE_RE.test(existing.coveredUntil || '') ? existing.coveredUntil : null;
  const freshUntil = DATE_RE.test(fresh.coveredUntil || '') ? fresh.coveredUntil : null;
  const coveredUntil =
    existingUntil && freshUntil
      ? existingUntil > freshUntil
        ? existingUntil
        : freshUntil
      : existingUntil || freshUntil || null;

  return {
    schemaVersion: 1,
    source: 't3-code',
    ...(freshIsPage ? { basis: 'usage-page' } : {}),
    machineId: fresh.machineId,
    updatedAt:
      (Date.parse(fresh.updatedAt) || 0) >= (Date.parse(existing.updatedAt) || 0)
        ? fresh.updatedAt
        : existing.updatedAt,
    coveredSince,
    coveredUntil,
    days: mergedDays,
  };
}

function readRemoteJsonViaSsh(sshArgs, remoteCmd) {
  try {
    const out = execFileSync(
      'ssh',
      ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=5', ...sshArgs, remoteCmd],
      { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] },
    );
    return JSON.parse(out);
  } catch {
    return null;
  }
}

function resolveLocalMachineIdentity(config, machines, salt) {
  const args = process.argv.slice(2);
  const idIdx = args.indexOf('--machine-id');
  if (idIdx !== -1 && args[idIdx + 1]) {
    const machineId = args[idIdx + 1].trim();
    const matched = machines.find((m) => m.machineId === machineId);
    return {
      label: matched?.label || 'local-custom',
      machineId,
      pageNamePattern: matched?.pageNamePattern || null,
    };
  }
  const seedIdx = args.indexOf('--machine-seed');
  if (seedIdx !== -1 && args[seedIdx + 1]) {
    const machineId = machineHash(args[seedIdx + 1].trim(), salt);
    const matched = machines.find((m) => m.machineId === machineId);
    return {
      label: matched?.label || 'local-custom',
      machineId,
      pageNamePattern: matched?.pageNamePattern || null,
    };
  }

  if (process.env.T3_USAGE_MACHINE_ID?.trim()) {
    const machineId = process.env.T3_USAGE_MACHINE_ID.trim();
    const matched = machines.find((m) => m.machineId === machineId);
    return {
      label: matched?.label || 'local-env',
      machineId,
      pageNamePattern: matched?.pageNamePattern || null,
    };
  }
  if (process.env.T3_USAGE_MACHINE_SEED?.trim()) {
    const machineId = machineHash(process.env.T3_USAGE_MACHINE_SEED.trim(), salt);
    const matched = machines.find((m) => m.machineId === machineId);
    return {
      label: matched?.label || 'local-env',
      machineId,
      pageNamePattern: matched?.pageNamePattern || null,
    };
  }

  const host = os.hostname().toLowerCase();
  const hostMatched = machines.find((m) => m.hostMatch && host.includes(m.hostMatch));
  if (hostMatched) {
    return {
      label: `local-${hostMatched.label}`,
      machineId: hostMatched.machineId,
      pageNamePattern: hostMatched.pageNamePattern,
    };
  }

  if (config?.local && typeof config.local === 'object') {
    const machineId =
      typeof config.local.machineId === 'string' && config.local.machineId.trim()
        ? config.local.machineId.trim()
        : typeof config.local.seed === 'string' && config.local.seed.trim()
          ? machineHash(config.local.seed.trim(), salt)
          : null;
    if (machineId) {
      let pageNamePattern = null;
      try {
        pageNamePattern = compileRegex(config.local.pageNamePattern, 'i');
      } catch {
        pageNamePattern = null;
      }
      return {
        label:
          typeof config.local.label === 'string' && config.local.label.trim()
            ? config.local.label.trim()
            : 'local-config',
        machineId,
        pageNamePattern,
      };
    }
  }

  return {
    label: 'local-machine',
    machineId: machineHash(`${host}\0${os.platform()}\0${os.arch()}`, salt),
    pageNamePattern: null,
  };
}

async function fetchSourceCaches(page, config, machines, salt) {
  const localOnly = process.argv.includes('--local-only');
  const results = [];
  // T3 Code's own page fills in session counts for windows a cache no longer holds.
  const sessionCounts = (cache, summary, namePattern) => ({
    ...(namePattern && page?.untilDay === summary.untilDay
      ? sessionsFromPage(pageMachine(page, namePattern))
      : {}),
    ...sessionCountsFromCache(cache, summary.untilDay),
  });

  // 1. Local Sunny Code / T3 Code usage cache on this machine (prefer whichever was updated most recently)
  const localCandidates = [
    path.join(os.homedir(), '.sunnycode', 'userdata', 'usage-summary-cache-v1.json'),
    path.join(os.homedir(), '.t3', 'userdata', 'usage-summary-cache-v1.json'),
  ];
  let localPath = localCandidates[0];
  let bestMtime = -1;
  for (const candidate of localCandidates) {
    try {
      const st = await fs.stat(candidate);
      if (st.mtimeMs > bestMtime) {
        bestMtime = st.mtimeMs;
        localPath = candidate;
      }
    } catch {
      // Ignore missing cache candidate
    }
  }
  const localIdentity = resolveLocalMachineIdentity(config, machines, salt);
  try {
    const cache = JSON.parse(await fs.readFile(localPath, 'utf8'));
    const summary = pickBestSummaryEntry(cache);
    if (summary) {
      results.push({
        label: localIdentity.label,
        machineId: localIdentity.machineId,
        shard: extractShardFromT3Summary(
          localIdentity.machineId,
          summary,
          sessionCounts(cache, summary, localIdentity.pageNamePattern),
        ),
      });
    }
  } catch (err) {
    console.warn(`[sync-t3-usage] local T3 cache unreadable: ${err.message}`);
  }

  if (localOnly) {
    return results;
  }

  // 2. Optional remote peers configured locally via ~/.config/t3-usage-sync/peers.json
  //    or T3_USAGE_PEERS_FILE / T3_USAGE_PEERS_JSON.
  const remotePeers = machines.filter(
    (peer) =>
      peer.machineId !== localIdentity.machineId &&
      (peer.ssh.length > 0 || (peer.usagePageFallback && peer.pageNamePattern)),
  );
  if (remotePeers.length === 0) {
    console.log('[sync-t3-usage] no remote peers configured; skipping remote sync');
    return results;
  }

  for (const peer of remotePeers) {
    let remoteCache = null;
    for (const attempt of peer.ssh) {
      remoteCache = readRemoteJsonViaSsh(attempt.args, attempt.command);
      if (remoteCache) break;
    }

    if (remoteCache) {
      const summary = pickBestSummaryEntry(remoteCache);
      if (summary) {
        results.push({
          label: `remote-${peer.label}`,
          machineId: peer.machineId,
          shard: extractShardFromT3Summary(
            peer.machineId,
            summary,
            sessionCounts(remoteCache, summary, peer.pageNamePattern),
          ),
        });
      }
      continue;
    }

    if (peer.usagePageFallback && peer.pageNamePattern) {
      const machine = pageMachine(page, peer.pageNamePattern);
      let read = null;
      try {
        read = machine ? daysFromPage(page, machine, results.map((r) => r.shard.days)) : null;
      } catch (err) {
        console.warn(`[sync-t3-usage] Usage page snapshot not usable for ${peer.label}: ${err.message}`);
      }
      if (read) {
        const days = Object.fromEntries(
          Object.entries(read.days).map(([date, day]) => [
            date,
            Object.fromEntries(Object.entries(day).map(([p, b]) => [p, cleanBucket(b)])),
          ]),
        );
        results.push({
          label: `usage-page-${peer.label}`,
          machineId: peer.machineId,
          shard: {
            schemaVersion: 1,
            source: 't3-code',
            basis: 'usage-page',
            machineId: peer.machineId,
            updatedAt: new Date(page.readAt).toISOString(),
            coveredSince: read.since,
            coveredUntil: read.until,
            days,
          },
        });
      } else {
        console.log(
          `[sync-t3-usage] peer ${peer.label} not reachable and not on the Usage page; preserving existing shard`,
        );
      }
    } else {
      console.log(`[sync-t3-usage] peer ${peer.label} unreachable; preserving existing shard`);
    }
  }

  return results;
}

/**
 * Seeds historical pre-T3 days (strictly earlier than `cutoffDate`) from data/ai-usage.json
 * so Lifetime preserves the earlier Jul–Sep 2026 coding history without touching T3 Code's
 * exact 90-day window.
 */
async function buildPreT3HistoryDays(cutoffDate) {
  if (!cutoffDate) return {};
  try {
    const legacy = JSON.parse(await fs.readFile(LEGACY_TOKENHEAT_PATH, 'utf8'));
    const out = {};
    const provRatios = {};
    for (const p of PROVIDERS) {
      const lp = legacy.providers?.[p];
      const tot = num(lp?.totalTokens);
      provRatios[p] =
        tot > 0
          ? {
              uncached: num(lp.inputUncached) / tot,
              cached: num(lp.inputCached) / tot,
              write: num(lp.cacheWrite) / tot,
              output: num(lp.outputTokens) / tot,
              reasoning: num(lp.thinkingTokens) / tot,
              sessionsPerDay: num(lp.activeDays) > 0 ? num(lp.sessions) / num(lp.activeDays) : 1,
            }
          : null;
    }

    for (const row of legacy.daily || []) {
      const date = typeof row?.date === 'string' ? row.date.slice(0, 10) : '';
      if (!DATE_RE.test(date) || date >= cutoffDate) continue;
      const dayTotal = num(row.total);
      if (dayTotal <= 0) continue;

      const dayEntry = {};
      for (const p of PROVIDERS) {
        const tok = num(row[p]);
        if (tok <= 0) continue;
        const ratios = provRatios[p];
        const r = LEGACY_RATES_PER_M[p];
        const share = dayTotal > 0 ? tok / dayTotal : 0;

        const inputUncached = ratios ? Math.round(tok * ratios.uncached) : 0;
        const inputCached = ratios ? Math.round(tok * ratios.cached) : 0;
        const cacheWrite = ratios ? Math.round(tok * ratios.write) : 0;
        const output = Math.round(num(row.output) * share) || (ratios ? Math.round(tok * ratios.output) : 0);
        const reasoning = ratios ? Math.min(output, Math.round(tok * ratios.reasoning)) : 0;

        const costInputUsd = (inputUncached / 1e6) * r.input;
        const costCacheReadUsd = (inputCached / 1e6) * r.cacheRead;
        const costCacheWriteUsd = (cacheWrite / 1e6) * r.cacheWrite;
        const costOutputUsd = (output / 1e6) * r.output;
        const costUsd = costInputUsd + costCacheReadUsd + costCacheWriteUsd + costOutputUsd;
        const cacheSavingsUsd = (inputCached / 1e6) * Math.max(0, r.input - r.cacheRead);

        dayEntry[p] = cleanBucket({
          total: tok,
          inputUncached,
          inputCached,
          cacheWrite,
          output,
          reasoning,
          calls: Math.max(1, Math.round(num(row.calls) * share)),
          sessions: Math.max(1, Math.round(ratios?.sessionsPerDay || 1)),
          costUsd,
          cacheSavingsUsd,
          costInputUsd,
          costCacheReadUsd,
          costCacheWriteUsd,
          costOutputUsd,
          costFastUsd: 0,
          costUltrafastUsd: 0,
          speedPremiumUsd: 0,
        });
      }

      if (Object.keys(dayEntry).length > 0) {
        out[date] = dayEntry;
      }
    }
    return out;
  } catch {
    return {};
  }
}

function computeStreaks(sortedDates, asOfDate) {
  if (sortedDates.length === 0) {
    return { activeDays: 0, longestStreakDays: 0, currentStreakDays: 0 };
  }
  const nums = Array.from(new Set(sortedDates)).sort().map(isoToDayNum);
  const set = new Set(nums);
  let longest = 1;
  let run = 1;
  for (let i = 1; i < nums.length; i += 1) {
    if (nums[i] === nums[i - 1] + 1) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }
  const ref = DATE_RE.test(asOfDate || '') ? isoToDayNum(asOfDate) : nums[nums.length - 1];
  let current = 0;
  let cursor = set.has(ref) ? ref : set.has(ref - 1) ? ref - 1 : null;
  while (cursor !== null && set.has(cursor)) {
    current += 1;
    cursor -= 1;
  }
  return { activeDays: nums.length, longestStreakDays: longest, currentStreakDays: current };
}

function summarizeAgg(agg, activeDates, peakDay, asOfDate, extra = {}) {
  const denom = agg.inputCached + agg.inputUncached + agg.cacheWrite;
  const cacheHitRatePct = denom > 0 ? Math.round((agg.inputCached / denom) * 10000) / 100 : 0;
  const streaks = computeStreaks(activeDates, asOfDate);
  const costStandardUsd = roundUsd(Math.max(0, agg.costUsd - agg.costFastUsd - agg.costUltrafastUsd));

  return {
    ...extra,
    totalTokens: agg.total,
    inputUncached: agg.inputUncached,
    inputCached: agg.inputCached,
    cacheWrite: agg.cacheWrite,
    outputTokens: agg.output,
    reasoningTokens: agg.reasoning,
    cacheHitRatePct,
    apiCalls: agg.calls,
    sessions: agg.sessions,
    activeDays: streaks.activeDays,
    longestStreakDays: streaks.longestStreakDays,
    currentStreakDays: streaks.currentStreakDays,
    costUsd: roundUsd(agg.costUsd),
    cacheSavingsUsd: roundUsd(agg.cacheSavingsUsd),
    costInputUsd: roundUsd(agg.costInputUsd),
    costCacheReadUsd: roundUsd(agg.costCacheReadUsd),
    costCacheWriteUsd: roundUsd(agg.costCacheWriteUsd),
    costOutputUsd: roundUsd(agg.costOutputUsd),
    costStandardUsd,
    costFastUsd: roundUsd(agg.costFastUsd),
    costUltrafastUsd: roundUsd(agg.costUltrafastUsd),
    speedPremiumUsd: roundUsd(agg.speedPremiumUsd),
    peakDay,
  };
}

function buildMergedLedger(shards, legacyDays, primaryMachineId = null) {
  const rankedEnvs = [...shards]
    .sort((a, b) => {
      const aPrimary = primaryMachineId && a.machineId === primaryMachineId ? 0 : 1;
      const bPrimary = primaryMachineId && b.machineId === primaryMachineId ? 0 : 1;
      if (aPrimary !== bPrimary) return aPrimary - bPrimary;
      const aId = String(a.machineId || '');
      const bId = String(b.machineId || '');
      return aId < bId ? -1 : aId > bId ? 1 : 0;
    })
    .map((shard, idx) => ({
      id: `env_${idx + 1}`,
      label: `Environment ${idx + 1}`,
      shard,
      isPrimaryLegacyHost: (primaryMachineId && shard.machineId === primaryMachineId) || idx === 0,
      agg: createEmptyBucket(),
      activeDates: [],
    }));
  const hasExplicitPrimary = Boolean(
    primaryMachineId && rankedEnvs.some((e) => e.shard.machineId === primaryMachineId),
  );
  if (hasExplicitPrimary) {
    for (const env of rankedEnvs) {
      env.isPrimaryLegacyHost = env.shard.machineId === primaryMachineId;
    }
  }

  const allDatesSet = new Set(Object.keys(legacyDays));
  let latestUpdatedMs = 0;
  for (const env of rankedEnvs) {
    const ms = Date.parse(env.shard.updatedAt || '') || 0;
    if (ms > latestUpdatedMs) latestUpdatedMs = ms;
    for (const d of Object.keys(env.shard.days || {})) allDatesSet.add(d);
  }
  const sortedDates = Array.from(allDatesSet).sort();
  const updatedAt = latestUpdatedMs > 0 ? new Date(latestUpdatedMs).toISOString() : new Date().toISOString();
  // T3 Code counts its windows back from the day it was read, also when that day has no usage yet.
  const asOfDate =
    [sortedDates[sortedDates.length - 1], ...rankedEnvs.map((e) => e.shard.coveredUntil)]
      .filter((d) => DATE_RE.test(d || ''))
      .sort()
      .pop() || updatedAt.slice(0, 10);

  const totalAgg = createEmptyBucket();
  const overallActiveDates = [];
  let overallPeak = { date: null, total: 0, costUsd: 0 };

  const provAgg = Object.fromEntries(PROVIDERS.map((p) => [p, createEmptyBucket()]));
  const provActiveDates = Object.fromEntries(PROVIDERS.map((p) => [p, []]));
  const provPeak = Object.fromEntries(
    PROVIDERS.map((p) => [p, { date: null, total: 0, costUsd: 0 }]),
  );

  const daily = [];

  for (const date of sortedDates) {
    const dayByEnv = {};
    const pDayMap = Object.fromEntries(PROVIDERS.map((p) => [p, createEmptyBucket()]));
    const pHasData = Object.fromEntries(PROVIDERS.map((p) => [p, false]));

    for (let envIdx = 0; envIdx < rankedEnvs.length; envIdx += 1) {
      const env = rankedEnvs[envIdx];
      const envProviders = {};
      const envDayAgg = createEmptyBucket();

      for (const provider of PROVIDERS) {
        const ep = createEmptyBucket();
        let hasEp = false;

        if (env.isPrimaryLegacyHost && legacyDays[date]?.[provider]) {
          addBucket(ep, cleanBucket(legacyDays[date][provider]));
          hasEp = true;
        }
        const contrib = env.shard.days?.[date]?.[provider];
        if (contrib) {
          addBucket(ep, cleanBucket(contrib));
          hasEp = true;
        }

        if (hasEp && (ep.total > 0 || ep.costUsd > 0 || ep.calls > 0)) {
          const cleanEp = cleanBucket(ep);
          envProviders[provider] = cleanEp;
          addBucket(envDayAgg, cleanEp);
          addBucket(pDayMap[provider], cleanEp);
          pHasData[provider] = true;
        }
      }

      if (Object.keys(envProviders).length > 0) {
        dayByEnv[env.id] = envProviders;
        const cleanEnvDay = cleanBucket(envDayAgg);
        addBucket(env.agg, cleanEnvDay);
        env.activeDates.push(date);
      }
    }

    const dayAgg = createEmptyBucket();
    const dayProviders = {};

    for (const provider of PROVIDERS) {
      const pDay = pDayMap[provider];
      if (pHasData[provider] && (pDay.total > 0 || pDay.costUsd > 0 || pDay.calls > 0)) {
        const cleanP = cleanBucket(pDay);
        dayProviders[provider] = cleanP;
        addBucket(dayAgg, cleanP);
        addBucket(provAgg[provider], cleanP);
        if (cleanP.total > 0 || cleanP.costUsd > 0) {
          provActiveDates[provider].push(date);
          if (
            cleanP.costUsd > provPeak[provider].costUsd ||
            (cleanP.costUsd === provPeak[provider].costUsd && cleanP.total > provPeak[provider].total)
          ) {
            provPeak[provider] = { date, total: cleanP.total, costUsd: cleanP.costUsd };
          }
        }
      }
    }

    if (dayAgg.total > 0 || dayAgg.costUsd > 0 || dayAgg.calls > 0) {
      const cleanDay = cleanBucket(dayAgg);
      addBucket(totalAgg, cleanDay);
      overallActiveDates.push(date);
      if (
        cleanDay.costUsd > overallPeak.costUsd ||
        (cleanDay.costUsd === overallPeak.costUsd && cleanDay.total > overallPeak.total)
      ) {
        overallPeak = { date, total: cleanDay.total, costUsd: cleanDay.costUsd };
      }

      daily.push({
        date,
        ...cleanDay,
        providers: dayProviders,
        byEnv: dayByEnv,
      });
    }
  }

  const providers = {};
  for (const p of PROVIDERS) {
    providers[p] = summarizeAgg(provAgg[p], provActiveDates[p], provPeak[p], asOfDate, {
      label: PROVIDER_LABELS[p],
    });
  }

  const environmentList = rankedEnvs.map((env) => ({
    id: env.id,
    label: env.label,
    updatedAt:
      typeof env.shard.updatedAt === 'string' && Number.isFinite(Date.parse(env.shard.updatedAt))
        ? new Date(env.shard.updatedAt).toISOString()
        : updatedAt,
    activeDays: env.activeDates.length,
    sessions: env.agg.sessions,
    costUsd: roundUsd(env.agg.costUsd),
    totalTokens: env.agg.total,
  }));

  const envCount = rankedEnvs.length;
  return {
    schemaVersion: 1,
    source: 't3-code',
    updatedAt,
    scopeNote:
      envCount > 1
        ? `Live T3 Code usage across ${envCount} environments`
        : 'Live T3 Code usage telemetry',
    environments: envCount,
    environmentList,
    window: {
      start: sortedDates[0] || asOfDate,
      end: asOfDate,
    },
    totals: summarizeAgg(totalAgg, overallActiveDates, overallPeak, asOfDate),
    providers,
    daily,
  };
}

function assertPrivacyClean(label, jsonText, patterns = BASE_FORBIDDEN_PATTERNS) {
  const hits = patterns.filter((p) => p.re.test(jsonText)).map((p) => p.name);
  if (hits.length > 0) {
    throw new Error(`Privacy check FAILED for ${label}: matched ${hits.join(', ')}`);
  }
}

async function loadExistingShards() {
  const map = new Map();
  try {
    const names = (await fs.readdir(MACHINES_DIR)).filter((n) => n.endsWith('.json')).sort();
    for (const name of names) {
      const full = path.join(MACHINES_DIR, name);
      const obj = JSON.parse(await fs.readFile(full, 'utf8'));
      if (obj?.machineId) {
        map.set(obj.machineId, obj);
      }
    }
  } catch {
    // Directory may not exist yet.
  }
  return map;
}

function resolvePrimaryMachineId(config, machines, salt) {
  if (typeof config?.primaryMachineId === 'string' && config.primaryMachineId.trim()) {
    return config.primaryMachineId.trim();
  }
  if (typeof config?.primarySeed === 'string' && config.primarySeed.trim()) {
    return machineHash(config.primarySeed.trim(), salt);
  }
  const primaryEntry = machines.find((m) => m.primary);
  return primaryEntry ? primaryEntry.machineId : null;
}

async function main() {
  await fs.mkdir(MACHINES_DIR, { recursive: true });
  const config = await loadSyncConfig();
  const salt =
    (typeof config?.machineSalt === 'string' && config.machineSalt.trim()) ||
    process.env.T3_USAGE_MACHINE_SALT?.trim() ||
    DEFAULT_MACHINE_SALT;
  const machines = normalizeConfiguredMachines(config, salt);
  const shardPatterns = await loadForbiddenPatterns(config);
  const publicLedgerPatterns = [...shardPatterns, ...PUBLIC_LEDGER_EXTRA_PATTERNS];
  const primaryMachineId = resolvePrimaryMachineId(config, machines, salt);

  const existingShards = await loadExistingShards();
  const page = await loadPageSnapshot(PAGE_SNAPSHOT_PATH);
  const fetched = await fetchSourceCaches(page, config, machines, salt);

  if (fetched.length === 0 && existingShards.size === 0) {
    throw new Error('No T3 Code usage-summary-cache-v1.json sources found locally or remotely');
  }

  for (const item of fetched) {
    const mergedShard = mergeMachineShardMonotonic(existingShards.get(item.machineId), item.shard);
    const serialized = `${JSON.stringify(mergedShard, null, 2)}\n`;
    assertPrivacyClean(`shard:${item.machineId}`, serialized, shardPatterns);
    await fs.writeFile(path.join(MACHINES_DIR, `${item.machineId}.json`), serialized, 'utf8');
    existingShards.set(item.machineId, mergedShard);
    console.log(
      `[sync-t3-usage] updated ${item.label} -> ${item.machineId}.json (${Object.keys(mergedShard.days).length} days)`,
    );
  }

  const allShards = Array.from(existingShards.values()).sort((a, b) =>
    a.machineId.localeCompare(b.machineId),
  );

  // Determine earliest T3 Code covered date across all shards so legacy pre-T3 seed never overlaps.
  let earliestT3Date = null;
  for (const shard of allShards) {
    const candidates = [shard.coveredSince, ...Object.keys(shard.days || {})].filter((d) =>
      DATE_RE.test(d || ''),
    );
    for (const d of candidates) {
      if (!earliestT3Date || d < earliestT3Date) earliestT3Date = d;
    }
  }

  const legacyDays = await buildPreT3HistoryDays(earliestT3Date);
  const ledger = buildMergedLedger(allShards, legacyDays, primaryMachineId);
  const ledgerJson = `${JSON.stringify(ledger, null, 2)}\n`;
  assertPrivacyClean('data/t3-usage.json', ledgerJson, publicLedgerPatterns);
  await fs.writeFile(OUT_LEDGER_PATH, ledgerJson, 'utf8');

  console.log(
    `[sync-t3-usage] wrote data/t3-usage.json (${ledger.environments} envs, ${ledger.daily.length} active days, $${ledger.totals.costUsd.toFixed(2)}, ${(ledger.totals.totalTokens / 1e9).toFixed(2)}B tokens, privacy audit OK)`,
  );

  const onPage = (id) =>
    machines.some((m) => m.machineId === id && m.pageNamePattern && pageMachine(page, m.pageNamePattern));
  const check =
    page && !process.argv.includes('--local-only')
      ? compareWithPage(page, ledger, allShards.filter((s) => !onPage(s.machineId)).map((s) => s.days))
      : null;
  if (check) {
    if (check.leftOut) console.log('[sync-t3-usage] a machine was offline in T3 Code; compared without it');
    console.log(
      `[sync-t3-usage] 90 day check: ${check.ok ? 'MATCH' : 'MISMATCH'}, site $${check.site.cost.toFixed(2)} / ${check.site.sessions} sessions, T3 Code $${check.t3.cost.toFixed(2)} / ${check.t3.sessions} sessions`,
    );
  } else {
    console.log('[sync-t3-usage] 90 day check: skipped, no fresh Usage page snapshot');
  }
}

main().catch((err) => {
  console.error('[sync-t3-usage] failed:', err);
  process.exit(1);
});
