import test from 'node:test';
import assert from 'node:assert/strict';
import { createSyncEngine } from '../core/sync.js';
import { STORAGE_KEY } from '../core/config.js';

function makeStorage() {
  const values = new Map();
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
    clear() { values.clear(); }
  };
}

function makeClient(userId, vault = null) {
  const calls = [];
  const client = {
    auth: {
      async getSession() {
        return { data: { session: userId ? { user: { id: userId } } : null }, error: null };
      }
    },
    from(table) {
      assert.equal(table, 'finance_vaults');
      const query = { mode: '', payload: null, filters: [] };
      query.select = function () { if (this.mode !== 'update') this.mode = 'select'; return this; };
      query.eq = function (column, value) { this.filters.push([column, value]); return this; };
      query.update = function (row) { this.mode = 'update'; this.payload = row; calls.push({ type: 'update', row }); return this; };
      query.insert = function (row) { this.mode = 'insert'; this.payload = row; calls.push({ type: 'insert', row }); return Promise.resolve({ error: null }); };
      query.maybeSingle = async function () {
        if (this.mode === 'select') return { data: vault, error: null };
        if (this.mode === 'update') return { data: { version: this.payload.version }, error: null };
        throw new Error('Unexpected query mode: ' + this.mode);
      };
      return query;
    }
  };
  return { client, calls };
}

test('reads and preserves local data for signed-out visitors', async () => {
  globalThis.localStorage = makeStorage();
  const local = { transactions: [{ id: 't1', amount: 12 }] };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(local));
  const engine = createSyncEngine({ getClient: async () => makeClient(null).client });
  assert.deepEqual(await engine.pullCloud(), local);
  assert.deepEqual(engine.readLocal(), local);
});

test('does not silently upload unclaimed device data to a new account', async () => {
  globalThis.localStorage = makeStorage();
  const local = { transactions: [{ id: 'local-only' }] };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(local));
  const { client, calls } = makeClient('user-a');
  const engine = createSyncEngine({ getClient: async () => client });
  assert.deepEqual(await engine.pullCloud(), local);
  assert.deepEqual(engine.readPendingBackup(), local);
  assert.equal(calls.length, 0);
});

test('requires explicit backup permission before uploading unclaimed data', async () => {
  globalThis.localStorage = makeStorage();
  const local = { transactions: [{ id: 'local-only' }] };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(local));
  const { client, calls } = makeClient('user-a');
  const engine = createSyncEngine({ getClient: async () => client });
  await engine.pullCloud();
  await engine.pushCloud(engine.readPendingBackup());
  assert.equal(calls.length, 0);
  await engine.pushCloud(engine.readPendingBackup(), { allowUnowned: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].row.user_id, 'user-a');
  assert.equal(localStorage.getItem(`${STORAGE_KEY}:owner`), 'user-a');
  assert.equal(engine.readPendingBackup(), null);
});

test('loads cloud data instead of another account local cache', async () => {
  globalThis.localStorage = makeStorage();
  const local = { transactions: [{ id: 'user-a-data' }] };
  const cloud = { transactions: [{ id: 'user-b-data' }] };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(local));
  localStorage.setItem(`${STORAGE_KEY}:owner`, 'user-a');
  const { client, calls } = makeClient('user-b', {
    data: cloud,
    updated_at: '2026-01-01T00:00:00.000Z',
    version: 1
  });
  const engine = createSyncEngine({ getClient: async () => client });
  assert.deepEqual(await engine.pullCloud(), cloud);
  assert.deepEqual(engine.readLocal(), cloud);
  assert.deepEqual(engine.readPendingBackup(), local);
  assert.equal(calls.length, 0);
});

test('keeps local cache when cloud upsert fails', async () => {
  globalThis.localStorage = makeStorage();
  const local = { transactions: [{ id: 'safe-local' }] };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(local));
  const { client } = makeClient('user-a');
  client.from = () => ({
    select() { return { eq() { return { async maybeSingle() { return { data: null, error: null }; } }; } }; },
    async insert() { return { error: new Error('network unavailable') }; }
  });
  const engine = createSyncEngine({ getClient: async () => client });
  await assert.rejects(engine.pushCloud(local, { allowUnowned: true }), /network unavailable/);
  assert.deepEqual(engine.readLocal(), local);
});

test('reports cloud success separately when the local cache cannot be updated', async () => {
  const values = new Map();
  let failWrites = false;
  globalThis.localStorage = {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) {
      if (failWrites) throw new Error('quota exceeded');
      values.set(key, String(value));
    },
    removeItem(key) { values.delete(key); }
  };
  const local = { transactions: [{ id: 'cloud-only-save' }] };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(local));
  const { client } = makeClient('user-a');
  const statuses = [];
  const engine = createSyncEngine({ getClient: async () => client, onStatus: value => statuses.push(value) });
  failWrites = true;
  const result = await engine.pushCloud(local, { allowUnowned: true });
  assert.deepEqual(result, { saved: true, localCached: false });
  assert.ok(statuses.includes('Cloud saved — local cache failed'));
  assert.equal(localStorage.getItem(`${STORAGE_KEY}:owner`), null);
});

test('preserves divergent same-account versions until the user chooses one', async () => {
  globalThis.localStorage = makeStorage();
  const local = { lastUpdated: '2026-12-29T10:00:00.000Z', transactions: [{ id: 'local-copy' }] };
  const cloud = { lastUpdated: '2026-12-29T10:10:00.000Z', transactions: [{ id: 'cloud-copy' }] };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(local));
  localStorage.setItem(`${STORAGE_KEY}:owner`, 'user-a');
  const { client, calls } = makeClient('user-a', { data: cloud, updated_at: '2026-12-29T10:10:00.000Z', version: 1 });
  const statuses = [];
  const engine = createSyncEngine({ getClient: async () => client, onStatus: value => statuses.push(value) });
  assert.deepEqual(await engine.pullCloud(), local);
  assert.deepEqual(engine.readPendingConflict().local, local);
  assert.deepEqual(engine.readPendingConflict().cloud, cloud);
  assert.ok(statuses.includes('Sync conflict — review in Settings'));
  const blocked = await engine.pushCloud(local);
  assert.equal(blocked.reason, 'conflict-review-required');
  assert.equal(calls.length, 0);
  await engine.resolveConflict('cloud');
  assert.deepEqual(engine.readLocal(), cloud);
  assert.equal(engine.readPendingConflict(), null);
  assert.equal(calls.length, 1);
});


test('retries transient Supabase writes and succeeds without losing the local snapshot', async () => {
  globalThis.localStorage = makeStorage();
  const local = { transactions: [{ id: 'retry-save', amount: 42 }] };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(local));
  let attempts = 0;
  const { client } = makeClient('user-retry');
  client.from = () => ({
    select() { return { eq() { return { async maybeSingle() { return { data: null, error: null }; } }; } }; },
    async insert() {
      attempts += 1;
      if (attempts < 3) return { error: new Error('temporary network interruption') };
      return { error: null };
    }
  });
  const statuses = [];
  const engine = createSyncEngine({ getClient: async () => client, onStatus: value => statuses.push(value) });
  const result = await engine.pushCloud(local, { allowUnowned: true });
  assert.deepEqual(result, { saved: true, localCached: true });
  assert.equal(attempts, 3);
  assert.deepEqual(engine.readLocal(), local);
  assert.ok(statuses.some(status => status.includes('retrying')));
});

test('clears a stale session when its deleted Auth user violates the vault foreign key', async () => {
  globalThis.localStorage = makeStorage();
  const local = { transactions: [{ id: 'preserve-after-session-expiry', amount: 99 }] };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(local));
  const { client } = makeClient('deleted-user');
  let signOutOptions = null;
  client.auth.signOut = async options => {
    signOutOptions = options;
    return { error: null };
  };
  client.from = () => ({
    select() { return { eq() { return { async maybeSingle() { return { data: null, error: null }; } }; } }; },
    async insert() {
      return { error: Object.assign(new Error('insert or update violates foreign key constraint "finance_vaults_user_id_fkey"'), { code: '23503' }) };
    }
  });
  const statuses = [];
  const engine = createSyncEngine({ getClient: async () => client, onStatus: value => statuses.push(value) });
  const result = await engine.pushCloud(local, { allowUnowned: true });
  assert.deepEqual(result, { saved: false, reason: 'stale-session' });
  assert.deepEqual(signOutOptions, { scope: 'local' });
  assert.deepEqual(engine.readLocal(), local);
  assert.ok(statuses.includes('Session expired — sign in again; local data kept'));
});


test('does not replace another account local data when its backup cannot be written', async () => {
  const storage = makeStorage();
  const local = { transactions: [{ id: 'user-a-data' }] };
  const cloud = { transactions: [{ id: 'user-b-data' }] };
  storage.setItem(STORAGE_KEY, JSON.stringify(local));
  storage.setItem(`${STORAGE_KEY}:owner`, 'user-a');
  const originalSetItem = storage.setItem.bind(storage);
  storage.setItem = (key, value) => {
    if (key === `${STORAGE_KEY}:pending-backup`) throw new Error('quota exceeded');
    originalSetItem(key, value);
  };
  globalThis.localStorage = storage;
  const { client, calls } = makeClient('user-b', {
    data: cloud,
    updated_at: '2026-12-30T00:00:00.000Z',
    version: 1
  });
  const statuses = [];
  const engine = createSyncEngine({ getClient: async () => client, onStatus: value => statuses.push(value) });
  await assert.rejects(engine.pullCloud(), /Could not preserve the existing device data/);
  assert.deepEqual(engine.readLocal(), local);
  assert.equal(localStorage.getItem(`${STORAGE_KEY}:owner`), 'user-a');
  assert.equal(engine.readPendingBackup(), null);
  assert.equal(calls.length, 0);
  assert.ok(statuses.includes('Device backup failed — local data kept'));
});


test('an older in-flight cloud save cannot overwrite a newer local snapshot', async () => {
  globalThis.localStorage = makeStorage();
  const older = { lastUpdated: '2027-01-01T00:00:00.000Z', transactions: [{ id: 'older' }] };
  const newer = { lastUpdated: '2027-01-01T00:01:00.000Z', transactions: [{ id: 'newer' }] };
  const { client } = makeClient('user-a');
  let releaseFirst;
  let signalFirstStarted;
  const firstStarted = new Promise(resolve => { signalFirstStarted = resolve; });
  const firstWrite = new Promise(resolve => { releaseFirst = resolve; });
  let attempts = 0;
  client.from = () => ({
    select() { return { eq() { return { async maybeSingle() { return { data: null, error: null }; } }; } }; },
    async insert() {
      attempts += 1;
      if (attempts === 1) { signalFirstStarted(); await firstWrite; return { error: null }; }
      return { error: Object.assign(new Error('rejected newer snapshot'), { status: 400 }) };
    }
  });
  const engine = createSyncEngine({ getClient: async () => client });
  const olderSave = engine.pushCloud(older, { allowUnowned: true });
  await firstStarted;
  engine.writeLocal(newer);
  const newerSave = engine.pushCloud(newer, { allowUnowned: true });
  releaseFirst();
  assert.deepEqual(await olderSave, { saved: false, reason: 'superseded' });
  await assert.rejects(newerSave, /rejected newer snapshot/);
  assert.deepEqual(engine.readLocal(), newer);
});
