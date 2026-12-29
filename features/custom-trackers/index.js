/**
 * Flexible Niche Trackers Module
 * Spin up quick ledgers (e.g. Car Fund, Holiday Pot, Allowance) without editing core code.
 */
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

export default {
  id: 'custom-trackers',
  label: 'Custom Trackers',
  group: 'Custom',
  enabledByDefault: true,
  getNetWorthContribution(state) {
    return (state.customTrackers || []).reduce((sum, t) => {
      const total = (t.items || []).reduce((s, item) => s + (Number(item.amount) || 0), 0);
      return sum + total;
    }, 0);
  },
  render(container, state, store) {
    const trackers = state.customTrackers || [];
    container.innerHTML = `
      <div class="v2-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <h3 style="margin:0;">Custom Trackers</h3>
          <button type="button" id="addCustomTrackerBtn" class="v2-btn">+ New Tracker</button>
        </div>
        ${trackers.length === 0
          ? '<p class="v2-muted">No custom trackers yet. Create one for any niche fund or allowance.</p>'
          : trackers.map((t) => {
              const total = (t.items || []).reduce((s, i) => s + (Number(i.amount) || 0), 0);
              return `
                <div class="v2-tracker-row">
                  <span>${escapeHtml(t.name)}</span>
                  <span class="num">${total.toFixed(2)}${t.target ? ` / ${Number(t.target).toFixed(2)}` : ''}</span>
                </div>
              `;
            }).join('')}
      </div>
    `;
    container.querySelector('#addCustomTrackerBtn')?.addEventListener('click', () => {
      const name = prompt('Tracker name (e.g. Car Maintenance):')?.trim();
      if (!name) return;
      const rawTarget = prompt('Optional target amount:') || '0';
      const target = Number(rawTarget);
      if (!Number.isFinite(target) || target < 0) {
        alert('Enter a valid target amount of zero or more.');
        return;
      }
      store.update((draft) => {
        draft.customTrackers = draft.customTrackers || [];
        draft.customTrackers.push({ id: crypto.randomUUID(), name, target, items: [] });
      });
    });
  }
};
