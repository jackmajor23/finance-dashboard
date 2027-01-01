// ── Accounts & ISA ───────────────────────────────────
// JS: ACCOUNTS & ISA
// ═══════════════════════════════════════════════════
let accountsFormOpen = false;
let currentAccountsPersonIdx = 0;

function isIsaType(type) {
  return !!ISA_INFO[type];
}

function snapshotHoldingAccountReferences(accountId) {
  const id = String(accountId ?? '');
  return (S.holdings || []).filter(holding => Array.isArray(holding.linkedAccountIds)
    && holding.linkedAccountIds.some(linkedId => String(linkedId) === id))
    .map(holding => ({ holding, linkedAccountIds: [...holding.linkedAccountIds] }));
}

function removeHoldingAccountReferences(accountId) {
  const id = String(accountId ?? '');
  (S.holdings || []).forEach(holding => {
    if (Array.isArray(holding.linkedAccountIds)) {
      holding.linkedAccountIds = holding.linkedAccountIds.filter(linkedId => String(linkedId) !== id);
    }
  });
}

function restoreHoldingAccountReferences(snapshot) {
  (snapshot || []).forEach(item => {
    if (!(S.holdings || []).includes(item.holding)) return;
    item.holding.linkedAccountIds = [...item.linkedAccountIds];
  });
}

function snapshotGoalAccountReferences() {
  return (S.goals || []).map(goal => ({
    goal,
    linkedAccountId: goal.linkedAccountId,
    fundingAllocations: Array.isArray(goal.fundingAllocations) ? goal.fundingAllocations.map(item => ({ ...item })) : goal.fundingAllocations
  }));
}

function restoreGoalAccountReferences(snapshot) {
  (snapshot || []).forEach(item => {
    if (!(S.goals || []).includes(item.goal)) return;
    item.goal.linkedAccountId = item.linkedAccountId;
    if (item.fundingAllocations === undefined) delete item.goal.fundingAllocations;
    else item.goal.fundingAllocations = Array.isArray(item.fundingAllocations) ? item.fundingAllocations.map(value => ({ ...value })) : item.fundingAllocations;
  });
}

function remapGoalAccountReferences(action, fromIndex, toIndex = -1) {
  const mapIndex = value => {
    const index = Number(value);
    if (!Number.isInteger(index) || index < 0) return null;
    if (action === 'delete') return index === fromIndex ? null : index > fromIndex ? index - 1 : index;
    if (action === 'move') {
      if (index === fromIndex) return toIndex;
      if (fromIndex < toIndex && index > fromIndex && index <= toIndex) return index - 1;
      if (fromIndex > toIndex && index >= toIndex && index < fromIndex) return index + 1;
    }
    return index;
  };
  (S.goals || []).forEach(goal => {
    if (Array.isArray(goal.fundingAllocations)) {
      goal.fundingAllocations = goal.fundingAllocations
        .map(item => ({ ...item, accountId: mapIndex(item.accountId) }))
        .filter(item => item.accountId !== null);
    }
    if (goal.linkedAccountId != null) goal.linkedAccountId = mapIndex(goal.linkedAccountId);
    if (goal.linkedAccountId == null && goal.fundingAllocations?.length) {
      goal.linkedAccountId = goal.fundingAllocations[0].accountId;
    }
  });
}

function isValidAccountInterestRate(rate) {
  const value = Number(rate);
  return Number.isFinite(value) && value >= 0;
}

function isValidAccountBalance(type, balance, overdraft, maxCreditLimit = 0) {
  const amount = Number(balance), limit = Number(overdraft || 0), creditLimit = Number(maxCreditLimit || 0);
  if (!Number.isFinite(amount) || !Number.isFinite(limit) || limit < 0 || !Number.isFinite(creditLimit) || creditLimit < 0) return false;
  if (amount < 0 && ['current', 'savings', 'joint'].includes(type)) return limit > 0 && Math.abs(amount) <= limit;
  // Credit-card balances are stored as the amount owed (positive); a negative
  // value represents an overpayment/credit and remains valid.
  if (type === 'credit-card' && amount > 0 && creditLimit > 0) return amount <= creditLimit;
  return true;
}

function exceedsIsaContributionLimits(accounts, options = {}) {
  const list = Array.isArray(accounts) ? accounts : [];
  const type = options.type;
  const person = Number(options.person || 0);
  const excludeIndex = Number.isInteger(options.excludeIndex) ? options.excludeIndex : -1;
  const contribution = Number(options.contrib ?? 0);
  if (!isIsaType(type) || type === 'help-to-buy-isa') return false;
  if (!Number.isFinite(contribution) || contribution < 0) return true;
  const year = currentAccountTaxYear();
  const currentYearContribution = account => (!account.contribTaxYear || account.contribTaxYear === year)
    ? Math.max(0, Number(account.contrib) || 0) : 0;
  const matching = list.filter((account, index) => index !== excludeIndex
    && Number(account.person || 0) === person);
  if (type === 'junior-isa') {
    const used = matching.filter(account => account.type === 'junior-isa').reduce((sum, account) => sum + currentYearContribution(account), 0);
    return used + contribution > 9000;
  }
  if (type === 'lifetime-isa') {
    const wrapperUsed = matching.filter(account => account.type === 'lifetime-isa').reduce((sum, account) => sum + currentYearContribution(account), 0);
    if (wrapperUsed + contribution > 4000) return true;
  }
  const adultTypes = ['stocks-isa', 'cash-isa', 'innovative-isa', 'lifetime-isa'];
  if (adultTypes.includes(type)) {
    const sharedUsed = matching.filter(account => adultTypes.includes(account.type)).reduce((sum, account) => sum + currentYearContribution(account), 0);
    if (sharedUsed + contribution > 20000) return true;
  }
  return false;
}

function exceedsHelpToBuyContributionLimits(accounts, options = {}) {
  const list = Array.isArray(accounts) ? accounts : [];
  const person = Number(options.person || 0);
  const excludeIndex = Number.isInteger(options.excludeIndex) ? options.excludeIndex : -1;
  const contrib = Number(options.contrib ?? 0);
  const lifetime = Number(options.lifetime ?? 0);
  if (!Number.isFinite(contrib) || !Number.isFinite(lifetime) || contrib < 0 || lifetime < 0) return true;
  const year = currentAccountTaxYear();
  const existing = list.filter((account, index) => index !== excludeIndex
    && account?.type === 'help-to-buy-isa'
    && Number(account.person || 0) === person);
  const annualUsed = existing.reduce((sum, account) => sum
    + (!account.contribTaxYear || account.contribTaxYear === year ? Math.max(0, Number(account.contrib) || 0) : 0), 0);
  const lifetimeUsed = existing.reduce((sum, account) => sum
    + Math.max(0, Number(account.lifetimeContrib) || 0)
    + (!account.contribTaxYear || account.contribTaxYear === year ? Math.max(0, Number(account.contrib) || 0) : 0), 0);
  return annualUsed + contrib > 2400 || lifetimeUsed + lifetime + contrib > 12000;
}

function currentAccountTaxYear(date = new Date()) { const year = date.getFullYear(); const start = date >= new Date(year, 3, 6) ? year : year - 1; return `${start}-${start + 1}`; }
function ensureAccountTaxYear(account, date = new Date()) {
  const year = currentAccountTaxYear(date);
  if (!account.contributionHistory || typeof account.contributionHistory !== 'object') account.contributionHistory = {};
  if (!account.contribTaxYear) { account.contribTaxYear = year; return false; }
  if (account.contribTaxYear === year) return false;
  const previous = Math.max(0, Number(account.contrib || 0));
  if (previous) { account.contributionHistory[account.contribTaxYear] = previous; if (account.type === 'help-to-buy-isa') account.lifetimeContrib = Number(account.lifetimeContrib || 0) + previous; }
  account.contrib = 0; account.contribTaxYear = year; return true;
}
function _safeAccountCardColor(value, fallback) {
  const color = String(value ?? '');
  return /^#[0-9a-f]{6}$/i.test(color) ? color : fallback;
}
function openEditAccount(index) {
  const a = S.accounts[index]; if (!a) return; const wrap = document.getElementById('editAccountForm'); if (!wrap) return;
  const safe = v => String(v ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\"/g,'&quot;').replace(/'/g,'&#39;');
  const types = [...new Set([...Object.keys(ACC_COL).filter(t => t !== 'premium-bonds-acc'), 'other'])].map(t => `<option value="${t}" ${a.type === t ? 'selected' : ''}>${ISA_INFO[t]?.name || t.replace(/-/g,' ')}</option>`).join('');
  const isSyncedPremiumBonds = a.type === 'premium-bonds-acc' && a.isSynced;
  const isInvestmentAccount = Object.prototype.hasOwnProperty.call(a, 'investmentCashBalance') || a.type === 'stocks-isa';
  const displayedBalance = isInvestmentAccount && typeof investmentAccountTotalValue === 'function' ? investmentAccountTotalValue(a) : Number(a.balance || 0);
  wrap.innerHTML = `<input type="hidden" id="ea-index" value="${index}"><div class="form-grid wide"><div class="ff"><label for="ea-name">Account name</label><input id="ea-name" name="accountName" value="${escHtml(a.name)}" ${isSyncedPremiumBonds ? 'readonly' : ''}></div><div class="ff"><label for="ea-type">Type</label><select id="ea-type" name="accountType" ${isSyncedPremiumBonds ? 'disabled' : ''}>${types}${isSyncedPremiumBonds ? '<option value="premium-bonds-acc" selected>Premium Bonds (synced)</option>' : ''}</select></div><div class="ff"><label for="ea-provider">Provider</label><input id="ea-provider" name="accountProvider" value="${safe(a.provider)}" ${isSyncedPremiumBonds ? 'readonly' : ''}></div><div class="ff"><label for="ea-person">Owner</label><select id="ea-person" name="accountOwner" ${isSyncedPremiumBonds ? 'disabled' : ''}>${S.settings.personNames.map((n,i)=>`<option value="${i}" ${Number(a.person||0)===i?'selected':''} >${escHtml(n)}</option>`).join('')}</select></div><div class="ff money-field"><label for="ea-balance">Balance</label><input id="ea-balance" name="accountBalance" value="${displayedBalance.toLocaleString('en-GB')}" oninput="formatMoney(this)" ${isSyncedPremiumBonds || isInvestmentAccount ? 'readonly' : ''}><span class="currency">£</span></div>${(isSyncedPremiumBonds || a.type === 'stocks-isa') ? '' : `<div class="ff money-field"><label for="ea-contrib">Contribution this tax year</label><input id="ea-contrib" name="accountContribution" value="${Number(a.contrib||0).toLocaleString('en-GB')}" oninput="formatMoney(this)"><span class="currency">£</span></div><div class="ff money-field"><label for="ea-lifetime">Lifetime contributions paid in before this tax year</label><input id="ea-lifetime" name="accountLifetimeContribution" value="${Number(a.lifetimeContrib||0).toLocaleString('en-GB')}" oninput="formatMoney(this)"><span class="currency">£</span></div><div class="ff money-field"><label for="ea-overdraft">Overdraft limit</label><input id="ea-overdraft" name="accountOverdraft" value="${Number(a.overdraft||0).toLocaleString('en-GB')}" oninput="formatMoney(this)"><span class="currency">£</span></div><div class="ff money-field"><label for="ea-credit-limit">Credit limit</label><input id="ea-credit-limit" name="accountCreditLimit" value="${Number(a.maxCreditLimit||0).toLocaleString('en-GB')}" oninput="formatMoney(this)"><span class="currency">£</span></div><div class="ff"><label for="ea-interest">Interest rate</label><input id="ea-interest" name="accountInterestRate" type="number" min="0" step="0.01" value="${Number(a.interestRate||0)}"></div>`}<div class="ff"><label for="ea-colour">Card gradient colour 1</label><input id="ea-colour" name="accountCardColour" type="color" value="${_safeAccountCardColor(a.cardColor, '#000000')}"></div><div class="ff"><label for="ea-colour-2">Card gradient colour 2</label><input id="ea-colour-2" name="accountCardColour2" type="color" value="${_safeAccountCardColor(a.cardColor2, '#b9d7c5')}"></div></div>${isSyncedPremiumBonds ? '<p class="account-sync-note">This account is linked to Premium Bonds. Its balance updates automatically from your Premium Bonds holding.</p>' : ''}`;
  const remove = document.getElementById('editAccountRemove');
  if (remove) { remove.classList.toggle('hidden', !!isSyncedPremiumBonds); remove.dataset.accountIndex = String(index); }
  const saveButton = document.getElementById('editAccountSave');
  if (saveButton) { saveButton.classList.remove('hidden'); saveButton.textContent = isSyncedPremiumBonds ? 'Save colours' : 'Save changes'; }
  document.getElementById('editAccountModal')?.classList.remove('hidden');
}
function quickUpdateAccountBalance(index) {
  const account = S.accounts[index];
  if (!account || (account.type === 'premium-bonds-acc' && account.isSynced) || (typeof investmentAccountTotalValue === 'function' && Object.prototype.hasOwnProperty.call(account, 'investmentCashBalance'))) return;
  editingAccountBalanceIndex = index;
  renderAccounts();
  document.getElementById('accountBalanceEdit-' + index)?.focus();
}
function saveQuickAccountBalance(index) {
  const account = S.accounts[index], input = document.getElementById('accountBalanceEdit-' + index);
  if (!account || !input || !input.value.trim() || !Number.isFinite(Number(input.value))) {
    if (input && account) input.value = Number(account.balance || 0);
    editingAccountBalanceIndex = -1; renderAccounts(); toast('Enter a valid account balance.'); return;
  }
  const balance = Number(input.value);
  if (!isValidAccountBalance(account.type, balance, account.overdraft, account.maxCreditLimit)) {
    input.value = Number(account.balance || 0);
    editingAccountBalanceIndex = -1; renderAccounts(); toast('A negative balance must be covered by the account overdraft limit.'); return;
  }
  if (balance === Number(account.balance || 0)) { editingAccountBalanceIndex = -1; renderAccounts(); return; }
  if (Object.prototype.hasOwnProperty.call(account, 'investmentCashBalance')) { toast('Investment account values are calculated from cash and linked holdings. Record activity in Investments instead.'); editingAccountBalanceIndex = -1; renderAccounts(); return; }
  account.balance = balance; account.lastUpdated = new Date().toISOString();
  editingAccountBalanceIndex = -1;
  save(); renderAccounts();
}
function cancelQuickAccountBalance() { editingAccountBalanceIndex = -1; renderAccounts(); }

function accountLifetimeContributions(account) {
  const recorded = Math.max(0, Number(account?.lifetimeContrib) || 0);
  const history = account?.contributionHistory && typeof account.contributionHistory === 'object'
    ? Object.values(account.contributionHistory).reduce((sum, value) => sum + Math.max(0, Number(value) || 0), 0) : 0;
  return (recorded > 0 ? recorded : history) + Math.max(0, Number(account?.contrib) || 0);
}
function accountIsaAllowanceGroup(type) {
  if (type === 'help-to-buy-isa') return 'help-to-buy';
  if (type === 'lifetime-isa') return 'lifetime';
  if (type === 'junior-isa') return 'junior';
  if (['stocks-isa', 'cash-isa', 'innovative-isa'].includes(type)) return 'adult';
  return 'non-isa';
}

function hasAccountContributionHistory(account) {
  const history = account?.contributionHistory && typeof account.contributionHistory === 'object'
    ? Object.values(account.contributionHistory)
    : [];
  return Number(account?.contrib || 0) > 0
    || Number(account?.lifetimeContrib || 0) > 0
    || history.some(value => Number(value) > 0);
}

function canChangeAccountTypeWithContributionHistory(account, nextType) {
  if (!account || account.type === nextType) return true;
  return !hasAccountContributionHistory(account)
    || accountIsaAllowanceGroup(account.type) === accountIsaAllowanceGroup(nextType);
}

function canChangeAccountOwnerWithContributionHistory(account, nextPerson) {
  if (!account || Number(account.person || 0) === Number(nextPerson || 0)) return true;
  return !hasAccountContributionHistory(account);
}


function saveEditAccount() {
  const i = Number(document.getElementById('ea-index')?.value), a = S.accounts[i]; if (!a) return;
  const isSyncedPremiumBonds = a.type === 'premium-bonds-acc' && a.isSynced;
  if (isSyncedPremiumBonds) {
    a.cardColor = document.getElementById('ea-colour')?.value || a.cardColor || '#153c2b';
    a.cardColor2 = document.getElementById('ea-colour-2')?.value || a.cardColor2 || '#1b6041';
    save(); document.getElementById('editAccountModal')?.classList.add('hidden'); renderAccounts(); toast('Premium Bonds card colours updated'); return;
  }
  const type = document.getElementById('ea-type').value;
  const isStocksIsa = a.type === 'stocks-isa' || type === 'stocks-isa';
  const contrib = isStocksIsa ? (Number(a.contrib) || 0) : (parseMoney(document.getElementById('ea-contrib')?.value)||0);
  const lifetime = isStocksIsa ? (Number(a.lifetimeContrib) || 0) : (parseMoney(document.getElementById('ea-lifetime')?.value)||0);
  if (!canChangeAccountTypeWithContributionHistory(a, type)) { toast('This account has ISA contribution history. Keep it in the same ISA allowance category or create a separate account so past contributions are preserved.'); return; }
  if (!document.getElementById('ea-name').value.trim()) { toast('Enter an account name.'); return; }
  const person = Number(document.getElementById('ea-person').value);
  if (!canChangeAccountOwnerWithContributionHistory(a, person)) { toast('This account has ISA contribution history assigned to its current owner. Create a separate account for the new owner so previous contributions stay with the original person.'); return; }
  const balance = (Object.prototype.hasOwnProperty.call(a, 'investmentCashBalance') || isStocksIsa) && typeof investmentAccountTotalValue === 'function' ? investmentAccountTotalValue(a) : (parseMoney(document.getElementById('ea-balance')?.value) || 0);
  const interestRate = Number(document.getElementById('ea-interest')?.value || 0);
  if (!isValidAccountInterestRate(interestRate)) { toast('Enter a valid non-negative interest rate.'); return; }
  const overdraft = parseMoney(document.getElementById('ea-overdraft')?.value) || 0;
  const maxCreditLimit = parseMoney(document.getElementById('ea-credit-limit')?.value) || 0;
  if (!isValidAccountBalance(type, balance, overdraft, maxCreditLimit)) { toast(type === 'credit-card' ? 'The outstanding balance cannot exceed the credit limit.' : 'A negative balance must be covered by the account overdraft limit.'); return; }
  if (contrib < 0 || lifetime < 0 || (type === 'help-to-buy-isa' && exceedsHelpToBuyContributionLimits(S.accounts, { excludeIndex: i, person, contrib, lifetime })) || (type !== 'help-to-buy-isa' && exceedsIsaContributionLimits(S.accounts, { excludeIndex: i, person, type, contrib }))) { toast('Check this owner’s ISA annual and wrapper contribution limits.'); return; }
  Object.assign(a,{name:document.getElementById('ea-name').value.trim(),type,provider:document.getElementById('ea-provider').value.trim(),person,balance,contrib:isIsaType(type)?contrib:0,contribTaxYear:currentAccountTaxYear(),lifetimeContrib:['help-to-buy-isa','stocks-isa'].includes(type)?lifetime:0,overdraft,maxCreditLimit,interestRate,cardColor:document.getElementById('ea-colour').value,cardColor2:document.getElementById('ea-colour-2').value,lastUpdated:new Date().toISOString()});
  save(); document.getElementById('editAccountModal')?.classList.add('hidden'); renderAccounts(); toast('Account updated');
}

function toggleAccountsForm(force) {
  accountsFormOpen = typeof force === 'boolean' ? force : !accountsFormOpen;
  updateAccountsFormVisibility();
  if (accountsFormOpen) {
    document.getElementById('accountsFormBox')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.getElementById('accName')?.focus({ preventScroll: true });
  }
}

function updateAccountsFormVisibility() {
  const box = document.getElementById('accountsFormBox');
  const btn = document.getElementById('accountsAddToggle');
  if (box) box.classList.toggle('hidden', !accountsFormOpen);
  if (btn) {
    btn.textContent = accountsFormOpen ? 'Cancel' : '+ Add account';
    btn.classList.toggle('is-open', accountsFormOpen);
    btn.setAttribute('aria-expanded', accountsFormOpen ? 'true' : 'false');
  }
  updateAccountContribVisibility();
}

function updateAccountContribVisibility() {
  const type = document.getElementById('accType')?.value || '';
  const field = document.getElementById('accContribField');
  const input = document.getElementById('accContrib');
  const isStocksIsa = type === 'stocks-isa';
  const balanceField = document.getElementById('accBalance')?.closest('.ff');
  if (balanceField) balanceField.style.display = isStocksIsa ? 'none' : '';
  const show = isIsaType(type) && !isStocksIsa;
  if (field) field.style.display = show ? '' : 'none';
  if (!show && input) input.value = '';
  const lifetimeField = document.getElementById('accLifetimeContribField');
  const lifetimeInput = document.getElementById('accLifetimeContrib');
  const showLifetime = type === 'help-to-buy-isa';
  if (lifetimeField) lifetimeField.style.display = showLifetime ? '' : 'none';
  if (!showLifetime && lifetimeInput) lifetimeInput.value = '';

  // Show overdraft field for accounts where a negative balance can be deliberate.
  const overdraftField = document.getElementById('accOverdraftField');
  const overdraftInput = document.getElementById('accOverdraft');
  const showOverdraft = ['current', 'savings', 'joint'].includes(type);
  if (overdraftField) overdraftField.style.display = showOverdraft ? '' : 'none';
  if (!showOverdraft && overdraftInput) overdraftInput.value = '';

  const creditField = document.getElementById('accCreditLimitField');
  const creditInput = document.getElementById('accCreditLimit');
  const showCredit = type === 'credit-card';
  if (creditField) creditField.style.display = showCredit ? '' : 'none';
  if (!showCredit && creditInput) creditInput.value = '';
}

// Format last updated timestamp
function formatLastUpdated(isoString) {
  if (!isoString) return 'never';
  const d = new Date(isoString);
  const now = new Date();
  const diff = now - d;
  const mins = Math.floor(diff / 60000);
  const hrs = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (mins < 1) return 'just now';
  if (mins < 60) return mins === 1 ? '1 min ago' : `${mins} mins ago`;
  if (hrs < 24) return hrs === 1 ? '1 hr ago' : `${hrs} hrs ago`;
  if (days < 7) return days === 1 ? 'yesterday' : `${days} days ago`;
  return d.toLocaleDateString('en-GB', { month: 'short', day: 'numeric' });
}


function syncPremiumBondsToAccount() {
  // Check if premium bonds exist and should be synced as an account
  const pbAmount = Math.max(0, Number(S.premiumBonds?.amount) || 0);
  let pbAccount = S.accounts.find(a => a.type === 'premium-bonds-acc');
  const now = new Date().toISOString();
  if (!pbAccount) {
    pbAccount = { id: 'premium-bonds-linked-account', name: 'Premium Bonds', type: 'premium-bonds-acc', provider: 'NS&I', balance: pbAmount, contrib: 0, person: 0, lastUpdated: now, isSynced: true };
    S.accounts.push(pbAccount); save(); return;
  }
  const changed = Number(pbAccount.balance || 0) !== pbAmount || !pbAccount.isSynced;
  Object.assign(pbAccount, { name: 'Premium Bonds', provider: 'NS&I', balance: pbAmount, isSynced: true });
  if (changed) { pbAccount.lastUpdated = now; save(); }
}

function syncAccountToPremiumBonds(accountIndex) {
  const account = S.accounts[accountIndex];
  if (account?.type === 'premium-bonds-acc' && account.isSynced && typeof renderPremiumBonds === 'function') renderPremiumBonds();
}

function renderAccounts() {
  updateAccountsFormVisibility();

  // Render person tabs
  const tabsEl = document.getElementById('accountsPersonTabs');
  const allPeople = [...S.settings.personNames];
  if (allPeople.length > 1) allPeople.push('Household');

  if (tabsEl) {
    if (allPeople.length > 1) {
      tabsEl.innerHTML = allPeople.map((p, i) => {
        const isHousehold = i === allPeople.length - 1;
        return `<button class="person-btn ${currentAccountsPersonIdx === i ? 'active' : ''}" onclick="switchAccountsPerson(${i})">${isHousehold ? '📊 ' + escHtml(p) : escHtml(p)}</button>`;
      }).join('');
    } else {
      tabsEl.innerHTML = '';
      currentAccountsPersonIdx = 0;
    }
  }

  // Populate owner dropdown
  const ownerSelect = document.getElementById('accOwner');
  if (ownerSelect) {
    ownerSelect.innerHTML = S.settings.personNames.map((p, i) => `<option value="${i}">${escHtml(p)}</option>`).join('');
    ownerSelect.value = currentAccountsPersonIdx;
  }

  let changedTaxYear = false; S.accounts.forEach(a => { if (ensureAccountTaxYear(a)) changedTaxYear = true; }); if (changedTaxYear) save();
  // Sync premium bonds to account
  syncPremiumBondsToAccount();

  // ISA tracker: use each person's date of birth to show only age-relevant wrappers.
  const el = document.getElementById('isaTracker');
  const householdView = currentAccountsPersonIdx >= S.settings.personNames.length;
  const dobList = Array.isArray(S.settings.personDob) ? S.settings.personDob : [];
  const residencyList = Array.isArray(S.settings.personUkResident) ? S.settings.personUkResident : [];
  const ageFor = index => {
    const dob = dobList[index];
    if (!dob) return null;
    const birth = new Date(dob + 'T00:00:00');
    if (Number.isNaN(birth.getTime())) return null;
    const now = new Date();
    return now.getFullYear() - birth.getFullYear() - (now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate()) ? 1 : 0);
  };
  const renderPersonIsa = index => {
    const age = ageFor(index);
    const personAccounts = S.accounts.filter(a => Number(a.person || 0) === index);
    const existingTypes = [...new Set(personAccounts.filter(a => isIsaType(a.type)).map(a => a.type))];
    const adultIsaKeys = ['stocks-isa', 'cash-isa', 'innovative-isa', 'lifetime-isa'];
    const adultSharedUsed = personAccounts.filter(a => adultIsaKeys.includes(a.type)).reduce((sum, account) => sum + Number(account.contrib || 0), 0);
    const ukResident = residencyList[index];
    let types = existingTypes;
    if (age !== null && ukResident === true) {
      if (age < 16) types = ['junior-isa', ...existingTypes.filter(t => t === 'junior-isa')];
      else if (age < 18) types = ['junior-isa', 'cash-isa', ...existingTypes.filter(t => t === 'junior-isa' || t === 'cash-isa')];
      else {
        types = ['stocks-isa', 'cash-isa', 'innovative-isa'];
        if (age <= 39 || existingTypes.includes('lifetime-isa')) types.push('lifetime-isa');
      }
    }
    // Help to Buy ISAs are closed to new applicants, but existing accounts
    // must remain visible regardless of the holder's age/residency profile.
    if (existingTypes.includes('help-to-buy-isa')) types.push('help-to-buy-isa');
    types = [...new Set(types)];
    return `
      <section class="isa-person-group">
        ${householdView ? `<h4>${escHtml(S.settings.personNames[index])}</h4>` : ''}
        ${age === null ? '<p class="isa-profile-hint">Add this person’s date of birth and confirm UK tax residency in Settings → Manage people to personalise eligible ISA types. Existing ISA accounts remain visible until then.</p>' : ukResident !== true ? '<p class="isa-profile-hint">This profile is not marked as UK tax resident, so only existing ISA wrappers are shown.</p>' : ''}
        ${types.length ? types.map(key => {
          const info = ISA_INFO[key];
          const matching = personAccounts.filter(a => a.type === key);
          const used = matching.reduce((sum, account) => sum + Number(account.contrib || 0), 0);
          const wrapperLimit = key === 'lifetime-isa' ? 4000 : info.limit;
          const helpToBuyLifetimeUsed = key === 'help-to-buy-isa'
            ? matching.reduce((sum, account) => sum + accountLifetimeContributions(account), 0) : 0;
          const helpToBuyPriorLifetime = Math.max(0, helpToBuyLifetimeUsed - used);
          const recordedHelpToBuyContributions = helpToBuyLifetimeUsed;
          const helpToBuyBalance = key === 'help-to-buy-isa' ? matching.reduce((sum, account) => sum + Math.max(0, Number(account.balance || 0)), 0) : 0;
          const helpToBuyCapReached = key === 'help-to-buy-isa' && helpToBuyLifetimeUsed >= 12000;
          const helpToBuyLifetimePercentage = Math.min(100, helpToBuyLifetimeUsed / 12000 * 100);
          const sharedAdultRemaining = Math.max(0, 20000 - adultSharedUsed);
          const limit = key === 'lifetime-isa' && age !== null && age >= 50 ? 0
            : key === 'help-to-buy-isa' ? (helpToBuyCapReached ? 0 : Math.min(2400, Math.max(0, 12000 - helpToBuyPriorLifetime)))
            : adultIsaKeys.includes(key) ? Math.min(wrapperLimit, sharedAdultRemaining + used) : wrapperLimit;
          const remaining = key === 'help-to-buy-isa' ? (helpToBuyCapReached ? 0 : Math.max(0, Math.min(2400 - used, 12000 - helpToBuyLifetimeUsed)))
            : limit ? Math.max(0, Math.min(wrapperLimit - used, adultIsaKeys.includes(key) ? sharedAdultRemaining : wrapperLimit - used)) : 0;
          const percentage = wrapperLimit ? Math.min(used / wrapperLimit * 100, 100) : 0;
          const allowanceNote = ['stocks-isa', 'cash-isa', 'innovative-isa'].includes(key)
            ? `Shared adult ISA allowance: ${fmt(sharedAdultRemaining)} remaining across adult ISA types`
            : key === 'lifetime-isa' ? `£4,000 yearly LISA cap; ${fmt(sharedAdultRemaining)} remains of the shared adult allowance`
            : key === 'junior-isa' ? '£9,000 yearly Junior ISA limit'
            : key === 'help-to-buy-isa' ? (helpToBuyCapReached ? '£12,000 qualifying savings cap reached. Further savings do not increase the maximum Help to Buy bonus.' : `£200 monthly maximum (£2,400 per tax year); qualifying savings target capped at £12,000. ${fmt(Math.max(0, 12000 - helpToBuyLifetimeUsed))} qualifying room remains.`)
            : key === 'cash-isa' && age !== null && age < 18 ? 'Cash ISA available from age 16; Junior ISA remains available until 18'
            : 'Existing ISA wrapper';
          return `<div class="isa-card">
            <div class="text-xs text-muted font-semibold" style="text-transform:uppercase;letter-spacing:.08em;margin-bottom:4px;">Eligible ISA type</div>
            <div class="isa-name">${info.name}</div>
            <div class="isa-desc">${info.desc}</div>
            ${key === 'help-to-buy-isa' && helpToBuyCapReached ? `<div class="prog-outer"><div class="prog-fill" style="width:${helpToBuyLifetimePercentage.toFixed(1)}%;background:${info.color};"></div></div><div class="isa-stats"><span class="val">Lifetime qualifying savings</span><strong class="val">${fmt(helpToBuyLifetimeUsed)} · £12,000 reached</strong></div><p class="isa-allowance-note">${allowanceNote}</p>` : `<div class="prog-outer"><div class="prog-fill" style="width:${percentage.toFixed(1)}%;background:${info.color};"></div></div><div class="isa-stats"><span class="val">${fmt(used)} ${key === 'help-to-buy-isa' ? 'contributed this tax year' : 'contributed'}</span><strong class="val">${limit ? fmt(remaining) + ' left' : 'No further contributions'}</strong></div><p class="isa-allowance-note">${allowanceNote}</p>`}
            ${key === 'help-to-buy-isa' ? `<details class="isa-detail-disclosure"><summary>Account details · Balance ${fmt(helpToBuyBalance)}</summary>${helpToBuyCapReached ? `<p class="isa-allowance-note">The qualifying savings cap is reached. Your full account balance remains recorded; interest and growth do not create additional bonus entitlement above the scheme maximum.</p>` : `<p class="isa-allowance-note">Lifetime contributions recorded: <strong>${fmt(helpToBuyLifetimeUsed)}</strong> of £12,000. Annual contribution allowance remaining: <strong>${fmt(Math.max(0, 2400 - used))}</strong>.</p>`}` : ''}
            ${matching.length ? `<div class="isa-linked-accounts"><div class="isa-linked-heading">Linked account${matching.length === 1 ? '' : 's'}</div>${matching.map(account => `<div class="isa-linked-account"><span class="isa-linked-name">${escHtml(account.name || info.name)}</span><span class="isa-linked-balance">Balance ${fmt(Number(account.balance || 0))}</span></div>`).join('')}${key === 'help-to-buy-isa' ? `<div class="isa-linked-total">Combined account balance: <strong>${fmt(helpToBuyBalance)}</strong></div>` : ''}</div>` : '<div class="text-sm text-muted2">No linked account added yet</div>'}
            ${key === 'help-to-buy-isa' && helpToBuyBalance >= 12000 && helpToBuyLifetimeUsed < 12000 ? '<p class="isa-allowance-note isa-contribution-warning">Your account balance is at least £12,000, but the lifetime contribution tracker is below the limit. Balance can include interest or growth, so it is not treated as contributions paid in. Edit the account and enter previous contributions to reconcile the lifetime total.</p>' : ''}
${key === 'help-to-buy-isa' ? '</details>' : ''}          </div>`;
        }).join('') : '<div class="isa-empty-hint">No ISA types are currently shown. Add a date of birth in Settings to determine eligibility.</div>'}
      </section>`;
  };
  if (el) {
    const indices = householdView ? S.settings.personNames.map((_, index) => index) : [Math.max(0, currentAccountsPersonIdx)];
    el.innerHTML = indices.map(renderPersonIsa).join('');
  }

  // Accounts grid with drag-and-drop reordering
  const grid = document.getElementById('accountsGrid');
  const visibleAccounts = S.accounts.map((account, index) => ({ account, index })).filter(({account}) => !/pension|sipp/i.test(String(account.type || '')));
  if (!visibleAccounts.length) { grid.innerHTML = `<div class="empty" style="grid-column:1/-1"><div class="ei">◳</div><p>No accounts yet. Use the add account button above.</p></div>`; return; }

  grid.innerHTML = visibleAccounts.map(({account:a,index:i}) => {
    const info = ISA_INFO[a.type];
    const contrib = a.contrib || 0, limit = info ? info.limit : null;
    const pf = limit ? Math.min((contrib / limit) * 100, 100) : null;
    const htbOwnerAccounts = a.type === 'help-to-buy-isa' ? S.accounts.filter(account => account.type === 'help-to-buy-isa' && Number(account.person || 0) === Number(a.person || 0)) : [];
    const htbOwnerBalance = htbOwnerAccounts.reduce((sum, account) => sum + Math.max(0, Number(account.balance) || 0), 0);
    const htbOwnerContributions = htbOwnerAccounts.reduce((sum, account) => sum + Math.max(0, Number(account.lifetimeContrib) || 0) + Math.max(0, Number(account.contrib) || 0), 0);
    const htbCapReached = a.type === 'help-to-buy-isa' && (htbOwnerBalance >= 12000 || htbOwnerContributions >= 12000);
    const col = ACC_COL[a.type] || 'var(--muted2)';
    const isCreditCard = a.type === 'credit-card';
    const isInvestmentAccount = (typeof isIsaType === 'function' && isIsaType(a.type)) || ['investment','brokerage','trading','stocks'].includes(String(a.type || '').toLowerCase());
    const displayedBalance = isInvestmentAccount && typeof investmentAccountTotalValue === 'function' ? investmentAccountTotalValue(a) : Number(a.balance || 0);
    const overdraft = Number(a.overdraft || 0);
    const maxCreditLimit = Number(a.maxCreditLimit || 0);
    const interestRate = Number(a.interestRate || 0);
    const isOverdrawn = !isCreditCard && displayedBalance < 0;
    const exceedsOverdraft = isOverdrawn && Math.abs(displayedBalance) > overdraft;
    const balanceClass = isCreditCard || isOverdrawn ? 'neg' : displayedBalance > 0 ? 'pos' : '';
    const lastUpdatedText = formatLastUpdated(a.lastUpdated);
    const colour1 = _safeAccountCardColor(a.cardColor, '#153c2b');
    const colour2 = _safeAccountCardColor(a.cardColor2, '#1b6041');
    const isSyncedPremiumBonds = a.type === 'premium-bonds-acc' && a.isSynced;
    return `<div class="acc-card premium-account-card" style="--account-card-color-1:${colour1};--account-card-color-2:${colour2};background:linear-gradient(135deg,${colour1} 0%,${colour2} 100%);" data-acc-index="${i}" ondragover="dragOverAccount(event)" ondrop="dropAccount(event)">
      <div class="acc-top"><div class="account-card-title"><div class="acc-name">${escHtml(a.name)}</div><div class="acc-type-lbl">${escHtml(a.provider || '')} · ${escHtml(String(a.type || '').replace(/-/g, ' '))}${isSyncedPremiumBonds ? ' · synced' : ''}</div></div><div class="account-card-actions"><button type="button" class="drag-handle account-drag-handle" draggable="true" aria-label="Drag to reorder account" title="Drag to reorder" ondragstart="dragStartAccount(event)" ondragend="dragEndAccount(event)">⠿</button><button type="button" class="account-settings-trigger" onclick="openEditAccount(${i})" aria-label="Edit account settings" title="Edit account settings">⚙</button></div></div>
      ${editingAccountBalanceIndex === i ? `<div class="account-balance-inline"><input class="account-balance-inline-input" id="accountBalanceEdit-${i}" type="number" step="0.01" value="${displayedBalance}" aria-label="Current balance in pounds" onblur="saveQuickAccountBalance(${i})" onkeydown="if(event.key==='Enter'){event.preventDefault();this.blur();}if(event.key==='Escape'){event.preventDefault();cancelQuickAccountBalance();}"></div>` : `<div class="account-balance-inline"><div class="acc-bal val ${balanceClass}">${isCreditCard && displayedBalance > 0 ? '-' : ''}${displayedBalance < 0 ? '-' : ''}${fmt(Math.abs(displayedBalance))}</div>${a.type === 'premium-bonds-acc' && a.isSynced || isInvestmentAccount ? '' : `<button type="button" class="account-balance-edit-trigger" aria-label="Edit balance" title="Edit balance" onclick="quickUpdateAccountBalance(${i})">✎</button>`}</div>`}
      <div class="text-xs" style="color:var(--muted3);margin-top:6px;">Last updated: <em>${lastUpdatedText}</em></div>
      ${interestRate ? `<div class="text-xs val" style="margin-top:4px;">Interest rate: ${interestRate.toFixed(2)}%</div>` : ''}
      ${overdraft > 0 ? `<div class="text-xs" style="margin-top:4px;">Overdraft limit: <span class="val">${fmt(overdraft)}</span>${exceedsOverdraft ? ' · exceeded' : ''}</div>` : ''}
      ${isCreditCard && maxCreditLimit > 0 ? `<div class="text-xs" style="margin-top:4px;">Credit limit: <span class="val">${fmt(maxCreditLimit)}</span> · <span class="val">${fmt(Math.max(0, maxCreditLimit - Math.abs(a.balance || 0)))}</span> available</div>` : ''}
      ${htbCapReached ? `<div class="text-sm text-muted" style="margin-top:8px;">Help to Buy qualifying savings cap reached</div><div class="text-sm val" style="margin-top:4px;">Combined balance: ${fmt(htbOwnerBalance)}</div>` : info ? `<div class="text-sm text-muted" style="margin-top:8px;">Contributed this tax year: <span class="val">${fmt(contrib)}</span></div><div class="acc-bar"><div class="acc-bar-fill" style="width:${pf.toFixed(1)}%;"></div></div><div class="acc-bar-lbl"><span class="val">${fmt(contrib)} used</span><span><span class="val">${fmt(Math.max(0,limit - contrib))}</span> left of <span class="val">${fmt(limit)}</span></span></div>` : `<div class="text-sm text-muted" style="margin-top:8px;">${isCreditCard ? 'Outstanding balance' : 'Account balance'}</div>`}
    </div>`;
  }).join('');
}

let draggedAccountIndex = -1;
let editingAccountBalanceIndex = -1;

function dragStartAccount(e) {
  const card = e.target.closest('[data-acc-index]');
  if (!card) { e.preventDefault(); return; }
  draggedAccountIndex = Number.parseInt(card.dataset.accIndex, 10);
  card.classList.add('is-dragging');
  card.setAttribute('aria-grabbed', 'true');
  try { e.dataTransfer.setDragImage(card, Math.min(32, card.offsetWidth / 2), 24); } catch (_) {}
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', String(draggedAccountIndex));
}

function dragOverAccount(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  const card = e.target.closest('.acc-card');
  document.querySelectorAll('#page-accounts .acc-card').forEach(item => item.classList.remove('drop-target','drop-before','drop-after'));
  if (!card || Number(card.dataset.accIndex) === draggedAccountIndex) return;
  const rect = card.getBoundingClientRect();
  const withinRow = e.clientY >= rect.top && e.clientY <= rect.bottom;
  const after = withinRow ? e.clientX > rect.left + rect.width / 2 : e.clientY > rect.top + rect.height / 2;
  card.classList.add('drop-target', after ? 'drop-after' : 'drop-before');
}

function dropAccount(e) {
  e.preventDefault();
  const targetCard = e.target.closest('.acc-card');
  if (!targetCard || draggedAccountIndex < 0) return;
  const targetIndex = Number.parseInt(targetCard.dataset.accIndex, 10);
  const after = targetCard.classList.contains('drop-after');
  if (draggedAccountIndex !== targetIndex) {
    const account = S.accounts[draggedAccountIndex];
    S.accounts.splice(draggedAccountIndex, 1);
    const adjustedTarget = targetIndex - (draggedAccountIndex < targetIndex ? 1 : 0);
    const insertionIndex = adjustedTarget + (after ? 1 : 0);
    S.accounts.splice(Math.max(0, Math.min(insertionIndex, S.accounts.length)), 0, account);
    remapGoalAccountReferences('move', draggedAccountIndex, insertionIndex);
    save();
    renderAccounts();
  }
}

function dragEndAccount(e) {
  document.querySelectorAll('.acc-card').forEach(card => { card.classList.remove('is-dragging', 'drop-target', 'drop-before', 'drop-after'); card.removeAttribute('aria-grabbed'); });
  draggedAccountIndex = -1;
}

function toggleEditBalance(i) {
  const display = document.querySelector(`#accBalInput${i}`).style.display;
  if (display === 'none') {
    document.querySelector(`#accBalInput${i}`).style.display = 'flex';
    document.querySelector(`#accBalValue${i}`).focus();
    document.querySelector(`#accBalValue${i}`).select();
  } else {
    document.querySelector(`#accBalInput${i}`).style.display = 'none';
  }
}

function saveBalance(i) {
  const input = document.getElementById(`accBalValue${i}`);
  const newBalance = parseMoney(input.value) || 0;
  const account = S.accounts[i];
  if (!isValidAccountBalance(account.type, newBalance, account.overdraft, account.maxCreditLimit)) {
    toast(account.type === 'credit-card' ? 'The outstanding balance cannot exceed the credit limit.' : 'Negative balance needs an active overdraft limit.');
    return;
  }
  if (newBalance !== S.accounts[i].balance) {
    S.accounts[i].balance = newBalance;
    S.accounts[i].lastUpdated = new Date().toISOString();
    // Sync to premium bonds if this is a synced premium bonds account
    syncAccountToPremiumBonds(i);
    save();
    toast('Balance updated');
  }
  toggleEditBalance(i);
  renderAccounts();
}

function addAccount() {
  const name = (document.getElementById('accName').value || '').trim();
  const type = document.getElementById('accType').value;
  const provider = (document.getElementById('accProvider').value || '').trim();
  const isStocksIsa = type === 'stocks-isa';
  const balance = isStocksIsa ? 0 : (parseMoney(document.getElementById('accBalance').value) || 0);
  const contrib = isStocksIsa ? 0 : (parseMoney(document.getElementById('accContrib').value) || 0);
  const overdraft = parseMoney(document.getElementById('accOverdraft').value) || 0;
  const lifetimeContrib = parseMoney(document.getElementById('accLifetimeContrib')?.value) || 0;
  const cardColor = document.getElementById('accCardColor')?.value || '#e8f1eb';
  const cardColor2 = document.getElementById('accCardColor2')?.value || '#b9d7c5';
  const maxCreditLimit = parseMoney(document.getElementById('accCreditLimit').value) || 0;
  const interestRate = Number(document.getElementById('accInterestRate').value || 0);
  const owner = parseInt(document.getElementById('accOwner').value) || 0;
  if (!name) { window.setFormFieldError?.('accName', 'Enter an account name.'); toast('Please complete the highlighted field.'); return; }
  if (!isValidAccountInterestRate(interestRate)) { toast('Enter a valid non-negative interest rate.'); document.getElementById('accInterestRate')?.focus(); return; }
  if (isIsaType(type) && contrib < 0) { toast('ISA contributions cannot be negative.'); document.getElementById('accContrib')?.focus(); return; }
  if (type !== 'help-to-buy-isa' && exceedsIsaContributionLimits(S.accounts, { person: owner, type, contrib })) { toast('This contribution would exceed the ISA allowance for this owner in the current tax year.'); document.getElementById('accContrib')?.focus(); return; }
  if (type === 'help-to-buy-isa' && exceedsHelpToBuyContributionLimits(S.accounts, { person: owner, contrib, lifetime: lifetimeContrib })) {
    toast('Help to Buy ISA annual or lifetime contribution limit exceeded. The scheme also limits deposits to £200 per month.');
    document.getElementById('accContrib')?.focus(); return;
  }
  if (!isValidAccountBalance(type, balance, overdraft, maxCreditLimit)) {
    toast(type === 'credit-card' ? 'The outstanding balance cannot exceed the credit limit.' : 'Set an overdraft limit that covers the negative balance.');
    return;
  }
  S.accounts.push({ id: `account-${Date.now()}-${Math.random().toString(36).slice(2,7)}`, name, type, provider, balance, contrib: isIsaType(type) ? contrib : 0, contribTaxYear: currentAccountTaxYear(), contributionHistory: {}, lifetimeContrib: ['help-to-buy-isa', 'stocks-isa'].includes(type) ? lifetimeContrib : 0, cardColor, cardColor2, overdraft, maxCreditLimit, interestRate, person: owner, lastUpdated: new Date().toISOString() });
  save(); toast(`Added ${name}`);
  ['accName', 'accProvider', 'accBalance', 'accContrib', 'accLifetimeContrib', 'accOverdraft', 'accCreditLimit', 'accInterestRate'].forEach(id => { const field = document.getElementById(id); if (field) field.value = ''; });
  const colourInput = document.getElementById('accCardColor'); if (colourInput) colourInput.value = '#e8f1eb';
  const colourInput2 = document.getElementById('accCardColor2'); if (colourInput2) colourInput2.value = '#b9d7c5';
  accountsFormOpen = false;
  updateAccountsFormVisibility();
  renderAccounts();
}

function updateAccountCardColor(i, colour) {
  const account = S.accounts[i];
  if (!account || !/^#[0-9a-f]{6}$/i.test(colour)) return;
  account.cardColor = colour;
  save();
  const card = document.querySelector(`.acc-card[data-acc-index="${i}"]`);
  if (card) card.style.setProperty('--account-card-color', colour);
  toast('Card colour updated');
}

function deleteAccount(i) {
  const account = S.accounts[i];
  if (!account || (account.type === 'premium-bonds-acc' && account.isSynced)) return;
  const goalLinkSnapshot = snapshotGoalAccountReferences();
  const holdingLinkSnapshot = snapshotHoldingAccountReferences(account.id);
  const deleted = S.accounts.splice(i, 1)[0];
  remapGoalAccountReferences('delete', i);
  removeHoldingAccountReferences(account.id);
  document.getElementById('editAccountModal')?.classList.add('hidden');
  window._lastDeletedAccount = { item: deleted, index: i, goalLinkSnapshot, holdingLinkSnapshot };
  updateUndoButton('accountsUndoBtn', window._lastDeletedAccount);
  save();
  renderAccounts();
  toast('Removed');
}

function undoLastAccountDelete() {
  if (!window._lastDeletedAccount) return;
  const { item, index, goalLinkSnapshot, holdingLinkSnapshot } = window._lastDeletedAccount;
  S.accounts.splice(index, 0, item);
  restoreGoalAccountReferences(goalLinkSnapshot);
  restoreHoldingAccountReferences(holdingLinkSnapshot);
  window._lastDeletedAccount = null;
  updateUndoButton('accountsUndoBtn', null);
  save();
  renderAccounts();
  toast('Restored');
}

function switchAccountsPerson(idx) {
  currentAccountsPersonIdx = idx;
  const ownerSelect = document.getElementById('accOwner');
  if (ownerSelect) {
    ownerSelect.value = idx;
  }
  renderAccounts();
}
