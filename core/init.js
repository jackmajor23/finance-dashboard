import { getSupabaseClient } from './supabase-client.js';
import { createSyncEngine } from './sync.js';
import { registerModule } from './registry.js';
import { store } from './store.js';
import customTrackers from '../features/custom-trackers/index.js';

registerModule(customTrackers);

function updateSyncBadge(statusText) {
  const el = document.getElementById('syncStatusBadge');
  if (el) el.textContent = statusText;
}

const sync = createSyncEngine({
  getClient: getSupabaseClient,
  onStatus: updateSyncBadge
});

window.vaultSync = sync;
window.vaultStore = store;

// Pull latest cloud state on boot (falls back cleanly to local cache)
sync.pullCloud()
  .then((data) => {
    if (data && typeof window.loadState === 'function') {
      store.replace(data);
    }
  })
  .catch((err) => {
    console.warn('Initial cloud pull skipped:', err.message || err);
  });
