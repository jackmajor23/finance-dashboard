export function registerReconnectSync(target, sync, onFailure = () => {}) {
  const retry = () => {
    const snapshot = sync.readLocal();
    if (!snapshot) return;
    Promise.resolve()
      .then(() => sync.pushCloud(snapshot))
      .catch(onFailure);
  };
  target.addEventListener('online', retry);
  return () => target.removeEventListener('online', retry);
}
