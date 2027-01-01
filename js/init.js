// ── Initialisation ───────────────────────────────────
// ── INIT ──
loadState();
if (typeof applyDashboardGradient === 'function') applyDashboardGradient();
_updateSidebarMeta();
const privacyHidden = !!S.settings.privacyMode;
const privacyIcon = document.querySelector('#eyeBtn span');
if (privacyIcon) privacyIcon.textContent = privacyHidden ? 'visibility_off' : 'visibility';
document.getElementById('eyeBtn')?.setAttribute('aria-pressed', String(privacyHidden));
renderOverview();
if (typeof initInvestments === 'function') initInvestments();
if (typeof updateMainHoldingFields === 'function') updateMainHoldingFields();
// Default the Premium Bonds prize-month input when it is present.
// The form now uses a single <input type="month"> (pbWinDate), not separate
// month/year fields. Keep this optional so page variants cannot break startup.
const pbWinDateInput = document.getElementById('pbWinDate');
if (pbWinDateInput && !pbWinDateInput.value) {
    const now = new Date();
    pbWinDateInput.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    if (typeof updatePBPrizeDrawHint === 'function') updatePBPrizeDrawHint();
}

// ── Global keyboard shortcut for undo ─────────────────
document.addEventListener('keydown', (e) => {
    // Leave native text editing undo to the focused form control.
    const target = e.target;
    if (target && (target.isContentEditable || target.closest?.('input, textarea, select, [contenteditable="true"], [role="textbox"]'))) return;
    // Ctrl+Z or Cmd+Z for undo
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        // Check for any available undo operation
        if (window._lastDeletedTx) {
            e.preventDefault();
            undoLastTxDelete();
        } else if (window._lastDeletedAccount) {
            e.preventDefault();
            undoLastAccountDelete();
        } else if (window._lastDeletedPBWin) {
            e.preventDefault();
            undoLastPBDelete();
        } else if (window._lastDeletedSalary) {
            e.preventDefault();
            undoLastSalaryDelete();
        } else if (window._lastDeletedBill) {
            e.preventDefault();
            undoLastBillDelete();
        } else if (window._lastDeletedProperty) {
            e.preventDefault();
            undoLastPropertyDelete();
        } else if (window._lastDeletedDebt) {
            e.preventDefault();
            undoLastDebtDelete();
        } else if (window._lastDeletedGoal) {
            e.preventDefault();
            undoLastGoalDelete();
        } else {
        }
    }
});


// Reveal the dashboard only after the synchronous local-first UI has rendered.
window.dispatchEvent(new Event("finance:app-ready"));
