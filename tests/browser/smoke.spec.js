import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('application boots without uncaught browser errors and meets the initial-load budget', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  const response = await page.goto('/', { waitUntil: 'domcontentloaded' });
  expect(response?.ok()).toBeTruthy();
  await expect(page.locator('#mainContent')).toBeVisible();
  await expect(page.locator('#overviewGreeting')).toBeVisible();

  const loadMs = await page.evaluate(() => {
    const entry = performance.getEntriesByType('navigation')[0];
    return entry ? entry.domContentLoadedEventEnd - entry.startTime : 0;
  });
  expect(loadMs, 'DOMContentLoaded should complete within 8 seconds').toBeLessThan(8000);
  expect(pageErrors, 'uncaught JavaScript errors').toEqual([]);
});

test('navigation works at the current viewport and mobile menu state is accessible', async ({ page, isMobile }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const authModal = page.locator('#vaultAuthModal');
  await expect(authModal).toHaveClass(/hidden/);
  await page.locator('#vaultAuthButton').click();
  await expect(authModal).not.toHaveClass(/hidden/);
  await page.getByRole('button', { name: 'Close cloud sync sign-in' }).click();
  await expect(authModal).toHaveClass(/hidden/);
  const menu = page.locator('#mobileMenuBtn');
  if (isMobile) {
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
  }
  await page.locator('.nav-item[data-page="investments"]').click();
  await expect(page.locator('#page-investments')).toHaveClass(/active/);
  await expect(page.locator('.nav-item[data-page="investments"]')).toHaveAttribute('aria-current', 'page');
  if (isMobile) await expect(menu).toHaveAttribute('aria-expanded', 'false');
  if (isMobile) {\n    await menu.click();\n    await expect(menu).toHaveAttribute('aria-expanded', 'true');\n  }\n  await page.locator('.nav-item[data-page="overview"]').click();
  await expect(page.locator('#page-overview')).toHaveClass(/active/);
});

test('overview has no critical or serious WCAG accessibility violations', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#mainContent')).toBeVisible();
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const serious = results.violations.filter(item => ['critical', 'serious'].includes(item.impact));
  expect(serious.map(item => ({
    id: item.id,
    impact: item.impact,
    description: item.description,
    nodes: item.nodes.map(node => node.target)
  }))).toEqual([]);
});

test('initial overview does not introduce horizontal page overflow', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth
  }));
  expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport + 1);
});
