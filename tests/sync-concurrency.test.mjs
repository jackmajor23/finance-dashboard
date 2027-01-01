import test from 'node:test';
import assert from 'node:assert/strict';
import { createSyncEngine } from '../core/sync.js';

function makeStorage() {
  const values = new Map();
  return {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key)
  };
}

function makeClient({ initialRow, updatedRow, updateWins = true }) {
  const calls = [];
  let reads = 0;
  const client = {
    auth: { getSession: async () => ({ data: { session: { user: { id: 'user-1' } } }, error: null }) },
    from(table) {
      assert.equal(table, 'finance_vaults');
      const query = { mode: '', payload: null, filters: [] };
      query.select = function (columns) { if (this.mode !== 'update') this.mode = 'select'; this.columns = columns; return this; };
      query.update = function (payload) { this.mode = 'update'; this.payload = payload; calls.push({ type: 'update', payload, query: this }); return this; };
      query.insert = function (payload) { this.mode = 'insert'; this.payload = payload; calls.push({ type: 'insert', payload }); return Promise.resolve({ error: null }); };
      query.eq = function (column, value) { this.filters.push([column, value]); return this; };
      query.maybeSingle = async function () {
        if (this.mode === 'select') {
          reads += 1;
          return { data: reads === 1 ? initialRow : (updatedRow || initialRow), error: null };
        }
        if (this.mode === 'update') {
          return { data: updateWins ? { version: this.payload.version } : null, error: null };
        }
        throw new Error('Unexpected query mode: ' + this.mode);
      };
      return query;
    }
  };
  return { client, calls };
}

test('cloud writes advance the stored version with an atomic compare-and-swap filter', async () => {
  globalThis.localStorage = makeStorage();
  localStorage.setItem('wealth-dashboard-v4:owner', 'user-1');
  const { client, calls } = makeClient({
    initialRow: { version: 4, data: { value: 'old' }, updated_at: '2027-01-01T00:00:00.000Z' }
  });
  const engine = createSyncEngine({ getClient: async () => client });
  const snapshot = { value: 'new' };
  const result = await engine.pushCloud(snapshot);
  assert.equal(result.saved, true);
  assert.deepEqual(calls[0].payload, {
    version: 5, updated_at: calls[0].payload.updated_at, data: snapshot
  });
  assert.ok(calls[0].payload.updated_at);
  assert.deepEqual(calls[0].query.filters, [['user_id', 'user-1'], ['version', 4]]);
  assert.equal(localStorage.getItem('wealth-dashboard-v4'), JSON.stringify(snapshot));
});

test('a stale device write is rejected and both versions are preserved for review', async () => {
  globalThis.localStorage = makeStorage();
  localStorage.setItem('wealth-dashboard-v4:owner', 'user-1');
  const remote = { value: 'newer-cloud-copy' };
  const { client, calls } = makeClient({
    initialRow: { version: 4, data: { value: 'older-cloud-copy' }, updated_at: '2027-01-01T00:00:00.000Z' },
    updatedRow: { version: 5, data: remote, updated_at: '2027-01-01T00:02:00.000Z' },
    updateWins: false
  });
  const engine = createSyncEngine({ getClient: async () => client });
  const local = { value: 'stale-device-copy' };
  const result = await engine.pushCloud(local);
  assert.equal(result.saved, false);
  assert.equal(result.reason, 'version-conflict');
  assert.equal(calls[0].payload.version, 5);
  assert.deepEqual(calls[0].query.filters, [['user_id', 'user-1'], ['version', 4]]);
  const conflict = engine.readPendingConflict();
  assert.deepEqual(conflict.local, local);
  assert.deepEqual(conflict.cloud, remote);
  assert.equal(localStorage.getItem('wealth-dashboard-v4'), null);
});

test('does not retry a unique-key race before reading the winning first vault insert', async () => {
  globalThis.localStorage = makeStorage();
  localStorage.setItem('wealth-dashboard-v4:owner', 'user-1');
  const local = { value: 'device-first-copy' };
  const cloud = { value: 'other-device-first-copy' };
  let insertCalls = 0;
  let reads = 0;
  const client = {
    auth: { getSession: async () => ({ data: { session: { user: { id: 'user-1' } } }, error: null }) },
    from() {
      const query = {
        select() { return this; },
        eq() { return this; },
        async maybeSingle() {
          reads += 1;
          return { data: reads === 1 ? null : {
            data: cloud, updated_at: '2027-01-01T00:01:00.000Z', version: 1
          }, error: null };
        },
        async insert() {
          insertCalls += 1;
          return { error: Object.assign(new Error('duplicate key value violates unique constraint'), { code: '23505' }) };
        }
      };
      return query;
    }
  };
  const engine = createSyncEngine({ getClient: async () => client });
  const result = await engine.pushCloud(local);
  assert.deepEqual(result, { saved: false, reason: 'version-conflict' });
  assert.equal(insertCalls, 1);
  assert.deepEqual(engine.readPendingConflict().local, local);
  assert.deepEqual(engine.readPendingConflict().cloud, cloud);
});
