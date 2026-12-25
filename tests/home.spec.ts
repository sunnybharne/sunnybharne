import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';

type Tool = 'codex' | 'antigravity' | 'claude';
type Used = { costUsd: number; total: number };
type Day = Used & { date: string; byEnv: Record<string, Partial<Record<Tool, Used>>> };

const ledger = JSON.parse(readFileSync('data/t3-usage.json', 'utf8'));
const days: Day[] = ledger.daily;
const LIGHT = 'rgb(242, 237, 226)';
const DARK = 'rgb(13, 14, 19)';

const usd = (value: number, digits = 2) =>
  `$${value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;

const tools = [['codex', 'Codex'], ['antigravity', 'Antigravity'], ['claude', 'Claude Code']] as const;
const DAY = 86_400_000;
const DAYS = (Date.parse(ledger.window.end) - Date.parse(ledger.window.start)) / DAY + 1;
const monday = (date: string) => Date.parse(date) - ((new Date(date).getUTCDay() + 6) % 7) * DAY;
const WEEKS = (monday(ledger.window.end) - monday(ledger.window.start)) / (7 * DAY) + 1;
const lastMonday = new Date(monday(ledger.window.end)).toISOString().slice(0, 10);

/** Cost straight from the ledger, to check the page against. */
function cost({ from = '', tool }: { from?: string; tool?: Tool } = {}) {
  let sum = 0;
  for (const day of days.filter(({ date }) => date >= from)) {
    for (const used of Object.values(day.byEnv)) {
      for (const [name, { costUsd }] of Object.entries(used)) if (!tool || name === tool) sum += costUsd;
    }
  }
  return sum;
}

function watch(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

const moving = (page: Page) => page.evaluate(() => document.getAnimations().length);

async function expectStillAndFitting(page: Page, width: number) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  // Only the usage page moves, and only for a moment.
  if (page.url().endsWith('/usage/')) await expect.poll(() => moving(page)).toBe(0);
  else expect(await moving(page)).toBe(0);
}

/** How far the tallest bar comes up above the baseline, as a share of the chart. */
const tallest = (chart: Locator) => chart.evaluate((node) => {
  const { bottom, height } = node.getBoundingClientRect();
  return Math.max(...[...node.querySelectorAll('[class*=stack]')].map((bar) => (bottom - bar.getBoundingClientRect().top) / height));
});

/** The same share, straight from the ledger. */
function tallestInLedger(unit: 'week' | 'day', top: number) {
  const costs = new Map<number, number>();
  for (const { date, costUsd } of days) {
    const start = unit === 'week' ? monday(date) : Date.parse(date);
    costs.set(start, (costs.get(start) ?? 0) + costUsd);
  }
  return Math.max(...costs.values()) / top;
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
  expect(await moving(page)).toBe(0);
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
  await expect(page.getByRole('heading', { level: 1, name: 'Hi, I’m Sunny. I use AI almost every day.' })).toBeVisible();
});

test('usage page adds up to the ledger', async ({ page }) => {
  const errors = watch(page);
  await page.goto('/usage/');
  const { activeDays, costUsd, totalTokens } = ledger.totals;
  const lead = page.locator('main header p');
  await expect(lead).toContainText(`${activeDays} of the last ${DAYS} days`);
  await expect(lead).toContainText(`${(totalTokens / 1e9).toFixed(1)} billion tokens`);
  await expect(lead).toContainText(usd(costUsd, 0));
  for (const [tool, name] of tools) {
    await expect(page.locator('h3').filter({ hasText: name })).toContainText(usd(cost({ tool }), 0));
  }

  const table = page.getByRole('region', { name: 'Every week' });
  await expect(table).toBeHidden();
  await page.getByText('Every week as a table').click();
  await expect(table.locator('tbody tr')).toHaveCount(WEEKS);
  await expect(table.locator('tfoot td')).toHaveText([usd(costUsd), ...tools.map(([tool]) => usd(cost({ tool })))]);
  // Newest week first
  await expect(table.locator('tbody tr').first().locator('td').first()).toHaveText(usd(cost({ from: lastMonday })));

  await page.getByText('How I count').click();
  await expect(page.getByText(/^Last update: Computer 1 on /)).toBeVisible();
  await expect(page.locator('main')).not.toContainText(/NaN|undefined|Infinity/);
  await expect.poll(() => moving(page)).toBe(0);
  expect(errors).toEqual([]);
});

test('usage page reads out each week, day and tool', async ({ page }) => {
  await page.goto('/usage/');
  const weeks = page.getByRole('group', { name: /^Cost per week/ });
  const read = (chart: Locator) => chart.locator('strong');
  await expect(weeks.locator(':scope > div')).toHaveCount(WEEKS);
  await weeks.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(read(weeks)).toHaveText(usd(cost({ from: lastMonday })));
  await page.keyboard.press('Tab');
  await expect(read(weeks)).toHaveCount(0);

  await page.getByRole('button', { name: 'Days', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Each bar is one day' })).toBeVisible();
  const daily = page.getByRole('group', { name: /^Cost per day/ });
  await expect(daily.locator(':scope > div')).toHaveCount(DAYS);
  // The pointer picks the column it is over, at both ends.
  const { width } = (await daily.boundingBox())!;
  await daily.hover({ position: { x: 1, y: 100 } });
  await expect(read(daily)).toHaveText(usd(days[0].costUsd));
  await daily.hover({ position: { x: width - 1, y: 100 } });
  await expect(read(daily)).toHaveText(usd(cost({ from: ledger.window.end })));

  for (const [tool, name] of tools) {
    const chart = page.getByRole('group', { name: new RegExp(`^Days a week with ${name}`) });
    const used = days.filter(({ date, byEnv }) => date >= lastMonday && Object.values(byEnv).some((env) => env[tool]?.costUsd)).length;
    await chart.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(read(chart)).toHaveText(`${used} ${used === 1 ? 'day' : 'days'}`);
  }
});

test('usage page grows its bars on screen, opens weeks up into days and folds them back', async ({ page }) => {
  const errors = watch(page);
  await page.goto('/usage/');
  const weeks = page.getByRole('group', { name: /^Cost per week/ });
  const daily = page.getByRole('group', { name: /^Cost per day/ });
  const top = async () => Number((await page.locator('section').first().locator('[class*=gridline] span').last().innerText()).replace(/[$,]/g, ''));
  // Further down the page, the bars wait below the baseline.
  await expect.poll(() => tallest(weeks)).toBeLessThan(0);
  await weeks.scrollIntoViewIfNeeded();
  await expect.poll(() => tallest(weeks)).toBeCloseTo(tallestInLedger('week', await top()), 2);
  await expect.poll(() => moving(page)).toBe(0);

  await page.getByRole('button', { name: 'Days', exact: true }).click();
  await expect.poll(() => moving(page)).toBe(0);
  expect(await tallest(daily)).toBeCloseTo(tallestInLedger('day', await top()), 2);

  await page.getByRole('button', { name: 'Weeks', exact: true }).click();
  await expect(weeks).toBeVisible();
  await expect.poll(() => moving(page)).toBe(0);
  expect(await tallest(weeks)).toBeCloseTo(tallestInLedger('week', await top()), 2);

  // A change of mind halfway
  await page.getByRole('button', { name: 'Days', exact: true }).click();
  await page.getByRole('button', { name: 'Weeks', exact: true }).click();
  await page.getByRole('button', { name: 'Days', exact: true }).click();
  await expect.poll(() => moving(page)).toBe(0);
  await expect(daily).toBeVisible();
  await expect(weeks).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('usage page stays still for visitors who prefer less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/usage/');
  for (const [button, unit] of [['Weeks', 'week'], ['Days', 'day'], ['Weeks', 'week']]) {
    await page.getByRole('button', { name: button, exact: true }).click();
    const chart = page.getByRole('group', { name: new RegExp(`^Cost per ${unit}`) });
    await expect(chart).toBeAttached();
    expect(await tallest(chart)).toBeGreaterThan(0.5);
    expect(await moving(page)).toBe(0);
  }
});

test('usage page shows its numbers and bars without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/usage/');
  await expect(page.locator('main header p')).toContainText(usd(ledger.totals.costUsd, 0));
  await expect.poll(() => tallest(page.getByRole('group', { name: /^Cost per week/ }))).toBeGreaterThan(0.5);
  await context.close();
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
