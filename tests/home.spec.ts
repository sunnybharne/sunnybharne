import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const usageData = JSON.parse(readFileSync('data/ai-usage.json', 'utf8'));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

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
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.getByRole('navigation', { name: 'Main navigation' }).getByText('Articles').click();
  await expect(page).toHaveURL(/\/articles\/$/);
  await page.getByRole('link', { name: 'Sunny Bharne', exact: true }).click();
  await expect(page.locator('.article-list-item')).toHaveCount(6);
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('homepage AI coding activity heatmap filters providers, toggles timeframe, and inspects days', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const section = page.locator('#ai-activity');
  const activeYear = usageData.daily[usageData.daily.length - 1].date.slice(0, 4);

  await expect(section.getByRole('heading', { name: 'AI coding activity', exact: true })).toBeVisible();
  await expect(section.locator('.ai-usage-total')).toHaveText(
    `${formatTokens(usageData.totals.totalTokens)} tokens in ${activeYear}`
  );
  await expect(section.locator('.ai-usage-sub')).toContainText(`${usageData.totals.activeDays} active days`);
  await expect(section.locator('.ai-stat-strip')).toContainText(`${usageData.totals.cacheHitRatePct.toFixed(1)}% cached`);
  await expect(section.locator('.ai-stat-strip')).toContainText(`${usageData.totals.longestStreakDays}d streak`);
  await expect(section.locator('.ai-usage-footnote')).not.toContainText('NaN');
  await expect(section.locator('.ai-usage-footnote')).not.toContainText('undefined');
  await expect(section.getByRole('link', { name: 'tokenheat', exact: true })).toHaveAttribute(
    'href',
    'https://github.com/sunnybharne/tokenheat'
  );

  const yearRail = section.getByRole('navigation', { name: 'Activity timeframe' });
  await expect(yearRail.getByRole('button', { name: activeYear, exact: true })).toHaveAttribute('aria-pressed', 'true');
  await yearRail.getByRole('button', { name: 'Last 12m', exact: true }).click();
  await expect(section.locator('.ai-usage-total')).toHaveText(
    `${formatTokens(usageData.totals.totalTokens)} tokens in the last year`
  );
  await yearRail.getByRole('button', { name: activeYear, exact: true }).click();
  await expect(section.locator('.ai-usage-total')).toHaveText(
    `${formatTokens(usageData.totals.totalTokens)} tokens in ${activeYear}`
  );

  const overallPeakDate = formatDateFull(usageData.totals.peakDay.date);
  await expect(section.locator('.ai-readout')).toContainText(
    `${overallPeakDate} — ${formatTokens(usageData.totals.peakDay.total)} tokens`
  );

  const latestDay = usageData.daily[usageData.daily.length - 1];
  const latestDayLabel = formatDateFull(latestDay.date);
  await section.getByRole('button', { name: new RegExp(latestDayLabel) }).click();
  await expect(section.locator('.ai-readout')).toContainText(
    `${latestDayLabel} — ${formatTokens(latestDay.total)} tokens`
  );

  const filterGroup = section.getByRole('group', { name: 'Filter by AI provider' });
  await filterGroup.getByRole('button', { name: 'Claude', exact: true }).click();
  await expect(section.locator('.ai-usage-total')).toHaveText(
    `${formatTokens(usageData.providers.claude.totalTokens)} tokens in ${activeYear}`
  );
  await expect(section.locator('.ai-usage-sub')).toContainText(
    `${usageData.providers.claude.activeDays} active days`
  );

  await filterGroup.getByRole('button', { name: 'Antigravity', exact: true }).click();
  await expect(section.locator('.ai-usage-total')).toHaveText(
    `${formatTokens(usageData.providers.antigravity.totalTokens)} tokens in ${activeYear}`
  );
  await expect(section.locator('.ai-usage-sub')).toContainText(
    `${usageData.providers.antigravity.activeDays} active days`
  );
  const agyPeakDate = formatDateFull(usageData.providers.antigravity.peakDay.date);
  await expect(section.locator('.ai-readout')).toContainText(
    `${agyPeakDate} — ${formatTokens(usageData.providers.antigravity.peakDay.total)} Antigravity tokens`
  );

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
  await expect(page.locator('.ai-usage-card')).toHaveCSS('background-color', 'rgb(22, 27, 34)');
  await expect(page.locator('.ai-year-pill-active')).toHaveCSS('background-color', 'rgb(31, 111, 235)');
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
