import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../js/init.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function installUndoHandler(target) {
  let handler;
  let undoCount = 0;
  const context = {
    document: { addEventListener(type, callback) { if (type === 'keydown') handler = callback; } },
    window: { _lastDeletedTx: { item: {}, index: 0 } },
    undoLastTxDelete() { undoCount++; }
  };
  const start = source.indexOf("document.addEventListener('keydown'");
  const end = source.indexOf('\n});', start) + 4;
  assert.ok(start >= 0 && end > start);
  vm.runInNewContext(source.slice(start, end), context);
  let prevented = false;
  handler({
    ctrlKey: true,
    metaKey: false,
    key: 'z',
    target,
    preventDefault() { prevented = true; }
  });
  return { prevented, undoCount };
}

test('Ctrl+Z in text inputs keeps the browser native edit undo', () => {
  const input = { isContentEditable: false, closest: selector => selector.includes('input') ? input : null };
  assert.deepEqual(installUndoHandler(input), { prevented: false, undoCount: 0 });
});

test('Ctrl+Z inside contenteditable content keeps the browser native edit undo', () => {
  const editor = { isContentEditable: true, closest: () => null };
  assert.deepEqual(installUndoHandler(editor), { prevented: false, undoCount: 0 });
});

test('Ctrl+Z outside editable content still restores the most recently deleted finance item', () => {
  const page = { isContentEditable: false, closest: () => null };
  assert.deepEqual(installUndoHandler(page), { prevented: true, undoCount: 1 });
});

test('the updated keyboard shortcut script is loaded with its refreshed cache key', () => {
  assert.match(html, /js\/init\.js\?v=20261231-undo-editable-fields-1/);
});
