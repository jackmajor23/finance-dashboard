import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../js/state.js', import.meta.url), 'utf8');
const start = source.indexOf('function save() {');
const end = source.indexOf('\nfunction loadState()', start);
assert.ok(start >= 0 && end > start, 'save() must remain defined before loadState()');
const saveSource = source.slice(start, end);

test('main finance save still runs when automatic backup storage fails', () => {
  const values = new Map([['wealth-dashboard-v4', JSON.stringify({ accounts: [{ balance: 10 }] })]]);
  const writes = [];
  const context = {
    S: { accounts: [{ balance: 20 }], settings: {} }, SK: 'wealth-dashboard-v4',
    localStorage: {
      getItem: key => values.get(key) ?? null,
      setItem(key, value) {
        writes.push(key);
        if (key.endsWith(':backups')) throw new Error('quota exceeded');
        values.set(key, String(value));
      }
    },
    console: { warn() {}, error() {} }, window: { toast() {} }, _updateSidebarMeta() {},
    Date, JSON
  };
  vm.runInNewContext(saveSource, context);
  context.save();
  assert.deepEqual(JSON.parse(values.get('wealth-dashboard-v4')).accounts, [{ balance: 20 }]);
  assert.ok(writes.includes('wealth-dashboard-v4'));
});

test('a failed primary save is surfaced without pretending it succeeded', () => {
  let message = '';
  const context = {
    S: { accounts: [] }, SK: 'wealth-dashboard-v4',
    localStorage: { getItem: () => null, setItem() { throw new Error('quota exceeded'); } },
    console: { warn() {}, error() {} }, window: { toast(value) { message = value; } },
    _updateSidebarMeta() {}, Date, JSON
  };
  vm.runInNewContext(saveSource, context);
  context.save();
  assert.match(message, /Save failed/);
});
