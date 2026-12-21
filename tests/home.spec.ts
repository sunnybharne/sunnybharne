import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const usageData = JSON.parse(readFileSync('data/t3-usage.json', 'utf8'));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatTokens(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e8) return `${Math.round(n / 1e6)}M`;
  if (n >= 1e7) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(Math.round(n));
}

function formatUsd(n: number): string {
  const safe = Number.isFinite(n) && n > 0 ? n : 0;
  return `$${safe.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDateShort(iso: string): string {
  const dt = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return `${MONTHS[dt.getUTCMonth()]} ${dt.getUTCDate()}, ${dt.getUTCFullYear()}`;
}

test('homepage is still and needs no WebGL', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => { throw new Error('Unexpected canvas'); };
  });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('heading', { level: 1, name: 'I’m Sunny. I build Azure landing zones.', exact: true })).toBeVisible();
  await expect(page.locator('canvas, .home-intro svg')).toHaveCount(0);
  await expect(page.locator('.article-list-item')).toHaveCount(6);
  await expect(page.locator('#recent-title')).toHaveText('Latest notes & architecture labs');
  const aiBox = await page.locator('#ai-activity').boundingBox();
  const recentBox = await page.locator('#recent-title').boundingBox();
  expect(aiBox).not.toBeNull();
  expect(recentBox).not.toBeNull();
  expect(aiBox!.y).toBeLessThan(recentBox!.y);
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.getByRole('navigation', { name: 'Main navigation' }).getByText('Articles').click();
  await expect(page).toHaveURL(/\/articles\/$/);
  await page.getByRole('link', { name: 'Sunny Bharne', exact: true }).click();
  await expect(page.locator('.article-list-item')).toHaveCount(6);
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('homepage AI coding activity dashboard switches Cost/Tokens tabs, filters providers, toggles timeframe, and switches breakdown', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const section = page.locator('#ai-activity');
  const fullCost = formatUsd(usageData.totals.costUsd);
  const fullTokens = formatTokens(usageData.totals.totalTokens);

  await expect(section.getByRole('heading', { name: 'AI coding activity', exact: true })).toBeVisible();
  await expect(page.locator('#recent-title')).toHaveText('Latest notes & architecture labs');
  const aiBox = await section.boundingBox();
  const recentBox = await page.locator('#recent-title').boundingBox();
  expect(aiBox).not.toBeNull();
  expect(recentBox).not.toBeNull();
  expect(aiBox!.y).toBeLessThan(recentBox!.y);

  // Default view is Cost tab and Lifetime timeframe
  const metricGroup = section.getByRole('group', { name: 'Metric view' });
  const costTab = metricGroup.getByRole('button', { name: 'Cost', exact: true });
  const tokensTab = metricGroup.getByRole('button', { name: 'Tokens', exact: true });
  const timeframeGroup = section.locator('[aria-label="Activity timeframe"]');
  const lifetimeBtn = timeframeGroup.getByRole('button', { name: 'Lifetime', exact: true });
  const ninetyDaysBtn = timeframeGroup.getByRole('button', { name: '90 days', exact: true });
  const sixtyDaysBtn = timeframeGroup.getByRole('button', { name: '60 days', exact: true });
  const thirtyDaysBtn = timeframeGroup.getByRole('button', { name: '30 days', exact: true });

  await expect(costTab).toHaveAttribute('aria-pressed', 'true');
  await expect(lifetimeBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(section.locator('.ai-usage-total')).toHaveText(fullCost);
  await expect(section.locator('.ai-usage-sub')).toContainText('API estimate');
  await expect(section.locator('.ai-usage-sub')).toContainText(`${usageData.totals.activeDays} active days`);
  await expect(section.locator('.ai-usage-sub')).toContainText('sessions');
  await expect(section.locator('.ai-chart-header')).toContainText('Daily cost');

  const totalsSection = section.locator('.ai-totals-section');
  await expect(totalsSection).toContainText('Totals');
  await expect(totalsSection).toContainText('Processed tokens');
  await expect(totalsSection).toContainText('Cached input');
  await expect(totalsSection).toContainText('Uncached input');
  await expect(totalsSection).toContainText('Output');
  await expect(totalsSection).toContainText('Cache savings');
  await expect(totalsSection).toContainText('$');

  const barsGrid = section.locator('.ai-bars-grid');
  await expect(barsGrid).toContainText('Cost by type');
  await expect(barsGrid).toContainText('Cost by speed');
  await expect(barsGrid).toContainText('Standard');
  await expect(barsGrid).toContainText('Fast');
  await expect(barsGrid).toContainText('Ultrafast');
  await expect(barsGrid).toContainText('Premium');

  await expect(section.locator('.ai-usage-footnote')).not.toContainText('NaN');
  await expect(section.locator('.ai-usage-footnote')).not.toContainText('undefined');

  // Switch to Tokens tab and verify full token metrics
  await tokensTab.click();
  await expect(tokensTab).toHaveAttribute('aria-pressed', 'true');
  await expect(section.locator('.ai-usage-total')).toHaveText(fullTokens);
  await expect(section.locator('.ai-chart-header')).toContainText('Daily tokens');
  await expect(totalsSection).toContainText('Cache hit rate');
  await expect(totalsSection).toContainText(`${usageData.totals.cacheHitRatePct.toFixed(1)}%`);
  await expect(barsGrid).toContainText('Output breakdown');

  await expect(lifetimeBtn).toHaveAttribute('aria-pressed', 'true');
  await ninetyDaysBtn.click();
  await expect(ninetyDaysBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(section.locator('.ai-usage-total')).not.toHaveText(fullTokens);
  const ninetyDaysTotal = (await section.locator('.ai-usage-total').innerText()).trim();

  await sixtyDaysBtn.click();
  await expect(sixtyDaysBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(section.locator('.ai-usage-total')).not.toHaveText(fullTokens);

  await thirtyDaysBtn.click();
  await expect(thirtyDaysBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(section.locator('.ai-usage-total')).not.toHaveText(ninetyDaysTotal);
  await expect(section.locator('.ai-usage-total')).not.toHaveText(fullTokens);

  await lifetimeBtn.click();
  await expect(lifetimeBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(section.locator('.ai-usage-total')).toHaveText(fullTokens);

  const filterGroup = section.getByRole('group', { name: 'Filter by AI provider' });
  await filterGroup.getByRole('button', { name: 'Claude Code', exact: true }).click();
  await expect(section.locator('.ai-usage-total')).toHaveText(
    formatTokens(usageData.providers.claude.totalTokens)
  );
  await expect(section.locator('.ai-usage-sub')).toContainText(
    `${usageData.providers.claude.activeDays} active days`
  );

  await filterGroup.getByRole('button', { name: 'Antigravity', exact: true }).click();
  await expect(section.locator('.ai-usage-total')).toHaveText(
    formatTokens(usageData.providers.antigravity.totalTokens)
  );
  await expect(section.locator('.ai-chart-readout')).toContainText(
    formatDateShort(usageData.providers.antigravity.peakDay.date)
  );

  await filterGroup.getByRole('button', { name: 'All providers', exact: true }).click();
  await expect(section.locator('.ai-usage-total')).toHaveText(fullTokens);

  // Switch back to Cost tab and verify Breakdown Month/Day toggle
  await costTab.click();
  await expect(costTab).toHaveAttribute('aria-pressed', 'true');

  const breakdownToggle = section.locator('[aria-label="Breakdown view"]');
  const monthBtn = breakdownToggle.getByRole('button', { name: 'Month', exact: true });
  const dayBtn = breakdownToggle.getByRole('button', { name: 'Day', exact: true });

  await expect(monthBtn).toHaveAttribute('aria-pressed', 'true');
  expect(await section.locator('.ai-breakdown-table tbody tr').count()).toBeGreaterThan(0);

  await dayBtn.click();
  await expect(dayBtn).toHaveAttribute('aria-pressed', 'true');
  const peakDayLabel = formatDateShort(usageData.totals.peakDay.date);
  await expect(section.locator('.ai-breakdown-table tbody')).toContainText(peakDayLabel);

  const sortedDays = [...usageData.daily].sort(
    (a: { costUsd: number; total: number }, b: { costUsd: number; total: number }) =>
      b.costUsd - a.costUsd || b.total - a.total
  );
  const targetDayLabel = formatDateShort((sortedDays[1] ?? usageData.totals.peakDay).date);
  await section
    .locator('.ai-breakdown-table tbody .ai-breakdown-row-btn', { hasText: targetDayLabel })
    .click();
  await expect(section.locator('.ai-chart-readout')).toContainText(targetDayLabel);

  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  expect(errors).toEqual([]);
});

for (const width of [320, 390, 768, 1280]) {
  test(`keeps the redesigned homepage aligned and overflow-free at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await expect(page.locator('.home-intro-lead')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    const list = await page.locator('.article-list').boundingBox();
    expect(list!.x).toBeGreaterThanOrEqual(16);
    expect(list!.x + list!.width).toBeLessThanOrEqual(width - 16);
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  });
}

test('resume page stays readable, interactive, and overflow-free', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/resume/');
    await expect(page.getByRole('heading', { name: 'Azure platform, AI & CAF capabilities', exact: true })).toBeVisible();
    await expect(page.getByText('Microsoft Foundry, AI Landing Zones & AI Policy Management')).toBeVisible();
    await expect(page.getByText('Event-Driven Policy Reports, Policy Testing & Multi-Phase Releases')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  }
  const finops = page.locator('details.resume-capability').filter({ hasText: 'FinOps & Cloud Cost Governance' });
  await expect(finops).not.toHaveAttribute('open', '');
  await finops.locator('summary').click();
  await expect(finops).toHaveAttribute('open', '');
  expect(errors).toEqual([]);
});

test('dark mode follows OS preference, toggles cleanly, persists across reload, and stays overflow-free', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  // 1. OS dark mode preference applies immediately with zero flash/animation
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(13, 17, 23)');
  await expect(page.locator('.ai-usage-card')).toHaveCSS('background-color', 'rgb(9, 12, 16)');
  await expect(page.locator('.ai-seg-btn-active').first()).toHaveCSS('background-color', 'rgb(38, 44, 54)');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1280);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);

  // 2. Clicking header toggle overrides OS dark -> light and persists across reload
  await page.getByRole('button', { name: 'Switch to light mode', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  expect(await page.evaluate(() => window.localStorage.getItem('theme'))).toBe('light');
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);

  await page.reload();
  await page.waitForLoadState('networkidle');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');

  // 3. Clicking toggle again switches back to explicit dark and persists across reload
  await page.getByRole('button', { name: 'Switch to dark mode', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(13, 17, 23)');
  expect(await page.evaluate(() => window.localStorage.getItem('theme'))).toBe('dark');

  await page.reload();
  await page.waitForLoadState('networkidle');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(13, 17, 23)');

  // 4. Mobile & subpages in dark mode stay overflow-free and still
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ['/', '/projects/', '/resume/', '/articles/logic-apps-pricing/']) {
    await page.goto(route);
    await page.waitForLoadState('networkidle');
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(13, 17, 23)');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  }
  expect(errors).toEqual([]);
});

test('projects page renders flagship platform and stays overflow-free', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/projects/');
    await expect(page.getByRole('heading', { name: 'Hands-on Azure engineering.', exact: true })).toBeVisible();
    await expect(page.getByText('Azure Enterprise Landing Zone & AI Platform Lab')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  }
  expect(errors).toEqual([]);
});
