const DEFAULT_GRADIENT = { start: '#153c2b', end: '#1b6041' };
function validGradientColour(v) { return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v); }
function applyDashboardGradient() {
  const start=validGradientColour(S.settings.gradientStart)?S.settings.gradientStart:DEFAULT_GRADIENT.start;
  const end=validGradientColour(S.settings.gradientEnd)?S.settings.gradientEnd:DEFAULT_GRADIENT.end;
  const enabled=S.settings.gradientEnabled!==false;
  document.documentElement.style.setProperty('--gradient-start',start);
  document.documentElement.style.setProperty('--gradient-end',end);
  document.body.classList.toggle('gradient-enabled',enabled);
  document.body.classList.toggle('card-gradients-enabled',S.settings.cardGradientsEnabled === true);
  const preview=document.getElementById('dashboardGradientPreview');
  if(preview) preview.style.background=enabled?`linear-gradient(120deg,${start},${end})`:'var(--surface3)';
}
function previewCardGradientStyle() {
  S.settings.cardGradientsEnabled = document.getElementById('setCardGradientsEnabled')?.checked === true;
  document.body.classList.toggle('card-gradients-enabled', S.settings.cardGradientsEnabled);
}
function previewDashboardGradient() {
  S.settings.gradientEnabled=document.getElementById('setGradientEnabled')?.checked??true;
  S.settings.gradientStart=document.getElementById('setGradientStart')?.value||DEFAULT_GRADIENT.start;
  S.settings.gradientEnd=document.getElementById('setGradientEnd')?.value||DEFAULT_GRADIENT.end;
  applyDashboardGradient();
}
function resetDashboardGradient() {
  S.settings.gradientEnabled=true;S.settings.gradientStart=DEFAULT_GRADIENT.start;S.settings.gradientEnd=DEFAULT_GRADIENT.end;
  renderSettings();save();toast('Gradient reset');
}

// ── Settings, sample data & clear ───────────────────
// JS: SETTINGS
// ═══════════════════════════════════════════════════
function saveSettings() {
  S.settings.name = (document.getElementById('setName').value || '').trim();
  S.settings.title = (document.getElementById('setTitle').value || '').trim() || 'My Wealth';
  S.settings.currency = (document.getElementById('setCurrency').value || '£').trim();
  S.settings.country = document.getElementById('setCountry')?.value || 'england';
  S.settings.gradientEnabled = document.getElementById('setGradientEnabled')?.checked ?? true;
  S.settings.gradientStart = document.getElementById('setGradientStart')?.value || DEFAULT_GRADIENT.start;
  S.settings.gradientEnd = document.getElementById('setGradientEnd')?.value || DEFAULT_GRADIENT.end;
  S.settings.cardGradientsEnabled = document.getElementById('setCardGradientsEnabled')?.checked === true;
  applyDashboardGradient();
  normalizePeopleAndLinks();
  save();
  renderSettings();
  refreshPeopleDependentViews({ skipSettings: true });
  toast('Settings saved');
}

function renderSettings() {
  const sn = document.getElementById('setName');
  const st = document.getElementById('setTitle');
  const sc = document.getElementById('setCurrency');
  if (sn) sn.value = S.settings.name || '';
  if (st) st.value = S.settings.title || '';
  if (sc) sc.value = S.settings.currency || '£';
  const country = document.getElementById('setCountry');
  if (country) country.value = S.settings.country || 'england';
  const gradientEnabled=document.getElementById('setGradientEnabled'), gradientStart=document.getElementById('setGradientStart'), gradientEnd=document.getElementById('setGradientEnd');
  if(gradientEnabled) gradientEnabled.checked=S.settings.gradientEnabled!==false;
  if(gradientStart) gradientStart.value=validGradientColour(S.settings.gradientStart)?S.settings.gradientStart:DEFAULT_GRADIENT.start;
  if(gradientEnd) gradientEnd.value=validGradientColour(S.settings.gradientEnd)?S.settings.gradientEnd:DEFAULT_GRADIENT.end;
  const cardGradientsEnabled=document.getElementById('setCardGradientsEnabled');
  if(cardGradientsEnabled) cardGradientsEnabled.checked=S.settings.cardGradientsEnabled===true;
  applyDashboardGradient();
  normalizePeopleAndLinks();
  renderPersonManagement();
  renderFeatureRequests();
}

function hasRealPeople() {
  if (!S.settings.personNames || !S.settings.personNames.length) return false;
  // Check if all people are still default "Person X" names
  return S.settings.personNames.some(name => !name.startsWith('Person '));
}

function showDemoIndicator(containerId) {
  if (hasRealPeople()) {
    const indicator = document.querySelector('.demo-indicator');
    if (indicator) indicator.remove();
    return;
  }

  const container = document.getElementById(containerId);
  if (!container) return;

  // Remove existing indicator
  const existing = container.querySelector('.demo-indicator');
  if (existing) existing.remove();

  // Add new indicator
  const indicator = document.createElement('div');
  indicator.className = 'demo-indicator';
  indicator.style.cssText = 'background:var(--amber);color:var(--surface1);padding:12px;border-radius:var(--radius-sm);margin-bottom:16px;font-size:13px;';
  indicator.innerHTML = `
    <strong>📋 Demo Mode:</strong> You haven't added any people yet. 
    <a href="#" onclick="nav('settings'); return false;" style="color:inherit;text-decoration:underline;font-weight:600;">Go to Settings</a> to add people.
  `;
  container.insertBefore(indicator, container.firstChild);
}

function clearAll() {
  if (!confirm('Clear all data? This cannot be undone.')) return;
  localStorage.removeItem(SK);
  location.reload();
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]));
}

function nextPersonName() {
  const names = new Set((S.settings.personNames || []).map(name => String(name).toLowerCase()));
  let i = (S.settings.personNames || []).length + 1;
  while (names.has(`person ${i}`)) i++;
  return `Person ${i}`;
}

function setPersonViewIndex(idx) {
  if (typeof currentPersonIdx !== 'undefined') currentPersonIdx = idx;
  if (typeof currentDebtPersonIdx !== 'undefined') currentDebtPersonIdx = idx;
  if (typeof currentPropPersonIdx !== 'undefined') currentPropPersonIdx = idx;
}

function shiftPersonViewIndexesAfterRemoval(removedIdx) {
  const shift = idx => {
    if (idx === removedIdx) return 0;
    return idx > removedIdx ? idx - 1 : idx;
  };
  if (typeof currentPersonIdx !== 'undefined') currentPersonIdx = shift(currentPersonIdx);
  if (typeof currentDebtPersonIdx !== 'undefined') currentDebtPersonIdx = shift(currentDebtPersonIdx);
  if (typeof currentPropPersonIdx !== 'undefined') currentPropPersonIdx = shift(currentPropPersonIdx);
}

function refreshPeopleDependentViews(opts = {}) {
  if (!opts.skipSettings) renderPersonManagement();
  if (typeof renderSalary === 'function') renderSalary();
  if (typeof populateDebtForm === 'function') populateDebtForm();
  if (typeof renderDebts === 'function') renderDebts();
  if (typeof renderProperties === 'function') renderProperties();
  if (typeof renderTransactions === 'function') renderTransactions();
  if (typeof renderTax === 'function') renderTax();
  if (typeof renderOverview === 'function') renderOverview();
}

// Render person management cards
function renderPersonManagement() {
  const pmEl = document.getElementById('personManagement');
  if (!pmEl) return;

  normalizePeopleAndLinks();
  if (!Array.isArray(S.settings.personDob)) S.settings.personDob = [];
  if (!Array.isArray(S.settings.personUkResident)) S.settings.personUkResident = [];

  pmEl.innerHTML = S.settings.personNames.map((p, i) => {
    const salaryCount = (S.salaries || []).filter(s => (s.person || 0) === i).length;
    const debtCount = (S.debts || []).filter(d => !d.shared && (d.person || 0) === i).length;
    const propCount = (S.properties || []).filter(prop => (prop.person || 0) === i).length;
    const isActive = typeof currentPersonIdx !== 'undefined' && currentPersonIdx === i;
    return `
    <div class="acc-card person-mgmt-card ${isActive ? 'active' : ''}" onclick="selectManagedPerson(${i})">
      <div class="acc-top">
        <div class="person-name-slot" onclick="toggleEditPersonName(${i}); event.stopPropagation();">
          <div class="person-name-edit" id="personNameDisplay${i}">
            <span class="person-name-label">${escapeHtml(p || 'Unnamed')}</span>
            <span class="text-sm text-muted2">✎</span>
          </div>
          <div class="person-name-input" id="personNameInput${i}" style="display:none;" onclick="event.stopPropagation();">
            <input type="text" id="personNameValue${i}" value="${escapeHtml(p || '')}" placeholder="Name"
              onkeydown="if(event.key==='Enter'){event.preventDefault();savePersonName(${i});}if(event.key==='Escape'){event.preventDefault();toggleEditPersonName(${i});}"/>
            <button type="button" class="icon-btn" onclick="savePersonName(${i}); event.stopPropagation();" style="color:var(--green);">✓</button>
            <button type="button" class="icon-btn" onclick="toggleEditPersonName(${i}); event.stopPropagation();" style="color:var(--muted2);">✕</button>
          </div>
        </div>
        ${S.settings.personNames.length > 1 ? `<button type="button" class="icon-btn del" id="personDeleteBtn${i}" onclick="removePerson(${i}); event.stopPropagation();">✕</button>` : ''}
      </div>
      <div class="text-sm text-muted" style="margin-top:2px;">
        ${salaryCount} salary · ${debtCount} debt · ${propCount} propert${propCount === 1 ? 'y' : 'ies'}
      </div>
      <div class="person-isa-profile" onclick="event.stopPropagation();">
        <label for="personDob${i}">Date of birth <span class="text-muted2">(used to tailor ISA options)</span></label>
        <div class="person-isa-profile-row">
          <input type="date" id="personDob${i}" value="${escapeHtml(S.settings.personDob[i] || '')}" max="${new Date().toISOString().slice(0,10)}" aria-label="${escapeHtml(p)} date of birth" />
          <select id="personUkResident${i}" aria-label="${escapeHtml(p)} UK tax residency"><option value="">Residency not set</option><option value="yes" ${S.settings.personUkResident[i] === true ? 'selected' : ''}>UK tax resident</option><option value="no" ${S.settings.personUkResident[i] === false ? 'selected' : ''}>Not UK tax resident</option></select>
          <button type="button" class="btn btn-secondary btn-sm" onclick="savePersonDOB(${i})">Save</button>
        </div>
      </div>
    </div>
  `;
  }).join('');
}

function savePersonDOB(i) {
  const input = document.getElementById(`personDob${i}`);
  const dob = input?.value || '';
  if (dob && (Number.isNaN(new Date(dob).getTime()) || dob > new Date().toISOString().slice(0, 10))) {
    window.setFormFieldError?.(`personDob${i}`, 'Enter a valid date of birth in the past.');
    return;
  }
  if (!Array.isArray(S.settings.personDob)) S.settings.personDob = [];
  S.settings.personDob[i] = dob;
  if (!Array.isArray(S.settings.personUkResident)) S.settings.personUkResident = [];
  const residency = document.getElementById(`personUkResident${i}`)?.value || '';
  S.settings.personUkResident[i] = residency === '' ? null : residency === 'yes';
  save();
  if (typeof renderAccounts === 'function') renderAccounts();
  toast(dob ? 'Date of birth saved — ISA options updated' : 'Date of birth cleared');
}

function selectManagedPerson(i) {
  setPersonViewIndex(i);
  renderPersonManagement();
}

function toggleEditPersonName(i) {
  const display = document.getElementById(`personNameDisplay${i}`);
  const inputWrap = document.getElementById(`personNameInput${i}`);
  const input = document.getElementById(`personNameValue${i}`);
  if (!display || !inputWrap) return;

  const deleteBtn = document.getElementById(`personDeleteBtn${i}`);
  const opening = inputWrap.style.display === 'none';
  if (opening) {
    inputWrap.style.display = 'flex';
    display.style.display = 'none';
    if (deleteBtn) deleteBtn.style.display = 'none';
    if (input) {
      input.value = S.settings.personNames[i] || '';
      input.focus();
      input.select();
    }
  } else {
    inputWrap.style.display = 'none';
    display.style.display = 'flex';
    if (deleteBtn) deleteBtn.style.display = '';
  }
}

function savePersonName(i) {
  const input = document.getElementById(`personNameValue${i}`);
  const name = (input.value || '').trim();
  const current = S.settings.personNames[i] || '';

  if (!name) { toast('Please enter a name.'); return; }

  const exists = S.settings.personNames
    .some((person, idx) => idx !== i && person.toLowerCase() === name.toLowerCase());
  if (exists) { toast('That person already exists.'); return; }

  if (name !== current) {
    S.settings.personNames[i] = name;
    normalizePeopleAndLinks();
    save();
    refreshPeopleDependentViews();
    toast('Person updated');
  }
  toggleEditPersonName(i);
  renderPersonManagement();
}

function editPersonName(i) {
  const current = S.settings.personNames[i] || '';
  const next = prompt('Person name', current);
  if (next === null) return;

  const name = next.trim() || current;
  const exists = S.settings.personNames
    .some((person, idx) => idx !== i && person.toLowerCase() === name.toLowerCase());
  if (exists) { toast('That person already exists.'); return; }

  S.settings.personNames[i] = name;
  normalizePeopleAndLinks();
  save();
  refreshPeopleDependentViews();
  toast('Person updated');
}

function addNewPerson() {
  normalizePeopleAndLinks();
  const fallback = nextPersonName();
  const input = document.getElementById('newPersonName');
  const entered = input ? input.value : '';
  const name = entered.trim() || fallback;
  const exists = S.settings.personNames
    .some(person => person.toLowerCase() === name.toLowerCase());
  if (exists) { toast('That person already exists.'); return; }

  S.settings.personNames.push(name);
  const newIdx = S.settings.personNames.length - 1;
  setPersonViewIndex(newIdx);
  normalizePeopleAndLinks();
  save();
  if (input) input.value = '';
  refreshPeopleDependentViews();
  toast(`${name} added`);
}

function removePerson(i) {
  if ((S.settings.personNames || []).length <= 1) return;

  const removedName = S.settings.personNames[i] || 'Person';
  showConfirm({
    title: 'Remove person?',
    message: `Remove ${removedName}? Their linked salaries, debts, and properties will be removed from your dashboard.`,
    confirmText: 'Remove person',
    danger: true,
    onConfirm: () => {
      S.settings.personNames.splice(i, 1);
      if (Array.isArray(S.settings.personDob)) S.settings.personDob.splice(i, 1);
      if (Array.isArray(S.settings.personUkResident)) S.settings.personUkResident.splice(i, 1);
      removePersonLinkedData(i);
      shiftPersonViewIndexesAfterRemoval(i);
      normalizePeopleAndLinks();
      save();
      refreshPeopleDependentViews();
      toast(`${removedName} removed`);
    }
  });
}
function addFeatureRequest() {
  if (!S.featureRequests) S.featureRequests = [];
  const title = (document.getElementById('featureTitle')?.value || '').trim();
  const priority = document.getElementById('featurePriority')?.value || 'Nice to have';
  const details = (document.getElementById('featureDetails')?.value || '').trim();
  if (!validateRequiredFields(['featureTitle'], 'Please add a feature title.')) return;
  S.featureRequests.unshift({
    id: Date.now(),
    title,
    priority,
    details,
    createdAt: new Date().toISOString(),
  });
  save();
  ['featureTitle', 'featureDetails'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  renderFeatureRequests();
  toast('Feature request saved');
}

function renderFeatureRequests() {
  const el = document.getElementById('featureRequestsList');
  if (!el) return;
  const requests = S.featureRequests || [];
  if (!requests.length) {
    el.innerHTML = '<div class="text-sm text-muted">No feature requests yet.</div>';
    return;
  }
  el.innerHTML = requests.map(req => `
    <div class="card-hover" style="cursor:default;margin-bottom:8px;">
      <div class="flex-row-between mb-8">
        <span class="font-semibold text-sm">${escapeHtml(req.title)}</span>
        <span class="pill p-other">${escapeHtml(req.priority)}</span>
      </div>
      ${req.details ? `<div class="text-sm text-muted2">${escapeHtml(req.details)}</div>` : ''}
    </div>
  `).join('');
}
// ═══════════════════════════════════════════════════
// JS: SAMPLE DATA & INIT
// ═══════════════════════════════════════════════════
function loadSample() {
  S.settings = { name: 'Jordan & Alex', title: "Jordan & Alex's Household Dashboard", currency: '£', household: true, personNames: ['Jordan', 'Alex'] };
  S.holdings = [
    { id: 1, name: 'Apple Inc.', ticker: 'AAPL', type: 'stocks', invested: 3000, current: 4200, buyPrice: '180.50', shares: '16.5', buyDate: '2024-01-15', wrapper: 'gia', notes: 'Tech growth stock' },
    { id: 2, name: 'Vanguard FTSE All-World', ticker: 'VWRL.L', type: 'isa', invested: 8000, current: 9500, buyPrice: '95.20', shares: '84', buyDate: '2023-06-01', wrapper: 'stocks-isa', notes: 'Global index fund' },
    { id: 3, name: 'Bitcoin', ticker: 'BTC-GBP', type: 'crypto', invested: 2500, current: 3200, buyPrice: '35000', shares: '0.071', buyDate: '2024-03-10', wrapper: '', notes: 'HODL strategy' },
    { id: 4, name: 'Nvidia Corp.', ticker: 'NVDA', type: 'stocks', invested: 1500, current: 2100, buyPrice: '450', shares: '3.33', buyDate: '2025-02-20', wrapper: 'gia', notes: 'AI boom play' },
    { id: 5, name: 'iShares Core FTSE 100', ticker: 'ISF.L', type: 'isa', invested: 4000, current: 4600, buyPrice: '780', shares: '5.13', buyDate: '2024-09-01', wrapper: 'stocks-isa', notes: 'UK market exposure' },
    { id: 6, name: 'Ethereum', ticker: 'ETH-GBP', type: 'crypto', invested: 1200, current: 1800, buyPrice: '2200', shares: '0.545', buyDate: '2025-01-05', wrapper: '', notes: 'DeFi potential' },
  ];
  S.closedHoldings = [
    { id: 99, name: 'Tesla Inc.', ticker: 'TSLA', type: 'stocks', invested: 1000, soldFor: 1400, buyPrice: '250', buyDate: '2023-05-01', sellPrice: '350', sellDate: '2025-11-15', notes: 'Profit taken' },
    { id: 100, name: 'Solana', ticker: 'SOL-GBP', type: 'crypto', invested: 800, soldFor: 600, buyPrice: '80', buyDate: '2024-07-01', sellPrice: '60', sellDate: '2025-12-01', notes: 'Cut losses' }
  ];
  S.accounts = [
    { name: 'Revolut Current', type: 'current', provider: 'Revolut', balance: 4500, contrib: 0 },
    { name: 'HSBC Savings', type: 'savings', provider: 'HSBC', balance: 15000, contrib: 0 },
    { name: 'Vanguard ISA', type: 'stocks-isa', provider: 'Vanguard', balance: 14500, contrib: 12000 },
    { name: 'Moneyfarm LISA', type: 'lifetime-isa', provider: 'Moneyfarm', balance: 18000, contrib: 4800 },
    { name: 'Santander HTB ISA', type: 'help-to-buy-isa', provider: 'Santander', balance: 5200, contrib: 3600 },
    { name: 'Aviva Pension', type: 'pension', provider: 'Aviva', balance: 85000, contrib: 25000 },
  ];
  S.premiumBonds = {
    amount: 15000, date: '2024-02-01', wins: [
      { amount: 25, date: '2025-01-01', month: 1, year: 2025, autoAdded: false },
      { amount: 50, date: '2025-03-01', month: 3, year: 2025, autoAdded: true },
      { amount: 100, date: '2025-07-01', month: 7, year: 2025, autoAdded: false },
      { amount: 25, date: '2025-09-01', month: 9, year: 2025, autoAdded: false },
      { amount: 50, date: '2026-01-01', month: 1, year: 2026, autoAdded: true },
    ]
  };
  S.debts = [
    { name: 'Mortgage', type: 'mortgage', total: 400000, remaining: 350000, monthly: 1800, rate: 2.5, start: '2020-05-01', end: '2050-05-01', lender: 'HSBC', notes: 'Fixed rate until 2028' },
    { name: 'Car Loan', type: 'car', total: 20000, remaining: 12000, monthly: 450, rate: 5.9, start: '2024-06-01', end: '2028-06-01', lender: 'Toyota Finance', notes: 'For new hybrid car' },
    { name: 'Credit Card', type: 'credit', total: 5000, remaining: 1200, monthly: 200, rate: 18.9, start: '2025-01-01', end: '2026-01-01', lender: 'Amex', notes: '0% for 12 months' },
  ];
  S.goals = [
    { name: 'Holiday Fund', target: 5000, saved: 3200, date: '2026-08-01', monthly: 300, emoji: '✈️' },
    { name: 'Home Improvements', target: 25000, saved: 8500, date: '2027-03-01', monthly: 500, emoji: '🏠' },
    { name: 'Investment Buffer', target: 20000, saved: 12000, date: '2026-12-01', monthly: 400, emoji: '💰' },
  ];
  S.salaries = [
    { person: 0, employer: 'TechCorp Ltd', gross: 65000, bonus: 5000, pensionPct: 5, employerPension: 3, studentLoan: 'none', startDate: '2023-04-01', ongoing: true, endDate: null, notes: 'Senior developer role' },
    { person: 1, employer: 'NHS Trust', gross: 42000, bonus: 0, pensionPct: 7, employerPension: 14, studentLoan: 'plan2', startDate: '2022-09-01', ongoing: true, endDate: null, notes: 'Healthcare professional' },
  ];
  S.watchlist = [
    { sym: 'AAPL', name: 'Apple Inc.', type: 'stock', currency: '$' },
    { sym: 'NVDA', name: 'NVIDIA', type: 'stock', currency: '$' },
    { sym: 'BTC-GBP', name: 'Bitcoin', type: 'crypto', currency: '£' },
    { sym: 'ETH-GBP', name: 'Ethereum', type: 'crypto', currency: '£' },
    { sym: 'GOOGL', name: 'Alphabet', type: 'stock', currency: '$' },
    { sym: 'MSFT', name: 'Microsoft', type: 'stock', currency: '$' },
  ];
  S.transactions = [
    { id: 1, txtype: 'buy', date: '2024-01-15', desc: 'Bought Apple Inc. (AAPL)', amount: 3000, pnl: 0, notes: '' },
    { id: 2, txtype: 'buy', date: '2023-06-01', desc: 'Bought Vanguard FTSE All-World (VWRL.L)', amount: 8000, pnl: 0, notes: '' },
    { id: 3, txtype: 'buy', date: '2024-03-10', desc: 'Bought Bitcoin (BTC-GBP)', amount: 2500, pnl: 0, notes: '' },
    { id: 4, txtype: 'sell', date: '2025-11-15', desc: 'Sold Tesla Inc. (TSLA)', amount: 1400, pnl: 400, notes: 'Profit: £400' },
    { id: 5, txtype: 'win', date: '2025-07-01', desc: 'Premium Bond prize', amount: 100, pnl: 100, notes: '£100 prize' },
    { id: 6, txtype: 'income', date: '2025-04-01', desc: 'Salary: TechCorp Ltd', amount: 65000, pnl: 0, notes: 'Person 1' },
    { id: 7, txtype: 'payment', date: '2024-06-01', desc: 'Car Loan', amount: 20000, pnl: -20000, notes: '£450/month · 5.9% APR' },
    { id: 8, txtype: 'buy', date: '2025-02-20', desc: 'Bought Nvidia Corp. (NVDA)', amount: 1500, pnl: 0, notes: '' },
    { id: 9, txtype: 'sell', date: '2025-12-01', desc: 'Sold Solana (SOL-GBP)', amount: 600, pnl: -200, notes: 'Loss: £200' },
  ];
  S.bills = [
    { id: 1, name: 'Electricity & Gas', category: 'Utilities', amount: 180, occurrence: 'monthly', paymentDay: 1, company: 'Octopus Energy', notes: 'Includes gas and electricity', emoji: '⚡' },
    { id: 2, name: 'Council Tax', category: 'Other', amount: 220, occurrence: 'monthly', paymentDay: 1, company: 'Local Council', notes: 'Band D property', emoji: '🏛️' },
    { id: 3, name: 'Water Bill', category: 'Utilities', amount: 45, occurrence: 'quarterly', paymentDay: 1, company: 'Thames Water', notes: 'Quarterly water bill', emoji: '💧' },
    { id: 4, name: 'Car Insurance', category: 'Insurance', amount: 950, occurrence: 'annually', paymentDay: 15, paymentMonth: 8, company: 'Admiral', notes: 'Fully comp, £500 excess', emoji: '🚗' },
    { id: 5, name: 'Home Insurance', category: 'Insurance', amount: 120, occurrence: 'annually', paymentDay: 1, paymentMonth: 10, company: 'Aviva', notes: 'Buildings & contents', emoji: '🏠' },
    { id: 6, name: 'Broadband', category: 'Subscriptions', amount: 35, occurrence: 'monthly', paymentDay: 1, company: 'Virgin Media', notes: '100Mbps fibre', emoji: '📡' },
  ];
  S.properties = [
    {
      person: 0,
      nickname: 'Family Home',
      address: '15 Oak Street, Bristol, BS1 2AB',
      type: 'residential',
      tenure: 'freehold',
      purchasePrice: 550000,
      depositAmount: 110000,
      purchaseDate: '2021-08-15',
      estValue: 720000,
      mortgageType: 'repayment',
      mortgageLender: 'HSBC',
      mortgageBalance: 385000,
      mortgageRate: 2.25,
      mortgageMonthly: 1650,
      mortgageEndDate: '2051-08-15',
      mortgageAccountNo: 'HSBC123456',
      leaseYears: null,
      serviceCharge: null,
      groundRent: null,
      isRented: false,
      rentalMonthly: 0,
      tenancyStart: '',
      tenancyEnd: '',
      agentFeesPct: null,
      notes: '4 bedroom detached house, garden, garage'
    },
    {
      person: 1,
      nickname: 'Investment Property',
      address: '42 High Street, Manchester, M1 3AB',
      type: 'buy-to-let',
      tenure: 'leasehold',
      purchasePrice: 280000,
      depositAmount: 56000,
      purchaseDate: '2023-11-01',
      estValue: 310000,
      mortgageType: 'interest-only',
      mortgageLender: 'Barclays',
      mortgageBalance: 196000,
      mortgageRate: 3.5,
      mortgageMonthly: 570,
      mortgageEndDate: '2053-11-01',
      mortgageAccountNo: 'BARC789012',
      leaseYears: 99,
      serviceCharge: 1800,
      groundRent: 450,
      isRented: true,
      rentalMonthly: 1400,
      tenancyStart: '2024-01-01',
      tenancyEnd: '2026-12-31',
      agentFeesPct: 8,
      notes: '2 bedroom flat, furnished, good rental yield'
    }
  ];
  S.netWorthHistory = [];
  for (let i = 60; i >= 0; i--) {
    const dt = new Date(); dt.setDate(dt.getDate() - i);
    S.netWorthHistory.push({ date: dt.toISOString().split('T')[0], value: Math.round(65000 + Math.random() * 5000 - 1000 + (60 - i) * 300) });
  }
  save(); toast('Sample 1: Household loaded! 🎉'); renderOverview();
}
