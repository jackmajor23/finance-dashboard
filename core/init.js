import { getSupabaseClient } from './supabase-client.js';
import { createSyncEngine } from './sync.js';
import { registerModule } from './registry.js';
import { store } from './store.js';
import customTrackers from '../features/custom-trackers/index.js';

registerModule(customTrackers);

function updateSyncBadge(statusText) {
  const el = document.getElementById('syncStatusBadge');
  if (el) {
    el.textContent = statusText;
    el.setAttribute('aria-live', 'polite');
  }
}

const sync = createSyncEngine({
  getClient: getSupabaseClient,
  onStatus: updateSyncBadge
});

window.vaultSync = sync;
window.vaultStore = store;

// The legacy application state (window.S) is the source of truth. The
// separate plugin store is not the finance vault and must not replace it.
sync.pullCloud()
  .then((cloudState) => {
    if (!cloudState || typeof cloudState !== 'object') return;
    // Persist the selected cloud/local winner, then let the existing migration
    // and validation path hydrate the app's real state object.
    sync.writeLocal(cloudState);
    if (typeof window.loadState === 'function') {
      window.loadState();
      if (typeof window.renderOverview === 'function') window.renderOverview();
    }
  })
  .catch((error) => {
    console.warn('Initial cloud sync skipped; local data remains available:', error);
    updateSyncBadge('Sync unavailable');
  });
