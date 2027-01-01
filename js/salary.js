// ── Salary & UK tax ──────────────────────────────────
// JS: SALARY (UK tax calculation)
// ═══════════════════════════════════════════════════

function calcUKTax(gross, pensionPct, bonus, studentLoanPlans = 'none') {
  gross = Number(gross) || 0;
  bonus = Number(bonus) || 0;
  const pensionAmt = gross * (pensionPct || 0) / 100;
  const taxable = Math.max(0, gross - pensionAmt); // simplified: ignoring salary sacrifice nuance
  const totalIncome = taxable + (bonus || 0);
  const grossTotalIncome = Math.max(0, gross + (bonus || 0));

  // Income tax. The personal allowance tapers by £1 for every £2 above £100,000.
  let incomeTax = 0;
  UK_TAX.bands.forEach(band => {
    const from = band.from, to = Math.min(band.to, totalIncome);
    if (to > from && totalIncome > from) incomeTax += Math.max(0, to - from) * band.rate / 100;
  });
  const allowanceTaper = Math.min(Number(UK_TAX.personalAllowance || 12570), Math.max(0, totalIncome - 100000) / 2);
  incomeTax += allowanceTaper * 0.40;

  // NI and student-loan deductions use gross pay; ordinary pension contributions
  // reduce income tax here but do not reduce NI or loanable pay (salary sacrifice
  // needs its own explicit input before it can be modelled differently).
  const niIncome = Math.max(0, gross + (bonus || 0));
  const ptAnnual = UK_TAX.ni.ptWeekly * 52;
  const uelAnnual = UK_TAX.ni.uelWeekly * 52;
  let ni = 0;
  if (niIncome > ptAnnual) ni += Math.max(0, Math.min(niIncome, uelAnnual) - ptAnnual) * UK_TAX.ni.mainRate / 100;
  if (niIncome > uelAnnual) ni += (niIncome - uelAnnual) * UK_TAX.ni.upperRate / 100;

  // Student loan repayments are salary deductions, separate from ordinary debt instalments.
  const plans = [...new Set((Array.isArray(studentLoanPlans) ? studentLoanPlans : [studentLoanPlans])
    .filter(plan => plan && plan !== 'none'))];
  const slRepayment = plans.reduce((sum, plan) => {
    const rules = typeof UK_STUDENT_LOAN_RULES !== 'undefined' ? UK_STUDENT_LOAN_RULES[plan] : null;
    return rules ? sum + Math.max(0, niIncome - Number(rules.threshold || 0)) * Number(rules.rate || 0) / 100 : sum;
  }, 0);

  const totalDeductions = incomeTax + ni + pensionAmt + slRepayment;
  const takeHome = gross + (bonus || 0) - totalDeductions;
  return { gross, bonus: bonus || 0, totalIncome, grossTotalIncome, pensionAmt, incomeTax, ni, slRepayment, totalDeductions, takeHome, takeHomeMonthly: takeHome / 12 };
}

let currentPersonIdx = 0;
let selectedPerks = [];

function isValidSalaryGross(gross) {
  return Number.isFinite(Number(gross)) && Number(gross) > 0;
}

function isValidSalaryPercentages(pensionPct, employerPension) {
  return [pensionPct, employerPension].every(value => Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 100);
}

function isValidSalaryDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isValidSalaryPeriod(startDate, endDate, ongoing) {
  return isValidSalaryDate(startDate) && (ongoing || (isValidSalaryDate(endDate) && endDate >= startDate));
}

function hasValidSalaryBonuses(bonuses) {
  return Array.isArray(bonuses) && bonuses.every(bonus =>
    bonus && Number.isFinite(Number(bonus.amount)) && Number(bonus.amount) >= 0 &&
    (!bonus.date || isValidSalaryDate(bonus.date))
  );
}

function normalizeSalaryRecord(sal) {
  if (!sal || typeof sal !== 'object') return sal;
  if (!Array.isArray(sal.bonuses)) {
    sal.bonuses = (sal.bonus > 0) ? [{ amount: sal.bonus, date: '', label: '' }] : [];
  }
  if (sal.ongoing === undefined) sal.ongoing = !sal.endDate;
  sal.bonus = (sal.bonuses || []).reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
  return sal;
}

function getSalaryBonuses(sal) {
  if (!sal) return [];
  if (!Array.isArray(sal.bonuses)) normalizeSalaryRecord(sal);
  return sal.bonuses || [];
}

function getSalaryBonusTotal(sal) {
  return getSalaryBonuses(sal).reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
}

function getSalaryStudentLoanPlans(sal) {
  if (!sal) return 'none';
  const linked = (S.debts || []).filter(debt => debt.type === 'Student'
    && !debt.shared && Number(debt.person || 0) === Number(sal.person || 0))
    .map(debt => getUKStudentLoanPlan(debt, sal.studentLoan)).filter(Boolean);
  return linked.length ? [...new Set(linked)] : (sal.studentLoan || 'none');
}

function formatSalaryPayDayLabel(sal) {
  if (!sal || !sal.payDay) return '—';
  if (sal.payDay === 'custom') {
    const d = sal.payDayCustom;
    return d ? `Day ${d} of month` : (PAY_DAY_OPTIONS.find(o => o.value === 'custom')?.label || 'Custom day');
  }
  return escSalaryText(PAY_DAY_OPTIONS.find(o => o.value === sal.payDay)?.label || sal.payDay);
}

function formatSalaryBonusSummary(sal) {
  const total = getSalaryBonusTotal(sal);
  if (!total) return '—';
  const n = getSalaryBonuses(sal).length;
  return n > 1 ? `${fmt(total)} (${n})` : fmt(total);
}

function resolveSalaryPayDay(sal) {
  if (!sal) return '';
  if (sal.payDay === 'custom' && sal.payDayCustom) return String(sal.payDayCustom);
  return sal.payDay || '';
}

function toggleSalaryOngoing(mode) {
  const ongoing = document.getElementById(mode === 'add' ? 'salOngoing' : 'es-ongoing');
  const wrap = document.getElementById(mode === 'add' ? 'salEndDateWrap' : 'esEndDateWrap');
  if (!ongoing || !wrap) return;
  wrap.classList.toggle('hidden', !!ongoing.checked);
  wrap.classList.toggle('is-muted', !!ongoing.checked);
  if (ongoing.checked) {
    const end = wrap.querySelector('input[type=\"date\"]');
    if (end) end.value = '';
  }
}

function toggleSalaryPayDayCustom(mode) {
  const sel = document.getElementById(mode === 'add' ? 'salPayDay' : 'es-payDay');
  const wrap = document.getElementById(mode === 'add' ? 'salPayDayCustomWrap' : 'esPayDayCustomWrap');
  if (!sel || !wrap) return;
  wrap.classList.toggle('hidden', sel.value !== 'custom');
}

function _salaryBonusListId(mode) {
  return mode === 'add' ? 'salBonusesList' : 'esBonusesList';
}

function _salaryBonusRowHtml(mode, b, i) {
  const amt = b.amount ? Number(b.amount).toLocaleString('en-GB') : '';
  const label = escSalaryAttr(b.label || '');
  return `
    <div class="sal-bonus-row" data-bonus-idx="${i}">
      <div class="ff money-field"><label>Amount</label>
        <input type="text" data-bonus-amount value="${amt}" placeholder="0" oninput="formatMoney(this)"/><span class="currency">£</span></div>
      <div class="ff"><label>Payment date</label><input type="date" data-bonus-date value="${escSalaryAttr(b.date || '')}"/></div>
      <div class="ff"><label>Label</label><input type="text" data-bonus-label value="${label}" placeholder="e.g. Q1 bonus"/></div>
      <button type="button" class="icon-btn del sal-bonus-remove" onclick="removeSalaryBonusRow('${mode}', ${i})" title="Remove">✕</button>
    </div>`;
}

function renderSalaryBonusRows(mode, bonuses) {
  const list = document.getElementById(_salaryBonusListId(mode));
  if (!list) return;
  const rows = bonuses && bonuses.length ? bonuses : [];
  if (!rows.length) {
    list.innerHTML = '<p class="text-sm text-muted" style="margin:0 0 8px;">No bonuses yet — use + Add bonus.</p>';
    return;
  }
  list.innerHTML = rows.map((b, i) => _salaryBonusRowHtml(mode, b, i)).join('');
}

function addSalaryBonusRow(mode) {
  const list = document.getElementById(_salaryBonusListId(mode));
  if (!list) return;
  const hint = list.querySelector('p.text-muted');
  if (hint) hint.remove();
  const current = readSalaryBonusRows(mode);
  current.push({ amount: '', date: '', label: '' });
  renderSalaryBonusRows(mode, current);
}

function removeSalaryBonusRow(mode, idx) {
  const current = readSalaryBonusRows(mode);
  current.splice(idx, 1);
  renderSalaryBonusRows(mode, current);
}

function parseSalaryBonusAmount(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return 0;
  const amount = parseMoney(raw);
  return Number.isFinite(Number(amount)) ? Number(amount) : NaN;
}

function readSalaryBonusRows(mode) {
  const list = document.getElementById(_salaryBonusListId(mode));
  if (!list) return [];
  return [...list.querySelectorAll('.sal-bonus-row')].map(row => ({
    amount: parseSalaryBonusAmount(row.querySelector('[data-bonus-amount]')?.value),
    date: row.querySelector('[data-bonus-date]')?.value || '',
    label: (row.querySelector('[data-bonus-label]')?.value || '').trim()
  }));
}

function readSalaryPayDayCustom(mode) {
  const el = document.getElementById(mode === 'add' ? 'salPayDayCustom' : 'esPayDayCustom');
  const n = Number(el?.value);
  return Number.isInteger(n) && n >= 1 && n <= 31 ? n : null;
}

function initSalaryAddForm() {
  toggleSalaryOngoing('add');
  toggleSalaryPayDayCustom('add');
  if (!document.getElementById('salBonusesList')?.querySelector('.sal-bonus-row')) {
    renderSalaryBonusRows('add', []);
  }
}

function getTaxBand(gross) {
  for (const band of UK_TAX.bands) {
    if (gross >= band.from && gross < band.to) {
      return band;
    }
  }
  return UK_TAX.bands[UK_TAX.bands.length - 1]; // Additional rate
}

function renderPerksSelector() {
  const container = document.getElementById('salPerksContainer');
  if (!container) return;
  container.innerHTML = SALARY_PERKS.map(perk => `
    <label class="perk-chip ${selectedPerks.includes(perk.value) ? 'selected' : ''}">
      <input type="checkbox" value="${perk.value}"
        ${selectedPerks.includes(perk.value) ? 'checked' : ''}
        onchange="togglePerk('${perk.value}', 'add')">
      <span>${perk.value === 'other' ? perk.label : `${perk.icon} ${perk.label}`}</span>
    </label>
  `).join('') + renderOtherPerkInput('add');
}

function togglePerk(perkValue, mode = 'add') {
  const index = selectedPerks.indexOf(perkValue);
  if (index > -1) selectedPerks.splice(index, 1);
  else selectedPerks.push(perkValue);

  const containerId = mode === 'edit' ? 'esPerksContainer' : 'salPerksContainer';
  const container = document.getElementById(containerId);
  const checkbox = container?.querySelector(`input[type="checkbox"][value="${perkValue}"]`);
  if (checkbox) {
    checkbox.checked = selectedPerks.includes(perkValue);
    checkbox.closest('.perk-chip')?.classList.toggle('selected', checkbox.checked);
  }

  const otherId = mode === 'edit' ? 'esOtherPerk' : 'salOtherPerk';
  const otherField = document.getElementById(otherId);
  if (perkValue === 'other') {
    if (selectedPerks.includes('other') && !otherField) {
      const wrap = document.createElement('div');
      wrap.innerHTML = renderOtherPerkInput(mode, mode === 'edit' ? (S.salaries[editingSalaryIdx]?.otherPerkLabel || '') : '');
      container?.appendChild(wrap.firstElementChild);
    } else if (!selectedPerks.includes('other')) {
      otherField?.closest('.perk-other-field')?.remove();
    }
  }
}

function renderOtherPerkInput(mode, value = '') {
  if (!selectedPerks.includes('other')) return '';
  const id = mode === 'edit' ? 'esOtherPerk' : 'salOtherPerk';
  return `<div class="ff perk-other-field"><label>Other perk</label><input type="text" id="${id}" value="${escSalaryAttr(value)}" placeholder="Add one or more options, separated by commas" /></div>`;
}

function escSalaryAttr(value) {
  return String(value || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function populatePayDayOptions() {
  const select = document.getElementById('salPayDay');
  if (!select) return;
  select.innerHTML = '<option value="">Select pay day...</option>' +
    PAY_DAY_OPTIONS.map(opt => `<option value="${opt.value}">${opt.label}</option>`).join('');
}

function renderSalary() {
  document.getElementById('salaryAddToggle')?.classList.remove('hidden');
  document.getElementById('freelanceAddToggle')?.classList.add('hidden');
  (S.salaries || []).forEach(normalizeSalaryRecord);

  // Populate person dropdown
  const personSel = document.getElementById('salPerson');
  if (S.settings.personNames && S.settings.personNames.length > 0) {
    personSel.innerHTML = S.settings.personNames.map((p, i) => `<option value="${i}">${escSalaryText(p)}</option>`).join('');
    personSel.value = currentPersonIdx;
  } else {
    personSel.innerHTML = '<option value="">No people configured</option>';
  }

  // Populate pay day options
  populatePayDayOptions();

  // Reset perks selection
  selectedPerks = [];
  renderPerksSelector();

  // Render person tabs
  const tabsEl = document.getElementById('personTabs');
  const allPeople = S.settings.personNames && S.settings.personNames.length > 0 ? [...S.settings.personNames] : [];
  if (allPeople.length > 1) allPeople.push('Household');

  if (allPeople.length > 1) {
    tabsEl.innerHTML = allPeople.map((p, i) => {
      const isHousehold = i === allPeople.length - 1;
      return `<button class="person-btn ${currentPersonIdx === i ? 'active' : ''}" onclick="switchPerson(${i})">${isHousehold ? '📊 ' + escSalaryText(p) : escSalaryText(p)}</button>`;
    }).join('');
  } else { tabsEl.innerHTML = ''; currentPersonIdx = 0; }

  // Get content based on current view
  const el = document.getElementById('salaryContent');
  const isHousehold = S.settings.personNames && S.settings.personNames.length > 1 && currentPersonIdx === S.settings.personNames.length;

  if (isHousehold) {
    renderHouseholdSalary(el);
  } else {
    renderPersonSalary(el, currentPersonIdx);
  }

  initSalaryAddForm();
}

function switchSalaryIncomeTab(tab, button) {
  const employment = document.getElementById('salaryEmploymentContent');
  const freelance = document.getElementById('salaryFreelanceContent');
  if (employment) employment.classList.toggle('hidden', tab !== 'employment');
  if (freelance) freelance.classList.toggle('hidden', tab !== 'freelance');
  document.querySelectorAll('#salaryContent .salary-income-tab').forEach(el => {
    const active = el === button;
    el.classList.toggle('active', active);
    el.setAttribute('aria-selected', String(active));
    el.tabIndex = active ? 0 : -1;
  });
  document.getElementById('salaryAddToggle')?.classList.toggle('hidden', tab === 'freelance');
  document.getElementById('freelanceAddToggle')?.classList.toggle('hidden', tab !== 'freelance');
  if (tab === 'freelance') renderInvoiceList();
}

function switchPerson(idx) {
  currentPersonIdx = idx;
  renderSalary();
}
function getTaxCodeCard() {
  const taxCode = S.settings.taxCode || '1257L'; // Default UK tax code
  const sal = S.salaries.length ? S.salaries[S.salaries.length - 1] : null;

  // Existing estimate logic retained pending approval of the separate tax-code review item.
  let estimatedCode = taxCode;
  if (sal && sal.gross) {
    if (sal.gross <= 12570) estimatedCode = '1257L';
    else if (sal.gross <= 50270) estimatedCode = '1257L';
    else if (sal.gross <= 125140) estimatedCode = 'D0';
    else estimatedCode = 'D1';
  }

  return `<div class="sal-card"><div class="sal-label">Tax Code</div><div class="sal-val val" style="color:var(--accent);">${estimatedCode}</div><div class="sal-sub">HMRC · ${UK_TAX_YEAR_LABEL}</div></div>`;
}

function getFreelanceProfitThisTaxYear(personIdx) {
  const now = new Date();
  const taxYearStart = new Date(now.getFullYear() - (now.getMonth() < 3 ? 1 : 0), 3, 6).toISOString().slice(0, 10);
  return Math.max(0, (S.invoices || []).filter(inv => Number(inv.person || 0) === Number(personIdx) && inv.status === 'paid' && (inv.paymentDate || inv.dueDate || inv.issueDate || inv.createdDate || '') >= taxYearStart)
    .reduce((sum, inv) => sum + Number(inv.amount || 0) - Number(inv.allowableCosts || 0), 0));
}

function renderPersonSalary(el, personIdx) {
  const personSals = S.salaries.filter(s => (s.person || 0) === personIdx).sort((a,b)=>(a.startDate||'').localeCompare(b.startDate||''));

  if (!personSals.length) {
    const personName = S.settings.personNames && S.settings.personNames[personIdx] ? S.settings.personNames[personIdx] : 'this person';
    el.innerHTML = `<div class="salary-income-tabs" role="tablist" aria-label="Salary income sections"><button type="button" id="salaryEmploymentTab" class="salary-income-tab active" role="tab" aria-selected="true" aria-controls="salaryEmploymentContent" tabindex="0" onclick="switchSalaryIncomeTab('employment',this)">Salary &amp; PAYE</button><button type="button" id="salaryFreelanceTab" class="salary-income-tab" role="tab" aria-selected="false" aria-controls="salaryFreelanceContent" tabindex="-1" onclick="switchSalaryIncomeTab('freelance',this)">Freelance income</button></div><div id="salaryEmploymentContent" role="tabpanel" aria-labelledby="salaryEmploymentTab" tabindex="0"><div class="empty"><div class="ei">◈</div><p>No salary added for ${escSalaryText(personName)}. You can still track freelance work in the Freelance income tab.</p></div></div><div id="salaryFreelanceContent" class="hidden" role="tabpanel" aria-labelledby="salaryFreelanceTab" tabindex="0">${renderFreelanceIncomePanel(personIdx)}</div>`;
    setTimeout(() => renderInvoiceList(), 0);
    return;
  }

  const orderedSals = [...personSals].sort((a,b)=>(a.startDate||'').localeCompare(b.startDate||''));
  const today = new Date();
  const todayKey = [today.getFullYear(), String(today.getMonth()+1).padStart(2,'0'), String(today.getDate()).padStart(2,'0')].join('-');
  const activeSal = orderedSals.filter(record => (!record.startDate || record.startDate <= todayKey) && (record.endDate ? record.endDate >= todayKey : record.ongoing !== false)).pop();
  const hasActiveSalary = !!activeSal;
  const sal = activeSal || orderedSals[orderedSals.length-1];
  const bonusTotal = getSalaryBonusTotal(sal);
  const calc = calcUKTax(sal.gross || 0, sal.pensionPct || 0, bonusTotal, getSalaryStudentLoanPlans(sal));
  const taxBand = getTaxBand(calc.totalIncome);
  const bonusBreakdown = getSalaryBonuses(sal).length > 1
    ? getSalaryBonuses(sal).map(b =>
      `<div style="font-size:11px;color:var(--muted2);margin-top:4px;">${escSalaryText(b.label || 'Bonus')}${b.date ? ' · ' + fmtDate(b.date) : ''}: ${fmt(b.amount)}</div>`
    ).join('') : '';

  const salaryReferenceLabel = hasActiveSalary ? 'Gross salary' : (sal.startDate && sal.startDate > todayKey ? 'Next scheduled salary' : 'Last recorded salary');
  const freelanceProfit = getFreelanceProfitThisTaxYear(personIdx);
  const combinedIncomeGross = calc.grossTotalIncome + freelanceProfit;
  el.innerHTML = `
    <div class="combined-income-strip" aria-label="Combined PAYE and freelance income"><div><span>PAYE gross income</span><strong class="val">${fmt(calc.grossTotalIncome)}</strong></div><div><span>Freelance profit this tax year</span><strong class="val">${fmt(freelanceProfit)}</strong></div><div class="combined-income-total"><span>Combined income</span><strong class="val">${fmt(combinedIncomeGross)}</strong></div></div>
    ${!hasActiveSalary ? `<div class="alert alert-amber" style="margin-bottom:12px;">No salary record is active today. Figures below are based on the ${sal.startDate && sal.startDate > todayKey ? 'next scheduled' : 'most recent'} record and are not a current-pay estimate.</div>` : ''}
    <div class="salary-income-tabs" role="tablist" aria-label="Salary income sections"><button type="button" id="salaryEmploymentTab" class="salary-income-tab active" role="tab" aria-selected="true" aria-controls="salaryEmploymentContent" tabindex="0" onclick="switchSalaryIncomeTab('employment',this)">Salary &amp; PAYE</button><button type="button" id="salaryFreelanceTab" class="salary-income-tab" role="tab" aria-selected="false" aria-controls="salaryFreelanceContent" tabindex="-1" onclick="switchSalaryIncomeTab('freelance',this)">Freelance income</button></div><div id="salaryEmploymentContent" role="tabpanel" aria-labelledby="salaryEmploymentTab" tabindex="0"><div class="sal-breakdown-grid"><div class="sal-card take-home-primary"><div class="sal-label">Take-home (monthly)</div><div class="sal-val pos val">${fmt(calc.takeHomeMonthly)}</div><div class="sal-sub">approximate</div></div>
      <div class="sal-card"><div class="sal-label">${salaryReferenceLabel}</div><div class="sal-val val">${fmt(calc.gross)}</div><div class="sal-sub">per year · ${escSalaryText(sal.employer || '—')}</div></div>
      <div class="sal-card"><div class="sal-label">Bonus</div><div class="sal-val val">${fmt(calc.bonus)}</div><div class="sal-sub">${getSalaryBonuses(sal).length > 1 ? getSalaryBonuses(sal).length + ' payments' : 'annual'}</div>${bonusBreakdown}</div>
            ${getTaxCodeCard()}
      <div class="sal-card"><div class="sal-label">Total income</div><div class="sal-val val">${fmt(calc.grossTotalIncome)}</div><div class="sal-sub">gross salary + bonus · before pension</div></div>
      <div class="sal-card"><div class="sal-label">Income tax</div><div class="sal-val neg val">${fmt(calc.incomeTax)}</div><div class="sal-sub">PAYE ${UK_TAX_YEAR_LABEL}</div></div>
      <div class="sal-card"><div class="sal-label">National Insurance</div><div class="sal-val neg val">${fmt(calc.ni)}</div><div class="sal-sub">employee NI</div></div>
      <div class="sal-card"><div class="sal-label">Pension (yours)</div><div class="sal-val val">${fmt(calc.pensionAmt)}</div><div class="sal-sub">${sal.pensionPct || 0}% of gross</div></div>
      <div class="sal-card"><div class="sal-label">Employer pension</div><div class="sal-val pos val">${fmt((sal.gross||0)*(sal.employerPension||0)/100)}</div><div class="sal-sub">${sal.employerPension||0}% · annual contribution</div></div>
      <div class="sal-card border-green"><div class="sal-label">Take-home (annual)</div><div class="sal-val pos val">${fmt(calc.takeHome)}</div><div class="sal-sub">after tax, NI & student loan</div></div>
      
    </div>

    <p class="text-sm text-muted" style="margin:0 0 14px;">Estimate assumes pension contributions reduce taxable pay but are not salary sacrifice. Relief-at-source and salary-sacrifice schemes can produce different PAYE, National Insurance and student-loan deductions.</p>

    <div class="tax-band-indicator" style="margin-bottom:16px;padding:12px;border-radius:8px;background:${taxBand.color}15;border:1px solid ${taxBand.color}40;">
      <div style="display:flex;align-items:center;gap:8px;">
        <span class="band-dot" style="background:${taxBand.color};width:12px;height:12px;border-radius:50%;"></span>
        <span style="font-weight:600;color:${taxBand.color};">Tax band: ${taxBand.name}</span>
        <span style="margin-left:auto;font-size:12px;color:var(--muted2);">${taxBand.rate}% rate on income above ${fmt(taxBand.from)}</span>
      </div>
    </div>

    <div class="grid-2col mb-16">
      <div class="card">
        <div class="card-header"><span class="card-title">UK tax bands 2026/27</span></div>
        <table class="tax-band-table">
          ${UK_TAX.bands.map(b => {
            const from = b.from, to = Math.min(b.to, calc.totalIncome);
            const taxable = Math.max(0, to - from);
            const amt = taxable * b.rate / 100;
            if (calc.totalIncome < b.from) return '';
            return `<tr><td><span class="band-dot" style="background:${b.color};"></span>${b.name}</td><td class="text-sm text-muted">${fmt(b.from)} – ${b.to === Infinity ? 'above' : fmt(b.to)}</td><td class="font-semibold">${b.rate}%</td><td class="font-semibold val" style="color:${b.rate > 0 ? 'var(--red)' : 'var(--green)'};">${b.rate > 0 ? '-' + fmt(amt) : '✓ Tax-free'}</td></tr>`;
          }).join('')}
        </table>
        ${renderTaxBandsWithGaps(calc)}
        ${renderBenefitsMatrix(personIdx, calc.totalIncome)}
      </div>
      <div class="card">
        <div class="card-header"><span class="card-title">Annual breakdown</span></div>
        <div class="sal-chart-wrap"><canvas id="salChart"></canvas></div>
        <div class="sal-chart-labels" id="salChartLabels"></div>
      </div>
    </div>

<div class="section-label">Salary timeline · ${escSalaryText(S.settings.personNames && S.settings.personNames[personIdx] ? S.settings.personNames[personIdx] : 'Person')}</div>
    ${renderSalaryTimeline(el, personIdx)}

    <div class="section-label">Salary history · ${escSalaryText(S.settings.personNames && S.settings.personNames[personIdx] ? S.settings.personNames[personIdx] : 'Person')}</div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Employer</th><th>Gross</th><th>Bonus</th><th>Take-home/mo</th><th>Pay day</th><th>Perks</th><th>Started</th><th>Status</th><th></th></tr></thead>
        <tbody>
          ${[...personSals].sort((a,b)=>(b.startDate||'').localeCompare(a.startDate||'')).map((s, i) => {
    const c = calcUKTax(s.gross || 0, s.pensionPct || 0, getSalaryBonusTotal(s), getSalaryStudentLoanPlans(s));
    const payDayLabel = formatSalaryPayDayLabel(s);
    const perksDisplay = s.perks && s.perks.length > 0
      ? s.perks.slice(0, 3).map(p => SALARY_PERKS.find(perk => perk.value === p)?.icon || '').join(' ') + (s.perks.length > 3 ? ` +${s.perks.length - 3}` : '')
      : '—';
    return `<tr>
              <td class="font-semibold">${escSalaryText(s.employer || '—')}${s.jobTitle ? '<div class="text-sm text-muted2">'+escSalaryText(s.jobTitle)+'</div>' : ''}</td>
              <td class="val">${fmt(s.gross)}</td>
              <td class="val">${formatSalaryBonusSummary(s)}</td>
              <td class="pos val">${fmt(c.takeHomeMonthly)}</td>
              <td class="text-sm">${payDayLabel}</td>
              <td class="text-sm">${perksDisplay}</td>
              <td>${fmtDate(s.startDate)}</td>
              <td><span class="pill ${s.ongoing !== false ? 'p-income' : 'p-payment'}">${s.ongoing !== false ? 'Ongoing' : fmtDate(s.endDate)}</span></td>
              <td>
                <button class="icon-btn edit" onclick="openEditSalary(${S.salaries.indexOf(s)})">✎</button>
                <button class="icon-btn del" onclick="deleteSalary(${S.salaries.indexOf(s)})">✕</button>
              </td>
            </tr>`;
  }).join('')}
        </tbody>
      </table>
    </div>
    ${sal.notes ? `<div style="padding:10px 14px;background:var(--surface2);border-radius:var(--radius-sm);font-size:12px;color:var(--muted2);" class="mb-16">📝 ${escSalaryText(sal.notes)}</div>` : ''}
    </div><div id="salaryFreelanceContent" class="hidden" role="tabpanel" aria-labelledby="salaryFreelanceTab" tabindex="0">${renderFreelanceIncomePanel(personIdx)}</div>`;

  setTimeout(() => {
    const ctx = document.getElementById('salChart');
    if (!ctx) return;
    if (window._salChart) window._salChart.destroy();
    const chartParts = [
      { label: 'Take-home', value: Math.round(calc.takeHome), color: '#0a8f5c' },
      { label: 'Income tax', value: Math.round(calc.incomeTax), color: '#cc3333' },
      { label: 'NI', value: Math.round(calc.ni), color: '#1d6fca' },
      { label: 'Pension', value: Math.round(calc.pensionAmt), color: '#034694' },
    ];
    const chartTotal = chartParts.reduce((sum, item) => sum + item.value, 0) || 1;
    window._salChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: chartParts.map(p => p.label),
        datasets: [{ data: chartParts.map(p => p.value), backgroundColor: chartParts.map(p => p.color), borderWidth: 0 }]
      },
      options: { responsive: true, maintainAspectRatio: false, cutout: '66%', plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => `${ctx.label}: ${fmt(ctx.parsed)} (${((ctx.parsed / chartTotal) * 100).toFixed(1)}%)` } } } }
    });
    const labelEl = document.getElementById('salChartLabels');
    if (labelEl) {
      labelEl.innerHTML = chartParts.map(part => `
        <div class="sal-chart-label">
          <span class="sal-chart-dot" style="background:${part.color};"></span>
          <span>${part.label}</span>
          <strong class="val">${fmt(part.value)}</strong>
          <em>${((part.value / chartTotal) * 100).toFixed(1)}%</em>
        </div>`).join('');
    }
    renderInvoiceList();
  }, 50);
}

function renderHouseholdSalary(el) {
  const hhSals = S.salaries;
  if (!hhSals.length) {
    el.innerHTML = `<div class="empty"><div class="ei">◈</div><p>No salaries added yet.</p></div>`;
    return;
  }

  const totals = { gross: 0, bonus: 0, incomeTax: 0, ni: 0, pensionAmt: 0, slRepayment: 0, takeHome: 0 };
  const breakdowns = [];

  if (S.settings.personNames && S.settings.personNames.length > 0) {
    S.settings.personNames.forEach((p, i) => {
      const personSals = S.salaries.filter(s => (s.person || 0) === i);
      if (!personSals.length) return;
      const sal = personSals.filter(s=>s.ongoing!==false&&(!s.startDate||s.startDate<=new Date().toISOString().slice(0,10))).pop() || personSals[personSals.length-1];
      const calc = calcUKTax(sal.gross || 0, sal.pensionPct || 0, getSalaryBonusTotal(sal), getSalaryStudentLoanPlans(sal));
      totals.gross += calc.gross;
      totals.bonus += calc.bonus;
      totals.incomeTax += calc.incomeTax;
      totals.ni += calc.ni;
      totals.pensionAmt += calc.pensionAmt;
      totals.slRepayment += calc.slRepayment;
      totals.takeHome += calc.takeHome;
      breakdowns.push({ person: p, calc });
    });
  }

  el.innerHTML = `
    <div class="sal-breakdown-grid">
      <div class="sal-card"><div class="sal-label">Combined gross</div><div class="sal-val val">${fmt(totals.gross)}</div><div class="sal-sub">per year</div></div>
      <div class="sal-card"><div class="sal-label">Combined bonus</div><div class="sal-val val">${fmt(totals.bonus)}</div><div class="sal-sub">annual</div></div>
      <div class="sal-card"><div class="sal-label">Combined income</div><div class="sal-val val">${fmt(totals.gross + totals.bonus)}</div><div class="sal-sub">salary + bonus</div></div>
      <div class="sal-card"><div class="sal-label">Income tax</div><div class="sal-val neg val">${fmt(totals.incomeTax)}</div><div class="sal-sub">combined PAYE</div></div>
      <div class="sal-card"><div class="sal-label">National Insurance</div><div class="sal-val neg val">${fmt(totals.ni)}</div><div class="sal-sub">combined NI</div></div>
      <div class="sal-card"><div class="sal-label">Student loan repayments</div><div class="sal-val neg val">${fmt(totals.slRepayment)}</div><div class="sal-sub">linked plan deductions</div></div>
      <div class="sal-card"><div class="sal-label">Pensions</div><div class="sal-val val">${fmt(totals.pensionAmt)}</div><div class="sal-sub">combined</div></div>
      <div class="sal-card" style="border-color:var(--green);"><div class="sal-label">Combined take-home (annual)</div><div class="sal-val pos val">${fmt(totals.takeHome)}</div><div class="sal-sub">after tax, NI & student loans</div></div>
      <div class="sal-card" style="border-color:var(--green);"><div class="sal-label">Combined take-home (monthly)</div><div class="sal-val pos val">${fmt(totals.takeHome / 12)}</div><div class="sal-sub">approximate</div></div>
    </div>

    <div class="card" style="margin-bottom:16px;">
      <div class="card-header"><span class="card-title">Household breakdown</span></div>
      <table class="tax-band-table">
        <thead><tr><th>Person</th><th>Gross</th><th>Take-home/mo</th></tr></thead>
        <tbody>
          ${breakdowns.map(bd => `<tr>
            <td style="font-variation-settings:'wght' 600;">${escSalaryText(bd.person)}</td>
            <td class="val">${fmt(bd.calc.gross)}</td>
            <td class="pos val">${fmt(bd.calc.takeHomeMonthly)}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}

function toggleHousehold() {
  S.settings.household = document.getElementById('householdToggle').checked;
  save(); renderSalary();
}

function addSalary(keepOpen = false) {
  const person = parseInt(document.getElementById('salPerson').value) || 0;
  const employer = (document.getElementById('salEmployer').value || '').trim();
  const jobTitle = (document.getElementById('salJobTitle')?.value || '').trim();
  const gross = parseMoney(document.getElementById('salGross').value) || 0;
  const bonusRows = readSalaryBonusRows('add');
  if (!hasValidSalaryBonuses(bonusRows)) { toast('Bonus amounts must be valid non-negative values.'); return; }
  const bonuses = bonusRows.filter(b => b.amount > 0);
  const bonus = bonuses.reduce((sum, b) => sum + b.amount, 0);
  const pensionPct = parseFloat(document.getElementById('salPensionPct').value) || 0;
  const employerPension = parseFloat(document.getElementById('salEmployerPension').value) || 0;
  const startDate = document.getElementById('salStartDate').value;
  const ongoing = document.getElementById('salOngoing').checked;
  const endDate = ongoing ? null : (document.getElementById('salEndDate').value || null);
  const notes = document.getElementById('salNotes').value;
  const perks = [...selectedPerks];
  const otherPerkLabel = selectedPerks.includes('other') ? (document.getElementById('salOtherPerk')?.value || '').trim() : '';
  const payDay = document.getElementById('salPayDay').value;
  const payDayCustom = payDay === 'custom' ? readSalaryPayDayCustom('add') : null;
  if (!employer) { window.setFormFieldError?.('salEmployer', 'Enter an employer or organisation.'); toast('Please complete the highlighted salary fields.'); return; }
  if (!isValidSalaryGross(gross)) { window.setFormFieldError?.('salGross', 'Enter a positive gross annual salary.'); toast('Please enter a valid positive gross annual salary.'); return; }
  if (!startDate) { window.setFormFieldError?.('salStartDate', 'Choose when this role or salary takes effect.'); toast('Please complete the highlighted salary fields.'); return; }
  if (!ongoing && !endDate) { window.setFormFieldError?.('salEndDate', 'Enter an end date or mark this role as ongoing.'); toast('Please complete the highlighted salary fields.'); return; }
  if (!isValidSalaryPercentages(pensionPct, employerPension)) { toast('Pension contributions must be between 0% and 100%.'); return; }
  if (!isValidSalaryPeriod(startDate, endDate, ongoing)) { toast('The salary end date must be on or after its start date.'); return; }
  if (payDay === 'custom' && !payDayCustom) { window.setFormFieldError?.('salPayDayCustom', 'Enter a day between 1 and 31.'); toast('Check the highlighted pay day field.'); return; }
  S.salaries.push({ person, employer, jobTitle, gross, bonus, bonuses, pensionPct, employerPension, startDate, endDate, ongoing, notes, perks, otherPerkLabel, payDay, payDayCustom });
  selectedPerks = [];
  renderPerksSelector();
  document.getElementById('salEmployer').value = '';
  if (document.getElementById('salJobTitle')) document.getElementById('salJobTitle').value = '';
  document.getElementById('salGross').value = '';
  document.getElementById('salPensionPct').value = '';
  document.getElementById('salEmployerPension').value = '';
  document.getElementById('salStartDate').value = '';
  document.getElementById('salEndDate').value = '';
  document.getElementById('salOngoing').checked = true;
  document.getElementById('salNotes').value = '';
  document.getElementById('salPayDay').value = '';
  document.getElementById('salPayDayCustom').value = '';
  toggleSalaryOngoing('add');
  toggleSalaryPayDayCustom('add');
  renderSalaryBonusRows('add', []);
  save(); toast('Salary saved');
  if (!keepOpen) {
    window.closeFinanceFormModal?.();
    document.getElementById('salaryAddForm')?.classList.add('hidden');
  } else {
    document.getElementById('salEmployer')?.focus({ preventScroll: true });
  }
  renderSalary();
}

function remapSalaryEditorIndices(action, index) {
  const remap = current => {
    if (!Number.isInteger(current) || current < 0) return null;
    if (action === 'delete') {
      if (current === index) return null;
      return current > index ? current - 1 : current;
    }
    if (action === 'restore') return current >= index ? current + 1 : current;
    return current;
  };
  const deletedOpenRecord = action === 'delete' && editingSalaryIdx === index;
  editingSalaryIdx = remap(editingSalaryIdx);
  newSalaryEditorIdx = remap(newSalaryEditorIdx);
  if (deletedOpenRecord) {
    selectedPerks = [];
    document.getElementById('editSalaryModal')?.classList.add('hidden');
  }
}

function deleteSalary(i) {
  if (!Number.isInteger(i) || i < 0 || i >= S.salaries.length) return;
  const deleted = S.salaries.splice(i, 1)[0];
  remapSalaryEditorIndices('delete', i);
  window._lastDeletedSalary = { item: deleted, index: i };
  updateUndoButton('salaryUndoBtn', window._lastDeletedSalary);
  save(); renderSalary(); toast('Deleted');
}

function undoLastSalaryDelete() {
  if (!window._lastDeletedSalary) return;
  const { item, index } = window._lastDeletedSalary;
  S.salaries.splice(index, 0, item);
  remapSalaryEditorIndices('restore', index);
  window._lastDeletedSalary = null;
  updateUndoButton('salaryUndoBtn', null);
  save(); renderSalary(); toast('Restored');
}

function renderSalaryEmployerEditorRows(personIdx, employer) {
  const norm = value => String(value || '').trim().toLowerCase();
  const related = S.salaries.map((record, index) => ({ record, index }))
    .filter(x => Number(x.record.person || 0) === Number(personIdx) && norm(x.record.employer) === norm(employer))
    .sort((a, b) => String(a.record.startDate || '').localeCompare(String(b.record.startDate || '')));
  return '<div class="ff full-col salary-employer-history"><div class="salary-employer-history-head"><div><strong>Roles &amp; salary updates at this employer</strong><small>Select a dated row to edit it.</small></div>' +
    '<button type="button" class="btn btn-secondary btn-sm" onclick="openSalaryAddForEmployer(' + Number(personIdx) + ', &quot;' + escSalaryAttr(employer) + '&quot;)">＋ Add role / salary update</button></div><div class="salary-employer-rows">' +
    related.map(x => '<div class="salary-employer-row-wrap"><button type="button" class="salary-employer-row ' + (x.index === editingSalaryIdx ? 'is-current' : '') + '" onclick="openEditSalary(' + x.index + ')"><span><strong>' + escSalaryText(x.record.jobTitle || 'Role not specified') + '</strong><small>' + fmtDate(x.record.startDate) + ' · ' + (x.record.ongoing !== false ? 'Ongoing' : 'Ended ' + fmtDate(x.record.endDate)) + '</small></span><b class="val">' + fmt(x.record.gross || 0) + ' / yr</b><span>›</span></button><button type="button" class="icon-btn del" title="Remove role / salary update" onclick="deleteSalary(' + x.index + ')">✕</button></div>').join('') + '</div></div>';
}

let newSalaryEditorIdx = null;
function openSalaryAddForEmployer(personIdx, employer) {
  const record = { person: Number(personIdx) || 0, employer: employer || '', jobTitle: '', gross: 0, bonus: 0, bonuses: [], pensionPct: 0, employerPension: 0, startDate: new Date().toISOString().slice(0,10), endDate: null, ongoing: true, notes: '', perks: [], payDay: '', payDayCustom: null };
  S.salaries.push(record);
  newSalaryEditorIdx = S.salaries.length - 1;
  openEditSalary(newSalaryEditorIdx);
  const title = document.querySelector('#editSalaryModal h3');
  if (title) title.textContent = 'Add role / salary update';
}

function closeEditSalaryModal() { if (newSalaryEditorIdx !== null) { S.salaries.splice(newSalaryEditorIdx,1); newSalaryEditorIdx = null; } document.getElementById('editSalaryModal')?.classList.add('hidden'); }
function closeSalaryAddForm() { window.closeFinanceFormModal?.(); document.getElementById('salaryAddForm')?.classList.add('hidden'); }

function openEditSalary(i) {
  const sal = S.salaries[i];
  editingSalaryIdx = i;
  selectedPerks = [...(sal.perks || [])];
  normalizeSalaryRecord(sal);
  const ongoing = sal.ongoing !== false;

  document.getElementById('editSalaryGrid').innerHTML = `
    <div class="ff"><label for="es-employer">Employer</label><input type="text" id="es-employer" value="${escSalaryAttr(sal.employer || '')}"/></div>
    ${renderSalaryEmployerEditorRows(sal.person || 0, sal.employer)}
    <div class="ff"><label for="es-job-title">Job role / title</label><input type="text" id="es-job-title" value="${escSalaryAttr(sal.jobTitle || '')}"/></div>
    <div class="ff money-field"><label for="es-gross">Gross</label><input type="text" id="es-gross" value="${sal.gross ? sal.gross.toLocaleString('en-GB') : ''}" oninput="formatMoney(this)"/><span class="currency">£</span></div>
    <div class="ff"><label for="es-pension">Your pension (%)</label><input type="number" id="es-pension" value="${sal.pensionPct || ''}"/></div>
    <div class="ff"><label for="es-employer-pension">Employer pension (%)</label><input type="number" id="es-employer-pension" value="${sal.employerPension || ''}"/></div>
    <div class="ff">
      <label for="es-payDay">Pay day</label>
      <select id="es-payDay" onchange="toggleSalaryPayDayCustom('edit')">
        <option value="">Select pay day...</option>
        ${PAY_DAY_OPTIONS.map(opt => `<option value="${opt.value}" ${sal.payDay === opt.value ? 'selected' : ''}>${opt.label}</option>`).join('')}
      </select>
    </div>
    <div class="ff${sal.payDay === 'custom' ? '' : ' hidden'}" id="esPayDayCustomWrap">
      <label for="esPayDayCustom">Day of month (1–31)</label>
      <input type="number" id="esPayDayCustom" min="1" max="31" value="${sal.payDayCustom || ''}" placeholder="e.g. 28" />
    </div>
    <div class="ff"><label for="es-start">Start date</label><input type="date" id="es-start" value="${sal.startDate || ''}"/></div>
    <div class="ff full-col flex-row" style="align-items:center;gap:10px;margin-top:2px;">
      <label class="cb-row"><input type="checkbox" id="es-ongoing" ${ongoing ? 'checked' : ''} onchange="toggleSalaryOngoing('edit')"> Ongoing (no end date)</label>
    </div>
    <div class="ff${ongoing ? ' is-muted' : ''}" id="esEndDateWrap"><label for="es-end">End date</label><input type="date" id="es-end" value="${sal.endDate || ''}"/></div>
    <div class="ff full-col">
      <label>Bonuses (optional)</label>
      <div id="esBonusesList" class="sal-bonus-list"></div>
      <button type="button" class="btn btn-secondary btn-sm" onclick="addSalaryBonusRow('edit')">+ Add bonus</button>
    </div>
    <div class="ff full-col">
      <details class="salary-perks-details"><summary>Job perks (optional) · click to show</summary>
      <div id="esPerksContainer" style="display:flex;flex-wrap:wrap;gap:8px;margin:10px 0;"></div></details>
    </div>
    <div class="ff full-col"><label for="es-notes">Notes</label><textarea id="es-notes">${escSalaryText(sal.notes || '')}</textarea></div>`;

  renderEditPerksSelector();
  renderSalaryBonusRows('edit', getSalaryBonuses(sal));
  toggleSalaryOngoing('edit');
  toggleSalaryPayDayCustom('edit');
  document.getElementById('editSalaryModal').classList.remove('hidden');
}

function renderEditPerksSelector() {
  const container = document.getElementById('esPerksContainer');
  if (!container) return;
  container.innerHTML = SALARY_PERKS.map(perk => `
    <label class="perk-chip ${selectedPerks.includes(perk.value) ? 'selected' : ''}">
      <input type="checkbox" value="${perk.value}" 
        ${selectedPerks.includes(perk.value) ? 'checked' : ''}
        onchange="togglePerk('${perk.value}', 'edit');">
      <span>${perk.value === 'other' ? perk.label : `${perk.icon} ${perk.label}`}</span>
    </label>
  `).join('') + renderOtherPerkInput('edit', S.salaries[editingSalaryIdx]?.otherPerkLabel || '');
}

function saveEditSalary() {
  if (editingSalaryIdx === null) return;
  const sal = S.salaries[editingSalaryIdx];
  if (!sal) return;

  // Build and validate a draft before mutating saved state. An invalid edit must
  // not leak into memory and be persisted by an unrelated later save.
  const draft = {
    employer: document.getElementById('es-employer').value.trim(),
    jobTitle: document.getElementById('es-job-title')?.value.trim() || '',
    gross: parseMoney(document.getElementById('es-gross').value),
    bonuses: readSalaryBonusRows('edit'),
    pensionPct: Number(document.getElementById('es-pension').value) || 0,
    employerPension: Number(document.getElementById('es-employer-pension')?.value) || 0,
    startDate: document.getElementById('es-start').value,
    ongoing: document.getElementById('es-ongoing').checked,
    endDate: document.getElementById('es-ongoing').checked ? null : (document.getElementById('es-end').value || null),
    notes: document.getElementById('es-notes').value,
    perks: [...selectedPerks],
    otherPerkLabel: selectedPerks.includes('other') ? (document.getElementById('esOtherPerk')?.value || '').trim() : '',
    payDay: document.getElementById('es-payDay').value,
    payDayCustom: document.getElementById('es-payDay').value === 'custom' ? readSalaryPayDayCustom('edit') : null
  };
  draft.bonus = draft.bonuses.reduce((sum, b) => sum + (Number(b.amount) || 0), 0);

  if (!draft.employer || !isValidSalaryGross(draft.gross) ||
      !draft.startDate || (!draft.ongoing && !draft.endDate) ||
      (!draft.ongoing && draft.endDate < draft.startDate)) {
    toast('Enter employer, a valid gross salary and start date; the end date must not be before the start date.');
    return;
  }
  if (draft.pensionPct < 0 || draft.pensionPct > 100 ||
      draft.employerPension < 0 || draft.employerPension > 100 ||
      draft.bonuses.some(b => !Number.isFinite(Number(b.amount)) || Number(b.amount) < 0)) {
    toast('Check pension percentages and bonus amounts.');
    return;
  }
  if (draft.payDay === 'custom' && (!Number.isInteger(Number(draft.payDayCustom)) || Number(draft.payDayCustom) < 1 || Number(draft.payDayCustom) > 31)) {
    toast('Enter a day of the month (1–31) for custom pay day.');
    return;
  }

  Object.assign(sal, draft);
  newSalaryEditorIdx = null;
  const title = document.querySelector('#editSalaryModal h3'); if (title) title.textContent = 'Edit salary';
  selectedPerks = [];
  save(); closeModal('editSalaryModal'); renderSalary(); toast('Saved');
}

function toggleFreelancerMode() {
  const personIdx = currentPersonIdx;
  const personSals = S.salaries.filter(s => (s.person || 0) === personIdx);
  if (!personSals.length) return;
  const sal = personSals[personSals.length - 1];
  sal.isFreelancer = !sal.isFreelancer;
  save();
  renderSalary();
}

function calcFreelancerTax(revenue, allowableCosts, nationalInsurance, taxYear = '2025/26') {
  // UK Self-employment tax calculation (simplified)
  const profit = Math.max(0, revenue - allowableCosts);
  const smallProfitsThreshold = 1000; // Tax-free allowance
  const taxableProfit = Math.max(0, profit - smallProfitsThreshold);

  // Income tax (simplified - uses basic rate)
  const incomeTax = taxableProfit * 20 / 100;

  // National Insurance (Class 2 + Class 4)
  const class2NI = 163.80; // 2025/26 fixed annual
  const class4Lower = 11908;
  const class4Upper = 50270;
  let class4NI = 0;
  if (taxableProfit > class4Lower) {
    const taxableForClass4 = Math.min(taxableProfit, class4Upper);
    class4NI = (taxableForClass4 - class4Lower) * 9 / 100;
  }
  if (taxableProfit > class4Upper) {
    class4NI += (taxableProfit - class4Upper) * 2 / 100;
  }
  const totalNI = class2NI + class4NI + (nationalInsurance || 0);

  // Quarterly tax threshold
  const quarterlyThreshold = 1000;
  const needsToPayQuarterly = taxableProfit > quarterlyThreshold;
  const quarterlyAmount = needsToPayQuarterly ? taxableProfit / 4 : 0;

  return {
    revenue, allowableCosts, profit, taxableProfit, incomeTax, class2NI, class4NI, totalNI,
    takeHome: profit - incomeTax - totalNI,
    takeHomeMonthly: (profit - incomeTax - totalNI) / 12,
    quarterlyThreshold, needsToPayQuarterly, quarterlyAmount,
    nextTaxPaymentDue: getNextTaxPaymentDate()
  };
}

function getNextTaxPaymentDate() {
  const today = new Date();
  const taxYear = today.getMonth() < 3 ? today.getFullYear() - 1 : today.getFullYear();
  // Quarterly payments: Jan 31, Apr 30, Jul 31, Oct 31
  const quarters = [
    new Date(taxYear, 0, 31),
    new Date(taxYear, 3, 30),
    new Date(taxYear, 6, 31),
    new Date(taxYear, 9, 31)
  ];
  for (let q of quarters) {
    if (q > today) return q.toISOString().split('T')[0];
  }
  return new Date(taxYear + 1, 0, 31).toISOString().split('T')[0];
}

function renderSalaryTimeline(el, personIdx) {
  const personSals = S.salaries
    .filter(s => (s.person || 0) === personIdx)
    .sort((a, b) => String(a.startDate || '').localeCompare(String(b.startDate || '')));
  if (!personSals.length) return '';

  const employerMap = new Map();
  const maxSalary = Math.max(...personSals.map(s => Number(s.gross || 0)), 1);
  personSals.forEach(sal => {
    const employerName = (sal.employer || 'Unknown employer').trim();
    const key = employerName.toLocaleLowerCase();
    if (!employerMap.has(key)) employerMap.set(key, { employer: employerName, salaries: [] });
    employerMap.get(key).salaries.push(sal);
  });

  const employers = [...employerMap.values()].sort((a, b) =>
    String(b.salaries[b.salaries.length - 1].startDate || '').localeCompare(String(a.salaries[a.salaries.length - 1].startDate || ''))
  );
  const formatTimelineRange = (start, end, ongoing) => {
    if (!start) return 'Dates not recorded';
    const from = new Date(start + 'T12:00:00');
    const to = end ? new Date(end + 'T12:00:00') : null;
    if (ongoing) return from.getFullYear() < new Date().getFullYear()
      ? from.getFullYear() + '–Present' : fmtDate(start);
    if (!to || Number.isNaN(to.getTime())) return fmtDate(start);
    if (from.getFullYear() !== to.getFullYear()) return from.getFullYear() + '–' + to.getFullYear();
    return fmtDate(start) + ' – ' + fmtDate(end);
  };

  return `<div class="salary-timeline-v2 salary-employer-timeline">
    ${employers.map((employerGroup, employerIdx) => {
      const events = [...employerGroup.salaries].sort((a, b) => String(a.startDate || '').localeCompare(String(b.startDate || '')));
      const first = events[0], latest = events[events.length - 1];
      const employerStart = events.map(s => s.startDate).filter(Boolean).sort()[0] || '';
      const employerOngoing = events.some(s => s.ongoing !== false && !s.endDate);
      const employerEnd = employerOngoing ? '' : (events.map(s => s.endDate).filter(Boolean).sort().pop() || latest.endDate || '');
      const startYear = employerStart ? new Date(employerStart + 'T12:00:00').getFullYear() : '';
      const endYear = employerEnd ? new Date(employerEnd + 'T12:00:00').getFullYear() : (employerOngoing ? 'Now' : '');
      const delta = Number(latest.gross || 0) - Number(first.gross || 0);
      const deltaPct = first.gross ? (delta / Number(first.gross)) * 100 : 0;
      const latestCalc = calcUKTax(latest.gross || 0, latest.pensionPct || 0, getSalaryBonusTotal(latest), getSalaryStudentLoanPlans(latest));
      const roleNames = [...new Set(events.map(s => (s.jobTitle || 'Role not specified').trim()))];
      return `
        <article class="salary-timeline-group salary-employer-group ${employerIdx === employers.length - 1 ? 'is-last' : ''}">
          <div class="salary-timeline-marker">
            <span>${startYear || '—'}</span>
            ${endYear ? `<span class="salary-timeline-marker-end">${endYear}</span>` : ''}
          </div>
          <div class="salary-timeline-card">
            <div class="salary-employer-heading">
              <div><h4>${escSalaryText(employerGroup.employer)}</h4><p>${formatTimelineRange(employerStart, employerEnd, employerOngoing)} · ${roleNames.length} role${roleNames.length !== 1 ? 's' : ''}</p></div>
              ${employerIdx === 0 ? `<div class="salary-timeline-current"><span>Latest take-home</span><strong class="val">${fmt(latestCalc.takeHomeMonthly)}/mo</strong></div>` : ''}
            </div>
            <div class="salary-timeline-meta">
              <span>${events.length} salary event${events.length !== 1 ? 's' : ''}</span>
              <span class="${delta >= 0 ? 'pos' : 'neg'}">${delta ? `${delta > 0 ? '+' : ''}${fmt(delta)} (${deltaPct > 0 ? '+' : ''}${deltaPct.toFixed(1)}%)` : 'Baseline'}</span>
              <span>${formatSalaryPayDayLabel(latest)}</span>
            </div>
            <div class="salary-event-list">
              ${[...events].reverse().map(s => {
                const calc = calcUKTax(s.gross || 0, s.pensionPct || 0, getSalaryBonusTotal(s), getSalaryStudentLoanPlans(s));
                const width = Math.max(8, (Number(s.gross || 0) / maxSalary) * 100);
                return `<div class="salary-event-row">
                  <div class="salary-event-date">${fmtDate(s.startDate)}</div>
                  <div class="salary-event-main">
                    <div class="salary-event-bar"><span style="width:${width.toFixed(1)}%;"></span></div>
                    <div class="salary-event-caption"><strong class="val">${fmt(s.gross)}</strong><span>${escSalaryText(s.jobTitle || 'Role not specified')}${getSalaryBonusTotal(s) ? ' · Bonus ' + fmt(getSalaryBonusTotal(s)) : ''}</span></div>
                  </div>
                  <div class="salary-event-takehome val">${fmt(calc.takeHomeMonthly)}/mo</div>
                </div>`;
              }).join('')}
            </div>
            ${latest.notes ? `<div class="salary-timeline-note">${escSalaryText(latest.notes)}</div>` : ''}
          </div>
        </article>`;
    }).join('')}
  </div>`;
}

function escSalaryText(value) {
  return String(value || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}


function renderSalaryChartWithLabels(calc) {
  setTimeout(() => {
    const ctx = document.getElementById('salChart');
    if (!ctx) return;
    if (window._salChart) window._salChart.destroy();

    const data = [Math.round(calc.takeHome), Math.round(calc.incomeTax), Math.round(calc.ni), Math.round(calc.pensionAmt)];
    const labels = ['Take-home', 'Income tax', 'NI', 'Pension'];
    const colors = ['#0a8f5c', '#cc3333', '#1d6fca', '#5046e5'];

    window._salChart = new Chart(ctx, {
      type: 'doughnut',
      data: { labels, datasets: [{ data, backgroundColor: colors }] },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '65%',
        plugins: {
          legend: { position: 'right', labels: { font: { size: 11 }, boxWidth: 10, padding: 10 } },
          tooltip: {
            callbacks: {
              label: ctx => {
                const value = ctx.parsed;
                const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
                const pct = ((value / total) * 100).toFixed(1);
                return `£${fmt(value)} (${pct}%)`;
              }
            }
          },
          datalabels: {
            color: 'white',
            font: { weight: 'bold', size: 12 },
            formatter: (value, ctx) => {
              const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
              const pct = ((value / total) * 100).toFixed(0);
              return pct > 5 ? pct + '%' : '';
            }
          }
        }
      }
    });
  }, 50);
}

const UK_TAX_2026 = {
  personalAllowance: 12570, // Frozen (estimated)
  bands: [
    { name: 'Personal allowance', from: 0, to: 12570, rate: 0, color: '#0a8f5c' },
    { name: 'Basic rate (20%)', from: 12570, to: 50270, rate: 20, color: '#1d6fca' },
    { name: 'Higher rate (40%)', from: 50270, to: 125140, rate: 40, color: '#b87309' },
    { name: 'Additional (45%)', from: 125140, to: Infinity, rate: 45, color: '#cc3333' },
  ]
};

function renderNextYearPreview(calc) {
  // Only show if rates confirmed (hardcoded flag)
  const showPreview = true; // Set to true when rates confirmed from gov.uk

  if (!showPreview) return '';

  const nextYearCalc = calcUKTax(calc.gross, 0, calc.bonus, getSalaryStudentLoanPlans(sal));
  const difference = calc.takeHome - nextYearCalc.takeHome;
  const pctChange = ((difference / calc.takeHome) * 100).toFixed(1);

  return `
    <div style="background:linear-gradient(135deg, var(--surface2) 0%, var(--surface) 100%);border:1px solid var(--border);border-radius:var(--radius-sm);padding:14px;margin:14px 0;">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;">
        <span style="font-size:20px;">ℹ️</span>
        <strong style="font-size:13px;">2026/27 Tax Projection</strong>
        <a href="https://www.gov.uk/government/organisations/hm-revenue-customs" target="_blank" style="font-size:11px;color:var(--blue);margin-left:auto;">Source: HMRC</a>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;font-size:12px;">
        <div>
          <div style="color:var(--muted);margin-bottom:4px;">Current (2026/27)</div>
          <div style="font-size:16px;font-variation-settings:'wght' 600;color:var(--green);">£${fmt(calc.takeHomeMonthly)}/mo</div>
        </div>
        <div>
          <div style="color:var(--muted);margin-bottom:4px;">Projected (2026/27)</div>
          <div style="font-size:16px;font-variation-settings:'wght' 600;color:${difference > 0 ? 'var(--green)' : 'var(--red)'};"><span style="font-size:12px;">${difference > 0 ? '+' : ''}${pctChange}%</span> £${fmt(nextYearCalc.takeHomeMonthly)}/mo</div>
        </div>
      </div>
    </div>
  `;
}

function renderTaxBandsWithGaps(calc) {
  // Show bands user doesn't hit, with salary needed to reach them
  const gapBands = UK_TAX.bands.filter(b => b.from >= calc.totalIncome);

  if (!gapBands.length) return '';

  return `
    <div class="tax-gap-panel">
      <details>
        <summary>Tax bands not reached yet</summary>
        <div class="tax-gap-list">
          ${gapBands.map(b => {
    const needed = b.from - calc.totalIncome;
    return `
            <div class="tax-gap-row">
              <span><i style="background:${b.color};"></i>${b.name}</span>
              <strong class="val">+${fmt(needed)}</strong>
            </div>
            `;
  }).join('')}
        </div>
      </details>
    </div>
  `;
}

function renderBenefitsMatrix(personIdx, grossSalary) {
  const partnerSalary = (S.salaries || [])
    .filter(s => (s.person || 0) !== personIdx)
    .map(s => Number(s.gross || 0))
    .sort((a, b) => b - a)[0] || 0;
  const adjusted = grossSalary;
  const rows = [
    {
      label: 'Child Benefit',
      status: adjusted <= 60000 ? 'Clear' : adjusted < 80000 ? 'Tapered' : 'Clawback',
      detail: adjusted <= 60000 ? 'No high-income charge indicated.' : adjusted < 80000 ? `${fmt(adjusted - 60000)} into taper band.` : 'Likely fully clawed back.',
    },
    {
      label: 'Marriage Allowance',
      status: partnerSalary < 12570 && adjusted <= 50270 ? 'Potential' : 'Unlikely',
      detail: partnerSalary < 12570 ? 'Partner appears below personal allowance.' : 'Partner income may use their own allowance.',
    },
    {
      label: 'Adjusted Net Income',
      status: adjusted > 100000 ? 'Watch' : 'OK',
      detail: adjusted > 100000 ? `${fmt(adjusted - 100000)} above personal allowance taper start.` : `${fmt(100000 - adjusted)} before taper starts.`,
    },
  ];
  return `<div class="card benefits-matrix">
    <div class="card-header"><span class="card-title">Benefits & allowances</span></div>
    ${rows.map(row => `<div class="benefit-row">
      <div><strong>${row.label}</strong><span>${row.detail}</span></div>
      <em class="${row.status === 'OK' || row.status === 'Clear' || row.status === 'Potential' ? 'pos' : row.status === 'Watch' || row.status === 'Tapered' ? 'warn' : 'neg'}">${row.status}</em>
    </div>`).join('')}
  </div>`;
}

function renderFreelanceIncomePanel(personIdx) {
  initInvoiceSystem();
  const invoices = (S.invoices || []).filter(inv => Number(inv.person) === Number(personIdx));
  const now = new Date();
  const taxYearStart = new Date(now.getFullYear() - (now.getMonth() < 3 ? 1 : 0), 3, 6).toISOString().slice(0,10);
  const paidThisTaxYear = invoices.filter(inv => inv.status === 'paid' && (inv.paymentDate || inv.dueDate || inv.issueDate || inv.createdDate || '') >= taxYearStart);
  const receipts = paidThisTaxYear.reduce((sum, inv) => sum + Number(inv.amount || 0), 0);
  const costs = paidThisTaxYear.reduce((sum, inv) => sum + Number(inv.allowableCosts || 0), 0);
  const profit = Math.max(0, receipts - costs);
  const unpaid = invoices.filter(inv => inv.status !== 'paid').reduce((sum, inv) => sum + Number(inv.amount || 0), 0);
  const salaryRecord = (S.salaries || []).filter(s => Number(s.person || 0) === Number(personIdx) && s.ongoing !== false)
    .sort((a,b) => String(b.startDate || '').localeCompare(String(a.startDate || '')))[0];
  const salaryTax = salaryRecord ? calcUKTax(Number(salaryRecord.gross || 0), Number(salaryRecord.pensionPct || 0), getSalaryBonusTotal(salaryRecord), getSalaryStudentLoanPlans(salaryRecord)) : calcUKTax(0, 0, 0);
  const payeGross = Math.max(0, Number(salaryRecord?.gross || 0) + getSalaryBonusTotal(salaryRecord || {}));
  const combinedIncome = salaryTax.totalIncome + profit;
  const combinedGrossIncome = payeGross + profit;
  const combinedIncomeTax = UK_TAX.bands.reduce((sum, band) =>
    sum + Math.max(0, Math.min(band.to, combinedIncome) - band.from) * band.rate / 100, 0);
  const extraIncomeTax = Math.max(0, combinedIncomeTax - salaryTax.incomeTax);
  const reservePct = profit > 0 ? extraIncomeTax / profit * 100 : 0;
  const taxYearLabel = now.getMonth() < 3
    ? (now.getFullYear() - 1) + '/' + String(now.getFullYear()).slice(-2)
    : now.getFullYear() + '/' + String(now.getFullYear() + 1).slice(-2);
  return `<div class="card freelance-panel">
    <div class="card-header"><div><span class="card-title">Freelance income</span><p class="text-sm text-muted" style="margin:3px 0 0;">Track invoices independently or alongside employment salary. Log business costs and keep an eye on what you may need to set aside.</p></div></div>
    <div class="combined-income-strip" aria-label="Combined employment and freelance income">
      <div><span>PAYE gross income</span><strong class="val">${fmt(payeGross)}</strong></div>
      <div><span>Freelance profit</span><strong class="val">${fmt(profit)}</strong></div>
      <div class="combined-income-total"><span>Combined income this tax year</span><strong class="val">${fmt(combinedGrossIncome)}</strong></div>
    </div>
    <div class="freelance-kpi-grid">
      <div class="sal-card freelance-paid-card"><div class="sal-label">Paid this tax year</div><div class="sal-val val">${fmt(receipts)}</div><div class="sal-sub">cash received</div></div>
      <div class="sal-card"><div class="sal-label">Allowable costs</div><div class="sal-val val">${fmt(costs)}</div><div class="sal-sub">recorded business costs</div></div>
      <div class="sal-card"><div class="sal-label">Estimated profit</div><div class="sal-val pos val">${fmt(profit)}</div><div class="sal-sub">receipts minus costs</div></div>
      <div class="sal-card"><div class="sal-label">Unpaid invoices</div><div class="sal-val val neg">${fmt(unpaid)}</div><div class="sal-sub">still outstanding</div></div>
    </div>
    <p class="freelance-cost-help">Log invoices using the button at the top of this page. Allowable costs are business-only expenses incurred wholly and exclusively for your work; ordinary personal spending does not qualify. Check HMRC rules for your circumstances.</p>
    <details class="freelance-tax-details">
      <summary>View ${taxYearLabel} tax estimate <span>· income tax only</span></summary>
      <div class="freelance-tax-summary">
        <div><span>Combined taxable income (PAYE + freelance profit)</span><b class="val">${fmt(combinedIncome)}</b></div>
        <div><span>Freelance profit after recorded costs</span><b class="val">${fmt(profit)}</b></div>
        <div><span>Estimated additional income tax</span><b class="val">${fmt(extraIncomeTax)}</b></div>
        <div><span>Suggested income-tax reserve</span><b class="val">${fmt(extraIncomeTax)} <small>(${reservePct.toFixed(1)}% of profit)</small></b></div>
        <small>Indicative estimate using paid invoices dated from ${taxYearStart} and the current salary record. It is not a complete tax calculation: National Insurance, payments on account, VAT, other income, pension reliefs and individual allowances are not included.</small>
      </div>
    </details>
    <div id="invoiceList"></div>
  </div>`;
}

function checkTaxAllowances(personIdx, grossSalary) {
  const allowances = {};

  // Marriage Allowance (up to £3,522 transfer)
  // Eligible: earning £12,570-£50,270, partner earning less than £12,570
  allowances.marriageAllowance = {
    eligible: grossSalary >= 12570 && grossSalary <= 50270,
    description: 'Transfer unused allowance to spouse',
    maxBenefit: 3522 * 20 / 100, // £704.40
    impact: 704.40
  };

  // Child Benefit eligibility
  // Reduced if either parent earns over £50,000
  allowances.childBenefit = {
    eligible: grossSalary <= 50000,
    description: 'Receive child benefit without clawback',
    impactIf50k: 845 * 20 / 100, // Approx tax on clawback
    impact: grossSalary > 50000 ? -(grossSalary - 50000) * 1 / 100 : 0
  };

  // Personal Savings Allowance
  const savingsAllowance = grossSalary < 17570 ? 1000 : (grossSalary < 50270 ? 500 : 0);
  allowances.savingsAllowance = {
    eligible: savingsAllowance > 0,
    description: `Interest-free threshold: £${savingsAllowance}`,
    benefit: savingsAllowance * 20 / 100,
    impact: savingsAllowance * 20 / 100
  };

  return allowances;
}

function renderAllowancesInfo(personIdx, grossSalary) {
  const allowances = checkTaxAllowances(personIdx, grossSalary);

  let html = `<div style="background:var(--surface2);border:1px solid var(--border);border-radius:var(--radius-sm);padding:12px;">
    <strong style="font-size:12px;display:block;margin-bottom:10px;">💡 Available tax allowances</strong>
  `;

  Object.entries(allowances).forEach(([key, alloc]) => {
    if (!alloc.eligible) return;
    html += `
      <div style="padding:8px;background:var(--surface);border-radius:4px;margin-bottom:6px;font-size:11px;">
        <div style="font-variation-settings:'wght' 600;">${alloc.description}</div>
        <div style="color:var(--green);margin-top:2px;">Potential benefit: +£${fmt(alloc.impact)}/year</div>
      </div>
    `;
  });

  html += `</div>`;
  return html;
}



function isValidInvoiceAmounts(amount, allowableCosts) {
  return Number.isFinite(Number(amount)) && Number(amount) > 0
    && Number.isFinite(Number(allowableCosts)) && Number(allowableCosts) >= 0;
}

function isValidInvoiceDates(issueDate, dueDate, paymentDate) {
  const dates = [issueDate, dueDate, paymentDate];
  if (dates.some(date => date && !isValidSalaryDate(date))) return false;
  return (!dueDate || !issueDate || dueDate >= issueDate)
    && (!paymentDate || !issueDate || paymentDate >= issueDate);
}

function initInvoiceSystem() {
  if (!S.invoices) S.invoices = [];
}

let editingInvoiceIndex = null;

function refreshFreelanceIncomePanel() {
  const panel = document.getElementById('salaryFreelanceContent');
  if (panel) panel.innerHTML = renderFreelanceIncomePanel(currentPersonIdx);
  renderInvoiceList();
}

function addInvoice() {
  initInvoiceSystem();
  const personIdx = currentPersonIdx;
  const invoiceNum = (document.getElementById('invNumber').value || '').trim();
  const poRef = (document.getElementById('invPO').value || '').trim();
  const client = (document.getElementById('invClient').value || '').trim();
  const amount = parseMoney(document.getElementById('invAmount').value);
  const costsInput = (document.getElementById('invCosts')?.value || '').trim();
  const allowableCosts = costsInput === '' ? 0 : parseMoney(costsInput);
  const issueDate = document.getElementById('invIssueDate').value;
  const dueDate = document.getElementById('invDueDate').value;
  const paymentDate = document.getElementById('invPaymentDate').value;
  const status = document.getElementById('invStatus').value || 'unpaid';
  const notes = (document.getElementById('invNotes').value || '').trim();

  if (!invoiceNum || !isValidInvoiceAmounts(amount, allowableCosts)) { toast('Enter an invoice number, a positive amount and non-negative allowable costs.'); return; }
  if (!isValidInvoiceDates(issueDate, dueDate, paymentDate)) { toast('Due and payment dates cannot be earlier than the invoice issue date.'); return; }

  const invoiceData = {
    person: personIdx, invoiceNum, poRef, client, amount, allowableCosts,
    issueDate, dueDate, paymentDate, status, notes,
    createdDate: editingInvoiceIndex !== null
      ? (S.invoices[editingInvoiceIndex]?.createdDate || new Date().toISOString().split('T')[0])
      : new Date().toISOString().split('T')[0]
  };
  if (editingInvoiceIndex !== null && S.invoices[editingInvoiceIndex]) {
    S.invoices[editingInvoiceIndex] = { ...S.invoices[editingInvoiceIndex], ...invoiceData };
    editingInvoiceIndex = null;
    toast('Invoice updated');
  } else {
    S.invoices.push(invoiceData);
    toast('Invoice recorded');
  }

  save();
  document.getElementById('invNumber').value = '';
  document.getElementById('invPO').value = '';
  document.getElementById('invClient').value = '';
  document.getElementById('invAmount').value = '';
  if (document.getElementById('invCosts')) document.getElementById('invCosts').value = '';
  document.getElementById('invIssueDate').value = '';
  document.getElementById('invDueDate').value = '';
  document.getElementById('invPaymentDate').value = '';
  document.getElementById('invNotes').value = '';
  document.getElementById('invStatus').value = 'unpaid';
  const saveBtn = document.getElementById('invSaveBtn');
  if (saveBtn) saveBtn.textContent = 'Log invoice';
  document.getElementById('invCancelEditBtn')?.classList.add('hidden');
  closeModal('freelanceInvoiceModal');
  const panel = document.getElementById('salaryFreelanceContent');
  if (panel) panel.innerHTML = renderFreelanceIncomePanel(currentPersonIdx);
  renderInvoiceList();
}

function renderInvoiceList() {
  initInvoiceSystem();
  const personIdx = currentPersonIdx;
  const personInvoices = (S.invoices || [])
    .map((invoice, originalIndex) => ({ ...invoice, originalIndex }))
    .filter(i => Number(i.person || 0) === Number(personIdx || 0))
    .sort((a, b) => new Date(b.paymentDate || b.dueDate || b.createdDate) - new Date(a.paymentDate || a.dueDate || a.createdDate));

  if (!personInvoices.length) {
    document.getElementById('invoiceList').innerHTML = '<div style="text-align:center;padding:20px;color:var(--muted);">No invoices recorded</div>';
    return;
  }

  const rows = personInvoices.map((inv) => {

    const isOverdue = inv.dueDate && new Date(inv.dueDate) < new Date() && inv.status === 'unpaid';
    const isPaid = inv.status === 'paid';
    const statusLabel = isPaid ? 'Paid' : isOverdue ? 'Overdue' : 'Unpaid';

    return `
      <tr style="border-bottom:1px solid var(--border);">
        <td style="padding:10px;font-variation-settings:'wght' 600;">${inv.invoiceNum ? '#' + escHtml(String(inv.invoiceNum).replace(/^#\s*/, '')) : '—'}</td>
        <td style="padding:10px;">${escHtml(inv.client || '—')}</td>
        <td style="padding:10px;">${escHtml(inv.poRef || '—')}</td>
        <td style="padding:10px;text-align:right;color:var(--green);">${fmt(inv.amount)}</td>
        <td style="padding:10px;text-align:right;">${fmt(inv.allowableCosts || 0)}</td>
        <td style="padding:10px;font-size:12px;color:var(--muted);">${fmtDate(inv.paymentDate || inv.dueDate || inv.issueDate)}</td>
        <td style="padding:10px;"><span class="pill ${isPaid ? 'p-income' : isOverdue ? 'p-payment' : 'p-warn'}" style="font-size:11px;">${statusLabel}</span></td>
        <td style="padding:10px;white-space:nowrap;">
          <button class="icon-btn" onclick="editInvoice(${inv.originalIndex})" title="Edit invoice" aria-label="Edit invoice">✎</button>
          <button class="icon-btn invoice-status-btn ${isPaid ? 'is-paid' : 'is-unpaid'}" onclick="toggleInvoiceStatus(${inv.originalIndex})" title="${isPaid ? 'Mark as unpaid' : 'Mark as paid'}" aria-label="${isPaid ? 'Mark invoice as unpaid' : 'Mark invoice as paid'}">${isPaid ? '↶' : '✓'}</button>
          <button class="icon-btn del" onclick="deleteInvoice(${inv.originalIndex})" title="Delete invoice" aria-label="Delete invoice">×</button>
        </td>
      </tr>
    `;
  }).join('');

  const html = `
    <div class="table-wrap">
      <table class="freelance-invoice-table" style="width:100%;border-collapse:collapse;">
        <thead><tr style="border-bottom:2px solid var(--border);">
          <th style="padding:10px;text-align:left;">Invoice</th>
          <th style="padding:10px;text-align:left;">Client</th>
          <th style="padding:10px;text-align:left;">PO number</th>
          <th style="padding:10px;text-align:right;">Amount</th>
          <th style="padding:10px;text-align:right;">Costs</th>
          <th style="padding:10px;text-align:left;">Cash date</th>
          <th style="padding:10px;text-align:left;">Status</th>
          <th style="padding:10px;"></th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;

  document.getElementById('invoiceList').innerHTML = html;
}

function editInvoice(idx) {
  initInvoiceSystem();
  const invoice = S.invoices[idx];
  if (!invoice || Number(invoice.person) !== Number(currentPersonIdx)) return;
  editingInvoiceIndex = idx;
  const fields = {
    invNumber: invoice.invoiceNum || '', invPO: invoice.poRef || '', invClient: invoice.client || '',
    invAmount: invoice.amount ?? '', invCosts: invoice.allowableCosts ?? '',
    invIssueDate: invoice.issueDate || '', invDueDate: invoice.dueDate || '',
    invPaymentDate: invoice.paymentDate || '', invStatus: invoice.status || 'unpaid',
    invNotes: invoice.notes || ''
  };
  Object.entries(fields).forEach(([id, value]) => {
    const el = document.getElementById(id);
    if (el) el.value = value;
  });
  const saveBtn = document.getElementById('invSaveBtn');
  if (saveBtn) saveBtn.textContent = 'Save changes';
  document.getElementById('invCancelEditBtn')?.classList.remove('hidden');
  openModal('freelanceInvoiceModal');
  document.getElementById('invNumber')?.focus();
}

function cancelEditInvoice() {
  editingInvoiceIndex = null;
  ['invNumber','invPO','invClient','invAmount','invCosts','invIssueDate','invDueDate','invPaymentDate','invNotes'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  const status = document.getElementById('invStatus');
  if (status) status.value = 'unpaid';
  const saveBtn = document.getElementById('invSaveBtn');
  if (saveBtn) saveBtn.textContent = 'Log invoice';
  document.getElementById('invCancelEditBtn')?.classList.add('hidden');
}

function toggleInvoiceStatus(idx) {
  initInvoiceSystem();
  const invoice = S.invoices[idx];
  if (!invoice || Number(invoice.person) !== Number(currentPersonIdx)) return;
  invoice.status = invoice.status === 'paid' ? 'unpaid' : 'paid';
  if (invoice.status === 'paid' && !invoice.paymentDate) invoice.paymentDate = new Date().toISOString().slice(0, 10);
  if (invoice.status === 'unpaid') invoice.paymentDate = '';
  save();
  refreshFreelanceIncomePanel();
  toast(`Invoice marked as ${invoice.status}`);
}

function deleteInvoice(idx) {
  initInvoiceSystem();
  if (confirm('Delete this invoice record?')) {
    S.invoices.splice(idx, 1);
    save();
    refreshFreelanceIncomePanel();
    toast('Invoice deleted');
  }
}

function openFreelanceInvoiceModal() {
  cancelEditInvoice();
  return openModal('freelanceInvoiceModal');
}

function closeFreelanceInvoiceModal() {
  cancelEditInvoice();
  closeModal('freelanceInvoiceModal');
}

function toggleSalaryAddForm(){ openFinanceFormModal('salaryAddForm','Add salary'); }
