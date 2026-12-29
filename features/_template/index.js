/**
 * Feature Plugin Template
 * Copy this folder to features/<your-id>/, implement render(),
 * and register it in core/init.js.
 */
export default {
  id: 'template-feature',
  label: 'Template Feature',
  group: 'Custom',
  enabledByDefault: false,
  getNetWorthContribution(state) {
    return 0;
  },
  render(container, state, store) {
    container.innerHTML = `
      <div class="v2-card">
        <h3>Template Feature</h3>
        <p class="v2-muted">Replace this with your niche tracker UI.</p>
      </div>
    `;
  }
};
