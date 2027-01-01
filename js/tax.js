// ── Tax summary ──────────────────────────────────────
// JS: TAX SUMMARY
// ═══════════════════════════════════════════════════

function calculateTaxYearRealisedPnl(closedHoldings = [], date = new Date()) {
  const year = date.getFullYear();
  const startYear = date >= new Date(year, 3, 6) ? year : year - 1;
  const startDate = `${startYear}-04-06`;
  const nextStartDate = `${startYear + 1}-04-06`;
  let gains = 0;
  let losses = 0;

  (Array.isArray(closedHoldings) ? closedHoldings : []).forEach(holding => {
    const sellDate = String(holding?.sellDate || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(sellDate) || sellDate < startDate || sellDate >= nextStartDate) return;
    const [saleYear, saleMonth, saleDay] = sellDate.split('-').map(Number);
    const parsedSaleDate = new Date(saleYear, saleMonth - 1, saleDay);
    if (parsedSaleDate.getFullYear() !== saleYear || parsedSaleDate.getMonth() !== saleMonth - 1 || parsedSaleDate.getDate() !== saleDay) return;

    const wrapper = String(holding.wrapper || '').trim().toUpperCase();
    const type = String(holding.type || '').trim().toLowerCase();
    if (['ISA', 'SIPP', 'LISA'].includes(wrapper) || type === 'pension') return;

    const invested = Number(holding.invested);
    const proceeds = Number(holding.soldFor);
    if (!Number.isFinite(invested) || !Number.isFinite(proceeds)) return;
    const profit = proceeds - invested;
    if (profit > 0) gains += profit;
    else losses -= profit;
  });

  return { gains, losses, netGain: gains - losses, startYear, startDate, nextStartDate };
}

function calculateTaxImpact(salary) {
  if (!salary) return { current: 0, next: 0, difference: 0, details: [] };

  const gross = Number(salary.gross) || 0;
  const pensionPct = Number(salary.pensionPct) || 0;
  const bonus = Array.isArray(salary.bonuses)
    ? salary.bonuses.reduce((sum, item) => sum + (Number(item?.amount) || 0), 0)
    : Number(salary.bonus) || 0;
  // Keep this preview aligned with calcUKTax on the Salary page: ordinary
  // employee pension contributions reduce taxable income for income tax;
  // NI is calculated on gross pay plus bonus.
  const totalIncome = Math.max(0, gross - gross * pensionPct / 100) + bonus;
  const currentTax = calculateIncomeTax(totalIncome, UK_TAX);
  const nextTax = calculateIncomeTax(totalIncome, UK_TAX_NEXT);
  const niIncome = gross + bonus;
  const currentNI = calculateNI(niIncome, UK_TAX.ni);
  const nextNI = calculateNI(niIncome, UK_TAX_NEXT.ni);

  const currentTotal = currentTax + currentNI;
  const nextTotal = nextTax + nextNI;
  const difference = nextTotal - currentTotal;

  const details = [
    { label: 'Income Tax', current: currentTax, next: nextTax, diff: nextTax - currentTax },
    { label: 'National Insurance', current: currentNI, next: nextNI, diff: nextNI - currentNI },
  ];

  return { current: currentTotal, next: nextTotal, difference, details };
}

function calculateIncomeTax(gross, taxConfig) {
  let tax = 0;
  const bands = taxConfig.bands;

  for (let i = 0; i < bands.length; i++) {
    const band = bands[i];
    if (gross > band.from) {
      const taxableInBand = Math.min(gross, band.to === Infinity ? gross : band.to) - band.from;
      tax += taxableInBand * band.rate / 100;
    }
  }

  // The personal allowance tapers by £1 for every £2 of adjusted net
  // income above £100,000. The salary preview uses gross as a proxy here.
  const personalAllowance = Number(taxConfig.personalAllowance) || 0;
  const allowanceTaper = Math.min(personalAllowance, Math.max(0, gross - 100000) / 2);
  tax += allowanceTaper * 0.40;

  return Math.round(tax);
}

function calculateNI(gross, niConfig) {
  const ptAnnual = niConfig.ptWeekly * 52;
  const uelAnnual = niConfig.uelWeekly * 52;

  if (gross <= ptAnnual) return 0;
  if (gross <= uelAnnual) {
    return Math.round((gross - ptAnnual) * niConfig.mainRate / 100);
  }
  const mainNI = (uelAnnual - ptAnnual) * niConfig.mainRate / 100;
  const upperNI = (gross - uelAnnual) * niConfig.upperRate / 100;
  return Math.round(mainNI + upperNI);
}

function renderTaxYearChanges() {
  const el = document.getElementById('taxYearChanges');
  if (!el) return;

  const changes = [];

  // Personal allowance
  if (UK_TAX.personalAllowance !== UK_TAX_NEXT.personalAllowance) {
    changes.push({
      type: 'Personal Allowance',
      current: UK_TAX.personalAllowance,
      next: UK_TAX_NEXT.personalAllowance,
      impact: UK_TAX_NEXT.personalAllowance - UK_TAX.personalAllowance,
      description: 'Amount you can earn tax-free'
    });
  }

  // CGT allowance
  const currentCGT = UK_TAX.cgtAllowance || 3000;
  const nextCGT = UK_TAX_NEXT.cgtAllowance || 3000;
  if (currentCGT !== nextCGT) {
    changes.push({
      type: 'CGT Allowance',
      current: currentCGT,
      next: nextCGT,
      impact: nextCGT - currentCGT,
      description: 'Capital gains tax-free allowance'
    });
  }

  // ISA allowance
  const currentISA = UK_TAX.isaAllowance || 20000;
  const nextISA = UK_TAX_NEXT.isaAllowance || 20000;
  if (currentISA !== nextISA) {
    changes.push({
      type: 'ISA Allowance',
      current: currentISA,
      next: nextISA,
      impact: nextISA - currentISA,
      description: 'Annual ISA contribution limit'
    });
  }

  // Tax bands
  UK_TAX.bands.forEach((band, i) => {
    const nextBand = UK_TAX_NEXT.bands[i];
    if (band.to !== nextBand.to && band.to !== Infinity) {
      changes.push({
        type: `${band.name} threshold`,
        current: band.to,
        next: nextBand.to,
        impact: nextBand.to - band.to,
        description: 'Income threshold for this tax band'
      });
    }
  });

  // Calculate salary impact
  const sal = S.salaries.length ? S.salaries[S.salaries.length - 1] : null;
  const taxImpact = calculateTaxImpact(sal);

  if (!changes.length && taxImpact.difference === 0) {
    el.innerHTML = `
      <div class="tax-year-banner" style="background:var(--surface2);border:1px solid var(--border);border-radius:12px;padding:16px;">
        <div style="display:flex;align-items:center;gap:12px;">
          <span style="font-size:24px;">📊</span>
          <div>
            <div style="font-size:14px;font-variation-settings:'wght' 600;color:var(--text);">Current Tax Year: ${UK_TAX_YEAR_LABEL}</div>
            <div style="font-size:12px;color:var(--muted);margin-top:2px;">No major changes currently projected for ${UK_TAX_NEXT_YEAR_LABEL}. Tax thresholds and allowances are assumed to remain frozen.</div>
          </div>
        </div>
      </div>
    `;
    return;
  }

  const impactColor = taxImpact.difference > 0 ? 'var(--red)' : taxImpact.difference < 0 ? 'var(--green)' : 'var(--muted)';
  const impactPrefix = taxImpact.difference > 0 ? '+' : '';

  el.innerHTML = `
    <div class="tax-year-banner" style="background:linear-gradient(135deg,var(--surface2) 0%,var(--surface3) 100%);border:1px solid var(--border);border-radius:12px;padding:16px;margin-bottom:16px;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px;">
        <div style="display:flex;align-items:center;gap:12px;">
          <span style="font-size:28px;">📅</span>
          <div>
            <div style="font-size:15px;font-variation-settings:'wght' 700;color:var(--text);">Next Tax Year: ${UK_TAX_NEXT_YEAR_LABEL}</div>
            <div style="font-size:12px;color:var(--muted);margin-top:2px;">Starting 6 April 2027</div>
          </div>
        </div>
        ${sal ? `
        <div style="text-align:right;">
          <div style="font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:0.5px;">Estimated tax impact</div>
          <div style="font-size:18px;font-variation-settings:'wght' 700;color:${impactColor};">${impactPrefix}${fmt(taxImpact.difference)}/yr</div>
          <div style="font-size:11px;color:var(--muted);">Based on current salary</div>
        </div>
        ` : ''}
      </div>
      
      ${changes.length > 0 ? `
      <div style="margin-top:14px;padding-top:14px;border-top:1px solid var(--border);">
        <div style="font-size:12px;font-variation-settings:'wght' 600;color:var(--text);margin-bottom:10px;">Key Changes</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;">
          ${changes.map(c => `
            <div style="background:var(--bg);border:1px solid var(--border2);border-radius:8px;padding:10px;">
              <div style="font-size:12px;color:var(--muted);margin-bottom:4px;">${c.type}</div>
              <div style="display:flex;align-items:baseline;gap:8px;">
                <span class="val" style="font-size:13px;color:var(--muted2);">${fmt(c.current)}</span>
                <span style="color:var(--muted);">→</span>
                <span class="val" style="font-size:13px;font-variation-settings:'wght' 600;color:${c.impact > 0 ? 'var(--green)' : c.impact < 0 ? 'var(--red)' : 'var(--text)'};">${fmt(c.next)}</span>
              </div>
              <div style="font-size:10px;color:var(--muted);margin-top:4px;">${c.description}</div>
            </div>
          `).join('')}
        </div>
      </div>
      ` : ''}
      
      ${sal ? `
      <div style="margin-top:14px;padding-top:14px;border-top:1px solid var(--border);">
        <div style="font-size:12px;font-variation-settings:'wght' 600;color:var(--text);margin-bottom:10px;">Tax Breakdown Impact</div>
        <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;">
          ${taxImpact.details.map(d => `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border2);">
              <div>
                <div style="font-size:12px;color:var(--text);">${d.label}</div>
                <div style="font-size:11px;color:var(--muted);">${fmt(d.current)} → ${fmt(d.next)}</div>
              </div>
              <div style="font-size:13px;font-variation-settings:'wght' 600;color:${d.diff > 0 ? 'var(--red)' : d.diff < 0 ? 'var(--green)' : 'var(--muted)'};">
                ${d.diff !== 0 ? (d.diff > 0 ? '+' : '') + fmt(d.diff) : 'No change'}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
      ` : ''}
    </div>
  `;
}

function currentIsaContribution(account, date = new Date(), transactions = S.transactions) {
  const year = typeof currentAccountTaxYear === 'function'
    ? currentAccountTaxYear(date)
    : (() => { const current = date.getFullYear(); const start = date >= new Date(current, 3, 6) ? current : current - 1; return `${start}-${start + 1}`; })();
  const ledger = (Array.isArray(transactions) ? transactions : []).filter(tx =>
    tx?.source === 'investment-account'
    && String(tx.txtype || '').toLowerCase() === 'deposit'
    && tx.accountId != null
    && String(tx.accountId) === String(account?.id)
    && /^\d{4}-\d{2}-\d{2}$/.test(String(tx.date || ''))
  );
  // Once an account has ledger-backed deposits, use those dated deposits as
  // the source of truth. Otherwise retain its manually maintained contribution.
  const ledgerTotal = ledger.reduce((sum, tx) => {
    const txDate = new Date(String(tx.date) + 'T12:00:00');
    const txYear = typeof currentAccountTaxYear === 'function'
      ? currentAccountTaxYear(txDate)
      : (() => { const y = txDate.getFullYear(); const start = txDate >= new Date(y, 3, 6) ? y : y - 1; return `${start}-${start + 1}`; })();
    const amount = Number(tx.amount);
    return txYear === year && Number.isFinite(amount) && amount > 0 ? sum + amount : sum;
  }, 0);
  const manualAmount = !account?.contribTaxYear || account.contribTaxYear === year
    ? Math.max(0, Number(account?.contrib) || 0)
    : 0;
  // contrib is also maintained by the deposit workflow and may include older
  // manually entered starting contributions; max() avoids double-counting it.
  return Math.max(ledgerTotal, manualAmount);
}

function calculateAdultIsaAllowanceUsage(accounts = [], date = new Date(), transactions = S.transactions) {
  const adultTypes = new Set(['stocks-isa', 'cash-isa', 'innovative-isa', 'lifetime-isa']);
  return (Array.isArray(accounts) ? accounts : []).reduce((sum, account) => {
    if (!adultTypes.has(account?.type)) return sum;
    return sum + currentIsaContribution(account, date, transactions);
  }, 0);
}

function renderTax() {
  const isaUsed = calculateAdultIsaAllowanceUsage(S.accounts);
  const isaLimit = 20000, isaLeft = Math.max(0, isaLimit - isaUsed);
  const now = new Date();
  const taxYearPnl = calculateTaxYearRealisedPnl(S.closedHoldings, now);
  const realisedGains = S.closedHoldings.filter(h => (h.soldFor || 0) > h.invested).reduce((s, h) => s + (h.soldFor - h.invested), 0);
  const realisedLosses = S.closedHoldings.filter(h => (h.soldFor || 0) < h.invested).reduce((s, h) => s + (h.invested - (h.soldFor || 0)), 0);
  const netGain = realisedGains - realisedLosses;
  const CGT_ALLOWANCE = 3000;
  const cgtLiable = Math.max(0, taxYearPnl.netGain - CGT_ALLOWANCE);
  const cgtUsed = Math.max(0, taxYearPnl.netGain);
  const cgtRemaining = Math.max(0, CGT_ALLOWANCE - cgtUsed);
  const cgtUtil = Math.min(100, (cgtUsed / CGT_ALLOWANCE) * 100);
  const pbWins = S.premiumBonds.wins.reduce((s, w) => s + w.amount, 0);
  const helpToBuyGroups = new Map();
  (S.accounts || []).filter(account => account?.type === 'help-to-buy-isa').forEach(account => {
    const key = String(account.person ?? 0);
    if (!helpToBuyGroups.has(key)) helpToBuyGroups.set(key, []);
    helpToBuyGroups.get(key).push(account);
  });
  const helpToBuyCards = [...helpToBuyGroups.values()].map(accounts => {
    const lifetimeUsed = Math.min(12000, accounts.reduce((sum, account) => sum + (typeof accountLifetimeContributions === 'function' ? accountLifetimeContributions(account) : Math.max(0, Number(account.lifetimeContrib || 0) + Number(account.contrib || 0))), 0));
    const balance = accounts.reduce((sum, account) => sum + Math.max(0, Number(account.balance || 0)), 0);
    const capReached = balance >= 12000 || lifetimeUsed >= 12000;
    const limitUsed = Math.min(12000, Math.max(lifetimeUsed, balance));
    const percent = capReached ? 100 : Math.min(limitUsed / 12000 * 100, 100);
    const label = accounts.length === 1 ? (accounts[0].name || 'Help to Buy') : accounts.length + ' Help to Buy ISA accounts';
    return `<div class="stat-card"><div class="stat-label">Help to Buy ISA · ${escHtml(label)}</div><div class="prog-outer"><div class="prog-fill" style="width:${percent.toFixed(1)}%;background:#b03070;"></div></div><div class="stat-val val">${capReached ? '£12,000 limit reached' : fmt(Math.max(0, 12000 - limitUsed)) + ' qualifying room left'}</div><div class="stat-sub">${capReached ? 'Lifetime limit reached' : 'of £12,000 lifetime limit · ' + fmt(limitUsed) + ' used'}</div></div>`;
  }).join('');
  const sal = S.salaries.length ? S.salaries[S.salaries.length - 1] : null;

  // The UK tax year runs from 6 April to 5 April.
  const taxYearStartYear = taxYearPnl.startYear;
  const taxYearEnd = new Date(taxYearStartYear + 1, 3, 5);
  const taxYearStr = `${taxYearStartYear}/${String(taxYearStartYear + 1).slice(-2)}`;
  const daysLeft = Math.ceil((taxYearEnd - now) / (1000 * 60 * 60 * 24));

  document.getElementById('taxGrid').innerHTML = `
    <div class="stat-card"><div class="stat-label">Realised P&amp;L (total)</div><div class="stat-val ${cls(netGain)} val">${fmtS(netGain)}</div><div class="stat-sub val">Gains: ${fmt(realisedGains)} · Losses: ${fmt(realisedLosses)}</div></div>
    <div class="stat-card"><div class="stat-label">CGT allowance ${taxYearStr} <span class="info-icon" data-tooltip="Estimate from dated investment disposals in this tax year. Excludes ISA, LISA and pension wrappers, property disposals and carried-forward losses.">i</span></div><div class="stat-val val">${fmt(CGT_ALLOWANCE)}</div><div class="stat-sub ${cgtLiable > 0 ? 'neg' : 'pos'}">${fmt(cgtRemaining)} remaining · ${cgtLiable > 0 ? fmt(cgtLiable) + ' liable' : 'Within allowance'}</div><div class="stat-sub">Investment gains: ${fmt(taxYearPnl.gains)} · losses: ${fmt(taxYearPnl.losses)}</div><div class="allowance-gauge"><span style="width:${cgtUtil.toFixed(1)}%;"></span></div></div>
    <div class="stat-card"><div class="stat-label">ISA allowance left</div><div class="stat-val val" style="color:${isaLeft === 0 ? '#212433' : 'var(--green)'};">${fmt(isaLeft)}</div><div class="stat-sub">of <span class="val">${fmt(isaLimit)}</span> · <span class="val">${fmt(isaUsed)}</span> used</div></div>
    ${helpToBuyCards}
    <div class="stat-card"><div class="stat-label">Premium bond wins</div><div class="stat-val pos val">${fmt(pbWins)}</div><div class="stat-sub">Tax-free ✓</div></div>
    <div class="stat-card"><div class="stat-label">Unrealised P&amp;L</div><div class="stat-val ${cls(S.holdings.reduce((s, h) => s + (h.current - h.invested), 0))} val">${fmtS(S.holdings.reduce((s, h) => s + (h.current - h.invested), 0))}</div><div class="stat-sub">Not yet taxable</div></div>
    <div class="stat-card"><div class="stat-label">Gross salary</div><div class="stat-val val">${sal ? fmt(sal.gross) : '—'}</div><div class="stat-sub">Personal allowance (${UK_TAX_YEAR_LABEL}): ${fmt(UK_TAX.personalAllowance)}</div></div>`;

  // Update tax year display in header
  const taxYearDisplay = document.getElementById('taxYearDisplay');
  const taxYearCountdown = document.getElementById('taxYearCountdown');
  if (taxYearDisplay) taxYearDisplay.textContent = taxYearStr;
  if (taxYearCountdown) {
    if (daysLeft > 0) {
      taxYearCountdown.textContent = `${daysLeft} days left`;
    } else {
      taxYearCountdown.textContent = 'Tax year ended';
    }
  }

  const el = document.getElementById('taxIsaDetail');
  if (!el) return;
  const relevant = (Array.isArray(S.accounts) ? S.accounts : []).filter(a => ISA_INFO[a.type]);
  if (!relevant.length) { el.innerHTML = '<div style="color:var(--muted);font-size:12px;">No ISA accounts added.</div>'; return; }
  const adultUsed = calculateAdultIsaAllowanceUsage(relevant);
  const adultLimit = Number(UK_TAX.isaAllowance) || 20000;
  const adultPercent = Math.min(100, adultUsed / adultLimit * 100);
  const adultSummary = `<div class="tax-isa-total-row" style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;padding:10px 12px;border:1px solid var(--border);border-radius:10px;background:var(--surface2);">
    <div style="width:190px;font-size:12px;color:var(--text);font-weight:700;">Adult ISA allowance (shared)</div>
    <div style="flex:1;min-width:90px;" class="prog-outer"><div class="prog-fill" style="width:${adultPercent.toFixed(1)}%;background:var(--accent);"></div></div>
    <div style="font-size:12px;font-weight:700;width:82px;text-align:right;color:var(--accent);" class="val">${fmt(adultUsed)}</div>
    <div style="font-size:11px;color:var(--muted);width:100px;text-align:right;"><span class="val">${fmt(Math.max(0, adultLimit - adultUsed))}</span> left of ${fmt(adultLimit)}</div>
  </div><div style="font-size:11px;color:var(--muted);margin:0 2px 4px;">Stocks &amp; Shares, Cash, Innovative Finance and Lifetime ISA contributions all count towards this shared annual limit. Lifetime ISA also has its own £4,000 sub-limit. Help to Buy ISA and Junior ISA have separate limits.</div>`;
  const helpToBuyLifetimeRows = [...helpToBuyGroups.values()].map(accounts => {
    const lifetimeUsed = Math.min(12000, accounts.reduce((sum, account) => sum + (typeof accountLifetimeContributions === 'function' ? accountLifetimeContributions(account) : Math.max(0, Number(account.lifetimeContrib || 0) + Number(account.contrib || 0))), 0));
    const balance = accounts.reduce((sum, account) => sum + Math.max(0, Number(account.balance || 0)), 0);
    const used = Math.min(12000, Math.max(lifetimeUsed, balance));
    const capReached = balance >= 12000 || lifetimeUsed >= 12000;
    const percent = capReached ? 100 : Math.min(used / 12000 * 100, 100);
    const label = accounts.length === 1 ? (accounts[0].name || 'Help to Buy ISA') : accounts.length + ' Help to Buy ISA accounts';
    return `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;">
      <div style="width:190px;font-size:12px;color:var(--muted2);">Help to Buy ISA · ${escHtml(label)} (lifetime)</div>
      <div style="flex:1;min-width:90px;" class="prog-outer"><div class="prog-fill" style="width:${percent.toFixed(1)}%;background:#b03070;"></div></div>
      <div style="font-size:12px;font-variation-settings:'wght' 600;width:82px;text-align:right;color:#b03070;" class="val">${fmt(used)}</div>
      <div style="font-size:11px;color:var(--muted);width:100px;text-align:right;">${capReached ? 'Limit reached' : '<span class="val">' + fmt(Math.max(0, 12000 - used)) + '</span> left'}</div>
    </div>`;
  }).join('');
  const wrapperRows = relevant.map(a => {
    const info = ISA_INFO[a.type], used = Math.min(currentIsaContribution(a), info.limit), p = Math.min((used / info.limit) * 100, 100);
    const sharedAdult = ['stocks-isa','cash-isa','innovative-isa'].includes(a.type);
    const remainingLabel = sharedAdult ? 'shared allowance' : 'left';
    const remaining = sharedAdult ? null : Math.max(0, info.limit - used);
    const ownerHelpToBuy = a.type === 'help-to-buy-isa'
      ? (S.accounts || []).filter(account => account?.type === 'help-to-buy-isa' && Number(account.person || 0) === Number(a.person || 0))
      : [];
    const lifetimeContributed = ownerHelpToBuy.reduce((sum, account) => sum + (typeof accountLifetimeContributions === 'function' ? accountLifetimeContributions(account) : Math.max(0, Number(account.lifetimeContrib || 0) + Number(account.contrib || 0))), 0);
    const lifetimeBalance = ownerHelpToBuy.reduce((sum, account) => sum + Math.max(0, Number(account.balance || 0)), 0);
    const lifetimeUsed = Math.min(12000, Math.max(lifetimeContributed, lifetimeBalance));
    const lifetimeReached = lifetimeContributed >= 12000 || lifetimeBalance >= 12000;
    const lifetimePercent = lifetimeReached ? 100 : Math.min(lifetimeUsed / 12000 * 100, 100);
    return `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;">
      <div style="width:190px;font-size:12px;color:var(--muted2);">${info.name}</div>
      <div style="flex:1;min-width:90px;" class="prog-outer"><div class="prog-fill" style="width:${p.toFixed(1)}%;background:${info.color};"></div></div>
      <div style="font-size:12px;font-variation-settings:'wght' 600;width:82px;text-align:right;color:${info.color};" class="val">${fmt(used)}</div>
      <div style="font-size:11px;color:var(--muted);width:100px;text-align:right;">${remaining === null ? remainingLabel : '<span class="val">' + fmt(remaining) + '</span> left'}</div>
    </div>${a.type === 'help-to-buy-isa' ? `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin-left:12px;padding-left:10px;border-left:2px solid #b03070;">
      <div style="width:178px;font-size:12px;color:var(--muted2);">Lifetime qualifying savings cap</div>
      <div style="flex:1;min-width:90px;" class="prog-outer"><div class="prog-fill" style="width:${lifetimePercent.toFixed(1)}%;background:#b03070;"></div></div>
      <div style="font-size:12px;font-variation-settings:'wght' 600;width:82px;text-align:right;color:#b03070;" class="val">${fmt(lifetimeUsed)}</div>
      <div style="font-size:11px;color:var(--muted);width:100px;text-align:right;">${lifetimeReached ? '£12,000 reached' : '<span class="val">' + fmt(Math.max(0, 12000 - lifetimeUsed)) + '</span> left of £12,000'}</div>
    </div>` : ''}`;
  }).join('');
  el.innerHTML = adultSummary + helpToBuyLifetimeRows + wrapperRows;

  // Render tax year changes
  renderTaxYearChanges();
}
