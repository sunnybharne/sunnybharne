import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

type Tool = 'codex' | 'antigravity' | 'claude';
type Used = { costUsd: number; total: number };
type Day = Used & { date: string; byEnv: Record<string, Partial<Record<Tool, Used>>> };

const ledger = JSON.parse(readFileSync('data/t3-usage.json', 'utf8'));
const days: Day[] = ledger.daily;
const LIGHT = 'rgb(255, 255, 255)';
const DARK = 'rgb(9, 10, 13)';

const usd = (value: number, digits = 2) =>
  `$${value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;

/** Cost straight from the ledger, to check the page against. */
function cost({ from = '', machine, tool }: { from?: string; machine?: string; tool?: Tool } = {}) {
  let sum = 0;
  for (const day of days.filter(({ date }) => date >= from)) {
    for (const [id, tools] of Object.entries(day.byEnv)) {
      if (machine && id !== machine) continue;
      for (const [name, used] of Object.entries(tools)) if (!tool || name === tool) sum += used.costUsd;
    }
  }
  return sum;
}

function daysBack(count: number) {
  return new Date(Date.parse(ledger.window.end) - (count - 1) * 86_400_000).toISOString().slice(0, 10);
}

function watch(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

async function expectStillAndFitting(page: Page, width: number) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
}

test('homepage is still and needs no WebGL', async ({ page }) => {
  const errors = watch(page);
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => { throw new Error('Unexpected canvas'); };
  });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Hi, I’m Sunny.', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'See my resume' })).toHaveAttribute('href', '/resume/');
  await expect(page.getByRole('link', { name: 'Watch my videos' })).toHaveAttribute('href', 'https://www.youtube.com/@sunnybharne');
  await expect(page.getByRole('link', { name: /Papliba Workbench/ })).toHaveAttribute('href', 'https://papliba.com/');
  await expect(page.locator('canvas')).toHaveCount(0);
  await expect(page.locator('.article-list > li')).toHaveCount(4);
  const usage = await page.locator('#ai-activity').boundingBox();
  const articles = await page.locator('#articles-title').boundingBox();
  expect(usage!.y).toBeLessThan(articles!.y);
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.getByRole('navigation', { name: 'Main navigation' }).getByText('Articles').click();
  await expect(page).toHaveURL(/\/articles\/$/);
  await page.getByRole('link', { name: 'Sunny Bharne', exact: true }).click();
  await expect(page.locator('.article-list > li')).toHaveCount(4);
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('homepage shows lifetime usage and links to the full record', async ({ page }) => {
  await page.goto('/');
  const section = page.locator('#ai-activity');
  await expect(section).toContainText(usd(ledger.totals.costUsd, 0));
  for (const tool of ['Codex', 'Antigravity', 'Claude Code']) await expect(section).toContainText(tool);
  await section.getByRole('link', { name: 'See every day' }).click();
  await expect(page).toHaveURL(/\/usage\/$/);
  await expect(page.getByRole('heading', { level: 1, name: 'How much I code with AI' })).toBeVisible();
});

test('usage page adds up to the ledger under every filter', async ({ page }) => {
  const errors = watch(page);
  await page.goto('/usage/');
  const total = page.getByTestId('usage-total');
  const pick = (group: string, name: string) =>
    page.getByRole('group', { name: group, exact: true }).getByRole('button', { name, exact: true }).click();
  const chosen = (group: string, name: string) =>
    expect(page.getByRole('group', { name: group, exact: true }).getByRole('button', { name, exact: true })).toHaveAttribute('aria-pressed', 'true');

  await chosen('Period', 'Lifetime');
  await chosen('Measure', 'Cost');
  await expect(total).toHaveText(usd(ledger.totals.costUsd));

  for (const count of [7, 30, 90]) {
    await pick('Period', `${count} days`);
    await chosen('Group by', 'Day');
    await expect(total).toHaveText(usd(cost({ from: daysBack(count) })));
  }

  await pick('Period', 'Lifetime');
  const machine = page.getByRole('combobox', { name: 'Computer' });
  for (const [i, { id }] of ledger.environmentList.entries()) {
    await machine.selectOption({ label: `Computer ${i + 1}` });
    await expect(total).toHaveText(usd(cost({ machine: id })));
  }
  await machine.selectOption({ label: 'All computers' });

  const codex = page.getByRole('group', { name: 'Tools' }).getByRole('button', { name: /^Codex/ });
  await codex.click();
  await expect(codex).toHaveAttribute('aria-pressed', 'false');
  await expect(total).toHaveText(usd(cost({ tool: 'antigravity' }) + cost({ tool: 'claude' })));
  await codex.click();
  await expect(total).toHaveText(usd(ledger.totals.costUsd));

  await pick('Measure', 'Tokens');
  await expect(total).toHaveText(`${(ledger.totals.totalTokens / 1e9).toLocaleString('en-US', { maximumFractionDigits: 1 })}B`);
  await expect(page.locator('main')).not.toContainText(/NaN|undefined|Infinity/);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  expect(errors).toEqual([]);
});

test('usage page groups by day, week, month and quarter, and reads out each column', async ({ page }) => {
  await page.goto('/usage/');
  const group = page.getByRole('group', { name: 'Group by' });
  const months = new Set(days.map(({ date }) => date.slice(0, 7)));
  const quarters = new Set(days.map(({ date }) => `${date.slice(0, 4)}-${Math.ceil(Number(date.slice(5, 7)) / 3)}`));

  for (const [name, count] of [['Month', months.size], ['Quarter', quarters.size]] as const) {
    await group.getByRole('button', { name, exact: true }).click();
    const table = page.getByRole('region', { name: `Usage by ${name.toLowerCase()}` });
    const rows = table.locator('tbody tr');
    if (count > 12) await page.getByRole('button', { name: `Show all ${count}` }).click();
    await expect(rows).toHaveCount(count);
    // The newest row carries the lifetime cost to date.
    await expect(rows.first().locator('td').last()).toHaveText(usd(ledger.totals.costUsd, 0));
  }

  await group.getByRole('button', { name: 'Day', exact: true }).click();
  const daily = page.getByRole('region', { name: 'Usage by day' }).locator('tbody tr');
  await expect(daily).toHaveCount(12);
  await page.getByRole('button', { name: /^Show all / }).click();
  await expect(daily).toHaveCount((Date.parse(ledger.window.end) - Date.parse(ledger.window.start)) / 86_400_000 + 1);

  await group.getByRole('button', { name: 'Month', exact: true }).click();
  await page.getByRole('group', { name: 'Chart' }).getByRole('button', { name: 'Running total' }).click();
  const chart = page.getByRole('group', { name: /^Cost per month/ });
  await chart.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(chart.locator('strong')).toHaveText(usd(ledger.totals.costUsd));
  await page.keyboard.press('ArrowLeft');
  await expect(chart.locator('strong')).not.toHaveText(usd(ledger.totals.costUsd));
  await page.keyboard.press('Tab');
  await expect(chart.locator('strong')).toHaveCount(0);
  await chart.hover({ position: { x: (await chart.boundingBox())!.width - 10, y: 200 } });
  await expect(chart.locator('strong')).toHaveText(usd(ledger.totals.costUsd));
});

for (const width of [320, 390, 768, 1280]) {
  test(`every kind of page fits at ${width}px`, async ({ page }) => {
    const errors = watch(page);
    await page.setViewportSize({ width, height: 800 });
    for (const route of ['/', '/usage/', '/articles/', '/articles/dsc/', '/projects/', '/about/', '/resume/', '/learning/', '/404.html']) {
      await page.goto(route);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('body')).toHaveCSS('background-color', LIGHT);
      await expectStillAndFitting(page, width);
    }
    await page.goto('/');
    const list = (await page.locator('.article-list').boundingBox())!;
    expect(list.x).toBeGreaterThanOrEqual(16);
    expect(list.x + list.width).toBeLessThanOrEqual(width - 16);
    expect(errors).toEqual([]);
  });
}

test('resume opens each capability and prints them all', async ({ page }) => {
  const errors = watch(page);
  await page.goto('/resume/');
  await expect(page.getByRole('heading', { name: 'What I can do', exact: true })).toBeVisible();
  await expect(page.locator('details')).toHaveCount(9);
  const finops = page.locator('details').filter({ has: page.getByRole('heading', { name: 'Costs', exact: true }) });
  const detail = finops.getByText('Embedded FinOps guardrails directly into subscription vending');
  await expect(finops).not.toHaveAttribute('open', '');
  await expect(detail).toBeHidden();
  await page.emulateMedia({ media: 'print' });
  await expect(detail).toBeVisible();
  await expect(page.locator('.site-header')).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await finops.locator('summary').click();
  await expect(finops).toHaveAttribute('open', '');
  await expect(detail).toBeVisible();
  expect(errors).toEqual([]);
});

test('dark mode follows the OS until the visitor chooses, and the choice survives a reload', async ({ page }) => {
  const errors = watch(page);
  const html = page.locator('html');
  const body = page.locator('body');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await expect(body).toHaveCSS('background-color', DARK);
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(body).toHaveCSS('background-color', LIGHT);
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(body).toHaveCSS('background-color', DARK);

  for (const [theme, colour] of [['light', LIGHT], ['dark', DARK]] as const) {
    await page.getByRole('button', { name: `Switch to ${theme} mode`, exact: true }).click();
    await expect(html).toHaveAttribute('data-theme', theme);
    await expect(body).toHaveCSS('background-color', colour);
    expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe(theme);
    await page.reload();
    await expect(html).toHaveAttribute('data-theme', theme);
    await expect(body).toHaveCSS('background-color', colour);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ['/', '/usage/', '/projects/', '/resume/', '/articles/logic-apps-pricing/']) {
    await page.goto(route);
    await expect(body).toHaveCSS('background-color', DARK);
    await expectStillAndFitting(page, 390);
  }
  expect(errors).toEqual([]);
});

test('projects page shows the app and the practice cloud, and links every project', async ({ page }) => {
  const errors = watch(page);
  await page.goto('/projects/');
  await expect(page.getByRole('heading', { level: 1, name: 'Things I’ve made' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Papliba Workbench', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'My practice cloud', exact: true })).toBeVisible();
  for (const name of ['A front page for my cloud', 'A list of rules that updates itself', 'tokenheat', 'AzureProbe', 'pi-agent.nvim']) {
    const project = page.locator('li').filter({ has: page.getByRole('heading', { name, exact: true }) });
    await expect(project.getByRole('link')).toHaveAttribute('href', /^(\/|https:\/\/github\.com\/sunnybharne\/)/);
  }
  expect(errors).toEqual([]);
});
