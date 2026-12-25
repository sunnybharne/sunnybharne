import ledger from '@/data/t3-usage.json';
import type { Day } from './usage';

type Tool = 'codex' | 'antigravity' | 'claude';
const order: Tool[] = ['codex', 'antigravity', 'claude'];
const used = new Map(ledger.daily.map((day) => [day.date, day.providers as Partial<Record<Tool, { costUsd: number }>>]));

const DAY = 86_400_000;
const start = Date.parse(ledger.window.start);
const count = Math.round((Date.parse(ledger.window.end) - start) / DAY) + 1;

/** Every day since the first one, also the days without AI. */
export const usageDays: Day[] = Array.from({ length: count }, (_, i) => {
  const date = new Date(start + i * DAY).toISOString().slice(0, 10);
  return { date, values: order.map((tool) => used.get(date)?.[tool]?.costUsd ?? 0) };
});

export const usageTotals = ledger.totals;
export const usageUpdated = new Date(ledger.updatedAt);
export const computersUpdated = ledger.environmentList.map(({ updatedAt }) => new Date(updatedAt));
