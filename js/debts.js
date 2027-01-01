// ── Debts ─────────────────────────────────────────────
// JS: DEBTS (with Student Loan Tracking)
// ═══════════════════════════════════════════════════

function isValidDebtBalance(total, remaining) {
  const original = Number(total), current = Number(remaining);
  return Number.isFinite(original) && original > 0 && Number.isFinite(current) && current >= 0 && current <= original;
}

function isValidDebtPeriod(start, end, monthly, isStudentLoan = false) {
  const validDate = value => {
    if (!value) return false;
    const text = String(value);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
    const [year, month, day] = text.split('-').map(Number);
    const parsed = new Date(year, month - 1, day);
    return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day;
  };
  const hasStart = !!start;
  const hasEnd = !!end;
  if (hasStart && !validDate(start)) return false;
  if (hasEnd && !validDate(end)) return false;
  if (!hasStart && (isStudentLoan || Number(monthly) > 0 || hasEnd)) return false;
  if (hasStart && hasEnd && end < start) return false;
  return true;
}

function isValidDebtTerms(monthly, rate, isStudentLoan = false) {
  const payment = Number(monthly);
  if (!Number.isFinite(payment) || payment < 0) return false;
  if (rate == null) return true;
  const interest = Number(rate);
  return Number.isFinite(interest) && interest >= 0 && (!isStudentLoan || interest <= 15);
}

function _escapeDebtHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

// Credit-score providers use different scales. Normalise to a percentage of
// the provider's published maximum before showing an indicative dashboard label.
function getCreditScoreMax(provider) {
  const name = String(provider || '').toLowerCase();
  if (name.includes('experian')) return 1250;
  if (name.includes('equifax')) return 1000;
  if (name.includes('transunion') || name.includes('trans union')) return 710;
  return 999; // Unknown / other provider: retain the legacy scale.
}
function getCreditScoreRating(score, provider) {
  const max = getCreditScoreMax(provider);
  const pct = Math.max(0, Math.min(100, Number(score) / max * 100));
  if (pct >= 80) return { label: 'Excellent (indicative)', color: '#0a8f5c' };
  if (pct >= 65) return { label: 'Good (indicative)', color: '#1d6fca' };
  if (pct >= 45) return { label: 'Fair (indicative)', color: '#b87309' };
  if (pct >= 25) return { label: 'Poor (indicative)', color: '#b03070' };
  return { label: 'Very Poor (indicative)', color: '#cc3333' };
}

let draggedCreditScoreIndex = -1;
let addCreditScoreFormOpen = false;

function toggleAddCreditScoreForm(show) {
  addCreditScoreFormOpen = show !== undefined ? show : !addCreditScoreFormOpen;
  const formBox = document.getElementById('addCreditScoreFormBox');
  if (formBox) {
    if (addCreditScoreFormOpen) {
      formBox.classList.remove('hidden');
    } else {
      formBox.classList.add('hidden');
    }
  }
}

function renderCreditScores() {
  const container = document.getElementById('creditScoreCard');
  if (!container) return;
  if (!Array.isArray(S.creditScores)) S.creditScores = [];
  
  let scoresListHtml = '';
  if (!S.creditScores.length) {
    scoresListHtml = `
      <div class="empty-score-state" style="padding: 16px; text-align: center; color: var(--muted);">
        <p style="margin: 0; font-size: 13px;">No credit scores tracked yet.</p>
      </div>
    `;
  } else {
    scoresListHtml = `
      <div style="display:flex; flex-direction:column; gap:8px; padding: 12px 16px;">
        ${S.creditScores.map((cs, i) => {
          const rating = getCreditScoreRating(cs.score, cs.provider);
          const checkedDate = cs.date ? new Date(cs.date + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'date not recorded';
          return `
            <div class="score-row" draggable="true" data-cs-index="${i}" 
                 ondragstart="dragStartCreditScore(event)" ondragover="dragOverCreditScore(event)" 
                 ondrop="dropCreditScore(event)" ondragend="dragEndCreditScore(event)"
                 style="display:flex; align-items:center; justify-content:space-between; padding: 8px 12px; background:var(--surface2); border-radius:var(--radius-sm); border:1px solid var(--border); cursor: grab;">
              <div style="display:flex; align-items:center; gap:12px;">
                <div style="font-size: 20px; font-weight:700; color:${rating.color}; min-width: 48px;">${cs.score}</div>
                <div>
                  <div style="font-size:13px; font-weight:600;">${_escapeDebtHtml(cs.provider)}</div>
                  <div style="font-size:11px; color:var(--muted);">${rating.label} · checked ${checkedDate}</div>
                </div>
              </div>
              <div style="display:flex; align-items:center; gap:6px;">
                ${cs.notes ? `<span title="${_escapeDebtHtml(cs.notes)}" style="cursor:help; font-size:14px; opacity:0.7;">📝</span>` : ''}
                <button class="icon-btn edit" onclick="openEditCreditScore(${i})">✎</button>
                <button class="icon-btn del" onclick="deleteCreditScore(${i})">✕</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  container.innerHTML = `
    <div class="card-header" style="display:flex; justify-content:space-between; align-items:center; padding: 12px 16px; border-bottom:1px solid var(--border);">
      <span class="card-title" style="display:flex; align-items:center; gap:8px; font-size:14px; font-weight:700;">
        <span>📊</span> Credit Scores
      </span>
      <button class="btn btn-secondary btn-sm" onclick="toggleAddCreditScoreForm()" style="font-size:10px; padding: 4px 8px; white-space:nowrap;">
        ＋ Add score
      </button>
    </div>
    
    ${scoresListHtml}

    <div id="addCreditScoreFormBox" class="hidden" style="padding: 16px; border-top:1px solid var(--border); background: var(--bg);">
      <h4 style="margin: 0 0 12px 0; font-size: 12px;">Add Credit Score</h4>
      <div class="form-grid" style="gap: 10px;">
        <div class="ff"><label for="csProvider">Provider / Bureau</label><input type="text" id="csProvider" placeholder="e.g. Experian" /></div>
        <div class="ff"><label for="csScore">Score</label><input type="number" id="csScore" placeholder="920" min="0" max="1250" /><small class="field-hint">Scale depends on provider: Experian 0–1,250; Equifax 0–1,000; TransUnion 0–710. Ratings shown are indicative.</small></div>
        <div class="ff"><label for="csDate">Date checked</label><input type="date" id="csDate" /></div>
        <div class="ff full-col"><label for="csNotes">Notes</label><textarea id="csNotes" placeholder="Checked online..." style="min-height:40px;"></textarea></div>
      </div>
      <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:12px;">
        <button class="btn btn-ghost btn-sm" onclick="toggleAddCreditScoreForm(false)">Cancel</button>
        <button class="btn btn-primary btn-sm" onclick="addCreditScore()">Save score</button>
      </div>
    </div>
  `;
}

function dragStartCreditScore(e) {
  draggedCreditScoreIndex = parseInt(e.target.closest('[data-cs-index]').dataset.csIndex);
  e.target.closest('.score-row').style.opacity = '0.5';
  e.dataTransfer.effectAllowed = 'move';
}

function dragOverCreditScore(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  const card = e.target.closest('.score-row');
  if (card) card.style.borderTop = '2px solid var(--accent)';
}

function dropCreditScore(e) {
  e.preventDefault();
  const targetCard = e.target.closest('.score-row');
  if (!targetCard) return;
  const targetIndex = parseInt(targetCard.dataset.csIndex);
  if (draggedCreditScoreIndex !== targetIndex && draggedCreditScoreIndex !== -1) {
    const cs = S.creditScores[draggedCreditScoreIndex];
    S.creditScores.splice(draggedCreditScoreIndex, 1);
    S.creditScores.splice(targetIndex, 0, cs);
    save();
    renderCreditScores();
  }
}

function dragEndCreditScore(e) {
  document.querySelectorAll('.score-row').forEach(card => {
    card.style.opacity = '1';
    card.style.borderTop = '';
  });
  draggedCreditScoreIndex = -1;
}

function addCreditScore() {
  if (!Array.isArray(S.creditScores)) S.creditScores = [];
  const provider = (document.getElementById('csProvider').value || '').trim();
  const score = parseInt(document.getElementById('csScore').value);
  const date = document.getElementById('csDate').value;
  const notes = document.getElementById('csNotes').value;
  if (!provider || isNaN(score)) { toast('Please enter provider and score.'); return; }
  if (score < 0 || score > getCreditScoreMax(provider)) { toast('Score must be between 0 and ' + getCreditScoreMax(provider) + ' for ' + provider + '.'); return; }
  S.creditScores.push({ provider, score, date: date || new Date().toISOString().split('T')[0], notes });
  save(); toast(`Added ${provider} credit score`);
  ['csProvider', 'csScore', 'csDate', 'csNotes'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  addCreditScoreFormOpen = false;
  renderCreditScores();
}

function deleteCreditScore(i) {
  const deleted = S.creditScores.splice(i, 1)[0];
  window._lastDeletedCreditScore = { item: deleted, index: i };
  updateUndoButton('creditScoresUndoBtn', window._lastDeletedCreditScore);
  save();
  renderCreditScores();
  toast('Removed');
}

function undoLastCreditScoreDelete() {
  if (!window._lastDeletedCreditScore) return;
  const { item, index } = window._lastDeletedCreditScore;
  S.creditScores.splice(index, 0, item);
  window._lastDeletedCreditScore = null;
  updateUndoButton('creditScoresUndoBtn', null);
  save();
  renderCreditScores();
  toast('Restored');
}

let editingCreditScoreIdx = null;

function openEditCreditScore(i) {
  editingCreditScoreIdx = i;
  const cs = S.creditScores[i];
  document.getElementById('editCreditScoreGrid').innerHTML = `
    <div class="ff"><label for="ecs-provider">Provider / Bureau</label><input type="text" id="ecs-provider" value="${_escapeDebtHtml(cs.provider)}"/></div>
    <div class="ff"><label for="ecs-score">Score</label><input type="number" id="ecs-score" value="${_escapeDebtHtml(cs.score)}" min="0" max="1250"/></div>
    <div class="ff"><label for="ecs-date">Date checked</label><input type="date" id="ecs-date" value="${_escapeDebtHtml(cs.date || '')}"/></div>
    <div class="ff full-col"><label for="ecs-notes">Notes</label><textarea id="ecs-notes">${_escapeDebtHtml(cs.notes || '')}</textarea></div>`;
  document.getElementById('editCreditScoreModal').classList.remove('hidden');
}

function saveEditCreditScore() {
  if (editingCreditScoreIdx === null) return;
  const cs = S.creditScores[editingCreditScoreIdx];
  cs.provider = document.getElementById('ecs-provider').value;
  cs.score = parseInt(document.getElementById('ecs-score').value);
  if (!cs.provider.trim() || !Number.isFinite(cs.score) || cs.score < 0 || cs.score > getCreditScoreMax(cs.provider)) { toast('Check the provider and score range (maximum ' + getCreditScoreMax(cs.provider) + ').'); return; }
  cs.date = document.getElementById('ecs-date').value;
  cs.notes = document.getElementById('ecs-notes').value;
  save(); closeModal('editCreditScoreModal'); renderCreditScores(); toast('Saved');
}

let currentDebtPersonIdx = 0;

function switchDebtPerson(idx) {
  currentDebtPersonIdx = idx;
  renderDebts();
}

let addDebtFormOpen = false;

function toggleAddDebtForm() {
  addDebtFormOpen = !addDebtFormOpen;
  const formBox = document.getElementById('addDebtFormBox');
  const btn = document.getElementById('addDebtBtn');
  if (formBox) {
    if (addDebtFormOpen) {
      populateDebtForm();
      const studentRate = document.getElementById('dRate');
      const studentWriteoff = document.getElementById('dWriteoffDate');
      if (studentRate) delete studentRate.dataset.userEdited;
      if (studentWriteoff) delete studentWriteoff.dataset.userEdited;
      formBox.classList.remove('hidden');
      if (btn) {
        btn.style.borderColor = 'var(--blue)';
        btn.style.color = 'var(--blue)';
      }
    } else {
      formBox.classList.add('hidden');
      if (btn) {
        btn.style.borderColor = '';
        btn.style.color = '';
      }
    }
  }
}

function populateDebtForm() {
  const container = document.getElementById('addDebtPersonWrap');
  if (!container) return;
  if (S.settings.personNames.length > 2) {
    container.innerHTML = `
      <label>Assigned to / Shared with</label>
      <div class="checkbox-group" style="display:flex; flex-direction:column; gap:6px; margin-top:6px; background:var(--surface2); padding:10px; border-radius:var(--radius-sm); border:1px solid var(--border);">
        ${S.settings.personNames.map((name, idx) => `
          <label class="cb-row" style="display:flex; align-items:center; gap:8px; cursor:pointer;">
            <input type="checkbox" name="debtPeople[]" class="d-person-cb" value="${idx}" />
            <span style="font-size:13px;">${_escapeDebtHtml(name)}</span>
          </label>
        `).join('')}
      </div>
    `;
    container.className = "ff full-col";
  } else {
    container.innerHTML = `
      <label for="dPerson">Assigned to</label>
      <select id="dPerson" style="width:100%;">
        ${(S.settings.personNames || []).length > 1 ? '<option value="shared">Shared (household)</option>' : ''}
        ${S.settings.personNames.map((p, i) => `<option value="${i}">${_escapeDebtHtml(p)}</option>`).join('')}
      </select>
    `;
    container.className = "ff";
  }
  if (!container.dataset.studentLoanEstimateBound) {
    container.addEventListener('change', updateStudentLoanEstimate);
    container.dataset.studentLoanEstimateBound = 'true';
  }
}

function getStudentLoanSalary(personIdx) {
  const today = new Date().toISOString().slice(0, 10);
  return (S.salaries || []).filter(sal => Number(sal.person || 0) === Number(personIdx || 0)
    && (!sal.startDate || sal.startDate <= today)
    && (sal.ongoing !== false || (sal.endDate && sal.endDate >= today)))
    .sort((a, b) => String(b.startDate || '').localeCompare(String(a.startDate || '')))[0] || null;
}

function getStudentLoanRulesForIncome(plan, gross = 0) {
  const rules = UK_STUDENT_LOAN_RULES[plan];
  if (!rules) return null;
  let interestRate = Number(rules.interestRate || 0);
  if (plan === 'plan2') {
    const lower = Number(rules.threshold || 0), upper = Number(rules.interestUpperThreshold || lower);
    interestRate = gross <= lower ? Number(rules.interestRate || 0)
      : Math.min(Number(rules.interestRateMax || 6), Number(rules.interestRate || 0)
        + (Number(rules.interestRateMax || 6) - Number(rules.interestRate || 0)) * Math.min(1, (gross - lower) / Math.max(1, upper - lower)));
  }
  return { ...rules, interestRate };
}

function getEstimatedStudentLoanWriteoffDate(plan, repaymentStartDate) {
  const years = Number(UK_STUDENT_LOAN_RULES[plan]?.writeoffYears || 0);
  if (!years || !repaymentStartDate) return '';
  const date = new Date(`${repaymentStartDate}T12:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  date.setFullYear(date.getFullYear() + years);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function getStudentLoanMonthlyEstimate(personIdx, plan) {
  const salary = getStudentLoanSalary(personIdx);
  if (!salary || !plan || !UK_STUDENT_LOAN_RULES[plan]) return 0;
  const gross = Math.max(0, Number(salary.gross || 0) + Number(salary.bonus || 0));
  const rules = UK_STUDENT_LOAN_RULES[plan];
  return Math.max(0, gross - Number(rules.threshold || 0)) * Number(rules.rate || 0) / 100 / 12;
}

function getStudentLoanInterestRateForDebt(debt) {
  if (debt?.studentLoanRateOverride !== null && debt?.studentLoanRateOverride !== undefined
    && Number.isFinite(Number(debt.studentLoanRateOverride))) return Number(debt.studentLoanRateOverride);
  const salary = getStudentLoanSalary(debt?.person || 0);
  const gross = Math.max(0, Number(salary?.gross || 0) + Number(salary?.bonus || 0));
  const plan = getUKStudentLoanPlan(debt, getStudentLoanSalary(debt?.person || 0)?.studentLoan) || 'plan1';
  return Number(getStudentLoanRulesForIncome(plan, gross)?.interestRate || debt?.rate || 0);
}

function selectedDebtPersonForStudentForm() {
  const personInput = document.getElementById('dPerson');
  if (personInput && personInput.value !== 'shared') return Number(personInput.value || 0);
  const checked = [...document.querySelectorAll('.d-person-cb:checked')];
  return checked.length === 1 ? Number(checked[0].value) : 0;
}

function toggleStudentLoanPlanField() {
  const isStudent = document.getElementById('dType')?.value === 'Student';
  const studentLoanField = document.getElementById('studentLoanPlanField');
  if (!studentLoanField) return;
  studentLoanField.classList.toggle('hidden', !isStudent);
  ['dMonthlyWrap', 'dPaymentTypeWrap', 'dEndWrap', 'dLenderWrap'].forEach(id => document.getElementById(id)?.classList.toggle('hidden', isStudent));
  const rateLabel = document.querySelector('#dRateWrap label');
  if (rateLabel) rateLabel.textContent = isStudent ? 'Current annual interest rate (estimated)' : 'Interest rate (%)';
  const startLabel = document.getElementById('dStart')?.closest('.ff')?.querySelector('label');
  if (startLabel) startLabel.textContent = isStudent ? 'First repayment date' : 'Start date';
  if (isStudent) updateStudentLoanEstimate();
  else if (document.getElementById('dMonthly')) document.getElementById('dMonthly').readOnly = false;
}

function updateStudentLoanEstimate() {
  const plan = document.getElementById('dStudentLoanPlan')?.value;
  const personIdx = selectedDebtPersonForStudentForm();
  const salary = getStudentLoanSalary(personIdx);
  const gross = Math.max(0, Number(salary?.gross || 0) + Number(salary?.bonus || 0));
  const rules = getStudentLoanRulesForIncome(plan, gross);
  const monthlyEstimate = rules ? Math.max(0, gross - Number(rules.threshold || 0)) * Number(rules.rate || 0) / 100 / 12 : 0;
  const rateInput = document.getElementById('dRate');
  if (rateInput && rateInput.dataset.userEdited !== 'true' && rules) rateInput.value = rules.interestRate.toFixed(1);
  const startInput = document.getElementById('dStart');
  const writeoffInput = document.getElementById('dWriteoffDate');
  if (writeoffInput && writeoffInput.dataset.userEdited !== 'true' && startInput?.value) {
    writeoffInput.value = getEstimatedStudentLoanWriteoffDate(plan, startInput.value);
  }
  const startLabel = startInput?.closest('.ff')?.querySelector('label');
  if (startLabel) startLabel.textContent = document.getElementById('dType')?.value === 'Student' ? 'First repayment date' : 'Start date';
  const help = document.getElementById('studentLoanPlanHelp');
  if (help) help.textContent = salary
    ? `Estimated payroll deduction: ${fmt(monthlyEstimate)} per month from ${fmt(gross)} gross annual pay. Threshold ${fmt(rules.threshold)}; repayment rate ${rules.rate}%; current estimated interest ${rules.interestRate.toFixed(1)}% APR. Actual PAYE deductions use each pay period and may differ.`
    : 'Choose the person with this loan and add their current salary to estimate payroll deductions. No fixed monthly repayment is assumed.';
}

// Collapsible detail toggling state cache
window._expandedDebtCards = window._expandedDebtCards || {};

function onDebtCardToggle(debtIndex) {
  const details = document.getElementById(`details-${debtIndex}`);
  if (details) {
    window._expandedDebtCards[debtIndex] = details.open;
  }
}

// Compile manual plus auto-generated payments history
function getDebtHistory(d, now = new Date()) {
  const history = [];
  const parseLocalDate = value => {
    if (!value) return null;
    const parts = String(value).slice(0, 10).split('-').map(Number);
    if (parts.length !== 3 || parts.some(part => !Number.isInteger(part))) return null;
    const parsed = new Date(parts[0], parts[1] - 1, parts[2]);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  };
  const formatLocalDate = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const addMonthClamped = (date, anchorDay) => {
    const firstOfNextMonth = new Date(date.getFullYear(), date.getMonth() + 1, 1);
    const lastDay = new Date(firstOfNextMonth.getFullYear(), firstOfNextMonth.getMonth() + 1, 0).getDate();
    return new Date(firstOfNextMonth.getFullYear(), firstOfNextMonth.getMonth(), Math.min(anchorDay, lastDay));
  };

  if (Array.isArray(d.contributions)) {
    d.contributions.forEach((c, contributionIndex) => {
      history.push({
        date: c.date,
        amount: c.amount,
        type: c.type || 'extra',
        method: c.method || 'manual',
        isManual: true,
        contributionIndex
      });
    });
  }

  if (Number(d.monthly) > 0 && d.start) {
    const start = parseLocalDate(d.start);
    const end = parseLocalDate(d.end);
    const limit = end && end < now ? end : now;
    if (start && start <= limit) {
      const anchorDay = start.getDate();
      let curr = new Date(start);
      let iterations = 0;
      while (curr <= limit && iterations < 360) {
        const dateStr = formatLocalDate(curr);
        const hasManualRegular = history.some(h => String(h.date || '').slice(0, 7) === dateStr.slice(0, 7) && h.type === 'regular');
        if (!hasManualRegular) {
          history.push({
            date: dateStr,
            amount: d.monthly,
            type: 'regular',
            method: d.paymentType || 'automatic',
            isManual: false
          });
        }
        curr = addMonthClamped(curr, anchorDay);
        iterations++;
      }
    }
  }

  history.sort((a, b) => new Date(b.date) - new Date(a.date));
  return history;
}
function renderDebts() {
  renderCreditScores();
  updateUndoButton('creditScoresUndoBtn', window._lastDeletedCreditScore);

  if (!S.settings.personNames || !Array.isArray(S.settings.personNames) || S.settings.personNames.length === 0) {
    S.settings.personNames = ['Person 1'];
    save();
  }
  updateUndoButton('debtsUndoBtn', window._lastDeletedDebt);

  // Render person tabs
  const tabsEl = document.getElementById('debtPersonTabs');
  const allPeople = [...S.settings.personNames];
  if (allPeople.length > 1) allPeople.push('Household');

  if (allPeople.length > 1) {
    tabsEl.innerHTML = allPeople.map((p, i) => {
      const isHousehold = i === allPeople.length - 1;
      return `<button class="person-btn ${currentDebtPersonIdx === i ? 'active' : ''}" onclick="switchDebtPerson(${i})">${_escapeDebtHtml(isHousehold ? '📊 ' + p : p)}</button>`;
    }).join('');
  } else {
    tabsEl.innerHTML = '';
    currentDebtPersonIdx = 0;
  }

  // Get debts based on current view
  const isHousehold = S.settings.personNames.length > 1 && currentDebtPersonIdx === S.settings.personNames.length;
  let debts;
  if (isHousehold) {
    debts = S.debts;
  } else {
    debts = S.debts.filter(d => {
      if (d.shared) {
        if (d.sharedPeople && Array.isArray(d.sharedPeople)) {
          return d.sharedPeople.includes(currentDebtPersonIdx);
        }
        return true;
      }
      return (d.person || 0) === currentDebtPersonIdx;
    });
  }

  // Hide or show student debts toggle based on whether there are student debts
  const hasStudentLoan = S.debts.some(d => d.type === 'Student');
  const studentToggleContainer = document.getElementById('studentDebtsToggleContainer');
  if (studentToggleContainer) {
    if (hasStudentLoan) {
      studentToggleContainer.classList.remove('hidden');
    } else {
      studentToggleContainer.classList.add('hidden');
    }
  }

  // Filter out student debts if checkbox is unchecked
  const includeStudent = document.getElementById('includeStudentDebts')?.checked ?? true;
  if (!includeStudent) {
    debts = debts.filter(d => d.type !== 'Student');
  }

  const totOwed = debts.reduce((s, d) => s + (d.remaining ?? d.total ?? 0), 0);
  const totMonthly = debts.reduce((s, d) => s + (d.type === 'Student'
    ? getStudentLoanMonthlyEstimate(d.person || 0, getUKStudentLoanPlan(d, getStudentLoanSalary(d.person || 0)?.studentLoan) || 'plan1') : Number(d.monthly || 0)), 0);
  const conventionalDebtOwed = debts.filter(d => d.type !== 'Student').reduce((sum, d) => sum + Number(d.remaining ?? d.total ?? 0), 0);
  const conventionalDebtPayments = debts.filter(d => d.type !== 'Student').reduce((sum, d) => sum + Number(d.monthly || 0), 0);
  const estMonths = conventionalDebtPayments > 0 ? Math.ceil(conventionalDebtOwed / conventionalDebtPayments) : 0;
  document.getElementById('debtSummaryCards').innerHTML = `
    <div class="stat-card sc-red clickable-card" data-modal="debts" role="button" tabindex="0"><div class="stat-label">Total debt</div><div class="stat-val neg val">${fmt(totOwed)}</div><div class="stat-sub">${debts.length} debt${debts.length !== 1 ? 's' : ''}</div></div>
    <div class="stat-card sc-amber"><div class="stat-label">Monthly payments</div><div class="stat-val val">${fmt(totMonthly)}</div>${includeStudent ? '<div class="stat-sub">includes estimated salary-linked student loan deductions</div>' : ''}</div>
    <div class="stat-card sc-blue"><div class="stat-label">Est. payoff</div><div class="stat-val" style="font-size:20px;">${estMonths ? estMonths + ' months' : '—'}</div><div class="stat-sub">at current rate</div></div>`;

  const slSection = document.getElementById('studentLoanSection');
  if (slSection) {
    if (!isHousehold) {
      const personSals = S.salaries.filter(s => (s.person || 0) === currentDebtPersonIdx);
      const hasSL = personSals.some(s => s.studentLoan && s.studentLoan !== 'none');
      slSection.innerHTML = hasSL ? renderStudentLoanSection(currentDebtPersonIdx) : '';
    } else {
      slSection.innerHTML = '';
    }
  }

  const grid = document.getElementById('debtGrid');
  if (!debts.length) { 
    grid.innerHTML = `<div class="empty" style="grid-column:1/-1"><div class="ei">◉</div><p>No debts tracked${isHousehold ? ' for household' : ' for ' + _escapeDebtHtml(S.settings.personNames[currentDebtPersonIdx] || 'this person')}</p></div>`; 
    return; 
  }

  grid.innerHTML = debts.map((d) => {
    const remaining = d.remaining ?? d.total ?? 0;
    const original = d.total ?? remaining;
    const paid = Math.max(0, original - remaining);
    const paidPct = original > 0 ? Math.min((paid / original) * 100, 100) : 0;
    const now = new Date(), endDate = d.type === 'Student' ? (d.writeoffDate || d.end || getEstimatedStudentLoanWriteoffDate(d.studentLoanPlan, d.start)) : d.end;
    const end = endDate ? new Date(endDate) : null;
    const monthsLeft = end ? Math.max(0, Math.round((end - now) / (1000 * 60 * 60 * 24 * 30.5))) : d.type !== 'Student' && d.monthly > 0 ? Math.ceil(remaining / d.monthly) : null;
    const displayedMonthly = d.type === 'Student' ? getStudentLoanMonthlyEstimate(d.person || 0, getUKStudentLoanPlan(d, getStudentLoanSalary(d.person || 0)?.studentLoan) || 'plan1') : Number(d.monthly || 0);
    const displayedRate = d.type === 'Student' ? getStudentLoanInterestRateForDebt(d) : Number(d.rate || 0);
    
    let assignedTo = '';
    if (d.shared) {
      if (d.sharedPeople && Array.isArray(d.sharedPeople)) {
        assignedTo = 'Shared with ' + d.sharedPeople.map(idx => S.settings.personNames[idx] || 'Unknown').join(', ');
      } else {
        assignedTo = 'Shared (household)';
      }
    } else {
      assignedTo = S.settings.personNames[d.person || 0] || 'Unknown';
    }

    const debtIndex = S.debts.indexOf(d);
    
    // History compilation
    const history = getDebtHistory(d);
    const historyCount = history.length;
    const historyRows = history.map((h, hIdx) => {
      const typeLabel = h.type === 'extra' ? 'Extra' : 'Regular';
      const methodLabel = h.method === 'automatic' ? 'Auto' : 'Manual';
      const typeClass = h.type === 'extra' ? 'pos' : '';
      return `
        <div style="display:flex; justify-content:space-between; align-items:center; font-size:11px; padding: 4px 6px; border-bottom: 1px dashed var(--border); background: ${h.type === 'extra' ? 'rgba(10, 143, 92, 0.05)' : 'transparent'};">
          <div>
            <span style="font-variation-settings:'wght' 600;">${fmtDate(h.date)}</span>
            <span class="text-muted2" style="font-size:10px; margin-left:4px;">(${typeLabel} · ${methodLabel})</span>
          </div>
          <div style="display:flex; align-items:center; gap:6px;">
            <span class="${typeClass}" style="font-variation-settings:'wght' 600;">${fmt(h.amount)}</span>
            ${h.isManual ? `<button class="icon-btn del" title="Delete payment" onclick="deleteContribution(${debtIndex}, ${hIdx}); event.stopPropagation(); event.preventDefault();" style="font-size:9px; padding:0 2px;">✕</button>` : ''}
          </div>
        </div>
      `;
    }).join('') || '<div class="text-muted" style="font-size:11px; padding:6px; text-align:center;">No payments logged yet.</div>';

    return `<div class="debt-card" draggable="true" data-debt-index="${debtIndex}" ondragstart="dragStartDebt(event)" ondragover="dragOverDebt(event)" ondrop="dropDebt(event)" ondragend="dragEndDebt(event)">
      <div class="flex-row-between" style="align-items:flex-start;margin-bottom:6px;">
        <div>
          <div class="debt-name">${_escapeDebtHtml(d.name || 'Debt')}</div>
          <div class="debt-meta">${d.type === 'Student' ? `UK student loan · ${String(getUKStudentLoanPlan(d, getStudentLoanSalary(d.person || 0)?.studentLoan) || 'plan1').toUpperCase()} · ${displayedRate.toFixed(1)}% current interest` : `${_escapeDebtHtml(d.lender || d.type || 'Debt')} · ${d.rate || 0}% APR`} · ${_escapeDebtHtml(assignedTo)}</div>
        </div>
        <div class="flex-row gap-6">
          <span class="pill p-debt">${_escapeDebtHtml((d.type || 'other').toLowerCase().replace(/-/g, ' '))}</span>
          <span class="drag-handle" title="Drag to reorder">⠿</span>
          <button class="icon-btn edit" onclick="openEditDebt(${debtIndex})">✎</button>
          <button class="icon-btn del"  onclick="deleteDebt(${debtIndex})">✕</button>
        </div>
      </div>
      <div class="debt-owed val">${fmt(remaining)}</div>
      <div class="text-sm text-muted" style="margin-bottom:4px;">of <span class="val">${fmt(original)}</span> original · ${paidPct.toFixed(0)}% paid</div>
      <div class="prog-outer"><div class="prog-fill" style="width:${paidPct.toFixed(1)}%;background:var(--green);"></div></div>
      <div class="debt-stats">
        <div><div class="ds-lbl">${d.type === 'Student' ? 'Est. payroll' : 'Monthly'}</div><div class="ds-val val">${fmt(displayedMonthly)} <span style="font-size:9px; font-weight:normal; color:var(--muted);">${d.type === 'Student' ? '(Salary-linked)' : d.paymentType === 'manual' ? '(Manual)' : '(Auto)'}</span></div></div>
        <div><div class="ds-lbl">${d.type === 'Student' ? 'Months to write-off' : 'Months left'}</div><div class="ds-val">${monthsLeft ?? '—'}</div></div>
        <div><div class="ds-lbl">Started</div><div class="ds-val">${fmtDate(d.start)}</div></div>
        <div><div class="ds-lbl">${d.type === 'Student' ? 'Write-off date' : 'End date'}</div><div class="ds-val">${fmtDate(d.type === 'Student' ? (d.writeoffDate || d.end) : d.end)}</div></div>
      </div>
      ${d.notes ? `<div style="margin-top:8px; background:var(--surface2); border-radius:6px; padding:7px 10px;" class="text-sm text-muted2">📝 ${_escapeDebtHtml(d.notes)}</div>` : ''}
      
      <!-- Payments History Collapsible Details -->
      <details class="debt-history-details" id="details-${debtIndex}" style="margin-top:10px; border-top:1px solid var(--border); padding-top:8px;" ${window._expandedDebtCards[debtIndex] ? 'open' : ''} ontoggle="onDebtCardToggle(${debtIndex})">
        <summary style="font-size:12px; cursor:pointer; color:var(--muted); font-weight:600; display:flex; justify-content:space-between; align-items:center;">
          <span>📋 Payment History (${historyCount})</span>
          <span style="font-size:10px; font-weight:normal; opacity:0.7;">Click to toggle</span>
        </summary>
        <div style="margin-top:6px; max-height:120px; overflow-y:auto; display:flex; flex-direction:column; gap:4px; border:1px solid var(--border); border-radius:4px;">
          ${historyRows}
        </div>
        
        <div style="display:flex; gap:6px; margin-top:6px;">
          <button class="btn btn-secondary btn-sm" style="flex:1; font-size:10px; padding:4px 0;" onclick="toggleAddContribForm(${debtIndex}, true); event.stopPropagation(); event.preventDefault();">
            ＋ Add payment
          </button>
        </div>

        <!-- Add contribution form inline -->
        <div id="add-contrib-form-${debtIndex}" class="hidden" style="margin-top:8px; border:1px solid var(--border); padding:8px; border-radius:4px; background:var(--bg);">
          <div style="font-weight:600; font-size:11px; margin-bottom:6px;">Add payment</div>
          <div class="grid-2col-sm" style="gap:6px; margin-bottom:6px;">
            <div class="ff money-field" style="margin:0;">
              <label style="font-size:9px;" for="ac-amount-${debtIndex}">Amount</label>
              <input type="text" id="ac-amount-${debtIndex}" oninput="formatMoney(this)" style="padding:4px; font-size:11px;"/>
              <span class="currency" style="font-size:10px; right:4px; top:18px;">£</span>
            </div>
            <div class="ff" style="margin:0;">
              <label style="font-size:9px;" for="ac-date-${debtIndex}">Date</label>
              <input type="date" id="ac-date-${debtIndex}" style="padding:3px; font-size:11px;"/>
            </div>
          </div>
          <div class="grid-2col-sm" style="gap:6px; margin-bottom:6px;">
            <div class="ff" style="margin:0;">
              <label style="font-size:9px;" for="ac-type-${debtIndex}">Type</label>
              <select id="ac-type-${debtIndex}" style="padding:3px; font-size:11px;">
                <option value="extra">Extra / Overpayment</option>
                <option value="regular">Regular payment</option>
              </select>
            </div>
            <div class="ff" style="margin:0;">
              <label style="font-size:9px;" for="ac-method-${debtIndex}">Method</label>
              <select id="ac-method-${debtIndex}" style="padding:3px; font-size:11px;">
                <option value="manual">Manual</option>
                <option value="automatic">Automatic</option>
              </select>
            </div>
          </div>
          <div style="display:flex; justify-content:flex-end; gap:4px;">
            <button class="btn btn-ghost btn-sm" style="font-size:10px; padding:2px 6px;" onclick="toggleAddContribForm(${debtIndex}, false); event.stopPropagation(); event.preventDefault();">Cancel</button>
            <button class="btn btn-primary btn-sm" style="font-size:10px; padding:2px 6px;" onclick="submitContribution(${debtIndex}); event.stopPropagation(); event.preventDefault();">Save</button>
          </div>
        </div>
      </details>
    </div>`;
  }).join('');
}

function toggleAddContribForm(debtIndex, show) {
  const form = document.getElementById(`add-contrib-form-${debtIndex}`);
  if (form) {
    if (show) {
      form.classList.remove('hidden');
      const dateEl = document.getElementById(`ac-date-${debtIndex}`);
      if (dateEl && !dateEl.value) {
        dateEl.value = new Date().toISOString().split('T')[0];
      }
    } else {
      form.classList.add('hidden');
    }
  }
}

function submitContribution(debtIndex) {
  const amountVal = document.getElementById(`ac-amount-${debtIndex}`).value;
  const dateVal = document.getElementById(`ac-date-${debtIndex}`).value;
  const typeVal = document.getElementById(`ac-type-${debtIndex}`).value;
  const methodVal = document.getElementById(`ac-method-${debtIndex}`).value;
  
  const amount = parseMoney(amountVal);
  if (!Number.isFinite(amount) || amount <= 0) {
    toast('Please enter a valid amount.');
    return;
  }
  
  const d = S.debts[debtIndex];
  if (!d) return;
  const currentRemaining = Math.max(0, Number(d.remaining ?? d.total ?? 0) || 0);
  if (amount > currentRemaining) {
    toast('Payment cannot exceed the remaining debt.');
    return;
  }
  
  if (!Array.isArray(d.contributions)) {
    d.contributions = [];
  }
  
  d.contributions.push({
    date: dateVal || new Date().toISOString().split('T')[0],
    amount,
    type: typeVal,
    method: methodVal
  });
  
  const remaining = d.remaining ?? d.total ?? 0;
  d.remaining = Math.max(0, remaining - amount);
  
  save();
  toast('Contribution saved.');
  renderDebts();
  renderOverview();
}

function deleteContribution(debtIndex, historyIndex) {
  const d = S.debts[debtIndex];
  if (!d || !Array.isArray(d.contributions)) return;
  
  const history = getDebtHistory(d);
  const targetContrib = history[historyIndex];
  if (!targetContrib || !targetContrib.isManual) return;
  
  // getDebtHistory retains the source array index so identical payments
  // on the same day can still be deleted independently and accurately.
  const matchIdx = Number.isInteger(targetContrib.contributionIndex)
    ? targetContrib.contributionIndex
    : d.contributions.findIndex(c => c.date === targetContrib.date && c.amount === targetContrib.amount && (c.type || 'extra') === targetContrib.type);
  if (matchIdx >= 0 && matchIdx < d.contributions.length) {
    const removed = d.contributions.splice(matchIdx, 1)[0];
    const remaining = Number(d.remaining ?? d.total ?? 0);
    const total = Math.max(0, Number(d.total ?? remaining) || 0);
    d.remaining = Math.min(total, remaining + Math.max(0, Number(removed.amount) || 0));
    
    save();
    toast('Contribution removed.');
    renderDebts();
    renderOverview();
  }
}

function addDebt() {
  let name = (document.getElementById('dName').value || '').trim();
  const type = document.getElementById('dType').value;
  
  let shared = false;
  let sharedPeople = undefined;
  let person = 0;
  
  if (S.settings.personNames.length > 2) {
    const checkedCheckboxes = Array.from(document.querySelectorAll('.d-person-cb:checked'));
    const checkedIndices = checkedCheckboxes.map(cb => parseInt(cb.value));
    
    if (checkedIndices.length > 1) {
      shared = true;
      sharedPeople = checkedIndices;
    } else if (checkedIndices.length === 1) {
      person = checkedIndices[0];
    } else {
      person = 0;
    }
  } else {
    const personSel = document.getElementById('dPerson').value;
    shared = personSel === 'shared';
    if (!shared) person = parseInt(personSel) || 0;
  }
  
  const total = parseMoney(document.getElementById('dTotal').value) || 0;
  const enteredRemaining = parseMoney(document.getElementById('dRemaining').value);
  const remaining = Number.isFinite(enteredRemaining) ? enteredRemaining : total;
  const studentLoanPlan = type === 'Student' ? document.getElementById('dStudentLoanPlan').value : null;
  const salary = type === 'Student' ? getStudentLoanSalary(person) : null;
  const gross = Math.max(0, Number(salary?.gross || 0) + Number(salary?.bonus || 0));
  const defaultRules = studentLoanPlan ? getStudentLoanRulesForIncome(studentLoanPlan, gross) : null;
  const rateInput = document.getElementById('dRate');
  const enteredRate = parseFloat(rateInput?.value);
  const hasStudentRateOverride = type === 'Student' && rateInput?.dataset.userEdited === 'true';
  const monthly = type === 'Student' ? 0 : (parseMoney(document.getElementById('dMonthly').value) || 0);
  const rate = type === 'Student' ? (hasStudentRateOverride && Number.isFinite(enteredRate) ? enteredRate : Number(defaultRules?.interestRate || 0)) : (enteredRate || 0);
  const start = document.getElementById('dStart').value;
  const end = type === 'Student' ? (document.getElementById('dWriteoffDate')?.value || getEstimatedStudentLoanWriteoffDate(studentLoanPlan, start)) : document.getElementById('dEnd').value;
  const lender = type === 'Student' ? 'Student Loans Company' : (document.getElementById('dLender').value || '').trim();
  const notes = document.getElementById('dNotes').value;
  const paymentType = type === 'Student' ? 'payroll' : document.getElementById('dPaymentType').value;
  
  if (type === 'Student' && shared) { toast('A student loan must be assigned to one person, not shared.'); return; }
  if (type === 'Student' && !name) { name = `Student loan — ${studentLoanPlan.toUpperCase()}`; document.getElementById('dName').value = name; }
  if (!validateRequiredFields([
    'dName',
    { id: 'dTotal', type: 'money' },
  ], 'Please enter name and total amount.')) return;
  if (!isValidDebtBalance(total, remaining)) { toast('Current debt balance must be between £0 and the original balance.'); return; }
  if (!isValidDebtPeriod(start, end, monthly, type === 'Student')) { toast('Enter a valid debt start date and an end date on or after it. A start date is required for monthly payments and student loans.'); return; }
  if (!isValidDebtTerms(monthly, rate, type === 'Student')) { toast('Monthly payments and interest rates must be valid non-negative values; student loan rates must not exceed 15%.'); return; }

  S.debts.push({ 
    name, 
    type, 
    total, 
    remaining, 
    monthly, 
    rate, 
    start, 
    end, 
    lender, 
    notes, 
    person: shared ? undefined : person, 
    shared, 
    sharedPeople,
    studentLoanPlan,
    studentLoanRateOverride: hasStudentRateOverride && Number.isFinite(enteredRate) ? enteredRate : null,
    writeoffDate: type === 'Student' ? end : '',
    paymentType,
    contributions: []
  });
  
  save(); 
  toast(`Added: ${name}`); 
  renderDebts(); 
  renderOverview();
  
  ['dName', 'dTotal', 'dRemaining', 'dMonthly', 'dRate', 'dStart', 'dEnd', 'dWriteoffDate', 'dLender', 'dNotes'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  
  addDebtFormOpen = true; // so toggle closes it
  toggleAddDebtForm();
}

function deleteDebt(i) {
  const deleted = S.debts.splice(i, 1)[0];
  window._lastDeletedDebt = { item: deleted, index: i };
  updateUndoButton('debtsUndoBtn', window._lastDeletedDebt);
  save();
  renderDebts();
  renderOverview();
  toast('Removed');
}

function undoLastDebtDelete() {
  if (!window._lastDeletedDebt) return;
  const { item, index } = window._lastDeletedDebt;
  S.debts.splice(index, 0, item);
  window._lastDeletedDebt = null;
  updateUndoButton('debtsUndoBtn', null);
  save();
  renderDebts();
  renderOverview();
  toast('Restored');
}

function openEditDebt(i) {
  editingDebtIdx = i;
  const d = S.debts[i];
  
  let personSelectorHtml = '';
  if (d.type === 'Student') {
    personSelectorHtml = `
      <div class="ff"><label for="ed-person">Assigned to</label><select id="ed-person" style="width:100%;">
        ${S.settings.personNames.map((p, idx) => `<option value="${idx}" ${(d.person || 0) === idx ? 'selected' : ''}>${_escapeDebtHtml(p)}</option>`).join('')}
      </select></div>`;
  } else if (S.settings.personNames.length > 2) {
    const selectedPeople = d.shared ? (d.sharedPeople || []) : (d.person !== undefined ? [d.person] : [0]);
    personSelectorHtml = `
      <div class="ff full-col">
        <label>Assigned to / Shared with</label>
        <div class="checkbox-group" style="display:flex; flex-direction:column; gap:6px; margin-top:6px; background:var(--surface2); padding:10px; border-radius:var(--radius-sm); border:1px solid var(--border);">
          ${S.settings.personNames.map((name, idx) => `
            <label class="cb-row" style="display:flex; align-items:center; gap:8px; cursor:pointer;">
              <input type="checkbox" name="editDebtPeople[]" class="ed-person-cb" value="${idx}" ${selectedPeople.includes(idx) ? 'checked' : ''} />
              <span style="font-size:13px;">${_escapeDebtHtml(name)}</span>
            </label>
          `).join('')}
        </div>
      </div>
    `;
  } else {
    personSelectorHtml = `
      <div class="ff">
        <label for="ed-person">Assigned to</label>
        <select id="ed-person" style="width:100%;">
          ${S.settings.personNames.length > 1 ? '<option value="shared" ' + (d.shared ? 'selected' : '') + '>Shared (household)</option>' : ''}
          ${S.settings.personNames.map((p, idx) => `
            <option value="${idx}" ${!d.shared && (d.person || 0) === idx ? 'selected' : ''}>${_escapeDebtHtml(p)}</option>
          `).join('')}
        </select>
      </div>
    `;
  }

  const paymentTypeSelectorHtml = `
    <div class="ff">
      <label for="ed-paymentType">Payment method</label>
      <select id="ed-paymentType" style="width:100%;">
        <option value="automatic" ${d.paymentType !== 'manual' ? 'selected' : ''}>Automatic</option>
        <option value="manual" ${d.paymentType === 'manual' ? 'selected' : ''}>Manual</option>
      </select>
    </div>
  `;

  const isStudentLoan = d.type === 'Student';
  const studentPlanOptions = Object.keys(UK_STUDENT_LOAN_RULES).map(plan => `<option value="${plan}"${(getUKStudentLoanPlan(d, getStudentLoanSalary(d.person || 0)?.studentLoan) || 'plan1') === plan ? ' selected' : ''}>${plan === 'postgrad' ? 'Postgraduate' : plan.toUpperCase()}</option>`).join('');
  document.getElementById('editDebtGrid').innerHTML = `
    <div class="ff"><label for="ed-name">Name</label><input type="text" id="ed-name" value="${_escapeDebtHtml(d.name || '')}"/></div>
    <div class="ff"><label for="ed-type">Type</label>
${isStudentLoan
        ? '<select id="ed-type" style="width:100%;" disabled><option value="Student" selected>Student loan</option></select>'
        : `<select id="ed-type" style="width:100%;">${['Loan', 'Mortgage', 'Credit-card', 'Car', 'Other'].map(t => `<option value="${t}"${d.type === t ? ' selected' : ''}>${t}</option>`).join('')}</select>`}
    </div>
    ${personSelectorHtml}
    ${isStudentLoan ? `<div class="ff"><label for="ed-studentPlan">Repayment plan</label><select id="ed-studentPlan">${studentPlanOptions}</select></div>` : paymentTypeSelectorHtml}
    <div class="ff money-field"><label for="ed-total">Original balance</label><input type="text" id="ed-total" value="${d.total ? d.total.toLocaleString('en-GB') : ''}" oninput="formatMoney(this)"/><span class="currency">£</span></div>
    <div class="ff money-field"><label for="ed-remaining">Current balance</label><input type="text" id="ed-remaining" value="${d.remaining ? d.remaining.toLocaleString('en-GB') : (d.total ? d.total.toLocaleString('en-GB') : '')}" oninput="formatMoney(this)"/><span class="currency">£</span></div>
    ${isStudentLoan ? `<div class="ff"><label for="ed-rate">Current annual interest rate (%)</label><input type="number" id="ed-rate" value="${_escapeDebtHtml(d.studentLoanRateOverride ?? '')}" step=".1" min="0" max="15"/></div><div class="ff"><label for="ed-writeoff">Expected write-off date</label><input type="date" id="ed-writeoff" value="${_escapeDebtHtml(d.writeoffDate || d.end || getEstimatedStudentLoanWriteoffDate(d.studentLoanPlan, d.start))}"/></div><p class="field-hint full-col">Repayments are income-linked through payroll. The interest rate can change by plan and circumstances; this is an editable current rate.</p>` : `<div class="ff money-field"><label for="ed-monthly">Monthly payment</label><input type="text" id="ed-monthly" value="${d.monthly ? d.monthly.toLocaleString('en-GB') : ''}" oninput="formatMoney(this)"/><span class="currency">£</span></div><div class="ff"><label for="ed-rate">Interest rate (%)</label><input type="number" id="ed-rate" value="${_escapeDebtHtml(d.rate || '')}" step=".1"/></div>`}
    <div class="ff"><label for="ed-start">${isStudentLoan ? 'First repayment date' : 'Start date'}</label><input type="date" id="ed-start" value="${_escapeDebtHtml(d.start || '')}"/></div>
    ${isStudentLoan ? '' : `<div class="ff"><label for="ed-end">End date</label><input type="date" id="ed-end" value="${_escapeDebtHtml(d.end || '')}"/></div><div class="ff"><label for="ed-lender">Lender</label><input type="text" id="ed-lender" value="${_escapeDebtHtml(d.lender || '')}"/></div>`}
    <div class="ff full-col"><label for="ed-notes">Notes</label><textarea id="ed-notes">${_escapeDebtHtml(d.notes || '')}</textarea></div>`;
  document.getElementById('editDebtModal').classList.remove('hidden');
}

function saveEditDebt() {
  if (editingDebtIdx === null) return;
  const d = S.debts[editingDebtIdx];
  if (!d) return;
  const nextName = document.getElementById('ed-name').value.trim();
  const nextType = document.getElementById('ed-type').value;
  const nextTotal = parseMoney(document.getElementById('ed-total').value);
  const nextRemaining = parseMoney(document.getElementById('ed-remaining').value);
  const monthlyInput = document.getElementById('ed-monthly')?.value ?? '';
  const nextMonthly = nextType === 'Student' ? 0 : (monthlyInput.trim() === '' ? 0 : parseMoney(monthlyInput));
  const rateInput = document.getElementById('ed-rate')?.value ?? '';
  const nextRate = rateInput.trim() === '' ? null : Number(rateInput);
  const nextStart = document.getElementById('ed-start').value;
  const nextStudentPlan = document.getElementById('ed-studentPlan')?.value || getUKStudentLoanPlan(d, getStudentLoanSalary(d.person || 0)?.studentLoan) || 'plan1';
  const nextEnd = nextType === 'Student'
    ? (document.getElementById('ed-writeoff')?.value || getEstimatedStudentLoanWriteoffDate(nextStudentPlan, nextStart))
    : document.getElementById('ed-end').value;
  if (!nextName || !isValidDebtBalance(nextTotal, nextRemaining)) {
    toast('Enter a debt name, an original balance above £0, and a current balance between £0 and the original balance.');
    return;
  }
  if (!isValidDebtPeriod(nextStart, nextEnd, nextMonthly, nextType === 'Student')) { toast('Enter a valid debt start date and an end date on or after it. A start date is required for monthly payments and student loans.'); return; }
  if (!isValidDebtTerms(nextMonthly, nextRate, nextType === 'Student')) {
    toast('Monthly payments and interest rates must be valid non-negative values; student loan rates must not exceed 15%.');
    return;
  }
  d.name = nextName;
  d.type = nextType;
  d.total = nextTotal;
  d.remaining = nextRemaining;
  d.start = nextStart;
  d.notes = document.getElementById('ed-notes').value;
  if (d.type === 'Student') {
    d.studentLoanPlan = nextStudentPlan;
    const editedRate = document.getElementById('ed-rate')?.value ?? '';
    d.studentLoanRateOverride = editedRate === '' ? null : Number(editedRate);
    d.rate = Number.isFinite(d.studentLoanRateOverride) ? d.studentLoanRateOverride : getStudentLoanInterestRateForDebt(d);
    d.writeoffDate = nextEnd;
    d.end = d.writeoffDate;
    d.monthly = 0;
    d.paymentType = 'payroll';
    d.lender = 'Student Loans Company';
  } else {
    d.monthly = parseMoney(document.getElementById('ed-monthly').value) || 0;
    d.rate = parseFloat(document.getElementById('ed-rate').value) || 0;
    d.end = nextEnd;
    d.lender = document.getElementById('ed-lender').value;
    d.paymentType = document.getElementById('ed-paymentType').value;
  }
  
  if (d.type === 'Student') {
    d.shared = false;
    d.person = parseInt(document.getElementById('ed-person')?.value, 10) || 0;
    delete d.sharedPeople;
  } else if (S.settings.personNames.length > 2) {
    const checkedCheckboxes = Array.from(document.querySelectorAll('.ed-person-cb:checked'));
    const checkedIndices = checkedCheckboxes.map(cb => parseInt(cb.value));
    if (checkedIndices.length > 1) {
      d.shared = true;
      d.sharedPeople = checkedIndices;
      delete d.person;
    } else if (checkedIndices.length === 1) {
      d.shared = false;
      delete d.sharedPeople;
      d.person = checkedIndices[0];
    } else {
      d.shared = false;
      delete d.sharedPeople;
      d.person = 0;
    }
  } else {
    const personSel = document.getElementById('ed-person').value;
    d.shared = personSel === 'shared';
    if (d.shared) {
      delete d.person;
      delete d.sharedPeople;
    } else {
      d.person = parseInt(personSel, 10) || 0;
      delete d.sharedPeople;
    }
  }
  
  save(); 
  closeModal('editDebtModal'); 
  renderDebts(); 
  toast('Saved');
}

let draggedDebtIndex = -1;

function dragStartDebt(e) {
  draggedDebtIndex = parseInt(e.target.closest('[data-debt-index]').dataset.debtIndex);
  e.target.closest('.debt-card').style.opacity = '0.5';
  e.dataTransfer.effectAllowed = 'move';
}

function dragOverDebt(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  const card = e.target.closest('.debt-card');
  if (card) card.style.borderTop = '2px solid var(--accent)';
}

function dropDebt(e) {
  e.preventDefault();
  const targetCard = e.target.closest('.debt-card');
  if (!targetCard) return;
  const targetIndex = parseInt(targetCard.dataset.debtIndex);
  if (draggedDebtIndex !== targetIndex && draggedDebtIndex !== -1) {
    const debt = S.debts[draggedDebtIndex];
    S.debts.splice(draggedDebtIndex, 1);
    S.debts.splice(targetIndex, 0, debt);
    save();
    renderDebts();
  }
}

function dragEndDebt(e) {
  document.querySelectorAll('.debt-card').forEach(card => {
    card.style.opacity = '1';
    card.style.borderTop = '';
  });
  draggedDebtIndex = -1;
}
