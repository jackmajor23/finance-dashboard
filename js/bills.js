// ══════════════════════════════════════════════════
// BILLS MODULE — Enhanced Edition
// ══════════════════════════════════════════════════

// ── Constants ──────────────────────────────────────

function isValidBillAmount(amount) {
  return Number.isFinite(Number(amount)) && Number(amount) > 0;
}

function _escapeBillHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

const BILL_CATEGORIES = ['Utilities', 'Subscriptions', 'Insurance', 'Transport', 'Other'];

/** Monthly multiplier for each occurrence type */
const MONTHLY_FACTOR = {
  weekly: 52 / 12,
  fortnightly: 26 / 12,
  monthly: 1,
  quarterly: 4 / 12,
  annually: 1 / 12,
  yearly: 1 / 12,
  'one-off': 0,
};

/** Short frequency labels shown after the price on each card */
const FREQ_LABEL = {
  weekly: '/wk',
  fortnightly: '/2wk',
  monthly: '/mo',
  quarterly: '/qtr',
  annually: '/yr',
  yearly: '/yr',
  'one-off': '',
};

/** Ordered list of [keyword, emoji] — first match wins */
const EMOJI_KEYWORDS = [
  ['council tax', '🏛️'], ['council', '🏛️'],
  ['tv licence', '📺'], ['tv license', '📺'], ['television', '📺'],
  ['broadband', '📡'], ['internet', '📡'], ['wifi', '📡'],
  ['electricity', '⚡'], ['electric', '⚡'], ['power', '⚡'], ['energy', '⚡'],
  ['gas', '🔥'], ['heating', '🔥'],
  ['water', '💧'],
  ['landline', '☎️'],
  ['mobile', '📱'], ['phone', '📱'],
  ['netflix', '🎬'], ['disney', '✨'], ['hbo', '🎬'],
  ['amazon prime', '📦'], ['prime video', '📦'], ['amazon', '📦'],
  ['youtube premium', '▶️'], ['youtube', '▶️'],
  ['spotify', '🎵'], ['apple music', '🎵'], ['tidal', '🎵'], ['music', '🎵'],
  ['icloud', '☁️'], ['google one', '☁️'], ['dropbox', '☁️'], ['cloud', '☁️'],
  ['adobe', '🎨'], ['microsoft 365', '💻'], ['office 365', '💻'],
  ['gym', '💪'], ['fitness', '💪'],
  ['car insurance', '🚗'], ['car tax', '🚗'],
  ['home insurance', '🏠'],
  ['life insurance', '❤️'],
  ['health insurance', '🏥'], ['dental', '🦷'],
  ['pet insurance', '🐾'],
  ['travel insurance', '✈️'],
  ['insurance', '🛡️'],
  ['fuel', '⛽'], ['petrol', '⛽'], ['diesel', '⛽'],
  ['train', '🚆'], ['rail', '🚆'],
  ['bus pass', '🚌'], ['bus', '🚌'],
  ['parking', '🅿️'], ['congestion', '🏙️'],
  ['ulez', '🏙️'],
  ['car', '🚗'],
  ['mortgage', '🏦'], ['rent', '🏠'],
  ['childcare', '👶'], ['nursery', '👶'],
  ['school', '🎓'], ['education', '🎓'],
  ['loan', '💰'], ['credit', '💳'],
];

const CAT_EMOJI = {
  Utilities: '🔌', Subscriptions: '💳', Insurance: '🛡️', Transport: '🚌', Other: '📋',
};

// ── Full emoji library organised by section ──────────
const FULL_EMOJI_KEYWORDS = {'🏠':'home house property','📡':'internet wifi broadband','🚗':'car vehicle road tax insurance','🛡️':'insurance','💧':'water','⚡':'electricity energy','🔥':'gas heating','📺':'television tv','📱':'phone mobile','💻':'computer technology','🎵':'music','🎬':'film streaming','🚆':'train rail','⛽':'fuel petrol','🏛️':'council tax','🧾':'bill receipt','💪':'gym fitness'};
const FULL_EMOJI_LIBRARY = {
  'Home & Utilities': ['🏠', '🏡', '🏢', '🏗️', '🏛️', '💧', '⚡', '🔥', '🌡️', '🚰', '📡', '🛜', '📺', '☎️', '📱', '💡', '🔌', '🛁', '🪟', '🚪', '🧹', '🪣'],
  'Finance & Money': ['💰', '💳', '💸', '🏦', '💼', '🧾', '📊', '📈', '📉', '🔑', '🗝️', '💎', '🪙', '💲', '🏧', '📋', '⚖️'],
  'Subscriptions': ['🎬', '🎵', '📦', '✨', '▶️', '☁️', '🎮', '📚', '🎯', '🎸', '🎤', '🎧', '🎨', '🖼️', '🎭', '📰', '📡'],
  'Insurance': ['🛡️', '❤️', '🏥', '🦷', '🐾', '🏠', '🚗', '🚆', '🚌', '⛽', '✈️', '🅿️', '⚓', '🏙️', '🔒', '☂️'],
  'Transport': ['🚗', '🚕', '🚌', '🚆', '🚁', '⛽', '🛵', '🚲', '🛴', '🚢', '✈️', '🚀', '🏍️', '🚐', '🚎'],
  'Food & Shopping': ['🛒', '🍔', '☕', '🥗', '🍕', '🥐', '🧃', '🍱', '🛍️', '🏪', '🧺', '🥦', '🍎', '🍷', '🧁'],
  'Health & Fitness': ['💊', '🏋️', '🧘', '🏃', '🩺', '🧴', '💉', '🩹', '🧬', '❤️‍🩹', '🫀', '🧠', '👁️', '🦷', '💆'],
  'Family & Kids': ['👶', '🎓', '🧒', '🧑‍🤝‍🧑', '👨‍👩‍👧‍👦', '🍼', '🧸', '🎪', '🏫', '📝', '🖍️', '🎒', '🏅', '🎠'],
  'Entertainment': ['🎮', '🎲', '🎬', '🎪', '🎠', '🎡', '🎢', '🎭', '🎟️', '🎸', '🎺', '🥁', '🎻', '🎷'],
  'Nature & Pets': ['🐶', '🐱', '🐠', '🌍', '🌿', '🌺', '🌊', '🦋', '🐾', '🌲', '☀️', '🌙', '⭐', '🌈'],
};

// ── Module state ────────────────────────────────────
let billsActiveTab = 'All';
let addBillFormOpen = false;
let _emojiPickerTarget = null; // 'add' | 'edit'

// ── Utility helpers ─────────────────────────────────

function autoEmoji(name, category) {
  const lower = (name || '').toLowerCase();
  for (const [key, emoji] of EMOJI_KEYWORDS) {
    if (lower.includes(key)) return emoji;
  }
  return CAT_EMOJI[category] || '📋';
}

function fmtBillAmount(value){return '£'+Number(value||0).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2});}
function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

const WEEK_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function billShareForPerson(bill, personIdx) {
  const total = Number(bill.amount) || 0;
  const count = Math.max(1, Number(bill.splitCount) || 1);
  if (personIdx < 0 || count <= 1) return total;
  const personName = String(S.settings?.personNames?.[personIdx] || '').trim().toLowerCase();
  const names = Array.isArray(bill.splitParticipants) ? bill.splitParticipants : [];
  const amounts = Array.isArray(bill.splitAmounts) ? bill.splitAmounts : [];
  const splitIndex = personName ? names.findIndex(name => String(name || '').trim().toLowerCase() === personName) : -1;
  if (splitIndex >= 0 && amounts[splitIndex] !== undefined && amounts[splitIndex] !== null && String(amounts[splitIndex]).trim() !== '' && Number.isFinite(Number(amounts[splitIndex]))) {
    return Number(amounts[splitIndex]);
  }
  return total / count;
}

function toMonthlyAmount(bill, personIdx = -1) {
  const factor = MONTHLY_FACTOR[bill.occurrence || 'monthly'] ?? 1;
  return billShareForPerson(bill, personIdx) * factor;
}

function fmtOccurrence(bill) {
  const o = bill.occurrence || 'monthly';
  if (o === 'one-off') return 'One-off';
  if (o === 'weekly') return `Weekly · ${WEEK_DAYS[bill.paymentDayOfWeek || 0]}s`;
  if (o === 'fortnightly') return 'Fortnightly';
  if (o === 'monthly') return `Monthly · ${ordinal(bill.paymentDay || 1)}`;
  if (o === 'quarterly') return `Quarterly · ${ordinal(bill.paymentDay || 1)}`;
  if (o === 'annually') return `Annually · ${MONTH_NAMES[bill.paymentMonth || 0]} ${ordinal(bill.paymentDay || 1)}`;
  return _escapeBillHtml(String(o));
}

// ── Inject CSS ──────────────────────────────────────
function _injectBillsCSS() {
  if (document.getElementById('bills-enhanced-css')) return;
  const s = document.createElement('style');
  s.id = 'bills-enhanced-css';
  s.textContent = `
    /* ─── Bills page ─── */
    .bills-page-header { display:flex; justify-content:space-between; align-items:center; margin-bottom:16px; flex-wrap:wrap; gap:10px; }
    .bills-tabs-row { display:flex; gap:2px; border-bottom:1px solid var(--border); margin-bottom:16px; flex-wrap:wrap; }
    .bills-tab-btn { padding:7px 14px; background:none; border:none; border-bottom:2px solid transparent; font-size:12.5px; color:var(--muted2); cursor:pointer; margin-bottom:-1px; font-variation-settings:'wght' 500; transition:all .13s; }
    .bills-tab-btn.active { color:var(--accent); border-bottom-color:var(--accent); font-variation-settings:'wght' 700; }
    .bills-tab-btn:hover { color:var(--text); }

    /* person tabs */
    .bills-person-tabs { display:flex; gap:6px; flex-wrap:wrap; margin-bottom:14px; }

    .bills-quick-add-dropdown { margin:0;padding:0 12px;border:1px solid var(--border);border-radius:10px;background:rgba(255,255,255,.72);position:relative; }
    .bills-quick-add-dropdown > summary { min-height:38px;display:flex;align-items:center;gap:7px;padding:0 2px;cursor:pointer;color:var(--muted2);font-size:12px;font-weight:650;list-style:none; }
    .bills-quick-add-dropdown > summary::-webkit-details-marker { display:none; }
    .bills-quick-add-dropdown > summary::after { content:'⌄';font-size:15px;color:var(--muted); }
    .bills-quick-add-dropdown[open] { background:var(--surface);border-color:var(--border2); }
    .bills-quick-add-body { padding:0 0 12px; }
    .bills-header-actions { display:flex;align-items:center;justify-content:flex-end;gap:9px;margin-right:56px;flex:0 0 auto; }
    .bills-header-quick-add { min-width:116px; }
    .bills-header-quick-add .bills-quick-add-body { position:absolute;z-index:20;top:calc(100% + 7px);right:0;width:min(340px,calc(100vw - 40px));max-height:55vh;overflow:auto;padding:12px;background:var(--surface);border:1px solid var(--border);border-radius:12px;box-shadow:0 12px 32px rgba(20,42,29,.12); }
    .bills-header-quick-add .bills-quick-add-body #billTemplates { display:flex;flex-wrap:wrap;gap:7px; }

    /* stat cards row */
    .bills-stats-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(150px,1fr)); gap:10px; margin-bottom:16px; }
    .stat-val { color:var(--red); }

    /* add form drawer */
    .bills-add-drawer { background:var(--surface); border:1px solid var(--border); border-radius:var(--radius-md); padding:20px; margin-bottom:18px; }
    .bills-add-drawer h3 { font-size:14px; font-variation-settings:'wght' 700; margin-bottom:14px; }

    /* bill card */
    .bill-card-v2 { background:var(--surface); border:1px solid var(--border); border-radius:var(--radius-md); padding:16px; position:relative; transition:box-shadow .15s,transform .15s; }
    .bill-card-v2:hover { box-shadow:0 3px 12px rgba(0,0,0,.08); transform:translateY(-1px); }
    .bill-card-v2.overdue { border-color:var(--red); }
    .bill-card-v2.due-soon { border-color:var(--amber); }
    .bill-card-v2.auto-pay { border-left:3px solid var(--green); }
    .bill-card-v2.manual-pay { border-left:3px solid var(--blue); }

    /* payment mode badge */
    .pay-mode-badge { display:inline-flex; align-items:center; gap:4px; font-size:10px; padding:2px 7px; border-radius:10px; font-variation-settings:'wght' 600; }
    .pay-mode-badge.auto { background:var(--green-dim); color:var(--green); }
    .pay-mode-badge.manual { background:var(--blue-dim); color:var(--blue); }

    /* cost history toggle */
    .cost-history-section { margin-top:10px; padding-top:10px; border-top:1px solid var(--border); }
    .cost-history-toggle { display:flex; align-items:center; gap:6px; font-size:11px; color:var(--muted); cursor:pointer; background:none; border:none; padding:0; }
    .cost-history-list { margin-top:6px; display:flex; flex-direction:column; gap:3px; }
    .cost-history-row { display:grid; grid-template-columns:auto 1fr auto; gap:8px; font-size:11px; padding:4px 0; border-bottom:1px solid var(--border); }
    .cost-history-row:last-child { border-bottom:none; }

    /* property assign pill */
    .prop-pill { font-size:10px; padding:2px 8px; border-radius:10px; background:var(--pink-dim); color:var(--pink); font-variation-settings:'wght' 600; }

    /* emoji picker overlay */
    .emoji-picker-overlay { position:fixed; inset:0; background:rgba(0,0,0,.4); z-index:9999; display:flex; align-items:center; justify-content:center; padding:16px; }
    .emoji-picker-overlay.hidden { display:none; }
    .emoji-picker-panel { background:var(--surface); border:1px solid var(--border); border-radius:var(--radius-lg); width:min(500px,95vw); max-height:70vh; display:flex; flex-direction:column; overflow:hidden; box-shadow:0 20px 60px rgba(0,0,0,.2); }
    .emoji-picker-header { padding:14px 16px; border-bottom:1px solid var(--border); display:flex; gap:10px; align-items:center; flex-shrink:0; }
    .emoji-picker-search { flex:1; background:var(--bg); border:1px solid var(--border2); border-radius:var(--radius-sm); padding:7px 10px; font-size:13px; outline:none; transition:border .13s; }
    .emoji-picker-search:focus { border-color:var(--accent); }
    .emoji-picker-body { overflow-y:auto; padding:12px 14px; flex:1; }
    .emoji-section-label { font-size:10px; letter-spacing:.08em; text-transform:uppercase; color:var(--muted); font-variation-settings:'wght' 600; margin:10px 0 6px; }
    .emoji-section-label:first-child { margin-top:0; }
    .emoji-grid { display:flex; flex-wrap:wrap; gap:2px; margin-bottom:4px; }
    .emoji-btn-opt { width:36px; height:36px; border:none; background:none; border-radius:6px; font-size:20px; cursor:pointer; display:flex; align-items:center; justify-content:center; transition:background .1s; line-height:1; }
    .emoji-btn-opt:hover { background:var(--surface2); }
    .emoji-trigger-btn { width:38px; height:38px; border:1px solid var(--border2); border-radius:var(--radius-sm); background:var(--bg); font-size:20px; cursor:pointer; display:flex; align-items:center; justify-content:center; transition:all .13s; }
    .emoji-trigger-btn:hover { border-color:var(--accent); background:var(--accent-dim); }

    /* occurrence day picker */
    .day-chip-grid { display:flex; flex-wrap:wrap; gap:4px; margin-top:4px; }
    .day-chip { padding:3px 8px; border-radius:20px; border:1px solid var(--border2); background:var(--bg); font-size:11px; cursor:pointer; transition:all .13s; }
    .day-chip.selected { background:var(--accent); color:#fff; border-color:var(--accent); font-variation-settings:'wght' 600; }

    /* due callout */
    .due-callout { font-size:11px; padding:3px 8px; border-radius:10px; font-variation-settings:'wght' 600; }
    .due-callout.overdue { background:var(--red-dim); color:var(--red); }
    .due-callout.today { background:var(--red-dim); color:var(--red); }
    .due-callout.soon { background:var(--amber-dim); color:var(--amber); }
    .due-callout.ok { background:var(--green-dim); color:var(--green); }

    /* totals callout */
    .bills-total-bar { display:flex; gap:12px; align-items:center; flex-wrap:wrap; padding:12px 16px; background:var(--surface2); border:1px solid var(--border); border-radius:var(--radius-md); margin-bottom:14px; font-size:12px; color:var(--muted2); }
    .bills-total-bar strong { font-variation-settings:'wght' 700; color:var(--text); }

    /* form section divider */
    .form-section-label { font-size:11px; letter-spacing:.08em; color:var(--accent); text-transform:uppercase; font-variation-settings:'wght' 700; padding:10px 0 6px; border-top:1px solid var(--border); margin-top:10px; }
    .form-section-label:first-child { border-top:none; padding-top:0; margin-top:0; }

    /* first payment natural toggle */
    .first-payment-row { display:flex; align-items:center; gap:8px; padding:6px 0; }

    /* bills grid */
    .bills-grid-v2 { display:grid; grid-template-columns:repeat(auto-fill,minmax(270px,1fr)); gap:14px; margin-bottom:18px; }

    /* bill template buttons */
    .bill-template-btn { display:inline-flex; align-items:center; gap:4px; background:var(--surface2); border:1px solid var(--border2); color:var(--muted2); cursor:pointer; transition:all .13s; }
    .bill-template-btn:hover { background:var(--accent-dim); border-color:var(--accent); color:var(--accent); }
  `;
  document.head.appendChild(s);
}

// ══════════════════════════════════════════════════
// EMOJI PICKER
// ══════════════════════════════════════════════════

function openEmojiPicker(target) {
  _openEmojiPicker(target);
}

function _openEmojiPicker(target) {
  if (!['add', 'edit'].includes(target)) return;
  _emojiPickerTarget = target;
  let panel = document.getElementById('billsEmojiPickerOverlay');
  if (!panel) {
    panel = document.createElement('div');
    panel.id = 'billsEmojiPickerOverlay';
    panel.className = 'emoji-picker-overlay hidden';
    panel.innerHTML = `
      <div class="emoji-picker-panel" onclick="event.stopPropagation()">
        <div class="emoji-picker-header">
          <input class="emoji-picker-search" id="emojiPickerSearch" aria-label="Search bill icons" placeholder="Search emoji…" oninput="_filterEmojiPicker(this.value)">
          <button class="icon-btn" onclick="_closeEmojiPicker()" style="flex-shrink:0;">✕</button>
        </div>
        <div class="emoji-picker-body" id="emojiPickerBody"></div>
      </div>`;
    panel.addEventListener('click', e => { if (e.target === panel) _closeEmojiPicker(); });
    document.body.appendChild(panel);
  }
  document.getElementById('emojiPickerSearch').value = '';
  _filterEmojiPicker('');
  panel.classList.remove('hidden');
}

function _closeEmojiPicker() {
  const p = document.getElementById('billsEmojiPickerOverlay');
  if (p) p.classList.add('hidden');
}

function _filterEmojiPicker(q) {
  const body = document.getElementById('emojiPickerBody');
  if (!body) return;
  const lower = q.toLowerCase();
  let html = '';
  for (const [section, emojis] of Object.entries(FULL_EMOJI_LIBRARY)) {
    // When searching, include all sections
    const filtered = q ? emojis.filter(e => e.includes(q) || section.toLowerCase().includes(lower) || (FULL_EMOJI_KEYWORDS[e] || '').includes(lower)) : emojis;
    if (!filtered.length) continue;
    html += `<div class="emoji-section-label">${section}</div><div class="emoji-grid">`;
    html += filtered.map(e => `<button class="emoji-btn-opt" onclick="_selectEmoji('${e}')" title="${e}">${e}</button>`).join('');
    html += `</div>`;
  }
  body.innerHTML = html || '<p style="padding:12px;color:var(--muted2);font-size:12px;">No matching icons. Try another search.</p>';
}

function _selectEmoji(emoji) {
  if (_emojiPickerTarget === 'add') {
    const btn = document.getElementById('billEmojiTrigger');
    if (btn) { btn.textContent = emoji; btn.dataset.emoji = emoji; btn.dataset.userSet = 'true'; }
  } else if (_emojiPickerTarget === 'edit') {
    const btn = document.getElementById('editBillEmojiTrigger');
    if (btn) { btn.textContent = emoji; btn.dataset.emoji = emoji; btn.dataset.userSet = 'true'; if (typeof btn.setAttribute === 'function') btn.setAttribute('aria-label', 'Selected bill icon ' + emoji); }
  }
  _closeEmojiPicker();
}

// ══════════════════════════════════════════════════
// STATS
// ══════════════════════════════════════════════════

function _renderBillsStats(filteredBills) {
  const el = document.getElementById('billsStatsGrid');
  if (!el) return;
  const bills = filteredBills || S.bills;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const recurring = bills.filter(b => b.occurrence !== 'one-off' && (!b.endDate || new Date(b.endDate + 'T23:59:59') >= today));
  const personIdx = _currentBillPersonIdx();
  const monthlyTotal = recurring.reduce((s, b) => s + toMonthlyAmount(b, personIdx), 0);
  const annualTotal = monthlyTotal * 12;
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0); end.setHours(23, 59, 59);
  const activeBills = bills.filter(b => !b.endDate || new Date(b.endDate + 'T23:59:59') >= now);
  const dueThisMonth = activeBills.reduce((s, b) => {
    const next = getNextPaymentDate(b);
    return (next >= start && next <= end) ? s + billShareForPerson(b, personIdx) : s;
  }, 0);
  const cutoff7 = new Date(now); cutoff7.setDate(cutoff7.getDate() + 7);
  const dueSoon = activeBills.filter(b => { const n = getNextPaymentDate(b); return n >= now && n <= cutoff7; });

  el.innerHTML = `
    <div class="stat-card sc-accent"><div class="stat-label">Monthly total</div><div class="stat-val val">${fmtBillAmount(monthlyTotal)}</div><div class="stat-sub">${recurring.length} recurring</div></div>
    <div class="stat-card sc-amber"><div class="stat-label">Annual total</div><div class="stat-val val">${fmtBillAmount(annualTotal)}</div><div class="stat-sub">${fmtBillAmount(annualTotal / 365)}/day</div></div>
    <div class="stat-card sc-blue"><div class="stat-label">Due this month</div><div class="stat-val val">${fmtBillAmount(dueThisMonth)}</div><div class="stat-sub">${MONTH_NAMES[new Date().getMonth()]}</div></div>
    <div class="stat-card ${dueSoon.length ? 'sc-red' : 'sc-green'}"><div class="stat-label">Due next 7 days</div><div class="stat-val val">${dueSoon.length ? fmtBillAmount(dueSoon.reduce((s, b) => s + billShareForPerson(b, personIdx), 0)) : '—'}</div><div class="stat-sub">${dueSoon.length ? dueSoon.length + ' payment' + (dueSoon.length !== 1 ? 's' : '') : 'Nothing due'}</div></div>`;

  // Totals bar
  const bar = document.getElementById('billsTotalBar');
  if (bar) {
    const predictedNext = monthlyTotal;
    bar.innerHTML = `<span>Current total: <strong class="val">${fmtBillAmount(monthlyTotal)}/mo</strong></span>
      <span style="color:var(--border2);">|</span>
      <span>Predicted next month: <strong class="val">${fmtBillAmount(predictedNext)}</strong></span>
      <span style="color:var(--border2);">|</span>
      <span>Annual: <strong class="val">${fmtBillAmount(annualTotal)}</strong></span>`;
  }
}

// ══════════════════════════════════════════════════
// RENDER BILLS
// ══════════════════════════════════════════════════

let _billCostSummaryObserver = null;
function _removeLegacyBillCostSummary() {
  document.querySelectorAll('#billCostSummary, section[id="billCostSummary"]').forEach(el => el.remove());
}

function reconcileAutomaticBillPayments(now = new Date()) {
  let changed = false;
  (Array.isArray(S.bills) ? S.bills : []).forEach(bill => {
    if ((bill.payMode || 'auto') !== 'auto') return;
    const dueDate = getMostRecentBillDueDate(bill, now);
    if (!dueDate) return;
    bill.paymentHistory = Array.isArray(bill.paymentHistory) ? bill.paymentHistory : [];
    if (bill.paymentHistory.some(entry => entry?.automatic === true && entry?.scheduledDate === dueDate)) return;
    bill.paymentHistory.push({ date: dueDate, paidDate: dueDate, scheduledDate: dueDate, automatic: true, paid: true, amount: Number(bill.amount) || 0 });
    bill.paid = true;
    bill.paidAt = dueDate;
    changed = true;
  });
  if (changed) save();
  return changed;
}

function renderBills() {
  _injectBillsCSS();
  reconcileAutomaticBillPayments();

  const pageEl = document.getElementById('page-bills');
  _removeLegacyBillCostSummary();
  if (pageEl && !_billCostSummaryObserver && typeof MutationObserver !== 'undefined') {
    _billCostSummaryObserver = new MutationObserver(_removeLegacyBillCostSummary);
    _billCostSummaryObserver.observe(document.body, { childList: true, subtree: true });
  }
  document.getElementById('billsTotalBar')?.remove();
  if (!pageEl) {
    return;
  }

  // Check if page already has our structure; if not, build it
  if (!document.getElementById('billsPageStructure')) {
    _buildBillsPageStructure(pageEl);
  }

  // Populate person tabs
  _renderBillsPersonTabs();

  // Get current person filter
  const personIdx = _currentBillPersonIdx();
  let bills = _getFilteredBills(personIdx);

  // Category tab filter
  if (billsActiveTab !== 'All') {
    bills = bills.filter(b => b.category === billsActiveTab);
  }

  _removeLegacyBillCostSummary();
  _renderBillsStats(bills);
  _renderBillsGrid(bills);
  // Payment history is a ledger: keep it complete when the active bill cards are filtered.
  renderBillsHistory();
  _renderBillsTicker(bills);
  _renderBillTemplates();
}

let _billPersonIdx = -1; // -1 = all/household

function _currentBillPersonIdx() { return _billPersonIdx; }

function switchBillPerson(idx) {
  _billPersonIdx = idx;
  renderBills();
}

function _getFilteredBills(personIdx) {
  if (personIdx === -1) return S.bills;
  return S.bills.filter(b => b.person === undefined || b.person === null || b.person === personIdx);
}

function _renderBillsPersonTabs() {
  const el = document.getElementById('billsPersonTabs');
  if (!el) return;
  const names = S.settings.personNames || [];
  if (names.length <= 1) { el.innerHTML = ''; _billPersonIdx = -1; return; }
  const allPeople = ['Household', ...names];
  el.innerHTML = allPeople.map((p, i) => {
    const idx = i === 0 ? -1 : i - 1;
    const active = _billPersonIdx === idx;
    return `<button class="person-btn ${active ? 'active' : ''}" onclick="switchBillPerson(${idx})">${i === 0 ? '📊 ' : ''}${_escapeBillHtml(p)}</button>`;
  }).join('');
}

function _buildBillsPageStructure(pageEl) {
  // Clear old content but keep the page-header
  const header = pageEl.querySelector('.page-header');
  pageEl.innerHTML = '';
  if (header) pageEl.appendChild(header);

  // Rebuild header with Add button
  if (header) {
    header.innerHTML = `
      <div class="bills-page-header">
        <div>
          <h2>Bills</h2>
          
        </div>
        <div class="bills-header-actions">
          <button class="icon-btn undo-btn" title="Undo last deletion" id="billsUndoBtn" onclick="undoLastBillDelete()">↺</button>
          <button type="button" class="btn btn-secondary bills-quick-add-trigger" onclick="openModal('billQuickAddModal')">Quick add</button>
          <button class="btn btn-primary" onclick="toggleAddBillForm()" id="addBillToggleBtn">+ Add bill</button>
        </div>
      </div>`;
  } else {
    const h = document.createElement('div');
    h.className = 'page-header';
    h.innerHTML = `<div class="bills-page-header"><div><h2>Bills</h2></div><div class="bills-header-actions"><button type="button" class="btn btn-secondary bills-quick-add-trigger" onclick="openModal('billQuickAddModal')">Quick add</button><button class="btn btn-primary" onclick="toggleAddBillForm()" id="addBillToggleBtn">+ Add bill</button></div></div>`;
    pageEl.insertBefore(h, pageEl.firstChild);
  }

  const structure = document.createElement('div');
  structure.id = 'billsPageStructure';
  structure.innerHTML = `
    <!-- Person tabs -->
    <div id="billsPersonTabs" class="bills-person-tabs"></div>

    <!-- Add bill drawer -->
    <div id="addBillDrawer" class="bills-add-drawer hidden">
      <div class="form-section-label">Basic details</div>
      <div class="form-grid">
        <div class="ff">
          <span class="field-label">Icon</span>
          <button id="billEmojiTrigger" class="emoji-trigger-btn" data-emoji="" onclick="_openEmojiPicker('add')" title="Choose emoji">📋</button>
        </div>
        <div class="ff"><label for="billName">Bill name</label><input type="text" id="billName" required aria-required="true" placeholder="e.g. Electricity" oninput="_autoSetBillEmoji()"/></div>
        <div class="ff"><label for="billCategory">Category</label>
          <select id="billCategory">
            <option value="Utilities">Utilities</option>
            <option value="Subscriptions">Subscriptions</option>
            <option value="Insurance">Insurance</option>
            <option value="Transport">Transport</option>
            <option value="Other">Other</option>
          </select>
        </div>
        <div class="ff"><label for="billCompany">Provider / Company</label><input type="text" id="billCompany" placeholder="e.g. Octopus Energy"/></div>
        <div class="ff money-field"><label for="billAmount">Amount</label><input type="text" id="billAmount" required aria-required="true" placeholder="120.00" oninput="formatMoney(this)"/><span class="currency">£</span></div>
        <div class="ff"><label for="billPerson">Assigned to</label><select id="billPerson"><option value="">Household</option></select></div>
        <details class="form-disclosure full-col">
          <summary class="bill-split-summary">Split payment between people <span class="disclosure-hint">Optional</span></summary>
          <div class="form-grid">
            <div class="ff"><label for="billSplitCount">Split between (people)</label><input type="number" id="billSplitCount" min="1" max="20" value="1" step="1"><span class="field-hint">Enter 2 or more to show each person's share.</span></div>
            <div class="ff"><label for="billSplitNames">Split participants (optional)</label><input type="text" id="billSplitNames" placeholder="Alex, Sam"></div>
            <div class="ff"><label for="billSplitAmounts">Amounts per person (optional)</label><input type="text" id="billSplitAmounts" placeholder="£60, £40"><span class="field-hint">Enter one amount per person, separated by commas. The amounts must add up to the full bill.</span></div>
          </div>
        </details>
        <div class="ff"><label for="billProperty">Link to property</label>
          <select id="billProperty">
            <option value="">— none —</option>
          </select>
        </div>
        <div class="ff"><label for="billPayMode">Payment mode</label>
          <select id="billPayMode">
            <option value="auto">🔄 Automatic (Direct Debit / Standing Order)</option>
            <option value="manual">✋ Manual (Pay each time)</option>
          </select>
        </div>
      </div>

      <div class="form-section-label">When does it occur?</div>
      <div class="form-grid">
        <div class="ff"><label for="billOccurrence">Occurrence</label>
          <select id="billOccurrence" onchange="_toggleBillOccurrenceFields()">
            <option value="monthly">Monthly</option>
            <option value="weekly">Weekly</option>
            <option value="fortnightly">Fortnightly</option>
            <option value="quarterly">Quarterly</option>
            <option value="annually">Annually</option>
            <option value="one-off">One-off</option>
          </select>
        </div>
        <div class="ff" id="addBillDayField">
          <label for="billPaymentDay">Day of month (1–28)</label>
          <input type="number" id="billPaymentDay" min="1" max="28" value="1" placeholder="1"/>
        </div>
        <div class="ff hidden" id="addBillMonthField">
          <label for="billPaymentMonth">Month</label>
          <select id="billPaymentMonth">
            ${MONTH_NAMES.map((m, i) => `<option value="${i}">${m}</option>`).join('')}
          </select>
        </div>
        <div class="ff hidden" id="addBillWeekdayField">
          <label for="billPaymentWeekday">Day of week</label>
          <select id="billPaymentWeekday">
            ${WEEK_DAYS.map((d, i) => `<option value="${i}">${d}</option>`).join('')}
          </select>
        </div>
        <div class="ff hidden" id="addBillDateField">
          <label for="billPaymentDate">Date</label>
          <input type="date" id="billPaymentDate"/>
        </div>
      </div>

      <div class="form-section-label">Amount options</div>
      <div class="form-grid">
        <div class="ff" style="grid-column:1/-1;">
          <div class="first-payment-row">
            <label class="toggle"><input type="checkbox" id="billDiffFirst" onchange="_toggleFirstPayment('add')"><span class="toggle-track"></span></label>
            <label for="billDiffFirst" style="font-size:12.5px;color:var(--muted2);">First payment is a different amount</label>
          </div>
        </div>
        <div class="ff money-field hidden" id="addFirstPaymentField">
          <label for="billFirstPayment">First payment amount</label>
          <input type="text" id="billFirstPayment" placeholder="0.00" oninput="formatMoney(this)"/>
          <span class="currency">£</span>
        </div>
      </div>

      <label class="form-section-label" for="eb-notes">Notes</label>
      <div class="form-grid">
        <div class="ff full-col"><label for="billNotes">Notes</label><textarea id="billNotes" placeholder="Any notes about this bill…" rows="2"></textarea></div>
      </div>

      <div class="form-actions" style="margin-top:14px;">
        <button type="button" class="btn btn-secondary" onclick="toggleAddBillForm()">Cancel</button>
        <button type="button" class="btn btn-primary" onclick="addBill()">Save bill</button>
      </div>
    </div>

    <!-- Stats -->
    <div id="billsStatsGrid" class="bills-stats-grid"></div>

    <!-- Upcoming Bills ticker -->
    <div class="bills-ticker-wrapper" id="billsTickerWrapper">
      <div class="bills-ticker-header">Upcoming Bills</div>
      <div id="billsTicker" class="bills-upcoming-strip"></div>
    </div>

    <!-- Category tabs -->
    <div class="bills-tabs-row" id="billsCategoryTabs">
      <button class="bills-tab-btn active" onclick="switchBillTab('All',this)">All</button>
      <button class="bills-tab-btn" onclick="switchBillTab('Utilities',this)">Utilities</button>
      <button class="bills-tab-btn" onclick="switchBillTab('Subscriptions',this)">Subscriptions</button>
      <button class="bills-tab-btn" onclick="switchBillTab('Insurance',this)">Insurance</button>
      <button class="bills-tab-btn" onclick="switchBillTab('Transport',this)">Transport</button>
      <button class="bills-tab-btn" onclick="switchBillTab('Other',this)">Other</button>
    </div>

    <!-- Bills grid -->
    <div id="billsGridV2" class="bills-grid-v2"></div>
    <section class="bills-history-section" aria-labelledby="billsHistoryTitle">
      <div class="section-label" id="billsHistoryTitle">Bills history</div>
      <div class="table-wrap" role="region" aria-label="Bills history table" tabindex="0"><table><thead><tr><th data-bill-sort="date" onclick="setBillHistorySort('date')">Date <span class="sort-arrow">↕</span></th><th data-bill-sort="bill" onclick="setBillHistorySort('bill')">Bill <span class="sort-arrow">↕</span></th><th data-bill-sort="status" onclick="setBillHistorySort('status')">Status <span class="sort-arrow">↕</span></th><th data-bill-sort="amount" onclick="setBillHistorySort('amount')">Amount <span class="sort-arrow">↕</span></th><th>Actions</th></tr></thead><tbody id="billsHistoryBody"></tbody></table></div>
    </section>

  `;
  pageEl.appendChild(structure);

  // Quick-add templates use the same centred, blurred modal pattern as Goals.
  if (!document.getElementById('billQuickAddModal')) {
    const quickModal = document.createElement('div');
    quickModal.className = 'modal-overlay hidden';
    quickModal.id = 'billQuickAddModal';
    quickModal.innerHTML = `
      <div class="modal bill-quick-modal" role="dialog" aria-modal="true" aria-labelledby="billQuickAddTitle">
        <div class="modal-header">
          <span class="modal-title" id="billQuickAddTitle">Quick add a bill</span>
          <button class="icon-btn" type="button" onclick="closeModal('billQuickAddModal')" aria-label="Close quick add">✕</button>
        </div>
        <div class="modal-body">
          <p class="text-sm text-muted" style="margin:0 0 14px;">Choose a starting point. You can adjust the amount and details before saving.</p>
          <div id="billTemplates" class="bill-template-grid"></div>
        </div>
      </div>`;
    document.body.appendChild(quickModal);
  }

  // Also add edit modal if not present
  if (!document.getElementById('editBillModalV2')) {
    const modal = document.createElement('div');
    modal.innerHTML = `
      <div class="modal-overlay hidden" id="editBillModalV2">
        <div class="modal" style="max-width:600px;">
          <h3>Edit bill</h3>
          <button type="button" class="modal-close-btn" aria-label="Close edit bill" onclick="closeModal(\'editBillModalV2\')">×</button>
          <div class="form-section-label" style="border-top:none;padding-top:0;margin-top:0;">Basic details</div>
          <div class="form-grid">
            <div class="ff">
              <span class="field-label">Icon</span>
              <button type="button" id="editBillEmojiTrigger" class="emoji-trigger-btn" data-emoji="" onclick="event.preventDefault();event.stopPropagation();_openEmojiPicker('edit')" title="Choose emoji" aria-label="Choose bill icon">📋</button>
            </div>
            <div class="ff"><label for="eb-name">Name</label><input type="text" id="eb-name" required aria-required="true"/></div>
            <div class="ff"><label for="eb-category">Category</label>
              <select id="eb-category">
                <option value="Utilities">Utilities</option>
                <option value="Subscriptions">Subscriptions</option>
                <option value="Insurance">Insurance</option>
                <option value="Transport">Transport</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div class="ff"><label for="eb-company">Provider / Company</label><input type="text" id="eb-company" placeholder="e.g. Octopus Energy"/></div>
            <div class="ff money-field"><label for="eb-amount">Amount</label><input type="text" id="eb-amount" required aria-required="true" inputmode="decimal" oninput="formatMoney(this)"/><span class="currency">£</span></div>
            <div class="ff"><label for="eb-person">Assigned to</label><select id="eb-person"><option value="">Household</option></select></div>
            <details class="form-disclosure full-col">
              <summary>Split this bill <span class="disclosure-hint">Optional · show participants and shares</span></summary>
              <div class="form-grid">
                <div class="ff"><label for="eb-split-count">Split between (people)</label><input type="number" id="eb-split-count" min="1" max="20" value="1" step="1"></div>
                <div class="ff"><label for="eb-split-names">Split participants</label><input type="text" id="eb-split-names" placeholder="Alex, Sam"></div>
                <div class="ff"><label for="eb-split-amounts">Amounts per person</label><input type="text" id="eb-split-amounts" placeholder="£60, £40"><span class="field-hint">One amount per person, separated by commas; must total the bill.</span></div>
              </div>
            </details>
            <div class="ff"><label for="eb-property">Link to property</label><select id="eb-property"><option value="">— none —</option></select></div>
            <div class="ff"><label for="eb-paymode">Payment mode</label>
              <select id="eb-paymode">
                <option value="auto">🔄 Automatic</option>
                <option value="manual">✋ Manual</option>
              </select>
            </div>
          </div>
          <div class="form-section-label">When does it occur?</div>
          <div class="form-grid">
            <div class="ff"><label for="eb-occurrence">Occurrence</label>
              <select id="eb-occurrence" onchange="_toggleEditBillOccurrenceFields()">
                <option value="monthly">Monthly</option>
                <option value="weekly">Weekly</option>
                <option value="fortnightly">Fortnightly</option>
                <option value="quarterly">Quarterly</option>
                <option value="annually">Annually</option>
                <option value="one-off">One-off</option>
              </select>
            </div>
            <div class="ff" id="editBillDayField"><label for="eb-day">Day of month (1–28)</label><input type="number" id="eb-day" min="1" max="28"/></div>
            <div class="ff hidden" id="editBillMonthField"><label for="eb-month">Month</label><select id="eb-month">${MONTH_NAMES.map((m, i) => `<option value="${i}">${m}</option>`).join('')}</select></div>
            <div class="ff hidden" id="editBillWeekdayField"><label for="eb-weekday">Day of week</label><select id="eb-weekday">${WEEK_DAYS.map((d, i) => `<option value="${i}">${d}</option>`).join('')}</select></div>
            <div class="ff hidden" id="editBillDateField"><label for="eb-date">Date</label><input type="date" id="eb-date"/></div>
            <div class="ff"><label for="eb-end-date">Last payment / end date</label><input type="date" id="eb-end-date"/></div>
          </div>
          <div class="form-section-label">Amount options</div>
          <div class="form-grid">
            <div class="ff" style="grid-column:1/-1;">
              <div class="first-payment-row">
                <label class="toggle"><input type="checkbox" id="eb-diff-first" onchange="_toggleFirstPayment('edit')"><span class="toggle-track"></span></label>
                <span style="font-size:12.5px;color:var(--muted2);">First payment is a different amount</span>
              </div>
            </div>
            <div class="ff money-field hidden" id="editFirstPaymentField">
              <label for="eb-first-amount">First payment amount</label>
              <input type="text" id="eb-first-amount" oninput="formatMoney(this)"/>
              <span class="currency">£</span>
            </div>
          </div>

          <!-- Cost history -->
          <div class="form-section-label">Update cost (log a price change)</div>
          <div class="form-grid">
            <div class="ff money-field">
              <label for="eb-new-cost">New amount</label>
              <input type="text" id="eb-new-cost" placeholder="new amount" oninput="formatMoney(this)"/>
              <span class="currency">£</span>
            </div>
            <div class="ff"><label for="eb-cost-date">Effective from</label><input type="date" id="eb-cost-date"/></div>
            <div class="ff full-col"><label for="eb-cost-reason">Reason</label><input type="text" id="eb-cost-reason" placeholder="e.g. Price increased"/></div>
            <div class="ff full-col">
              <button class="btn btn-secondary btn-sm" onclick="_logCostChange()">Log cost change</button>
            </div>
          </div>

          <label class="form-section-label" for="eb-notes">Notes</label>
          <div class="form-grid">
            <div class="ff full-col"><textarea id="eb-notes" rows="2"></textarea></div>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn btn-secondary" onclick="closeModal('editBillModalV2')">Cancel</button>
            <button type="button" class="btn btn-danger" onclick="_deleteCurrentEditBill()">Delete</button>
            <button type="button" class="btn btn-primary" onclick="saveEditBillV2()">Save changes</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(modal.firstElementChild);
  }
}

// ── Toggle add bill form ─────────────────────────────

function toggleAddBillForm() {
  addBillFormOpen = !addBillFormOpen;
  const drawer = document.getElementById('addBillDrawer');
  const btn = document.getElementById('addBillToggleBtn');
  if (!drawer) return;
  if (addBillFormOpen) {
    drawer.classList.remove('hidden');
    if (btn) btn.textContent = '✕ Close';
    _populateBillFormDropdowns();
    drawer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } else {
    drawer.classList.add('hidden');
    if (btn) btn.textContent = '+ Add bill';
  }
}

function _billPersonOptions(selectedValue = '') {
  const names = Array.isArray(S.settings.personNames) ? S.settings.personNames : [];
  const selected = selectedValue === null || selectedValue === undefined ? '' : String(selectedValue);
  const household = names.length > 1 ? '<option value="">Household</option>' : '';
  return household + names.map((name, index) => `<option value="${index}" ${selected === String(index) ? 'selected' : ''}>${_escapeBillHtml(name)}</option>`).join('');
}

function _billPropertyOptions(selectedType = '', selectedIndex = null) {
  const selected = selectedType === 'rented' ? `rented:${selectedIndex}` : selectedIndex === null || selectedIndex === undefined ? '' : `owned:${selectedIndex}`;
  const owned = (S.properties || []).map((property, index) => {
    const value = `owned:${index}`;
    return `<option value="${value}" ${selected === value ? 'selected' : ''}>${_escapeBillHtml(property.nickname || property.address || 'Property ' + (index + 1))} · owned</option>`;
  }).join('');
  const rented = (S.rentedProperties || []).map((property, index) => {
    const value = `rented:${index}`;
    return `<option value="${value}" ${selected === value ? 'selected' : ''}>${_escapeBillHtml(property.nickname || property.address || 'Rented home ' + (index + 1))} · rented</option>`;
  }).join('');
  return '<option value="">— none —</option>' + owned + rented;
}

function _parseBillPropertyLink(value) {
  if (!value) return { propertyIdx: null, propertyLinkType: null };
  const [type, rawIndex] = String(value).split(':');
  const index = Number.parseInt(rawIndex, 10);
  if (!['owned', 'rented'].includes(type) || !Number.isInteger(index) || index < 0) return { propertyIdx: null, propertyLinkType: null };
  return { propertyIdx: index, propertyLinkType: type };
}

function _populateBillFormDropdowns() {
  // Person dropdown
  const personSel = document.getElementById('billPerson');
  if (personSel) personSel.innerHTML = _billPersonOptions();
  // Property dropdown
  const propSel = document.getElementById('billProperty');
  if (propSel) propSel.innerHTML = _billPropertyOptions();
}

// ── Occurrence field toggling ─────────────────────────

function _toggleBillOccurrenceFields() {
  const occ = document.getElementById('billOccurrence')?.value;
  const show = (id, cond) => {
    const el = document.getElementById(id);
    if (!el) return;
    cond ? el.classList.remove('hidden') : el.classList.add('hidden');
  };
  show('addBillDayField', ['monthly', 'quarterly', 'annually'].includes(occ));
  show('addBillMonthField', occ === 'annually');
  show('addBillWeekdayField', occ === 'weekly');
  show('addBillDateField', ['one-off', 'fortnightly'].includes(occ));
}

function _toggleEditBillOccurrenceFields() {
  const occ = document.getElementById('eb-occurrence')?.value;
  const show = (id, cond) => {
    const el = document.getElementById(id);
    if (!el) return;
    cond ? el.classList.remove('hidden') : el.classList.add('hidden');
  };
  show('editBillDayField', ['monthly', 'quarterly', 'annually'].includes(occ));
  show('editBillMonthField', occ === 'annually');
  show('editBillWeekdayField', occ === 'weekly');
  show('editBillDateField', ['one-off', 'fortnightly'].includes(occ));
}

function _toggleFirstPayment(target) {
  if (target === 'add') {
    const checked = document.getElementById('billDiffFirst')?.checked;
    const f = document.getElementById('addFirstPaymentField');
    if (f) checked ? f.classList.remove('hidden') : f.classList.add('hidden');
  } else {
    const checked = document.getElementById('eb-diff-first')?.checked;
    const f = document.getElementById('editFirstPaymentField');
    if (f) checked ? f.classList.remove('hidden') : f.classList.add('hidden');
  }
}

function _autoSetBillEmoji() {
  const name = document.getElementById('billName')?.value || '';
  const cat = document.getElementById('billCategory')?.value || '';
  const btn = document.getElementById('billEmojiTrigger');
  if (!btn || btn.dataset.userSet) return;
  const emoji = autoEmoji(name, cat);
  btn.textContent = emoji;
  btn.dataset.emoji = emoji;
}

// ── Tab switching ─────────────────────────────────────

function switchBillTab(tab, el) {
  billsActiveTab = tab;
  document.querySelectorAll('.bills-tab-btn').forEach(b => b.classList.remove('active'));
  if (el) el.classList.add('active');
  renderBills();
}

// ── Render bills grid ─────────────────────────────────

function _renderBillsGrid(bills) {
  const grid = document.getElementById('billsGridV2');
  if (!grid) return;
  const now = new Date(); now.setHours(0, 0, 0, 0);

  if (!bills.length) {
    grid.innerHTML = `<div class="empty" style="grid-column:1/-1"><div class="ei">📋</div><p>No bills in this category yet.</p></div>`;
    return;
  }

  grid.innerHTML = bills.map(b => {
    const origIdx = S.bills.indexOf(b);
    const nextDate = getNextPaymentDate(b);
    const daysLeft = Math.floor((nextDate - now) / 86400000);
    const isOneOff = b.occurrence === 'one-off';
    const isEnded = !!b.endDate && new Date(b.endDate + 'T23:59:59') < now;
    const overdue = !isEnded && !isOneOff && daysLeft < 0;
    const dueSoon = !isEnded && !overdue && daysLeft <= 7;
    const emoji = b.emoji || autoEmoji(b.name, b.category);
    const freqLabel = FREQ_LABEL[b.occurrence || 'monthly'] || '';
    const isAuto = b.payMode === 'auto' || b.payMode === undefined;
    const linkedProperty = b.propertyIdx !== undefined && b.propertyIdx !== null
      ? (b.propertyLinkType === 'rented' ? S.rentedProperties?.[b.propertyIdx] : S.properties?.[b.propertyIdx])
      : null;
    const propName = linkedProperty?.nickname || linkedProperty?.address || '';
    const personName = (b.person !== undefined && b.person !== null && b.person !== '' && S.settings.personNames)
      ? S.settings.personNames[parseInt(b.person)] || ''
      : '';
    const splitCount = Number(b.splitCount || 1);
    const splitNames = Array.isArray(b.splitParticipants) ? b.splitParticipants : [];
    const splitAmounts = Array.isArray(b.splitAmounts) ? b.splitAmounts : [];
    const assignedSplitIndex = personName ? splitNames.findIndex(name => String(name).trim().toLowerCase() === personName.trim().toLowerCase()) : -1;
    const primaryAmount = splitCount > 1
      ? (assignedSplitIndex >= 0 && Number.isFinite(Number(splitAmounts[assignedSplitIndex])) ? Number(splitAmounts[assignedSplitIndex]) : Number(b.amount || 0) / splitCount)
      : Number(b.amount || 0);

    let dueLabel = '';
    if (isEnded) dueLabel = `<span class="due-callout">Ended ${fmtDate(b.endDate)}</span>`;
    else if (overdue) dueLabel = `<span class="due-callout overdue">Overdue</span>`;
    else if (daysLeft === 0) dueLabel = `<span class="due-callout today">Due today</span>`;
    else if (dueSoon) dueLabel = `<span class="due-callout soon">Due in ${daysLeft}d</span>`;
    else dueLabel = `<span class="due-callout ok">Due ${fmtDate(nextDate.toISOString().split('T')[0])}</span>`;

    // Cost history
    const history = b.costHistory || [];
    const histHTML = history.length ? `
      <div class="cost-history-section">
        <button type="button" class="cost-history-toggle" aria-expanded="false" aria-controls="cost-hist-${origIdx}" onclick="_toggleCostHistory(${origIdx})">
          <span class="shared-toggle-chevron" aria-hidden="true"></span>
          ${history.length} cost change${history.length !== 1 ? 's' : ''}
        </button>
        <div id="cost-hist-${origIdx}" class="cost-history-list" style="display:none;">
          ${[...history].reverse().map(h => `
            <div class="cost-history-row">
              <span style="color:var(--muted);">${_escapeBillHtml(h.date || '')}</span>
              <span style="color:var(--muted2);">${_escapeBillHtml(h.reason || '')}</span>
              <span style="font-variation-settings:'wght' 600;">${fmtBillAmount(h.amount)}</span>
            </div>`).join('')}
        </div>
      </div>` : '';

    const isAutoPaidForCycle = isAuto && typeof getMostRecentBillDueDate === 'function'
      ? (() => { const dueDate = getMostRecentBillDueDate(b); return !!dueDate && (b.paymentHistory || []).some(entry => entry?.paid !== false && (entry?.scheduledDate === dueDate || entry?.paidDate === dueDate || entry?.date === dueDate)); })()
      : false;
    const isPaid = isAuto ? isAutoPaidForCycle : !!b.paid;
    return `<div class="bill-card-v2 ${overdue ? 'overdue' : dueSoon ? 'due-soon' : ''} ${isAuto ? 'auto-pay' : 'manual-pay'} ${isPaid ? 'is-paid' : ''}">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;">
        <div style="display:flex;align-items:center;gap:9px;min-width:0;">
          <span style="font-size:22px;flex-shrink:0;">${_escapeBillHtml(emoji)}</span>
          <div style="min-width:0;">
            <div style="font-size:14px;font-variation-settings:'wght' 700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${_escapeBillHtml(b.name || 'Bill')}</div>
            <div style="font-size:11px;color:var(--muted);margin-top:1px;">${_escapeBillHtml([b.category, b.company].filter(Boolean).join(' · '))}</div>
          </div>
        </div>
        <div style="display:flex;gap:5px;flex-shrink:0;align-items:center;margin-left:8px;">
          <button class="icon-btn edit" onclick="openEditBillV2(${origIdx})">✎</button>
          <button class="icon-btn del" onclick="deleteBill(${origIdx})">✕</button>
        </div>
      </div>

      <div style="display:flex;align-items:baseline;gap:6px;margin-bottom:6px;flex-wrap:wrap;">
        <span style="font-size:18px;font-variation-settings:'wght' 700;color:var(--red);" class="val">${fmtBillAmount(primaryAmount)}</span>
        ${splitCount > 1 ? `<span style="font-size:10px;color:var(--muted2);">your share</span><span style="font-size:10px;color:var(--muted2);">Full bill: ${fmtBillAmount(b.amount)}</span><details class="bill-split-details"><summary>Split between ${splitCount} people</summary><div>${splitAmounts.length ? splitNames.map((name, i) => _escapeBillHtml(name) + ': ' + fmtBillAmount(splitAmounts[i])).join(' · ') : fmtBillAmount(b.amount/splitCount) + ' each'}</div></details>` : ''}
        ${freqLabel ? `<span style="font-size:11px;color:var(--muted);">${freqLabel}</span>` : ''}
        ${b.firstPaymentAmount ? `<span style="font-size:10px;color:var(--muted2);">(first: ${fmtBillAmount(b.firstPaymentAmount)})</span>` : ''}
      </div>

      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
        <span class="pay-mode-badge ${isAuto ? 'auto' : 'manual'}">${isAuto ? '🔄 Auto' : '✋ Manual'}</span>
        ${isEnded ? dueLabel : isPaid ? '<span class="due-callout ok">Paid</span>' : dueLabel}
        ${propName ? `<span class="prop-pill">🏠 ${_escapeBillHtml(propName)}</span>` : ''}
        ${personName ? `<span class="pill" style="font-size:10px;background:var(--accent-dim);color:var(--accent);">${_escapeBillHtml(personName)}</span>` : ''}
      </div>

      <div style="font-size:11px;color:var(--muted2);">${fmtOccurrence(b)}</div>
      ${!isAuto ? `<button type="button" class="bill-mark-paid-btn" aria-pressed="${isPaid}" onclick="toggleBillPaid(${origIdx})">${isPaid ? '↶ Mark as unpaid' : '✓ Mark as paid'}</button>` : ''}

      ${b.notes ? `<div style="font-size:10px;color:var(--muted2);margin-top:6px;padding:5px 8px;background:var(--surface2);border-radius:5px;">📝 ${_escapeBillHtml(b.notes)}</div>` : ''}
      ${histHTML}
    </div>`;
  }).join('');
}

function _toggleCostHistory(idx) {
  const el = document.getElementById(`cost-hist-${idx}`);
  if (!el) return;
  const open = el.style.display === 'none';
  el.style.display = open ? 'flex' : 'none';
  el.style.flexDirection = 'column';
  const button = document.querySelector(`.cost-history-toggle[aria-controls="cost-hist-${idx}"]`);
  if (button) button.setAttribute('aria-expanded', String(open));
}

// ── Add bill ─────────────────────────────────────────

function _resolveBillSplit(amount, requestedCount, namesText, sharesText) {
  let count = Math.max(1, Math.min(20, Number.parseInt(requestedCount, 10) || 1));
  const names = String(namesText || '').split(',').map(value => value.trim()).filter(Boolean);
  const rawShares = String(sharesText || '').trim();
  const parsedShares = rawShares ? rawShares.split(',').map(value => parseMoney(value.trim())) : [];
  // A supplied participant list is authoritative; the count field is only a convenience.
  if (names.length) count = Math.min(20, names.length);
  else if (parsedShares.length > 1) count = Math.min(20, parsedShares.length);
  if (count === 1 && !names.length && !rawShares) return { splitCount: 1, splitParticipants: [], splitAmounts: [] };
  const participants = names.length ? names.slice(0, count) : (S.settings.personNames || []).slice(0, count);
  while (participants.length < count) participants.push('Person ' + (participants.length + 1));
  const totalCents = Math.round(amount * 100);
  const baseCents = Math.floor(totalCents / count);
  const remainder = totalCents - baseCents * count;
  const shares = rawShares ? parsedShares : Array.from({ length: count }, (_, index) => (baseCents + (index < remainder ? 1 : 0)) / 100);
  if (shares.length !== count || shares.some(value => !Number.isFinite(value) || value < 0)) {
    throw new Error('Enter one valid, non-negative amount per participant.');
  }
  const billCents = Math.round(amount * 100);
  const shareCents = shares.map(value => Math.round(Number(value) * 100));
  if (shareCents.reduce((sum, value) => sum + value, 0) !== billCents) {
    throw new Error('Split shares must add up to the bill total.');
  }
  const validatedShares = window.financeTools?.splitShares
    ? window.financeTools.splitShares(amount, shares)
    : shareCents.map(value => value / 100);
  return { splitCount: count, splitParticipants: participants, splitAmounts: validatedShares };
}

function isValidBillFirstPaymentAmount(amount) {
  return Number.isFinite(Number(amount)) && Number(amount) > 0;
}

function addBill() {
  const name = (document.getElementById('billName')?.value || '').trim();
  const category = document.getElementById('billCategory')?.value;
  const emojiBtn = document.getElementById('billEmojiTrigger');
  const emoji = emojiBtn?.dataset.emoji || autoEmoji(name, category);
  const company = (document.getElementById('billCompany')?.value || '').trim();
  const amount = parseMoney(document.getElementById('billAmount')?.value || '');
  const occurrence = document.getElementById('billOccurrence')?.value || 'monthly';
  const notes = (document.getElementById('billNotes')?.value || '').trim();
  const payMode = document.getElementById('billPayMode')?.value || 'auto';
  const personVal = document.getElementById('billPerson')?.value;
  const propVal = document.getElementById('billProperty')?.value;
  const person = personVal !== '' ? parseInt(personVal, 10) : null;
  const propertyLink = _parseBillPropertyLink(propVal);
  const { propertyIdx, propertyLinkType } = propertyLink;
  const splitInputCount = document.getElementById('billSplitCount')?.value;
  let split;
  if (!name || !isValidBillAmount(amount)) {
    if (!name) window.setFormFieldError?.('billName', 'Enter a bill name.');
    if (!isValidBillAmount(amount)) window.setFormFieldError?.('billAmount', 'Enter an amount greater than zero.');
    toast('Please complete the highlighted bill fields.');
    return;
  }
  try {
    split = _resolveBillSplit(amount, splitInputCount, document.getElementById('billSplitNames')?.value, document.getElementById('billSplitAmounts')?.value);
  } catch (error) { toast(error.message); return; }
  const { splitCount, splitParticipants, splitAmounts } = split;

  const paymentDay = parseInt(document.getElementById('billPaymentDay')?.value) || 1;
  const paymentMonth = parseInt(document.getElementById('billPaymentMonth')?.value) || 0;
  const paymentDate = document.getElementById('billPaymentDate')?.value || '';
  const paymentDayOfWeek = parseInt(document.getElementById('billPaymentWeekday')?.value) || 0;
  if (!isValidBillSchedule({ occurrence, paymentDay, paymentMonth, paymentDate, paymentDayOfWeek })) { toast('Check the payment schedule and enter a valid payment date.'); return; }

  const hasDiffFirst = document.getElementById('billDiffFirst')?.checked;
  const firstPaymentAmount = hasDiffFirst ? parseMoney(document.getElementById('billFirstPayment')?.value || '') : null;
  if (hasDiffFirst && !isValidBillFirstPaymentAmount(firstPaymentAmount)) {
    window.setFormFieldError?.('billFirstPayment', 'Enter a first payment amount greater than zero.');
    toast('Enter a valid positive first payment amount.');
    return;
  }

  S.bills.push({
    id: Date.now(),
    name, category, emoji, company, amount, occurrence,
    paymentDay, paymentMonth, paymentDate, paymentDayOfWeek,
    firstPaymentAmount, notes, payMode, person, propertyIdx, propertyLinkType, splitCount, splitParticipants, splitAmounts,
    costHistory: [],
    createdDate: new Date().toISOString().split('T')[0],
  });

  save();
  toast(`Added: ${emoji} ${name}`);

  // Reset form
  ['billName', 'billAmount', 'billNotes', 'billCompany', 'billSplitNames', 'billSplitAmounts'].forEach(id => {
    const el = document.getElementById(id); if (el) el.value = '';
  });
  if (emojiBtn) { emojiBtn.textContent = '📋'; delete emojiBtn.dataset.emoji; delete emojiBtn.dataset.userSet; }
  const splitInput=document.getElementById('billSplitCount');if(splitInput)splitInput.value='1';
  const diffFirst = document.getElementById('billDiffFirst');
  if (diffFirst) { diffFirst.checked = false; _toggleFirstPayment('add'); }
  toggleAddBillForm();
  renderBills();
}


let editingBillPaymentHistory = null;
let billHistorySortState = { key: 'date', direction: 'desc' };
function setBillHistorySort(key) {
  if (!['date', 'bill', 'status', 'amount'].includes(key)) return;
  if (billHistorySortState.key === key) billHistorySortState.direction = billHistorySortState.direction === 'asc' ? 'desc' : 'asc';
  else { billHistorySortState.key = key; billHistorySortState.direction = key === 'date' ? 'desc' : 'asc'; }
  renderBillsHistory();
}

function renderBillsHistory(bills = S.bills || []) {
  const body = document.getElementById('billsHistoryBody');
  if (!body) return;
  const rows = typeof getBillPaymentHistoryRows === 'function'
    ? getBillPaymentHistoryRows(bills)
    : bills.flatMap((bill, billIndex) => (bill.paymentHistory || []).map((entry, entryIndex) => ({ bill, billIndex, entry, entryIndex, date: entry.paidDate || entry.date || '', paid: entry.paid !== false, amount: Number(entry.amount ?? bill.amount ?? 0) || 0 })));
  const direction = billHistorySortState.direction === 'asc' ? 1 : -1;
  rows.sort((a, b) => {
    let comparison = 0;
    if (billHistorySortState.key === 'date') comparison = String(a.date || '').localeCompare(String(b.date || ''));
    else if (billHistorySortState.key === 'bill') comparison = String(a.bill?.name || '').localeCompare(String(b.bill?.name || ''), 'en', { sensitivity: 'base' });
    else if (billHistorySortState.key === 'status') comparison = Number(!!a.paid) - Number(!!b.paid);
    else if (billHistorySortState.key === 'amount') comparison = Number(a.amount || 0) - Number(b.amount || 0);
    return comparison * direction;
  });
  body.innerHTML = rows.length ? rows.map(({ bill, billIndex, entryIndex, date, paid, amount }) => `<tr>
    <td>${date ? fmtDate(date) : '<span class="text-muted">Date not recorded</span>'}</td>
    <td>${_escapeBillHtml(bill.name || 'Bill')}</td>
    <td><span class="pill ${paid ? 'p-income' : 'p-payment'}">${paid ? 'Paid' : 'Reopened'}</span></td>
    <td class="val">${fmtBillAmount(amount)}</td>
    <td class="investment-history-row-actions bill-history-actions"><button type="button" class="icon-btn edit" onclick="editBillPaymentHistory(${billIndex},${entryIndex === null ? 'null' : entryIndex})" aria-label="Edit payment" title="Edit">✎</button> <button type="button" class="icon-btn del" onclick="deleteBillPaymentHistoryEntry(${billIndex},${entryIndex === null ? 'null' : entryIndex})" aria-label="Delete payment" title="Delete">×</button></td>
  </tr>`).join('') : '<tr><td colspan="5"><span class="text-muted">No bill payment history yet. Mark a bill as paid to start the log.</span></td></tr>';
}

function editBillPaymentHistory(billIndex, entryIndex) {
  const bill = S.bills?.[billIndex];
  if (!bill) return;
  const entry = entryIndex === null ? null : bill.paymentHistory?.[entryIndex];
  const date = entry?.paidDate || entry?.date || bill.paidAt || '';
  const amount = Number(entry?.amount ?? bill.amount ?? 0);
  let modal = document.getElementById('billHistoryEditModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'billHistoryEditModal';
    modal.className = 'modal-overlay hidden';
    modal.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="billHistoryEditTitle">
      <div class="modal-header"><span class="modal-title" id="billHistoryEditTitle">Edit bill payment</span><button type="button" class="icon-btn" onclick="closeModal('billHistoryEditModal')" aria-label="Close">✕</button></div>
      <div class="modal-body"><div class="form-grid">
        <div class="ff"><label for="billHistoryEditDate">Payment date</label><input type="date" id="billHistoryEditDate"></div>
        <div class="ff money-field"><label for="billHistoryEditAmount">Amount</label><input type="number" min="0.01" step="0.01" id="billHistoryEditAmount"></div>
      </div><div class="modal-actions"><button type="button" class="btn btn-secondary" onclick="closeModal('billHistoryEditModal')">Cancel</button><button type="button" class="btn btn-primary" onclick="saveBillPaymentHistoryEdit()">Save changes</button></div></div>
    </div>`;
    document.body.appendChild(modal);
  }
  editingBillPaymentHistory = { billIndex, entryIndex };
  const dateInput = document.getElementById('billHistoryEditDate');
  const amountInput = document.getElementById('billHistoryEditAmount');
  if (dateInput) dateInput.value = date;
  if (amountInput) amountInput.value = amount.toFixed(2);
  modal.classList.remove('hidden');
}

function saveBillPaymentHistoryEdit() {
  if (!editingBillPaymentHistory) return;
  const { billIndex, entryIndex } = editingBillPaymentHistory;
  const bill = S.bills?.[billIndex];
  const date = document.getElementById('billHistoryEditDate')?.value || '';
  const amount = Number(document.getElementById('billHistoryEditAmount')?.value);
  if (!bill || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !isValidBillAmount(amount)) {
    toast('Enter a valid payment date and amount.');
    return;
  }
  if (!Array.isArray(bill.paymentHistory)) bill.paymentHistory = [];
  let entry = entryIndex === null ? null : bill.paymentHistory[entryIndex];
  const wasCurrentPayment = !!(bill.paid && entry && (
    (entry.id && entry.id === bill.paymentHistoryEntryId)
    || (!entry.id && bill.paidAt && (entry.paidDate || entry.date || '') === bill.paidAt)
  ));
  if (!entry) {
    entry = { id: `bill-payment-${bill.id || billIndex}-${Date.now()}`, paid: true };
    bill.paymentHistory.push(entry);
    bill.paymentHistoryEntryId = entry.id;
  }
  entry.date = date;
  entry.paidDate = date;
  entry.amount = amount;
  entry.paid = true;
  delete entry.legacyCurrentStatus;
  if (bill.paid && (wasCurrentPayment || entryIndex === null || !bill.paidAt)) bill.paidAt = date;
  editingBillPaymentHistory = null;
  save();
  closeModal('billHistoryEditModal');
  renderBills();
  toast('Bill payment updated');
}

function deleteBillPaymentHistoryEntry(billIndex, entryIndex) {
  const bill = S.bills?.[billIndex];
  if (!bill || !confirm('Delete this bill payment from history?')) return;
  if (entryIndex === null) {
    bill.paid = false;
    bill.paidAt = null;
  } else {
    const removed = bill.paymentHistory?.splice(entryIndex, 1)?.[0];
    if (removed && bill.paid && (removed.id && removed.id === bill.paymentHistoryEntryId || !removed.id && (removed.paidDate || removed.date) === bill.paidAt)) {
      bill.paid = false;
      bill.paidAt = null;
      bill.paymentHistoryEntryId = null;
    }
  }
  save();
  renderBills();
  toast('Bill payment removed from history');
}

function toggleBillPaid(index) {
  const bill = S.bills[index];
  if (!bill) return;
  bill.paymentHistory = Array.isArray(bill.paymentHistory) ? bill.paymentHistory : [];
  if (bill.paid) {
    const currentDate = bill.paidAt || '';
    let currentIndex = bill.paymentHistory.findIndex(entry => entry?.id && entry.id === bill.paymentHistoryEntryId);
    if (currentIndex < 0) {
      for (let i = bill.paymentHistory.length - 1; i >= 0; i--) {
        const entry = bill.paymentHistory[i];
        if (entry?.paid !== false && (!currentDate || (entry.paidDate || entry.date || '') === currentDate)) { currentIndex = i; break; }
      }
    }
    if (currentIndex >= 0) bill.paymentHistory.splice(currentIndex, 1);
    bill.paid = false;
    bill.paidAt = null;
    bill.paymentHistoryEntryId = null;
  } else {
    const paidDate = new Date().toISOString().slice(0, 10);
    const entryId = `bill-payment-${bill.id || index}-${Date.now()}`;
    bill.paymentHistory.push({ id: entryId, date: paidDate, paidDate, paid: true, amount: Number(bill.amount || 0) });
    bill.paid = true;
    bill.paidAt = paidDate;
    bill.paymentHistoryEntryId = entryId;
  }
  save();
  renderBills();
  toast(bill.paid ? 'Bill marked as paid' : 'Bill payment undone');
}

// ── Delete bill ───────────────────────────────────────

function deleteBill(i) {
  const deleted = S.bills.splice(i, 1)[0];
  window._lastDeletedBill = { item: deleted, index: i };
  updateUndoButton('billsUndoBtn', window._lastDeletedBill);
  save(); renderBills(); toast('Bill removed');
}

function undoLastBillDelete() {
  if (!window._lastDeletedBill) return;
  const { item, index } = window._lastDeletedBill;
  S.bills.splice(index, 0, item);
  window._lastDeletedBill = null;
  updateUndoButton('billsUndoBtn', null);
  save(); renderBills(); toast('Restored');
}

function _deleteCurrentEditBill() {
  if (editingBillIdx === null) return;
  if (!confirm('Delete this bill?')) return;
  deleteBill(editingBillIdx);
  closeModal('editBillModalV2');
}

// ── Edit bill ─────────────────────────────────────────

function openEditBillV2(i) {
  editingBillIdx = i;
  const b = S.bills[i];
  if (!b) return;
  const modal = document.getElementById('editBillModalV2');
  if (!modal) return;

  const emoji = b.emoji || autoEmoji(b.name, b.category);
  const occ = b.occurrence || 'monthly';

  // Set basic fields
  const emojiBtn = document.getElementById('editBillEmojiTrigger');
  if (emojiBtn) { emojiBtn.textContent = emoji; emojiBtn.dataset.emoji = emoji; }

  const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
  setVal('eb-name', b.name || '');
  setVal('eb-category', b.category || 'Utilities');
  setVal('eb-company', b.company || '');
  setVal('eb-amount', b.amount ? b.amount.toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2}) : '');
  setVal('eb-split-count', b.splitCount || 1);
  setVal('eb-split-names', (b.splitParticipants || []).join(', '));
  setVal('eb-split-amounts', (b.splitAmounts || []).join(', '));
  setVal('eb-occurrence', occ);
  setVal('eb-day', b.paymentDay || 1);
  setVal('eb-month', b.paymentMonth || 0);
  setVal('eb-date', b.paymentDate || '');
  setVal('eb-end-date', b.endDate || '');
  setVal('eb-weekday', b.paymentDayOfWeek || 0);
  setVal('eb-paymode', b.payMode || 'auto');
  setVal('eb-notes', b.notes || '');
  setVal('eb-new-cost', '');
  setVal('eb-cost-date', new Date().toISOString().split('T')[0]);
  setVal('eb-cost-reason', '');

  // Person & property dropdowns
  const personSel = document.getElementById('eb-person');
  if (personSel) personSel.innerHTML = _billPersonOptions(b.person);
  const propSel = document.getElementById('eb-property');
  if (propSel) {
    propSel.innerHTML = _billPropertyOptions(b.propertyLinkType || 'owned', b.propertyIdx);
    if (b.propertyIdx === null || b.propertyIdx === undefined) propSel.value = '';
  }

  // First payment
  const diffFirst = document.getElementById('eb-diff-first');
  if (diffFirst) {
    diffFirst.checked = !!b.firstPaymentAmount;
    _toggleFirstPayment('edit');
  }
  setVal('eb-first-amount', b.firstPaymentAmount ? b.firstPaymentAmount.toLocaleString('en-GB') : '');

  // Toggle occurrence fields
  _toggleEditBillOccurrenceFields();

  modal.classList.remove('hidden');
}

function _syncCurrentBillPaymentAmount(bill, amount) {
  if (!bill?.paid || !Array.isArray(bill.paymentHistory)) return;
  let entry = bill.paymentHistory.find(item => item?.id && item.id === bill.paymentHistoryEntryId);
  if (!entry) {
    for (let i = bill.paymentHistory.length - 1; i >= 0; i--) {
      const candidate = bill.paymentHistory[i];
      if (candidate?.paid !== false && (!bill.paidAt || (candidate.paidDate || candidate.date || '') === bill.paidAt)) { entry = candidate; break; }
    }
  }
  if (entry) entry.amount = Number(amount) || 0;
}

function saveEditBillV2() {
  if (editingBillIdx === null) return;
  const b = S.bills[editingBillIdx];
  if (!b) return;
  const name = (document.getElementById('eb-name')?.value || '').trim();
  const amount = parseMoney(document.getElementById('eb-amount')?.value || '');
  if (!name) { window.setFormFieldError?.('eb-name', 'Enter a bill name.'); return; }
  if (!isValidBillAmount(amount)) { window.setFormFieldError?.('eb-amount', 'Enter an amount greater than zero.'); return; }
  let split;
  try {
    split = _resolveBillSplit(amount, document.getElementById('eb-split-count')?.value,
      document.getElementById('eb-split-names')?.value, document.getElementById('eb-split-amounts')?.value);
  } catch (error) { toast(error.message); return; }

  const occ = document.getElementById('eb-occurrence')?.value || 'monthly';
  const schedule = {
    occurrence: occ,
    paymentDay: parseInt(document.getElementById('eb-day')?.value, 10) || 1,
    paymentMonth: parseInt(document.getElementById('eb-month')?.value, 10) || 0,
    paymentDate: document.getElementById('eb-date')?.value || '',
    paymentDayOfWeek: parseInt(document.getElementById('eb-weekday')?.value, 10) || 0,
    endDate: document.getElementById('eb-end-date')?.value || '',
    createdDate: b.createdDate || '',
    nextPaymentDate: b.nextPaymentDate || ''
  };
  if (!isValidBillSchedule(schedule)) { toast('Check the payment schedule and enter a valid payment date.'); return; }
  const emojiBtn = document.getElementById('editBillEmojiTrigger');
  const hasDiff = document.getElementById('eb-diff-first')?.checked;
  const personVal = document.getElementById('eb-person')?.value;
  const propVal = document.getElementById('eb-property')?.value;
  const propertyLink = _parseBillPropertyLink(propVal);
  const firstPayment = hasDiff ? parseMoney(document.getElementById('eb-first-amount')?.value || '') : null;
  if (hasDiff && !isValidBillFirstPaymentAmount(firstPayment)) { window.setFormFieldError?.('eb-first-amount', 'Enter a valid first payment amount.'); return; }

  const previousAmount = Number(b.amount) || 0;
  Object.assign(b, {
    name,
    category: document.getElementById('eb-category')?.value || b.category,
    emoji: emojiBtn?.dataset.emoji || autoEmoji(name, document.getElementById('eb-category')?.value || b.category),
    company: (document.getElementById('eb-company')?.value || '').trim(),
    amount,
    occurrence: occ,
    paymentDay: schedule.paymentDay,
    paymentMonth: schedule.paymentMonth,
    paymentDate: schedule.paymentDate,
    endDate: document.getElementById('eb-end-date')?.value || '',
    paymentDayOfWeek: schedule.paymentDayOfWeek,
    payMode: document.getElementById('eb-paymode')?.value || 'auto',
    notes: document.getElementById('eb-notes')?.value || '',
    person: personVal !== '' ? parseInt(personVal, 10) : null,
    propertyIdx: propertyLink.propertyIdx,
    propertyLinkType: propertyLink.propertyLinkType,
    splitCount: split.splitCount,
    splitParticipants: split.splitParticipants,
    splitAmounts: split.splitAmounts,
    firstPaymentAmount: hasDiff ? firstPayment : null
  });
  if (previousAmount !== amount) {
    if (!Array.isArray(b.costHistory)) b.costHistory = [];
    b.costHistory.push({ date: new Date().toISOString().slice(0, 10), amount, previousAmount, reason: 'Updated bill amount' });
    _syncCurrentBillPaymentAmount(b, amount);
  }
  save();
  closeModal('editBillModalV2');
  renderBills();
  toast('Bill saved');
}
function _logCostChange() {
  if (editingBillIdx === null) return;
  const b = S.bills[editingBillIdx];
  const newAmt = parseMoney(document.getElementById('eb-new-cost')?.value || '');
  const date = document.getElementById('eb-cost-date')?.value || new Date().toISOString().split('T')[0];
  const reason = (document.getElementById('eb-cost-reason')?.value || '').trim();

  if (!isValidBillAmount(newAmt)) { toast('Please enter a new amount greater than zero.'); return; }

  if (!b.costHistory) b.costHistory = [];
  const previousAmount = Number(b.amount) || 0;
  b.costHistory.push({ date, amount: newAmt, reason, previousAmount });
  b.amount = newAmt;
  _syncCurrentBillPaymentAmount(b, newAmt);

  // Clear fields
  const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
  setVal('eb-new-cost', '');
  setVal('eb-cost-reason', '');
  setVal('eb-amount', newAmt.toLocaleString('en-GB'));

  save();
  toast(`Cost updated to ${fmtBillAmount(newAmt)}`);
}

// ── Render upcoming bills ticker ───────────────────────

function _renderBillsTicker(bills) {
  const ticker = document.getElementById('billsTicker');
  const wrapper = document.getElementById('billsTickerWrapper');
  if (!ticker) return;

  const now = new Date();
  now.setHours(0, 0, 0, 0);

  const upcoming = bills
    .filter(b => b.occurrence !== 'one-off' && (!b.endDate || new Date(b.endDate + 'T23:59:59') >= now))
    .map(b => {
      const next = getNextPaymentDate(b);
      const daysUntil = Math.ceil((next - now) / (1000 * 60 * 60 * 24));
      return { ...b, next, daysUntil };
    })
    .filter(b => b.daysUntil >= 0)
    .sort((a, b) => a.daysUntil - b.daysUntil)
    .slice(0, 10);

  if (!upcoming.length) {
    ticker.innerHTML = '';
    if (wrapper) wrapper.style.display = 'none';
    return;
  }
  if (wrapper) wrapper.style.display = '';

  ticker.innerHTML = '<div class="bills-ticker-chips">' + upcoming.map(b => {
    const emoji = b.emoji || autoEmoji(b.name, b.category);
    const urgency = b.daysUntil <= 3 ? 'urgent' : b.daysUntil <= 7 ? 'soon' : 'normal';
    const daysText = b.daysUntil === 0 ? 'Today' : b.daysUntil === 1 ? 'Tomorrow' : `In ${b.daysUntil} days`;
    return `<div class="bills-ticker-chip ${urgency}">
      <span class="bills-ticker-emoji">${_escapeBillHtml(emoji)}</span>
      <span class="bills-ticker-label">${_escapeBillHtml(b.name || 'Bill')}</span>
      <span class="bills-ticker-days">${daysText}</span>
    </div>`;
  }).join('') + '</div>';
}

// ── Render bill templates (quick add) ───────────────────

function _renderBillTemplates() {
  const container = document.getElementById('billTemplates');
  if (!container) return;

  const templates = [
    { name: 'Electricity & Gas', category: 'Utilities', emoji: '⚡', amount: 200, occurrence: 'monthly', paymentDay: 1 },
    { name: 'Council Tax', category: 'Utilities', emoji: '🏛️', amount: 180, occurrence: 'monthly', paymentDay: 1 },
    { name: 'Food', category: 'Other', emoji: '🛒', amount: 300, occurrence: 'monthly', paymentDay: 1 },
    { name: 'Water', category: 'Utilities', emoji: '💧', amount: 35, occurrence: 'monthly', paymentDay: 15 },
    { name: 'Internet', category: 'Utilities', emoji: '📡', amount: 45, occurrence: 'monthly', paymentDay: 1 },
    { name: 'Mobile Phone', category: 'Utilities', emoji: '📱', amount: 35, occurrence: 'monthly', paymentDay: 1 },
    { name: 'TV Licence', category: 'Utilities', emoji: '📺', amount: 169.50, occurrence: 'annually', paymentMonth: 0, paymentDay: 1 },
    { name: 'Spotify', category: 'Subscriptions', emoji: '🎵', amount: 10.99, occurrence: 'monthly', paymentDay: 1 },
    { name: 'Apple Music', category: 'Subscriptions', emoji: '🎵', amount: 10.99, occurrence: 'monthly', paymentDay: 1 },
    { name: 'Sky', category: 'Subscriptions', emoji: '🎬', amount: 45, occurrence: 'monthly', paymentDay: 1 },
    { name: 'Netflix', category: 'Subscriptions', emoji: '🎬', amount: 10.99, occurrence: 'monthly', paymentDay: 15 },
    { name: 'Disney+', category: 'Subscriptions', emoji: '🎬', amount: 7.99, occurrence: 'monthly', paymentDay: 15 },
    { name: 'Apple TV+', category: 'Subscriptions', emoji: '📺', amount: 8.99, occurrence: 'monthly', paymentDay: 15 },
    { name: 'Amazon Prime', category: 'Subscriptions', emoji: '📦', amount: 8.99, occurrence: 'monthly', paymentDay: 1 },
    { name: 'YouTube Premium', category: 'Subscriptions', emoji: '▶️', amount: 11.99, occurrence: 'monthly', paymentDay: 1 },
    { name: 'iCloud', category: 'Subscriptions', emoji: '☁️', amount: 0.99, occurrence: 'monthly', paymentDay: 1 },
    { name: 'Google One', category: 'Subscriptions', emoji: '☁️', amount: 1.99, occurrence: 'monthly', paymentDay: 1 },
    { name: 'Adobe Creative Cloud', category: 'Subscriptions', emoji: '🎨', amount: 54.99, occurrence: 'monthly', paymentDay: 1 },
    { name: 'Gym Membership', category: 'Subscriptions', emoji: '🏋️', amount: 40, occurrence: 'monthly', paymentDay: 1 },
    { name: 'Life Insurance', category: 'Insurance', emoji: '❤️', amount: 25, occurrence: 'monthly', paymentDay: 1 },
    { name: 'Pet Insurance', category: 'Insurance', emoji: '🐾', amount: 20, occurrence: 'monthly', paymentDay: 1 },
    { name: 'Health Insurance', category: 'Insurance', emoji: '🏥', amount: 50, occurrence: 'monthly', paymentDay: 1 },
    { name: 'Travel Insurance', category: 'Insurance', emoji: '✈️', amount: 80, occurrence: 'annually', paymentMonth: 0, paymentDay: 1 },
    { name: 'Road Tax', category: 'Transport', emoji: '🚗', amount: 180, occurrence: 'annually', paymentMonth: 0, paymentDay: 1 },
    { name: 'Car Insurance', category: 'Insurance', emoji: '🚗', amount: 600, occurrence: 'annually', paymentMonth: 0, paymentDay: 1 },
    { name: 'Train Season Ticket', category: 'Transport', emoji: '🚆', amount: 300, occurrence: 'monthly', paymentDay: 1 },
    { name: 'Bus Pass', category: 'Transport', emoji: '🚌', amount: 60, occurrence: 'monthly', paymentDay: 1 },
    { name: 'Parking Permit', category: 'Transport', emoji: '🅿️', amount: 100, occurrence: 'annually', paymentMonth: 0, paymentDay: 1 },
    { name: 'Childcare', category: 'Other', emoji: '👶', amount: 800, occurrence: 'monthly', paymentDay: 1 },
    { name: 'School Fees', category: 'Other', emoji: '🎓', amount: 1200, occurrence: 'monthly', paymentDay: 1 },
  ];

  container.innerHTML = templates.map(t => `
    <button class="btn btn-secondary btn-sm bill-template-btn" onclick="_applyBillTemplate('${t.name}', '${t.category}', '${t.emoji}', ${t.amount}, '${t.occurrence}', ${t.paymentDay}, ${t.paymentMonth || 0})">
      <span class="bill-template-icon">${t.emoji}</span>
      <span>${t.name}</span>
    </button>
  `).join('');
}

function _applyBillTemplate(name, category, emoji, amount, occurrence, paymentDay, paymentMonth) {
  closeModal('billQuickAddModal');
  toggleAddBillForm();
  setTimeout(() => {
    document.getElementById('billName').value = name;
    document.getElementById('billCategory').value = category;
    const emojiBtn = document.getElementById('billEmojiTrigger');
    if (emojiBtn) {
      emojiBtn.textContent = emoji;
      emojiBtn.dataset.emoji = emoji;
      emojiBtn.dataset.userSet = 'true';
    }
    document.getElementById('billAmount').value = amount.toLocaleString('en-GB', { minimumFractionDigits: 2 });
    document.getElementById('billOccurrence').value = occurrence;
    _toggleBillOccurrenceFields();
    if (occurrence === 'monthly' || occurrence === 'quarterly') {
      document.getElementById('billPaymentDay').value = paymentDay;
    } else if (occurrence === 'annually') {
      document.getElementById('billPaymentDay').value = paymentDay;
      document.getElementById('billPaymentMonth').value = paymentMonth;
    }
  }, 100);
}

// ── Legacy compatibility (called from HTML) ──────────
// Keep these so existing HTML onclick handlers still work
function openEditBill(i) { openEditBillV2(i); }
function saveEditBill() { saveEditBillV2(); }

function placeMenu() {
  const openDetails = document.querySelector('.bills-quick-add-dropdown[open]');
  if (openDetails) positionBillsQuickAdd(openDetails);
}
window.addEventListener('scroll', placeMenu, true);

function positionBillsQuickAdd(details) {
  if (!details) return;
  const menu = details.__quickAddMenu || details.querySelector('.bills-quick-add-body');
  if (!menu) return;
  if (details.open) {
    if (!details.__quickAddPlaceholder) {
      details.__quickAddPlaceholder = document.createComment('quick-add-menu');
      menu.parentNode.insertBefore(details.__quickAddPlaceholder, menu);
    }
    details.__quickAddMenu = menu;
    if (menu.parentNode !== document.body) document.body.appendChild(menu);
    let backdrop = details.__quickAddBackdrop;
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.className = 'bills-quick-add-backdrop';
      backdrop.addEventListener('click', () => { details.open = false; });
      details.__quickAddBackdrop = backdrop;
      document.body.appendChild(backdrop);
    }
    menu.style.setProperty('position', 'fixed', 'important');
    menu.style.setProperty('top', '50%', 'important');
    menu.style.setProperty('left', '50%', 'important');
    menu.style.setProperty('right', 'auto', 'important');
    menu.style.setProperty('transform', 'translate(-50%, -50%)', 'important');
    menu.style.setProperty('width', 'min(560px, calc(100vw - 28px))', 'important');
    menu.style.setProperty('max-height', '76vh', 'important');
    menu.style.setProperty('overflow-y', 'auto', 'important');
    menu.style.setProperty('z-index', '2147482001', 'important');
    if (!menu.__closeAfterChoice) {
      menu.addEventListener('click', event => {
        if (event.target.closest('button')) setTimeout(() => { details.open = false; }, 0);
      });
      menu.__closeAfterChoice = true;
    }
  } else {
    details.__quickAddBackdrop?.remove();
    details.__quickAddBackdrop = null;
    if (details.__quickAddPlaceholder?.parentNode && menu.parentNode === document.body) {
      details.__quickAddPlaceholder.parentNode.insertBefore(menu, details.__quickAddPlaceholder);
      details.__quickAddPlaceholder.remove();
    }
    details.__quickAddPlaceholder = null;
    menu.style.removeProperty('z-index');
  }
}