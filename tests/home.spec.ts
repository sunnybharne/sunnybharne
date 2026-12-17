import { expect, test } from '@playwright/test';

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
