import ledger from '@/data/t3-usage.json';
import { dateAt, type UsageData } from './usage';

const order = ['codex', 'antigravity', 'claude'] as const;

const start = ledger.window.start;
const dayOf = (date: string) => Math.round((Date.parse(`${date}T00:00:00Z`) - dateAt(start, 0).getTime()) / 86_400_000);

type Amounts = (typeof ledger.daily)[number];
type ByMachine = Record<string, Partial<Record<(typeof order)[number], Amounts>>>;

/** The parts of the ledger the page needs, packed as rows of numbers (see `col` in usage.ts). */
export const usageData: UsageData = {
  start,
  days: dayOf(ledger.window.end) + 1,
  machines: ledger.environmentList.map((machine, i) => ({ label: `Computer ${i + 1}`, synced: machine.updatedAt })),
  rows: ledger.daily.flatMap((day) =>
    ledger.environmentList.flatMap(({ id }, machine) =>
      order.flatMap((name, provider) => {
        const used = (day.byEnv as unknown as ByMachine)[id]?.[name];
        if (!used) return [];
        return [[
          dayOf(day.date), machine, provider, used.costUsd, used.total, used.sessions, used.cacheSavingsUsd,
          used.costInputUsd, used.costCacheReadUsd, used.costCacheWriteUsd, used.costOutputUsd,
          used.costFastUsd, used.costUltrafastUsd,
          used.inputUncached, used.inputCached, used.cacheWrite, used.output,
        ]];
      }))),
};

export const usageTotals = ledger.totals;
export const usageUpdated = new Date(ledger.updatedAt);
