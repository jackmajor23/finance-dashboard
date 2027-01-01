export function readRestorePoints(storage, key) {
  const raw = storage.getItem(key);
  if (!raw) return [];
  const points = JSON.parse(raw);
  if (!Array.isArray(points)) throw new Error('Backup history is invalid and has been left untouched.');
  return points;
}

export function replaceWithRestorePoint({ storage, dataKey, backupsKey, nextSnapshot, isValid, now = new Date().toISOString(), limit = 5 }) {
  if (!isValid(nextSnapshot)) throw new Error('The selected finance data is invalid.');
  const currentRaw = storage.getItem(dataKey);
  let current = null;
  if (currentRaw !== null) {
    current = JSON.parse(currentRaw);
    if (!isValid(current)) throw new Error('Current device data could not be validated. Nothing was replaced.');
  }

  const points = readRestorePoints(storage, backupsKey);
  if (current) points.unshift({ savedAt: now, data: current });
  if (current) storage.setItem(backupsKey, JSON.stringify(points.slice(0, limit)));
  storage.setItem(dataKey, JSON.stringify(nextSnapshot));
  return { backedUpCurrent: !!current };
}
