import { getSupabaseClient, isSupabaseConfigured } from './supabase-client.js';
import { createSyncEngine } from './sync.js?v=20261231-backup-failure-protection-1';
import { registerModule } from './registry.js';
import { store } from './store.js';
import { registerReconnectSync } from './reconnect.js';
import customTrackers from '../features/custom-trackers/index.js';

registerModule(customTrackers);

function updateSyncBadge(statusText) {
  const el = document.getElementById('syncStatusBadge');
  if (el) el.textContent = statusText;
  const button = document.getElementById('vaultAuthButton');
  if (button && window.vaultUser) button.textContent = 'Sign out';
  else if (button) button.textContent = 'Sign in';
  const panel = document.querySelector('.vault-sync-panel');
  if (panel) panel.classList.toggle('is-signed-in', !!window.vaultUser);
  const chip = document.querySelector('.user-chip');
  if (chip) chip.classList.toggle('is-signed-in', !!window.vaultUser);
  const backup = document.getElementById('vaultBackupButton');
  if (backup) backup.hidden = !window.vaultUser || !/backup available|confirmation/i.test(statusText);
  const actions = document.querySelector('.user-chip-actions');
  if (actions) {
    let review = document.getElementById('vaultConflictReviewButton');
    if (/sync conflict/i.test(statusText)) {
      if (!review) {
        review = document.createElement('button');
        review.type = 'button'; review.id = 'vaultConflictReviewButton';
        review.className = 'vault-auth-link'; review.textContent = 'Review sync conflict';
        review.addEventListener('click', () => window.nav?.('settings'));
        actions.appendChild(review);
      }
      review.hidden = false;
    } else if (review) review.hidden = true;
  }
}

const sync = createSyncEngine({
  getClient: getSupabaseClient,
  onStatus: updateSyncBadge
});

window.vaultSync = sync;
window.vaultStore = store;

registerReconnectSync(window, sync, error => {
  console.warn('Reconnect sync failed; local finance data remains available:', error);
  updateSyncBadge('Reconnect failed — local data kept');
});

function hydrateFinanceState() {
  if (typeof window.loadState === 'function') {
    window.loadState();
    if (typeof window._updateSidebarMeta === 'function') window._updateSidebarMeta();
    if (typeof window.renderOverview === 'function') window.renderOverview();
  }
}

async function refreshCloudState() {
  try {
    const cloudState = await sync.pullCloud();
    if (cloudState && typeof cloudState === 'object') hydrateFinanceState();
  } catch (error) {
    console.warn('Cloud sync skipped; local data remains available:', error);
    updateSyncBadge('Sync unavailable');
  }
}

window.openVaultAuth = () => {
  const modal = document.getElementById('vaultAuthModal');
  const status = document.getElementById('vaultAuthStatus');
  if (!modal) return;
  if (window.vaultUser) {
    window.vaultSignOut();
    return;
  }
  if (status) status.textContent = isSupabaseConfigured()
    ? 'Use your Supabase account to enable cloud sync.'
    : 'Supabase is not configured. Add the public project URL and anon/publishable key.';
  modal.classList.remove('hidden');
};

window.closeVaultAuth = () => {
  document.getElementById('vaultAuthModal')?.classList.add('hidden');
};

async function submitVaultAuth(mode) {
  const email = document.getElementById('vaultAuthEmail')?.value.trim();
  const password = document.getElementById('vaultAuthPassword')?.value;
  const status = document.getElementById('vaultAuthStatus');
  const setStatus = (message) => { if (status) status.textContent = message; };
  if (!email || !password) return setStatus('Enter your email and password.');
  if (password.length < 6) return setStatus('Password must be at least 6 characters.');
  try {
    const client = await getSupabaseClient();
    if (!client) return setStatus('Supabase is not configured.');
    setStatus(mode === 'signup' ? 'Creating account...' : 'Signing in...');
    const result = mode === 'signup'
      ? await client.auth.signUp({ email, password })
      : await client.auth.signInWithPassword({ email, password });
    if (result.error) throw result.error;
    if (mode === 'signup' && !result.data.session) {
      setStatus('Account created. Check your email to confirm it, then return here to sign in.');
      return;
    }
    window.vaultUser = result.data.user || result.data.session?.user || null;
    setStatus('Signed in. Loading your cloud vault...');
    await refreshCloudState();
    window.closeVaultAuth();
    if (typeof window.toast === 'function') window.toast('Cloud sync connected');
  } catch (error) {
    console.error('Vault authentication failed:', error);
    setStatus(error.message || 'Authentication failed. Please try again.');
  }
}


window.vaultBackupLocal = async () => {
  if (!window.vaultUser) return updateSyncBadge('Sign in before backing up');
  const localSnapshot = sync.readPendingBackup() || sync.readLocal();
  if (!localSnapshot || typeof localSnapshot !== 'object') return updateSyncBadge('No local data to back up');
  if (!window.confirm('Upload the finance data currently stored on this device to your signed-in Supabase account? Only continue if this is the correct account.')) return;
  try {
    const result = await sync.pushCloud(localSnapshot, { allowUnowned: true });
    if (!result?.saved) {
      updateSyncBadge('Backup not completed — check sign-in and retry');
      return;
    }
    hydrateFinanceState();
    if (typeof window.toast === 'function') window.toast(result.localCached
      ? 'This device has been backed up to the cloud'
      : 'Cloud backup saved, but the local cache could not be updated');
  } catch (error) {
    console.error('Manual cloud backup failed:', error);
    updateSyncBadge('Backup failed');
  }
};
window.vaultSignIn = () => submitVaultAuth('signin');
window.vaultSignUp = () => submitVaultAuth('signup');
window.vaultSignOut = async () => {
  try {
    const client = await getSupabaseClient();
    if (!client) return;
    const { error } = await client.auth.signOut({ scope: 'local' });
    if (error) throw error;
    window.vaultUser = null;
    updateSyncBadge('Signed out — saved locally');
    if (typeof window.toast === 'function') window.toast('Signed out. Your local data is unchanged.');
  } catch (error) {
    console.error('Vault sign out failed:', error);
    updateSyncBadge('Sign out failed');
  }
};

(async () => {
  try {
    const client = await getSupabaseClient();
    if (!client) {
      updateSyncBadge('Local only · not syncing');
      window.setTimeout(() => window.openVaultAuth?.(), 250);
      return;
    }
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    window.vaultUser = data.session?.user || null;
    if (!window.vaultUser) window.setTimeout(() => window.openVaultAuth?.(), 250);
    client.auth.onAuthStateChange((event, session) => {
      window.vaultUser = session?.user || null;
      if (event === 'SIGNED_OUT') updateSyncBadge('Signed out — saved locally');
    });
    await refreshCloudState();
  } catch (error) {
    console.warn('Supabase initialisation failed; local data remains available:', error);
    updateSyncBadge('Sync unavailable');
  }
})();
