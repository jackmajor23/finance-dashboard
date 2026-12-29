import { STORAGE_KEY } from './config.js';

export function createSyncEngine({ getClient, onStatus = () => {} }) {
  let saveTimer = null;
  let writeQueue = Promise.resolve();
  let latestRevision = 0;
  const OWNER_KEY = `${STORAGE_KEY}:owner`;
  const PENDING_BACKUP_KEY = `${STORAGE_KEY}:pending-backup`;

  function readPendingBackup() {
    try {
      const raw = localStorage.getItem(PENDING_BACKUP_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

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
    const localOwner = localStorage.getItem(OWNER_KEY);
    if (!data) {
      // Do not associate unclaimed data (or another user's data) with this
      // account without explicit confirmation.
      if (local && localOwner !== user.id) {
        try { localStorage.setItem(PENDING_BACKUP_KEY, JSON.stringify(local)); } catch (error) {
          console.error('Could not preserve the unclaimed local backup:', error);
        }
        onStatus('Device data needs backup confirmation');
      } else if (local) {
        await pushCloud(local);
      } else {
        localStorage.setItem(OWNER_KEY, user.id);
        onStatus('Cloud vault ready');
      }
      return local;
    }
    if (!data.data || typeof data.data !== 'object' || Array.isArray(data.data)) {
      throw new Error('The cloud vault contains invalid data; local data was left untouched.');
    }

    const sameOwner = localOwner === user.id;
    if (local && !sameOwner) {
      try { localStorage.setItem(PENDING_BACKUP_KEY, JSON.stringify(local)); } catch (error) {
        console.error('Could not preserve the unclaimed local backup:', error);
      }
    }
    const cloudTime = Date.parse(data.updated_at || '') || 0;
    const localTime = Date.parse(local?.lastUpdated || local?.meta?.updatedAt || '') || 0;
    const winner = sameOwner && local && localTime > cloudTime ? local : data.data;
    if (!writeLocal(winner)) {
      throw new Error('Cloud data was retrieved, but the local browser could not store it. Free browser storage space and retry.');
    }
    localStorage.setItem(OWNER_KEY, user.id);
    if (sameOwner && local && localTime > cloudTime) {
      await pushCloud(winner);
    } else {
      onStatus(readPendingBackup() ? 'Synced — device backup available' : 'Synced');
    }
    return winner;
  }

  async function pushCloud(snapshot = readLocal(), { allowUnowned = false } = {}) {
    if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) return;
    const revision = ++latestRevision;

    const task = async () => {
      // A newer local save supersedes this queued snapshot.
      if (revision !== latestRevision) return;
      const { supabase, user } = await authenticatedClient();
      // A newer save may arrive while session lookup is in flight.
      if (revision !== latestRevision) return { saved: false, reason: 'superseded' };
      if (!supabase) {
        onStatus('Saved locally');
        return { saved: false, reason: 'not-configured' };
      }
      if (!user) {
        onStatus('Sign in to sync');
        return { saved: false, reason: 'signed-out' };
      }
      const ownerId = localStorage.getItem(OWNER_KEY);
      if (ownerId !== user.id && !allowUnowned) {
        onStatus('Confirm device backup before uploading');
        return { saved: false, reason: 'confirmation-required' };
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
      if (!writeLocal(snapshot)) {
        onStatus('Cloud saved — local cache failed');
        return { saved: true, localCached: false };
      }
      localStorage.setItem(OWNER_KEY, user.id);
      localStorage.removeItem(PENDING_BACKUP_KEY);
      if (revision === latestRevision) onStatus('Synced');
      return { saved: true, localCached: true };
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

  return { readLocal, readPendingBackup, writeLocal, pullCloud, pushCloud, scheduleSave, exportJson };
}
