import test from 'node:test';
import assert from 'node:assert/strict';
import { readRestorePoints, replaceWithRestorePoint } from '../core/recovery.js';
import { isFinanceSnapshot } from '../core/finance-utils.js';

function storageWith(values = {}) {
  const data = new Map(Object.entries(values));
  return {
    getItem: key => data.has(key) ? data.get(key) : null,
    setItem(key, value) { data.set(key, String(value)); },
    values: data
  };
}
const valid = value => !!value && typeof value === 'object' && Array.isArray(value.accounts);

test('replacement preserves the current snapshot before writing the selected snapshot', () => {
  const storage = storageWith({ finance: JSON.stringify({ accounts: [{ balance: 10 }] }) });
  const result = replaceWithRestorePoint({
    storage, dataKey: 'finance', backupsKey: 'backups',
    nextSnapshot: { accounts: [{ balance: 20 }] }, isValid: valid, now: '2027-01-01T00:00:00.000Z'
  });
  assert.equal(result.backedUpCurrent, true);
  assert.deepEqual(JSON.parse(storage.getItem('finance')), { accounts: [{ balance: 20 }] });
  assert.deepEqual(JSON.parse(storage.getItem('backups'))[0].data, { accounts: [{ balance: 10 }] });
});

test('invalid replacement data leaves both live data and backup history unchanged', () => {
  const original = JSON.stringify({ accounts: [{ balance: 10 }] });
  const history = JSON.stringify([{ savedAt: 'old', data: { accounts: [] } }]);
  const storage = storageWith({ finance: original, backups: history });
  assert.throws(() => replaceWithRestorePoint({
    storage, dataKey: 'finance', backupsKey: 'backups',
    nextSnapshot: { accounts: 'invalid' }, isValid: valid
  }), /selected finance data is invalid/);
  assert.equal(storage.getItem('finance'), original);
  assert.equal(storage.getItem('backups'), history);
});

test('a failed live write leaves the prior snapshot in restore history', () => {
  const storage = storageWith({ finance: JSON.stringify({ accounts: [{ balance: 10 }] }) });
  const setItem = storage.setItem.bind(storage);
  storage.setItem = (key, value) => {
    if (key === 'finance') throw new Error('quota exceeded');
    setItem(key, value);
  };
  assert.throws(() => replaceWithRestorePoint({
    storage, dataKey: 'finance', backupsKey: 'backups',
    nextSnapshot: { accounts: [{ balance: 20 }] }, isValid: valid
  }), /quota exceeded/);
  assert.deepEqual(JSON.parse(storage.getItem('finance')), { accounts: [{ balance: 10 }] });
  assert.deepEqual(JSON.parse(storage.getItem('backups'))[0].data, { accounts: [{ balance: 10 }] });
});

test('malformed backup history is reported rather than silently overwritten', () => {
  const storage = storageWith({ backups: '{broken' });
  assert.throws(() => readRestorePoints(storage, 'backups'));
  assert.equal(storage.getItem('backups'), '{broken');
});

test('finance backup validation rejects arbitrary partial JSON and malformed state containers', () => {
  assert.equal(isFinanceSnapshot({ transactions: [] }), false);
  assert.equal(isFinanceSnapshot({ holdings: [], accounts: [], debts: [], goals: [], settings: [] }), false);
  assert.equal(isFinanceSnapshot([]), false);
  assert.equal(isFinanceSnapshot({
    settings: { currency: '£' }, holdings: [], closedHoldings: [], accounts: [],
    debts: [], goals: [], salaries: [], bills: [], properties: [], transactions: []
  }), true);
});

test('finance backup validation remains compatible with legacy snapshots without newer collections', () => {
  assert.equal(isFinanceSnapshot({
    holdings: [], accounts: [], debts: [], bills: [], transactions: []
  }), true);
});
