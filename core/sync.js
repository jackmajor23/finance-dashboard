import { STORAGE_KEY } from './config.js';

export function createSyncEngine({ getClient, onStatus = () => {} }) {
  let saveTimer = null;

  function readLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function writeLocal(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota errors; cloud remains source of truth
    }
  }

  async function pullCloud() {
    const supabase = await getClient();
    if (!supabase) {
      onStatus('Local only');
      return readLocal();
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      onStatus('Signed out (local cache)');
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
    if (!data && local) {
      await pushCloud(local);
      return local;
    }
    if (!data) {
      onStatus('Synced');
      return null;
    }

    const cloudTime = Date.parse(data.updated_at || 0);
    const localTime = Date.parse(local?.lastUpdated || local?.meta?.updatedAt || 0);
    const winner = local && localTime > cloudTime ? local : data.data;

    writeLocal(winner);
    onStatus('Synced');
    return winner;
  }

  async function pushCloud(snapshot = readLocal()) {
    if (!snapshot) return;
    writeLocal(snapshot);

    const supabase = await getClient();
    if (!supabase) {
      onStatus('Saved locally');
      return;
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      onStatus('Saved locally');
      return;
    }

    onStatus('Saving...');
    const updatedAt = snapshot.lastUpdated || snapshot.meta?.updatedAt || new Date().toISOString();
    const { error } = await supabase
      .from('finance_vaults')
      .upsert({
        user_id: user.id,
        version: snapshot.meta?.version ?? 1,
        updated_at: updatedAt,
        data: snapshot
      }, { onConflict: 'user_id' });

    if (error) {
      onStatus('Save failed');
      throw error;
    }
    onStatus('Synced');
  }

  function scheduleSave(snapshot, delayMs = 800) {
    if (snapshot) writeLocal(snapshot);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      pushCloud(snapshot || readLocal()).catch((err) => console.error('Sync failed:', err));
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
    URL.revokeObjectURL(url);
  }

  return { readLocal, writeLocal, pullCloud, pushCloud, scheduleSave, exportJson };
}
