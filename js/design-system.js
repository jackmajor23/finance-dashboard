/* Shared visual defaults for every Chart.js view. Loaded after Chart.js and before app modules. */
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
})();
