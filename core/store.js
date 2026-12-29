const listeners = new Set();

let state = {
  meta: { version: 1, updatedAt: null },
  enabledModules: ['overview', 'accounts', 'bills', 'custom-trackers'],
  customTrackers: [], // { id, name, target, items: [{ id, label, amount, date }] }
  modules: {}         // Niche plugin data keyed by module id
};

export const store = {
  get: () => state,
  replace(nextState) {
    state = nextState;
    listeners.forEach((fn) => fn(state));
  },
  update(updater) {
    const draft = structuredClone(state);
    updater(draft);
    draft.meta = draft.meta || { version: 1 };
    draft.meta.updatedAt = new Date().toISOString();
    state = draft;
    listeners.forEach((fn) => fn(state));
    return state;
  },
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }
};
