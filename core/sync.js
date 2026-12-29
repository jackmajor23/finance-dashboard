import { STORAGE_KEY } from './config.js';

export function createSyncEngine({ getClient, onStatus = () => {} }) {
  let saveTimer = null;
  let writeQueue = Promise.resolve();
  let latestRevision = 0;

  function readLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const value = JSON.parse(raw);
      return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
    } catch (error) {
      console.warn('Could not read the local finance cache:', error);
      return null;
    }
  }

  function writeLocal(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch (error) {
      console.error('Could not persist the local finance cache:', error);
      onStatus('Local storage full');
      return false;
    }
  }

  async function authenticatedClient() {
    const supabase = await getClient();
    if (!supabase) return { supabase: null, user: null };
    // getSession is the correct no-session-safe check; getUser returns an
    // AuthSessionMissingError for visitors who have not signed in yet.
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    return { supabase, user: data?.session?.user || null };
  }

  async function pullCloud() {
    onStatus('Checking cloud...');
    const { supabase, user } = await authenticatedClient();
    if (!supabase) {
      onStatus('Local only');
      return readLocal();
    }
    if (!user) {
      onStatus('Sign in to sync');
      return readLocal();
    }

    onStatus('Syncing...');
    const { data, error } = await supabase
      .from('finance_vaults')
      .select('data, updated_at, version')
      .eq('user_id', user.id)
      .maybeSingle();
    if (error) {
      onStatus('Sync error');
      throw error;
    }

    const local = readLocal();
    if (!data) {
      // Never silently upload browser-local finance data to a newly signed-in
      // account. The user can explicitly back it up after checking this device.
      onStatus(local ? 'No cloud backup — local data kept' : 'Cloud vault ready');
      return local;
    }
    if (!data.data || typeof data.data !== 'object' || Array.isArray(data.data)) {
      throw new Error('The cloud vault contains invalid data; local data was left untouched.');
    }

    const cloudTime = Date.parse(data.updated_at || '') || 0;
    const localTime = Date.parse(local?.lastUpdated || local?.meta?.updatedAt || '') || 0;
    const winner = local && localTime > cloudTime ? local : data.data;
    writeLocal(winner);
    onStatus('Synced');
    return winner;
  }

  async function pushCloud(snapshot = readLocal()) {
    if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) return;
    const revision = ++latestRevision;
    writeLocal(snapshot);

    const task = async () => {
      // A newer local save supersedes this queued snapshot.
      if (revision !== latestRevision) return;
      const { supabase, user } = await authenticatedClient();
      if (!supabase) {
        onStatus('Saved locally');
        return;
      }
      if (!user) {
        onStatus('Sign in to sync');
        return;
      }

      onStatus('Saving...');
      const updatedAt = snapshot.lastUpdated || snapshot.meta?.updatedAt || new Date().toISOString();
      const { error } = await supabase.from('finance_vaults').upsert({
        user_id: user.id,
        version: Number(snapshot.meta?.version) || 1,
        updated_at: updatedAt,
        data: snapshot
      }, { onConflict: 'user_id' });
      if (error) {
        onStatus('Save failed');
        throw error;
      }
      if (revision === latestRevision) onStatus('Synced');
    };

    writeQueue = writeQueue.catch(() => {}).then(task);
    return writeQueue;
  }

  function scheduleSave(snapshot, delayMs = 800) {
    if (snapshot) writeLocal(snapshot);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      pushCloud(snapshot || readLocal()).catch((error) => {
        console.error('Cloud sync failed:', error);
        onStatus('Save failed');
      });
    }, delayMs);
  }

  function exportJson(filename = 'finance-vault-backup.json') {
    const data = readLocal() || {};
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  return { readLocal, writeLocal, pullCloud, pushCloud, scheduleSave, exportJson };
}
