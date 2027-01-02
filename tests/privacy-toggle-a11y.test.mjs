import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const state = readFileSync(new URL('../js/state.js', import.meta.url), 'utf8');
const init = readFileSync(new URL('../js/init.js', import.meta.url), 'utf8');

test('privacy toggle has an accessible name, initial pressed state and decorative icon', () => {
  assert.match(html, /<button class="eye-fab" id="eyeBtn" type="button"[^>]*aria-label="Toggle visibility of financial figures" aria-pressed="false"/);
  assert.match(html, /<span class="material-symbols-outlined" aria-hidden="true">visibility<\/span>/);
});

test('privacy toggle updates its pressed state when financial figures are hidden and shown', () => {
  const match = state.match(/function toggleHide\(\) \{[\s\S]*?\n\}/);
  assert.ok(match, 'toggleHide function exists');
  const classes = new Set();
  const button = {
    pressed: 'false',
    icon: { textContent: 'visibility' },
    querySelector() { return this.icon; },
    setAttribute(name, value) { if (name === 'aria-pressed') this.pressed = value; }
  };
  const context = {
    document: {
      body: { classList: {
        toggle(name) {
          if (classes.has(name)) { classes.delete(name); return false; }
          classes.add(name); return true;
        }
      } },
      getElementById(id) { return id === 'eyeBtn' ? button : null; }
    },
    S: { settings: {} },
    applyPrivacyMask() {},
    save() {}
  };
  vm.runInNewContext(match[0] + '\ntoggleHide();', context);
  assert.equal(button.pressed, 'true');
  assert.equal(button.icon.textContent, 'visibility_off');
  vm.runInNewContext(match[0] + '\ntoggleHide();', context);
  assert.equal(button.pressed, 'false');
  assert.equal(button.icon.textContent, 'visibility');
});

test('privacy toggle reflects the saved privacy setting on initial load', () => {
  const start = init.indexOf('const privacyHidden =');
  const end = init.indexOf('\nrenderOverview();', start);
  assert.ok(start >= 0 && end > start);
  const sync = init.slice(start, end);
  for (const hidden of [true, false]) {
    const button = { pressed: null, setAttribute(name, value) { if (name === 'aria-pressed') this.pressed = value; } };
    const icon = { textContent: '' };
    vm.runInNewContext(sync, {
      S: { settings: { privacyMode: hidden } },
      document: { querySelector: () => icon, getElementById: () => button }
    });
    assert.equal(button.pressed, String(hidden));
    assert.equal(icon.textContent, hidden ? 'visibility_off' : 'visibility');
  }
  assert.match(html, /js\/init\.js\?v=20261231-undo-editable-fields-1/);
});


test('privacy mask scans numeric leaf elements across dynamically rendered property cards', () => {
  assert.match(state, /const selector='\*'/);
  assert.match(state, /el\.children\.length===0&&numericValue\.test/);
  assert.match(state, /_privacyObserver=new MutationObserver/);
  assert.match(state, /_privacyObserver\.observe\(document\.body/);
});
