// ── Transactions ─────────────────────────────────────
// JS: TRANSACTIONS
// ═══════════════════════════════════════════════════

// ── State ────────────────────────────────────────────
// txFilter        : string  – single legacy filter kept for backward-compat
// txActiveTypes   : Set     – multi-type filter (replaces txFilter logic)
// txSort          : { col, dir } – active sort column and direction
// txDatePreset    : string  – 'all' | '7d' | '30d' | 'month' | 'custom'
// txDateFrom/To   : string  – ISO dates for custom range
// txAmountMin/Max : number|null

let txActiveTypes = new Set(['all']);   // 'all' means no type restriction
let txSort = { col: 'date', dir: 'desc' };
let txDatePreset = 'all';
let txDateFrom = '';
let txDateTo = '';
let txAmountMin = null;
let txAmountMax = null;
let txSourceFilter = 'all'; // 'all' | 'manual' | 'automatic'

// ── Core helpers ─────────────────────────────────────
function _generatedSourceKey(id, index, items = []) {
  if (id == null || String(id).trim() === '') return `legacy-${index}`;
  const key = String(id).trim();
  const duplicates = Array.isArray(items) && items.filter(item => item?.id != null && String(item.id).trim() === key).length > 1;
  return duplicates ? `${key}-duplicate-${index}` : key;
}

function _addTx({ txtype, date, desc, amount, pnl, notes, source, sourceId, accountId, shares, buyPrice }) {
  if (!Array.isArray(S.transactions)) S.transactions = [];
  let id = Date.now();
  while (S.transactions.some(tx => String(tx?.id) === String(id))) id += 1;
  S.transactions.unshift({
    id,
    txtype,
    date,
    desc,
    amount,
    pnl: pnl || 0,
    notes: notes || '',
    ...(source ? { source } : {}),
    ...(sourceId != null ? { sourceId } : {}),
    ...(accountId != null ? { accountId } : {}),
    ...(Number.isFinite(Number(shares)) && Number(shares) > 0 ? { shares: Number(shares) } : {}),
    ...(Number.isFinite(Number(buyPrice)) && Number(buyPrice) > 0 ? { buyPrice: Number(buyPrice) } : {}),
  });
}

function _parseLocalDate(value) {
  if (!value) return null;
  if (value instanceof Date) return isNaN(+value) ? null : new Date(value);
  const s = String(value);
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  const d = new Date(value);
  return isNaN(+d) ? null : d;
}

function _hasValidTransactionStartDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = _parseLocalDate(value);
  return !!parsed && _formatLocalDate(parsed) === value;
}

function _formatLocalDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function _daysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}

function _dateWithDay(year, month, day) {
  return new Date(year, month, Math.min(Math.max(1, day), _daysInMonth(year, month)));
}

function _addMonthsWithDay(date, months, day) {
  return _dateWithDay(date.getFullYear(), date.getMonth() + months, day);
}

function _transactionWindow(now = new Date()) {
  // Clamp to the target month's last day instead of letting setMonth overflow
  // (e.g. 31 January + one month becoming 3 March).
  const from = _dateWithDay(now.getFullYear() - 1, now.getMonth(), now.getDate());
  const to = _dateWithDay(now.getFullYear(), now.getMonth() + 1, now.getDate());
  return { from, to };
}

function _isValidGeneratedAmount(amount) {
  return Number.isFinite(Number(amount)) && Number(amount) > 0;
}

function _addGeneratedPayment(payments, date, amount, from, to) {
  if (date >= from && date <= to) {
    payments.push({ date: _formatLocalDate(date), amount });
  }
}

function _isLegacyAggregateTx(tx) {
  const desc = String(tx.desc || '').toLowerCase();
  const notes = String(tx.notes || '').toLowerCase();
  return (
    tx.txtype === 'income' &&
    desc.startsWith('salary:') &&
    (notes.includes('net/mo') || notes.includes('person'))
  ) || (
      tx.txtype === 'payment' &&
      desc.startsWith('debt:') &&
      (notes.includes('/month') || notes.includes('apr'))
    );
}

// ── Generate all transactions from across the site ─────
/**
 * Generate transaction records from all sources:
 * - Manual transactions (S.transactions)
 * - Bill payments (based on occurrence patterns)
 * - Salary payments (based on payDay)
 * - Debt payments (monthly)
 * - Property transactions (rent, mortgage)
 */
function _getManualTransactions() {
  const manual = [];
  (Array.isArray(S.transactions) ? S.transactions : []).forEach((tx, index) => {
    if (_isLegacyAggregateTx(tx)) return;
    // Share/holding trades are investment-ledger events, not bank-account deposits or payments.
    if (tx?.source === 'investment') return;
    manual.push({ ...tx, source: 'manual', _sourceIndex: index });
  });
  return manual;
}

function generateAllTransactions() {
  const allTxs = [];

  // 1. Manual transactions
  allTxs.push(..._getManualTransactions());

  // 2. Bill payments
  if (S.bills && S.bills.length > 0) {
    S.bills.forEach((bill, sourceIndex) => {
      const occurrence = bill.occurrence || 'monthly';
      if (occurrence === 'one-off') {
        // One-time bill
        const date = bill.paymentDate || bill.nextPaymentDate;
        if (date) {
          allTxs.push({
            id: `bill-${_generatedSourceKey(bill.id, sourceIndex, S.bills)}`,
            date: date,
            txtype: 'payment',
            desc: bill.name,
            amount: -bill.amount,
            pnl: -bill.amount,
            notes: bill.company ? `${bill.company} · One-off` : 'One-off',
            source: 'bill',
            sourceId: bill.id
          });
        }
      } else {
        // Recurring bill - generate payments for last 12 months
        const payments = generateRecurringPayments(bill, occurrence, bill.amount, bill.paymentDate || bill.startDate);
        payments.forEach(p => {
          allTxs.push({
            id: `bill-${_generatedSourceKey(bill.id, sourceIndex, S.bills)}-${p.date}`,
            date: p.date,
            txtype: 'payment',
            desc: bill.name,
            amount: -p.amount,
            pnl: -p.amount,
            notes: bill.company ? `${bill.company} · ${occurrence}` : occurrence,
            source: 'bill',
            sourceId: bill.id
          });
        });
      }
    });
  }

  // 3. Salary payments
  if (S.salaries && S.salaries.length > 0) {
    S.salaries.forEach((sal, sourceIndex) => {
      const linkedStudentPlans = (S.debts || []).filter(debt => debt.type === 'Student'
        && !debt.shared && Number(debt.person || 0) === Number(sal.person || 0))
        .map(debt => getUKStudentLoanPlan(debt, sal.studentLoan)).filter(Boolean);
      const studentLoanPlans = linkedStudentPlans.length
        ? linkedStudentPlans
        : (sal.studentLoan || 'none');
      const bonusRows = Array.isArray(sal.bonuses) ? sal.bonuses : [];
      const bonusRowsTotal = bonusRows.reduce((sum, bonus) => {
        const value = Number(bonus?.amount);
        return sum + (Number.isFinite(value) && value > 0 ? value : 0);
      }, 0);
      const bonusTotal = Math.max(bonusRowsTotal, Number(sal.bonus) || 0);
      const datedBonusGross = bonusRows.reduce((sum, bonus) => {
        const value = Number(bonus?.amount);
        return _hasValidTransactionStartDate(bonus?.date) && Number.isFinite(value) && value > 0 ? sum + value : sum;
      }, 0);
      const undatedBonusGross = Math.max(0, bonusTotal - datedBonusGross);
      const baseCalc = calcUKTax(sal.gross || 0, sal.pensionPct || 0, undatedBonusGross, studentLoanPlans);
      const fullCalc = calcUKTax(sal.gross || 0, sal.pensionPct || 0, bonusTotal, studentLoanPlans);
      const payments = generateSalaryPayments(sal, baseCalc.takeHomeMonthly);
      const personName = S.settings.personNames[sal.person || 0] || 'Person';
      payments.forEach(p => {
        allTxs.push({
          id: `salary-${_generatedSourceKey(sal.id, sourceIndex, S.salaries)}-${p.date}`,
          date: p.date,
          txtype: 'income',
          desc: `Salary: ${sal.employer || 'Employer'}`,
          amount: p.amount,
          pnl: 0,
          notes: `${personName} · Net pay`,
          source: 'salary',
          sourceId: sal.id
        });
      });
      const bonusPayments = generateSalaryBonusPayments(sal, fullCalc.takeHome - baseCalc.takeHome);
      bonusPayments.forEach(bonus => {
        allTxs.push({
          id: `salary-bonus-${_generatedSourceKey(sal.id, sourceIndex, S.salaries)}-${bonus.date}-${bonus.index}`,
          date: bonus.date,
          txtype: 'income',
          desc: `Bonus: ${sal.employer || 'Employer'}`,
          amount: bonus.amount,
          pnl: 0,
          notes: `${personName} · ${bonus.label || 'Bonus'}`,
          source: 'salary',
          sourceId: sal.id
        });
      });
    });
  }

  // 4. Debt payments
  if (S.debts && S.debts.length > 0) {
    S.debts.forEach((debt, sourceIndex) => {
      if (debt.monthly > 0) {
        const payments = generateMonthlyPayments(debt.name, debt.monthly, debt.start, debt.end);
        payments.forEach(p => {
          allTxs.push({
            id: `debt-${_generatedSourceKey(debt.id, sourceIndex, S.debts)}-${p.date}`,
            date: p.date,
            txtype: 'payment',
            desc: `Debt payment: ${debt.name}`,
            amount: -p.amount,
            pnl: -p.amount,
            notes: debt.lender ? `${debt.lender} · ${debt.rate || 0}% APR` : `${debt.rate || 0}% APR`,
            source: 'debt',
            sourceId: debt.id
          });
        });
      }
    });
  }

  // 5. Property transactions (rent and mortgage)
  if (S.properties && S.properties.length > 0) {
    S.properties.forEach((prop, sourceIndex) => {
      // Rental income (if property is rented out)
      if (prop.isRented && prop.rentalMonthly > 0 && _hasValidTransactionStartDate(prop.tenancyStart)) {
        const payments = generateMonthlyPayments(`Rent: ${prop.nickname || prop.address}`, prop.rentalMonthly, prop.tenancyStart, prop.tenancyEnd);
        payments.forEach(p => {
          allTxs.push({
            id: `property-rent-${_generatedSourceKey(prop.id, sourceIndex, S.properties)}-${p.date}`,
            date: p.date,
            txtype: 'income',
            desc: `Rental income: ${prop.nickname || prop.address}`,
            amount: p.amount,
            pnl: 0,
            notes: 'Rental income',
            source: 'property',
            sourceId: prop.id
          });
        });
      }

      // Mortgage payments
      if (prop.mortgageMonthly > 0 && prop.mortgageType !== 'none' && _hasValidTransactionStartDate(prop.purchaseDate)) {
        const payments = generateMonthlyPayments(`Mortgage: ${prop.nickname || prop.address}`, prop.mortgageMonthly, prop.purchaseDate);
        payments.forEach(p => {
          allTxs.push({
            id: `property-mortgage-${_generatedSourceKey(prop.id, sourceIndex, S.properties)}-${p.date}`,
            date: p.date,
            txtype: 'payment',
            desc: `Mortgage: ${prop.nickname || prop.address}`,
            amount: -p.amount,
            pnl: -p.amount,
            notes: prop.mortgageLender || 'Mortgage payment',
            source: 'property',
            sourceId: prop.id
          });
        });
      }
    });
  }

  // 6. Rented properties (user is renting)
  if (S.rentedProperties && S.rentedProperties.length > 0) {
    S.rentedProperties.forEach((prop, index) => {
      const payments = _hasValidTransactionStartDate(prop.tenancyStart)
        ? generateMonthlyPayments(`Rent: ${prop.nickname || prop.address}`, prop.monthlyRent, prop.tenancyStart, prop.hasTenancyEnd ? prop.tenancyEnd : null)
        : [];
      const rentSourceId = _generatedSourceKey(prop.id, index, S.rentedProperties);
      const personName = S.settings.personNames?.[Number(prop.person || 0)] || 'Person';
      payments.forEach(p => {
        allTxs.push({
          id: `rented-prop-${rentSourceId}-${p.date}`,
          date: p.date,
          txtype: 'payment',
          desc: `Rent payment: ${prop.nickname || prop.address}`,
          amount: -p.amount,
          pnl: -p.amount,
          notes: `${personName} · ${prop.landlordName ? `To: ${prop.landlordName}` : 'Rent payment'}`,
          source: 'rented-property',
          sourceId: prop.id
        });
      });
    });
  }

  // Sort all transactions by date (descending)
  allTxs.sort((a, b) => new Date(b.date) - new Date(a.date));

  return allTxs;
}

/**
 * Generate recurring payments based on occurrence pattern
 */
function generateRecurringPayments(item, occurrence, amount, startDate, now = new Date()) {
  const payments = [];
  if (!_isValidGeneratedAmount(amount)) return payments;
  amount = Number(amount);
  const { from, to: windowTo } = _transactionWindow(now);
  const billEndDate = _parseLocalDate(item.endDate);
  const to = billEndDate && billEndDate < windowTo ? billEndDate : windowTo;
  if (from > to) return payments;
  const explicitAnchor = _parseLocalDate(startDate || item.paymentDate || item.nextPaymentDate || item.startDate);
  const anchor = explicitAnchor || _parseLocalDate(item.createdDate);
  if (anchor && anchor > to) return payments;
  const day = Math.min(Math.max(1, parseInt(item.paymentDay, 10) || (anchor ? anchor.getDate() : 1)), 31);
  const firstPaymentOverride = Number(item.firstPaymentAmount);
  const hasFirstPaymentOverride = Number.isFinite(firstPaymentOverride) && firstPaymentOverride > 0;

  if (occurrence === 'weekly') {
    const parsedWeekday = parseInt(item.paymentDayOfWeek, 10);
    const target = Number.isFinite(parsedWeekday) && parsedWeekday >= 0 && parsedWeekday <= 6 ? parsedWeekday : 0;
    let currentDate = anchor ? new Date(anchor) : new Date(from);
    if (!explicitAnchor) currentDate.setDate(currentDate.getDate() + ((target - currentDate.getDay() + 7) % 7));
    let firstScheduledPayment = true;
    while (currentDate < from) { currentDate.setDate(currentDate.getDate() + 7); firstScheduledPayment = false; }
    while (currentDate <= to) {
      _addGeneratedPayment(payments, currentDate, firstScheduledPayment && hasFirstPaymentOverride ? firstPaymentOverride : amount, from, to);
      firstScheduledPayment = false;
      currentDate.setDate(currentDate.getDate() + 7);
    }
    return payments;
  }

  if (occurrence === 'fortnightly') {
    let currentDate = anchor ? new Date(anchor) : new Date(from);
    let firstScheduledPayment = true;
    while (currentDate < from) { currentDate.setDate(currentDate.getDate() + 14); firstScheduledPayment = false; }
    while (currentDate <= to) {
      _addGeneratedPayment(payments, currentDate, firstScheduledPayment && hasFirstPaymentOverride ? firstPaymentOverride : amount, from, to);
      firstScheduledPayment = false;
      currentDate.setDate(currentDate.getDate() + 14);
    }
    return payments;
  }

  if (occurrence === 'annually') {
    const month = item.paymentMonth != null ? parseInt(item.paymentMonth, 10) || 0 : (anchor ? anchor.getMonth() : from.getMonth());
    let firstScheduledPayment = true;
    const firstYear = anchor ? Math.min(anchor.getFullYear(), from.getFullYear()) : from.getFullYear();
    for (let year = firstYear; year <= to.getFullYear(); year++) {
      const paymentDate = _dateWithDay(year, month, day);
      if (anchor && paymentDate < anchor) continue;
      const paymentAmount = firstScheduledPayment && paymentDate >= from && hasFirstPaymentOverride ? firstPaymentOverride : amount;
      if (paymentDate < from) firstScheduledPayment = false;
      else firstScheduledPayment = false;
      _addGeneratedPayment(payments, paymentDate, paymentAmount, from, to);
    }
    return payments;
  }

  const stepMonths = occurrence === 'quarterly' ? 3 : 1;
  let currentDate = anchor ? _dateWithDay(anchor.getFullYear(), anchor.getMonth(), day) : _dateWithDay(from.getFullYear(), from.getMonth(), day);
  if (anchor && currentDate < anchor) currentDate = _addMonthsWithDay(currentDate, stepMonths, day);
  let firstScheduledPayment = true;
  while (currentDate < from) { currentDate = _addMonthsWithDay(currentDate, stepMonths, day); firstScheduledPayment = false; }
  while (currentDate <= to) {
    _addGeneratedPayment(payments, currentDate, firstScheduledPayment && hasFirstPaymentOverride ? firstPaymentOverride : amount, from, to);
    firstScheduledPayment = false;
    currentDate = _addMonthsWithDay(currentDate, stepMonths, day);
  }

  return payments;
}
/**
 * Generate salary payments based on payDay
 */
function generateSalaryBonusPayments(salary, netBonusAmount, now = new Date()) {
  const rows = Array.isArray(salary?.bonuses) ? salary.bonuses : [];
  const dated = rows.map((bonus, index) => ({
    index,
    date: bonus?.date,
    amount: Number(bonus?.amount),
    label: String(bonus?.label || 'Bonus')
  })).filter(bonus => _hasValidTransactionStartDate(bonus.date)
    && Number.isFinite(bonus.amount) && bonus.amount > 0);
  const grossTotal = dated.reduce((sum, bonus) => sum + bonus.amount, 0);
  const netTotal = Number(netBonusAmount);
  if (!(grossTotal > 0) || !_isValidGeneratedAmount(netTotal)) return [];
  const { from, to } = _transactionWindow(now);
  let remaining = Math.round(netTotal * 100) / 100;
  return dated.map((bonus, index) => {
    const amount = index === dated.length - 1
      ? remaining
      : Math.round(netTotal * bonus.amount / grossTotal * 100) / 100;
    remaining = Math.round((remaining - amount) * 100) / 100;
    const date = _parseLocalDate(bonus.date);
    if (date < from || date > to || amount <= 0) return null;
    return { date: _formatLocalDate(date), amount, label: bonus.label, index: bonus.index };
  }).filter(Boolean);
}

function generateSalaryPayments(salary, monthlyAmount, now = new Date()) {
  const payments = [];
  if (!_isValidGeneratedAmount(monthlyAmount)) return payments;
  monthlyAmount = Number(monthlyAmount);
  const { from: windowFrom, to: windowTo } = _transactionWindow(now);
  const start = _parseLocalDate(salary.startDate) || windowFrom;
  const ended = salary.ongoing === false ? _parseLocalDate(salary.endDate) : null;
  const from = start > windowFrom ? start : windowFrom;
  const to = ended && ended < windowTo ? ended : windowTo;
  if (from > to) return payments;

  const customPayDay = Number(salary.payDayCustom);
  const payDay = salary.payDay === 'custom' && Number.isInteger(customPayDay) && customPayDay >= 1 && customPayDay <= 31
    ? String(customPayDay)
    : (salary.payDay || '');
  if (payDay === 'weekly' || payDay === 'bi_weekly' || payDay === 'four_weekly') {
    const intervalDays = payDay === 'weekly' ? 7 : payDay === 'bi_weekly' ? 14 : 28;
    const annualPeriods = payDay === 'weekly' ? 52 : payDay === 'bi_weekly' ? 26 : 13;
    let currentDate = new Date(start);
    while (currentDate.getDay() !== 5) currentDate.setDate(currentDate.getDate() + 1);
    while (currentDate < from) currentDate.setDate(currentDate.getDate() + intervalDays);
    while (currentDate <= to) {
      _addGeneratedPayment(payments, currentDate, (monthlyAmount * 12) / annualPeriods, from, to);
      currentDate.setDate(currentDate.getDate() + intervalDays);
    }
    return payments;
  }

  const payDayNum = parseInt(payDay, 10);
  const fallbackDay = start.getDate();
  let day = Number.isFinite(payDayNum) ? payDayNum : fallbackDay;
  if (payDay === 'first_day') day = 1;

  let currentDate = payDay === 'last_day'
    ? _dateWithDay(start.getFullYear(), start.getMonth(), 31)
    : _dateWithDay(start.getFullYear(), start.getMonth(), day);
  while (currentDate < start) {
    currentDate = _addMonthsWithDay(currentDate, 1, payDay === 'last_day' ? 31 : day);
  }
  while (currentDate < from) {
    currentDate = _addMonthsWithDay(currentDate, 1, payDay === 'last_day' ? 31 : day);
  }
  while (currentDate <= to) {
    _addGeneratedPayment(payments, currentDate, monthlyAmount, from, to);
    currentDate = _addMonthsWithDay(currentDate, 1, payDay === 'last_day' ? 31 : day);
  }

  return payments;
}

/**
 * Generate monthly payments between two dates
 */
function generateMonthlyPayments(name, amount, startDate, endDate = null, now = new Date()) {
  const payments = [];
  if (!_isValidGeneratedAmount(amount)) return payments;
  amount = Number(amount);
  const { from: windowFrom, to: windowTo } = _transactionWindow(now);
  const start = _parseLocalDate(startDate) || windowFrom;
  const end = _parseLocalDate(endDate);
  const from = start > windowFrom ? start : windowFrom;
  const to = end && end < windowTo ? end : windowTo;
  if (from > to) return payments;

  let currentDate = new Date(start);
  const day = start.getDate();
  while (currentDate < from) {
    currentDate = _addMonthsWithDay(currentDate, 1, day);
  }

  while (currentDate <= to) {
    _addGeneratedPayment(payments, currentDate, amount, from, to);
    currentDate = _addMonthsWithDay(currentDate, 1, day);
  }

  return payments;
}

// ── Type filter (multi-select) ────────────────────────
/**
 * Toggle a txtype in the active-types set.
 * Passing 'all' clears all type restrictions.
 * Clicking an already-active specific type toggles it off; if nothing remains
 * active the filter falls back to 'all'.
 */
function setTxFilter(f, el) {
  // Legacy single-filter path kept so existing HTML onclick="setTxFilter('income', this)" still works
  if (f === 'all') {
    txActiveTypes = new Set(['all']);
  } else {
    txActiveTypes.delete('all');
    if (txActiveTypes.has(f)) {
      txActiveTypes.delete(f);
      if (txActiveTypes.size === 0) txActiveTypes = new Set(['all']);
    } else {
      txActiveTypes.add(f);
    }
  }

  // Sync button active states
  document.querySelectorAll('#page-transactions .filter-btn').forEach(b => {
    const bf = b.dataset.filter || b.getAttribute('onclick')?.match(/'([^']+)'/)?.[1];
    if (!bf) return;
    if (txActiveTypes.has('all')) {
      b.classList.toggle('active', bf === 'all');
    } else {
      b.classList.toggle('active', txActiveTypes.has(bf));
    }
  });

  renderTransactions();
}

// ── Date preset filter ────────────────────────────────
function setTxDatePreset(preset) {
  txDatePreset = preset;
  const customRow = document.getElementById('txCustomDateRow');
  if (customRow) customRow.style.display = preset === 'custom' ? 'flex' : 'none';

  document.querySelectorAll('.date-preset-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.preset === preset);
  });
  renderTransactions();
}

function setTxCustomDate(which, val) {
  if (which === 'from') txDateFrom = val;
  if (which === 'to') txDateTo = val;
  renderTransactions();
}

// ── Amount range filter ───────────────────────────────
function setTxAmountRange() {
  const minEl = document.getElementById('txAmountMin');
  const maxEl = document.getElementById('txAmountMax');
  txAmountMin = minEl && minEl.value !== '' ? parseFloat(minEl.value) : null;
  txAmountMax = maxEl && maxEl.value !== '' ? parseFloat(maxEl.value) : null;
  renderTransactions();
}

function clearTxAmountRange() {
  txAmountMin = null;
  txAmountMax = null;
  const minEl = document.getElementById('txAmountMin');
  const maxEl = document.getElementById('txAmountMax');
  if (minEl) minEl.value = '';
  if (maxEl) maxEl.value = '';
  renderTransactions();
}

// ── Sorting ───────────────────────────────────────────
const TX_SORT_COLS = ['date', 'txtype', 'desc', 'amount', 'pnl'];

function setTxSort(col) {
  if (!TX_SORT_COLS.includes(col)) return;
  if (txSort.col === col) {
    txSort.dir = txSort.dir === 'asc' ? 'desc' : 'asc';
  } else {
    txSort = { col, dir: col === 'date' ? 'desc' : 'asc' };
  }
  _syncSortHeaders();
  renderTransactions();
}

function _syncSortHeaders() {
  document.querySelectorAll('#page-transactions th[data-sort]').forEach(th => {
    const col = th.dataset.sort;
    th.classList.toggle('sort-active', col === txSort.col);
    th.dataset.dir = col === txSort.col ? txSort.dir : '';
    // Update arrow indicator
    const arrow = th.querySelector('.sort-arrow');
    if (arrow) {
      arrow.textContent = col !== txSort.col ? '↕' : txSort.dir === 'asc' ? '↑' : '↓';
    }
  });
}

function _applySort(arr) {
  const { col, dir } = txSort;
  return [...arr].sort((a, b) => {
    let va, vb;
    switch (col) {
      case 'date': va = new Date(a.date); vb = new Date(b.date); break;
      case 'amount': va = Math.abs(a.amount); vb = Math.abs(b.amount); break;
      case 'pnl': va = a.pnl || 0; vb = b.pnl || 0; break;
      case 'txtype': va = a.txtype || ''; vb = b.txtype || ''; break;
      case 'desc': va = a.desc || ''; vb = b.desc || ''; break;
      default: return 0;
    }
    if (va < vb) return dir === 'asc' ? -1 : 1;
    if (va > vb) return dir === 'asc' ? 1 : -1;
    return 0;
  });
}

// ── Date range helper ─────────────────────────────────
function _inDateRange(t) {
  const d = new Date(t.date);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  switch (txDatePreset) {
    case '7d': {
      const cutoff = new Date(startOfToday);
      cutoff.setDate(cutoff.getDate() - 6);
      return d >= cutoff;
    }
    case '30d': {
      const cutoff = new Date(startOfToday);
      cutoff.setDate(cutoff.getDate() - 29);
      return d >= cutoff;
    }
    case '3m': {
      const cutoff = new Date(startOfToday);
      cutoff.setMonth(cutoff.getMonth() - 3);
      return d >= cutoff;
    }
    case '1y': {
      const cutoff = new Date(startOfToday);
      cutoff.setFullYear(cutoff.getFullYear() - 1);
      return d >= cutoff;
    }
    case 'month': {
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    }
    case 'custom': {
      if (txDateFrom && d < new Date(txDateFrom)) return false;
      if (txDateTo && d > new Date(txDateTo + 'T23:59:59')) return false;
      return true;
    }
    default: return true; // 'all'
  }
}

function _escapeTransactionHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function _renderTransactionRow(t, originalIndex) {
  const isGenerated = t.source !== 'manual';
  const typeLabel = isGenerated && t.txtype === 'income' ? "Recurring income"
    : isGenerated && t.txtype === 'payment' ? "Recurring payment"
      : (t.txtype || 'Transaction');
  const safeType = _escapeTransactionHtml(String(t.txtype || 'transaction'));
  return `
    <tr class="${isGenerated ? 'tx-generated' : ''}">
      <td>${fmtDate(t.date)}</td>
      <td><span class="pill p-${safeType}">${_escapeTransactionHtml(String(typeLabel))}</span></td>
      <td>${_escapeTransactionHtml(t.desc || '—')}</td>
      <td class="${t.amount >= 0 ? 'pos' : 'neg'} val">${fmt(Math.abs(t.amount))}</td>
      <td class="${t.pnl ? cls(t.pnl) : ''} val">${t.pnl ? fmtS(t.pnl) : '—'}</td>
      <td style="max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);font-size:11px;">${_escapeTransactionHtml(t.notes || '—')}</td>
      <td>
        <span style="opacity:0.3;font-size:12px;">—</span>
      </td>
    </tr>`;
}

// ── Main render ───────────────────────────────────────
function renderTransactions() {
  const q = (document.getElementById('txSearch') || {}).value || '';

  // Get all transactions (manual + generated)
  let T = generateAllTransactions();

  // 1. Source filter (all / manual / automatic)
  if (txSourceFilter === 'manual') {
    T = T.filter(t => t.source === 'manual');
  } else if (txSourceFilter === 'automatic') {
    T = T.filter(t => t.source !== 'manual');
  }

  // 2. Type filter (multi)
  if (!txActiveTypes.has('all')) {
    T = T.filter(t => txActiveTypes.has(t.txtype));
  }

  // 3. Text search
  if (q) {
    const ql = q.toLowerCase();
    T = T.filter(t =>
      (t.desc || '').toLowerCase().includes(ql) ||
      (t.notes || '').toLowerCase().includes(ql)
    );
  }

  // 4. Date range
  T = T.filter(_inDateRange);

  // 5. Amount range (operates on absolute value)
  if (txAmountMin !== null) T = T.filter(t => Math.abs(t.amount) >= txAmountMin);
  if (txAmountMax !== null) T = T.filter(t => Math.abs(t.amount) <= txAmountMax);

  // 6. Sort
  T = _applySort(T);

  // 7. Result count
  const allTxs = generateAllTransactions();
  let totalCount;
  if (txSourceFilter === 'manual') {
    totalCount = allTxs.filter(t => t.source === 'manual').length;
  } else if (txSourceFilter === 'automatic') {
    totalCount = allTxs.filter(t => t.source !== 'manual').length;
  } else {
    totalCount = allTxs.length;
  }
  const filteredCount = T.length;
  const countEl = document.getElementById('txResultCount');
  if (countEl) {
    const isFiltered = filteredCount !== totalCount;
    const sourceLabel = txSourceFilter === 'manual' ? 'manual transactions' :
      txSourceFilter === 'automatic' ? 'automatic transactions' : 'all payments';
    countEl.textContent = isFiltered
      ? `Showing ${filteredCount} of ${totalCount} ${sourceLabel}`
      : `${totalCount} ${sourceLabel}`;
    countEl.style.display = totalCount === 0 ? 'none' : '';
  }

  // 7. Render rows
  const tb = document.getElementById('txBody');
  if (!tb) return;

  if (!T.length) {
    const reason = totalCount === 0 ? 'No transactions yet.' : 'No transactions match the current filters.';
    tb.innerHTML = `<tr><td colspan="8"><div class="empty"><div class="ei">≡</div><p>${reason}</p></div></td></tr>`;
    updateTxUndoButton();
    return;
  }

  tb.innerHTML = T.map(t => {
    const originalIndex = Number.isInteger(t._sourceIndex) ? t._sourceIndex : S.transactions.findIndex(tx => tx.id === t.id);
    return _renderTransactionRow(t, originalIndex);
  }).join('');

  updateTxUndoButton();
  _syncSortHeaders();
}

// ── Export ────────────────────────────────────────────
/**
 * Build the currently-filtered transaction array (same pipeline as renderTransactions,
 * without touching the DOM) and return it.
 */
function _getFilteredTx() {
  const q = (document.getElementById('txSearch') || {}).value || '';
  let T = generateAllTransactions();

  // Source filter (all / manual / automatic)
  if (txSourceFilter === 'manual') {
    T = T.filter(t => t.source === 'manual');
  } else if (txSourceFilter === 'automatic') {
    T = T.filter(t => t.source !== 'manual');
  }

  if (!txActiveTypes.has('all')) T = T.filter(t => txActiveTypes.has(t.txtype));
  if (q) {
    const ql = q.toLowerCase();
    T = T.filter(t => (t.desc || '').toLowerCase().includes(ql) || (t.notes || '').toLowerCase().includes(ql));
  }
  T = T.filter(_inDateRange);
  if (txAmountMin !== null) T = T.filter(t => Math.abs(t.amount) >= txAmountMin);
  if (txAmountMax !== null) T = T.filter(t => Math.abs(t.amount) <= txAmountMax);
  return _applySort(T);
}

/** Export filtered transactions as a CSV file download */
function exportTxCSV() {
  const T = _getFilteredTx();
  if (!T.length) { toast('Nothing to export'); return; }

  const headers = ['Date', 'Type', 'Description', 'Amount', 'P&L', 'Notes', 'Source'];
  const rows = T.map(t => [
    _csvEsc(t.date || ''),
    _csvEsc(t.txtype || ''),
    _csvEsc(t.desc || ''),
    _csvNumber(t.amount),
    t.pnl != null ? _csvNumber(t.pnl) : '',
    _csvEsc(t.notes || ''),
    _csvEsc(t.source || 'manual')
  ]);

  const csv = [headers, ...rows].map(r => r.join(',')).join('\r\n');
  _downloadText(csv, `transactions_${_isoDate()}.csv`, 'text/csv');
  toast(`Exported ${T.length} row${T.length !== 1 ? 's' : ''}`);
}

/**
 * Export filtered transactions as an Excel-compatible file.
 * Uses a simple XML-based SpreadsheetML format (no external library needed).
 * Opens natively in Excel / LibreOffice Calc.
 */
function exportTxExcel() {
  const T = _getFilteredTx();
  if (!T.length) { toast('Nothing to export'); return; }

  const headers = ['Date', 'Type', 'Description', 'Amount', 'P&L', 'Notes'];
  const allRows = [headers, ...T.map(t => [
    t.date,
    t.txtype || '',
    t.desc || '',
    t.amount,
    t.pnl != null ? t.pnl : '',
    t.notes || ''
  ])];

  const xmlRows = allRows.map((row, ri) =>
    `<Row ss:Index="${ri + 1}">${row.map((cell, ci) => {
      const isNum = ri > 0 && (ci === 3 || ci === 4) && cell !== '';
      const type = isNum ? 'Number' : 'String';
      const val = String(cell).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      return `<Cell><Data ss:Type="${type}">${val}</Data></Cell>`;
    }).join('')}</Row>`
  ).join('\n');

  const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Worksheet ss:Name="Transactions">
  <Table>${xmlRows}</Table>
 </Worksheet>
</Workbook>`;

  _downloadText(xml, `transactions_${_isoDate()}.xls`, 'application/vnd.ms-excel');
  toast(`Exported ${T.length} row${T.length !== 1 ? 's' : ''}`);
}

// ── Export helpers ────────────────────────────────────
function _csvEsc(value) {
  const text = String(value ?? '');
  // Spreadsheet applications may execute cells beginning with formula
  // operators, including when preceded by whitespace or control characters.
  const safe = /^[\s\u0000]*[=+\-@]/.test(text) ? "'" + text : text;
  if (/[",\r\n]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

function _csvNumber(value) {
  if (value === null || value === undefined || String(value).trim() === '') return '';
  const number = Number(value);
  return Number.isFinite(number) ? number : _csvEsc(value);
}

function _isoDate() {
  return new Date().toISOString().slice(0, 10);
}

function _downloadText(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ── Delete / Undo (unchanged logic, preserved) ────────
function deleteTransaction(i) {
  if (!Array.isArray(S.transactions) || !Number.isInteger(i) || i < 0 || i >= S.transactions.length) return;
  const deleted = S.transactions.splice(i, 1)[0];
  if (!deleted) return;
  window._lastDeletedTx = { item: deleted, index: i };
  updateUndoButton('txUndoBtn', window._lastDeletedTx);
  save(); renderTransactions(); toast('Removed');
}

function undoLastTxDelete() {
  if (!window._lastDeletedTx) return;
  const { item, index } = window._lastDeletedTx;
  S.transactions.splice(index, 0, item);
  window._lastDeletedTx = null;
  updateUndoButton('txUndoBtn', null);
  save(); renderTransactions(); toast('Restored');
}

function updateUndoButton(btnId, deletedItem) {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  deletedItem ? btn.classList.add('visible') : btn.classList.remove('visible');
}

function updateTxUndoButton() {
  updateUndoButton('txUndoBtn', window._lastDeletedTx);
}

// ── Toggle source filter (All / Manual / Automatic) ─────────────────────
function toggleGeneratedTxs() {
  // Cycle through: all -> manual -> automatic -> all
  const states = ['all', 'manual', 'automatic'];
  const currentIndex = states.indexOf(txSourceFilter);
  txSourceFilter = states[(currentIndex + 1) % states.length];

  const btn = document.getElementById('toggleGeneratedTxs');
  if (btn) {
    const labels = {
      'all': '💳 All payments',
      'manual': '📝 Manual only',
      'automatic': '⚙ Automatic only'
    };
    btn.textContent = labels[txSourceFilter];
    btn.classList.toggle('active', txSourceFilter === 'all');
  }
  renderTransactions();
}
