const modules = new Map();

export function registerModule(mod) {
  modules.set(mod.id, mod);
}

export function getRegisteredModules() {
  return [...modules.values()];
}

export function getEnabledModules(state) {
  const enabled = new Set(state.enabledModules || []);
  return [...modules.values()].filter((m) => enabled.has(m.id));
}

export function calculatePluginNetWorth(state) {
  return getEnabledModules(state).reduce((sum, mod) => {
    const contrib = mod.getNetWorthContribution?.(state) ?? 0;
    return sum + (Number(contrib) || 0);
  }, 0);
}
