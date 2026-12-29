/* Shared visual defaults for every Chart.js view and accessible navigation context. */
(function () {
  'use strict';
  if (window.Chart) {
    const C = window.Chart;
    C.defaults.color = '#728177';
    C.defaults.font.family = "'DM Sans', system-ui, sans-serif";
    C.defaults.font.size = 11;
    C.defaults.plugins.legend.labels.color = '#718077';
    C.defaults.plugins.legend.labels.usePointStyle = true;
    C.defaults.plugins.legend.labels.pointStyle = 'circle';
    C.defaults.plugins.legend.labels.boxWidth = 8;
    C.defaults.plugins.legend.labels.boxHeight = 8;
    C.defaults.plugins.tooltip.backgroundColor = '#173b2a';
    C.defaults.plugins.tooltip.titleColor = '#f3f8f4';
    C.defaults.plugins.tooltip.bodyColor = '#d7e7dc';
    C.defaults.plugins.tooltip.borderColor = 'rgba(255,255,255,.12)';
    C.defaults.plugins.tooltip.borderWidth = 1;
    C.defaults.plugins.tooltip.padding = 11;
    C.defaults.plugins.tooltip.cornerRadius = 10;
    C.defaults.plugins.tooltip.displayColors = true;
    C.defaults.elements.line.borderWidth = 2.5;
    C.defaults.elements.line.tension = 0.34;
    C.defaults.elements.point.radius = 2;
    C.defaults.elements.point.hoverRadius = 5;
    C.defaults.elements.bar.borderRadius = 5;
    C.defaults.elements.bar.borderSkipped = false;
    C.defaults.animation.duration = 650;
    C.defaults.animation.easing = 'easeOutQuart';
  }

  // Keep the workspace context and accessible current-page state in sync
  // with the existing navigation without changing its routing behavior.
  function updateWorkspaceContext(button) {
    const note = document.querySelector('.workspace-topbar-note');
    if (note && button) {
      const label = button.cloneNode(true);
      label.querySelector('.nav-icon')?.remove();
      note.textContent = label.textContent.trim();
    }
    document.querySelectorAll('.nav-item[data-page]').forEach(item => {
      if (item === button) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });
  }
  const currentNav = document.querySelector('.nav-item[data-page].active');
  updateWorkspaceContext(currentNav);
  document.addEventListener('click', event => {
    const button = event.target.closest('.nav-item[data-page]');
    if (button) updateWorkspaceContext(button);
  });
})();
