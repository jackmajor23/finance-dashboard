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


test('page headers keep consistent alignment and clear the privacy control across navigation', async ({ page, isMobile }) => {
  await openDashboard(page);
  const pageIds = ['overview', 'investments', 'personal-assets', 'accounts', 'properties', 'premium-bonds', 'salary', 'bills', 'pension', 'debts', 'goals', 'transactions', 'tax', 'settings'];
  for (const pageId of pageIds) {
    if (isMobile) await page.locator('#mobileMenuBtn').click();
    await page.locator(`.nav-item[data-page="${pageId}"]`).click();
    await expect(page.locator(`#page-${pageId}`)).toHaveClass(/active/);
    await settlePageAnimations(page, pageId);
    const header = page.locator(`#page-${pageId} .page-header`).first();
    if (!(await header.count())) continue;
    await expect(header, `header on ${pageId} should be visible after navigation`).toBeVisible();
    const layout = await header.evaluate(element => {
      const style = getComputedStyle(element);
      const eyeRect = document.querySelector('#eyeBtn')?.getBoundingClientRect();
      const rects = [...element.querySelectorAll('h1,h2,button,.page-header-actions,.investment-header-actions,.property-header-actions,.salary-header-actions,.goals-header-actions,.bills-header-actions,.flex-row-between > .flex-row')].map(node => {
        const rect = node.getBoundingClientRect();
        return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, columns: getComputedStyle(node).gridTemplateColumns };
      }).filter(rect => rect.right > rect.left && rect.bottom > rect.top);
      return {
        display: style.display,
        paddingRight: parseFloat(style.paddingRight),
        eye: eyeRect ? { left: eyeRect.left, right: eyeRect.right, top: eyeRect.top, bottom: eyeRect.bottom } : null,
        rects
      };
    });
    expect(layout.display).toBe('grid');
    expect(layout.paddingRight).toBeGreaterThanOrEqual(isMobile ? 52 : 76);
    if (layout.eye) {
      for (const rect of layout.rects) {
        const overlapsEye = rect.left < layout.eye.right && rect.right > layout.eye.left && rect.top < layout.eye.bottom && rect.bottom > layout.eye.top;
        expect(overlapsEye, `header content on ${pageId} must not overlap the privacy control`).toBe(false);
      }
    }
    if (isMobile) {
      let actionGroup = header.locator('.page-header-actions,.investment-header-actions,.property-header-actions,.salary-header-actions,.goals-header-actions,.bills-header-actions').first();
      if (!(await actionGroup.count())) actionGroup = header.locator(':scope > .flex-row-between > .flex-row').first();
      if (await actionGroup.count()) {
        const columns = await actionGroup.evaluate(element => {
          const template = getComputedStyle(element).gridTemplateColumns.trim();
          const repeated = template.match(/^repeat\((\d+),/);
          if (repeated) return Number(repeated[1]);
          let depth = 0, tracks = 0, inTrack = false;
          for (const character of template) {
            if (character === '(') depth++;
            else if (character === ')') depth--;
            if (/\s/.test(character) && depth === 0) {
              if (inTrack) tracks++;
              inTrack = false;
            } else inTrack = true;
          }
          return tracks + (inTrack ? 1 : 0);
        });
        expect(columns, `mobile action group on ${pageId} should have two columns`).toBe(2);
      }
    }
  }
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
        `${node.target.join(' ')} — ${(node.failureSummary || '').replace(/\s+/g, ' ').slice(0, 650)}`
      );
      findings.push(`${pageId}: ${violation.impact} ${violation.id} (${violation.nodes.length} nodes): ${examples.join(' | ')}`);
    }
  }

  expect(findings, 'page-level UI and accessibility findings').toEqual([]);
});


test('initial JavaScript and CSS payload stays within the mobile-friendly resource budget', async ({ page }) => {
  await openDashboard(page);
  const resources = await page.evaluate(() => performance.getEntriesByType('resource')
    .filter(entry => /\.(?:js|css)(?:[?#]|$)/i.test(entry.name))
    .map(entry => ({ name: entry.name, bytes: entry.decodedBodySize || entry.transferSize || 0 })));
  const totalBytes = resources.reduce((total, resource) => total + resource.bytes, 0);
  expect(resources.length, 'the app should load its expected JS/CSS assets').toBeGreaterThan(0);
  expect(totalBytes, 'decoded JavaScript and CSS should stay below 1.5 MiB; profile before raising this budget')
    .toBeLessThanOrEqual(1.5 * 1024 * 1024);
});


test('captures cross-page startup performance signals for regression review', async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    const profile = { longTasks: [], layoutShifts: [], largestContentfulPaint: null };
    window.__financePerformanceProfile = profile;
    if (typeof PerformanceObserver !== 'undefined') {
      try {
        new PerformanceObserver(list => list.getEntries().forEach(entry => profile.longTasks.push(entry.duration)))
          .observe({ type: 'longtask', buffered: true });
      } catch (_) {}
      try {
        new PerformanceObserver(list => list.getEntries().forEach(entry => {
          if (!entry.hadRecentInput) profile.layoutShifts.push(entry.value);
        })).observe({ type: 'layout-shift', buffered: true });
      } catch (_) {}
      try {
        new PerformanceObserver(list => list.getEntries().forEach(entry => {
          profile.largestContentfulPaint = entry.startTime;
        })).observe({ type: 'largest-contentful-paint', buffered: true });
      } catch (_) {}
    }
  });
  await openDashboard(page);
  await page.waitForTimeout(500);
  const metrics = await page.evaluate(() => {
    const navigation = performance.getEntriesByType('navigation')[0];
    const resources = performance.getEntriesByType('resource')
      .filter(entry => /\.(?:js|css)(?:[?#]|$)/i.test(entry.name));
    const profile = window.__financePerformanceProfile || {};
    return {
      domContentLoadedMs: navigation ? Math.round(navigation.domContentLoadedEventEnd) : null,
      loadEventMs: navigation ? Math.round(navigation.loadEventEnd) : null,
      largestContentfulPaintMs: profile.largestContentfulPaint == null ? null : Math.round(profile.largestContentfulPaint),
      cumulativeLayoutShift: Number((profile.layoutShifts || []).reduce((sum, value) => sum + value, 0).toFixed(4)),
      longTaskCount: (profile.longTasks || []).length,
      longestTaskMs: Math.round(Math.max(0, ...(profile.longTasks || []))),
      jsCssDecodedBytes: resources.reduce((sum, entry) => sum + (entry.decodedBodySize || entry.transferSize || 0), 0)
    };
  });
  testInfo.annotations.push({ type: 'performance-profile', description: JSON.stringify(metrics) });
  expect(metrics.domContentLoadedMs, 'DOMContentLoaded should remain below 8 seconds').toBeLessThan(8000);
  expect(metrics.cumulativeLayoutShift, 'startup cumulative layout shift should remain below 0.30').toBeLessThan(0.30);
  expect(metrics.longestTaskMs, 'startup should not contain a main-thread task longer than 2 seconds').toBeLessThan(2000);
});


test('mortgage planner prefilled money and stock quick-entry currency remain readable', async ({ page, isMobile }) => {
  await openDashboard(page);
  const mobileMenu = page.locator('#mobileMenuBtn');
  if (isMobile) await mobileMenu.click();
  await page.locator('.nav-item[data-page="properties"]').click();
  const plannerToggle = page.locator('#mortgageAffordabilityPanel .mortgage-planner-toggle');
  await expect(plannerToggle).toBeVisible();
  if (await plannerToggle.getAttribute('aria-expanded') !== 'true') await plannerToggle.click();
  await expect(page.locator('#mortgageApplicantIncome')).toHaveValue(/^£[\d,]+(?:\\.\d{1,2})?$/);
  await expect(page.locator('#mortgageApplicantSavings')).toHaveValue(/^£[\d,]+(?:\\.\d{1,2})?$/);

  if (isMobile) await mobileMenu.click();
  await page.locator('.nav-item[data-page="investments"]').click();
  await page.getByRole('button', { name: /Stocks/ }).click();
  await expect(page.locator('#stockInlineInvested')).toBeVisible();
  await expect(page.locator('#stockInlineInvested').locator('xpath=ancestor::label[1]')).toContainText('Amount invested');
  await expect(page.locator('#stockInlineInvested').locator('xpath=ancestor::label[1]').locator('.currency')).toHaveText('£');
});
