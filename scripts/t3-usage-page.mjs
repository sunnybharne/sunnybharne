// Turns a local snapshot of T3 Code's own Usage page into the same per-day numbers the sync
// script gets from a usage cache.
//
// Why it exists: T3 Code shows usage for every connected machine, but each machine keeps its cache
// to itself. A laptop that cannot be reached over SSH was therefore missing from the site while
// T3 Code showed it. The snapshot is written by a local reader outside this repo and never committed.
//
// What the page gives, and how exact it is:
// - cost per provider and day, to the cent (exact)
// - tokens per provider and day, rounded by the page to about three digits
// - token, cost-type and speed splits per provider for the last 7, 30 and 90 days, not per day.
//   Each day gets its share of the split of the stretch it falls in, so 7, 30 and 90 day totals
//   match T3 Code while a single day's split is an estimate.

import fs from 'node:fs/promises';

const MS_PER_DAY = 86_400_000;
const WINDOWS = [7, 30, 90];
const MAX_AGE_MS = 12 * 3_600_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const PAGE_PROVIDERS = { codex: 'Codex', antigravity: 'Antigravity', claude: 'Claude Code' };
const TOKEN_UNITS = { '': 1, K: 1e3, M: 1e6, B: 1e9, T: 1e12 };

const sum = (list) => list.reduce((acc, v) => acc + v, 0);
const micro = (usd) => Math.round(usd * 1e6);

function addDays(iso, n) {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + n * MS_PER_DAY).toISOString().slice(0, 10);
}

export function parseUsd(text) {
  const m = /^<?\$([\d,]+(?:\.\d+)?)$/.exec(String(text).trim());
  if (!m) throw new Error(`not a dollar amount: ${text}`);
  return Number(m[1].replaceAll(',', ''));
}

/** Returns the value and half of the last shown digit, i.e. how far the real value can be off. */
export function parseTokens(text) {
  const m = /^([\d,]+)(?:\.(\d+))?([KMBT]?)$/.exec(String(text).trim());
  if (!m) throw new Error(`not a token count: ${text}`);
  const unit = TOKEN_UNITS[m[3]];
  const value = Number(`${m[1].replaceAll(',', '')}.${m[2] || 0}`) * unit;
  return { value, slack: unit === 1 ? 0 : (unit / 10 ** (m[2]?.length || 0)) / 2 };
}

function parseSessions(text) {
  const m = /^([\d,]+) sessions?$/.exec(String(text).trim());
  return m ? Number(m[1].replaceAll(',', '')) : null;
}

/** Splits `total` whole units over `weights`, largest remainder first, so the parts add up exactly. */
export function apportion(total, weights) {
  const all = sum(weights);
  if (total <= 0 || all <= 0) return weights.map(() => 0);
  const exact = weights.map((w) => (total * w) / all);
  const parts = exact.map(Math.floor);
  const order = exact
    .map((v, i) => [v - parts[i], i])
    .filter(([, i]) => weights[i] > 0)
    .sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  let left = Math.round(total) - sum(parts);
  for (let k = 0; left > 0; k = (k + 1) % order.length, left -= 1) parts[order[k][1]] += 1;
  return parts;
}

// --- reading one captured view -------------------------------------------------------------------

/** Label/value pairs of one section, e.g. "Cost by type" -> { Input: '$1.00', Output: '$2.00' }. */
function section(text, title, ends) {
  const start = text.indexOf(title);
  if (start < 0) return {};
  const out = {};
  let label = null;
  for (const item of text.slice(start + 1)) {
    if (ends.includes(item)) break;
    if (item === ',' || /^<?[\d.]+%$/.test(item)) continue;
    if (label === null) label = item;
    else {
      out[label] = item;
      label = null;
    }
  }
  return out;
}

function providerSessions(shot) {
  const out = {};
  for (const [key, label] of Object.entries(PAGE_PROVIDERS)) {
    const at = shot.text.findIndex((t, i) => t === label && parseSessions(shot.text[i + 1] ?? '') !== null);
    out[key] = at < 0 ? 0 : parseSessions(shot.text[at + 1]);
  }
  return out;
}

function headline(shot) {
  return { cost: parseUsd(shot.text[1]), sessions: parseSessions(shot.text[2]) };
}

/** One value per day, oldest first. Refuses a table whose dates are not the expected ones. */
function dailyColumn(shot, untilDay, provider, parse) {
  const [header, ...rows] = shot.daily;
  const column = header.indexOf(PAGE_PROVIDERS[provider]);
  if (rows.length !== shot.days) throw new Error(`expected ${shot.days} days, got ${rows.length}`);
  return rows.map((row, i) => {
    const date = addDays(untilDay, i + 1 - rows.length);
    const label = `${MONTHS[Number(date.slice(5, 7)) - 1]} ${Number(date.slice(8, 10))}`;
    if (row[0] !== label) throw new Error(`expected ${label}, page says ${row[0]}`);
    return column < 0 ? null : parse(row[column]);
  });
}

// --- undoing the page's rounding -----------------------------------------------------------------
// Every figure on the page is rounded, so it stands for a range. The same day shows up for this
// machine and for all machines together; both ranges have to hold, and so do the window totals.

const usdRange = (text) => [micro(parseUsd(text)) - 5_000, micro(parseUsd(text)) + 5_000];
const tokenRange = (text) => {
  const { value, slack } = parseTokens(text);
  return [value - slack, value + slack];
};
const shift = ([lo, hi], by) => [lo + by, hi + by];
/** The part both ranges share, or the first one when they disagree (the other was read later). */
const overlap = (a, b) => {
  const both = [Math.max(a[0], b[0]), Math.min(a[1], b[1])];
  return both[0] < both[1] ? both : a;
};
const nearestInside = (v, [lo, hi]) => {
  const pad = (hi - lo) * 0.05;
  return Math.min(Math.max(v, lo + pad), hi - pad);
};

/** Picks one value inside each range so that their sum lands inside `total`. */
function pick(ranges, total) {
  const middles = ranges.map(([lo, hi]) => (lo + hi) / 2);
  const gap = nearestInside(sum(middles), total) - sum(middles);
  const room = sum(ranges.map(([lo, hi]) => (hi - lo) / 2));
  const share = Math.min(0.95, Math.abs(gap) / (room || 1)) * Math.sign(gap);
  return middles.map((v, i) => v + (share * (ranges[i][1] - ranges[i][0])) / 2);
}

/** Picks a value for each day so that the 7, 30 and 90 day sums land inside their ranges. */
function fitDays(dayRanges, windowRanges) {
  const values = [];
  for (const days of WINDOWS) {
    const newer = sum(values);
    const stretch = dayRanges.slice(90 - days, 90 - values.length);
    values.unshift(...pick(stretch, shift(windowRanges[days], -newer)));
  }
  return values.map(Math.round);
}

// --- one machine ---------------------------------------------------------------------------------

const SECTION_ENDS = {
  Totals: ['Cost by type', 'Tokens by type', 'Breakdown'],
  'Cost by type': ['Cost by speed', 'Breakdown'],
  'Cost by speed': ['Breakdown'],
  'Tokens by type': ['Breakdown'],
};
const shown = (shot, title, label) => (shot ? section(shot.text, title, SECTION_ENDS[title])[label] : undefined);

// Money figures on the page and the bucket field each one belongs to.
const TYPES = {
  costInputUsd: ['Cost by type', 'Input'],
  costCacheReadUsd: ['Cost by type', 'Cache read'],
  costCacheWriteUsd: ['Cost by type', 'Cache write'],
  costOutputUsd: ['Cost by type', 'Output'],
};
const EXTRAS = {
  cacheSavingsUsd: ['Totals', 'Cache savings'],
  costFastUsd: ['Cost by speed', 'Fast'],
  costUltrafastUsd: ['Cost by speed', 'Ultrafast'],
  speedPremiumUsd: ['Cost by speed', 'Premium'],
};

/** The cost next to a provider's name on a page that lists several, or the headline cost. */
function costText(shot, provider) {
  if (!shot || !provider) return shot?.text[1];
  const at = shot.text.findIndex((t, i) => t === PAGE_PROVIDERS[provider] && parseSessions(shot.text[i + 1] ?? '') !== null);
  return at < 0 ? undefined : shot.text[at + 2];
}

/**
 * This machine's money per provider for one window, in millionths of a dollar. Each figure stays
 * inside its own rounding, and together with the other machines adds up to T3 Code's overall figure.
 */
function windowMoney(page, machine, elsewhere, days) {
  const providers = Object.keys(PAGE_PROVIDERS);
  const shotOf = (name) => machine.shots.find((s) => s.days === days && s.metric === 'cost' && s.provider === name);
  const own = shotOf('all');
  const everywhere = page.all.find((s) => s.days === days);
  const oldest = addDays(page.untilDay, 1 - days);
  const otherBuckets = elsewhere.flatMap((list) =>
    Object.entries(list).flatMap(([date, day]) => (date >= oldest && date <= page.untilDay ? Object.entries(day) : [])),
  );
  const rest = (field, only) =>
    sum(otherBuckets.filter(([p]) => !only || p === only).map(([, bucket]) => micro(bucket[field])));
  const range = (mine, all, others) => {
    if (mine === undefined) return [0, 0];
    return all === undefined ? usdRange(mine) : overlap(usdRange(mine), shift(usdRange(all), -others));
  };

  const cost = pick(
    providers.map((p) => range(costText(own, p), costText(everywhere, p), rest('costUsd', p))),
    range(costText(own), costText(everywhere), rest('costUsd')),
  );
  const out = Object.fromEntries(providers.map((p, i) => [p, { costUsd: cost[i] }]));
  const ranges = (at) => providers.map((p) => range(shown(shotOf(PAGE_PROVIDERS[p]), ...at)));
  const total = (field, at) => range(shown(own, ...at), shown(everywhere, ...at), rest(field));

  for (const [field, at] of Object.entries(EXTRAS)) {
    pick(ranges(at), total(field, at)).forEach((v, i) => {
      out[providers[i]][field] = v;
    });
  }
  // The four cost types of a provider also have to add up to its cost, so settle the machine's types
  // first, then the smaller providers, and give the largest provider what is left.
  const fields = Object.keys(TYPES);
  const columns = pick(fields.map((f) => total(f, TYPES[f])), [sum(cost), sum(cost)]);
  const byType = fields.map((f) => ranges(TYPES[f]));
  const largest = cost.indexOf(Math.max(...cost));
  providers.forEach((p, i) => {
    if (i === largest) return;
    pick(byType.map((r) => r[i]), [cost[i], cost[i]]).forEach((v, k) => {
      out[p][fields[k]] = v;
      columns[k] -= v;
    });
  });
  fields.forEach((f, k) => {
    out[providers[largest]][f] = Math.max(0, columns[k]);
  });
  return out;
}

function windowCounts(costShot, tokenShot) {
  const tok = (title, label) => {
    const text = shown(tokenShot, title, label);
    return text === undefined ? 0 : parseTokens(text).value;
  };
  return {
    sessions: costShot ? headline(costShot).sessions : 0,
    inputUncached: tok('Totals', 'Uncached input'),
    cacheWrite: tok('Tokens by type', 'Cache write'),
    output: tok('Totals', 'Output'),
    reasoning: tok('Tokens by type', 'Thinking'),
  };
}

function providerDays(page, machine, elsewhere, provider, money) {
  const { untilDay } = page;
  const find = (days, metric) =>
    machine.shots.find((s) => s.days === days && s.metric === metric && s.provider === PAGE_PROVIDERS[provider]);
  if (!find(90, 'cost') || !find(90, 'tokens')) return {};
  const upTo = Object.fromEntries(
    WINDOWS.map((d) => [d, { ...money[d][provider], ...windowCounts(find(d, 'cost'), find(d, 'tokens')) }]),
  );
  const dates = Array.from({ length: 90 }, (_, i) => addDays(untilDay, i - 89));

  const everywhere = page.all.find((s) => s.days === 90);
  const allDays = everywhere ? dailyColumn(everywhere, untilDay, provider, usdRange) : [];
  const ownDays = dailyColumn(find(90, 'cost'), untilDay, provider, (v) => (parseUsd(v) === 0 ? [0, 0] : usdRange(v)));
  const costs = fitDays(
    ownDays.map((own, i) => {
      const others = sum(elsewhere.map((days) => micro(days[dates[i]]?.[provider]?.costUsd ?? 0)));
      return own[1] > 0 && allDays[i] ? overlap(own, shift(allDays[i], -others)) : own;
    }),
    Object.fromEntries(WINDOWS.map((d) => [d, [upTo[d].costUsd, upTo[d].costUsd]])),
  );
  const tokens = fitDays(
    dailyColumn(find(90, 'tokens'), untilDay, provider, tokenRange),
    Object.fromEntries(
      WINDOWS.map((d) => {
        const shot = find(d, 'tokens');
        if (!shot) return [d, [0, 0]];
        const rest = upTo[d].inputUncached + upTo[d].cacheWrite + upTo[d].output;
        const cached = shown(shot, 'Totals', 'Cached input');
        const range =
          cached === undefined
            ? tokenRange(shot.text[1])
            : overlap(tokenRange(shot.text[1]), shift(tokenRange(cached), rest));
        return [d, range];
      }),
    ),
  );

  const out = {};
  let newer = null;
  let from = 90;
  for (const days of WINDOWS) {
    const to = from;
    from = 90 - days;
    // This stretch (days 1-7, 8-30 or 31-90 back) is its window minus the shorter window inside it.
    const part = Object.fromEntries(
      Object.entries(upTo[days]).map(([k, v]) => [k, Math.max(0, v - (newer ? newer[k] : 0))]),
    );
    newer = upTo[days];

    const idx = Array.from({ length: to - from }, (_, i) => from + i).filter((i) => tokens[i] > 0 || costs[i] > 0);
    const costSum = sum(idx.map((i) => costs[i])) || 1;
    const tokenSum = sum(idx.map((i) => tokens[i])) || 1;
    const typeSum = sum(Object.keys(TYPES).map((f) => part[f])) || 1;
    const sessions = apportion(part.sessions, idx.map((i) => tokens[i] + 1));

    idx.forEach((i, k) => {
      const count = (field) => Math.round((part[field] * tokens[i]) / tokenSum);
      const extra = (field) => (part[field] * costs[i]) / costSum / 1e6;
      const type = (field) => Math.floor((part[field] * costs[i]) / typeSum);
      const [inputUncached, cacheWrite, output] = ['inputUncached', 'cacheWrite', 'output'].map(count);
      const [costInput, costWrite, costOutput] = ['costInputUsd', 'costCacheWriteUsd', 'costOutputUsd'].map(type);
      out[dates[i]] = {
        total: tokens[i],
        inputUncached,
        // Cached input is by far the largest figure, so it takes the remainder.
        inputCached: Math.max(0, tokens[i] - inputUncached - cacheWrite - output),
        cacheWrite,
        output,
        reasoning: Math.min(output, count('reasoning')),
        calls: 0, // not shown on the page
        sessions: sessions[k],
        costUsd: costs[i] / 1e6,
        cacheSavingsUsd: extra('cacheSavingsUsd'),
        costInputUsd: costInput / 1e6,
        costCacheReadUsd: (costs[i] - costInput - costWrite - costOutput) / 1e6,
        costCacheWriteUsd: costWrite / 1e6,
        costOutputUsd: costOutput / 1e6,
        costFastUsd: extra('costFastUsd'),
        costUltrafastUsd: extra('costUltrafastUsd'),
        speedPremiumUsd: extra('speedPremiumUsd'),
      };
    });
  }
  return out;
}

// --- public API ----------------------------------------------------------------------------------

export async function loadPageSnapshot(file, now = Date.now()) {
  let page;
  try {
    page = JSON.parse(await fs.readFile(file, 'utf8'));
  } catch {
    return null;
  }
  const age = now - Date.parse(page?.readAt ?? '');
  if (page?.schema !== 1 || !(age >= -60_000 && age < MAX_AGE_MS)) return null;
  return page;
}

export function pageMachine(page, namePattern) {
  if (!namePattern) return null;
  return page?.perMachine?.find((m) => namePattern.test(m.name)) ?? null;
}

/** { 7: { codex: 1, ... }, 30: ..., 90: ... }: sessions as T3 Code counts them, once per window. */
export function sessionsFromPage(machine) {
  const out = {};
  for (const shot of machine?.shots ?? []) {
    if (shot.metric === 'cost' && shot.provider === 'all') out[shot.days] = providerSessions(shot);
  }
  return out;
}

/**
 * Days for a machine whose cache cannot be read, or null when the page has no detail for it.
 * `elsewhere` holds the exact days of the other machines, which narrows down this one's rounding.
 */
export function daysFromPage(page, machine, elsewhere = []) {
  if (!machine.shots.some((s) => s.metric === 'tokens')) return null;
  const money = Object.fromEntries(WINDOWS.map((d) => [d, windowMoney(page, machine, elsewhere, d)]));
  const days = {};
  for (const provider of Object.keys(PAGE_PROVIDERS)) {
    const read = providerDays(page, machine, elsewhere, provider, money);
    for (const [date, bucket] of Object.entries(read)) (days[date] ??= {})[provider] = bucket;
  }
  const all = machine.shots.find((s) => s.days === 90 && s.metric === 'cost' && s.provider === 'all');
  const read = sum(Object.values(days).flatMap((d) => Object.values(d).map((b) => micro(b.costUsd))));
  if (!all || Math.abs(read - micro(headline(all).cost)) > 50_000) {
    throw new Error(`provider days add up to $${(read / 1e6).toFixed(2)}, page shows ${all?.text[1]}`);
  }
  return Object.keys(days).length > 0 ? { days, since: addDays(page.untilDay, -89), until: page.untilDay } : null;
}

/**
 * A usage cache counts a session once for every day and model it touched. T3 Code shows each session
 * once per window, so spread that number over the days instead, in proportion to their activity.
 */
export function spreadSessions(days, counts, untilDay) {
  const windows = Object.keys(counts).map(Number).sort((a, b) => a - b);
  for (const provider of Object.keys(PAGE_PROVIDERS)) {
    let newerDays = 0;
    let newerCount = 0;
    for (const window of windows) {
      const oldest = addDays(untilDay, 1 - window);
      const newest = addDays(untilDay, -newerDays);
      const dates = Object.keys(days).filter((d) => d >= oldest && d <= newest && days[d][provider]);
      const count = counts[window][provider] ?? 0;
      const parts = apportion(Math.max(0, count - newerCount), dates.map((d) => days[d][provider].sessions + 1e-6));
      dates.forEach((d, i) => {
        days[d][provider].sessions = parts[i];
      });
      newerDays = window;
      newerCount = Math.max(newerCount, count);
    }
  }
}

/**
 * Compares the finished ledger with what T3 Code showed for all machines over 90 days.
 * `offline` holds the stored days of machines T3 Code could not reach: the site keeps their usage,
 * while T3 Code's total may leave it out.
 */
export function compareWithPage(page, ledger, offline = []) {
  const shot = page.all?.find((s) => s.days === 90);
  if (!shot) return null;
  const t3 = headline(shot);
  const oldest = addDays(page.untilDay, -89);
  const inWindow = (date) => date >= oldest && date <= page.untilDay;
  const days = ledger.daily.filter((d) => inWindow(d.date));
  const site = { cost: sum(days.map((d) => d.costUsd)), sessions: sum(days.map((d) => d.sessions)) };
  const away = offline.flatMap((list) =>
    Object.entries(list)
      .filter(([date]) => inWindow(date))
      .flatMap(([, day]) => Object.values(day)),
  );
  const without = {
    cost: site.cost - sum(away.map((b) => b.costUsd)),
    sessions: site.sessions - sum(away.map((b) => b.sessions)),
  };
  // This machine keeps working between the two reads, so allow a little drift.
  const near = (v) => Math.abs(v.cost - t3.cost) <= Math.max(5, t3.cost * 0.005);
  const compared = !near(site) && near(without) ? without : site;
  return { t3, site: compared, ok: near(compared), leftOut: compared === without };
}
