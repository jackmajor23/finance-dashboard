import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../js/nav.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function makeNavItem(active = false) {
  const classes = new Set(active ? ['active'] : []);
  const attributes = new Map(active ? [['aria-current', 'page']] : []);
  return {
    classList: {
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); }
    },
    setAttribute(name, value) { attributes.set(name, value); },
    removeAttribute(name) { attributes.delete(name); },
    hasClass(name) { return classes.has(name); },
    getAttribute(name) { return attributes.get(name) ?? null; }
  };
}

test('navigation updates aria-current together with the active page', () => {
  const oldPage = { classList: makeNavItem(true).classList };
  const newPage = { classList: makeNavItem(false).classList };
  const overview = makeNavItem(true);
  const investments = makeNavItem(false);
  let rendered = 0;
  const context = {
    document: {
      getElementById(id) { return id === 'page-investments' ? newPage : null; },
      querySelectorAll(selector) {
        if (selector === '.page') return [oldPage, newPage];
        if (selector === '.nav-item') return [overview, investments];
        return [];
      }
    },
    PAGE_RENDERS: { investments() { rendered++; } },
    applyMobileSectionDisclosure() {},
    closeMobileNav() {},
    window: { scrollTo() {} }
  };
  const start = source.indexOf('function nav(page,el){');
  const end = source.indexOf('function isMobileNavViewport()', start);
  assert.ok(start >= 0 && end > start);
  const nav = vm.runInNewContext(source.slice(start, end) + '; nav;', context);
  nav('investments', investments);
  assert.equal(overview.hasClass('active'), false);
  assert.equal(overview.getAttribute('aria-current'), null);
  assert.equal(investments.hasClass('active'), true);
  assert.equal(investments.getAttribute('aria-current'), 'page');
  assert.equal(newPage.classList.hasClass('active'), true);
  assert.equal(rendered, 1);
});

test('the initial Overview navigation item is announced as the current page', () => {
  assert.match(html, /<button class="nav-item active" data-page="overview" aria-current="page"/);
});

test('the updated navigation script is loaded with its refreshed cache key', () => {
  assert.match(html, /js\/nav\.js\?v=20261231-nav-current-page-1/);
});
