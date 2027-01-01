import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function settlePageAnimations(page, pageId) {
  await page.locator(`#page-${pageId}`).evaluate(element => {
    element.getAnimations({ subtree: true }).forEach(animation => {
      if (animation.effect?.getComputedTiming().iterations === Infinity) return;
      try { animation.finish(); } catch (_) { /* Ignore non-finishable transitions. */ }
    });
  });
}

async function openDashboard(page) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const response = await page.goto('/', { waitUntil: 'domcontentloaded' });
  expect(response?.ok()).toBeTruthy();
  await expect(page.locator('#mainContent')).toBeVisible();
  await expect(page.locator('#overviewGreeting')).toBeVisible();
  await expect(page.locator('#vaultAuthModal')).toHaveClass(/hidden/);
  await settlePageAnimations(page, 'overview');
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

test('navigation and sign-in dismissal work at desktop and mobile viewports', async ({ page, isMobile }) => {
  await openDashboard(page);
  const menu = page.locator('#mobileMenuBtn');
  if (isMobile) {
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
  }

  const authModal = page.locator('#vaultAuthModal');
  await page.locator('#vaultAuthButton').click();
  await expect(authModal).not.toHaveClass(/hidden/);
  await page.getByRole('button', { name: 'Close cloud sync sign-in' }).click();
  await expect(authModal).toHaveClass(/hidden/);

  await page.locator('.nav-item[data-page="investments"]').click();
  await expect(page.locator('#page-investments')).toHaveClass(/active/);
  await expect(page.locator('.nav-item[data-page="investments"]')).toHaveAttribute('aria-current', 'page');
  if (isMobile) {
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
  }
  await page.locator('.nav-item[data-page="overview"]').click();
  await expect(page.locator('#page-overview')).toHaveClass(/active/);
});

test('overview has no serious or critical WCAG 2.1 AA violations', async ({ page }) => {
  await openDashboard(page);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const serious = results.violations.filter(item => ['critical', 'serious'].includes(item.impact));
  expect(serious.map(item => ({
    id: item.id,
    impact: item.impact,
    nodes: item.nodes.map(node => node.target)
  }))).toEqual([]);
});


test('negative financial text meets WCAG AA contrast on light surfaces', async ({ page }) => {
  await openDashboard(page);
  const contrast = await page.evaluate(() => {
    const colour = getComputedStyle(document.documentElement).getPropertyValue('--red').trim();
    const channel = value => {
      const parsed = parseInt(value, 16) / 255;
      return parsed <= 0.04045 ? parsed / 12.92 : ((parsed + 0.055) / 1.055) ** 2.4;
    };
    const luminance = hex => {
      const value = hex.replace('#', '');
      return 0.2126 * channel(value.slice(0, 2)) + 0.7152 * channel(value.slice(2, 4)) + 0.0722 * channel(value.slice(4, 6));
    };
    const foreground = luminance(colour);
    const background = luminance('#f7f9f7');
    return (background + 0.05) / (foreground + 0.05);
  });
  expect(contrast, 'negative text should meet the 4.5:1 normal-text contrast threshold').toBeGreaterThanOrEqual(4.5);
});

test('initial overview does not introduce horizontal page overflow', async ({ page }) => {
  await openDashboard(page);
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth
  }));
  expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport + 1);
});


const dashboardPages = [
  'overview', 'investments', 'personal-assets', 'accounts', 'properties',
  'premium-bonds', 'salary', 'bills', 'pension', 'debts', 'goals',
  'transactions', 'tax', 'settings'
];

test('every dashboard page remains navigable, accessible and within the viewport', async ({ page, isMobile }) => {
  await openDashboard(page);
  const menu = page.locator('#mobileMenuBtn');
  const findings = [];

  for (const pageId of dashboardPages) {
    if (isMobile) {
      await expect(menu).toHaveAttribute('aria-expanded', 'false');
      await menu.click();
      await expect(menu).toHaveAttribute('aria-expanded', 'true');
    }

    const navItem = page.locator(`.nav-item[data-page="${pageId}"]`);
    await navItem.click();
    await expect(page.locator(`#page-${pageId}`)).toHaveClass(/active/);
    await expect(navItem).toHaveAttribute('aria-current', 'page');
    await settlePageAnimations(page, pageId);

    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      document: document.documentElement.scrollWidth
    }));
    if (dimensions.document > dimensions.viewport + 1) {
      findings.push(`${pageId}: horizontal overflow ${dimensions.document}px > ${dimensions.viewport}px`);
    }

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    for (const violation of results.violations.filter(item => ['critical', 'serious'].includes(item.impact))) {
      const examples = violation.nodes.slice(0, 8).map(node =>
        `${node.target.join(' ')} — ${(node.failureSummary || '').replace(/\\s+/g, ' ').slice(0, 650)}`
      );
      findings.push(`${pageId}: ${violation.impact} ${violation.id} (${violation.nodes.length} nodes): ${examples.join(' | ')}`);
    }
  }

  expect(findings, 'page-level UI and accessibility findings').toEqual([]);
});


test('initial JavaScript and CSS payload stays within the mobile-friendly resource budget', async ({ page }) => {
  await openDashboard(page);
  const resources = await page.evaluate(() => performance.getEntriesByType('resource')
    .filter(entry => /\\.(?:js|css)(?:[?#]|$)/i.test(entry.name))
    .map(entry => ({ name: entry.name, bytes: entry.decodedBodySize || entry.transferSize || 0 })));
  const totalBytes = resources.reduce((total, resource) => total + resource.bytes, 0);
  expect(resources.length, 'the app should load its expected JS/CSS assets').toBeGreaterThan(0);
  expect(totalBytes, 'decoded JavaScript and CSS should stay below 1.5 MiB; profile before raising this budget')
    .toBeLessThanOrEqual(1.5 * 1024 * 1024);
});
