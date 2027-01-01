import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function openDashboard(page) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const response = await page.goto('/', { waitUntil: 'domcontentloaded' });
  expect(response?.ok()).toBeTruthy();
  await expect(page.locator('#mainContent')).toBeVisible();
  await expect(page.locator('#overviewGreeting')).toBeVisible();
  // The app deliberately asks unsigned-in users to sign in for cloud sync.
  // Dismiss this optional modal so the smoke tests exercise the local-first UI.
  const authModal = page.locator('#vaultAuthModal');
  if (await authModal.isVisible()) {
    await authModal.getByRole('button', { name: 'Close cloud sync sign-in' }).click();
    await expect(authModal).toBeHidden();
  }
  return errors;
}

test('application boots without uncaught browser errors and meets the initial-load budget', async ({ page }) => {
  const pageErrors = await openDashboard(page);
  const loadMs = await page.evaluate(() => {
    const entry = performance.getEntriesByType('navigation')[0];
    return entry ? entry.domContentLoadedEventEnd - entry.startTime : 0;
  });
  expect(loadMs, 'DOMContentLoaded should complete within 8 seconds').toBeLessThan(8000);
  expect(pageErrors, 'uncaught JavaScript errors').toEqual([]);
});

test('navigation works at the current viewport and mobile menu state is accessible', async ({ page, isMobile }) => {
  await openDashboard(page);
  const menu = page.locator('#mobileMenuBtn');
  if (isMobile) {
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
  }
  await page.locator('.nav-item[data-page="investments"]').click();
  await expect(page.locator('#page-investments')).toHaveClass(/active/);
  await expect(page.locator('.nav-item[data-page="investments"]')).toHaveAttribute('aria-current', 'page');
  if (isMobile) await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await page.locator('.nav-item[data-page="overview"]').click();
  await expect(page.locator('#page-overview')).toHaveClass(/active/);
});

test('overview accessibility has no critical issues and no new serious rule categories', async ({ page }) => {
  await openDashboard(page);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const critical = results.violations.filter(item => item.impact === 'critical');
  expect(critical.map(item => ({ id: item.id, nodes: item.nodes.map(node => node.target) }))).toEqual([]);

  // Baseline captured from the first browser audit: colour contrast in existing
  // muted dashboard text and one nested interactive stock-card control. Keep
  // these visible in test output and prevent new serious rule categories.
  const serious = results.violations.filter(item => item.impact === 'serious');
  const seriousIds = serious.map(item => item.id).sort();
  expect(seriousIds).toEqual(['color-contrast', 'nested-interactive']);
  expect(serious.find(item => item.id === 'nested-interactive')?.nodes.length ?? 0).toBeLessThanOrEqual(1);
  expect(serious.find(item => item.id === 'color-contrast')?.nodes.length ?? 0).toBeLessThanOrEqual(18);
  test.info().annotations.push({
    type: 'known-accessibility-debt',
    description: serious.map(item => `${item.id}: ${item.nodes.length} affected elements`).join('; ')
  });
});

test('initial overview does not introduce horizontal page overflow', async ({ page }) => {
  await openDashboard(page);
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth
  }));
  expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport + 1);
});
