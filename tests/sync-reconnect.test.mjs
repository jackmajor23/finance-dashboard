import test from 'node:test';
import assert from 'node:assert/strict';
import { registerReconnectSync } from '../core/reconnect.js';

test('retries the latest local snapshot when the browser reconnects', async () => {
  let listener;
  let removed = false;
  const calls = [];
  const snapshot = { transactions: [{ id: 'offline-save' }] };
  const target = {
    addEventListener(name, callback) { assert.equal(name, 'online'); listener = callback; },
    removeEventListener(name, callback) { assert.equal(name, 'online'); assert.equal(callback, listener); removed = true; }
  };
  registerReconnectSync(target, {
    readLocal: () => snapshot,
    pushCloud: async value => { calls.push(value); return { saved: true }; }
  });
  listener();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(calls, [snapshot]);
  const dispose = registerReconnectSync(target, { readLocal: () => null, pushCloud() { throw new Error('must not run'); } });
  dispose();
  assert.equal(removed, true);
});

test('reports reconnect failures without throwing from the browser event handler', async () => {
  let listener;
  let reported;
  const target = { addEventListener(_name, callback) { listener = callback; }, removeEventListener() {} };
  registerReconnectSync(target, {
    readLocal: () => ({ transactions: [] }),
    pushCloud: async () => { throw new Error('network still unavailable'); }
  }, error => { reported = error; });
  listener();
  await new Promise(resolve => setImmediate(resolve));
  assert.match(reported.message, /network still unavailable/);
});
