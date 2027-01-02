// ── State & Persistence ─────────────────────────────
// This file defines the global state object S and all state management functions
// It must load SECOND in index.html (after constants.js, before all other files)
// ═══════════════════════════════════════════════════

// localStorage key for persisting application state
const SK = 'wealth-dashboard-v4';

// Default state shape — add new keys here as features grow
// This is the initial state when no data exists in localStorage
let S = {
  // App settings and user preferences
  settings: { name: '', title: 'Financial Tracker', currency: '£', household: false, privacyMode: false, gradientEnabled: true, gradientStart: '#153c2b', gradientEnd: '#1b6041', personNames: ['Person 1', 'Person 2'] },
  // Investment holdings and closed positions
  holdings: [], closedHoldings: [],
  // Bank accounts, ISAs, and savings accounts
  accounts: [],
  // Premium bonds data (amount, date, prize wins)
  premiumBonds: { amount: 0, date: '', wins: [] },
  // Debt tracking (loans, mortgages, credit cards, student loans)
  debts: [],
  // Savings goals with progress tracking
  goals: [],
  // Salary records per person (for tax calculation)
  salaries: [],
  // Recurring bills and expenses
  bills: [],
  // Property records with mortgage data
  properties: [],
  // Credit score history
  creditScores: [],
  // Stock/crypto watchlist
  watchlist: [],
  // Dividend ledger linked to individual holdings
  dividends: [],
  // Homes the user rents rather than owns
  rentedProperties: [],
  // Daily net worth history for charting
  netWorthHistory: [],
  // Transaction log (buys, sells, deposits, withdrawals)
  transactions: [],
  // Freelance invoice ledger
  invoices: [],
  // Last save timestamp (ISO format)
  lastUpdated: null
};

// Chart.js instances - must be destroyed before recreation to prevent memory leaks
let donutChart = null, barChart = null, nwChart = null;

// UI state variables - track current filter selections and editing state
let hFilter = 'all',           // Holdings filter (all, stocks, isa, crypto, etc.)
  txFilter = 'all',          // Transactions filter
  editingId = null,          // Currently editing holding ID
  editingDebtIdx = null,     // Currently editing debt index
  editingSalaryIdx = null,   // Currently editing salary index
  editingBillIdx = null;     // Currently editing bill index

// Live stock price cache - maps ticker symbols to price objects
let livePrices = {};

// ── State Persistence Functions ─────────────────────────────

/**
 * Save current state to localStorage
 * Updates lastUpdated timestamp and refreshes sidebar metadata
 * Call this after any state mutations
 */
function save() {
  S.lastUpdated = new Date().toISOString();
  const serialized = JSON.stringify(S);
  try {
    const previous = localStorage.getItem(SK);
    if (previous) {
      try {
        const backups = JSON.parse(localStorage.getItem(SK + ':backups') || '[]');
        if (!Array.isArray(backups)) throw new Error('Automatic backup history is invalid.');
        backups.unshift({ savedAt: new Date().toISOString(), data: JSON.parse(previous) });
        localStorage.setItem(SK + ':backups', JSON.stringify(backups.slice(0, 5)));
      } catch (backupError) {
        console.warn('Automatic backup unavailable; attempting the primary save:', backupError);
      }
    }
  } catch (backupError) {
    console.warn('Automatic backup unavailable; attempting the primary save:', backupError);
  }
  try {
    localStorage.setItem(SK, serialized);
  } catch (saveError) {
    console.error('Could not save finance data to local storage:', saveError);
    window.toast?.('Save failed — storage is full. Export a backup and free browser storage space.');
  }
  _updateSidebarMeta();
}

/**
 * Load state from localStorage on application startup
 * Merges loaded state with defaults to handle schema changes
 * Guards all arrays to prevent errors from corrupted data
 * Normalizes person indices to ensure data integrity
 */
function loadState() {
  try {
    const raw = localStorage.getItem(SK);
    if (raw) {
      const p = JSON.parse(raw);
      S = { ...S, ...p };
      // Merge settings with defaults to handle new fields
      S.settings = Object.assign({ name: '', title: 'Financial Tracker', currency: '£', household: false, privacyMode: false, gradientEnabled: true, gradientStart: '#153c2b', gradientEnd: '#1b6041', personNames: ['Person 1', 'Person 2'] }, p.settings || {});
    }
  } catch (e) { }
  // Guard all arrays - ensure they exist and are arrays
  ['holdings', 'closedHoldings', 'accounts', 'debts', 'goals', 'salaries', 'bills', 'properties', 'rentedProperties', 'creditScores', 'watchlist', 'netWorthHistory', 'transactions', 'invoices', 'dividends', 'personalAssets']
    .forEach(k => { if (!Array.isArray(S[k])) S[k] = []; });
  // Guard premiumBonds object structure
  if (!S.premiumBonds || typeof S.premiumBonds !== 'object') S.premiumBonds = { amount: 0, date: '', wins: [] };
  if (!Array.isArray(S.premiumBonds.wins)) S.premiumBonds.wins = [];
  // Guard personNames array
  if (!Array.isArray(S.settings.personNames) || !S.settings.personNames.length) S.settings.personNames = ['Person 1'];
  // Ensure all person indices are valid
  normalizePeopleAndLinks();
  document.body.classList.toggle('hidden-vals', !!S.settings.privacyMode);
  initPrivacyMasking();
}

/**
 * Normalize person indices across all data arrays
 * Ensures all person references are valid indices into personNames array
 * Called after loading state to handle data integrity issues
 */
function normalizePeopleAndLinks() {
  if (!S.settings || typeof S.settings !== 'object') S.settings = {};
  const people = Array.isArray(S.settings.personNames) ? S.settings.personNames : [];
  S.settings.personNames = people
    .map((name, i) => String(name || '').trim() || `Person ${i + 1}`);
  if (!S.settings.personNames.length) S.settings.personNames = ['Person 1'];

  // Helper to clamp person index to valid range
  const clampPerson = (value) => {
    const idx = Number.parseInt(value, 10);
    const max = S.settings.personNames.length - 1;
    return Number.isInteger(idx) && idx >= 0 && idx <= max ? idx : 0;
  };

  // Normalize person indices in all data arrays
  S.salaries = (S.salaries || []).map(s => ({ ...s, person: clampPerson(s.person) }));
  S.accounts = (S.accounts || []).map((a, index) => ({
    ...a,
    id: a.id || `account-${index}-${String(a.name || 'account').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    person: clampPerson(a.person),
    overdraft: Number(a.overdraft || 0),
    maxCreditLimit: Number(a.maxCreditLimit || a.max_credit_limit || 0),
    interestRate: Number(a.interestRate || a.interest_rate || 0),
  }));
  S.holdings = (S.holdings || []).map((h, index) => ({
    ...h,
    id: h.id == null || h.id === '' ? 'legacy-holding-migrated-' + index : h.id,
    invested: Number(h.invested || 0),
    current: Number(h.current || 0),
    dividendsReceived: Number(h.dividendsReceived || 0),
  }));
  S.debts = (S.debts || []).map(d => {
    if (d.shared) {
      if (Array.isArray(d.sharedPeople)) {
        const clamped = d.sharedPeople
          .map(idx => clampPerson(idx))
          .filter((v, i, self) => self.indexOf(v) === i);
        return { ...d, sharedPeople: clamped };
      }
      return { ...d };
    }
    return { ...d, person: clampPerson(d.person) };
  });
  S.properties = (S.properties || []).map(p => ({
    ...p,
    person: clampPerson(p.person),
    mortgageLedger: Array.isArray(p.mortgageLedger) ? p.mortgageLedger : [],
    tenantTimeline: Array.isArray(p.tenantTimeline) ? p.tenantTimeline : [],
  }));
}

/**
 * Remove all data linked to a deleted person
 * Shifts person indices for remaining people to maintain consistency
 * Called when a person is deleted from settings
 * @param {number} removedIdx - Index of the person being removed
 */
function removePersonLinkedData(removedIdx, removedName = '') {
  const safePerson = (value) => {
    const idx = Number.parseInt(value, 10);
    return Number.isInteger(idx) && idx >= 0 ? idx : 0;
  };
  const shiftPerson = (value) => {
    const idx = safePerson(value);
    return idx > removedIdx ? idx - 1 : idx;
  };

  S.salaries = (S.salaries || [])
    .filter(record => safePerson(record.person) !== removedIdx)
    .map(record => ({ ...record, person: shiftPerson(record.person) }));

  S.accounts = (S.accounts || []).map(account => {
    const person = safePerson(account.person);
    return { ...account, person: person === removedIdx ? 0 : (person > removedIdx ? person - 1 : person) };
  });

  S.invoices = (S.invoices || [])
    .filter(record => safePerson(record.person) !== removedIdx)
    .map(record => ({ ...record, person: shiftPerson(record.person) }));

  S.debts = (S.debts || [])
    .filter(debt => {
      if (debt.shared && Array.isArray(debt.sharedPeople)) {
        return debt.sharedPeople.some(person => safePerson(person) !== removedIdx);
      }
      return debt.shared || safePerson(debt.person) !== removedIdx;
    })
    .map(debt => {
      if (debt.shared && Array.isArray(debt.sharedPeople)) {
        const people = debt.sharedPeople
          .map(safePerson)
          .filter(person => person !== removedIdx)
          .map(person => person > removedIdx ? person - 1 : person);
        if (people.length === 1) {
          const updated = { ...debt, shared: false, person: people[0] };
          delete updated.sharedPeople;
          return updated;
        }
        return { ...debt, sharedPeople: people };
      }
      return debt.shared ? { ...debt } : { ...debt, person: shiftPerson(debt.person) };
    });

  const removeOwned = (S.properties || []).map((property, index) => ({ property, index }))
    .filter(item => safePerson(item.property.person) === removedIdx)
    .map(item => item.index);
  const removeRented = (S.rentedProperties || []).map((property, index) => ({ property, index }))
    .filter(item => safePerson(item.property.person) === removedIdx)
    .map(item => item.index);

  const remapBillPropertyIndices = (type, removedIndices) => {
    const descending = [...removedIndices].sort((a, b) => b - a);
    (S.bills || []).forEach(bill => {
      if ((bill.propertyLinkType || 'owned') !== type || bill.propertyIdx == null) return;
      let index = Number(bill.propertyIdx);
      if (!Number.isInteger(index) || index < 0) return;
      for (const removed of descending) {
        if (index === removed) {
          bill.propertyIdx = null;
          bill.propertyLinkType = null;
          return;
        }
        if (index > removed) index--;
      }
      bill.propertyIdx = index;
    });
  };
  remapBillPropertyIndices('owned', removeOwned);
  remapBillPropertyIndices('rented', removeRented);

  S.properties = (S.properties || [])
    .filter(property => safePerson(property.person) !== removedIdx)
    .map(property => ({ ...property, person: shiftPerson(property.person) }));
  S.rentedProperties = (S.rentedProperties || [])
    .filter(property => safePerson(property.person) !== removedIdx)
    .map(property => ({ ...property, person: shiftPerson(property.person) }));

  (S.bills || []).forEach(bill => {
    if (bill.person !== undefined && bill.person !== null && bill.person !== '') {
      const person = safePerson(bill.person);
      bill.person = person === removedIdx ? 0 : (person > removedIdx ? person - 1 : person);
    }
    if (Array.isArray(bill.splitParticipants)) {
      const oldParticipants = bill.splitParticipants;
      const oldAmounts = Array.isArray(bill.splitAmounts) ? bill.splitAmounts : [];
      const kept = oldParticipants.map((name, index) => ({ name, amount: oldAmounts[index] }))
        .filter(item => !removedName || String(item.name || '').trim().toLowerCase() !== String(removedName).trim().toLowerCase());
      bill.splitParticipants = kept.map(item => item.name);
      if (Array.isArray(bill.splitAmounts)) bill.splitAmounts = kept.map(item => item.amount);
      bill.splitCount = Math.max(1, kept.length);
      if (!kept.length) {
        delete bill.splitParticipants;
        delete bill.splitAmounts;
      }
    }
  });
}

/**
 * Update sidebar metadata (title, user name, last saved time)
 * Called after save() to refresh the sidebar display
 */
function _updateSidebarMeta() {
  const name=String(S.settings.name||'').trim()||'Personal workspace';
  document.title=S.settings.title||'Finance Tracker';
  const nameNode=document.getElementById('userName'),avatar=document.getElementById('userAvatar'),saved=document.getElementById('lastUpdated');
  if(nameNode)nameNode.textContent=name;
  if(avatar)avatar.textContent=name==='Personal workspace'?'P':name.charAt(0).toUpperCase();
  if(saved){
    if(!S.lastUpdated)saved.textContent='Not saved yet';
    else {const d=new Date(S.lastUpdated),today=d.toDateString()===new Date().toDateString();
      saved.textContent=(today?'Saved today · ':'Saved '+d.toLocaleDateString('en-GB',{day:'numeric',month:'short'})+' · ')+d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});}
  }
}

// ── Formatting Utility Functions ─────────────────────────────
// These functions are used throughout the application for consistent formatting

/**
 * Get current currency symbol from settings
 * @returns {string} Currency symbol (£ or $)
 */
const CUR = () => S.settings.currency || '£';

/**
 * Format number as currency (absolute value, no sign)
 * @param {number} n - Number to format
 * @returns {string} Formatted currency string (e.g., "£1,234")
 */
function fmt(n) { return CUR() + Math.abs(Math.round(n)).toLocaleString('en-GB'); }

/**
 * Format number as signed currency
 * @param {number} n - Number to format
 * @returns {string} Signed currency string (e.g., "+£1,234" or "-£1,234")
 */
function fmtS(n) { return (n >= 0 ? '+' : '-') + CUR() + Math.abs(Math.round(n)).toLocaleString('en-GB'); }

/**
 * Format number as percentage with sign
 * @param {number} n - Number to format
 * @returns {string} Percentage string (e.g., "+12.5%" or "-5.0%")
 */
function fmtP(n) { return (n >= 0 ? '+' : '') + n.toFixed(1) + '%'; }

/**
 * Calculate percentage change
 * @param {number} cur - Current value
 * @param {number} inv - Original/invested value
 * @returns {number} Percentage change
 */
function pct(cur, inv) { return inv === 0 ? 0 : ((cur - inv) / inv * 100); }

/**
 * Get CSS class for positive/negative values
 * @param {number} n - Number to check
 * @returns {string} 'pos' for positive, 'neg' for negative
 */
function cls(n) { return n >= 0 ? 'pos' : 'neg'; }

/**
 * Format date string to readable format
 * @param {string} s - Date string or ISO date
 * @returns {string} Formatted date (e.g., "1 Jan 2025")
 */
function fmtDate(s) { if (!s) return '—'; const d = new Date(s); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }

/**
 * Format month and year to readable format
 * @param {number} m - Month (1-12)
 * @param {number} y - Year
 * @returns {string} Formatted month/year (e.g., "January 2025")
 */
function monthYear(m, y) { const d = new Date(y, m - 1); return d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }); }

/**
 * Clamp value between min and max
 * @param {number} v - Value to clamp
 * @param {number} mn - Minimum
 * @param {number} mx - Maximum
 * @returns {number} Clamped value
 */
function clamp(v, mn, mx) { return Math.min(Math.max(v, mn), mx); }

/**
 * Parse money from form fields (removes commas, currency symbols, spaces)
 * @param {string} str - String to parse (e.g., "£1,234.56")
 * @returns {number} Parsed number or NaN if invalid
 */
function parseMoney(str) {
  if (str == null || str === '') return NaN;
  const cleaned = String(str).replace(/[£$,\s]/g, '').replace(/(?!^)-/g, '');
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : NaN;
}

/**
 * Format money input while typing (adds thousand separators)
 * Called on input event for money fields
 * @param {HTMLInputElement} input - Input element to format
 */
function formatMoney(input) {
  const isNegative = input.value.trim().startsWith('-');
  const raw = input.value.replace(/[^0-9.]/g, '');
  const parts = raw.split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  input.value = (isNegative ? '-' : '') + parts.slice(0, 2).join('.');
}

// ── UI Helper Functions ─────────────────────────────

/**
 * Show toast notification message
 * @param {string} msg - Message to display
 */
let _toastTimer = null;
let _toastFadeTimer = null;
function toast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  clearTimeout(_toastTimer);
  clearTimeout(_toastFadeTimer);
  el.textContent = msg;
  el.classList.remove('is-fading');
  el.classList.add('show');
  _toastTimer = setTimeout(() => {
    el.classList.add('is-fading');
    _toastFadeTimer = setTimeout(() => {
      el.classList.remove('show', 'is-fading');
      el.textContent = '';
    }, 250);
  }, 3000);
}

/**
 * Open a standard modal overlay by ID.
 * Kept alongside closeModal so page actions share one reliable controller.
 * @param {string} id - Modal element ID
 * @returns {boolean} Whether the modal was found and opened.
 */
function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return false;
  // These overlays are authored inside animated .page elements. Moving them
  // to body prevents the page transform from becoming their fixed-position
  // containing block, so the backdrop covers the complete application.
  if (id === 'goalAddFormBox' || id === 'goalQuickAddModal' || id === 'billQuickAddModal' || id === 'addHoldingModal' || id === 'editModal' || id === 'personalAssetModal' || id === 'freelanceInvoiceModal') {
    if (modal.parentElement !== document.body) document.body.appendChild(modal);
  }
  modal.classList.remove('hidden');
  const firstField = modal.querySelector('input:not([type="hidden"]), select, textarea');
  if (firstField) {
    const focus = () => firstField.focus({ preventScroll: true });
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(focus);
    else focus();
  }
  return true;
}

/**
 * Close modal and reset editing state.
 * @param {string} id - Modal element ID
 */
function closeModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.classList.add('hidden');
  editingId = null;
  editingDebtIdx = null;
  editingSalaryIdx = null;
  editingBillIdx = null;
}

// Confirm dialog callback storage
let _confirmCallback = null;

/**
 * Show confirmation dialog
 * @param {Object} options - Dialog options
 * @param {string} options.title - Dialog title
 * @param {string} options.message - Dialog message
 * @param {string} options.confirmText - Confirm button text
 * @param {boolean} options.danger - Show as dangerous action (red button)
 * @param {Function} options.onConfirm - Callback when confirmed
 */
function showConfirm({ title = 'Confirm', message = '', confirmText = 'Confirm', danger = false, onConfirm }) {
  const overlay = document.getElementById('confirmModal');
  const titleEl = document.getElementById('confirmModalTitle');
  const messageEl = document.getElementById('confirmModalMessage');
  const confirmBtn = document.getElementById('confirmModalConfirm');
  if (!overlay || !titleEl || !messageEl || !confirmBtn) return;

  titleEl.textContent = title;
  messageEl.textContent = message;
  confirmBtn.textContent = confirmText;
  confirmBtn.className = danger ? 'btn btn-danger' : 'btn btn-primary';
  _confirmCallback = typeof onConfirm === 'function' ? onConfirm : null;
  overlay.classList.remove('hidden');
}

/**
 * Close confirmation dialog without action
 */
function closeConfirmModal() {
  const overlay = document.getElementById('confirmModal');
  if (overlay) overlay.classList.add('hidden');
  _confirmCallback = null;
}

/**
 * Execute confirm dialog callback
 */
function confirmModalAction() {
  const cb = _confirmCallback;
  closeConfirmModal();
  if (cb) cb();
}


let _privacyObserver=null;
function applyPrivacyMask(root=document){
  if(!document.body.classList.contains('hidden-vals')||!root)return;
  const selector='.val,.stat-val,.stat-sub,.hm-val,.card-price,.card-change-row,.range-bar-wrap,.week52-row,.investment-chart-value,.rented-home-history-row strong,.rented-home-stat-value,[data-sensitive="true"],td,dd,output,span,div';
  const nodes=[];if(root.nodeType===1&&root.matches(selector))nodes.push(root);if(root.querySelectorAll)nodes.push(...root.querySelectorAll(selector));
  const numericValue=/(?:[£$€]\s*[-+]?\d[\d,]*(?:\.\d+)?|[-+]?\d[\d,]*(?:\.\d+)?\s*%|^\s*[-+]?\d[\d,]*(?:\.\d+)?\s*$)/;
  nodes.forEach(el=>{if(el.closest('input,textarea,select,button,.nav-item,.user-info,.page-header'))return;
    const known=el.matches('.val,.stat-val,.stat-sub,.hm-val,.card-price,.card-change-row,.range-bar-wrap,.week52-row,.investment-chart-value,.rented-home-history-row strong,.rented-home-stat-value,[data-sensitive="true"]');
    if(known||(el.children.length===0&&numericValue.test((el.textContent||'').trim())))el.setAttribute('data-sensitive','true');});
}
function initPrivacyMasking(){
  applyPrivacyMask();if(_privacyObserver||!document.body||typeof MutationObserver==='undefined')return;
  _privacyObserver=new MutationObserver(records=>{if(!document.body.classList.contains('hidden-vals'))return;
    records.forEach(record=>{if(record.target?.nodeType===1)applyPrivacyMask(record.target);record.addedNodes.forEach(node=>{if(node.nodeType===1)applyPrivacyMask(node);});});});
  _privacyObserver.observe(document.body,{childList:true,subtree:true,characterData:true});
}

/**
 * Toggle visibility of sensitive values (hide/show)
 * Adds/removes 'hidden-vals' class from body
 */
function toggleHide() {
  const isHidden = document.body.classList.toggle('hidden-vals');
  const icon = document.getElementById('eyeBtn').querySelector('span');
  icon.textContent = isHidden ? 'visibility_off' : 'visibility';
  document.getElementById('eyeBtn')?.setAttribute('aria-pressed', String(isHidden));
  S.settings.privacyMode = isHidden;
  if (isHidden) applyPrivacyMask();
  save();
}

// ── Search Helper Functions ─────────────────────────────

/**
 * Clear search input and trigger input event
 * @param {string} inputId - Input element ID
 */
function clearSearch(inputId) {
  const input = document.getElementById(inputId);
  if (input) {
    input.value = '';
    input.dispatchEvent(new Event('input'));
    input.focus();
  }
}

/**
 * Toggle search clear button visibility
 * Shows clear button when input has value, hides when empty
 * @param {string} inputId - Input element ID
 */
function toggleSearchClear(inputId) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const wrapper = input.closest('.search-wrapper');
  if (!wrapper) return;
  const clearBtn = wrapper.querySelector('.search-clear');
  if (!clearBtn) return;
  clearBtn.style.display = input.value ? 'block' : 'none';
}


// v2 non-breaking cloud sync hook
if (typeof save === 'function') {
  const _origSave = save;
  window.save = function () {
    _origSave.apply(this, arguments);
    if (window.vaultSync && typeof S !== 'undefined') {
      window.vaultSync.scheduleSave(S);
    }
  };
}
