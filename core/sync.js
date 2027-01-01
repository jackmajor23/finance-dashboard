import { STORAGE_KEY } from './config.js';

const NON_RETRYABLE_CODES = new Set(['23502', '23503', '23505', '23514', '22P02', '42501']);

export function createSyncEngine({ getClient, onStatus = () => {} }) {
  let saveTimer = null;
  let writeQueue = Promise.resolve();
  let latestRevision = 0;
  const OWNER_KEY = `${STORAGE_KEY}:owner`;
  const PENDING_BACKUP_KEY = `${STORAGE_KEY}:pending-backup`;
  const PENDING_CONFLICT_KEY = `${STORAGE_KEY}:sync-conflict`;

  async function retryCloudRequest(operation, attempts = 3) {
    let lastError;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try {
        const result = await operation();
        if (result?.error) throw result.error;
        return result;
      } catch (error) {
        lastError = error;
        const status = Number(error?.status || error?.statusCode || 0);
        const code = String(error?.code || '');
        const transient = !NON_RETRYABLE_CODES.has(code)
          && (!status || status === 408 || status === 429 || status >= 500 || code === 'ECONNRESET' || code === 'ETIMEDOUT');
        if (!transient || attempt === attempts - 1) throw error;
        onStatus(`Sync interrupted — retrying (${attempt + 1}/${attempts - 1})`);
        await new Promise(resolve => setTimeout(resolve, 400 * (2 ** attempt)));
      }
    }
    throw lastError;
  }

  function readPendingBackup() {
    try {
      const raw = localStorage.getItem(PENDING_BACKUP_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function readPendingConflict() {
    try { return JSON.parse(localStorage.getItem(PENDING_CONFLICT_KEY) || 'null'); }
    catch { return null; }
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
    let data;
    try {
      ({ data } = await retryCloudRequest(() => supabase
        .from('finance_vaults')
        .select('data, updated_at, version')
        .eq('user_id', user.id)
        .maybeSingle()));
    } catch (error) {
      onStatus('Sync error — check connection and retry');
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
      try {
        localStorage.setItem(PENDING_BACKUP_KEY, JSON.stringify(local));
      } catch (error) {
        console.error('Could not preserve the unclaimed local backup:', error);
        onStatus('Device backup failed — local data kept');
        throw new Error('Could not preserve the existing device data before loading another account. Free browser storage space or export a backup, then retry.');
      }
    }
    const cloudTime = Date.parse(data.updated_at || '') || 0;
    const localTime = Date.parse(local?.lastUpdated || local?.meta?.updatedAt || '') || 0;
    const snapshotsDiffer = local && JSON.stringify(local) !== JSON.stringify(data.data);
    // When both copies have diverged beyond a short autosave window, preserve
    // both and require an explicit choice instead of silently overwriting either.
    if (sameOwner && snapshotsDiffer && localTime && cloudTime && Math.abs(localTime - cloudTime) > 120000) {
      try {
        localStorage.setItem(PENDING_CONFLICT_KEY, JSON.stringify({
          local, cloud: data.data, localUpdatedAt: localTime, cloudUpdatedAt: cloudTime,
          detectedAt: new Date().toISOString(), userId: user.id
        }));
      } catch (error) {
        console.error('Could not preserve both sync conflict versions:', error);
        throw new Error('A sync conflict was detected but could not be saved locally. Export a backup before continuing.');
      }
      onStatus('Sync conflict — review in Settings');
      return local;
    }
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

  async function pushCloud(snapshot = readLocal(), { allowUnowned = false, allowConflict = false } = {}) {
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
      if (readPendingConflict() && !allowConflict) {
        onStatus('Sync conflict — review in Settings');
        return { saved: false, reason: 'conflict-review-required' };
      }
      const ownerId = localStorage.getItem(OWNER_KEY);
      if (ownerId !== user.id && !allowUnowned) {
        onStatus('Confirm device backup before uploading');
        return { saved: false, reason: 'confirmation-required' };
      }

      onStatus('Saving...');
      const updatedAt = new Date().toISOString();
      let current;
      try {
        ({ data: current } = await retryCloudRequest(() => supabase
          .from('finance_vaults')
          .select('version, data, updated_at')
          .eq('user_id', user.id)
          .maybeSingle()));
        if (current) {
          // Compare-and-swap: only the device that observed this version may
          // advance it. Postgres evaluates the version predicate atomically.
          const expectedVersion = Number(current.version) || 1;
          const { data: updated } = await retryCloudRequest(() => supabase
            .from('finance_vaults')
            .update({ version: expectedVersion + 1, updated_at: updatedAt, data: snapshot })
            .eq('user_id', user.id)
            .eq('version', expectedVersion)
            .select('version')
            .maybeSingle());
          if (!updated) {
            const { data: latest } = await retryCloudRequest(() => supabase
              .from('finance_vaults')
              .select('data, updated_at, version')
              .eq('user_id', user.id)
              .maybeSingle());
            localStorage.setItem(PENDING_CONFLICT_KEY, JSON.stringify({
              local: snapshot, cloud: latest?.data || current.data,
              localUpdatedAt: Date.parse(updatedAt),
              cloudUpdatedAt: Date.parse(latest?.updated_at || current.updated_at || '') || Date.now(),
              detectedAt: new Date().toISOString(), userId: user.id
            }));
            onStatus('Sync conflict — review in Settings');
            return { saved: false, reason: 'version-conflict' };
          }
        } else {
          // First writer creates the row. A concurrent first insert is caught
          // below as a unique-key conflict and preserved for explicit review.
          await retryCloudRequest(() => supabase.from('finance_vaults').insert({
            user_id: user.id, version: 1, updated_at: updatedAt, data: snapshot
          }));
        }
      } catch (error) {
        // A competing first insert wins the unique user_id constraint. Preserve
        // both snapshots and let the user decide rather than retrying as upsert.
        if (String(error?.code || '') === '23505') {
          const { data: latest } = await retryCloudRequest(() => supabase
            .from('finance_vaults')
            .select('data, updated_at, version')
            .eq('user_id', user.id)
            .maybeSingle());
          if (latest?.data && typeof latest.data === 'object' && !Array.isArray(latest.data)) {
            localStorage.setItem(PENDING_CONFLICT_KEY, JSON.stringify({
              local: snapshot, cloud: latest.data,
              localUpdatedAt: Date.parse(updatedAt),
              cloudUpdatedAt: Date.parse(latest.updated_at || '') || Date.now(),
              detectedAt: new Date().toISOString(), userId: user.id
            }));
            onStatus('Sync conflict — review in Settings');
            return { saved: false, reason: 'version-conflict' };
          }
        }
        // A stale session can outlive a deleted Auth user. Postgres then rejects
        // the vault write with 23503 because finance_vaults.user_id references
        // auth.users. Clear only this browser session; never touch local finance data.
        const isDeletedAuthUser = String(error?.code || '') === '23503'
          && /finance_vaults_user_id_fkey/.test(`${error?.message || ''} ${error?.details || ''}`);
        if (isDeletedAuthUser) {
          try {
            await supabase.auth.signOut({ scope: 'local' });
          } catch (signOutError) {
            console.warn('Could not clear the expired local Supabase session:', signOutError);
          }
          onStatus('Session expired — sign in again; local data kept');
          return { saved: false, reason: 'stale-session' };
        }
        onStatus('Save failed — retry when connected');
        throw error;
      }
      // A newer local save may have arrived while this cloud write was in flight.
      // Never let an older upload overwrite that newer browser snapshot.
      if (revision !== latestRevision) {
        return { saved: false, reason: 'superseded' };
      }
      if (!writeLocal(snapshot)) {
        onStatus('Cloud saved — local cache failed');
        return { saved: true, localCached: false };
      }
      localStorage.setItem(OWNER_KEY, user.id);
      localStorage.removeItem(PENDING_BACKUP_KEY);
      if (allowConflict) localStorage.removeItem(PENDING_CONFLICT_KEY);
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

  async function resolveConflict(choice) {
    const conflict = readPendingConflict();
    if (!conflict || !['local', 'cloud'].includes(choice)) throw new Error('No sync conflict is waiting for review.');
    const snapshot = choice === 'cloud' ? conflict.cloud : conflict.local;
    if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) throw new Error('The selected copy is invalid.');
    if (!writeLocal(snapshot)) throw new Error('Could not save the selected copy on this device.');
    const result = await pushCloud(snapshot, { allowConflict: true });
    if (!result?.saved) throw new Error('The selected copy could not be synced. Both versions have been kept for review.');
    return result;
  }

  return { readLocal, readPendingBackup, readPendingConflict, resolveConflict, writeLocal, pullCloud, pushCloud, scheduleSave, exportJson };
}
