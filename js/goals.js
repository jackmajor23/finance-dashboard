// ── Goals ─────────────────────────────────────────────
// JS: GOALS
// ═══════════════════════════════════════════════════
const GOAL_COLS = ['#034694'];

/** Quick-add template library for goals */
const GOAL_TEMPLATES = [
  { name: 'House Deposit', emoji: '🏠', target: 50000, monthly: 500 },
  { name: 'Emergency Fund', emoji: '🚨', target: 10000, monthly: 200 },
  { name: 'New Car', emoji: '🚗', target: 15000, monthly: 300 },
  { name: 'Vacation', emoji: '✈️', target: 3000, monthly: 250 },
  { name: 'Wedding', emoji: '💍', target: 20000, monthly: 500 },
  { name: 'Retirement', emoji: '🏖️', target: 500000, monthly: 1000 },
  { name: 'Education', emoji: '🎓', target: 10000, monthly: 200 },
  { name: 'Home Renovation', emoji: '🏠', target: 25000, monthly: 400 },
  { name: 'Investment Portfolio', emoji: '📈', target: 100000, monthly: 1000 },
  { name: 'Gaming PC', emoji: '🎮', target: 2000, monthly: 200 },
  { name: 'Wedding Ring', emoji: '💍', target: 5000, monthly: 200 },
  { name: 'Holiday Gift Fund', emoji: '🎁', target: 1000, monthly: 100 },
];

let _goalDragSrc = null;

function isValidGoalAmounts(target, saved, monthly) {
  return Number.isFinite(Number(target)) && Number(target) > 0
    && Number.isFinite(Number(saved)) && Number(saved) >= 0
    && Number.isFinite(Number(monthly)) && Number(monthly) >= 0;
}

// ── Schedule Calculator ────────────────────────────────
// Returns null if both start+end dates aren't set.
// Otherwise compares actual saved vs. what should have been
// saved by today using linear interpolation across the timeline.
//
//   expectedSaved = target × (elapsed / total duration)
//   delta         = saved − expectedSaved
//
// Thresholds (% of target):
//   delta > +2%  → ahead
//   delta < −2%  → behind
//   otherwise    → on track
//
function _goalSchedule(g, currentSaved = Number(g.saved) || 0) {
  if (!g.startDate || !g.date) return null;
  const start = new Date(g.startDate);
  const end = new Date(g.date);
  const now = new Date();
  const total = end - start;
  if (total <= 0) return null;
  const elapsed = clamp(now - start, 0, total);
  const pctTime = elapsed / total;                         // 0–1: how far through the timeline we are
  const expectedSaved = g.target * pctTime;
  const delta = currentSaved - expectedSaved;                    // +ve = ahead, -ve = behind
  const threshold = g.target * 0.02;                        // 2% buffer avoids hair-trigger flipping
  const status = delta > threshold ? 'ahead' : delta < -threshold ? 'behind' : 'on-track';
  return { expectedSaved, delta, pctTime, status };
}

// ── Render Goal Templates ─────────────────────────────
function renderGoalTemplates() {
  const container = document.getElementById('goalTemplates');
  if (!container) return;
  const existingNames = new Set(S.goals.map(g => g.name.toLowerCase()));
  container.innerHTML = GOAL_TEMPLATES
    .filter(t => !existingNames.has(t.name.toLowerCase()))
    .map(t => {
      const safe = t.name.replace(/'/g, "\\'");
      return `<button class="btn btn-secondary btn-sm" onclick="applyGoalTemplate('${safe}', ${t.target}, ${t.monthly}, '${t.emoji}')">
        <span class="goal-template-icon">${t.emoji}</span><span>${t.name}</span>
      </button>`;
    }).join('');

  // Populate linked account dropdown and initialise multi-account funding rows.
  const accountSelect = document.getElementById('gLinkedAccount');
  if (accountSelect) {
    const currentValue = accountSelect.value;
    accountSelect.innerHTML = '<option value="">No account linked</option>' +
      S.accounts.map((a, idx) => `<option value="${idx}">${escHtml(a.name || '')} (${escHtml(a.type || '')})</option>`).join('');
    accountSelect.value = currentValue;
  }
  const fundingWrap = document.getElementById('gFundingAllocations');
  if (fundingWrap && !fundingWrap.dataset.initialized) {
    renderGoalFundingAllocations('gFundingAllocations', []);
    fundingWrap.dataset.initialized = 'true';
  }
}

function _goalFundingMarkup(containerId, allocations = []) {
  const rows = Array.isArray(allocations) ? allocations : [];
  return rows.map((allocation, idx) => `<div class="goal-funding-row"><select name="goalFundingAccount[]" aria-label="Funding account" data-goal-account><option value="">Select account</option>${S.accounts.map((account, accountIdx) => `<option value="${accountIdx}" ${Number(allocation.accountId) === accountIdx ? 'selected' : ''}>${escHtml(account.name || '')}</option>`).join('')}</select><div class="money-field"><input type="text" name="goalFundingAllocationAmount[]" aria-label="Funding allocation amount" inputmode="decimal" data-goal-allocation-amount value="${Number(allocation.amount || 0) ? Number(allocation.amount).toLocaleString('en-GB') : ''}" placeholder="Amount" oninput="formatMoney(this)"/><span class="currency">£</span></div><button type="button" class="icon-btn del" onclick="removeGoalFundingAllocation('${containerId}',${idx})" aria-label="Remove funding account">✕</button></div>`).join('');
}
function renderGoalFundingAllocations(containerId, allocations = []) { const wrap = document.getElementById(containerId); if (wrap) wrap.innerHTML = _goalFundingMarkup(containerId, allocations); }
function addGoalFundingAllocation(containerId) {
  const wrap = document.getElementById(containerId); if (!wrap) return;
  const allocations = [...wrap.querySelectorAll('.goal-funding-row')].map(row => ({ accountId: row.querySelector('[data-goal-account]')?.value || '', amount: row.querySelector('[data-goal-allocation-amount]')?.value || '' }));
  allocations.push({ accountId: '', amount: '' }); renderGoalFundingAllocations(containerId, allocations);
}
function removeGoalFundingAllocation(containerId, index) {
  const wrap = document.getElementById(containerId); if (!wrap) return;
  const allocations = [...wrap.querySelectorAll('.goal-funding-row')].map(row => ({ accountId: row.querySelector('[data-goal-account]')?.value || '', amount: row.querySelector('[data-goal-allocation-amount]')?.value || '' }));
  allocations.splice(index, 1); renderGoalFundingAllocations(containerId, allocations);
}
function readGoalFundingAllocations(containerId) {
  const wrap = document.getElementById(containerId); if (!wrap) return [];
  return [...wrap.querySelectorAll('.goal-funding-row')].map(row => ({ accountValue: row.querySelector('[data-goal-account]')?.value || '', amount: parseMoney(row.querySelector('[data-goal-allocation-amount]')?.value) || 0 })).filter(row => row.accountValue !== '' && Number.isInteger(Number(row.accountValue)) && Number(row.accountValue) >= 0 && row.amount > 0).map(row => ({ accountId: Number(row.accountValue), amount: row.amount }));
}

function toggleGoalForm() {
  const form = document.getElementById('goalAddFormBox');
  if (!form) return;
  if (form.classList.contains('hidden')) openModal('goalAddFormBox');
  else closeModal('goalAddFormBox');
}

function applyGoalTemplate(name, target, monthly, emoji) {
  document.getElementById('gName').value = name;
  document.getElementById('gTarget').value = target;
  document.getElementById('gMonthly').value = monthly;
  document.getElementById('gEmoji').value = emoji;
  // Open the destination first so the shared body-scroll lock and backdrop never drop between modals.
  openModal('goalAddFormBox');
  closeModal('goalQuickAddModal');
}

// ── Render ─────────────────────────────────────────────
function renderGoals() {
  const grid = document.getElementById('goalsGrid');

  if (!S.goals.length) {
    grid.innerHTML = `<div class="empty" style="grid-column:1/-1"><div class="ei">◐</div><p>No goals yet.</p></div>`;
    renderGoalTemplates();
    return;
  }
  renderGoalTemplates();
  grid.innerHTML = S.goals.map((g, i) => {
    const accountFundingTotal = (Array.isArray(g.fundingAllocations) ? g.fundingAllocations : []).reduce((sum, item) => sum + Math.max(0, Number(item.amount) || 0), 0);
    const goalTotal = Math.max(0, Number(g.saved) || 0) + accountFundingTotal;
    const p = clamp(goalTotal / g.target, 0, 1);
    const col = GOAL_COLS[i % GOAL_COLS.length];
    const rem = Math.max(0, g.target - goalTotal);
    const now = new Date(), end = g.date ? new Date(g.date) : null;
    const mo = end ? Math.max(0, Math.round((end - now) / (1000 * 60 * 60 * 24 * 30.5))) : null;
    const contribs = g.contributions || [];
    const sched = _goalSchedule(g, goalTotal);

    // ── Date label ────────────────────────────────────
    let dateLabel = 'No target date';
    if (g.startDate && g.date) {
      dateLabel = `${fmtDate(g.startDate)} → ${fmtDate(g.date)}${mo != null ? ' · ' + mo + ' mo' : ''}`;
    } else if (g.date) {
      dateLabel = `Target: ${fmtDate(g.date)}${mo != null ? ' · ' + mo + ' mo' : ''}`;
    } else if (g.startDate) {
      dateLabel = `Started: ${fmtDate(g.startDate)}`;
    }

    // ── Linked account label ───────────────────────────
    let accountLabel = '';
    const linkedFunding = Array.isArray(g.fundingAllocations) && g.fundingAllocations.length
      ? g.fundingAllocations.filter(item => S.accounts[item.accountId])
      : (g.linkedAccountId != null && S.accounts[g.linkedAccountId] ? [{ accountId: g.linkedAccountId, amount: 0 }] : []);
    if (linkedFunding.length) accountLabel = linkedFunding.map(item => {
      const acc = S.accounts[item.accountId];
      return `<span class="goal-funding-chip">${escHtml(acc.name || '')}${Number(item.amount || 0) > 0 ? ` · ${fmt(item.amount)}` : ''}</span>`;
    }).join('');

    // ── Schedule badge ────────────────────────────────
    // Shows exact £ delta. Redness scales with how far behind.
    let schedBadge = '';
    if (sched) {
      const absDelta = Math.abs(sched.delta);
      const pctOff = Math.round(absDelta / g.target * 100);
      if (sched.status === 'ahead') {
        schedBadge = `<span style="display:inline-flex;align-items:center;gap:3px;background:#d1fae5;color:#065f46;border-radius:999px;padding:2px 8px;font-size:11px;font-weight:700;margin-left:6px;">
          ↑ ${fmt(absDelta)} ahead
        </span>`;
      } else if (sched.status === 'behind') {
        // Intensity 0→1 at 25% off target, so colour deepens as you fall further behind
        const intensity = clamp(pctOff / 25, 0, 1);
        const bg = `rgba(${Math.round(220 + intensity * 35)},${Math.round(50 - intensity * 30)},${Math.round(70 - intensity * 50)},${0.12 + intensity * 0.08})`;
        const fg = `rgb(${Math.round(160 + intensity * 40)},${Math.round(20 - intensity * 10)},40)`;
        schedBadge = `<span style="display:inline-flex;align-items:center;gap:3px;background:${bg};color:${fg};border-radius:999px;padding:2px 8px;font-size:11px;font-weight:700;margin-left:6px;">
          ↓ ${fmt(absDelta)} behind${pctOff >= 10 ? ' (' + pctOff + '%)' : ''}
        </span>`;
      } else {
        schedBadge = `<span style="display:inline-flex;align-items:center;gap:3px;background:rgba(16,185,129,.12);color:#065f46;border-radius:999px;padding:2px 8px;font-size:11px;font-weight:700;margin-left:6px;">
          ✓ On schedule
        </span>`;
      }
    } else if (g.date && !g.startDate) {
      // Has end date but no start date — invite user to enable tracking
      schedBadge = `<span onclick="openEditGoal(${i})" style="display:inline-flex;align-items:center;gap:3px;background:rgba(0,0,0,.06);color:var(--muted);border-radius:999px;padding:2px 8px;font-size:11px;margin-left:6px;cursor:pointer;" title="Add a start date to enable schedule tracking">
        + add start date
      </span>`;
    }

    // ── Progress bar with "expected today" marker ──────
    // A vertical tick shows where savings *should* be right now,
    // making the gap (or surplus) visually instant.
    const schedMarker = sched ? `
      <div title="Expected today: ${fmt(sched.expectedSaved)}" style="
        position:absolute;top:-3px;bottom:-3px;
        left:${(sched.pctTime * 100).toFixed(2)}%;
        transform:translateX(-50%);
        width:2px;background:rgba(0,0,0,.28);border-radius:2px;pointer-events:none;">
      </div>
      <div style="
        position:absolute;bottom:calc(100% + 5px);
        left:${(sched.pctTime * 100).toFixed(2)}%;
        transform:translateX(-50%);
        font-size:9px;color:var(--muted);white-space:nowrap;pointer-events:none;">
        today's target
      </div>`: '';

    // ── Contribution timeline rows ─────────────────────
    const tlRows = contribs.slice().reverse().map(c => `
      <div style="display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:8px;font-size:12px;padding:5px 2px;border-bottom:1px solid var(--border,#f0f0f0);">
        <span style="color:var(--muted);white-space:nowrap;">${escHtml(c.date || '')}</span>
        <span style="color:var(--muted);font-style:italic;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(c.note || '')}</span>
        <span class="val" style="color:${col};font-weight:700;white-space:nowrap;">+${fmt(c.amount)}</span>
      </div>`).join('');

    return `<div class="goal-card" draggable="true" data-idx="${i}"
        ondragstart="_gdStart(event,${i})"
        ondragover="_gdOver(event)"
        ondrop="_gdDrop(event,${i})"
        ondragleave="_gdLeave(event)"
        ondragend="_gdEnd(event)">

      <!-- Header -->
      <div class="flex-row-between" style="align-items:flex-start;gap:8px;">
        <div style="min-width:0;">
          <div class="goal-name">${escHtml(g.emoji || '◐')} ${escHtml(g.name || '')}</div>
          <div class="goal-meta flex-row flex-wrap gap-2" style="margin-top:2px;">
            <span>${dateLabel}</span>${schedBadge}${accountLabel}
          </div>
        </div>
        <div class="flex-row gap-4" style="flex-shrink:0;">
          <span class="drag-handle" title="Drag to reorder">⠿</span>
          <button class="icon-btn edit" onclick="openEditGoal(${i})" title="Edit goal">✎</button>
          <button class="icon-btn del"  onclick="deleteGoal(${i})"   title="Delete goal">✕</button>
        </div>
      </div>

      <!-- Big amount -->
      <div class="goal-saved val" style="color:${col};margin-top:10px;">
        ${fmt(goalTotal)}
        <span style="font-size:14px;color:var(--muted);font-variation-settings:'wght' 400;"> of ${fmt(g.target)}</span>
      </div>

      <!-- Progress bar + expected-today marker -->
      <div class="prog-outer" style="margin:16px 0 6px;position:relative;">
        <div class="prog-fill" style="width:${(p * 100).toFixed(2)}%;background:${col};transition:width .4s;"></div>
        ${schedMarker}
      </div>

      <!-- Stats row -->
      <div class="goal-stats flex-row-between flex-wrap gap-4">
        <span style="color:${col};font-variation-settings:'wght' 600;">${Math.round(p * 100)}% saved</span>
        <span class="text-muted" style="font-size:13px;">
          <span class="val" style="color:var(--text);">${fmt(rem)}</span> to go
          ${g.monthly ? ` &nbsp;·&nbsp; <span class="val">${fmt(g.monthly)}</span>/mo` : ''}
        </span>
      </div>

      <!-- Expected vs actual row (only when schedule data available) -->
      ${sched ? `
      <div class="flex-row-between text-sm text-muted" style="margin-top:5px;padding-top:5px;border-top:1px solid var(--border,#f0f0f0);">
        <span>Expected by today: <span class="val" style="color:var(--text);">${fmt(sched.expectedSaved)}</span></span>
        <span style="color:${sched.status === 'behind' ? '#b03070' : sched.status === 'ahead' ? '#0a8f5c' : 'var(--muted)'};font-weight:700;">
          ${sched.delta >= 0 ? '+' : ''}${fmt(sched.delta)}
        </span>
      </div>`: ''}

      <!-- Contributions timeline -->
      ${contribs.length ? `
      <div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--border,#eee);">
        <button onclick="_tlToggle(${i})" style="all:unset;cursor:pointer;width:100%;display:flex;align-items:center;justify-content:space-between;padding:8px 0;font-size:13px;color:var(--muted2);transition:color .15s;">
          <div class="flex-row gap-6">
            <span id="tl-arr-${i}" style="font-size:10px;transition:transform .2s;">▶</span>
            <span>${contribs.length} contribution${contribs.length !== 1 ? 's' : ''}</span>
            <span class="text-xs" style="opacity:.7;">(${fmt(contribs.reduce((s, c) => s + c.amount, 0))} total)</span>
          </div>
        </button>
        <div id="tl-${i}" style="display:none;margin-top:8px;max-height:200px;overflow-y:auto;">
          ${tlRows}
        </div>
      </div>`
        : `<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--border,#eee);font-size:12px;color:var(--muted);">No contributions yet — use ✎ to log one.</div>`}
    </div>`;
  }).join('');
}

// ── Timeline toggle ────────────────────────────────────
function _tlToggle(i) {
  const box = document.getElementById(`tl-${i}`);
  const arr = document.getElementById(`tl-arr-${i}`);
  if (!box) return;
  const open = box.style.display === 'none';
  box.style.display = open ? 'block' : 'none';
  if (arr) arr.style.transform = open ? 'rotate(90deg)' : 'none';
  const btn = box.previousElementSibling;
  if (btn) btn.style.color = open ? 'var(--text)' : 'var(--muted2)';
}

// ── Drag & Drop reordering ─────────────────────────────
function _gdStart(e, i) {
  _goalDragSrc = i;
  e.dataTransfer.effectAllowed = 'move';
  e.target.closest('.goal-card').style.opacity = '0.5';
}
function _gdOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  const card = e.target.closest('.goal-card');
  if (card) card.style.borderTop = '2px solid var(--accent)';
}
function _gdDrop(e, i) {
  e.preventDefault();
  const targetCard = e.target.closest('.goal-card');
  if (!targetCard) return;
  const targetIndex = i;
  if (_goalDragSrc !== null && _goalDragSrc !== targetIndex) {
    const moved = S.goals.splice(_goalDragSrc, 1)[0];
    S.goals.splice(targetIndex, 0, moved);
    _goalDragSrc = null;
    save(); renderGoals();
  }
}
function _gdEnd(e) {
  document.querySelectorAll('.goal-card').forEach(card => {
    card.style.opacity = '1';
    card.style.borderTop = '';
  });
  _goalDragSrc = null;
}

// ── Add Goal ───────────────────────────────────────────
function addGoal() {
  const name = (document.getElementById('gName').value || '').trim();
  const target = parseMoney(document.getElementById('gTarget').value);
  const savedInput = document.getElementById('gSaved').value.trim();
  const saved = savedInput === '' ? 0 : parseMoney(savedInput);
  const date = document.getElementById('gDate').value || '';
  const monthlyInput = document.getElementById('gMonthly').value.trim();
  const monthly = monthlyInput === '' ? 0 : parseMoney(monthlyInput);
  const emoji = document.getElementById('gEmoji').value || '◐';
  const linkedAccountId = document.getElementById('gLinkedAccount')?.value || '';
  const fundingAllocations = readGoalFundingAllocations('gFundingAllocations');
  // gStartDate is optional in HTML — falls back to today so schedule tracking works immediately
  const startDateEl = document.getElementById('gStartDate');
  const startDate = startDateEl && startDateEl.value
    ? startDateEl.value
    : new Date().toISOString().slice(0, 10);

  if (!validateRequiredFields([
    'gName',
    { id: 'gTarget', type: 'money' },
  ], 'Please fill in a name and target amount.')) return;
  if (!isValidGoalAmounts(target, saved, monthly)) { toast('Target must be above £0; saved and monthly amounts must be valid non-negative values.'); return; }
  if (date && date < startDate) { toast('The target date must be on or after the start date.'); return; }

  const contributions = saved > 0
    ? [{ date: new Date().toLocaleDateString(), amount: saved, note: 'Initial amount' }]
    : [];

  S.goals.push({
    name,
    target,
    saved,
    date,
    startDate,
    monthly,
    emoji,
    contributions,
    linkedAccountId: fundingAllocations[0]?.accountId ?? (linkedAccountId ? parseInt(linkedAccountId) : null),
    fundingAllocations
  });
  save(); toast(`Added: ${name}`);
  closeModal('goalAddFormBox');
  ['gName', 'gTarget', 'gSaved', 'gDate', 'gMonthly', 'gStartDate', 'gLinkedAccount'].forEach(id => {
    const el = document.getElementById(id); if (el) el.value = '';
  });
  const emojiEl = document.getElementById('gEmoji'); if (emojiEl) emojiEl.selectedIndex = 0;
  renderGoalFundingAllocations('gFundingAllocations', []);
  renderGoals();
  renderGoalTemplates();
  renderAccounts(); // Refresh accounts to update any linked goal displays
}

function deleteGoal(i) {
  const deleted = S.goals.splice(i, 1)[0];
  window._lastDeletedGoal = { item: deleted, index: i };
  updateUndoButton('goalsUndoBtn', window._lastDeletedGoal);
  save();
  renderGoals();
  renderGoalTemplates();
  toast('Removed');
}

function undoLastGoalDelete() {
  if (!window._lastDeletedGoal) return;
  const { item, index } = window._lastDeletedGoal;
  S.goals.splice(index, 0, item);
  window._lastDeletedGoal = null;
  updateUndoButton('goalsUndoBtn', null);
  save();
  renderGoals();
  renderGoalTemplates();
  toast('Restored');
}

// ── Edit Goal modal ────────────────────────────────────
function openEditGoal(i) {
  const g = S.goals[i];
  const col = GOAL_COLS[i % GOAL_COLS.length];
  let modal = document.getElementById('_goalEditModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = '_goalEditModal';
    modal.className = 'modal-overlay';
    modal.setAttribute('onclick', 'if(event.target===this)closeEditGoal()');
    document.body.appendChild(modal);
  }

  // Current schedule status shown at the top of the modal
  const editFundingTotal = (Array.isArray(g.fundingAllocations) ? g.fundingAllocations : []).reduce((sum, item) => sum + Math.max(0, Number(item.amount) || 0), 0);
  const sched = _goalSchedule(g, (Number(g.saved) || 0) + editFundingTotal);
  let schedNote = '';
  if (sched) {
    const sign = sched.delta >= 0 ? '+' : '';
    const statusColour = sched.status === 'behind' ? '#b03070' : sched.status === 'ahead' ? '#0a8f5c' : 'var(--text)';
    const statusBg = sched.status === 'behind' ? 'rgba(176,48,112,.09)' : sched.status === 'ahead' ? 'rgba(10,143,92,.09)' : 'rgba(0,0,0,.05)';
    schedNote = `<div style="background:${statusBg};border-radius:10px;padding:10px 12px;font-size:13px;color:var(--muted);">
      Schedule: <strong style="color:${statusColour};">${sign}${fmt(sched.delta)} (${sched.status === 'on-track' ? 'on schedule' : sched.status})</strong>
      &nbsp;·&nbsp; Expected by today: <strong style="color:var(--text);">${fmt(sched.expectedSaved)}</strong>
    </div>`;
  } else {
    schedNote = `<div style="background:rgba(0,0,0,.04);border-radius:10px;padding:10px 12px;font-size:13px;color:var(--muted);margin-bottom:10px;">
      Set a <strong>Start Date</strong> and <strong>Target Date</strong> to enable schedule tracking.
    </div>`;
  }

  // Build account options for linking
  const existingFunding = Array.isArray(g.fundingAllocations) && g.fundingAllocations.length
    ? g.fundingAllocations
    : (g.linkedAccountId != null ? [{ accountId: g.linkedAccountId, amount: 0 }] : []);

  modal.innerHTML = `
    <div class="modal goal-edit-modal">
      <div class="modal-header">
        <h3>${escHtml(g.emoji || '◐')} ${escHtml(g.name || '')}</h3>
        <button type="button" class="icon-btn" onclick="closeEditGoal()" aria-label="Close edit goal">✕</button>
      </div>

      ${schedNote}

      <div class="form-grid">
        <div class="ff">
          <label for="_eg-name">Name</label>
          <input id="_eg-name" class="form-input" value="${escHtml(g.name || '')}">
        </div>
        <div class="ff">
          <label for="_eg-target">Target Amount</label>
          <div class="money-field"><input id="_eg-target" class="form-input" type="text" inputmode="decimal" oninput="formatMoney(this)" value="${Number(g.target).toLocaleString('en-GB')}"><span class="currency">£</span></div>
        </div>
        <div class="ff">
          <label for="_eg-start">Start Date</label>
          <input id="_eg-start" class="form-input" type="date" value="${escHtml(g.startDate || '')}">
        </div>
        <div class="ff">
          <label for="_eg-date">Target Date <span style="font-style:italic;font-weight:400;">(optional)</span></label>
          <input id="_eg-date" class="form-input" type="date" value="${escHtml(g.date || '')}">
        </div>
        <div class="ff full-col">
          <label>Accounts funding this goal</label>
          <div id="_egFundingAllocations" class="goal-funding-allocations">${_goalFundingMarkup('_egFundingAllocations', existingFunding)}</div>
          <button type="button" class="btn btn-secondary btn-sm" onclick="addGoalFundingAllocation('_egFundingAllocations')">+ Add account</button>
          <p class="field-hint">Set the amount to draw from each account. You can edit allocations at any time.</p>
        </div>
        <div class="ff">
          <label for="_eg-monthly">Monthly Savings (reference)</label>
          <input id="_eg-monthly" class="form-input" type="number" min="0" value="${g.monthly || 0}">
        </div>
      </div>

      <div class="modal-section">
        <div class="modal-section-title" style="color:var(--text);">Log a Contribution</div>
        <div class="form-grid">
          <div class="ff">
            <label for="_eg-add">Amount</label>
            <div class="money-field"><input id="_eg-add" class="form-input" type="text" inputmode="decimal" oninput="formatMoney(this)" placeholder="Amount"><span class="currency">£</span></div>
          </div>
          <div class="ff">
            <label for="_eg-note">Note (optional)</label>
            <input id="_eg-note" class="form-input" placeholder="Note">
          </div>
        </div>
      </div>

      <div class="modal-actions">
        <button type="button" onclick="closeEditGoal()" class="btn btn-secondary">Cancel</button>
        <button onclick="saveEditGoal(${i})" class="btn btn-primary">Save Changes</button>
      </div>
    </div>`;

  modal.classList.remove('hidden');
  setTimeout(() => { const el = document.getElementById('_eg-add'); if (el) el.focus(); }, 50);
}

function closeEditGoal() {
  const modal = document.getElementById('_goalEditModal');
  if (modal) modal.classList.add('hidden');
}

function saveEditGoal(i) {
  const g = Array.isArray(S.goals) ? S.goals[i] : null;
  if (!g) { toast('This goal could not be found. Refresh the page and try again.'); return; }

  const field = id => document.getElementById(id);
  const nameEl = field('_eg-name');
  const targetEl = field('_eg-target');
  const monthlyEl = field('_eg-monthly');
  const addEl = field('_eg-add');
  const noteEl = field('_eg-note');
  const dateEl = field('_eg-date');
  const startEl = field('_eg-start');
  const fundingWrap = field('_egFundingAllocations');
  if (![nameEl,targetEl,monthlyEl,addEl,noteEl,dateEl,startEl,fundingWrap].every(Boolean)) {
    toast('The goal editor did not load correctly. Close it and try again.');
    return;
  }

  const name = (nameEl.value || '').trim();
  const target = parseMoney(targetEl.value);
  const monthly = monthlyEl.value.trim() === '' ? 0 : parseMoney(monthlyEl.value);
  const addAmt = addEl.value.trim() === '' ? 0 : parseMoney(addEl.value);
  const note = (noteEl.value || '').trim();
  const date = dateEl.value || '';
  const startDate = startEl.value || '';
  if (!name) { toast('Enter a goal name.'); nameEl.focus(); return; }
  if (!Number.isFinite(target) || target <= 0) { toast('Enter a target amount greater than £0.'); targetEl.focus(); return; }
  if (!Number.isFinite(monthly) || monthly < 0) { toast('Enter a valid monthly savings amount.'); monthlyEl.focus(); return; }
  if (!Number.isFinite(addAmt) || addAmt < 0) { toast('Enter a valid contribution amount.'); addEl.focus(); return; }
  if (startDate && date && date < startDate) { toast('The target date must be on or after the start date.'); dateEl.focus(); return; }

  const fundingAllocations = readGoalFundingAllocations('_egFundingAllocations');
  const linkedAccountId = fundingAllocations[0]?.accountId ?? null;

  // Replace the saved fields as one update. Coerce legacy string amounts before
  // adding a contribution so values such as "100" + 20 cannot become "10020".
  g.name = name;
  g.target = target;
  g.monthly = monthly;
  g.date = date;
  g.startDate = startDate;
  g.linkedAccountId = linkedAccountId;
  g.fundingAllocations = fundingAllocations;
  if (addAmt > 0) {
    g.saved = Math.max(0, Number(g.saved) || 0) + addAmt;
    if (!Array.isArray(g.contributions)) g.contributions = [];
    g.contributions.push({ date: new Date().toLocaleDateString(), amount: addAmt, note });
  } else {
    g.saved = Math.max(0, Number(g.saved) || 0);
    if (!Array.isArray(g.contributions)) g.contributions = [];
  }

  save();
  closeEditGoal();
  renderGoals();
  renderGoalTemplates();
  renderAccounts();
  toast(addAmt > 0 ? 'Goal updated and contribution saved' : 'Goal updated');
}
