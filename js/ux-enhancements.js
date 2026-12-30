/* UX refinement layer: payment tracking, payoff clarity and accessible motion. */
(function () {
  'use strict';
  const isoDate = function (date) {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  };
  const parseLocalDate = function (value) {
    if (!value) return null;
    const parts = String(value).slice(0, 10).split('-').map(Number);
    return parts.length === 3 ? new Date(parts[0], parts[1] - 1, parts[2]) : null;
  };
  const nextCycle = function (bill, date) {
    const d = new Date(date), kind = bill.occurrence || 'monthly';
    if (kind === 'weekly') d.setDate(d.getDate() + 7);
    else if (kind === 'fortnightly') d.setDate(d.getDate() + 14);
    else if (kind === 'quarterly' || kind === 'monthly' || kind === 'annually' || kind === 'yearly') {
      const day = d.getDate(), months = kind === 'quarterly' ? 3 : (kind === 'annually' || kind === 'yearly' ? 12 : 1);
      d.setDate(1); d.setMonth(d.getMonth() + months);
      d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
    }
    return d;
  };
  function enhanceBills() {
    const grid = document.getElementById('billsGridV2');
    if (!grid || typeof S === 'undefined' || !Array.isArray(S.bills)) return;
    let visible = typeof _getFilteredBills === 'function' ? _getFilteredBills(_currentBillPersonIdx()) : S.bills;
    if (typeof billsActiveTab !== 'undefined' && billsActiveTab !== 'All') visible = visible.filter(function (b) { return b.category === billsActiveTab; });
    let changed = false;
    const cards = grid.querySelectorAll('.bill-card-v2');
    cards.forEach(function (card, position) {
      const bill = visible[position], index = bill ? S.bills.indexOf(bill) : -1;
      if (!bill || index < 0) return;
      if (!bill.nextDueDate && !bill.paid && typeof getNextPaymentDate === 'function') {
        bill.nextDueDate = isoDate(getNextPaymentDate(bill));
        changed = true;
      }
      card.dataset.uxBillIndex = String(index);
      const due = parseLocalDate(bill.nextDueDate);
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const paid = Boolean(bill.paid);
      const overdue = !paid && bill.occurrence !== 'one-off' && due && due < today;
      const dueLabel = card.querySelector('.due-callout');
      if (dueLabel) {
        dueLabel.className = 'due-callout ' + (paid ? 'ok' : overdue ? 'overdue' : (due && Math.round((due - today) / 86400000) <= 7 ? 'soon' : 'ok'));
        dueLabel.textContent = paid ? 'Paid' : overdue ? 'Overdue · ' + (typeof fmtDate === 'function' ? fmtDate(bill.nextDueDate) : bill.nextDueDate) : due && due.getTime() === today.getTime() ? 'Due today' : 'Due ' + (typeof fmtDate === 'function' ? fmtDate(bill.nextDueDate) : bill.nextDueDate);
      }
      card.classList.toggle('paid', paid);
      card.classList.toggle('overdue', Boolean(overdue));
      let actions = card.querySelector('.ux-bill-actions');
      if (!actions) {
        actions = document.createElement('div');
        actions.className = 'ux-bill-actions';
        card.appendChild(actions);
      }
      const lastPayment = (bill.paymentHistory || []).slice(-1)[0];
      const hasUndoablePayment = Boolean(lastPayment && bill.lastPaymentUndoable && (bill.occurrence === 'one-off' || !bill.nextDueDate || bill.nextDueDate > isoDate(new Date())));
      const actionLabel = paid ? '↶ Mark unpaid' : hasUndoablePayment ? '↶ Undo last paid mark' : '✓ Mark paid';
      const actionMode = (paid || hasUndoablePayment) ? 'unmark' : 'mark';
      actions.innerHTML = (paid
        ? '<span class="ux-paid-note">✓ Paid' + (lastPayment && lastPayment.paidDate ? ' · ' + lastPayment.paidDate : '') + '</span>'
        : lastPayment ? '<span class="ux-paid-note">Last paid ' + lastPayment.paidDate + '</span>' : '<span class="ux-paid-note"></span>') +
        '<button type="button" class="btn btn-secondary btn-sm" data-ux-mark-paid data-action="' + actionMode + '">' + actionLabel + '</button>';
      actions.querySelector('[data-ux-mark-paid]').addEventListener('click', function () {
        const current = S.bills[index];
        if (!current) return;
        if (this.dataset.action === 'unmark') {
          const history = Array.isArray(current.paymentHistory) ? current.paymentHistory : [];
          const latest = history.pop();
          if (latest && latest.dueDate && current.occurrence !== 'one-off') current.nextDueDate = latest.dueDate;
          current.paid = false;
          current.paidDate = null;
          current.lastPaymentUndoable = false;
          current.paymentHistory = history;
          save();
          renderBills();
          if (typeof toast === 'function') toast(current.name + ' marked as unpaid');
          return;
        }
        const scheduled = parseLocalDate(current.nextDueDate) || new Date();
        const now = new Date();
        if (!Array.isArray(current.paymentHistory)) current.paymentHistory = [];
        current.paymentHistory.push({ dueDate: isoDate(scheduled), paidDate: isoDate(now), amount: Number(current.amount || 0) });
        current.lastPaymentUndoable = true;
        current.paymentHistory = current.paymentHistory.slice(-36);
        if (current.occurrence === 'one-off') {
          current.paid = true;
          current.paidDate = isoDate(now);
        } else {
          let next = nextCycle(current, scheduled);
          let guard = 0;
          while (next <= now && guard++ < 120) next = nextCycle(current, next);
          current.nextDueDate = isoDate(next);
        }
        save();
        renderBills();
        if (typeof toast === 'function') toast(current.name + ' marked as paid');
      });
    });
    const stats = document.getElementById('billsStatsGrid');
    if (stats) {
      const overdueBills = visible.filter(function (b) { const d = parseLocalDate(b.nextDueDate); return !b.paid && b.occurrence !== 'one-off' && d && d < new Date(new Date().setHours(0,0,0,0)); });
      const monthKey = isoDate(new Date()).slice(0, 7);
      const paidMonth = visible.reduce(function (sum, b) {
        return sum + (b.paymentHistory || []).filter(function (p) { return String(p.paidDate || '').slice(0,7) === monthKey; }).reduce(function (v,p) { return v + Number(p.amount || 0); }, 0);
      }, 0);
      let status = stats.querySelector('.ux-bill-status-stat');
      if (!status) { status = document.createElement('div'); status.className = 'stat-card ux-bill-status-stat'; stats.appendChild(status); }
      status.innerHTML = '<div class="stat-label">Overdue</div><div class="stat-val val">' + (typeof fmtBillAmount === 'function' ? fmtBillAmount(overdueBills.reduce(function (n,b) { return n + Number(b.amount || 0); },0)) : overdueBills.length) + '</div><div class="stat-sub">' + overdueBills.length + ' unpaid payment' + (overdueBills.length === 1 ? '' : 's') + '</div>';
      let paidStat = stats.querySelector('.ux-bill-paid-stat');
      if (!paidStat) { paidStat = document.createElement('div'); paidStat.className = 'stat-card ux-bill-paid-stat'; stats.appendChild(paidStat); }
      paidStat.innerHTML = '<div class="stat-label">Paid this month</div><div class="stat-val val">' + (typeof fmtBillAmount === 'function' ? fmtBillAmount(paidMonth) : paidMonth) + '</div><div class="stat-sub">Payments you have recorded</div>';
    }
    if (changed && typeof save === 'function') save();
  }
  if (typeof window.renderBills === 'function') {
    const originalRenderBills = window.renderBills;
    window.renderBills = function () { originalRenderBills.apply(this, arguments); enhanceBills(); };
  }

  if (typeof window.saveEditBillV2 === 'function') {
    const originalSaveEditBill = window.saveEditBillV2;
    window.saveEditBillV2 = function () {
      const index = typeof editingBillIdx === 'number' ? editingBillIdx : null;
      const before = index !== null && S.bills[index] ? S.bills[index] : null;
      const schedule = before ? [before.occurrence, before.paymentDay, before.paymentMonth, before.paymentDate, before.paymentDayOfWeek].join('|') : '';
      originalSaveEditBill.apply(this, arguments);
      if (index !== null && S.bills[index] && before) {
        const bill = S.bills[index];
        const after = [bill.occurrence, bill.paymentDay, bill.paymentMonth, bill.paymentDate, bill.paymentDayOfWeek].join('|');
        if (schedule !== after && typeof getNextPaymentDate === 'function') {
          bill.nextDueDate = isoDate(getNextPaymentDate(bill));
          bill.paid = false;
          save();
          if (typeof renderBills === 'function') renderBills();
        }
      }
    };
  }

  function payoffMonths(balance, payment, apr) {
    if (!(balance > 0) || !(payment > 0)) return null;
    const rate = Math.max(0, Number(apr || 0)) / 1200;
    if (rate && payment <= balance * rate) return Infinity;
    if (!rate) return Math.ceil(balance / payment);
    const months = -Math.log(1 - balance * rate / payment) / Math.log(1 + rate);
    return Number.isFinite(months) && months > 0 ? Math.ceil(months) : Infinity;
  }
  function enhanceDebts() {
    const grid = document.getElementById('debtGrid');
    if (!grid) return;
    grid.querySelectorAll('.debt-card[data-debt-index]').forEach(function (card) {
      const index = Number(card.dataset.debtIndex), debt = S.debts && S.debts[index];
      if (!debt) return;
      let note = card.querySelector('.ux-payoff-note');
      if (!note) { note = document.createElement('div'); note.className = 'ux-payoff-note'; card.appendChild(note); }
      const months = payoffMonths(Number(debt.remaining ?? debt.total ?? 0), Number(debt.monthly || 0), Number(debt.rate || 0));
      if (months === Infinity) note.textContent = 'Payment may not cover monthly interest — review this repayment.';
      else if (months) {
        const date = new Date(); date.setDate(1); date.setMonth(date.getMonth() + months);
        note.textContent = 'Estimated debt-free: ' + date.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) + ' · excludes fees and rate changes';
      } else note.textContent = 'Add a monthly payment to estimate a payoff date.';
    });
  }
  if (typeof window.renderDebts === 'function') {
    const originalRenderDebts = window.renderDebts;
    window.renderDebts = function () { originalRenderDebts.apply(this, arguments); enhanceDebts(); };
  }
  document.addEventListener('DOMContentLoaded', function () {
    if (document.getElementById('page-overview')?.classList.contains('active') && typeof renderOverview === 'function') renderOverview();
  });
})();
