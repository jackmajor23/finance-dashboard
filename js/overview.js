function _overviewEscHtml(value) {
  return String(value ?? '').replace(/[&<>\"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[char]));
}

// ── Overview page & charts
// JS: OVERVIEW — Enhanced Edition
// ═══════════════════════════════════════════════════

function renderOverview() {
  try {
  const now = new Date();
  const hr = now.getHours();
  const name = S.settings?.name || '';
  const greet = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  const greetingEl = document.getElementById('overviewGreeting');
  if (greetingEl) greetingEl.textContent = name ? `${greet}, ${name}` : 'Overview';
  const dateEl = document.getElementById('overviewDate');
  if (dateEl) dateEl.textContent = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const sidebarTitle = document.getElementById('sidebarTitle');
  if (sidebarTitle) sidebarTitle.textContent = S.settings?.title || 'Financial Tracker';

  const H = Array.isArray(S.holdings) ? S.holdings : [];
  const A = Array.isArray(S.accounts) ? S.accounts : [];
  S.netWorthHistory = Array.isArray(S.netWorthHistory) ? S.netWorthHistory : [];
  const totals = computeOverviewFinancials();
  const { totInv, totCur, bankBal, creditCardBal, pbBal, propertyEquity, debtTot, studentDebtTot, netWorth } = totals;
  const includeStudentDebt = !!S.settings?.includeStudentDebtInOverview;
  const displayedDebtTotal = debtTot + creditCardBal - (includeStudentDebt ? 0 : studentDebtTot);
  const pl = totCur - totInv;
  const isaTot = totals.isaBal;
  const cashAvailable = totals.cashAvailable;
  const forecast = computeFinancialForecast(totals);

  // Historical values are retained only when they were explicitly recorded as valuations.
  // Opening the dashboard no longer creates a synthetic historical data point.

  // ── Net worth monthly change callout ──────────────────────────────
  let nwChangeHTML = '';
  if (S.netWorthHistory.length >= 2) {
    const hist = S.netWorthHistory;
    const latest = hist[hist.length - 1].value;
    const cutoff = new Date(now); cutoff.setDate(cutoff.getDate() - 30);
    const monthAgo = hist.filter(h => new Date(h.date) <= cutoff).at(-1) || hist[0];
    const diff = latest - monthAgo.value;
    const pctChange = monthAgo.value ? ((diff / monthAgo.value) * 100).toFixed(1) : 0;
    const baselineDate = new Date(monthAgo.date).toLocaleDateString('en-GB',{day:'numeric',month:'short'});
    const comparisonLabel = new Date(monthAgo.date) < cutoff ? `since ${baselineDate}` : 'over the last 30 days';
    const sign = diff >= 0 ? '+' : '';
    const col = diff >= 0 ? 'var(--green, #0a8f5c)' : 'var(--red, #cc3333)';
    nwChangeHTML = `<div class="nw-change-callout" style="
      display:inline-flex;align-items:center;gap:8px;
      padding:7px 14px;border-radius:20px;
      background:${diff >= 0 ? 'rgba(10,143,92,.09)' : 'rgba(204,51,51,.09)'};
      border:1px solid ${diff >= 0 ? 'rgba(10,143,92,.22)' : 'rgba(204,51,51,.22)'};
      font-size:13px;margin-bottom:12px;">
      <span style="font-size:16px;">${diff >= 0 ? '📈' : '📉'}</span>
      <span style="color:${col};font-variation-settings:'wght' 700;">${sign}${fmt(Math.abs(diff))} (${sign}${pctChange}%)</span>
      <span style="color:var(--muted);">${comparisonLabel}</span>
    </div>`;
  }
  const calloutEl = document.getElementById('nwCalloutWrap');
  if (calloutEl) calloutEl.innerHTML = nwChangeHTML;

  // ── Upcoming events ticker ─────────────────────────────────────────
  _renderEventsTicker(now);

  // ── Stat cards (now clickable) ────────────────────────────────────
  const summaryCards = document.getElementById('summarycards');
  if (summaryCards) {
    summaryCards.setAttribute('aria-busy', 'false');
    summaryCards.removeAttribute('aria-label');
    summaryCards.innerHTML = `
    <div class="stat-card sc-accent clickable-card" data-modal="liquid" role="button" tabindex="0">
      <div class="stat-label">Cash available now</div><div class="stat-val val">${fmt(cashAvailable)}</div>
      <div class="stat-sub">Cash and cash-like balances, including Premium Bonds (which must be cashed in). Excludes <strong>${fmt(Math.max(0, Number(totCur) || 0))}</strong> in invested holdings, shown in Liquid Assets.</div><div class="card-expand-hint">View cash breakdown ↗</div>
    </div>
    <div class="stat-card sc-green clickable-card" data-modal="forecast" role="button" tabindex="0">
      <div class="stat-label">Estimated monthly surplus</div><div class="stat-val ${cls(forecast.monthlySurplus)} val">${fmtS(forecast.monthlySurplus)}</div>
      <div class="stat-sub">After regular bills and debt payments</div><div class="card-expand-hint">View cash-flow assumptions ↗</div>
    </div>
    <div class="stat-card sc-blue clickable-card" data-modal="networth" role="button" tabindex="0">
      <div class="stat-label">Net worth</div><div class="stat-val val">${fmt(netWorth)}</div>
      <div class="stat-sub">${H.length + A.length + (S.properties || []).length + (S.personalAssets || []).length} assets tracked</div><div class="card-expand-hint">View full breakdown ↗</div>
    </div>
    <div class="stat-card sc-red">
      <button type="button" class="student-debt-toggle" onclick="toggleOverviewStudentDebt(event)" aria-pressed="${includeStudentDebt}" title="${includeStudentDebt ? 'Hide' : 'Include'} student debt">${includeStudentDebt ? '− Student debt' : '+ Student debt'}</button>
      <div class="clickable-card" data-modal="debts" role="button" tabindex="0">
        <div class="stat-label">Total debt</div><div class="stat-val val">${fmt(displayedDebtTotal)}</div>
        <div class="stat-sub">${includeStudentDebt ? 'Including' : 'Excluding'} student debt</div><div class="card-expand-hint">View breakdown ↗</div>
      </div>
    </div>`;
  }

  let forecastPanel = document.getElementById('overviewForecastPanel');
  if (!forecastPanel) {
    forecastPanel = document.createElement('section');
    forecastPanel.id = 'overviewForecastPanel';
    forecastPanel.className = 'overview-forecast-panel';
    summaryCards?.insertAdjacentElement('afterend', forecastPanel);
  }
  window._cashForecastConfig = { forecast, startingCash: cashAvailable, startingAssets: totals.totalAssets };
  const forecastTarget = new Date(now.getFullYear(), now.getMonth() + 12, now.getDate());
  const forecastTargetLabel = forecastTarget.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  if (forecastPanel) forecastPanel.innerHTML = `
    <div class="forecast-heading"><div class="forecast-heading-copy">
      <span class="eyebrow">12-MONTH OUTLOOK</span><h3>Two estimates, one clear view</h3>
      <p>Based on your recorded income, regular commitments and current assets. These are projections, not guarantees.</p></div>
      <div class="forecast-estimates">
        <div class="forecast-estimate"><span>Liquid cash <small class="forecast-date-label">12-month · ${forecastTargetLabel}</small></span><strong class="val">${fmt(forecast.predictedLiquidCash)}</strong></div>
        <div class="forecast-estimate"><span>Net worth <small class="forecast-date-label">12-month · ${forecastTargetLabel}</small></span><strong class="val">${fmt(forecast.projectedNetWorth)}</strong></div>
      </div></div>
    <div class="forecast-info-line"><span class="forecast-info-icon" aria-hidden="true">i</span><span>Estimated monthly surplus: <strong>${fmtS(forecast.monthlySurplus)}</strong>. Cash and asset estimates use the same monthly outlook; pension contributions are included in projected assets.</span></div>
    <button class="forecast-chart-toggle" type="button" aria-expanded="false" aria-controls="cashForecastChart" onclick="toggleCashForecastChart()"><span class="forecast-chart-toggle-icon">⌁</span><span>View prediction graph</span><span class="forecast-chart-toggle-arrow" aria-hidden="true"></span></button>
    <div class="forecast-chart-wrap hidden" id="cashForecastChart">${_buildCashForecastChart(forecast, cashAvailable, totals.totalAssets)}</div>`;

  document.querySelectorAll('#summarycards .clickable-card').forEach(card => {
    const open = () => _openStatModal(card.dataset.modal, { ...totals, isaTot, pl, forecast });
    card.addEventListener('click', open);
    card.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(); } });
  });

  // Keep the financial summary visible even if an optional chart cannot render.
  [['_renderDonut', _renderDonut], ['_renderBar', _renderBar], ['_renderNWChart', _renderNWChart],
   ['_renderGoalRings', _renderGoalRings], ['_renderISAMini', _renderISAMini],
   ['_renderAllocationChart', _renderAllocationChart], ['_renderMonthlyCashFlow', _renderMonthlyCashFlow]]
    .forEach(([label, render]) => { try { render(); } catch (error) { console.warn(`Overview ${label} skipped:`, error); } });
  } catch (error) {
    // Keep the original summary and chart components intact if a render error occurs.
    console.error('Overview rendering failed:', error);
  }
}

function toggleCashForecastChart() {
  const chart = document.getElementById('cashForecastChart');
  const button = document.querySelector('.forecast-chart-toggle');
  if (!chart || !button) return;
  const opening = chart.classList.contains('hidden');
  chart.classList.toggle('hidden', !opening);
  button.setAttribute('aria-expanded', String(opening));
}

function _buildCashForecastChart(forecast, startingCash, startingAssets = forecast.startingAssets) {
  const months = Math.max(0, Number(forecast.remainingMonths || 12));
  const cashValues = Array.from({ length: months + 1 }, (_, index) => Number(startingCash || 0) + Number(forecast.monthlySurplus || 0) * index);
  const assetValues = Array.from({ length: months + 1 }, (_, index) => Number(startingAssets || 0) + (Number(forecast.monthlySurplus || 0) + Number(forecast.monthlyPensionContributions || 0)) * index);
  const forecastScope = typeof window !== 'undefined' ? window : {};
  const visibility = forecastScope._cashForecastVisibility || { cash: true, assets: true };
  const visibleValues = [...(visibility.cash ? cashValues : []), ...(visibility.assets ? assetValues : [])];
  const values = visibleValues.length ? visibleValues : [0, 1];
  const width = 760, height = 270, left = 82, right = 20, top = 22, bottom = 44;
  const min = Math.min(0, ...values), max = Math.max(1, ...values), range = Math.max(1, max - min);
  const x = index => left + (months ? index / months : 0) * (width - left - right);
  const y = value => top + (max - value) / range * (height - top - bottom);
  const line = series => series.map((value,index) => `${index ? 'L' : 'M'} ${x(index).toFixed(1)} ${y(value).toFixed(1)}`).join(' ');
  const area = series => `${line(series)} L ${x(months).toFixed(1)} ${height-bottom} L ${x(0).toFixed(1)} ${height-bottom} Z`;
  const grid = [0,1,2,3].map(index => {
    const value = min + range * index / 3, yy = y(value);
    return `<line x1="${left}" y1="${yy}" x2="${width-right}" y2="${yy}" stroke="var(--border)" stroke-dasharray="3 5"/><text x="${left-10}" y="${yy+4}" text-anchor="end" fill="var(--muted)" font-size="10">${fmt(value)}</text>`;
  }).join('');
  const labels = cashValues.map((_,index) => {
    if (months > 8 && index % Math.ceil(months / 6) !== 0 && index !== months) return '';
    const date = new Date(new Date().getFullYear(), new Date().getMonth() + index, 1);
    return `<text x="${x(index)}" y="${height-14}" text-anchor="middle" fill="var(--muted)" font-size="10">${date.toLocaleDateString('en-GB',{month:'short',year:'2-digit'})}</text>`;
  }).join('');
  const points = (series,label,color) => series.map((value,index) => {
    const date = index === 0 ? 'Today' : new Date(new Date().getFullYear(),new Date().getMonth()+index,1).toLocaleDateString('en-GB',{month:'long',year:'numeric'});
    const amount = fmt(value);
    return `<circle class="forecast-data-point" cx="${x(index)}" cy="${y(value)}" r="${index===months?4.5:3.5}" fill="${color}" stroke="transparent" stroke-width="14" pointer-events="all" tabindex="0" role="button" aria-label="${label}, ${date}: ${amount}" onpointermove="showCashForecastTooltip(event,'${label}','${date}','${amount}')" onpointerleave="hideCashForecastTooltip()" onfocus="showCashForecastTooltip(event,'${label}','${date}','${amount}')" onblur="hideCashForecastTooltip()"><title>${label} · ${date}: ${amount}</title></circle>`;
  }).join('');
  const cashSeries = visibility.cash ? `<path d="${area(cashValues)}" fill="rgba(37,130,83,.13)"/><path d="${line(cashValues)}" fill="none" stroke="#258253" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${points(cashValues,'Liquid cash','#258253')}` : '';
  const assetSeries = visibility.assets ? `<path d="${area(assetValues)}" fill="rgba(82,116,168,.13)"/><path d="${line(assetValues)}" fill="none" stroke="#5274a8" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${points(assetValues,'Assets','#5274a8')}` : '';
  const endCash = cashValues.at(-1) || 0, endAssets = assetValues.at(-1) || 0;
  return `<div class="forecast-chart-title"><div><strong>12-month outlook</strong><span>Monthly projected values · hover or focus a point for details</span></div><div>${visibility.cash ? `<strong class="val">${fmt(endCash)} cash</strong>` : ''}${visibility.assets ? `<strong class="val">${fmt(endAssets)} assets</strong>` : ''}</div></div>
    <div class="forecast-chart-controls" role="group" aria-label="Show projected series">
      <label><input type="checkbox" name="forecastSeries[]" value="cash" ${visibility.cash ? 'checked' : ''} onchange="toggleForecastSeries('cash',this.checked)"><span class="cash-key">Liquid cash</span></label>
      <label><input type="checkbox" name="forecastSeries[]" value="assets" ${visibility.assets ? 'checked' : ''} onchange="toggleForecastSeries('assets',this.checked)"><span class="assets-key">Assets</span></label>
    </div>
    ${visibleValues.length ? `<div class="forecast-chart-plot"><svg class="cash-forecast-svg" viewBox="0 0 ${width} ${height}" role="group" aria-label="Projected liquid cash and assets over the next 12 months">${grid}${assetSeries}${cashSeries}${labels}</svg><div class="forecast-hover-tooltip" id="cashForecastHoverTooltip" role="status" aria-live="polite"></div></div>` : '<p class="forecast-chart-empty">Select Cash or Assets to display a projection.</p>'}
    <p class="forecast-chart-note">Illustrative estimates based on the current recorded monthly surplus. Asset projections include estimated pension contributions. Pension balances are excluded from the allocation chart.</p>`;
}

function showCashForecastTooltip(event, label, date, amount) {
  const tooltip = document.getElementById('cashForecastHoverTooltip'), plot = tooltip?.parentElement;
  if (!tooltip || !plot) return;
  tooltip.textContent = `${label} · ${date}: ${amount}`;
  tooltip.classList.add('is-visible');
  const rect = plot.getBoundingClientRect(), point = event?.currentTarget?.getBoundingClientRect?.();
  const px = Number.isFinite(event?.clientX) && event.clientX ? event.clientX - rect.left : (point ? point.left + point.width / 2 - rect.left : rect.width / 2);
  const py = Number.isFinite(event?.clientY) && event.clientY ? event.clientY - rect.top : (point ? point.top - rect.top : 0);
  tooltip.style.left = `${Math.max(8, Math.min(rect.width - 230, px + 12))}px`;
  tooltip.style.top = `${Math.max(4, py - 42)}px`;
}
function hideCashForecastTooltip() { document.getElementById('cashForecastHoverTooltip')?.classList.remove('is-visible'); }
function toggleForecastSeries(series, visible) {
  if (!window._cashForecastVisibility) window._cashForecastVisibility = { cash: true, assets: true };
  window._cashForecastVisibility[series] = !!visible;
  const config = window._cashForecastConfig, chart = document.getElementById('cashForecastChart');
  if (config && chart) chart.innerHTML = _buildCashForecastChart(config.forecast, config.startingCash, config.startingAssets);
}

function toggleOverviewStudentDebt(event) {
  event?.stopPropagation?.();
  if (!S.settings) S.settings = {};
  S.settings.includeStudentDebtInOverview = !S.settings.includeStudentDebtInOverview;
  save();
  renderOverview();
}

function overviewHoldingCurrentValue(holding) {
  const units = Number.parseFloat(holding?.shares) || 0;
  const quote = units > 0 && typeof getLivePrice === 'function' ? getLivePrice(holding?.ticker) : null;
  if (quote && typeof marketPriceInGBP === 'function') return marketPriceInGBP(quote) * units;
  return Number(holding?.current) || 0;
}

function overviewLinkedInvestmentValues() {
  const linkedValues = new Map();
  (Array.isArray(S.holdings) ? S.holdings : []).forEach(holding => {
    const ids = [...new Set((Array.isArray(holding?.linkedAccountIds) ? holding.linkedAccountIds : []).filter(id => id != null).map(String))];
    if (!ids.length) return;
    const value = Math.max(0, Number(overviewHoldingCurrentValue(holding)) || 0);
    ids.forEach(id => linkedValues.set(id, (linkedValues.get(id) || 0) + value));
  });
  return linkedValues;
}
function overviewIsInvestmentAccount(account) {
  const type = String(account?.type || '').toLowerCase();
  return Object.prototype.hasOwnProperty.call(account || {}, 'investmentCashBalance')
    || ['investment', 'brokerage', 'trading', 'stocks'].includes(type)
    || (typeof isIsaType === 'function' && isIsaType(type) && type !== 'help-to-buy-isa');
}

function overviewAllocationAccountValue(account, linkedValues = overviewLinkedInvestmentValues()) {
  const linkedHoldings = account?.id == null ? 0 : (linkedValues.get(String(account.id)) || 0);
  // Investment/Stocks & Shares ISA account.balance is the wrapper's total value.
  // Holdings are shown separately in assets, so only the residual cash belongs
  // in liquid/ISA account rows. Do not trust a stale cached cash field here.
  if (overviewIsInvestmentAccount(account)) {
    // Use the same transaction-ledger cash calculation as the Portfolio Value
    // snapshot. account.balance is a stale wrapper total in older imports.
    if (typeof investmentAccountDisplayCash === 'function') {
      return Math.max(0, Number(investmentAccountDisplayCash(account)) || 0);
    }
    return Math.max(0, (Number(account?.balance) || 0) - linkedHoldings);
  }
  if (Object.prototype.hasOwnProperty.call(account || {}, 'investmentCashBalance')) return Number(account.investmentCashBalance) || 0;
  return Math.max(0, (Number(account?.balance) || 0) - linkedHoldings);
}

function overviewInvestmentAccountTotalValue(account, linkedValues = overviewLinkedInvestmentValues()) {
  const cash = typeof investmentAccountDisplayCash === 'function'
    ? Number(investmentAccountDisplayCash(account)) || 0
    : overviewAllocationAccountValue(account, linkedValues);
  const linkedHoldings = account?.id == null ? 0 : (linkedValues.get(String(account.id)) || 0);
  return Math.max(0, cash) + Math.max(0, linkedHoldings);
}

function computeOverviewFinancials() {
  const holdings = Array.isArray(S.holdings) ? S.holdings : [];
  const accounts = Array.isArray(S.accounts) ? S.accounts : [];
  const properties = Array.isArray(S.properties) ? S.properties : [];
  const personalAssets = Array.isArray(S.personalAssets) ? S.personalAssets : [];
  const debts = Array.isArray(S.debts) ? S.debts : [];
  const amount = value => Number.isFinite(Number(value)) ? Number(value) : 0;
  const positive = value => Math.max(0, amount(value));
  // Linked holdings are already represented by their wrapper account balances.
  const linkedInvestmentByAccount = new Map();
  holdings.forEach(holding => {
    const ids = [...new Set((Array.isArray(holding.linkedAccountIds) ? holding.linkedAccountIds : []).filter(id => id != null).map(String))];
    if (!ids.length) return;
    const share = positive(typeof overviewHoldingCurrentValue === 'function' ? overviewHoldingCurrentValue(holding) : holding.current);
    ids.forEach(id => linkedInvestmentByAccount.set(id, (linkedInvestmentByAccount.get(id) || 0) + share));
  });
  const accountValueExcludingLinkedHoldings = account => overviewAllocationAccountValue(account, linkedInvestmentByAccount);

  const totInv = holdings.reduce((sum, holding) => sum + amount(holding.invested), 0);
  const totCur = holdings.reduce((sum, holding) => sum + (typeof overviewHoldingCurrentValue === 'function' ? overviewHoldingCurrentValue(holding) : amount(holding.current)), 0);
  const liquidTypes = ['current', 'savings', 'joint', 'cash'];
  const bankBal = accounts.filter(account => liquidTypes.includes(account.type))
    .reduce((sum, account) => sum + accountValueExcludingLinkedHoldings(account), 0);
  const otherAccountBal = accounts.filter(account => account.type === 'other')
    .reduce((sum, account) => sum + accountValueExcludingLinkedHoldings(account), 0);
  const creditCardBal = accounts.filter(account => account.type === 'credit-card')
    .reduce((sum, account) => sum + Math.abs(amount(account.balance)), 0);
  const pbAccountBal = accounts.filter(account => account.type === 'premium-bonds-acc')
    .reduce((sum, account) => sum + accountValueExcludingLinkedHoldings(account), 0);
  const pbBal = Math.max(positive(S.premiumBonds?.amount), pbAccountBal);
  const isaBal = accounts.filter(account => String(account.type || '').includes('isa'))
    .reduce((sum, account) => sum + accountValueExcludingLinkedHoldings(account), 0);
  // Pension accounts are stored in S.accounts but intentionally hidden from the
  // ordinary bank-account list. They still form part of total assets and net worth.
  const pensionBal = accounts.filter(account => /pension|sipp/i.test(String(account.type || '')))
    .reduce((sum, account) => sum + accountValueExcludingLinkedHoldings(account), 0);
  const investmentAccountBal = accounts.filter(account => ['investment', 'brokerage', 'trading', 'stocks'].includes(String(account.type || '').toLowerCase()))
    .reduce((sum, account) => sum + accountValueExcludingLinkedHoldings(account), 0);

  const personalAssetValue = personalAssets.reduce((sum, asset) => sum + positive(asset.currentValue), 0);
  // Linked finance is already represented by its Debts record. Only unlinked
  // balances reduce personal-asset equity here, preventing a duplicate liability.
  const personalAssetFinance = personalAssets.filter(asset => !asset.linkedDebtId || !(debts || []).some(debt => String(debt.id ?? debt._id ?? '') === String(asset.linkedDebtId)))
    .reduce((sum, asset) => sum + (typeof getPersonalAssetFinanceBalance === 'function' ? getPersonalAssetFinanceBalance(asset) : positive(asset.financeBalance)), 0);
  const personalAssetEquity = personalAssetValue - personalAssetFinance;

  const propertyValue = properties.reduce((sum, property) =>
    sum + positive(property.estValue || property.currentValue || property.purchasePrice), 0);
  const propertyMortgageTotal = properties.reduce((sum, property) =>
    sum + positive(property.mortgageBalance || property.mortgage || property.outstandingMortgage), 0);
  // Equity may be negative where a property's mortgage exceeds its current value.
  const propertyEquity = propertyValue - propertyMortgageTotal;

  const mortgageDebts = debts.filter(debt => /mortgage/i.test(String(debt.type || '') + ' ' + String(debt.name || '')));
  const creditCardAccounts = accounts.filter(account => account.type === 'credit-card');
  const isCreditCardDebt = debt => /credit[\s-]?card/i.test(String(debt.type || '') + ' ' + String(debt.name || ''));
  const isDuplicateCardDebt = debt => {
    if (!isCreditCardDebt(debt)) return false;
    const linkedId = debt.accountId ?? debt.linkedAccountId ?? debt.creditCardAccountId;
    return creditCardAccounts.some(account => {
      if (linkedId != null && account.id != null && String(linkedId) === String(account.id)) return true;
      const debtName = String(debt.name || '').trim().toLowerCase();
      return !!debtName && debtName === String(account.name || '').trim().toLowerCase();
    });
  };
  // Credit-card account balances are already deducted below. Avoid deducting a
  // matching credit-card debt record for the same account a second time.
  const otherDebts = debts.filter(debt => !mortgageDebts.includes(debt) && !isDuplicateCardDebt(debt));
  const mortgageDebtTotal = mortgageDebts.reduce((sum, debt) => sum + positive(debt.remaining ?? debt.total), 0);
  const unlinkedMortgageDebt = Math.max(0, mortgageDebtTotal - propertyMortgageTotal);
  const studentDebts = otherDebts.filter(debt => /student/i.test(String(debt.type || '') + ' ' + String(debt.name || '')));
  const studentDebtTot = studentDebts.reduce((sum, debt) => sum + positive(debt.remaining ?? debt.total), 0);
  const otherDebtTotal = otherDebts.reduce((sum, debt) => sum + positive(debt.remaining ?? debt.total), 0);
  const debtTot = otherDebtTotal + unlinkedMortgageDebt + personalAssetFinance;
  const netWorthDebtTot = otherDebts.filter(debt => !/student/i.test(String(debt.type || '') + ' ' + String(debt.name || '')))
    .reduce((sum, debt) => sum + positive(debt.remaining ?? debt.total), 0) + unlinkedMortgageDebt;

  const cashAvailable = bankBal + otherAccountBal + pbBal + isaBal + investmentAccountBal;
  const totalAssets = totCur + bankBal + otherAccountBal + pbBal + isaBal + pensionBal + investmentAccountBal + propertyEquity + personalAssetEquity;
  const netWorth = totalAssets - creditCardBal - netWorthDebtTot;
  return {
    totInv, totCur, bankBal, otherAccountBal, creditCardBal, pbBal, isaBal, pensionBal, investmentAccountBal, cashAvailable,
    propertyValue, propertyMortgageTotal, propertyEquity,
    personalAssetValue, personalAssetFinance, personalAssetEquity,
    totalAssets, debtTot, studentDebtTot, netWorthDebtTot, netWorth
  };
}

function computeFinancialForecast(totals) {
  const now = new Date();
  const remainingMonths = 12; // rolling 12-month outlook, independent of calendar-year position
  const today = [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');
  const isActiveOnDate = (start, end, hasEnd = true) =>
    (!start || String(start).slice(0, 10) <= today) &&
    (!hasEnd || !end || String(end).slice(0, 10) >= today);
  const positive = value => Math.max(0, Number.isFinite(Number(value)) ? Number(value) : 0);
  const personNames = Array.isArray(S.settings?.personNames) ? S.settings.personNames : [];
  // A one-person account is a personal forecast. Multi-person accounts retain
  // the existing household-wide view.
  const isPersonalForecast = personNames.length === 1;
  const forecastPersonIdx = 0;
  const appliesToForecastPerson = record =>
    !isPersonalForecast || record.person == null || Number(record.person) === forecastPersonIdx;
  const billShare = bill => {
    const total = positive(bill.amount);
    const count = Math.max(1, Number(bill.splitCount) || 1);
    if (!isPersonalForecast || count <= 1) return total;
    const personName = String(personNames[forecastPersonIdx] || '').trim().toLowerCase();
    const participants = Array.isArray(bill.splitParticipants) ? bill.splitParticipants : [];
    const amounts = Array.isArray(bill.splitAmounts) ? bill.splitAmounts : [];
    const splitIndex = personName ? participants.findIndex(name =>
      String(name || '').trim().toLowerCase() === personName) : -1;
    if (splitIndex >= 0 && amounts[splitIndex] != null && String(amounts[splitIndex]).trim() !== '' &&
        Number.isFinite(Number(amounts[splitIndex]))) return positive(amounts[splitIndex]);
    return total / count;
  };
  const activeByPerson = new Map();
  (S.salaries || []).filter(appliesToForecastPerson).forEach(sal => {
    if (sal.ongoing === false && !sal.endDate) return;
    const endDate = sal.endDate || '9999-12-31';
    if (!isActiveOnDate(sal.startDate, endDate)) return;
    const key = Number(sal.person || 0), previous = activeByPerson.get(key);
    if (!previous || (sal.startDate || '') > (previous.startDate || '')) activeByPerson.set(key, sal);
  });

  // Model each forecast pay month against the tax year in force on its
  // 6th-day pay reference date. This keeps April's policy transition from
  // being averaged away across a rolling 12-month forecast.
  let annualGrossIncome = 0;
  [...activeByPerson.values()].forEach(sal => { annualGrossIncome += positive(sal.gross) + positive(sal.bonus); });
  const forecastMonths = Array.from({ length: remainingMonths }, (_, index) =>
    new Date(now.getFullYear(), now.getMonth() + index, 6)
  );
  const monthlyIncomeByMonth = forecastMonths.map(payDate => {
    const nextTaxYear = payDate >= new Date(2027, 3, 6);
    const taxConfig = nextTaxYear && typeof UK_TAX_NEXT !== 'undefined' ? UK_TAX_NEXT : UK_TAX;
    const loanRules = nextTaxYear && typeof UK_STUDENT_LOAN_RULES_NEXT !== 'undefined'
      ? UK_STUDENT_LOAN_RULES_NEXT
      : (typeof UK_STUDENT_LOAN_RULES !== 'undefined' ? UK_STUDENT_LOAN_RULES : {});
    let takeHome = 0;
    [...activeByPerson.entries()].forEach(([personIdx, sal]) => {
      const baseGross = positive(sal.gross);
      const bonus = positive(sal.bonus);
      const gross = baseGross + bonus;
      const pension = baseGross * Math.max(0, Number(sal.pensionPct || 0)) / 100;
      const taxableIncome = Math.max(0, baseGross - pension) + bonus;
      const allowanceTaper = Math.min(Number(taxConfig.personalAllowance || 12570), Math.max(0, taxableIncome - 100000) / 2);
      let incomeTax = 0;
      (taxConfig.bands || []).forEach(band => {
        const from = Number(band.from || 0);
        const to = Number.isFinite(Number(band.to)) ? Number(band.to) : taxableIncome;
        incomeTax += Math.max(0, Math.min(taxableIncome, to) - from) * Number(band.rate || 0) / 100;
      });
      incomeTax += allowanceTaper * 0.40;
      const pt = Number(taxConfig.ni?.ptWeekly || 242) * 52;
      const uel = Number(taxConfig.ni?.uelWeekly || 967) * 52;
      const ni = Math.max(0, Math.min(gross, uel) - pt) * Number(taxConfig.ni?.mainRate || 8) / 100
        + Math.max(0, gross - uel) * Number(taxConfig.ni?.upperRate || 2) / 100;

      const personLoans = (S.debts || []).filter(debt =>
        debt.type === 'Student' && !debt.shared && Number(debt.person || 0) === personIdx
      );
      const plans = personLoans.length
        ? [...new Set(personLoans.map(debt => getUKStudentLoanPlan(debt, sal.studentLoan)).filter(Boolean))]
        : (sal.studentLoan && sal.studentLoan !== 'none' ? [sal.studentLoan] : []);
      const undergraduate = plans.filter(plan => plan !== 'postgrad')
        .map(plan => loanRules?.[plan]).filter(Boolean);
      const postgraduate = plans.includes('postgrad') ? loanRules?.postgrad : null;
      const monthlyGross = gross / 12;
      const undergraduateRepayment = undergraduate.length
        ? Math.max(0, monthlyGross - Math.min(...undergraduate.map(rule => Number(rule.threshold || 0))) / 12)
          * Number(undergraduate[0].rate || 9) / 100
        : 0;
      const postgraduateRepayment = postgraduate
        ? Math.max(0, monthlyGross - Number(postgraduate.threshold || 0) / 12)
          * Number(postgraduate.rate || 6) / 100
        : 0;
      takeHome += Math.max(0, gross - incomeTax - ni - pension) / 12
        - undergraduateRepayment - postgraduateRepayment;
    });
    return takeHome;
  });
  const monthlyIncome = monthlyIncomeByMonth.reduce((sum, value) => sum + value, 0) / remainingMonths;
  const studentLoanRepayments = [...activeByPerson.entries()].reduce((sum, [personIdx, sal]) => {
    const personLoans = (S.debts || []).filter(debt =>
      debt.type === 'Student' && !debt.shared && Number(debt.person || 0) === personIdx
    );
    const plans = personLoans.length
      ? [...new Set(personLoans.map(debt => getUKStudentLoanPlan(debt, sal.studentLoan)).filter(Boolean))]
      : (sal.studentLoan && sal.studentLoan !== 'none' ? [sal.studentLoan] : []);
    const baseGross = positive(sal.gross);
    const gross = baseGross + positive(sal.bonus);
    return sum + forecastMonths.reduce((monthSum, payDate) => {
      const rules = payDate >= new Date(2027, 3, 6) && typeof UK_STUDENT_LOAN_RULES_NEXT !== 'undefined'
        ? UK_STUDENT_LOAN_RULES_NEXT : (typeof UK_STUDENT_LOAN_RULES !== 'undefined' ? UK_STUDENT_LOAN_RULES : {});
      const undergraduate = plans.filter(plan => plan !== 'postgrad').map(plan => rules?.[plan]).filter(Boolean);
      const postgraduate = plans.includes('postgrad') ? rules?.postgrad : null;
      const monthlyGross = gross / 12;
      const undergrad = undergraduate.length
        ? Math.max(0, monthlyGross - Math.min(...undergraduate.map(rule => Number(rule.threshold || 0))) / 12)
          * Number(undergraduate[0].rate || 9) / 100
        : 0;
      const postgrad = postgraduate
        ? Math.max(0, monthlyGross - Number(postgraduate.threshold || 0) / 12)
          * Number(postgraduate.rate || 6) / 100
        : 0;
      return monthSum + undergrad + postgrad;
    }, 0);
  }, 0);
  // Employee pension contributions are deducted from take-home above; employer
  // contributions are not income, but both increase the projected pension asset.
  const monthlyPensionContributions = [...activeByPerson.values()].reduce((sum, sal) => {
    // Match the Salary page: pension percentages apply to base gross salary,
    // not annual bonus amounts unless a bonus-specific pension rule is recorded.
    const gross = positive(sal.gross);
    return sum + gross * (Math.max(0, Number(sal.pensionPct || 0)) + Math.max(0, Number(sal.employerPension || 0))) / 100 / 12;
  }, 0);

  const activeRentedHomes = (S.rentedProperties || []).filter(rent =>
    isActiveOnDate(rent.tenancyStart, rent.tenancyEnd, !!rent.hasTenancyEnd)
  );
  const debts = S.debts || [];
  const activeDebts = debts.filter(debt => appliesToForecastPerson(debt) && isActiveOnDate(debt.start, debt.end) && positive(debt.remaining ?? debt.total) > 0);
  const mortgageDebts = activeDebts.filter(debt => /mortgage/i.test(String(debt.type || '') + ' ' + String(debt.name || '')));
  const forecastProperties = (S.properties || []).filter(appliesToForecastPerson);
  // The recorded date is the end of the current deal/fix, not the end of the mortgage.
  // Repayments continue after a fixed-rate deal expires, so keep them in the forecast.
  const propertyMortgagePayments = forecastProperties.reduce((sum, property) => sum + positive(property.mortgageMonthly), 0);

  const billTotals = (S.bills || []).filter(bill =>
    appliesToForecastPerson(bill) && bill.occurrence !== 'one-off' && isActiveOnDate('', bill.endDate)
  ).reduce((totals, bill) => {
    const amount = billShare(bill);
    const factors = { weekly: 52/12, fortnightly: 26/12, monthly: 1, quarterly: 1/3, annually: 1/12, yearly: 1/12 };
    const monthly = amount * (factors[bill.occurrence || 'monthly'] ?? 1);
    const label = String(bill.name || '') + ' ' + String(bill.category || '');
    if (/\brent\b/i.test(label)) totals.rent += monthly;
    else if (/mortgage/i.test(label)) totals.mortgage += monthly;
    else if (/service charge|ground rent/i.test(label)) totals.propertyCosts += monthly;
    else totals.other += monthly;
    return totals;
  }, { other: 0, rent: 0, mortgage: 0, propertyCosts: 0 });

  const propertyRentPaid = activeRentedHomes.reduce((sum, rent) => {
    const fullRent = positive(rent.monthlyRent);
    const people = Math.max(1, Number(rent.peopleCount) || 1);
    return sum + (isPersonalForecast && rent.splitRent && people > 1 ? fullRent / people : fullRent);
  }, 0);
  // Dedicated rent records and Bills may describe the same commitment. Use the
  // larger household total to avoid charging the same rent twice.
  const monthlyRentPaid = Math.max(propertyRentPaid, billTotals.rent);
  const debtMortgageMonthly = mortgageDebts.reduce((sum, debt) => sum + positive(debt.monthly), 0);
  // Mortgage payments can be recorded in Bills, Debts or Property details.
  // These screens do not store a reliable cross-link, so use the largest total
  // source rather than adding potentially duplicate representations together.
  const monthlyMortgagePayments = Math.max(debtMortgageMonthly, propertyMortgagePayments, billTotals.mortgage);

  const monthlyRentalIncome = forecastProperties.filter(property => property.isRented &&
    isActiveOnDate(property.tenancyStart, property.tenancyEnd, !!property.hasTenancyEnd)
  ).reduce((sum, property) => sum + positive(property.rentalMonthly), 0);
  const propertyAnnualCharges = forecastProperties.reduce((sum, property) =>
    sum + positive(property.serviceCharge) + positive(property.groundRent), 0);
  // Property details store these charges annually; matching bill entries may
  // also exist, so compare source totals rather than add likely duplicates.
  const monthlyPropertyCosts = Math.max(propertyAnnualCharges / 12, billTotals.propertyCosts);
  const monthlyBills = billTotals.other + monthlyRentPaid;
  const nonMortgageDebtPayments = activeDebts.filter(debt =>
    debt.type !== 'Student' && !/mortgage/i.test(String(debt.type || '') + ' ' + String(debt.name || ''))
  ).reduce((sum, debt) => sum + positive(debt.monthly), 0);
  const monthlyDebtPayments = nonMortgageDebtPayments + monthlyMortgagePayments;
  const monthlyCommittedOutgoings = monthlyBills + monthlyPropertyCosts + monthlyMortgagePayments;
  const afterBills = monthlyIncome - monthlyCommittedOutgoings;
  const billsVsTakeHomePct = monthlyIncome > 0 ? monthlyCommittedOutgoings / monthlyIncome * 100 : 0;
  const monthlySurplus = monthlyIncome + monthlyRentalIncome - monthlyBills - monthlyPropertyCosts - monthlyDebtPayments;

  // This is an asset-value projection, not just a bank-cash projection. Include
  // investment holdings, cash/ISAs/Premium Bonds, pensions, property equity and
  // personal-asset value. Monthly surplus is then added once for the remaining months.
  const startingAssets = Number(totals.totalAssets ??
    (Number(totals.totCur || 0) + Number(totals.bankBal || 0) + Number(totals.otherAccountBal || 0) + Number(totals.pbBal || 0) +
      Number(totals.isaBal || 0) + Number(totals.pensionBal || 0)));
  const projectedSurplus = monthlySurplus * remainingMonths;
  const projectedPensionContributions = monthlyPensionContributions * remainingMonths;
  const predictedCashAssets = startingAssets + projectedSurplus + projectedPensionContributions;
  const predictedLiquidCash = Number(totals.cashAvailable || 0) + projectedSurplus;
  const usesPlan4ThresholdEstimate = [...activeByPerson.entries()].some(([personIdx, sal]) => {
    const personLoans = (S.debts || []).filter(debt =>
      debt.type === 'Student' && !debt.shared && Number(debt.person || 0) === personIdx
    );
    const plans = personLoans.length
      ? [...new Set(personLoans.map(debt => getUKStudentLoanPlan(debt, sal.studentLoan)).filter(Boolean))]
      : (sal.studentLoan && sal.studentLoan !== 'none' ? [sal.studentLoan] : []);
    return plans.includes('plan4');
  });
  return {
    annualGrossIncome, monthlyIncome, studentLoanRepayments, monthlyRentalIncome,
    isPersonalForecast, forecastPersonName: isPersonalForecast ? personNames[0] : null,
    monthlyRentPaid, monthlyPropertyCosts, monthlyMortgagePayments, monthlyBills, monthlyDebtPayments,
    monthlyCommittedOutgoings, afterBills, billsVsTakeHomePct, monthlySurplus,
    startingAssets, projectedSurplus, monthlyPensionContributions, projectedPensionContributions, predictedCashAssets, predictedLiquidCash,
    avgSavings: monthlySurplus, remainingMonths,
    projectedNetWorth: Math.round(totals.netWorth + projectedSurplus + projectedPensionContributions),
    assumptions: (isPersonalForecast ? 'Personal estimate for ' + personNames[0] : 'Household estimate') + ' using active salary records, approximate UK income tax and National Insurance, pension deductions, student-loan plans, active recurring bills, rent, mortgage and recorded debt payments. Single-person forecasts use that person’s salary and assigned commitments; split bills and split rent use the recorded personal share. Asset value includes recorded investments, bank/cash/other accounts, ISAs, Premium Bonds, pensions, property equity and personal-asset equity. The projection adds estimated employee and employer pension contributions from active salary records, based on base salary rather than annual bonuses. Rent and mortgage entries recorded in more than one section are deduplicated by comparing source totals. Excludes variable spending, unrecorded property costs, standalone fixed pension contributions not linked to salary records, and future changes in salary, spending or policy beyond the published 2027/28 thresholds.' + (usesPlan4ThresholdEstimate ? ' Plan 4 uses a £35,185 2027/28 figure reported by payroll-industry guidance; treat it as an estimate pending an official public SLC threshold notice.' : '')
  };
}

// ══════════════════════════════════════════════════
// STAT CARD MODAL
// ══════════════════════════════════════════════════

function _openStatModal(type, totals) {
  // Remove existing modal if any
  const existing = document.getElementById('statCardModal');
  if (existing) existing.remove();

  let title = '', rows = [];

  if (type === 'networth') {
    title = 'Net Worth Breakdown';
    // Holdings
    S.holdings.forEach(h => {
      rows.push({ label: `${_overviewEscHtml(h.ticker || h.name || 'Holding')} <span style="opacity:.5;font-size:11px;">${_overviewEscHtml(h.type || 'investment')}</span>`, value: overviewHoldingCurrentValue(h), sub: `invested ${fmt(h.invested)}`, color: overviewHoldingCurrentValue(h) >= h.invested ? 'pos' : 'neg' });
    });
    // Bank and cash accounts. Premium Bonds are shown once as a separate total.
    S.accounts.filter(a => ['current', 'savings', 'joint', 'cash'].includes(a.type)).forEach(a => {
      rows.push({ label: `${_overviewEscHtml(a.name || 'Account')} <span style="opacity:.5;font-size:11px;">${_overviewEscHtml(a.type)}</span>`, value: overviewAllocationAccountValue(a), color: 'neu' });
    });
    (S.accounts || []).filter(a => a.type === 'other').forEach(a => {
      rows.push({ label: `${_overviewEscHtml(a.name || 'Other account')} <span style="opacity:.5;font-size:11px;">other asset account</span>`, value: overviewAllocationAccountValue(a), color: 'neu' });
    });
    // Credit cards are liabilities and are displayed as negative balances.
    S.accounts.filter(a => a.type === 'credit-card').forEach(a => {
      rows.push({ label: `${_overviewEscHtml(a.name || 'Credit card')} <span style="opacity:.5;font-size:11px;">credit card</span>`, value: -Math.abs(Number(a.balance || 0)), color: 'neg' });
    });
    // ISAs and pensions are separate account types in the Accounts store.
    (S.accounts || []).filter(a => ['investment', 'brokerage', 'trading', 'stocks'].includes(String(a.type || '').toLowerCase())).forEach(a => {
      rows.push({ label: `${_overviewEscHtml(a.name || 'Investment account')} <span style="opacity:.5;font-size:11px;">investment account cash</span>`, value: overviewAllocationAccountValue(a), color: 'pos' });
    });
    (S.accounts || []).filter(a => String(a.type || '').includes('isa')).forEach(a => {
      rows.push({ label: `${_overviewEscHtml(a.name || 'ISA')} <span style="opacity:.5;font-size:11px;">ISA</span>`, value: overviewAllocationAccountValue(a), color: 'pos' });
    });
    (S.accounts || []).filter(a => /pension|sipp/i.test(String(a.type || ''))).forEach(a => {
      rows.push({ label: `${_overviewEscHtml(a.name || 'Pension')} <span style="opacity:.5;font-size:11px;">pension</span>`, value: overviewAllocationAccountValue(a), color: 'pos' });
    });
    if (totals.pbBal) rows.push({ label: 'Premium Bonds', value: totals.pbBal, color: 'neu' });
    // Property equity includes owned and rented-out properties. Mortgage balances
    // are netted here so linked mortgage debts are not deducted a second time.
    (S.properties || []).forEach(p => {
      const value = Number(p.estValue || p.currentValue || p.purchasePrice || 0);
      const mortgage = Math.max(0, Number(p.mortgageBalance || p.mortgage || p.outstandingMortgage || 0));
      if (value || mortgage) rows.push({
        label: `${_overviewEscHtml(p.name || p.nickname || p.address || 'Property')} <span style="opacity:.5;font-size:11px;">property equity</span>`,
        value: value - mortgage,
        sub: `value ${fmt(value)}${mortgage ? ` · mortgage ${fmt(mortgage)}` : ''}`,
        color: value >= mortgage ? 'pos' : 'neg'
      });
    });
    // Personal-asset equity is shown net of its associated finance balance.
    (S.personalAssets || []).forEach(asset => {
      const value = Math.max(0, Number(asset.currentValue || 0));
      const finance = Math.max(0, Number(asset.financeBalance || 0));
      rows.push({
        label: `${_overviewEscHtml(asset.name || 'Personal asset')} <span style="opacity:.5;font-size:11px;">personal asset</span>`,
        value: value - finance,
        sub: `value ${fmt(value)}${finance ? ` · finance ${fmt(finance)}` : ''}`,
        color: value >= finance ? 'pos' : 'neg'
      });
    });
    // Deduct conventional debts, but only the mortgage portion not already
    // reflected in property or personal-asset equity.
    let mortgageCoveredByProperty = Number(totals.propertyMortgageTotal || 0);
    (S.debts || []).filter(d => !/student/i.test(String(d.type || '') + ' ' + String(d.name || ''))).forEach(d => {
      let amt = Math.max(0, Number(d.remaining ?? d.total ?? 0));
      if (/mortgage/i.test(String(d.type || '') + ' ' + String(d.name || ''))) {
        const covered = Math.min(amt, mortgageCoveredByProperty);
        mortgageCoveredByProperty -= covered;
        amt -= covered;
      }
      if (amt > 0) rows.push({ label: `${_overviewEscHtml(d.name || 'Debt')} <span style="opacity:.5;font-size:11px;">debt</span>`, value: -amt, color: 'neg' });
    });
    // Divider + total
    rows.push({ divider: true });
    rows.push({ label: '<strong>Total Net Worth</strong>', value: totals.netWorth, color: totals.netWorth >= 0 ? 'pos' : 'neg', bold: true });
  }

  else if (type === 'pl') {
    title = 'Unrealised P&L by Holding';
    const sorted = [...S.holdings].sort((a, b) => (overviewHoldingCurrentValue(b) - b.invested) - (overviewHoldingCurrentValue(a) - a.invested));
    sorted.forEach(h => {
      const current = overviewHoldingCurrentValue(h), pl = current - h.invested;
      const pctVal = h.invested ? ((pl / h.invested) * 100).toFixed(1) : 0;
      rows.push({ label: `${_overviewEscHtml(h.ticker || h.name || 'Holding')} <span style="opacity:.5;font-size:11px;">${_overviewEscHtml(h.type || 'investment')}</span>`, value: pl, sub: `${pctVal >= 0 ? '+' : ''}${pctVal}% · current ${fmt(current)}`, color: pl >= 0 ? 'pos' : 'neg', signed: true });
    });
    rows.push({ divider: true });
    const totalPl = totals.totCur - totals.totInv;
    rows.push({ label: '<strong>Total P&L</strong>', value: totalPl, color: totalPl >= 0 ? 'pos' : 'neg', bold: true, signed: true });
  }

  else if (type === 'liquid') {
    title = 'Liquid Assets';
    let liquidTotal = 0;
    const addLiquidRow = (row) => { rows.push(row); liquidTotal += Number(row.value) || 0; };
    S.accounts.filter(a => ['current', 'savings', 'joint', 'cash'].includes(a.type)).forEach(a => {
      addLiquidRow({ label: `${_overviewEscHtml(a.name || 'Account')} <span style="opacity:.5;font-size:11px;">${_overviewEscHtml(a.type || '')}</span>`, value: overviewAllocationAccountValue(a), color: 'pos' });
    });
    (S.accounts || []).filter(a => String(a.type || '').includes('isa')).forEach(a => {
      const value = overviewIsInvestmentAccount(a) ? overviewInvestmentAccountTotalValue(a) : overviewAllocationAccountValue(a);
      addLiquidRow({ label: `${_overviewEscHtml(a.name || 'ISA')} <span style="opacity:.5;font-size:11px;">${overviewIsInvestmentAccount(a) ? 'ISA including investments' : 'ISA'}</span>`, value, color: 'pos' });
    });
    (S.accounts || []).filter(a => ['investment', 'brokerage', 'trading', 'stocks'].includes(String(a.type || '').toLowerCase())).forEach(a => {
      addLiquidRow({ label: `${_overviewEscHtml(a.name || 'Investment account')} <span style="opacity:.5;font-size:11px;">investment account including holdings</span>`, value: overviewInvestmentAccountTotalValue(a), color: 'pos' });
    });
    if (totals.pbBal) addLiquidRow({ label: 'Premium Bonds', value: totals.pbBal, color: 'pos' });
    rows.push({ divider: true });
    rows.push({ label: '<strong>Total Liquid Assets</strong>', value: liquidTotal, color: 'pos', bold: true });
  }

  else if (type === 'isa') {
    title = 'ISA Holdings Detail';
    const isaAccs = S.accounts.filter(a => a.type.includes('isa'));
    isaAccs.forEach(a => {
      const info = (typeof ISA_INFO !== 'undefined' && ISA_INFO[a.type]) || {};
      const used = Math.min(a.contrib || 0, info.limit || 20000);
      const limit = info.limit || 20000;
      rows.push({ label: `${_overviewEscHtml(a.name || 'ISA')} <span style="opacity:.5;font-size:11px;">${_overviewEscHtml(a.type.replace('-', ' ').toUpperCase())}</span>`, value: overviewAllocationAccountValue(a), sub: `${fmt(used)} contributed · ${fmt(limit - used)} allowance left`, color: 'pos' });
    });
    rows.push({ divider: true });
    rows.push({ label: '<strong>Total ISA Value</strong>', value: totals.isaTot, color: 'pos', bold: true });
  }

  else if (type === 'debts') {
    title = 'Debt Breakdown';
    let mortgageCoveredByProperty = (S.properties || []).reduce((sum, property) => sum + Math.max(0, Number(property.mortgageBalance || property.mortgage || property.outstandingMortgage || 0)), 0);
    const sorted = [...(S.debts || [])].sort((a, b) => Number(b.remaining ?? b.total ?? 0) - Number(a.remaining ?? a.total ?? 0));
    const includeStudentDebt = !!S.settings?.includeStudentDebtInOverview;
    sorted.filter(d => includeStudentDebt || !/student/i.test(String(d.type || '') + ' ' + String(d.name || ''))).forEach(d => {
      let amt = Math.max(0, Number(d.remaining ?? d.total ?? 0));
      const rate = d.rate ? ` · ${d.rate}% APR` : '';
      const month = d.monthly ? ` · ${fmt(d.monthly)}/mo` : '';
      const isMortgage = /mortgage/i.test(String(d.type || '') + ' ' + String(d.name || ''));
      if (isMortgage && mortgageCoveredByProperty > 0) {
        const covered = Math.min(amt, mortgageCoveredByProperty);
        mortgageCoveredByProperty -= covered;
        amt -= covered;
        if (covered > 0) rows.push({ label: `${_overviewEscHtml(d.name || 'Mortgage')} <span style="opacity:.5;font-size:11px;">mortgage</span>`, value: 0, sub: `${fmt(covered)} already reflected in property equity — not counted twice`, color: 'neu' });
      }
      if (amt > 0) rows.push({ label: `${_overviewEscHtml(d.name || 'Debt')} <span style="opacity:.5;font-size:11px;">${_overviewEscHtml(d.type || 'debt')}</span>`, value: -amt, sub: `${fmt(amt)} included in total${rate}${month}`, color: 'neg', signed: false, absDisplay: true });
    });
    (S.accounts || []).filter(a => a.type === 'credit-card').forEach(a => {
      const amount = Math.abs(Number(a.balance || 0));
      if (amount > 0) rows.push({ label: `${_overviewEscHtml(a.name || 'Credit card')} <span style="opacity:.5;font-size:11px;">credit card</span>`, value: -amount, sub: `${fmt(amount)} outstanding`, color: 'neg', signed: false, absDisplay: true });
    });
    (S.personalAssets || []).forEach(asset => {
      const finance = Math.max(0, Number(asset.financeBalance || 0));
      if (finance > 0) rows.push({ label: `${_overviewEscHtml(asset.name || 'Personal asset')} finance`, value: -finance, sub: 'Outstanding finance on a personal asset', color: 'neg', signed: false, absDisplay: true });
    });
    rows.push({ divider: true });
    rows.push({ label: '<strong>Total debt shown</strong>', value: -((totals.debtTot - (includeStudentDebt ? 0 : totals.studentDebtTot || 0)) + totals.creditCardBal), color: 'neg', bold: true, absDisplay: true });
    rows.push({ label: '<strong>Debt counted in net worth</strong>', value: -((totals.netWorthDebtTot ?? totals.debtTot) + totals.creditCardBal), color: 'neg', bold: true, absDisplay: true });
  }

  else if (type === 'forecast') {
    title = 'Forecast Inputs';
    const f = totals.forecast;
    rows.push({ label: 'Predicted cash/assets value', value: f.predictedCashAssets, color: f.predictedCashAssets >= 0 ? 'pos' : 'neg', sub: 'Starting recorded assets plus estimated surplus through year-end' });
    rows.push({ label: 'Starting recorded assets', value: f.startingAssets, color: 'neu' });
    rows.push({ label: 'Investment holdings', value: totals.totCur, color: 'neu' });
    rows.push({ label: 'Bank and cash accounts', value: totals.bankBal, color: 'neu' });
    rows.push({ label: 'Other financial accounts', value: totals.otherAccountBal || 0, color: 'neu' });
    rows.push({ label: 'ISAs', value: totals.isaBal, color: 'neu' });
    rows.push({ label: 'Premium Bonds', value: totals.pbBal, color: 'neu' });
    rows.push({ label: 'Pension accounts', value: totals.pensionBal || 0, color: 'neu' });
    rows.push({ label: 'Property equity', value: totals.propertyEquity || 0, color: 'neu' });
    rows.push({ label: 'Personal asset equity', value: totals.personalAssetEquity || 0, color: 'neu', sub: 'Recorded value less outstanding asset finance' });
    rows.push({ label: 'Projected surplus over remaining months', value: f.projectedSurplus, color: f.projectedSurplus >= 0 ? 'pos' : 'neg', signed: true });
    rows.push({ label: 'Projected pension contributions', value: f.projectedPensionContributions || 0, color: 'pos', sub: 'Employee and employer percentages applied to base salary (excluding bonuses)' });
    rows.push({ label: 'Projected end-of-year net worth', value: f.projectedNetWorth, color: f.projectedNetWorth >= 0 ? 'pos' : 'neg' });
    rows.push({ divider: true });
    rows.push({ label: 'Estimated monthly surplus', value: f.monthlySurplus, color: f.monthlySurplus >= 0 ? 'pos' : 'neg', signed: true });
    rows.push({ label: 'Estimated take-home income (after student loan)', value: f.monthlyIncome, color: 'neu' });
    if (f.studentLoanRepayments > 0) rows.push({ label: 'Estimated student loan deductions', value: -f.studentLoanRepayments / 12, color: 'neg', sub: 'Calculated from linked salary and plan thresholds' });
    rows.push({ label: f.isPersonalForecast ? 'Your recurring monthly bills (including rent)' : 'Recurring monthly bills (including rent)', value: -f.monthlyBills, color: 'neg', absDisplay: true, sub: f.isPersonalForecast ? 'Your assigned bills and recorded rent share' : 'Household recurring commitments' });
    if (f.monthlyPropertyCosts > 0) rows.push({ label: 'Service charge and ground rent', value: -f.monthlyPropertyCosts, color: 'neg', absDisplay: true, sub: 'Annual property charges converted to a monthly amount' });
    if (f.monthlyMortgagePayments > 0) rows.push({ label: f.isPersonalForecast ? 'Your mortgage commitment' : 'Mortgage commitment', value: -f.monthlyMortgagePayments, color: 'neg', absDisplay: true, sub: f.isPersonalForecast ? 'Your assigned property or mortgage-debt payment' : 'Recorded household mortgage payments' });
    rows.push({ label: 'Monthly commitments as a share of take-home', value: f.billsVsTakeHomePct, displayValue: `${f.billsVsTakeHomePct.toFixed(1)}%`, color: 'neu', sub: `${fmt(f.afterBills)} remaining after recorded bills, rent and mortgage` });
    rows.push({ label: 'Other debt payments', value: -(f.monthlyDebtPayments - f.monthlyMortgagePayments), color: 'neg', absDisplay: true });
  }

  // Build HTML
  const rowsHTML = rows.map(r => {
    if (r.divider) return `<div style="border-top:1px solid var(--border);margin:8px 0;"></div>`;
    const valDisplay = r.displayValue !== undefined
      ? `<span class="val ${r.color}" style="${r.bold ? 'font-size:15px;font-variation-settings:\'wght\' 700;' : ''}">${r.displayValue}</span>`
      : r.absDisplay
      ? `<span class="val ${r.color}" style="${r.bold ? 'font-size:15px;font-variation-settings:\'wght\' 700;' : ''}">${fmt(Math.abs(r.value))}</span>`
      : `<span class="val ${r.color}" style="${r.bold ? 'font-size:15px;font-variation-settings:\'wght\' 700;' : ''}">${r.signed ? (r.value >= 0 ? '+' : '') + fmt(Math.abs(r.value)) : fmt(r.value)}</span>`;
    return `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;padding:8px 0;border-bottom:1px solid rgba(0,0,0,.04);">
        <div>
          <div style="font-size:13px;color:var(--text);">${r.label}</div>
          ${r.sub ? `<div style="font-size:11px;color:var(--muted);margin-top:2px;">${r.sub}</div>` : ''}
        </div>
        ${valDisplay}
      </div>`;
  }).join('');

  const modal = document.createElement('div');
  modal.id = 'statCardModal';
  modal.innerHTML = `
    <div id="statCardOverlay" style="
      position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9998;
      display:flex;align-items:center;justify-content:center;
      backdrop-filter:blur(4px);animation:fadeInModal .18s ease;">
      <div style="
        background:var(--card,#fff);border-radius:16px;
        box-shadow:0 24px 60px rgba(0,0,0,.22);
        width:min(480px,92vw);max-height:80vh;
        display:flex;flex-direction:column;
        animation:slideUpModal .22s cubic-bezier(.34,1.56,.64,1);">
        <!-- Header -->
        <div style="display:flex;justify-content:space-between;align-items:center;padding:20px 22px 14px;border-bottom:1px solid var(--border);">
          <div style="font-size:16px;font-variation-settings:'wght' 700;color:var(--text);">${title}</div>
          <button id="statModalClose" style="background:none;border:none;font-size:22px;cursor:pointer;color:var(--muted);line-height:1;padding:2px 6px;border-radius:6px;" aria-label="Close">×</button>
        </div>
        <!-- Body -->
        <div style="overflow-y:auto;padding:4px 22px 20px;flex:1;">
          ${rowsHTML}
        </div>
      </div>
    </div>`;

  // Inject animation keyframes once
  if (!document.getElementById('modalKeyframes')) {
    const s = document.createElement('style');
    s.id = 'modalKeyframes';
    s.textContent = `
      @keyframes fadeInModal { from{opacity:0} to{opacity:1} }
      @keyframes slideUpModal { from{opacity:0;transform:translateY(24px) scale(.97)} to{opacity:1;transform:translateY(0) scale(1)} }
      .card-expand-hint { font-size:10px;color:var(--muted);margin-top:6px;opacity:.6;transition:opacity .15s; }
      .clickable-card:hover .card-expand-hint { opacity:1; }
      .clickable-card { transition:transform .15s,box-shadow .15s;cursor:pointer; }
      .clickable-card:hover { transform:translateY(-2px);box-shadow:0 8px 24px rgba(0,0,0,.12); }
      .stat-card.sc-red:hover { transform:none;box-shadow:none; }
      .stat-card.sc-red .clickable-card:hover { transform:none;box-shadow:none; }
      .stat-card.sc-red .card-expand-hint { cursor:pointer;transition:color .15s,opacity .15s; }
      .stat-card.sc-red .card-expand-hint:hover { opacity:1;color:var(--accent); }
    `;
    document.head.appendChild(s);
  }

  document.body.appendChild(modal);

  // Close handlers
  const close = () => modal.remove();
  document.getElementById('statModalClose').addEventListener('click', close);
  document.getElementById('statCardOverlay').addEventListener('click', e => { if (e.target === e.currentTarget) close(); });
  document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc); } });
}

// ══════════════════════════════════════════════════
// UPCOMING EVENTS TICKER
// ══════════════════════════════════════════════════

function _escapeOverviewText(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function _renderEventsTicker(now = new Date()) {
  const wrapper = document.getElementById('eventsTickerWrapper');
  const el = document.getElementById('eventsTicker');
  if (!wrapper || !el) return;

  const events = [];
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const dateOnly = value => {
    if (!value) return null;
    const d = value instanceof Date ? new Date(value) : new Date(String(value).length === 10 ? value + 'T00:00:00' : value);
    if (Number.isNaN(d.getTime())) return null;
    d.setHours(0, 0, 0, 0);
    return d;
  };
  const daysDiff = value => {
    const d = dateOnly(value);
    return d ? Math.round((d - today) / 86400000) : null;
  };
  const addEvent = (emoji, label, date, amount, kind = 'upcoming') => {
    const days = daysDiff(date);
    if (days === null || days < 0) return;
    events.push({ emoji, label, days, amount, kind });
  };

  // ISA year reset (5 April).
  const isaReset = new Date(today.getFullYear(), 3, 5);
  if (isaReset < today) isaReset.setFullYear(isaReset.getFullYear() + 1);
  if (daysDiff(isaReset) <= 60) addEvent('🏦', 'ISA year resets', isaReset);

  // Premium Bond draw: show this month's draw if it is still upcoming, otherwise next month's.
  if (S.premiumBonds?.amount && typeof getPBPrizeDrawDate === 'function') {
    const thisMonthDraw = getPBPrizeDrawDate(today.getFullYear(), today.getMonth() + 1);
    const drawDate = daysDiff(thisMonthDraw) >= 0
      ? thisMonthDraw
      : getPBPrizeDrawDate(today.getFullYear(), today.getMonth() + 2);
    addEvent('🎟️', 'Premium Bonds prize draw', drawDate, 0, 'positive');
  }

  // Every bill's next scheduled payment, including one-off bills with a date.
  (S.bills || []).forEach(bill => {
    if (bill.paid || (bill.occurrence === 'one-off' && !bill.paymentDate) || typeof getNextPaymentDate !== 'function') return;
    const next = getNextPaymentDate(bill);
    addEvent(bill.emoji || '🧾', `Bill: ${bill.name || 'Payment'}`, next, Number(bill.amount) || 0, 'outgoing');
  });

  // Unpaid freelance invoices with a due date are expected incoming payments.
  (S.invoices || []).filter(invoice => invoice.status !== 'paid' && invoice.dueDate).forEach(invoice => {
    addEvent('🧾', `Invoice due: ${invoice.client || invoice.invoiceNum || 'Freelance payment'}`, invoice.dueDate, Number(invoice.amount) || 0, 'income');
  });

  // Expected PAYE salary dates for active employment records.
  const nextSalaryDate = salary => {
    const payDay = salary.payDay || '';
    const customDay = Number(salary.payDayCustom) || 0;
    const start = dateOnly(salary.startDate);
    const end = dateOnly(salary.endDate);
    if (start && start > today) return null;
    if (end && end < today) return null;
    if (salary.ongoing === false && !end) return null;

    if (payDay === 'weekly') {
      const d = new Date(today);
      d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7 || 7));
      return d;
    }
    if (payDay === 'bi_weekly' || payDay === 'four_weekly') {
      const interval = payDay === 'bi_weekly' ? 14 : 28;
      const anchor = start || today;
      const d = new Date(anchor);
      while (d <= today) d.setDate(d.getDate() + interval);
      return d;
    }
    let day = payDay === 'last_day' ? 0
      : payDay === 'first_day' ? 1
      : payDay === '15th' ? 15
      : payDay === '25th' ? 25
      : payDay === 'custom' ? customDay : 0;
    if (!day) return null;
    const candidate = day === 0
      ? new Date(today.getFullYear(), today.getMonth() + 1, 0)
      : new Date(today.getFullYear(), today.getMonth(), Math.min(day, 28));
    if (candidate <= today) {
      if (day === 0) return new Date(today.getFullYear(), today.getMonth() + 2, 0);
      return new Date(today.getFullYear(), today.getMonth() + 1, Math.min(day, 28));
    }
    return candidate;
  };

  const activeSalaries = (S.salaries || []).filter(salary => {
    const start = dateOnly(salary.startDate);
    const end = dateOnly(salary.endDate);
    return (!start || start <= today) && (!end || end >= today);
  });
  const salaryGroups = new Map();
  activeSalaries.forEach(salary => {
    const key = `${Number(salary.person || 0)}|${String(salary.employer || '').trim().toLowerCase()}`;
    const current = salaryGroups.get(key);
    if (!current || String(salary.startDate || '') > String(current.startDate || '')) salaryGroups.set(key, salary);
  });
  salaryGroups.forEach(salary => {
    const date = nextSalaryDate(salary);
    if (date) addEvent('💷', `Next salary: ${salary.employer || 'Expected pay'}`, date, 0, 'income');
    (typeof getSalaryBonuses === 'function' ? getSalaryBonuses(salary) : (salary.bonuses || [])).forEach(bonus => {
      if (bonus.date && Number(bonus.amount) > 0) addEvent('🎁', bonus.label || `Bonus: ${salary.employer || 'Salary'}`, bonus.date, Number(bonus.amount), 'income');
    });
  });

  // Goals with target dates.
  (S.goals || []).filter(goal => goal.date).forEach(goal => {
    addEvent(goal.emoji || '🎯', `Goal: ${goal.name}`, goal.date);
  });

  // Next scheduled monthly debt instalments (date is an estimate where no day is stored).
  (S.debts || []).filter(debt => Number(debt.monthly) > 0).forEach(debt => {
    const paymentDate = new Date(today);
    paymentDate.setMonth(paymentDate.getMonth() + 1);
    addEvent('💳', `Debt payment: ${debt.name}`, paymentDate, Number(debt.monthly), 'outgoing');
  });

  // Estimated debt payoff dates.
  (S.debts || []).filter(debt => {
    const remaining = Number(debt.remaining ?? debt.total);
    const monthly = Number(debt.monthly);
    return Number.isFinite(remaining) && remaining > 0 && Number.isFinite(monthly) && monthly > 0;
  }).forEach(debt => {
    const months = Math.ceil(Number(debt.remaining ?? debt.total) / Number(debt.monthly));
    const payoffDate = new Date(today);
    payoffDate.setMonth(payoffDate.getMonth() + months);
    addEvent('💳', `${debt.name} paid off`, payoffDate);
  });

  // Account anniversaries.
  (S.accounts || []).filter(account => account.openedDate).forEach(account => {
    const anniversary = dateOnly(account.openedDate);
    if (!anniversary) return;
    anniversary.setFullYear(today.getFullYear());
    if (anniversary < today) anniversary.setFullYear(today.getFullYear() + 1);
    if (daysDiff(anniversary) <= 30) addEvent('📅', `${account.name} anniversary`, anniversary);
  });

  events.sort((a, b) => a.days - b.days || a.label.localeCompare(b.label));
  // Keep the ticker focused on the nearest upcoming dates rather than every future event.
  const upcomingEvents = events.slice(0, 10);
  if (!upcomingEvents.length) {
    wrapper.style.display = '';
    el.innerHTML = '<div class="events-empty-state"><span class="events-empty-icon" aria-hidden="true">✓</span><span><strong>You’re all caught up</strong><small>No upcoming financial dates to show.</small></span></div>';
    return;
  }

  wrapper.style.display = '';
  const chips = upcomingEvents.map(event => {
    const urgent = event.days <= 7;
    const when = event.days === 0 ? 'today' : event.days === 1 ? 'tomorrow' : `in ${event.days}d`;
    const amount = event.amount > 0 ? `<span class="events-ticker-amount">${fmt(event.amount)}</span>` : '';
    return `<div class="events-ticker-chip${urgent ? ' is-urgent' : ''}${event.kind === 'income' || event.kind === 'positive' ? ' is-positive' : event.kind === 'outgoing' ? ' is-outgoing' : ''}">
      <span aria-hidden="true">${_escapeOverviewText(event.emoji || '')}</span>
      <span class="events-ticker-label">${_escapeOverviewText(event.label || '')}</span>
      ${amount}
      <strong>${when}</strong>
    </div>`;
  }).join('');
  el.innerHTML = `<div class="events-ticker-chips">${chips}</div>`;
}

// ══════════════════════════════════════════════════
// MONTHLY CASH FLOW SUMMARY
// ══════════════════════════════════════════════════

function _renderMonthlyCashFlow() {
  const el = document.getElementById('cashFlowChart');
  if (!el) return;
  if (typeof cashFlowChart !== 'undefined' && cashFlowChart && typeof cashFlowChart.destroy === 'function') cashFlowChart.destroy();

  // Use the same consolidated transaction source as Transaction History so
  // salary, bills, debt, rent and property cash flows are represented.
  const generated = typeof generateAllTransactions === 'function'
    ? generateAllTransactions()
    : (Array.isArray(S.transactions) ? S.transactions : []);
  const excludedTypes = new Set(['buy', 'sell', 'opening', 'deposit', 'withdrawal', 'transfer']);
  const txns = generated.filter(tx => {
    if (!tx || excludedTypes.has(String(tx.txtype || '').toLowerCase())) return false;
    const amount = Number(tx.amount);
    return Number.isFinite(amount) && amount !== 0 && /^\d{4}-\d{2}-\d{2}$/.test(String(tx.date || ''));
  });

  // Aggregate the last six calendar months, including the current month.
  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      label: d.toLocaleDateString('en-GB', { month: 'short' }),
      year: d.getFullYear(),
      month: d.getMonth(),
      income: 0, expense: 0
    });
  }
  txns.forEach(transaction => {
    // Parse YYYY-MM-DD as a local calendar date to avoid UTC timezone shifts.
    const [year, month, day] = String(transaction.date).split('-').map(Number);
    const d = new Date(year, month - 1, day);
    const bucket = months.find(item => item.year === d.getFullYear() && item.month === d.getMonth());
    if (!bucket) return;
    const amount = Number(transaction.amount);
    if (amount > 0) bucket.income += amount;
    else bucket.expense += Math.abs(amount);
  });

  const labels = months.map(m => m.label);
  const income = months.map(m => Math.round(m.income * 100) / 100);
  const expense = months.map(m => Math.round(m.expense * 100) / 100);
  const empty = el.closest?.('.chart-section')?.querySelector?.('.chart-empty');
  if (empty) empty.style.display = txns.length ? 'none' : 'block';
  el.style.display = txns.length ? '' : 'none';
  if (!txns.length) return;

  if (typeof Chart === 'undefined') return;
  cashFlowChart = new Chart(el, {
    type: 'bar',
    data: {
      labels, datasets: [
        { label: 'Income', data: income, backgroundColor: 'rgba(10,143,92,.18)', borderColor: '#0a8f5c', borderWidth: 1.5, borderRadius: 4 },
        { label: 'Expenses', data: expense, backgroundColor: 'rgba(204,51,51,.14)', borderColor: '#cc3333', borderWidth: 1.5, borderRadius: 4 }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { display: true, position: 'top', labels: { color: '#7c7b8a', font: { size: 11 }, boxWidth: 12 } },
        tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${fmt(ctx.raw)}` } }
      },
      scales: {
        x: { ticks: { color: '#7c7b8a', font: { size: 10 } }, grid: { display: false } },
        y: { ticks: { color: '#7c7b8a', font: { size: 10 }, callback: v => fmt(v) }, grid: { color: 'rgba(0,0,0,.04)' } }
      }
    }
  });
}

// ══════════════════════════════════════════════════
// PORTFOLIO ALLOCATION — TARGET vs ACTUAL
// ══════════════════════════════════════════════════

function _renderAllocationChart() {
  const el = document.getElementById('allocationChart');
  if (!el) return;
  if (typeof allocChart !== 'undefined' && allocChart && typeof allocChart.destroy === 'function') allocChart.destroy();

  const targets = S.settings.allocationTargets || {}; // e.g. {stocks:60, isa:20, cash:10, crypto:5, other:5}

  const groups = {};
  const add = (key, value) => { const amount = Math.max(0, Number(value) || 0); if (amount > 0) groups[key] = (groups[key] || 0) + amount; };
  const allocationLinkedValues = overviewLinkedInvestmentValues();
  const accountAllocationValue = account => overviewAllocationAccountValue(account, allocationLinkedValues);
  (S.accounts || []).forEach(account => {
    const type = String(account.type || '');
    if (/pension|sipp|credit-card|premium-bonds-acc/i.test(type)) return;
    if (type.includes('isa')) add('isa', accountAllocationValue(account));
    else if (['current','savings','joint','cash'].includes(type)) add('cash', accountAllocationValue(account));
    else if (type === 'other') add('other', accountAllocationValue(account));
  });
  const linkedPB = (S.accounts || []).filter(account => account.type === 'premium-bonds-acc')
    .reduce((sum, account) => sum + Math.max(0, accountAllocationValue(account)), 0);
  add('premium bonds', Math.max(Math.max(0, Number(S.premiumBonds?.amount) || 0), linkedPB));

  const total = Object.values(groups).reduce((s, v) => s + v, 0);
  if (!total) { el.style.display = 'none'; return; }
  if (typeof Chart === 'undefined') return;

  const types = [...new Set([...Object.keys(groups), ...Object.keys(targets)])];
  const actual = types.map(t => total ? ((groups[t] || 0) / total * 100) : 0);
  const target = types.map(t => targets[t] || 0);

  // Only render if targets are set
  const hasTargets = target.some(v => v > 0);

  allocChart = new Chart(el, {
    type: 'bar',
    data: {
      labels: types.map(t => t.charAt(0).toUpperCase() + t.slice(1)),
      datasets: [
        { label: 'Actual %', data: actual.map(v => +v.toFixed(1)), backgroundColor: 'rgba(80,70,229,.18)', borderColor: '#034694', borderWidth: 1.5, borderRadius: 4 },
        ...(hasTargets ? [{ label: 'Target %', data: target, backgroundColor: 'rgba(10,143,92,.1)', borderColor: '#0a8f5c', borderWidth: 1.5, borderRadius: 4, borderDash: [4, 4] }] : [])
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { display: hasTargets, position: 'top', labels: { color: '#7c7b8a', font: { size: 11 }, boxWidth: 12 } },
        tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${ctx.raw}%` } }
      },
      scales: {
        x: { ticks: { color: '#7c7b8a', font: { size: 10 } }, grid: { display: false } },
        y: { ticks: { color: '#7c7b8a', font: { size: 10 }, callback: v => v + '%' }, grid: { color: 'rgba(0,0,0,.04)' }, max: 100 }
      }
    }
  });

  // Rebalancing suggestions
  if (hasTargets) {
    const sugEl = document.getElementById('allocationSuggestions');
    if (sugEl) {
      const sug = types.map((t, i) => {
        const diff = actual[i] - (targets[i] || 0);
        if (Math.abs(diff) < 2) return null;
        const direction = diff > 0 ? '⬇ reduce' : '⬆ increase';
        return `<span style="font-size:11px;padding:3px 8px;border-radius:12px;background:${diff > 0 ? 'rgba(204,51,51,.08)' : 'rgba(10,143,92,.08)'};color:${diff > 0 ? '#cc3333' : '#0a8f5c'};border:1px solid ${diff > 0 ? 'rgba(204,51,51,.2)' : 'rgba(10,143,92,.2)'};">${direction} ${t} by ${Math.abs(diff).toFixed(1)}%</span>`;
      }).filter(Boolean);
      sugEl.innerHTML = sug.length ? `<div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:8px;">${sug.join('')}</div>` : '<div style="font-size:11px;color:var(--muted);margin-top:8px;">✓ Portfolio is on target</div>';
    }
  }
}

// ══════════════════════════════════════════════════
// DEBT PAYOFF TIMELINE
// ══════════════════════════════════════════════════

function _renderDebtTimeline() {
  const el = document.getElementById('debtTimelineChart');
  if (!el) return;
  if (typeof debtTimelineChart !== 'undefined' && debtTimelineChart && typeof debtTimelineChart.destroy === 'function') debtTimelineChart.destroy();

  const debts = (S.debts || []).filter(d => positive(d.remaining ?? d.total) > 0 && d.monthly);
  if (!debts.length) {
    const wrap = el.closest?.('.chart-section');
    if (wrap) { wrap.querySelector?.('.chart-empty') && (wrap.querySelector('.chart-empty').style.display = 'block'); }
    el.style.display = 'none'; return;
  }

  // Project each debt month-by-month
  const MONTHS = 120; // 10 year cap
  const now = new Date();
  const COLORS = ['#cc3333', '#b87309', '#034694', '#0a8f5c', '#1d6fca'];

  const datasets = debts.map((d, i) => {
    let bal = d.remaining ?? d.total ?? 0;
    const rate = (d.rate || 0) / 100 / 12;
    const data = [{ x: 0, y: Math.round(bal) }];
    for (let m = 1; m <= MONTHS; m++) {
      if (rate) bal = bal * (1 + rate) - d.monthly;
      else bal = bal - d.monthly;
      bal = Math.max(0, bal);
      data.push({ x: m, y: Math.round(bal) });
      if (bal === 0) break;
    }
    return { label: d.name, data, borderColor: COLORS[i % COLORS.length], backgroundColor: 'transparent', borderWidth: 2, tension: 0.3, pointRadius: 0, pointHitRadius: 10 };
  });

  // Month labels (every 6 months)
  const maxPoints = Math.max(...datasets.map(d => d.data.length));
  const labels = Array.from({ length: maxPoints }, (_, i) => {
    const d = new Date(now); d.setMonth(d.getMonth() + i);
    return i % 6 === 0 ? d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' }) : '';
  });

  debtTimelineChart = new Chart(el, {
    type: 'line',
    data: { labels, datasets },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { display: true, position: 'top', labels: { color: '#7c7b8a', font: { size: 11 }, boxWidth: 12 } },
        tooltip: {
          mode: 'index', intersect: false,
          callbacks: { label: ctx => ` ${ctx.dataset.label}: ${fmt(ctx.raw.y || ctx.raw)}` }
        }
      },
      scales: {
        x: { ticks: { color: '#7c7b8a', font: { size: 10 }, maxRotation: 0 }, grid: { display: false } },
        y: { ticks: { color: '#7c7b8a', font: { size: 10 }, callback: v => fmt(v) }, grid: { color: 'rgba(0,0,0,.04)' } }
      }
    }
  });

  // "What if" extra payment slider
  const sliderWrap = document.getElementById('debtExtraWrap');
  if (sliderWrap && !sliderWrap.dataset.init) {
    sliderWrap.dataset.init = 'true';
    sliderWrap.innerHTML = `
      <div style="display:flex;align-items:center;gap:10px;margin-top:10px;flex-wrap:wrap;">
        <label for="debtExtraSlider" style="font-size:12px;color:var(--muted2);">Extra monthly payment:</label>
        <input type="range" id="debtExtraSlider" min="0" max="1000" step="50" value="0" style="flex:1;min-width:120px;">
        <span id="debtExtraVal" style="font-size:12px;font-variation-settings:'wght' 700;color:#034694;min-width:50px;">£0</span>
      </div>
      <div id="debtExtraSavings" style="font-size:12px;color:var(--muted);margin-top:4px;"></div>`;

    document.getElementById('debtExtraSlider').addEventListener('input', function () {
      const extra = +this.value;
      document.getElementById('debtExtraVal').textContent = fmt(extra);

      // Recalculate with extra payment
      let origTotal = 0, newTotal = 0;
      debts.forEach(d => {
        let bal = d.remaining ?? d.total ?? 0, bal2 = bal;
        const rate = (d.rate || 0) / 100 / 12;
        let m1 = 0, m2 = 0;
        while (bal > 0 && m1 < MONTHS) { bal = Math.max(0, rate ? bal * (1 + rate) - d.monthly : bal - d.monthly); origTotal += d.monthly; m1++; }
        while (bal2 > 0 && m2 < MONTHS) { bal2 = Math.max(0, rate ? bal2 * (1 + rate) - (d.monthly + extra) : bal2 - (d.monthly + extra)); newTotal += (d.monthly + extra); m2++; }
      });
      const saved = origTotal - newTotal;
      document.getElementById('debtExtraSavings').textContent = extra > 0 && saved > 0
        ? `💡 Paying an extra ${fmt(extra)}/mo saves approx ${fmt(Math.round(saved))} in total payments`
        : '';
    });
  }
}

// ══════════════════════════════════════════════════
// EXISTING CHART FUNCTIONS (unchanged from original)
// ══════════════════════════════════════════════════

const TC = { stocks: '#3664a9', isa: '#41c99c', crypto: '#b48745', cash: '#2b21b4', pension: '#3737c8', property: '#6e676b', other: '#38baa4', current: '#4477de', savings: '#479283', joint: '#112b60', 'premium bonds': '#9e5f1f' };

function _renderDonut() {
  const groups = {};
  const add = (label,value) => { const amount = Math.max(0,Number(value)||0); if (amount > 0) groups[label] = (groups[label]||0)+amount; };
  const linkedValues = overviewLinkedInvestmentValues();
  (S.accounts||[]).forEach(account => {
    const type = String(account.type||'');
    if (/pension|sipp|credit-card|premium-bonds-acc/i.test(type)) return;
    if (type.includes('isa')) add('ISAs',overviewAllocationAccountValue(account,linkedValues));
    else if (['current','savings','joint','cash'].includes(type)) add('Cash accounts',overviewAllocationAccountValue(account,linkedValues));
    else if (type === 'other') add('Other financial accounts',overviewAllocationAccountValue(account,linkedValues));
  });
  const linkedPB = (S.accounts||[]).filter(account=>account.type==='premium-bonds-acc').reduce((sum,account)=>sum+overviewAllocationAccountValue(account,linkedValues),0);
  add('Premium Bonds',Math.max(Math.max(0,Number(S.premiumBonds?.amount)||0),linkedPB));
  const labels=Object.keys(groups),data=labels.map(label=>groups[label]);
  const colors=labels.map(label=>({'Investments':'#3664a9','ISAs':'#41c99c','Cash accounts':'#4477de','Other financial accounts':'#38baa4','Premium Bonds':'#9e5f1f'}[label]||'#888'));
  const total=data.reduce((sum,value)=>sum+value,0);
  const centerEl=document.getElementById('donutCenterVal'),legendEl=document.getElementById('donutLegend');
  if(centerEl)centerEl.textContent=fmt(total);
  if(legendEl)legendEl.innerHTML=labels.map((label,index)=>`<div class="legend-row"><div class="legend-left"><div class="legend-dot" style="background:${colors[index]}"></div><span class="legend-name">${label}</span></div><span class="legend-val val">${fmt(groups[label])}</span></div>`).join('');
  if(donutChart&&typeof donutChart.destroy==='function')donutChart.destroy();
  if(!labels.length||typeof Chart==='undefined'||!document.getElementById('donutChart'))return;
  donutChart=new Chart(document.getElementById('donutChart'),{type:'doughnut',data:{labels,datasets:[{data,backgroundColor:colors,borderWidth:0}]},options:{responsive:true,maintainAspectRatio:false,cutout:'72%',plugins:{legend:{display:false},tooltip:{callbacks:{label:ctx=>` ${fmt(ctx.raw)}`}}}}});
}

function _renderBar() {
  if (barChart && typeof barChart.destroy === 'function') barChart.destroy();
  const H = (Array.isArray(S.holdings) ? [...S.holdings] : []).filter(Boolean)
    .sort((a, b) => (Number(b.current || 0) - Number(b.invested || 0)) - (Number(a.current || 0) - Number(a.invested || 0)));
  const chartCanvas = document.getElementById('barChart');
  const wrap = chartCanvas?.closest('.bar-wrap');
  if (!H.length) {
    if (chartCanvas) chartCanvas.style.display = 'none';
    if (wrap && !wrap.querySelector('.investment-empty-skeleton')) {
      const empty = document.createElement('div');
      empty.className = 'investment-empty-skeleton';
      empty.innerHTML = '<div class="investment-skeleton-icon">◫</div><strong>No investments tracked yet</strong><span>Add an investment to see your profit and loss here.</span>';
      wrap.appendChild(empty);
    }
    return;
  }
  if (chartCanvas) chartCanvas.style.display = '';
  wrap?.querySelector('.investment-empty-skeleton')?.remove();
  if (typeof Chart === 'undefined' || !chartCanvas) return;
  const labels = H.map(h => h.ticker || String(h.name || 'Holding').substring(0, 8));
  const pls = H.map(h => Math.round(overviewHoldingCurrentValue(h) - h.invested));
  barChart = new Chart(document.getElementById('barChart'), {
    type: 'bar',
    data: { labels, datasets: [{ data: pls, backgroundColor: pls.map(v => v >= 0 ? 'rgba(10,143,92,.18)' : 'rgba(204,51,51,.14)'), borderColor: pls.map(v => v >= 0 ? '#0a8f5c' : '#cc3333'), borderWidth: 1.5, borderRadius: 4 }] },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => ` ${ctx.raw >= 0 ? '+' : ''}${fmt(Math.abs(ctx.raw))}` } } },
      scales: {
        x: { ticks: { color: '#7c7b8a', font: { size: 10 }, maxRotation: 45 }, grid: { display: false } },
        y: { ticks: { color: '#7c7b8a', font: { size: 10 }, callback: v => (v >= 0 ? '+' : '') + fmt(Math.abs(v)) }, grid: { color: 'rgba(0,0,0,.04)' } }
      }
    }
  });
}

function _renderNWChart() {
  if (nwChart && typeof nwChart.destroy === 'function') nwChart.destroy();
  nwChart = null;
  const el = document.getElementById('nwPositionSummary');
  if (!el) return;
  const totals = computeOverviewFinancials();
  const saved = (Array.isArray(S.netWorthHistory) ? S.netWorthHistory : [])
    .filter(point => point && point.source === 'manual-valuation' && Number.isFinite(Number(point.value)))
    .sort((left,right) => String(left.effectiveDate || left.date || '').localeCompare(String(right.effectiveDate || right.date || '')));
  const latest = saved.at(-1);
  const trendNote = saved.length >= 2 ? `${saved.length} dated valuation records are saved. No values are inferred between them.`
    : 'A historical trend is not shown because there are not enough reliable, dated valuations. No past values are estimated or invented.';
  el.innerHTML = `
    <div class="nw-position-total"><span>Current net worth</span><strong class="val">${fmt(totals.netWorth)}</strong><small>Calculated from balances and valuations currently recorded</small></div>
    <div class="nw-position-breakdown"><div><span>Recorded assets</span><strong class="val">${fmt(totals.totalAssets)}</strong></div><div><span>Recorded liabilities</span><strong class="val">${fmt(totals.creditCardBal + totals.netWorthDebtTot)}</strong></div></div>
    <p class="nw-position-note">${trendNote}${latest ? ` Latest saved valuation: ${new Date(latest.effectiveDate || latest.date).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}.` : ''}</p>`;
}

function _renderGoalRings() {
  const el = document.getElementById('goalsRings');
  if (!el) return;
  if (!S.goals.length) { el.innerHTML = '<div class="empty"><div class="ei">◐</div><p>No goals yet.</p></div>'; return; }
  const COLS = ['#034694', '#0a8f5c', '#1d6fca', '#b87309', '#b03070', '#0b7a6e'];
  const R = 36, C = 2 * Math.PI * R, SZ = 90;
  el.innerHTML = '<div style="display:flex;flex-wrap:wrap;gap:18px;padding:4px 0;">' + S.goals.map((g, i) => {
    const accountFundingTotal = (Array.isArray(g.fundingAllocations) ? g.fundingAllocations : []).reduce((sum, item) => sum + Math.max(0, Number(item.amount) || 0), 0);
    const goalTotal = Math.max(0, Number(g.saved) || 0) + accountFundingTotal;
    const p = clamp(goalTotal / Math.max(1, Number(g.target) || 0), 0, 1), col = COLS[i % COLS.length];
    const dash = p * C, gap = C - dash;
    return `<div style="display:flex;flex-direction:column;align-items:center;gap:5px;">
      <svg width="${SZ}" height="${SZ}" viewBox="0 0 ${SZ} ${SZ}" style="transform:rotate(-90deg)">
        <circle cx="${SZ / 2}" cy="${SZ / 2}" r="${R}" fill="none" stroke="var(--border)" stroke-width="7"/>
        <circle cx="${SZ / 2}" cy="${SZ / 2}" r="${R}" fill="none" stroke="${col}" stroke-width="7" stroke-dasharray="${dash.toFixed(1)} ${gap.toFixed(1)}" stroke-linecap="round"/>
      </svg>
      <div style="margin-top:-${SZ / 2 + 14}px;margin-bottom:${SZ / 2 - 4}px;font-size:13px;font-variation-settings:'wght' 700;color:${col};">${Math.round(p * 100)}%</div>
      <div style="font-size:11px;color:var(--muted2);text-align:center;max-width:80px;">${_overviewEscHtml(g.emoji || '')} ${_overviewEscHtml(g.name || 'Goal')}</div>
    </div>`;
  }).join('') + '</div>';
}

function _renderISAMini() {
  const relevant = (S.accounts || []).filter(a => ISA_INFO[a.type]);
  const el = document.getElementById('isaMiniGrid');
  if (!el) return;
  if (!relevant.length) { el.innerHTML = '<div style="color:var(--muted);font-size:12px;">No ISA accounts added yet. Add them in Accounts &amp; ISAs.</div>'; return; }
  const groups = new Map();
  relevant.filter(a => a.type === 'help-to-buy-isa').forEach(a => { const key = String(a.person ?? 0); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(a); });
  const helpToBuyCards = [...groups.values()].map(accounts => {
    const info = ISA_INFO['help-to-buy-isa'];
    const lifetimeUsed = Math.min(12000, accounts.reduce((sum, a) => sum + (typeof accountLifetimeContributions === 'function' ? accountLifetimeContributions(a) : Math.max(0, Number(a.lifetimeContrib || 0) + Number(a.contrib || 0))), 0));
    const balance = accounts.reduce((sum, a) => sum + Math.max(0, Number(a.balance || 0)), 0);
    const capReached = balance >= 12000 || lifetimeUsed >= 12000;
    const percent = capReached ? 100 : Math.min(lifetimeUsed / 12000 * 100, 100);
    const label = accounts.length === 1 ? (accounts[0].name || 'Help to Buy ISA') : accounts.length + ' Help to Buy ISA accounts';
    return `<div><div style="font-size:11px;color:var(--muted2);margin-bottom:5px;font-variation-settings:'wght' 600;">${info.name} · ${_overviewEscHtml(label)}</div><div class="prog-outer"><div class="prog-fill" style="width:${percent.toFixed(1)}%;background:${info.color};"></div></div><div style="display:flex;justify-content:space-between;font-size:11px;gap:8px;"><span style="color:${info.color};font-variation-settings:'wght' 600;" class="val">${capReached ? '£12,000 limit reached' : fmt(lifetimeUsed) + ' lifetime used'}</span><span style="color:var(--muted);">${capReached ? '<span class="lifetime-limit-label">Lifetime limit reached</span>' : `<span class="val">${fmt(Math.max(0, 12000 - lifetimeUsed))}</span> qualifying room left`}</span></div></div>`;
  });
  const otherCards = relevant.filter(a => a.type !== 'help-to-buy-isa').map(a => {
    const info = ISA_INFO[a.type], used = Math.min(Number(a.contrib || 0), info.limit), percent = Math.min(used / info.limit * 100, 100);
    return `<div><div style="font-size:11px;color:var(--muted2);margin-bottom:5px;font-variation-settings:'wght' 600;">${info.name} · ${_overviewEscHtml(a.name || 'ISA')}</div><div class="prog-outer"><div class="prog-fill" style="width:${percent.toFixed(1)}%;background:${info.color};"></div></div><div style="display:flex;justify-content:space-between;font-size:11px;gap:8px;"><span style="color:${info.color};font-variation-settings:'wght' 600;" class="val">${fmt(used)} used</span><span style="color:var(--muted);"><span class="val">${fmt(Math.max(0, info.limit - used))}</span> left</span></div></div>`;
  });
  el.innerHTML = [...helpToBuyCards, ...otherCards].join('');
}
