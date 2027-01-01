// ── Pension Tracker ──────────────────────────────────
// UK Pension Tracker — full feature build
// Tabs: Overview · Accounts · Projections · Tax Relief · Allowances
// ═══════════════════════════════════════════════════

// Pension accounts are read from the main finance data store.
let accs = [];
let editingPensionBalanceId = null;

// ── Constants ──
const AA       = 60000;    // Annual Allowance 2026/27
const SP_FULL  = 12547.60; // Full new State Pension 2026/27 (£241.30 × 52)
const SP_YRS   = 35;       // NI years for full State Pension

// ── State ──
let txBand  = 20;          // active tax band for tax relief tab
let pChart  = null;        // Chart.js instance (destroyed on re-render)

function pensionNiYears() {
  const value = Number(S?.settings?.statePensionNiYears);
  return Number.isFinite(value) ? Math.min(35, Math.max(0, value)) : 0;
}
function linkedSalaryFor(account) {
  if (!account?.salaryId || typeof S === 'undefined') return null;
  return (S.salaries || []).find(s => String(s.id ?? `${s.person || 0}|${s.employer || ''}|${s.startDate || ''}`) === String(account.salaryId)) || null;
}
function moneyToday(value, inflationPct, years) { return value / Math.pow(1 + Math.max(0, inflationPct) / 100, Math.max(0, years)); }
function pensionTax(amount) {
  const bands = typeof UK_TAX !== 'undefined' ? UK_TAX.bands : [];
  let remaining = Math.max(0, amount), tax = 0;
  for (const band of bands) { const slice = Math.max(0, Math.min(remaining, band.to - band.from)); tax += slice * band.rate / 100; remaining -= slice; if (remaining <= 0) break; }
  return tax;
}

// ── Helpers ──
function monthlyContrib(a) {
  return (a.fixedM || 0) + (a.salary ? a.salary * (a.empP + a.erP) / 100 / 12 : 0);
}
function totalBalance()     { return accs.reduce((s, a) => s + a.balance, 0); }
function totalMonthly()     { return accs.reduce((s, a) => s + monthlyContrib(a), 0); }
function annualContribs()   { return totalMonthly() * 12; }
function statePensionAnn(yrs) { return (Math.min(yrs, SP_YRS) / SP_YRS) * SP_FULL; }

function penTypePill(type) {
  const label = escHtml(String(type || 'Other'));
  if (type === 'SIPP') return `<span class="pill p-pension">${label}</span>`;
  if (type === 'Workplace') return `<span class="pill" style="background:var(--blue-dim);color:var(--blue);">${label}</span>`;
  return `<span class="pill" style="background:var(--slate-dim);color:var(--slate);">${label}</span>`;
}
function penDivider() {
  return '<div style="height:1px;background:var(--border);margin:12px 0;" role="presentation"></div>';
}

// ── Compound growth projection ──
// Returns array of pot values from year 0 → years
function proj(startPot, annualContrib, years, growthPct) {
  const r = growthPct / 100;
  let p = startPot;
  const data = [Math.round(p)];
  for (let y = 0; y < years; y++) {
    p = p * (1 + r) + annualContrib;
    data.push(Math.round(p));
  }
  return data;
}

// ── Tab switcher ──
function swTab(id, btn) {
  document.querySelectorAll('#pensionContent .ptab').forEach(t => {
    const active = t.id === 'tab-' + id;
    t.classList.toggle('active', active);
    t.style.display = active ? '' : 'none';
  });
  document.querySelectorAll('#pensionContent .tab-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
}

// ── Top metric bar (always visible) ──
function rTopM() {
  const m   = totalMonthly();
  const b   = totalBalance();
  const ac  = annualContribs();
  const spY = parseInt(document.getElementById('slSP')?.value ?? pensionNiYears(), 10);

  document.getElementById('topM').innerHTML = `
    <div class="stat-card sc-accent">
      <div class="stat-label">Total pension pot</div>
      <div class="stat-val val">${fmt(b)}</div>
      <div class="stat-sub">${accs.length} accounts</div>
    </div>
    <div class="stat-card sc-green">
      <div class="stat-label">Monthly contributions</div>
      <div class="stat-val val">${fmt(m)}</div>
      <div class="stat-sub">${fmt(m * 12)}/yr</div>
    </div>
    <div class="stat-card sc-amber">
      <div class="stat-label">Annual allowance used</div>
      <div class="stat-val">${Math.round(ac / AA * 100)}%</div>
      <div class="stat-sub">${fmt(ac)} of ${fmt(AA)}</div>
    </div>
    <div class="stat-card sc-purple">
      <div class="stat-label">State pension (est.)</div>
      <div class="stat-val val">${fmt(statePensionAnn(spY))}</div>
      <div class="stat-sub">${spY}/${SP_YRS} NI years</div>
    </div>
  `;
}

// ── Overview tab ──
function rOverview() {
  const b  = totalBalance();
  const spY = parseInt(document.getElementById('slSP')?.value ?? pensionNiYears(), 10);
  const sp = statePensionAnn(spY);
  const p5 = proj(b, annualContribs(), 29, 5);
  const pv = p5[p5.length - 1];
  const wi = pv * 0.04;   // 4% safe withdrawal rate
  const ti = wi + sp;

  document.getElementById('ovC').innerHTML = `
    <div class="section-label">Pension accounts</div>
    <div class="pen-stack">
    ${accs.map(a => {
      const m     = monthlyContrib(a);
      return `
        <div class="card">
          <div class="pen-row" style="margin-bottom:8px;">
            <div>
              <span style="font-variation-settings:'wght' 600;font-size:14px;">${escHtml(a.name || '')}</span>
              <span style="margin-left:8px;">${penTypePill(a.type)}</span>
            </div>
            <span class="val" style="font-size:18px;font-variation-settings:'wght' 700;">${fmt(a.balance)}</span>
          </div>
          <div class="pen-row" style="font-size:12px;color:var(--muted2);">
            <span>${escHtml(a.provider || '')}</span>
            <span>${m > 0 ? fmt(m) + '/mo' : 'No active contributions'}</span>
          </div>
        </div>`;
    }).join('')}

    <div class="card">
      <div class="card-header" style="margin-bottom:12px;">
        <span class="card-title">Retirement income estimate</span>
        <span class="card-sub">Illustrative · age 67 · today's money</span>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">
        <div>
          <div style="font-size:10px;letter-spacing:.07em;color:var(--muted);text-transform:uppercase;margin-bottom:4px;font-variation-settings:'wght' 600;">Pension drawdown (4% SWR)</div>
          <div class="val" style="font-size:17px;font-variation-settings:'wght' 700;">${fmt(wi)}<span style="font-size:12px;font-variation-settings:'wght' 400;color:var(--muted2);"> /yr</span></div>
        </div>
        <div>
          <div style="font-size:10px;letter-spacing:.07em;color:var(--muted);text-transform:uppercase;margin-bottom:4px;font-variation-settings:'wght' 600;">State pension (${spY} NI yrs)</div>
          <div class="val" style="font-size:17px;font-variation-settings:'wght' 700;">${fmt(sp)}<span style="font-size:12px;font-variation-settings:'wght' 400;color:var(--muted2);"> /yr</span></div>
        </div>
      </div>
      ${penDivider()}
      <div class="pen-row">
        <span style="font-size:13px;font-variation-settings:'wght' 600;">Combined annual income</span>
        <span class="val" style="font-size:20px;font-variation-settings:'wght' 700;">${fmt(ti)}</span>
      </div>
      <div style="font-size:12px;color:var(--muted2);margin-top:6px;text-align:right;">${fmt(ti / 12)} per month · before income tax</div>
    </div>
    </div>
  `;
}

// ── Accounts tab ──
function rAccounts() {
  if (!accs.length) {
    document.getElementById('accC').innerHTML = '<div class="empty"><div class="ei">◈</div><p>No pension accounts added yet.</p><button class="btn btn-primary" onclick="openPensionEditor()">＋ Add your first pension</button></div>';
    return;
  }
  document.getElementById('accC').innerHTML = '<div class="flex-row-between" style="margin-bottom:12px;"><span class="section-label" style="margin:0;">Your pension accounts</span><button class="btn btn-primary" onclick="openPensionEditor()">＋ Add pension</button></div><div class="pen-stack">' + accs.map(a => {
    const m     = monthlyContrib(a);
    const ann   = m * 12;
    const empM  = a.salary ? a.salary * a.empP / 100 / 12 : 0;
    const erM   = a.salary ? a.salary * a.erP  / 100 / 12 : 0;

    return `
      <div class="card">
        <div class="pen-row" style="margin-bottom:10px;">
          <div>
            <div style="font-variation-settings:'wght' 600;font-size:15px;margin-bottom:6px;">${escHtml(a.name || '')}</div>
            ${penTypePill(a.type)}
            <span style="font-size:12px;color:var(--muted2);margin-left:8px;">${escHtml(a.provider || '')}</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end;">${editingPensionBalanceId === String(a.id) ? `<input class="pension-balance-inline-input" id="pensionBalanceEdit-${escHtml(String(a.id))}" type="number" min="0" step="0.01" value="${Number(a.balance || 0)}" aria-label="Current balance in pounds" onblur="saveQuickPensionBalance(${escHtml(JSON.stringify(a.id))})" onkeydown="if(event.key==='Enter'){event.preventDefault();this.blur();}if(event.key==='Escape'){event.preventDefault();cancelQuickPensionBalance();}">` : `<span class="val pension-balance-figure" style="font-size:22px;font-variation-settings:'wght' 700;">${fmt(a.balance)}</span><button type="button" class="pension-balance-edit-trigger" aria-label="Edit balance" title="Edit balance" onclick="quickUpdatePensionBalance(${escHtml(JSON.stringify(a.id))})">✎</button>`}<button class="icon-btn" onclick="openPensionEditor(${escHtml(JSON.stringify(a.id))})" title="Edit pension details">✎</button></div>
        </div>
        <div style="font-size:11px;color:var(--muted2);margin-top:5px;">Balance last updated: ${a.lastUpdated ? new Date(a.lastUpdated).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Not recorded'}</div>
        ${penDivider()}
        ${a.salary ? `
          <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;font-size:12px;">
            <div><div style="color:var(--muted);margin-bottom:3px;font-size:10px;text-transform:uppercase;letter-spacing:.06em;font-variation-settings:'wght' 600;">Your contrib</div><div style="font-variation-settings:'wght' 600;">${a.empP}%</div><div style="color:var(--muted2);">${fmt(empM)}/mo</div></div>
            <div><div style="color:var(--muted);margin-bottom:3px;font-size:10px;text-transform:uppercase;letter-spacing:.06em;font-variation-settings:'wght' 600;">Employer</div><div style="font-variation-settings:'wght' 600;">${a.erP}%</div><div style="color:var(--muted2);">${fmt(erM)}/mo</div></div>
            <div><div style="color:var(--muted);margin-bottom:3px;font-size:10px;text-transform:uppercase;letter-spacing:.06em;font-variation-settings:'wght' 600;">Total gross</div><div style="font-variation-settings:'wght' 600;">${fmt(m)}/mo</div><div style="color:var(--muted2);">${fmt(ann)}/yr</div></div>
            <div><div style="color:var(--muted);margin-bottom:3px;font-size:10px;text-transform:uppercase;letter-spacing:.06em;font-variation-settings:'wght' 600;">Salary</div><div style="font-variation-settings:'wght' 600;">${fmt(a.salary)}</div></div>
          </div>
        ` : a.fixedM ? `
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:12px;">
            <div><div style="color:var(--muted);margin-bottom:3px;font-size:10px;text-transform:uppercase;letter-spacing:.06em;font-variation-settings:'wght' 600;">Monthly contribution</div><div class="val" style="font-variation-settings:'wght' 600;">${fmt(a.fixedM)}</div></div>
            <div><div style="color:var(--muted);margin-bottom:3px;font-size:10px;text-transform:uppercase;letter-spacing:.06em;font-variation-settings:'wght' 600;">Annual contribution</div><div class="val" style="font-variation-settings:'wght' 600;">${fmt(ann)}</div></div>
          </div>
        ` : `<div style="font-size:12px;color:var(--muted2);">No active contributions — consider consolidating or restarting contributions.</div>`}
      </div>`;
  }).join('') + '</div>';
}

// ── Projections tab ──
function updProj() {
  const ca  = parseInt(document.getElementById('slA').value);
  const ra  = parseInt(document.getElementById('slR').value);
  const mc  = parseInt(document.getElementById('slC').value);
  const sp0 = parseInt(document.getElementById('slP').value);
  const g   = parseFloat(document.getElementById('selG').value);
  const inflation = parseFloat(document.getElementById('slInflation')?.value || 2.5);
  const weightedAccountFees = totalBalance() > 0 ? accs.reduce((sum, account) => sum + account.balance * (Number(account.annualFeePct) || 0), 0) / totalBalance() : 0;
  const feeControl = document.getElementById('slFees');
  const fees = feeControl?.dataset.userEdited === 'true' ? parseFloat(feeControl.value) : (weightedAccountFees || 0.5);
  const drawdownRate = parseFloat(document.getElementById('slDrawdown')?.value || 4);
  const spY = parseInt(document.getElementById('slSP').value, 10);

  // Update readouts
  document.getElementById('oA').textContent  = ca;
  document.getElementById('oR').textContent  = ra;
  document.getElementById('oC').textContent  = '£' + mc.toLocaleString('en-GB');
  document.getElementById('oP').textContent  = '£' + sp0.toLocaleString('en-GB');
  document.getElementById('oSP').textContent = spY;

  const yrs = Math.max(1, ra - ca);
  const ann = mc * 12;
  const sp  = statePensionAnn(spY);
  const lb  = Array.from({ length: yrs + 1 }, (_, i) => ca + i);

  const c3 = proj(sp0, ann, yrs, Math.max(-99, 3 - fees));
  const m5 = proj(sp0, ann, yrs, Math.max(-99, 5 - fees));
  const o7 = proj(sp0, ann, yrs, Math.max(-99, 7 - fees));
  c3.forEach((value, year) => { c3[year] = moneyToday(value, inflation, year); });
  m5.forEach((value, year) => { m5[year] = moneyToday(value, inflation, year); });
  o7.forEach((value, year) => { o7[year] = moneyToday(value, inflation, year); });
  const fc = c3[c3.length - 1];
  const fm = m5[m5.length - 1];
  const fo = o7[o7.length - 1];
  const drawdownGross = fm * drawdownRate / 100;
  const estimatedTax = pensionTax(drawdownGross * 0.75 + sp);
  const netRetirementIncome = drawdownGross + sp - estimatedTax;
  const taxFreeCash = Math.min(fm * 0.25, 268275);

  const tickCol = (typeof getComputedStyle !== 'undefined' && document.documentElement)
    ? (getComputedStyle(document.documentElement).getPropertyValue('--muted3').trim() || '#9a999d')
    : '#9a999d';
  const gridCol = (typeof getComputedStyle !== 'undefined' && document.documentElement)
    ? (getComputedStyle(document.documentElement).getPropertyValue('--border').trim() || 'rgba(0,0,0,.08)')
    : 'rgba(0,0,0,.08)';

  // Metric cards
  document.getElementById('projM').innerHTML = `
    <div class="stat-card sc-blue"><div class="stat-label">Projected pot (moderate)</div><div class="stat-val val">${fmt(fm)}</div><div class="stat-sub">at age ${ra} · today's money</div></div>
    <div class="stat-card sc-green"><div class="stat-label">Estimated net annual income</div><div class="stat-val val">${fmt(netRetirementIncome)}</div><div class="stat-sub">after indicative tax + State Pension</div></div>
    <div class="stat-card sc-accent"><div class="stat-label">Monthly income</div><div class="stat-val val">${fmt(netRetirementIncome / 12)}</div><div class="stat-sub">today's money, pre-tax</div></div>
  `;

  // Legend
  document.getElementById('legD').innerHTML = `
    <span class="pen-legend-item"><span class="pen-legend-dot" style="background:var(--blue);"></span>Conservative (3%) — ${fmt(fc)}</span>
    <span class="pen-legend-item"><span class="pen-legend-dot" style="background:var(--green);"></span>Moderate (5%) — ${fmt(fm)}</span>
    <span class="pen-legend-item"><span class="pen-legend-dot" style="background:var(--amber);"></span>Optimistic (7%) — ${fmt(fo)}</span>
  `;

  // Income comparison cards
  document.getElementById('incC').innerHTML = `
    <div class="section-label" style="margin-top:4px;">Retirement income by scenario</div>
    <div class="pen-scenario-grid">
      ${[[fc,'var(--blue)','Conservative'],[fm,'var(--green)','Moderate'],[fo,'var(--amber)','Optimistic']].map(([pv, col, lbl]) => `
        <div class="stat-card" style="padding:16px;">
          <div class="stat-label" style="margin-bottom:6px;">${lbl}</div>
          <div style="width:24px;height:3px;border-radius:2px;background:${col};margin-bottom:10px;"></div>
          <div class="stat-val val" style="font-size:18px;">${fmt(pv * 0.04 + sp)}<span style="font-size:11px;font-variation-settings:'wght' 400;color:var(--muted2);">/yr</span></div>
          <div class="stat-sub">${fmt((pv * 0.04 + sp) / 12)}/mo</div>
        </div>`).join('')}
    </div>
    ${penDivider()}
    <div class="card" style="margin-top:12px;"><div class="pen-row"><span>Illustrative tax-free cash (25%, capped at standard Lump Sum Allowance)</span><strong>${fmt(taxFreeCash)}</strong></div></div>
    <p style="font-size:11px;color:var(--muted2);line-height:1.5;">Assumes 3% / 5% / 7% gross growth, less fees, then inflation-adjusted into today's money. Indicative income tax includes the State Pension and assumes 25% of the pension pot is available tax-free, subject to the standard Lump Sum Allowance and scheme rules. Actual tax depends on other income, tax code, jurisdiction, protections and personal circumstances.</p>
  `;

  // Chart
  if (pChart) pChart.destroy();
  pChart = new Chart(document.getElementById('pChart'), {
    type: 'line',
    data: {
      labels: lb,
      datasets: [
        { label: 'Conservative', data: c3, borderColor: '#1d6fca', backgroundColor: 'transparent',          fill: false, tension: .3, pointRadius: 0, borderWidth: 1.5, borderDash: [5, 4] },
        { label: 'Moderate',     data: m5, borderColor: '#0a8f5c', backgroundColor: 'rgba(10,143,92,.08)',   fill: true,  tension: .3, pointRadius: 0, borderWidth: 2 },
        { label: 'Optimistic',   data: o7, borderColor: '#df9c37', backgroundColor: 'transparent',        fill: false, tension: .3, pointRadius: 0, borderWidth: 1.5, borderDash: [2, 3] }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: ctx => ' ' + ctx.dataset.label + ': ' + fmt(ctx.parsed.y) } }
      },
      scales: {
        x: { ticks: { font: { size: 11 }, color: tickCol, autoSkip: true, maxTicksLimit: 8 }, grid: { display: false } },
        y: { ticks: { font: { size: 11 }, color: tickCol, callback: v => (v >= 1000 ? '£' + Math.round(v / 1000) + 'k' : fmt(v)) }, grid: { color: gridCol } }
      }
    }
  });

  rTopM();
  if (typeof S !== 'undefined') { S.settings = S.settings || {}; S.settings.statePensionNiYears = spY; save(); }
}

// ── Tax relief tab ──
function selBand(btn) {
  document.querySelectorAll('#pensionContent .pen-tax-band').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  txBand = parseInt(btn.dataset.b);
  updTax();
}

function updTax() {
  const gr = parseInt(document.getElementById('slGr').value);
  const er = parseFloat(document.getElementById('slEr').value);
  document.getElementById('oGr').textContent = fmt(gr);
  document.getElementById('oEr').textContent = er.toFixed(1) + '%';

  const rel   = gr * (txBand / 100);
  const net   = gr - rel;
  const erAmt = gr * er / 100;
  const tot   = gr + erAmt;
  const eff   = Math.max(0, net - erAmt);

  document.getElementById('taxO').innerHTML = `
    <div class="summary-grid pen-tax-summary" style="margin-bottom:12px;">
      <div class="stat-card sc-accent"><div class="stat-label">Gross into pension</div><div class="stat-val val">${fmt(gr)}</div><div class="stat-sub">total going in</div></div>
      <div class="stat-card sc-green"><div class="stat-label">Tax relief (${txBand}%)</div><div class="stat-val val">${fmt(rel)}</div><div class="stat-sub">HMRC tops up</div></div>
      <div class="stat-card sc-amber"><div class="stat-label">Net cost to you</div><div class="stat-val val">${fmt(net)}</div><div class="stat-sub">from your pay</div></div>
    </div>
    ${erAmt > 0 ? `
      <div class="card" style="margin-bottom:12px;">
        <div class="card-header" style="margin-bottom:10px;">
          <span class="card-title">With employer match (${er.toFixed(1)}%)</span>
        </div>
        <div class="pen-row" style="margin-bottom:8px;font-size:13px;"><span style="color:var(--muted2);">Employer adds</span><span class="val" style="font-variation-settings:'wght' 600;">${fmt(erAmt)}</span></div>
        <div class="pen-row" style="margin-bottom:8px;font-size:13px;"><span style="color:var(--muted2);">Total going in</span><span class="val" style="font-variation-settings:'wght' 600;">${fmt(tot)}</span></div>
        ${penDivider()}
        <div class="pen-row"><span style="font-size:13px;font-variation-settings:'wght' 600;">Your effective cost</span><span class="val" style="font-size:17px;font-variation-settings:'wght' 700;">${fmt(eff)}</span></div>
        <p style="font-size:11px;color:var(--muted2);margin-top:10px;line-height:1.5;">For every ${fmt(net)} you put in, ${fmt(tot)} enters your pension — a ${Math.round((tot / net - 1) * 100)}% uplift.</p>
      </div>
    ` : ''}
    <div class="card">
      <div class="card-header" style="margin-bottom:12px;">
        <span class="card-title">All bands compared</span>
        <span class="card-sub">at ${fmt(gr)} gross</span>
      </div>
      <div class="pen-scenario-grid">
        ${[[20, 'Basic'], [40, 'Higher'], [45, 'Additional']].map(([b, lbl]) => {
          const r = gr * b / 100, n = gr - r;
          const active = b === txBand ? 'border-color:var(--accent);box-shadow:0 0 0 1px var(--accent-dim);' : '';
          return `
            <div class="stat-card" style="padding:14px;${active}">
              <div class="stat-label" style="margin-bottom:4px;">${lbl} ${b}%</div>
              <div class="stat-val val" style="font-size:17px;">${fmt(n)}</div>
              <div class="stat-sub">net cost</div>
              <div style="font-size:11px;color:var(--muted2);margin-top:4px;">${fmt(r)} relief</div>
            </div>`;
        }).join('')}
      </div>
    </div>
  `;
}

// ── Allowances tab ──
function rAllowances() {
  const ac    = annualContribs();
  const used  = Math.min(ac, AA);
  const rem   = AA - used;
  const pct   = Math.round(used / AA * 100);
  const gaugeCol = pct < 60 ? 'var(--green)' : pct < 85 ? 'var(--amber)' : 'var(--red)';

  // Last 3 years carry-forward (replace with real data)
  const carryForwardNote = 'Carry forward depends on actual pension input amounts from the previous three tax years and eligibility. This tracker does not store those figures, so it does not estimate an unused allowance.';

  document.getElementById('allC').innerHTML = `
    <div class="card">
      <div class="card-header" style="margin-bottom:12px;">
        <span class="card-title">Annual allowance 2026/27 (standard limit)</span>
      </div>
      <div class="pen-row" style="margin-bottom:8px;"><span style="font-size:13px;color:var(--muted2);">Contributions this tax year</span><span class="val" style="font-size:15px;font-variation-settings:'wght' 600;">${fmt(used)}</span></div>
      <div class="prog-outer"><div class="prog-fill" style="width:${pct}%;background:${gaugeCol};"></div></div>
      <div class="pen-row" style="font-size:12px;color:var(--muted2);margin-top:6px;"><span>${pct}% used</span><span>${fmt(rem)} remaining</span></div>
      ${penDivider()}
      <div class="pen-row"><span style="font-size:13px;color:var(--muted2);">Annual allowance limit</span><span class="val" style="font-variation-settings:'wght' 600;">${fmt(AA)}</span></div>
    </div>

    <div class="card">
      <div class="card-header" style="margin-bottom:12px;">
        <span class="card-title">Carry forward — unused allowances</span>
      </div>
      <p style="font-size:13px;color:var(--muted2);line-height:1.6;">${carryForwardNote}</p>
      <p style="font-size:12px;color:var(--muted2);">Check your pension statements and HMRC guidance before relying on a carry-forward figure.</p>
    </div>

    <div class="card" style="margin-bottom:12px;">
      <div class="card-header" style="margin-bottom:8px;">
        <span class="card-title">Money purchase annual allowance (MPAA)</span>
      </div>
      <p style="font-size:13px;color:var(--muted2);line-height:1.6;">
        Once you start flexible drawdown, contributions are capped at <strong>£10,000/yr</strong>. This prevents recycling drawdown funds back in for repeated tax relief.
      </p>
    </div>

    <div class="card">
      <div class="card-header" style="margin-bottom:8px;">
        <span class="card-title">Tapered annual allowance</span>
      </div>
      <p style="font-size:13px;color:var(--muted2);line-height:1.6;">
        If threshold income exceeds <strong>£200,000</strong> and adjusted income exceeds <strong>£260,000</strong>, your allowance tapers — down to a minimum of <strong>£10,000</strong>.
      </p>
    </div>
  `;
}

// ── Entry point — call this to mount the whole pension section ──
function renderPension() {
  const el = document.getElementById('pensionContent');
  if (!el) return;

  const pensionAccounts = (typeof S !== 'undefined' ? (S.accounts || []) : []).filter(a => a.type === 'pension');
  accs = pensionAccounts.map((a, i) => ({
    id: a.id ?? i + 1, name: a.name || a.provider || `Pension ${i + 1}`, lastUpdated: a.lastUpdated || null,
    type: a.pensionType || 'Workplace', provider: a.provider || '', balance: Number(a.balance) || 0,
    fixedM: Number(a.fixedM) || 0, empP: Number(a.empP) || 0, erP: Number(a.erP) || 0, salary: Number(a.salary) || 0, salaryId: a.salaryId || '', annualFeePct: Number(a.annualFeePct) || 0
  })).map(a => { const linked = linkedSalaryFor(a); if (linked) { a.salary = Number(linked.gross) || 0; a.empP = Number(linked.pensionPct) || 0; a.erP = Number(linked.employerPension) || 0; } return a; });

    el.innerHTML = `
    <div class="tab-row">
      <button type="button" class="tab-btn active" onclick="swTab('overview', this)">Overview</button>
      <button type="button" class="tab-btn" onclick="swTab('accounts', this)">Accounts</button>
      <button type="button" class="tab-btn" onclick="swTab('projections', this)">Projections</button>
      <button type="button" class="tab-btn" onclick="swTab('tax', this)">Tax relief</button>
      <button type="button" class="tab-btn" onclick="swTab('allowances', this)">Allowances</button>
    </div>
    <div id="topM" class="summary-grid"></div>
    <div class="ptab active" id="tab-overview">
      <div id="ovC"></div>
    </div>
    <div class="ptab" id="tab-accounts" style="display:none;">
      <div id="accC"></div>
    </div>
    <div class="ptab" id="tab-projections" style="display:none;">
      <div class="card" style="margin-bottom:18px;">
        <div class="form-grid" style="grid-template-columns:repeat(4,minmax(140px,1fr));gap:12px;">
          <div class="ff"><label for="slA">Current age</label><input id="slA" name="projectionCurrentAge" type="range" min="18" max="70" value="45" oninput="document.getElementById('oA').textContent=this.value;updProj()"/><div style="font-size:12px;color:var(--muted2);margin-top:6px;">Selected: <span id="oA">45</span></div></div>
          <div class="ff"><label for="slR">Retirement age</label><input id="slR" name="projectionRetirementAge" type="range" min="55" max="75" value="67" oninput="document.getElementById('oR').textContent=this.value;updProj()"/><div style="font-size:12px;color:var(--muted2);margin-top:6px;">Selected: <span id="oR">67</span></div></div>
          <div class="ff"><label for="slC">Monthly contributions</label><input id="slC" name="projectionMonthlyContribution" type="range" min="0" max="5000" step="50" value="600" oninput="document.getElementById('oC').textContent=fmt(parseInt(this.value,10)||0);updProj()"/><div style="font-size:12px;color:var(--muted2);margin-top:6px;">Selected: <span id="oC">${fmt(600)}</span></div></div>
          <div class="ff"><label for="slP">Current pot</label><input id="slP" name="projectionPensionBalance" type="range" min="0" max="500000" step="500" value="${totalBalance()}" oninput="document.getElementById('oP').textContent=fmt(parseInt(this.value,10)||0);updProj()"/><div style="font-size:12px;color:var(--muted2);margin-top:6px;">Selected: <span id="oP">${fmt(totalBalance())}</span></div></div>
          <div class="ff"><label for="selG">Growth rate</label><select id="selG" onchange="updProj()"><option value="3">3%</option><option value="5" selected>5%</option><option value="7">7%</option></select></div>
          <div class="ff"><label for="slSP">State Pension NI qualifying years</label><input id="slSP" name="projectionStatePensionYears" type="range" min="0" max="35" value="${pensionNiYears()}" oninput="document.getElementById('oSP').textContent=this.value;updProj()"/><div style="font-size:12px;color:var(--muted2);margin-top:6px;">Selected: <span id="oSP">${pensionNiYears()}</span></div><p class="field-hint">Enter the qualifying years shown on your HMRC NI record or State Pension forecast. <a href='https://www.gov.uk/check-national-insurance-record' target='_blank' rel='noopener noreferrer'>Check your NI record ↗</a>. 35 years is the usual full new State Pension requirement.</p></div>
          <div class="ff"><label for="slInflation">Inflation assumption</label><input id="slInflation" name="projectionInflation" type="range" min="0" max="6" step="0.5" value="2.5" oninput="updProj()"/></div>
          <div class="ff"><label for="slFees">Annual fees (portfolio estimate)</label><input id="slFees" name="projectionFees" type="range" min="0" max="2" step="0.05" value="0.5" oninput="this.dataset.userEdited='true';updProj()"/><p class="field-hint">Defaults to your balance-weighted account fees when recorded.</p></div>
          <div class="ff"><label for="slDrawdown">Drawdown rate</label><input id="slDrawdown" name="projectionDrawdownRate" type="range" min="2" max="8" step="0.25" value="4" oninput="updProj()"/></div>
        </div>
      </div>
      <div id="projM" class="summary-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));"></div>
      <div id="incC"></div>
      <div id="legD" class="pen-legend"></div>
      <div class="card pen-chart-card">
        <div class="pen-chart-wrap"><canvas id="pChart"></canvas></div>
      </div>
    </div>
    <div class="ptab" id="tab-tax" style="display:none;">
      <div class="card" style="margin-bottom:18px;">
        <div class="form-grid" style="grid-template-columns:repeat(4,minmax(140px,1fr));gap:12px;">
          <div class="ff"><label for="slGr">Gross contribution</label><input id="slGr" name="projectionGrowthRate" type="range" min="1000" max="150000" step="500" value="30000" oninput="document.getElementById('oGr').textContent=fmt(parseInt(this.value,10)||0);updTax()"/><div style="font-size:12px;color:var(--muted2);margin-top:6px;">Selected: <span id="oGr">${fmt(30000)}</span></div></div>
          <div class="ff"><label for="slEr">Employer match</label><input id="slEr" name="projectionEarningsGrowth" type="range" min="0" max="20" step="0.5" value="5" oninput="document.getElementById('oEr').textContent=this.value+'%';updTax()"/><div style="font-size:12px;color:var(--muted2);margin-top:6px;">Selected: <span id="oEr">5%</span></div></div>
          <div class="ff" style="grid-column:span 2;"><label>Tax band</label><div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="filter-btn pen-tax-band active" data-b="20" onclick="selBand(this)">20%</button>
            <button type="button" class="filter-btn pen-tax-band" data-b="40" onclick="selBand(this)">40%</button>
            <button type="button" class="filter-btn pen-tax-band" data-b="45" onclick="selBand(this)">45%</button>
          </div></div>
        </div>
      </div>
      <div id="taxO"></div>
    </div>
    <div class="ptab" id="tab-allowances" style="display:none;">
      <div id="allC"></div>
    </div>
  `;

  document.querySelectorAll('#pensionContent .ptab').forEach(panel => panel.style.display = panel.classList.contains('active') ? '' : 'none');

  rTopM();
  rOverview();
  rAccounts();
  rAllowances();
  setTimeout(() => { updProj(); updTax(); }, 50);
}
let pensionEditingId=null;
function openPensionEditor(id=null){
  pensionEditingId=id;
  const a=id==null?{}:(accs.find(x=>String(x.id)===String(id))||{});
  let modal=document.getElementById('pensionEditModal');
  if(!modal){modal=document.createElement('div');modal.id='pensionEditModal';modal.className='modal-overlay';modal.innerHTML='<div class="modal" style="max-width:560px;"><div class="modal-header"><h3>Pension details</h3><button class="icon-btn" onclick="document.getElementById(\'pensionEditModal\').remove()">✕</button></div><div class="form-grid"><div class="ff"><label for="penName">Account name</label><input id="penName" name="pensionName"></div><div class="ff"><label for="penProvider">Provider</label><input id="penProvider" name="pensionProvider"></div><div class="ff"><label for="penType">Type</label><select id="penType" name="pensionType"><option>Workplace</option><option>SIPP</option><option>Personal</option></select></div><div class="ff"><label for="penBalance">Current balance (£)</label><input id="penBalance" name="pensionBalance" type="number" min="0" step="0.01"></div><div class="ff"><label for="penEmp">Your contribution (%)</label><input id="penEmp" name="pensionEmployeeContribution" type="number" min="0" step="0.1"></div><div class="ff"><label for="penEr">Employer contribution (%)</label><input id="penEr" name="pensionEmployerContribution" type="number" min="0" step="0.1"></div><div class="ff"><label for="penSalary">Annual salary (£)</label><input id="penSalary" name="pensionSalary" type="number" min="0" step="0.01"></div><div class="ff"><label for="penFixed">Fixed monthly contribution (£)</label><input id="penFixed" name="pensionFixedMonthly" type="number" min="0" step="0.01"></div></div><div class="form-actions"><button class="btn btn-primary" onclick="savePensionEditor()">Save pension</button></div></div>';document.body.appendChild(modal);}
  const salaryOptions = (S?.salaries || []).map(s => {
    const key = String(s.id ?? `${s.person || 0}|${s.employer || ''}|${s.startDate || ''}`);
    return `<option value="${escHtml(key)}" ${String(a.salaryId||'')===key?'selected':''}>${escHtml(S.settings?.personNames?.[s.person || 0] || 'Person')} · ${escHtml(s.employer || 'Employer')} · ${fmt(Number(s.gross)||0)}/yr</option>`;
  }).join('');
  const editorGrid = modal.querySelector('.form-grid');
  if (!document.getElementById('penSalaryLink') && editorGrid) editorGrid.insertAdjacentHTML('beforeend', `<div class="ff full-col"><label for="penSalaryLink">Link salary record (optional)</label><select id="penSalaryLink" name="pensionSalaryLink"><option value="">Manual contributions</option>${salaryOptions}</select><p class="field-hint">Linked records supply salary and employee/employer contribution rates.</p></div><div class="ff"><label for="penAnnualFee">Annual fee (%)</label><input id="penAnnualFee" name="pensionAnnualFee" type="number" min="0" max="5" step="0.01"></div>`);
  const vals={penName:a.name||'',penProvider:a.provider||'',penType:a.type||'Workplace',penBalance:a.balance||0,penEmp:a.empP||0,penEr:a.erP||0,penSalary:a.salary||0,penFixed:a.fixedM||0,penAnnualFee:a.annualFeePct||0};
  Object.entries(vals).forEach(([k,v])=>{const x=document.getElementById(k);if(x)x.value=v;});
  const salaryLink=document.getElementById('penSalaryLink'); if(salaryLink) salaryLink.value=a.salaryId||'';
  modal.classList.remove('hidden');
}
function quickUpdatePensionBalance(id) {
  const account = accs.find(item => String(item.id) === String(id));
  if (!account) return;
  editingPensionBalanceId = String(id);
  rAccounts();
  document.getElementById('pensionBalanceEdit-' + id)?.focus();
}
function saveQuickPensionBalance(id) {
  const account = accs.find(item => String(item.id) === String(id)), input = document.getElementById('pensionBalanceEdit-' + id);
  if (!account || !input || !input.value.trim() || !Number.isFinite(Number(input.value)) || Number(input.value) < 0) {
    if (input && account) input.value = Number(account.balance || 0);
    editingPensionBalanceId = null; rAccounts(); toast('Enter a valid balance of £0 or more.'); return;
  }
  const balance = Number(input.value);
  if (balance === Number(account.balance || 0)) { editingPensionBalanceId = null; rAccounts(); return; }
  const now = new Date().toISOString(); account.balance = balance; account.lastUpdated = now;
  const linked = (S.accounts || []).find(item => item.type === 'pension' && String(item.id) === String(id));
  if (linked) { linked.balance = balance; linked.lastUpdated = now; }
  editingPensionBalanceId = null; save(); rAccounts();
}
function cancelQuickPensionBalance() { editingPensionBalanceId = null; rAccounts(); }
function savePensionEditor(){
  const v=id=>document.getElementById(id)?.value||'';
  const previous = accs.find(item => String(item.id) === String(pensionEditingId));
  const nextBalance = Number(v('penBalance')) || 0;
  const item={id:pensionEditingId??Date.now(),name:v('penName').trim(),provider:v('penProvider').trim(),type:v('penType'),balance:nextBalance,lastUpdated:!previous || Number(previous.balance || 0) !== nextBalance ? new Date().toISOString() : (previous.lastUpdated || null),empP:Number(v('penEmp'))||0,erP:Number(v('penEr'))||0,salary:Number(v('penSalary'))||0,fixedM:Number(v('penFixed'))||0,salaryId:v('penSalaryLink'),annualFeePct:Number(v('penAnnualFee'))||0};
  if(!item.name){toast('Enter a pension account name.');return;}
  const i=accs.findIndex(x=>String(x.id)===String(pensionEditingId));if(i>=0)accs[i]=item;else accs.push(item);
  if(typeof S !== 'undefined'){const accounts=S.accounts||(S.accounts=[]);const existing=accounts.find(x=>x.type==='pension'&&String(x.id)===String(item.id));if(item.salaryId){const linked=(S.salaries||[]).find(s=>String(s.id??`${s.person||0}|${s.employer||''}|${s.startDate||''}`)===item.salaryId);if(linked){item.salary=Number(linked.gross)||0;item.empP=Number(linked.pensionPct)||0;item.erP=Number(linked.employerPension)||0;}}const record={...item,type:'pension',pensionType:item.type,contrib:item.fixedM*12+item.salary*(item.empP+item.erP)/100};if(existing)Object.assign(existing,record);else accounts.push(record);if(typeof save==='function')save();}
  document.getElementById('pensionEditModal')?.remove();renderPension();
}
