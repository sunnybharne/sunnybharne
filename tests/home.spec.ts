import { readFileSync } from 'node:fs';
import { expect, test, type Locator } from '@playwright/test';

const usageData = JSON.parse(readFileSync('data/t3-usage.json', 'utf8'));

function formatCompactTokens(value: number): string {
  const safe = Number.isFinite(value) && value > 0 ? value : 0;
  if (safe < 1000) return Math.round(safe).toLocaleString('en-US');

  const suffixes = ['K', 'M', 'B', 'T'] as const;
  let scaled = safe / 1000;
  let suffixIdx = 0;

  while (scaled >= 1000 && suffixIdx < suffixes.length - 1) {
    scaled /= 1000;
    suffixIdx += 1;
  }

  let decimals = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
  let fixed = scaled.toFixed(decimals);

  if (Number(fixed) >= 1000 && suffixIdx < suffixes.length - 1) {
    scaled /= 1000;
    suffixIdx += 1;
    decimals = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
    fixed = scaled.toFixed(decimals);
  }

  const trimmed = fixed.replace(/(\.\d*[1-9])0+$/, '$1').replace(/\.0+$/, '');
  return `${trimmed}${suffixes[suffixIdx]}`;
}

function formatUsd(n: number): string {
  const safe = Number.isFinite(n) && n > 0 ? n : 0;
  return `$${safe.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

async function expectActiveSegment(btn: Locator) {
  await expect(btn).toHaveClass(/ai-seg-btn-active/);
  await expect
    .poll(async () => (await btn.getAttribute('aria-pressed')) ?? (await btn.getAttribute('aria-selected')))
    .toBe('true');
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

test('homepage AI coding activity dashboard matches T3 Code Usage controls, filters, tooltip, detail modal, and breakdowns', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const section = page.locator('#ai-activity');
  const fullCost = formatUsd(usageData.totals.costUsd);
  const fullTokens = formatCompactTokens(usageData.totals.totalTokens);

  await expect(section.getByRole('heading', { name: 'AI coding activity', exact: true })).toBeVisible();
  await expect(page.locator('#recent-title')).toHaveText('Latest notes & architecture labs');
  const aiBox = await section.boundingBox();
  const recentBox = await page.locator('#recent-title').boundingBox();
  expect(aiBox).not.toBeNull();
  expect(recentBox).not.toBeNull();
  expect(aiBox!.y).toBeLessThan(recentBox!.y);

  // 1. Default view is Cost tab (Usage metric) and Lifetime (Usage period)
  const metricGroup = section.locator('[aria-label="Usage metric"]');
  const costTab = metricGroup.locator('button', { hasText: /^Cost$/ });
  const tokensTab = metricGroup.locator('button', { hasText: /^Tokens$/ });

  const periodGroup = section.locator('[aria-label="Usage period"]');
  const sevenDaysBtn = periodGroup.locator('button', { hasText: /^7 days$/ });
  const thirtyDaysBtn = periodGroup.locator('button', { hasText: /^30 days$/ });
  const sixtyDaysBtn = periodGroup.locator('button', { hasText: /^60 days$/ });
  const ninetyDaysBtn = periodGroup.locator('button', { hasText: /^90 days$/ });
  const lifetimeBtn = periodGroup.locator('button', { hasText: /^Lifetime$/ });

  await expectActiveSegment(costTab);
  await expectActiveSegment(lifetimeBtn);
  await expect(sevenDaysBtn).toBeVisible();
  await expect(thirtyDaysBtn).toBeVisible();
  await expect(sixtyDaysBtn).toBeVisible();
  await expect(ninetyDaysBtn).toBeVisible();
  await expect(lifetimeBtn).toBeVisible();

  await expect(section.locator('.ai-usage-total')).toHaveText(fullCost);
  await expect(section.locator('.ai-usage-sub')).toContainText('API estimate');

  // Verify (i) info button opens .ai-info-popover on hover/click
  const infoBtn = section.locator('.ai-info-btn');
  const infoPopover = section.locator('.ai-info-popover');
  await expect(infoBtn).toBeVisible();
  await infoBtn.hover();
  if (!(await infoPopover.isVisible())) {
    await infoBtn.click();
  }
  await expect(infoPopover).toBeVisible();
  await page.mouse.move(0, 0);
  if (await infoPopover.isVisible()) {
    await page.keyboard.press('Escape');
  }
  if (await infoPopover.isVisible()) {
    await infoBtn.click();
  }

  await expect(section.locator('.ai-hero-chart')).toContainText('Daily cost');

  const totalsSection = section.locator('.ai-totals-section');
  await expect(totalsSection).toContainText('Totals');
  await expect(totalsSection.locator('.ai-total-item')).toHaveCount(5);
  await expect(totalsSection).toContainText('Processed tokens');
  await expect(totalsSection).toContainText('Cached input');
  await expect(totalsSection).toContainText('Uncached input');
  await expect(totalsSection).toContainText('Output');
  await expect(totalsSection).toContainText('Cache savings');
  await expect(totalsSection).toContainText('$');

  const barsGrid = section.locator('.ai-bars-grid');
  await expect(barsGrid).toContainText('Cost by type');
  await expect(barsGrid).toContainText('Cost by speed');
  await expect(barsGrid).toContainText('Premium');
  await expect(barsGrid).toContainText('Standard');
  await expect(barsGrid).toContainText('Fast');
  await expect(barsGrid).toContainText('Ultrafast');

  await expect(section.locator('.ai-usage-footnote')).not.toContainText('NaN');
  await expect(section.locator('.ai-usage-footnote')).not.toContainText('undefined');

  // 2. Switch to Tokens tab and verify compact token hero (no trailing "tokens")
  await tokensTab.click();
  await expectActiveSegment(tokensTab);
  await expect(section.locator('.ai-usage-total')).toHaveText(fullTokens);
  await expect(section.locator('.ai-usage-total')).not.toContainText('tokens');
  await expect(section.locator('.ai-hero-chart')).toContainText('Daily processed tokens');
  await expect(totalsSection).toContainText('Cache savings');
  await expect(barsGrid).toContainText('Tokens by type');

  // 3. Verify all 5 timeframe buttons update totals cleanly
  await ninetyDaysBtn.click();
  await expectActiveSegment(ninetyDaysBtn);
  await expect(section.locator('.ai-usage-total')).not.toHaveText(fullTokens);
  const ninetyDaysTotal = (await section.locator('.ai-usage-total').innerText()).trim();

  await sixtyDaysBtn.click();
  await expectActiveSegment(sixtyDaysBtn);
  await expect(section.locator('.ai-usage-total')).not.toHaveText(fullTokens);

  await thirtyDaysBtn.click();
  await expectActiveSegment(thirtyDaysBtn);
  await expect(section.locator('.ai-usage-total')).not.toHaveText(ninetyDaysTotal);
  await expect(section.locator('.ai-usage-total')).not.toHaveText(fullTokens);
  const thirtyDaysTotal = (await section.locator('.ai-usage-total').innerText()).trim();

  await sevenDaysBtn.click();
  await expectActiveSegment(sevenDaysBtn);
  await expect(section.locator('.ai-usage-total')).not.toHaveText(thirtyDaysTotal);
  await expect(section.locator('.ai-usage-total')).not.toHaveText(fullTokens);

  await lifetimeBtn.click();
  await expectActiveSegment(lifetimeBtn);
  await expect(section.locator('.ai-usage-total')).toHaveText(fullTokens);

  // Switch back to Cost tab for filter, tooltip, and breakdown checks
  await costTab.click();
  await expectActiveSegment(costTab);
  await expect(section.locator('.ai-usage-total')).toHaveText(fullCost);

  // 4. Verify All environments dropdown
  const envTrigger = section
    .locator('button[aria-label="Filter by environment"], [aria-label="Filter by environment"] button.ai-dropdown-trigger')
    .first();
  const envDropdown = envTrigger.locator('xpath=ancestor::*[contains(@class,"ai-dropdown")][1]');
  const envMenu = envDropdown.locator('.ai-dropdown-menu');

  await envTrigger.click();
  await expect(envMenu).toBeVisible();
  await expect(envMenu).toContainText('All environments');
  await expect(envMenu).toContainText('Environment 1');

  await envMenu.locator('.ai-dropdown-item', { hasText: 'Environment 1' }).click();
  await expect(section.locator('.ai-usage-total')).not.toHaveText(fullCost);

  if (!(await envMenu.isVisible())) {
    await envTrigger.click();
  }
  await envMenu.locator('.ai-dropdown-item', { hasText: 'All environments' }).click();
  await expect(section.locator('.ai-usage-total')).toHaveText(fullCost);
  if (await envMenu.isVisible()) {
    await page.keyboard.press('Escape');
  }

  // 5. Verify All providers dropdown
  const providerTrigger = section
    .locator('button[aria-label="Filter by AI provider"], [aria-label="Filter by AI provider"] button.ai-dropdown-trigger')
    .first();
  const providerDropdown = providerTrigger.locator('xpath=ancestor::*[contains(@class,"ai-dropdown")][1]');
  const providerMenu = providerDropdown.locator('.ai-dropdown-menu');

  await providerTrigger.click();
  await expect(providerMenu).toBeVisible();
  await providerMenu.locator('.ai-dropdown-item', { hasText: 'Codex' }).click();
  await expect(section.locator('.ai-usage-total')).not.toHaveText(fullCost);

  if (!(await providerMenu.isVisible())) {
    await providerTrigger.click();
  }
  await providerMenu.locator('.ai-dropdown-item', { hasText: 'All providers' }).click();
  await expect(section.locator('.ai-usage-total')).toHaveText(fullCost);
  if (await providerMenu.isVisible()) {
    await page.keyboard.press('Escape');
  }

  // 6. Verify chart hover tooltip (.ai-chart-tooltip) appears with Total
  const plotWrap = section.locator('.ai-plot-wrap');
  await plotWrap.scrollIntoViewIfNeeded();
  const plotBox = await plotWrap.boundingBox();
  expect(plotBox).not.toBeNull();
  await plotWrap.hover({
    position: {
      x: Math.round(plotBox!.width * 0.75),
      y: Math.round(plotBox!.height * 0.5),
    },
  });
  const chartTooltip = section.locator('.ai-chart-tooltip');
  await expect(chartTooltip).toBeVisible();
  await expect(chartTooltip).toContainText('Total');
  await page.mouse.move(0, 0);

  // 7. Verify Breakdown tabs (Provider / Month / Day) and detail modal
  const breakdownGroup = section.locator('[aria-label="Usage breakdown"]');
  const providerBreakdownTab = breakdownGroup.locator('button', { hasText: /^Provider$/ });
  const monthBreakdownTab = breakdownGroup.locator('button', { hasText: /^Month$/ });
  const dayBreakdownTab = breakdownGroup.locator('button', { hasText: /^Day$/ });

  await expectActiveSegment(providerBreakdownTab);
  const breakdownBody = section.locator('.ai-breakdown-table tbody');
  await expect(breakdownBody).toContainText('Codex');
  await expect(breakdownBody).toContainText('Antigravity');
  await expect(breakdownBody).toContainText('Claude Code');

  await breakdownBody.locator('.ai-breakdown-row-btn', { hasText: 'Codex' }).click();
  const dialog = page.getByRole('dialog');
  const modal = page.locator('.ai-detail-modal');
  await expect(dialog).toBeVisible();
  await expect(modal).toBeVisible();
  await expect(modal).toContainText('Per 1M tokens');
  await expect(modal).toContainText('Cache hit');
  await page.keyboard.press('Escape');
  await expect(modal).not.toBeVisible();
  await expect(dialog).not.toBeVisible();

  await monthBreakdownTab.click();
  await expectActiveSegment(monthBreakdownTab);
  expect(await section.locator('.ai-breakdown-table tbody tr').count()).toBeGreaterThan(0);

  await dayBreakdownTab.click();
  await expectActiveSegment(dayBreakdownTab);
  const dayTable = section.locator('.ai-day-table');
  await expect(dayTable).toBeVisible();
  const dayHead = dayTable.locator('thead');
  await expect(dayHead).toContainText('Day');
  await expect(dayHead).toContainText('Codex');
  await expect(dayHead).toContainText('Antigravity');
  await expect(dayHead).toContainText('Claude Code');
  await expect(dayHead).toContainText('Total');
  await expect(dayHead).toContainText('Tokens');
  expect(await dayTable.locator('tbody tr').count()).toBeGreaterThan(0);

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
  await expect(page.locator('.ai-usage-card')).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  await expect(page.locator('.ai-seg-btn-active').first()).toHaveCSS('background-color', 'rgb(28, 28, 31)');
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
