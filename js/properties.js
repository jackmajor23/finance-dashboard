function isValidRentalDeposit(deposit) {
  return Number.isFinite(Number(deposit)) && Number(deposit) >= 0;
}

function isValidPropertyFinancials(values) {
  const amounts = ['purchasePrice', 'estValue', 'depositAmount', 'mortgageBalance', 'mortgageRate', 'mortgageMonthly', 'serviceCharge', 'groundRent', 'rentalMonthly', 'leaseYears', 'agentFeesPct'];
  if (!values || amounts.some(key => values[key] != null && (!Number.isFinite(Number(values[key])) || Number(values[key]) < 0))) return false;
  if (!(Number(values.purchasePrice) > 0 || Number(values.estValue) > 0)) return false;
  if (Number(values.purchasePrice) > 0 && Number(values.depositAmount || 0) > Number(values.purchasePrice)) return false;
  if (Number(values.mortgageRate || 0) > 100) return false;
  if (values.isRented && !(Number(values.rentalMonthly) > 0)) return false;
  if ((values.agentFeesType || 'percent') === 'percent' && Number(values.agentFeesPct || 0) > 100) return false;
  return true;
}

// ── Properties ───────────────────────────────────────
// JS: PROPERTIES (UK property tracker)
// ═══════════════════════════════════════════════════
//
// HTML REQUIRED (inside your properties page/section only):
//
//   <p class="page-subtitle">Track your property investments...</p>
//   <!-- propPersonTabs is injected here automatically by JS -->
//   <div id="propertiesContent"></div>
//
// The JS auto-creates and auto-positions #propPersonTabs immediately
// before #propertiesContent, so you do NOT need a propPersonTabs div
// in your HTML at all. Remove it if it exists elsewhere.
// Call hidePropPersonTabs() from your page-switcher when navigating
// AWAY from the properties section so it doesn't bleed to other pages.

const PROPERTY_TYPES = [
  { value: 'residential', label: 'Residential (Main Home)' },
  { value: 'buy-to-let', label: 'Buy-to-Let' },
  { value: 'holiday-let', label: 'Holiday Let' },
  { value: 'commercial', label: 'Commercial' },
  { value: 'land', label: 'Land / Plot' },
];

const MORTGAGE_TYPES = [
  { value: 'repayment', label: 'Repayment' },
  { value: 'interest-only', label: 'Interest Only' },
  { value: 'none', label: 'No Mortgage' },
];

const TENURE_TYPES = [
  { value: 'freehold', label: 'Freehold' },
  { value: 'leasehold', label: 'Leasehold' },
  { value: 'share', label: 'Share of Freehold' },
];

const MOVING_STEPS = [
  { key: 'bid_placed', label: 'Bid placed' },
  { key: 'offer_accepted', label: 'Offer accepted' },
  { key: 'mortgage_applied', label: 'Mortgage applied' },
  { key: 'mortgage_offered', label: 'Mortgage offer received' },
  { key: 'survey_completed', label: 'Survey completed' },
  { key: 'contracts_exchanged', label: 'Contracts exchanged' },
  { key: 'completion_date_set', label: 'Completion date set' },
  { key: 'completed', label: 'Completed' },
];

let editingPropertyIdx = null;
let currentPropPersonIdx = 0;
let addPropertyFormOpen = false;
let propSort = { col: 'value', dir: 'desc' };
let addRentedPropertyFormOpen = false;

// ─── Calculations ─────────────────────────────────────────────────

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

function calcSDLT(price, isAdditional = false) {
  const standard = [
    { from: 0, to: 250000, rate: 0 },
    { from: 250000, to: 925000, rate: 5 },
    { from: 925000, to: 1500000, rate: 10 },
    { from: 1500000, to: Infinity, rate: 12 },
  ];
  const additional = [
    { from: 0, to: 125000, rate: 5 },
    { from: 125000, to: 250000, rate: 7 },
    { from: 250000, to: 925000, rate: 10 },
    { from: 925000, to: 1500000, rate: 15 },
    { from: 1500000, to: Infinity, rate: 17 },
  ];
  const bands = isAdditional ? additional : standard;
  let sdlt = 0;
  bands.forEach(b => {
    if (price > b.from)
      sdlt += (Math.min(price, b.to === Infinity ? price : b.to) - b.from) * b.rate / 100;
  });
  return Math.round(sdlt);
}

function calcMortgageMonthly(principal, annualRate, termYears) {
  if (!principal || !annualRate || !termYears) return 0;
  const r = (annualRate / 100) / 12;
  const n = termYears * 12;
  if (r === 0) return principal / n;
  return Math.round((principal * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1));
}

function calcPropertyMetrics(prop) {
  const purchasePrice = prop.purchasePrice || 0;
  const depositAmount = prop.depositAmount || 0;
  const depositPct = purchasePrice > 0 ? (depositAmount / purchasePrice) * 100 : 0;
  const estValue = prop.estValue || purchasePrice;
  const mortgageBalance = prop.mortgageType === 'none' ? 0 : (prop.mortgageBalance || 0);
  const equity = estValue - mortgageBalance;
  const equityPct = estValue > 0 ? (equity / estValue) * 100 : 0;
  const capitalGain = estValue - purchasePrice;
  const capitalGainPct = purchasePrice > 0 ? (capitalGain / purchasePrice) * 100 : 0;
  const ltv = estValue > 0 ? (mortgageBalance / estValue) * 100 : 0;
  const rentalMonthly = prop.rentalMonthly || 0;
  const rentalAnnual = rentalMonthly * 12;
  const mortgageMonthly = prop.mortgageType === 'none' ? 0 : (prop.mortgageMonthly || 0);
  const rentalYield = estValue > 0 && rentalAnnual > 0 ? (rentalAnnual / estValue) * 100 : 0;
  const netRentalMonthly = rentalMonthly - mortgageMonthly;
  const isAdditional = ['buy-to-let', 'holiday-let', 'commercial'].includes(prop.type);
  const sdlt = prop.sdltOverrideEnabled ? Number(prop.sdltOverride || 0) : calcSDLT(purchasePrice, isAdditional);

  let remainingYears = null;
  if (prop.mortgageEndDate) {
    const end = new Date(prop.mortgageEndDate);
    remainingYears = Math.max(0, (end - new Date()) / (1000 * 60 * 60 * 24 * 365.25));
  }

  return {
    purchasePrice, depositAmount, depositPct, estValue,
    mortgageBalance, equity, equityPct, capitalGain, capitalGainPct,
    ltv, rentalMonthly, rentalAnnual, mortgageMonthly, rentalYield,
    netRentalMonthly, sdlt, sdltIsOverridden: !!prop.sdltOverrideEnabled, remainingYears,
  };
}

// ─── Person tabs: auto-inject & auto-position ─────────────────────
// Creates #propPersonTabs if missing and always moves it immediately
// before #propertiesContent — it will never appear on other pages
// as long as hidePropPersonTabs() is called when navigating away.

function getPropPersonTabsEl() {
  const contentEl = document.getElementById('propertiesContent');
  if (!contentEl) return null;
  let tabsEl = document.getElementById('propPersonTabs');
  if (!tabsEl) {
    tabsEl = document.createElement('div');
    tabsEl.id = 'propPersonTabs';
    contentEl.parentNode.insertBefore(tabsEl, contentEl);
  } else if (tabsEl.nextElementSibling !== contentEl || tabsEl.parentNode !== contentEl.parentNode) {
    // Wrong position or wrong parent — move it into the right place
    tabsEl.parentNode.removeChild(tabsEl);
    contentEl.parentNode.insertBefore(tabsEl, contentEl);
  }
  return tabsEl;
}

// Call from your page-switcher when navigating AWAY from properties
function hidePropPersonTabs() {
  const t = document.getElementById('propPersonTabs');
  if (t) t.style.display = 'none';
}

// ─── Main render ──────────────────────────────────────────────────

function renderProperties() {
  if (!S.properties) S.properties = [];

  const allPeople = [...S.settings.personNames];
  const showHousehold = allPeople.length > 1;
  if (showHousehold) allPeople.push('Household');

  const tabsEl = getPropPersonTabsEl();
  if (tabsEl) {
    tabsEl.style.cssText = showHousehold
      ? 'display:flex;gap:6px;flex-wrap:wrap;margin-bottom:16px;'
      : 'display:none;';
    if (showHousehold) {
      tabsEl.innerHTML = allPeople.map((p, i) => {
        const isHH = i === allPeople.length - 1;
        return `<button class="person-btn ${currentPropPersonIdx === i ? 'active' : ''}"
          onclick="switchPropPerson(${i})">${isHH ? '📊 ' + escHtml(p) : escHtml(p)}</button>`;
      }).join('');
    } else {
      tabsEl.innerHTML = '';
      currentPropPersonIdx = 0;
    }
  }

  const el = document.getElementById('propertiesContent');
  const isHH = showHousehold && currentPropPersonIdx === S.settings.personNames.length;
  if (isHH) renderHouseholdProperties(el);
  else renderPersonProperties(el, currentPropPersonIdx);
  const isHouseholdView = showHousehold && currentPropPersonIdx === S.settings.personNames.length;
  const visiblePerson = isHouseholdView ? null : currentPropPersonIdx;
  const visibleRentals = (S.rentedProperties || []).map((rental, index) => ({ ...rental, _globalIndex: index })).filter(rent => visiblePerson === null || Number(rent.person || 0) === visiblePerson);
  if (addRentedPropertyFormOpen && !document.getElementById('addRentedPropertyCard')) el.insertAdjacentHTML('beforeend', renderAddRentedPropertyForm());
  if (addPropertyFormOpen && !document.getElementById('addPropertyCard')) el.insertAdjacentHTML('beforeend', renderAddPropertyFormHTML(visiblePerson === null ? 0 : visiblePerson));
  _renderRentedPropertiesPanel(el, visibleRentals);
}

function _ordinalDayLabel(value) {
  const day = Math.min(31, Math.max(1, Number(value) || 1));
  const lastTwo = day % 100;
  const suffix = lastTwo >= 11 && lastTwo <= 13 ? 'th'
    : day % 10 === 1 ? 'st'
    : day % 10 === 2 ? 'nd'
    : day % 10 === 3 ? 'rd' : 'th';
  return day + suffix;
}

function _renderRentedPropertiesPanel(el, rentals = S.rentedProperties || []) {
  if (!el || !rentals.length) return;
  const panel = document.createElement('section');
  panel.className = 'rented-property-list';
  panel.innerHTML = '<div class="section-label rented-property-heading">Rented homes</div><div class="rented-property-grid">' +
    rentals.map((r,i)=>{
      const monthlyRent = Number(r.monthlyRent) || 0;
      const people = Number(r.peopleCount);
      const isSplit = Boolean(r.splitRent && people > 1);
      const monthlyShare = isSplit ? monthlyRent / people : monthlyRent;
      return `<article class="card rented-home-card" id="rentedPropCard_${r._globalIndex ?? i}">
      <div class="rented-home-top">
        <div class="rented-home-identity">
          <strong class="rented-home-name">${escHtml(r.nickname || 'Rented home')}</strong>
          <div class="rented-home-landlord">${r.landlordName ? 'Landlord: '+escHtml(r.landlordName) : 'Rental property'}</div>
        </div>
        <span class="rented-home-rent">£${monthlyShare.toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2})}<small>${isSplit ? 'your share /mo' : '/mo'}</small></span>
        <div class="rented-home-head-actions">
          <button type="button" class="icon-btn edit" onclick="openEditRentedProperty(${r._globalIndex ?? i})" title="Edit">✎</button>
          <details class="rented-home-settings"><summary class="icon-btn" title="Rental settings" aria-label="Rental settings">⋯</summary><div class="rented-home-settings-menu"><button type="button" class="icon-btn del" onclick="deleteRentedProperty(${r._globalIndex ?? i})" title="Delete rental">Delete rental</button></div></details>
        </div>
      </div>
      <div class="rented-home-dates">${r.tenancyStart ? 'From '+fmtDate(r.tenancyStart) : 'Start date not set'}${r.hasTenancyEnd&&r.tenancyEnd ? ' · Until '+fmtDate(r.tenancyEnd) : ''}</div>
      <div class="rented-home-facts">
        <div><span>Deposit</span><strong>${Number(r.deposit||0) ? fmt(r.deposit) : 'Not recorded'}</strong></div>
        <div><span>Deposit protection</span><strong>${escHtml(r.depositScheme || 'Not recorded')}</strong></div>
        <div><span>Rent due</span><strong>${_ordinalDayLabel(r.rentDueDay)} of each month</strong></div>
      </div>
      ${isSplit ? `<div class="rented-home-cost-breakdown">
        <div><span>Full monthly rent</span><strong>${fmt(monthlyRent)}</strong></div>
        <div><span>Your monthly share</span><strong>${fmt(monthlyShare)}</strong></div>
        <div><span>Split between</span><strong>${people} people</strong></div>
      </div>` : ''}
      ${r.landlordContact?'<div class="rented-home-contact">'+escHtml(r.landlordContact)+'</div>':''}
      ${r.notes?'<p class="rented-home-notes">'+escHtml(r.notes)+'</p>':''}
    </article>`;
    }).join('') +
    '</div>';
  el.appendChild(panel);
}

function switchPropPerson(idx) {
  currentPropPersonIdx = idx;
  renderProperties();
}

// ─── Render: single person ────────────────────────────────────────

function renderPersonProperties(el, personIdx) {
  const props = (S.properties || []).filter(p => (p.person || 0) === personIdx);
  const personName = S.settings.personNames[personIdx];
  let summaryHTML = '';

  if (props.length) {
    let totalValue = 0, totalMortgage = 0, totalEquity = 0, totalGain = 0;
    props.forEach(p => {
      const m = calcPropertyMetrics(p);
      totalValue += m.estValue;
      totalMortgage += m.mortgageBalance;
      totalEquity += m.equity;
      totalGain += m.capitalGain;
    });
    const gainColor = totalGain >= 0 ? 'var(--green)' : 'var(--red)';

    summaryHTML = `
      <div class="sal-breakdown-grid" style="grid-template-columns:repeat(4,1fr);">
        <div class="sal-card">
          <div class="sal-label">Portfolio value</div>
          <div class="sal-val val">${fmt(totalValue)}</div>
          <div class="sal-sub">${props.length} propert${props.length !== 1 ? 'ies' : 'y'}</div>
        </div>
        <div class="sal-card">
          <div class="sal-label">Mortgage debt</div>
          <div class="sal-val neg val">${fmt(totalMortgage)}</div>
          <div class="sal-sub">outstanding balance</div>
        </div>
        <div class="sal-card" style="border-color:var(--green);">
          <div class="sal-label">Total equity</div>
          <div class="sal-val pos val">${fmt(totalEquity)}</div>
          <div class="sal-sub">${totalValue > 0 ? ((totalEquity / totalValue) * 100).toFixed(1) : 0}% of portfolio</div>
        </div>
        <div class="sal-card" style="border-color:${gainColor};">
          <div class="sal-label">Unrealised gain</div>
          <div class="sal-val val" style="color:${gainColor};">${totalGain >= 0 ? '+' : ''}${fmt(totalGain)}</div>
          <div class="sal-sub">est. capital gain</div>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
        <div class="section-label" style="margin:0;">Properties · ${escHtml(personName)}</div>
        </div>

      ${addRentedPropertyFormOpen ? renderAddRentedPropertyForm() : ''}

      ${addPropertyFormOpen ? renderAddPropertyFormHTML() : ''}

      ${props.map(p => renderPropertyCard(p, S.properties.indexOf(p))).join('')}
    `;
  } else {
    const hasRentedHome = (S.rentedProperties || []).some(rent => Number(rent.person || 0) === Number(personIdx));
    summaryHTML = `
${hasRentedHome
        ? ''
        : `<div class="empty"><div class="ei">🏠</div>
            <p>No property details added for ${escHtml(personName)} yet.</p>
            <p>Use Add property or Add rent above to add the details you want to track.</p>
          </div>`}
      ${addPropertyFormOpen ? renderAddPropertyFormHTML(personIdx) : ''}
      ${addRentedPropertyFormOpen ? renderAddRentedPropertyForm() : ''}
    `;
  }

  el.innerHTML = summaryHTML;

  setTimeout(() => {
    props.forEach(p => {
      if (!p.isRented) drawEquityChart(S.properties.indexOf(p), calcPropertyMetrics(p));
      drawPropertyValueHistoryChart(S.properties.indexOf(p), p);
    });
  }, 60);
}

// ─── Equity chart helper ──────────────────────────────────────────

function recordPropertyValue(prop, nextValue) {
  const previousValue = Number(prop.estValue || prop.purchasePrice || 0);
  const history = Array.isArray(prop.valueHistory) ? prop.valueHistory : [];
  if (!history.length && previousValue > 0) {
    history.push({ date: prop.estValueLastUpdated || prop.purchaseDate || new Date().toISOString(), value: previousValue });
  }
  if (Number(history[history.length - 1]?.value) !== Number(nextValue)) {
    history.push({ date: new Date().toISOString(), value: Number(nextValue) });
  }
  prop.valueHistory = history.slice(-24);
  prop.estValueLastUpdated = new Date().toISOString();
}

function drawPropertyValueHistoryChart(idx, prop) {
  const canvas = document.getElementById(`propValueHistory_${idx}`);
  const history = Array.isArray(prop.valueHistory) ? prop.valueHistory : [];
  if (!canvas || history.length < 2 || typeof Chart === 'undefined') return;
  if (window[`_propValueChart_${idx}`]) window[`_propValueChart_${idx}`].destroy();
  window[`_propValueChart_${idx}`] = new Chart(canvas, {
    type: 'line',
    data: {
      labels: history.map(point => new Date(point.date).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' })),
      datasets: [{ label: 'Estimated value', data: history.map(point => Number(point.value || 0)), borderColor: '#16845b', backgroundColor: 'rgba(22,132,91,.10)', fill: true, tension: .28, pointRadius: 3, pointHoverRadius: 5 }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: context => fmt(context.parsed.y) } } },
      scales: { y: { ticks: { callback: value => '£' + Number(value).toLocaleString('en-GB', { notation: 'compact', maximumFractionDigits: 1 }) }, grid: { color: 'rgba(120,130,120,.12)' } }, x: { grid: { display: false } } }
    }
  });
}

function drawEquityChart(idx, m) {
  const ctx = document.getElementById(`propChart_${idx}`);
  if (!ctx) return;
  if (window[`_propChart_${idx}`]) window[`_propChart_${idx}`].destroy();
  window[`_propChart_${idx}`] = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Equity', 'Mortgage'],
      datasets: [{ data: [Math.max(0, Math.round(m.equity)), Math.round(m.mortgageBalance)], backgroundColor: ['#0a8f5c', '#cc3333'] }]
    },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '68%',
      plugins: {
        legend: { position: 'bottom', labels: { font: { size: 11 }, boxWidth: 10, padding: 8 } },
        tooltip: {
          callbacks: {
            label: c => {
              const value = c.parsed;
              const dataset = c.chart.data.datasets[c.datasetIndex];
              const total = dataset.data.reduce((a, b) => a + b, 0);
              const pct = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
              return `${c.label}: ${fmt(value)} (${pct}%)`;
            }
          }
        }
      }
    }
  });
}

// ─── Render: property card (view mode) ───────────────────────────

function renderPropertyCard(prop, globalIdx) {
  const m = calcPropertyMetrics(prop);
  const typeLabel = PROPERTY_TYPES.find(t => t.value === prop.type)?.label || 'Residential';
  const tenureLabel = TENURE_TYPES.find(t => t.value === prop.tenure)?.label || '';
  const ltvColor = m.ltv > 90 ? 'var(--red)' : m.ltv > 80 ? 'var(--amber,#b87309)' : m.ltv > 60 ? 'var(--blue,#1d6fca)' : 'var(--green)';
  const gainPrefix = m.capitalGain >= 0 ? '+' : '';
  const hasMortgage = prop.mortgageType !== 'none';
  const mapsQuery = encodeURIComponent(prop.address || prop.nickname || '');

  // Location pin icon (left of address)
  const pinIcon = `<svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"
    style="flex-shrink:0;margin-right:3px;"
    xmlns="http://www.w3.org/2000/svg">
    <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
  </svg>`;

  // External link icon with rich hover (colour + background tint + subtle lift)
  const mapsLink = mapsQuery ? `
    <a href="https://www.google.com/maps/search/?api=1&query=${mapsQuery}"
       target="_blank" rel="noopener noreferrer" title="Open in Google Maps"
       style="display:inline-flex;align-items:center;margin-left:5px;color:var(--muted);
              text-decoration:none;vertical-align:middle;border-radius:3px;
              padding:1px 3px;transition:color .15s,background .15s,transform .15s;"
       onmouseover="this.style.color='var(--blue,#1d6fca)';this.style.background='color-mix(in srgb,var(--blue,#1d6fca) 10%,transparent)';this.style.transform='translateY(-1px)'"
       onmouseout="this.style.color='var(--muted)';this.style.background='transparent';this.style.transform='none'">
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor"
           stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
        <polyline points="15 3 21 3 21 9"/>
        <line x1="10" y1="14" x2="21" y2="3"/>
      </svg>
    </a>` : '';

  const addressLine = prop.address
    ? `<div style="display:flex;align-items:center;font-size:11px;color:var(--muted);margin-top:3px;">
        ${pinIcon}${escHtml(prop.address)}${mapsLink}
      </div>`
    : '';

  return `
    <div class="card" style="margin-bottom:18px;" id="propCard_${globalIdx}">

      <div class="card-header" style="align-items:flex-start;">
        <div style="flex:1;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="card-title" style="font-size:15px;">${escHtml(prop.nickname || prop.address || 'Property')}</span>
            <span class="pill p-income" style="font-size:10px;">${typeLabel}</span>
            ${tenureLabel ? `<span class="pill" style="font-size:10px;background:var(--surface2);color:var(--muted);">${tenureLabel}</span>` : ''}
            ${prop.isRented ? `<span class="pill p-payment" style="font-size:10px;">Rented out</span>` : ''}
          </div>
          ${addressLine}
        </div>
        <div style="display:flex;gap:8px;flex-shrink:0;">
          <button class="icon-btn edit" onclick="openEditProperty(${globalIdx})" title="Edit">✎</button>
          <button class="icon-btn del"  onclick="deleteProperty(${globalIdx})"   title="Delete">✕</button>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:16px;">
        <div class="sal-card" style="padding:10px;">
          <div class="sal-label">Est. value</div>
          <div class="acc-bal-edit flex-row gap-8" style="cursor:pointer;" onclick="toggleEditPropEstValue(${globalIdx})">
            <span class="sal-val val" style="font-size:15px;" id="propEstValueDisplay${globalIdx}">${fmt(m.estValue)}</span>
            <span style="font-size:12px;color:var(--muted2);">✎</span>
          </div>
          <div id="propEstValueInput${globalIdx}" style="display:none;gap:6px;margin-top:4px;">
            <input type="text" id="propEstValue${globalIdx}" value="${m.estValue.toLocaleString('en-GB')}"
                   oninput="formatMoney(this)" style="flex:1;font-size:15px;font-weight:600;padding:4px;border:1px solid var(--blue);border-radius:4px;"/>
            <button class="icon-btn" onclick="savePropEstValue(${globalIdx})" style="color:var(--green);">✓</button>
            <button class="icon-btn" onclick="toggleEditPropEstValue(${globalIdx})" style="color:var(--muted2);">✕</button>
          </div>
          <div class="sal-sub">current estimate</div>
          <div style="font-size:11px;color:var(--muted3);margin-top:6px;margin-bottom:4px;">Last updated: <em>${formatLastUpdated(prop.estValueLastUpdated)}</em></div>
        </div>
        <div class="sal-card" style="padding:10px;">
          <div class="sal-label">Purchase price</div>
          <div class="acc-bal-edit flex-row gap-8" style="cursor:pointer;" onclick="toggleEditPropPurchasePrice(${globalIdx})">
            <span class="sal-val val" style="font-size:15px;" id="propPurchasePriceDisplay${globalIdx}">${fmt(m.purchasePrice)}</span>
            <span style="font-size:12px;color:var(--muted2);">✎</span>
          </div>
          <div id="propPurchasePriceInput${globalIdx}" style="display:none;gap:6px;margin-top:4px;">
            <input type="text" id="propPurchasePrice${globalIdx}" value="${m.purchasePrice.toLocaleString('en-GB')}"
                   oninput="formatMoney(this)" style="flex:1;font-size:15px;font-weight:600;padding:4px;border:1px solid var(--blue);border-radius:4px;"/>
            <button class="icon-btn" onclick="savePropPurchasePrice(${globalIdx})" style="color:var(--green);">✓</button>
            <button class="icon-btn" onclick="toggleEditPropPurchasePrice(${globalIdx})" style="color:var(--muted2);">✕</button>
          </div>
          <div class="sal-sub">${prop.purchaseDate ? fmtDate(prop.purchaseDate) : 'date unknown'}</div>
        </div>
        <div class="sal-card" style="padding:10px;border-color:${m.capitalGain >= 0 ? 'var(--green)' : 'var(--red)'};">
          <div class="sal-label">Capital gain</div>
          <div class="sal-val ${m.capitalGain >= 0 ? 'pos' : 'neg'} val" style="font-size:15px;">${gainPrefix}${fmt(m.capitalGain)}</div>
          <div class="sal-sub">${gainPrefix}${m.capitalGainPct.toFixed(1)}% unrealised</div>
        </div>
        <div class="sal-card" style="padding:10px;border-color:var(--green);">
          <div class="sal-label">Equity</div>
          <div class="sal-val pos val" style="font-size:15px;">${fmt(m.equity)}</div>
          <div class="sal-sub">${m.equityPct.toFixed(1)}% of value</div>
        </div>
      </div>

      <div class="property-value-history">
        <div class="section-label" style="margin-top:0;">Value history</div>
        ${Array.isArray(prop.valueHistory) && prop.valueHistory.length > 1 ? `<div class="property-value-history-chart"><canvas id="propValueHistory_${globalIdx}"></canvas></div>` : `<p class="text-sm text-muted2">Update the estimated value over time to build a history chart for this property.</p>`}
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px;">
        <div>
          <div class="section-label" style="margin-top:0;margin-bottom:8px;">Purchase details</div>
          <table class="tax-band-table">
            <tr><td>Deposit paid</td><td class="val">${fmt(m.depositAmount)}</td></tr>
            <tr><td>Deposit %</td><td>${m.depositPct.toFixed(1)}%</td></tr>
            <tr><td>SDLT ${m.sdltIsOverridden ? '(manual)' : '(est.)'}<span class="info-tooltip info-icon" data-tooltip="Stamp Duty Land Tax - tax paid on property purchases over £250,000. Manual overrides can reflect regional holidays, first-time-buyer relief or special fiscal periods.">i</span></td><td class="neg val">${fmt(m.sdlt)}</td></tr>
            ${prop.tenure ? `<tr><td>Tenure<span class="info-tooltip info-icon" data-tooltip="Freehold: you own the property and land outright. Leasehold: you own the property for a fixed period, then it returns to the freeholder.">i</span></td><td>${tenureLabel}</td></tr>` : ''}
            ${prop.leaseYears ? `<tr><td>Lease remaining</td><td>${prop.leaseYears} yrs</td></tr>` : ''}
            ${prop.serviceCharge ? `<tr><td>Service charge</td><td class="neg val">${fmt(prop.serviceCharge)}/yr</td></tr>` : ''}
            ${prop.groundRent ? `<tr><td>Ground rent</td><td class="neg val">${fmt(prop.groundRent)}/yr</td></tr>` : ''}
          </table>
        </div>
        <div>
          <div class="section-label" style="margin-top:0;margin-bottom:8px;">Mortgage</div>
          ${hasMortgage ? `
          <table class="tax-band-table">
            <tr><td>Lender</td><td style="font-variation-settings:'wght' 600;">${escHtml(prop.mortgageLender || '—')}</td></tr>
            <tr><td>Type</td><td>${MORTGAGE_TYPES.find(t => t.value === prop.mortgageType)?.label || '—'}</td></tr>
            <tr><td>Balance</td><td class="neg val">${fmt(m.mortgageBalance)}</td></tr>
            <tr><td>Monthly payment</td><td class="neg val">${fmt(m.mortgageMonthly)}/mo</td></tr>
            <tr><td>Interest rate</td><td>${prop.mortgageRate || 0}%</td></tr>
            <tr><td>LTV</td><td style="color:${ltvColor};font-variation-settings:'wght' 700;">${m.ltv.toFixed(1)}%</td></tr>
            ${prop.mortgageEndDate ? `<tr><td>Deal ends</td><td>${fmtDate(prop.mortgageEndDate)}</td></tr>` : ''}
            ${m.remainingYears !== null ? `<tr><td>Years remaining</td><td>${m.remainingYears.toFixed(1)} yrs</td></tr>` : ''}
            ${prop.mortgageAccountNo ? `<tr><td>Account no.</td><td style="font-size:11px;">${escHtml(prop.mortgageAccountNo)}</td></tr>` : ''}
          </table>` : `<div style="font-size:12px;color:var(--muted);padding:8px 0;">No mortgage — owned outright.</div>`}
          ${renderMortgageLedger(prop)}
        </div>
        <div>
          ${prop.isRented ? `
          <div class="section-label" style="margin-top:0;margin-bottom:8px;">Rental income</div>
          <table class="tax-band-table">
            <tr><td>Rent received</td><td class="pos val">${fmt(m.rentalMonthly)}/mo</td></tr>
            <tr><td>Annual gross</td><td class="pos val">${fmt(m.rentalAnnual)}/yr</td></tr>
            <tr><td>Gross yield</td><td>${m.rentalYield.toFixed(2)}%</td></tr>
            <tr><td>After mortgage</td><td class="${m.netRentalMonthly >= 0 ? 'pos' : 'neg'} val">${m.netRentalMonthly >= 0 ? '+' : ''}${fmt(m.netRentalMonthly)}/mo</td></tr>
            ${prop.tenancyStart ? `<tr><td>Tenancy from</td><td>${fmtDate(prop.tenancyStart)}</td></tr>` : ''}
            ${prop.hasTenancyEnd && prop.tenancyEnd ? `<tr><td>Tenancy to</td><td>${fmtDate(prop.tenancyEnd)}</td></tr>` : ''}
            ${!prop.hasTenancyEnd ? `<tr><td>Tenancy</td><td><span style="font-size:18px;">⟳</span> Rolling contract</td></tr>` : ''}
            ${prop.agentFeesPct ? `<tr><td>Agent fees</td><td class="neg val">${prop.agentFeesType === 'percent' ? prop.agentFeesPct + '%' : fmt(prop.agentFeesPct)}</td></tr>` : ''}
            ${prop.tenantNames ? `<tr><td>Tenants</td><td>${escHtml(prop.tenantNames)}</td></tr>` : ''}
            ${prop.tenantSince ? `<tr><td>Tenant since</td><td>${fmtDate(prop.tenantSince)}</td></tr>` : ''}
          </table>` : `
          <div class="section-label" style="margin-top:0;margin-bottom:8px;">Equity split</div>
          <div style="height:130px;"><canvas id="propChart_${globalIdx}"></canvas></div>`}
        </div>
      </div>

      ${prop.notes ? `<div style="padding:10px 14px;background:var(--surface2);border-radius:var(--radius-sm);font-size:12px;color:var(--muted2);margin-top:14px;">📝 ${escHtml(prop.notes)}</div>` : ''}

      ${renderTenantTimeline(prop)}
      ${prop.movingProcess ? renderMovingProcessTracker(prop, globalIdx) : ''}
    </div>
  `;
}

function renderMortgageLedger(prop) {
  const ledger = Array.isArray(prop.mortgageLedger) ? prop.mortgageLedger : [];
  if (!ledger.length) return '';
  return `<details class="prop-ledger" style="margin-top:10px;">
    <summary>Mortgage history</summary>
    <div class="prop-ledger-list">
      ${ledger.slice().reverse().map(entry => `
        <div class="prop-ledger-row">
          <span>${fmtDate(entry.date)}</span>
          <span>${escHtml(entry.lender || '—')}</span>
          <span class="val">${fmt(entry.balance || 0)}</span>
          <span>${Number(entry.rate || 0).toFixed(2)}%</span>
        </div>`).join('')}
    </div>
  </details>`;
}

function renderTenantTimeline(prop) {
  const timeline = Array.isArray(prop.tenantTimeline) ? prop.tenantTimeline : [];
  const derived = prop.isRented && (prop.tenantNames || prop.tenancyStart || prop.rentalMonthly)
    ? [{ tenantNames: prop.tenantNames || 'Current tenant', rent: prop.rentalMonthly, start: prop.tenancyStart || prop.tenantSince, end: prop.hasTenancyEnd ? prop.tenancyEnd : '' }]
    : [];
  const rows = timeline.length ? timeline : derived;
  if (!rows.length) return '';
  return `<div class="tenant-timeline">
    <div class="section-label" style="margin-top:0;margin-bottom:10px;">Tenant timeline</div>
    ${rows.map(row => `
      <div class="tenant-timeline-row">
        <span class="tenant-dot"></span>
        <div>
          <div style="font-variation-settings:'wght' 650;">${escHtml(row.tenantNames || 'Tenant')}</div>
          <div style="color:var(--muted);font-size:11px;">${row.start ? fmtDate(row.start) : 'Start unknown'}${row.end ? ` to ${fmtDate(row.end)}` : ' to present'} · ${fmt(row.rent || 0)}/mo</div>
        </div>
      </div>`).join('')}
  </div>`;
}

function renderMovingProcessTracker(prop, globalIdx) {
  if (!prop.movingProcess || !prop.movingProcess.enabled) return '';

  const completedSteps = MOVING_STEPS.filter(step => prop.movingProcess[step.key]).length;
  const totalSteps = MOVING_STEPS.length;
  const progressPct = (completedSteps / totalSteps) * 100;

  return `
    <div style="margin-top:16px;padding-top:16px;border-top:1px solid var(--border);">
      <div class="section-label" style="margin-top:0;margin-bottom:12px;">House moving process</div>
      <div style="font-size:11px;color:var(--muted);margin-bottom:10px;text-transform:capitalize;">
        Perspective: ${escHtml(prop.movingProcess.perspective || 'buying')}
      </div>
      <div style="margin-bottom:12px;">
        <div style="display:flex;justify-content:space-between;margin-bottom:4px;font-size:11px;color:var(--muted);">
          <span>Progress</span>
          <span>${completedSteps}/${totalSteps} steps (${progressPct.toFixed(0)}%)</span>
        </div>
        <div style="height:6px;background:var(--border);border-radius:3px;overflow:hidden;">
          <div style="height:100%;background:var(--blue);border-radius:3px;transition:width .3s;width:${progressPct}%;"></div>
        </div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;">
        ${MOVING_STEPS.map(step => {
    const isComplete = prop.movingProcess[step.key];
    return `
            <button onclick="toggleMovingStep(${globalIdx}, '${step.key}')"
              style="padding:6px 12px;border-radius:var(--radius-sm);font-size:11px;cursor:pointer;
                     border:1px solid ${isComplete ? 'var(--blue)' : 'var(--border2)'};
                     background:${isComplete ? 'var(--blue-dim)' : 'transparent'};
                     color:${isComplete ? 'var(--blue)' : 'var(--muted2)'};
                     transition:all .13s;">
              ${isComplete ? '✓ ' : ''}${step.label}
            </button>
          `;
  }).join('')}
      </div>
      ${prop.movingProcess.notes ? `
        <div style="margin-top:12px;padding:8px 12px;background:var(--surface2);border-radius:var(--radius-sm);font-size:11px;color:var(--muted2);">
          📝 ${escHtml(prop.movingProcess.notes)}
        </div>
      ` : ''}
    </div>
  `;
}

function toggleMovingStep(globalIdx, stepKey) {
  const prop = S.properties[globalIdx];
  if (!prop.movingProcess) prop.movingProcess = { enabled: true };
  prop.movingProcess[stepKey] = !prop.movingProcess[stepKey];
  save();
  renderProperties();
}

function toggleEditMovingEnabled(globalIdx) {
  const checkbox = document.getElementById(`ep-moving-enabled`);
  const stepsDiv = document.getElementById(`ep-moving-steps-${globalIdx}`);
  if (checkbox && stepsDiv) {
    stepsDiv.style.display = checkbox.checked ? 'block' : 'none';
  }
}

// ─── Render: rented properties (user is renting) ───────────────────────

function renderRentedPropertiesSection(el) {
  const rentedProps = S.rentedProperties || [];
  if (!rentedProps.length) {
    el.innerHTML = `
      <div class="empty"><div class="ei">🏠</div><p>No rental properties added yet.</p>
        <button class="icon-btn" onclick="toggleAddRentedPropertyForm()" style="margin-top:12px;${addRentedPropertyFormOpen ? 'border-color:var(--blue);color:var(--blue);' : ''}">I rent</button>
      </div>`;
    return;
  }

  let totalRent = 0;
  rentedProps.forEach(r => {
    const rent = Number(r.monthlyRent) || 0;
    const people = Number(r.peopleCount);
    totalRent += r.splitRent && people > 1 ? rent / people : rent;
  });

  el.innerHTML = `
    <div style="display:flex;justify-content:flex-end;align-items:center;margin-bottom:16px;">
      <button class="icon-btn" onclick="toggleAddRentedPropertyForm()" style="font-size:12px;padding:8px 16px;border-radius:var(--radius-sm);${addRentedPropertyFormOpen ? 'border-color:var(--blue);color:var(--blue);' : ''}">
        I rent
      </button>
    </div>
    <div class="sal-breakdown-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:16px;">
      <div class="sal-card"><div class="sal-label">Your monthly rent</div><div class="sal-val neg val">${fmt(totalRent)}/mo</div><div class="sal-sub">${fmt(totalRent * 12)}/yr</div></div>
      <div class="sal-card"><div class="sal-label">Properties</div><div class="sal-val val">${rentedProps.length}</div><div class="sal-sub">rental homes</div></div>
      <div class="sal-card"><div class="sal-label">Total deposits</div><div class="sal-val val">${fmt(rentedProps.reduce((s, r) => s + (r.deposit || 0), 0))}</div><div class="sal-sub">held by landlords</div></div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px;">
      ${rentedProps.map((r, i) => renderRentedPropertyCard(r, i)).join('')}
    </div>
  `;
}

function renderRentedPropertyCard(r, idx) {
  const history = (Array.isArray(r.rentHistory) ? r.rentHistory : []).slice().sort((a,b) => String(b.date || '').localeCompare(String(a.date || '')));
  const currentRent = Number(r.monthlyRent || (history[0] && history[0].amount) || 0);
  const ordinal = _ordinalDayLabel(r.rentDueDay);
  return `
    <article class="card rented-home-card" id="rentedPropCard_${idx}">
      <div class="rented-home-card-head">
        <div class="rented-home-identity"><span class="rented-home-kicker">RENTAL HOME</span><strong>${escHtml(r.nickname || r.address || 'Rental property')}</strong><span class="text-sm text-muted2">${escHtml(r.landlordName || 'Landlord not recorded')}${r.landlordContact ? ' · ' + escHtml(r.landlordContact) : ''}</span></div>
        <div class="rented-home-head-actions"><button class="icon-btn edit" onclick="openEditRentedProperty(${idx})" title="Edit">✎</button><details class="rented-home-settings"><summary class="icon-btn" title="Rental settings" aria-label="Rental settings">⋯</summary><div class="rented-home-settings-menu"><button type="button" class="icon-btn del" onclick="deleteRentedProperty(${idx})" title="Delete rental">Delete rental</button></div></details></div>
      </div>
      <div class="rented-home-rent-summary">
        <div><span class="sal-label">Monthly rent · your share</span><strong class="rented-home-rent-value">${fmt(r.splitRent && Number(r.peopleCount) > 1 ? currentRent / Number(r.peopleCount) : currentRent)}</strong><span class="sal-sub">${r.splitRent && Number(r.peopleCount) > 1 ? 'Full rent: ' + fmt(currentRent) + ' · ' : ''}${fmt((r.splitRent && Number(r.peopleCount) > 1 ? currentRent / Number(r.peopleCount) : currentRent) * 12)} per year</span>${r.splitRent && Number(r.peopleCount) > 1 ? `<span class="rented-home-split-pill">Your share of ${Number(r.peopleCount)} people · Full rent ${fmt(currentRent)}</span>` : ''}</div>
        <div class="rented-home-due"><span class="sal-label">Payment due</span><strong>${ordinal}</strong><span>of each month</span></div>
      </div>
      <div class="rented-home-facts">
        <div><span>Deposit</span><strong>${Number(r.deposit || 0) ? fmt(r.deposit) : 'Not recorded'}</strong></div>
        <div><span>Tenancy started</span><strong>${r.tenancyStart ? fmtDate(r.tenancyStart) : 'Not set'}</strong></div>
        <div><span>Tenancy</span><strong>${r.hasTenancyEnd && r.tenancyEnd ? 'Fixed term · ends ' + fmtDate(r.tenancyEnd) : 'Rolling / no end date'}</strong></div>
        <div><span>Deposit protection</span><strong>${escHtml(r.depositScheme || 'Not recorded')}</strong></div>
      </div>
      <div class="rented-home-history">
        <div class="rented-home-history-title"><strong>Rent history</strong><span>${history.length} recorded ${history.length === 1 ? 'rate' : 'rates'}</span></div>
        ${history.length ? history.map(h => `<div class="rented-home-history-row"><span>From ${fmtDate(h.date)}</span><strong>${fmt(Number(h.amount || 0))} / month</strong></div>`).join('') : '<p class="text-sm text-muted2">No rent changes recorded yet.</p>'}
      </div>
      ${r.notes ? `<p class="rented-home-notes">${escHtml(r.notes)}</p>` : ''}
    </article>
  `;
}

function renderAddRentedPropertyForm() {
  const ownerOptions = (S.settings.personNames || []).map((name, index) => `<option value="${index}" ${Number(currentPropPersonIdx) === index ? 'selected' : ''}>${escHtml(name)}</option>`).join('');
  const showOwner = (S.settings.personNames || []).length > 1;
  return `
    <div class="card rented-home-form" id="addRentedPropertyCard">
      <div class="rented-home-form-head"><div><span class="rented-home-kicker">TENANCY DETAILS</span><strong>Add a rented home</strong></div></div>
      <div class="rented-home-form-grid">
        ${showOwner ? `<label class="rented-form-field">Who is renting?<select class="form-input" id="rentedPropPerson">${ownerOptions}</select></label>` : `<input type="hidden" id="rentedPropPerson" value="${currentPropPersonIdx || 0}">`}
        <label class="rented-form-field">Property name / address<input class="form-input" id="rentedPropNickname" placeholder="e.g. Flat 4, 123 Oak Street"></label>
        <label class="rented-form-field">Monthly rent (£)<input class="form-input" id="rentedPropRent" type="number" required aria-required="true" min="0" step="0.01" placeholder="1,200" oninput="updateRentedPropSplitPreview('rentedProp')"></label>
        <div class="rented-split-control rented-form-wide">
          <label class="rented-split-toggle"><input type="checkbox" id="rentedPropSplit" onchange="toggleRentedPropSplit('rentedProp')"><span><strong>Split rent between people</strong><small>Show an equal share per person</small></span></label>
          <div class="rented-split-count" id="rentedPropSplitCountWrap" hidden><label class="rented-form-field">Number of people<input class="form-input" id="rentedPropPeopleCount" type="number" min="2" max="20" step="1" value="2" oninput="updateRentedPropSplitPreview('rentedProp')"></label><span class="rented-split-hint" id="rentedPropSplitPreview">Enter rent to see each person's share.</span></div>
        </div>
        <label class="rented-form-field">Rent due day<input class="form-input" id="rentedPropDueDay" type="number" required aria-required="true" min="1" max="31" value="1"></label>
        <label class="rented-form-field">Landlord name<input class="form-input" id="rentedPropLandlord" placeholder="Landlord name"></label>
        <label class="rented-form-field">Landlord contact<input class="form-input" id="rentedPropLandlordContact" placeholder="Phone or email"></label>
        <label class="rented-form-field">Tenancy start date<input class="form-input" id="rentedPropStart" type="date"></label>
        <label class="rented-form-field rented-form-check"><input type="checkbox" id="rentedPropHasEnd" onchange="toggleRentedPropEnd()"> Has an end date</label>
        <label class="rented-form-field" id="rentedPropEndWrapper" style="display:none;">Tenancy end date<input class="form-input" id="rentedPropEnd" type="date"></label>
        <label class="rented-form-field">Deposit amount (£)<input class="form-input" id="rentedPropDeposit" type="number" min="0" step="0.01" placeholder="2,400"></label>
        <label class="rented-form-field">Deposit protection scheme / reference<input class="form-input" id="rentedPropDepositScheme" placeholder="DPS, TDS, MyDeposits…"></label>
        <label class="rented-form-field rented-form-wide">Notes<textarea class="form-input" id="rentedPropNotes" rows="3" placeholder="Payment reference, notice period or other notes…"></textarea></label>
      </div>
      <p class="text-sm text-muted2 rented-home-form-note">Rent is included in the property's cash-flow tracking. Do not add it again as a Bill if you use this tracker.</p>
      <div class="rented-home-form-actions"><button class="icon-btn" onclick="toggleAddRentedPropertyForm()">Cancel</button><button class="icon-btn edit" onclick="addRentedProperty()">＋ Add rented home</button></div>
    </div>
  `;
}
function toggleAddRentedPropertyForm() {
  addRentedPropertyFormOpen = !addRentedPropertyFormOpen;
  if (addRentedPropertyFormOpen) addPropertyFormOpen = false;
  renderProperties();
}

function toggleRentedPropEnd() {
  const hasEnd = document.getElementById('rentedPropHasEnd')?.checked;
  const wrapper = document.getElementById('rentedPropEndWrapper');
  if (wrapper) wrapper.style.display = hasEnd ? '' : 'none';
}

function toggleRentedPropSplit(prefix) {
  const enabled = !!document.getElementById(prefix + 'Split')?.checked;
  const wrapper = document.getElementById(prefix + 'SplitCountWrap');
  if (wrapper) wrapper.hidden = !enabled;
  updateRentedPropSplitPreview(prefix);
}

function updateRentedPropSplitPreview(prefix) {
  const rentId = prefix === 'rentedProp' ? 'rentedPropRent' : 'editRentAmount';
  const countId = prefix === 'rentedProp' ? 'rentedPropPeopleCount' : 'editRentPeopleCount';
  const previewId = prefix + 'SplitPreview';
  const rent = Number(document.getElementById(rentId)?.value || 0);
  const people = Math.max(2, Number(document.getElementById(countId)?.value || 2));
  const preview = document.getElementById(previewId);
  if (preview) preview.textContent = rent > 0 ? fmt(rent / people) + ' per person each month' : 'Enter rent to see each person’s share.';
}

function isValidPropertyDate(value) {
  if (!value) return true;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isValidTenancyPeriod(startDate, endDate, hasEnd) {
  if (!isValidPropertyDate(startDate) || !isValidPropertyDate(endDate)) return false;
  if (!hasEnd) return true;
  return !!startDate && !!endDate && endDate >= startDate;
}

function addRentedProperty() {
  if (!S.rentedProperties) S.rentedProperties = [];
  const gV = id => (document.getElementById(id)?.value || '').trim();
  const gM = id => parseMoney(document.getElementById(id)?.value) || 0;
  const gC = id => document.getElementById(id)?.checked || false;

  const monthlyRent = gM('rentedPropRent');
  const deposit = gM('rentedPropDeposit');
  const rentDueDay = Number(gV('rentedPropDueDay') || 1);
  const splitRent = gC('rentedPropSplit');
  const peopleCount = splitRent ? Number(gV('rentedPropPeopleCount') || 2) : 1;
  const tenancyStart = gV('rentedPropStart'), tenancyEnd = gV('rentedPropEnd'), hasTenancyEnd = gC('rentedPropHasEnd');
  if (!(monthlyRent > 0)) { window.setFormFieldError?.('rentedPropRent', 'Enter a valid monthly rent.'); toast('Please enter a valid monthly rent.'); return; }
  if (!isValidRentalDeposit(deposit)) { window.setFormFieldError?.('rentedPropDeposit', 'Deposit cannot be negative.'); toast('Enter a non-negative deposit amount.'); return; }
  if (!Number.isInteger(rentDueDay) || rentDueDay < 1 || rentDueDay > 31) { window.setFormFieldError?.('rentedPropDueDay', 'Enter a day from 1 to 31.'); toast('Rent due day must be between 1 and 31.'); return; }
  if (splitRent && (!Number.isInteger(peopleCount) || peopleCount < 2 || peopleCount > 20)) { toast('Enter between 2 and 20 people to split the rent.'); return; }
  if (!isValidTenancyPeriod(tenancyStart, tenancyEnd, hasTenancyEnd)) { toast('Enter a valid tenancy end date that is not before the start date.'); return; }

  const rentedProp = {
    id: `rented-property-${Date.now()}`,
    person: Number(gV('rentedPropPerson') || currentPropPersonIdx || 0),
    nickname: gV('rentedPropNickname'),
    monthlyRent,
    splitRent,
    peopleCount,
    landlordName: gV('rentedPropLandlord'),
    landlordContact: gV('rentedPropLandlordContact'),
    tenancyStart,
    tenancyEnd,
    hasTenancyEnd,
    deposit,
    depositScheme: gV('rentedPropDepositScheme'),
    rentDueDay: Math.min(31, Math.max(1, Number(gV('rentedPropDueDay') || 1))),
    notes: gV('rentedPropNotes'),
    rentHistory: [{ date: gV('rentedPropStart') || new Date().toISOString().slice(0,10), amount: monthlyRent }]
  };

  rentedProp.rentDueDay = rentDueDay;
  rentedProp.depositScheme = gV('rentedPropDepositScheme');
  S.rentedProperties.push(rentedProp);
  save();
  addRentedPropertyFormOpen = false;
  toast('Rental property added ✓');
  renderProperties();
}

function snapshotBillPropertyReferences(type) {
  const bills = [...(S.bills || [])];
  const pendingDelete = typeof window !== 'undefined' ? window._lastDeletedBill?.item : null;
  if (pendingDelete && !bills.includes(pendingDelete)) bills.push(pendingDelete);
  return bills.filter(bill => (bill.propertyLinkType || 'owned') === type)
    .map(bill => ({ bill, propertyIdx: bill.propertyIdx, propertyLinkType: bill.propertyLinkType }));
}

function remapBillPropertyReferences(type, action, index, snapshot = []) {
  if (action === 'delete') {
    const bills = [...(S.bills || [])];
    const pendingDelete = typeof window !== 'undefined' ? window._lastDeletedBill?.item : null;
    if (pendingDelete && !bills.includes(pendingDelete)) bills.push(pendingDelete);
    bills.forEach(bill => {
      if ((bill.propertyLinkType || 'owned') !== type || !Number.isInteger(Number(bill.propertyIdx))) return;
      const current = Number(bill.propertyIdx);
      if (current === index) {
        bill.propertyIdx = null;
        bill.propertyLinkType = null;
      } else if (current > index) {
        bill.propertyIdx = current - 1;
      }
    });
  } else if (action === 'restore') {
    snapshot.forEach(item => {
      const pendingDelete = typeof window !== 'undefined' ? window._lastDeletedBill?.item : null;
      if (!(S.bills || []).includes(item.bill) && pendingDelete !== item.bill) return;
      item.bill.propertyIdx = item.propertyIdx;
      if (item.propertyLinkType === undefined) delete item.bill.propertyLinkType;
      else item.bill.propertyLinkType = item.propertyLinkType;
    });
  }
}

function deleteRentedProperty(i) {
  if (!confirm('Delete this rental property?')) return;
  if (!Number.isInteger(i) || i < 0 || i >= (S.rentedProperties || []).length) return;
  S.rentedProperties.splice(i, 1);
  remapBillPropertyReferences('rented', 'delete', i);
  save();
  renderProperties();
  toast('Deleted');
}

function openEditRentedProperty(idx) {
  const rental = (S.rentedProperties || [])[idx];
  const card = document.getElementById(`rentedPropCard_${idx}`);
  if (!rental || !card) return;
  const esc = value => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  card.innerHTML = `
    <div class="rented-home-edit-head"><div><span class="rented-home-kicker">EDIT TENANCY</span><strong>${esc(rental.nickname || rental.address || 'Rental property')}</strong></div></div>
    <div class="rented-home-form-grid">
      <label class="rented-form-field">Property name / address<input class="form-input" id="editRentNickname" value="${esc(rental.nickname || rental.address)}"></label>
      <label class="rented-form-field">Monthly rent (£)<input class="form-input" id="editRentAmount" type="number" required aria-required="true" min="0" step="0.01" value="${Number(rental.monthlyRent || 0)}" oninput="updateRentedPropSplitPreview('editRent')"></label>
      <div class="rented-split-control rented-form-wide">
        <label class="rented-split-toggle"><input type="checkbox" id="editRentSplit" ${rental.splitRent ? 'checked' : ''} onchange="toggleRentedPropSplit('editRent')"><span><strong>Split rent between people</strong><small>Show an equal share per person</small></span></label>
        <div class="rented-split-count" id="editRentSplitCountWrap" ${rental.splitRent ? '' : 'hidden'}><label class="rented-form-field">Number of people<input class="form-input" id="editRentPeopleCount" type="number" min="2" max="20" step="1" value="${Math.max(2,Number(rental.peopleCount || 2))}" oninput="updateRentedPropSplitPreview('editRent')"></label><span class="rented-split-hint" id="editRentSplitPreview">${fmt(Number(rental.monthlyRent || 0) / Math.max(2,Number(rental.peopleCount || 2)))} per person each month</span></div>
      </div>
      <label class="rented-form-field">Rent due day<input class="form-input" id="editRentDueDay" type="number" required aria-required="true" min="1" max="31" value="${Math.min(31,Math.max(1,Number(rental.rentDueDay || 1)))}"></label>
      <label class="rented-form-field">Landlord name<input class="form-input" id="editRentLandlord" value="${esc(rental.landlordName)}"></label>
      <label class="rented-form-field">Landlord contact<input class="form-input" id="editRentContact" value="${esc(rental.landlordContact)}"></label>
      <label class="rented-form-field">Tenancy start date<input class="form-input" id="editRentStart" type="date" value="${esc(rental.tenancyStart)}"></label>
      <label class="rented-form-field rented-form-check"><input type="checkbox" id="editRentHasEnd" ${rental.hasTenancyEnd ? 'checked' : ''}> Has an end date</label>
      <label class="rented-form-field">Tenancy end date<input class="form-input" id="editRentEnd" type="date" value="${esc(rental.tenancyEnd)}"></label>
      <label class="rented-form-field">Deposit amount (£)<input class="form-input" id="editRentDeposit" type="number" min="0" step="0.01" value="${Number(rental.deposit || 0)}"></label>
      <label class="rented-form-field">Deposit protection scheme / reference<input class="form-input" id="editRentDepositScheme" value="${esc(rental.depositScheme)}"></label>
      <label class="rented-form-field rented-form-wide">Notes<textarea class="form-input" id="editRentNotes" rows="3">${esc(rental.notes)}</textarea></label>
    </div>
    <div class="rented-home-edit-actions"><button type="button" class="btn btn-secondary" onclick="renderProperties()">Cancel</button><button type="button" class="btn btn-primary" onclick="saveRentedPropertyEdit(${idx})">Save changes</button></div>
  `;
}

function saveRentedPropertyEdit(idx) {
  const rental = (S.rentedProperties || [])[idx];
  if (!rental) return;
  const get = id => (document.getElementById(id)?.value || '').trim();
  const amount = parseMoney(get('editRentAmount'));
  const deposit = parseMoney(get('editRentDeposit')) || 0;
  const dueDay = Number(get('editRentDueDay'));
  if (!(amount > 0)) { window.setFormFieldError?.('editRentAmount', 'Enter a valid monthly rent.'); toast('Enter a valid monthly rent.'); return; }
  if (!isValidRentalDeposit(deposit)) { window.setFormFieldError?.('editRentDeposit', 'Deposit cannot be negative.'); toast('Enter a non-negative deposit amount.'); return; }
  if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) { window.setFormFieldError?.('editRentDueDay', 'Enter a day from 1 to 31.'); toast('Rent due day must be between 1 and 31.'); return; }
  const splitRent = !!document.getElementById('editRentSplit')?.checked;
  const peopleCount = splitRent ? Number(get('editRentPeopleCount') || 2) : 1;
  const tenancyStart = get('editRentStart'), tenancyEnd = get('editRentEnd'), hasTenancyEnd = !!document.getElementById('editRentHasEnd')?.checked;
  if (splitRent && (!Number.isInteger(peopleCount) || peopleCount < 2 || peopleCount > 20)) { toast('Enter between 2 and 20 people to split the rent.'); return; }
  if (!isValidTenancyPeriod(tenancyStart, tenancyEnd, hasTenancyEnd)) { toast('Enter a valid tenancy end date that is not before the start date.'); return; }
  const effectiveDate = new Date().toISOString().slice(0,10);
  rental.rentHistory = Array.isArray(rental.rentHistory) ? rental.rentHistory : [];
  const previousRent = Number(rental.monthlyRent || 0);
  if (previousRent !== amount) rental.rentHistory.push({ date: effectiveDate, amount });
  else if (!rental.rentHistory.length) rental.rentHistory.push({ date: effectiveDate, amount });
  rental.monthlyRent = amount;
  rental.splitRent = splitRent;
  rental.peopleCount = peopleCount;
  rental.nickname = get('editRentNickname');
  rental.landlordName = get('editRentLandlord');
  rental.landlordContact = get('editRentContact');
  rental.tenancyStart = tenancyStart;
  rental.hasTenancyEnd = hasTenancyEnd;
  rental.tenancyEnd = tenancyEnd;
  rental.rentDueDay = dueDay;
  rental.deposit = deposit;
  rental.depositScheme = get('editRentDepositScheme');
  rental.notes = get('editRentNotes');
  rental.rentHistory.sort((a,b) => String(a.date || '').localeCompare(String(b.date || '')));
  save();
  renderProperties();
  toast('Rental details updated ✓');
}

// ─── Inline edit form ─────────────────────────────────────────────
// Uses the same form-input / form-label classes as the add form so
// the editing state matches the card's established visual language.

function openEditProperty(globalIdx) {
  editingPropertyIdx = globalIdx;
  const cardEl = document.getElementById(`propCard_${globalIdx}`);
  if (!cardEl) return;

  const p = S.properties[globalIdx];
  const mon = v => (v && v > 0) ? v.toLocaleString('en-GB') : '';

  const propTypeSel = PROPERTY_TYPES.map(t =>
    `<option value="${t.value}" ${p.type === t.value ? 'selected' : ''}>${t.label}</option>`).join('');
  const mortTypeSel = MORTGAGE_TYPES.map(t =>
    `<option value="${t.value}" ${p.mortgageType === t.value ? 'selected' : ''}>${t.label}</option>`).join('');
  const tenureSel = TENURE_TYPES.map(t =>
    `<option value="${t.value}" ${p.tenure === t.value ? 'selected' : ''}>${t.label}</option>`).join('');

  cardEl.innerHTML = `

    <!-- Three-column edit grid — matches add-form layout -->
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:20px;">

      <!-- Col 1: Identity & purchase -->
      <div>
        <div class="section-label" style="margin-top:0;margin-bottom:10px;">Property details</div>

        <label class="form-label">Nickname / label</label>
        <input class="form-input" id="ep-nickname" value="${escHtml(p.nickname || '')}" placeholder="e.g. Main Home">

        <label class="form-label" style="margin-top:10px;">Full address</label>
        <input class="form-input" id="ep-address" value="${escHtml(p.address || '')}" placeholder="e.g. 12 Oak Lane, Leeds">

        <label class="form-label" style="margin-top:10px;">Property type</label>
        <select class="form-input" id="ep-type">${propTypeSel}</select>

        <label class="form-label" style="margin-top:10px;">Tenure</label>
        <select class="form-input" id="ep-tenure"
          onchange="toggleInlineEditLeaseFields(${globalIdx})">${tenureSel}</select>

        <div id="ep-leaseFields-${globalIdx}" style="display:${p.tenure === 'leasehold' ? '' : 'none'}">
          <label class="form-label" style="margin-top:10px;">Lease years remaining</label>
          <input class="form-input" id="ep-leaseyears" type="number" value="${p.leaseYears || ''}" placeholder="e.g. 85">
          <label class="form-label" style="margin-top:10px;">Service charge /yr (£)</label>
          <input class="form-input" id="ep-servicecharge" value="${mon(p.serviceCharge)}" placeholder="£ e.g. 2,400">
          <label class="form-label" style="margin-top:10px;">Ground rent /yr (£)</label>
          <input class="form-input" id="ep-groundrent" value="${mon(p.groundRent)}" placeholder="£ e.g. 250">
        </div>

        <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border);">
          <div class="section-label" style="margin-top:0;margin-bottom:10px;">Purchase</div>
          <label class="form-label">Purchase price (£)</label>
          <input class="form-input" id="ep-purchase" value="${mon(p.purchasePrice)}" placeholder="£ e.g. 350,000">
          <label class="form-label" style="margin-top:10px;">Deposit paid (£)</label>
          <input class="form-input" id="ep-deposit" value="${mon(p.depositAmount)}" placeholder="£ e.g. 35,000">
          <label class="form-label" style="margin-top:10px;">Purchase date</label>
          <input class="form-input" id="ep-purchasedate" type="date" value="${p.purchaseDate || ''}">
          <label class="form-label" style="margin-top:10px;">Current est. value (£)</label>
          <input class="form-input" id="ep-estvalue" value="${mon(p.estValue)}" placeholder="£ e.g. 420,000">
          <label class="form-label" style="margin-top:10px;display:flex;align-items:center;gap:8px;cursor:pointer;">
            <input type="checkbox" id="ep-sdlt-override-enabled" ${p.sdltOverrideEnabled ? 'checked' : ''} onchange="toggleEditSdltOverride(${globalIdx})">
            Manual stamp duty
          </label>
          <div id="ep-sdlt-override-wrap-${globalIdx}" style="display:${p.sdltOverrideEnabled ? '' : 'none'};">
            <input class="form-input" id="ep-sdlt-override" value="${mon(p.sdltOverride)}" placeholder="e.g. 0">
          </div>
        </div>
      </div>

      <!-- Col 2: Mortgage -->
      <div>
        <div class="section-label" style="margin-top:0;margin-bottom:10px;">Mortgage</div>

        <label class="form-label">Mortgage type</label>
        <select class="form-input" id="ep-morttype"
          onchange="toggleInlineEditMortgageFields(${globalIdx})">${mortTypeSel}</select>

        <div id="ep-mortFields-${globalIdx}" style="display:${p.mortgageType === 'none' ? 'none' : ''}">
          <label class="form-label" style="margin-top:10px;">Lender</label>
          <input class="form-input" id="ep-lender" value="${escHtml(p.mortgageLender || '')}" placeholder="e.g. Nationwide">

          <label class="form-label" style="margin-top:10px;">Outstanding balance (£)</label>
          <input class="form-input" id="ep-balance" value="${mon(p.mortgageBalance)}" placeholder="£ e.g. 210,000">

          <label class="form-label" style="margin-top:10px;">Interest rate (%)</label>
          <input class="form-input" id="ep-rate" type="number" step="0.01"
            value="${p.mortgageRate || ''}" placeholder="% e.g. 4.29">

          <label class="form-label" style="margin-top:10px;">Monthly payment (£)</label>
          <input class="form-input" id="ep-monthly" value="${mon(p.mortgageMonthly)}" placeholder="£ e.g. 1,150">

          <label class="form-label" style="margin-top:10px;">Deal / fix end date</label>
          <input class="form-input" id="ep-mortend" type="date" value="${p.mortgageEndDate || ''}">

          <label class="form-label" style="margin-top:10px;">
            Account number
            <span style="color:var(--muted);font-variation-settings:'wght' 400;"> — optional</span>
          </label>
          <input class="form-input" id="ep-mortaccno" value="${escHtml(p.mortgageAccountNo || '')}" placeholder="HSBC123456">
        </div>
      </div>

      <!-- Col 3: Rental & notes -->
      <div>
        <div class="section-label" style="margin-top:0;margin-bottom:10px;">Rental income</div>
        <label class="form-label" style="display:flex;align-items:center;gap:8px;cursor:pointer;">
          <input type="checkbox" id="ep-rented" ${p.isRented ? 'checked' : ''}
            onchange="toggleInlineEditRentalFields(${globalIdx})">
          Currently rented out
        </label>

        <div id="ep-rentalFields-${globalIdx}" style="display:${p.isRented ? '' : 'none'}">
          <label class="form-label" style="margin-top:10px;">Monthly rent received (£)</label>
          <input class="form-input" id="ep-rental" value="${mon(p.rentalMonthly)}" placeholder="£ e.g. 1,400">
          <label class="form-label" style="margin-top:10px;">Tenancy start</label>
          <input class="form-input" id="ep-tenancystart" type="date" value="${p.tenancyStart || ''}">
          <label class="form-label" style="margin-top:10px; display:flex; align-items:center; gap:8px; cursor:pointer;">
            <input type="checkbox" id="ep-hastenancyend" ${p.hasTenancyEnd ? 'checked' : ''} onchange="toggleEditTenancyEnd(${globalIdx})">
            ADD TENANCY END DATE
          </label>
          <div id="ep-tenancyenddate-${globalIdx}" style="display:${p.hasTenancyEnd ? '' : 'none'}">
            <label class="form-label" style="margin-top:10px;">Tenancy end</label>
            <input class="form-input" id="ep-tenancyend" type="date" value="${p.tenancyEnd || ''}">
          </div>
          <label class="form-label" style="margin-top:10px;">Agent fees</label>
          <div style="display:flex;gap:8px;align-items:center;">
            <select class="form-input" id="ep-agentfeestype" onchange="toggleEditAgentFeesType(${globalIdx})" style="width:80px;">
              <option value="percent" ${p.agentFeesType === 'percent' ? 'selected' : ''}>%</option>
              <option value="fixed" ${p.agentFeesType === 'fixed' ? 'selected' : ''}>£</option>
            </select>
            <input class="form-input" id="ep-agentfees" type="number" step="0.01"
              value="${p.agentFeesPct || ''}" placeholder="${p.agentFeesType === 'percent' ? '% e.g. 10' : '£ e.g. 150'}" style="flex:1;">
          </div>
          <label class="form-label" style="margin-top:10px;">Tenant names</label>
          <input class="form-input" id="ep-tenantnames" value="${escHtml(p.tenantNames || '')}" placeholder="e.g. John Smith, Jane Doe">
          <label class="form-label" style="margin-top:10px;">Tenant since</label>
          <input class="form-input" id="ep-tenantsince" type="date" value="${p.tenantSince || ''}" placeholder="When did they move in?">
        </div>

        <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border);">
          <div class="section-label" style="margin-top:0;margin-bottom:8px;">Notes</div>
          <textarea class="form-input" id="ep-notes" rows="4"
            style="resize:vertical;min-height:80px;"
            placeholder="Any notes about this property…">${escHtml(p.notes || '')}</textarea>
        </div>

        <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border);">
          <div class="section-label" style="margin-top:0;margin-bottom:8px;">Moving process</div>
          <label class="form-label">Perspective</label>
          <select class="form-input" id="ep-moving-perspective" style="margin-bottom:8px;">
            <option value="buying" ${p.movingProcess?.perspective === 'buying' ? 'selected' : ''}>Buying</option>
            <option value="selling" ${p.movingProcess?.perspective === 'selling' ? 'selected' : ''}>Selling</option>
          </select>
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;margin-bottom:8px;">
            <input type="checkbox" id="ep-moving-enabled" ${(p.movingProcess && p.movingProcess.enabled) ? 'checked' : ''}
              onchange="toggleEditMovingEnabled(${globalIdx})">
            <span style="font-size:12px;color:var(--muted2);">Enable moving process tracker</span>
          </label>
          <div id="ep-moving-steps-${globalIdx}" style="display:${(p.movingProcess && p.movingProcess.enabled) ? 'block' : 'none'};margin-top:8px;">
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${MOVING_STEPS.map(step => {
    const isComplete = p.movingProcess && p.movingProcess[step.key];
    return `
                  <label style="display:flex;align-items:center;gap:6px;font-size:11px;color:var(--muted2);cursor:pointer;">
                    <input type="checkbox" id="ep-moving-${step.key}" ${isComplete ? 'checked' : ''}
                      onchange="toggleEditMovingStep(${globalIdx}, '${step.key}')">
                    ${step.label}
                  </label>
                `;
  }).join('')}
            </div>
            <label class="form-label" style="margin-top:10px;">Moving notes</label>
            <textarea class="form-input" id="ep-moving-notes" rows="2"
              style="resize:vertical;min-height:50px;"
              placeholder="Any notes about the moving process…">${escHtml(p.movingProcess?.notes || '')}</textarea>
          </div>
        </div>

        <div style="display:flex;gap:8px;margin-top:16px;">
          <button class="icon-btn" onclick="cancelEditProperty(${globalIdx})"
            style="flex:1;font-size:12px;padding:6px 0;width:auto;border-radius:var(--radius-sm);">
            Cancel
          </button>
          <button class="icon-btn edit" onclick="saveEditProperty(${globalIdx})"
            style="flex:2;font-size:13px;padding:9px 0;width:auto;border-radius:var(--radius-sm);
                   background:var(--green);color:#fff;border-color:var(--green);">
            ✓ Save changes
          </button>
        </div>
      </div>

    </div>
  `;
}

// ── Inline-edit toggle helpers ────────────────────────────────────

function toggleInlineEditMortgageFields(i) {
  const f = document.getElementById(`ep-mortFields-${i}`);
  if (f) f.style.display = document.getElementById('ep-morttype')?.value === 'none' ? 'none' : '';
}
function toggleInlineEditRentalFields(i) {
  const f = document.getElementById(`ep-rentalFields-${i}`);
  if (f) f.style.display = document.getElementById('ep-rented')?.checked ? '' : 'none';
}
function toggleInlineEditLeaseFields(i) {
  const f = document.getElementById(`ep-leaseFields-${i}`);
  if (f) f.style.display = document.getElementById('ep-tenure')?.value === 'leasehold' ? '' : 'none';
}

function toggleEditMovingStep(globalIdx, stepKey) {
  // This is just for UI toggle during edit, actual save happens in saveEditProperty
}
function toggleEditTenancyEnd(globalIdx) {
  const hasEnd = document.getElementById(`ep-hastenancyend`)?.checked;
  const wrapper = document.getElementById(`ep-tenancyenddate-${globalIdx}`);
  if (wrapper) wrapper.style.display = hasEnd ? '' : 'none';
}
function toggleEditAgentFeesType(globalIdx) {
  const type = document.getElementById(`ep-agentfeestype`)?.value;
  const input = document.getElementById(`ep-agentfees`);
  if (input) {
    input.placeholder = type === 'percent' ? '% e.g. 10' : '£ e.g. 150';
    input.step = type === 'percent' ? '0.1' : '0.01';
  }
}

function toggleEditSdltOverride(globalIdx) {
  const enabled = document.getElementById('ep-sdlt-override-enabled')?.checked;
  const wrapper = document.getElementById(`ep-sdlt-override-wrap-${globalIdx}`);
  if (wrapper) wrapper.style.display = enabled ? '' : 'none';
}

function toggleEditPropEstValue(i) {
  const display = document.querySelector(`#propEstValueInput${i}`).style.display;
  if (display === 'none') {
    document.querySelector(`#propEstValueInput${i}`).style.display = 'flex';
    document.querySelector(`#propEstValue${i}`).focus();
    document.querySelector(`#propEstValue${i}`).select();
  } else {
    document.querySelector(`#propEstValueInput${i}`).style.display = 'none';
  }
}

function savePropEstValue(i) {
  const input = document.getElementById(`propEstValue${i}`);
  const newValue = parseMoney(input.value) || 0;
  if (newValue !== S.properties[i].estValue) {
    recordPropertyValue(S.properties[i], newValue);
    S.properties[i].estValue = newValue;
    save();
    toast('Est. value updated');
  }
  toggleEditPropEstValue(i);
  renderProperties();
}

function toggleEditPropPurchasePrice(i) {
  const display = document.querySelector(`#propPurchasePriceInput${i}`).style.display;
  if (display === 'none') {
    document.querySelector(`#propPurchasePriceInput${i}`).style.display = 'flex';
    document.querySelector(`#propPurchasePrice${i}`).focus();
    document.querySelector(`#propPurchasePrice${i}`).select();
  } else {
    document.querySelector(`#propPurchasePriceInput${i}`).style.display = 'none';
  }
}

function savePropPurchasePrice(i) {
  const input = document.getElementById(`propPurchasePrice${i}`);
  const newValue = parseMoney(input.value) || 0;
  if (newValue !== S.properties[i].purchasePrice) {
    S.properties[i].purchasePrice = newValue;
    save();
    toast('Purchase price updated');
  }
  toggleEditPropPurchasePrice(i);
  renderProperties();
}

// ── Cancel inline edit ────────────────────────────────────────────

function cancelEditProperty(globalIdx) {
  editingPropertyIdx = null;
  const prop = S.properties[globalIdx];
  const cardEl = document.getElementById(`propCard_${globalIdx}`);
  if (!cardEl) { renderProperties(); return; }
  cardEl.outerHTML = renderPropertyCard(prop, globalIdx);
  setTimeout(() => {
    if (!prop.isRented) drawEquityChart(globalIdx, calcPropertyMetrics(prop));
    drawPropertyValueHistoryChart(globalIdx, prop);
  }, 60);
}

// ── Save inline edit ──────────────────────────────────────────────

function saveEditProperty(globalIdx) {
  if (globalIdx === null || globalIdx === undefined) return;
  const p = S.properties[globalIdx];
  if (!p) return;
  const previousMortgage = {
    lender: p.mortgageLender || '',
    type: p.mortgageType || '',
    balance: Number(p.mortgageBalance || 0),
    rate: Number(p.mortgageRate || 0),
    monthly: Number(p.mortgageMonthly || 0),
    endDate: p.mortgageEndDate || '',
  };
  const gV = id => (document.getElementById(id)?.value || '').trim();
  const gM = id => parseMoney(document.getElementById(id)?.value) || 0;
  const gF = id => parseFloat(document.getElementById(id)?.value) || 0;
  const gC = id => document.getElementById(id)?.checked || false;
  const mortgageType = gV('ep-morttype');
  const financials = {
    purchasePrice: gM('ep-purchase') || p.purchasePrice,
    estValue: gM('ep-estvalue') || p.estValue,
    depositAmount: gM('ep-deposit'),
    mortgageBalance: mortgageType === 'none' ? 0 : gM('ep-balance'),
    mortgageRate: mortgageType === 'none' ? 0 : gF('ep-rate'),
    mortgageMonthly: mortgageType === 'none' ? 0 : gM('ep-monthly'),
    serviceCharge: gM('ep-servicecharge'),
    groundRent: gM('ep-groundrent'),
    rentalMonthly: gM('ep-rental'),
    leaseYears: gF('ep-leaseyears'),
    agentFeesPct: gF('ep-agentfees'),
    agentFeesType: gV('ep-agentfeestype') || 'percent',
    isRented: gC('ep-rented')
  };
  if (!isValidPropertyFinancials(financials)) { toast('Check property values, deposit, mortgage terms and recurring costs. Amounts must be non-negative, deposit cannot exceed purchase price, and rental income must be positive for a rented property.'); return; }
  if (![gV('ep-purchasedate'), gV('ep-mortend'), gV('ep-tenancystart'), gV('ep-tenancyend'), gV('ep-tenantsince')].every(isValidPropertyDate) || !isValidTenancyPeriod(gV('ep-tenancystart'), gV('ep-tenancyend'), gC('ep-hastenancyend'))) { toast('Enter valid property, mortgage and tenancy dates.'); return; }

  p.nickname = gV('ep-nickname');
  p.address = gV('ep-address');
  p.type = gV('ep-type');
  p.tenure = gV('ep-tenure');
  p.purchasePrice = financials.purchasePrice;
  p.depositAmount = financials.depositAmount;
  p.purchaseDate = gV('ep-purchasedate');
  const nextEstValue = financials.estValue;
  if (Number(nextEstValue) !== Number(p.estValue || 0)) recordPropertyValue(p, nextEstValue);
  p.estValue = nextEstValue;
  p.sdltOverrideEnabled = gC('ep-sdlt-override-enabled');
  p.sdltOverride = p.sdltOverrideEnabled ? gM('ep-sdlt-override') : null;
  p.mortgageType = mortgageType;
  if (p.mortgageType === 'none') {
    p.mortgageLender = '';
    p.mortgageBalance = 0;
    p.mortgageRate = 0;
    p.mortgageMonthly = 0;
    p.mortgageEndDate = '';
    p.mortgageAccountNo = '';
  } else {
    p.mortgageLender = gV('ep-lender');
    p.mortgageBalance = financials.mortgageBalance;
    p.mortgageRate = financials.mortgageRate;
    p.mortgageMonthly = financials.mortgageMonthly;
    p.mortgageEndDate = gV('ep-mortend');
    p.mortgageAccountNo = gV('ep-mortaccno');
  }
  p.leaseYears = financials.leaseYears || null;
  p.serviceCharge = financials.serviceCharge || null;
  p.groundRent = financials.groundRent || null;
  p.isRented = financials.isRented;
  p.rentalMonthly = financials.rentalMonthly;
  p.tenancyStart = gV('ep-tenancystart');
  p.tenancyEnd = gV('ep-tenancyend');
  p.hasTenancyEnd = gC('ep-hastenancyend');
  p.agentFeesPct = financials.agentFeesPct || null;
  p.agentFeesType = financials.agentFeesType;
  p.tenantNames = gV('ep-tenantnames');
  p.tenantSince = gV('ep-tenantsince');
  p.notes = gV('ep-notes');
  syncPropertyLedgers(p, previousMortgage);

  // Moving process
  const movingEnabled = document.getElementById(`ep-moving-enabled`)?.checked || false;
  if (movingEnabled) {
    if (!p.movingProcess) p.movingProcess = { enabled: true };
    p.movingProcess.enabled = true;
    p.movingProcess.perspective = gV('ep-moving-perspective') || 'buying';
    MOVING_STEPS.forEach(step => {
      p.movingProcess[step.key] = document.getElementById(`ep-moving-${step.key}`)?.checked || false;
    });
    p.movingProcess.notes = document.getElementById(`ep-moving-notes`)?.value || '';
  } else {
    p.movingProcess = { enabled: false };
  }

  save();
  editingPropertyIdx = null;

  const cardEl = document.getElementById(`propCard_${globalIdx}`);
  if (cardEl) {
    cardEl.outerHTML = renderPropertyCard(p, globalIdx);
    if (!p.isRented) setTimeout(() => drawEquityChart(globalIdx, calcPropertyMetrics(p)), 60);
  }
  renderProperties();
  toast('Property updated ✓');
}

function syncPropertyTenantTimeline(prop, effectiveDate = new Date().toISOString().slice(0, 10)) {
  if (!Array.isArray(prop.tenantTimeline)) prop.tenantTimeline = [];
  const timeline = prop.tenantTimeline;
  const latest = timeline[timeline.length - 1];
  const hasCurrentTenancy = !!(prop.isRented && (prop.tenantNames || prop.tenancyStart || prop.rentalMonthly));
  const closeDate = start => start && start > effectiveDate ? start : effectiveDate;

  if (!hasCurrentTenancy) {
    if (latest && !latest.end) latest.end = closeDate(latest.start);
    return;
  }

  const entry = {
    tenantNames: prop.tenantNames || 'Current tenant',
    rent: Number(prop.rentalMonthly || 0),
    start: prop.tenancyStart || prop.tenantSince || '',
    end: prop.hasTenancyEnd ? (prop.tenancyEnd || '') : '',
  };
  if (!latest) {
    timeline.push(entry);
  } else {
    const sameTenancy = !latest.end &&
      String(latest.tenantNames || '') === String(entry.tenantNames) &&
      String(latest.start || '') === String(entry.start || '');
    if (sameTenancy) {
      latest.rent = entry.rent;
      latest.end = entry.end;
    } else {
      if (!latest.end) {
        const proposedEnd = entry.start && (!latest.start || entry.start >= latest.start) ? entry.start : effectiveDate;
        latest.end = closeDate(proposedEnd);
      }
      timeline.push(entry);
    }
  }
  prop.tenantTimeline = timeline.slice(-20);
}

function syncPropertyLedgers(prop, previousMortgage) {
  if (!Array.isArray(prop.mortgageLedger)) prop.mortgageLedger = [];
  const currentMortgage = {
    lender: prop.mortgageLender || '',
    type: prop.mortgageType || '',
    balance: Number(prop.mortgageBalance || 0),
    rate: Number(prop.mortgageRate || 0),
    monthly: Number(prop.mortgageMonthly || 0),
    endDate: prop.mortgageEndDate || '',
  };
  const changed = Object.keys(currentMortgage).some(key => String(currentMortgage[key]) !== String(previousMortgage[key]));
  if (changed) {
    const snapshot = currentMortgage.type === 'none'
      ? { ...previousMortgage, type: 'none', balance: 0, monthly: 0, endDate: '' }
      : currentMortgage;
    prop.mortgageLedger.push({ date: new Date().toISOString().split('T')[0], ...snapshot });
    prop.mortgageLedger = prop.mortgageLedger.slice(-24);
  }

  syncPropertyTenantTimeline(prop);
}

// ─── Add property form (collapsible card) ─────────────────────────

function renderAddPropertyFormHTML(personIdx) {
  const propTypeOptions = PROPERTY_TYPES.map(t =>
    `<option value="${t.value}">${t.label}</option>`).join('');
  const mortTypeOptions = MORTGAGE_TYPES.map(t =>
    `<option value="${t.value}">${t.label}</option>`).join('');
  const tenureOptions = TENURE_TYPES.map(t =>
    `<option value="${t.value}">${t.label}</option>`).join('');
  const personOptions = (S.settings.personNames || []).map((n, i) =>
    `<option value="${i}" ${i === personIdx ? 'selected' : ''}>${escHtml(n)}</option>`).join('');
  const multiPerson = (S.settings.personNames || []).length > 1;

  return `
    <div class="card" id="addPropertyCard"
      style="margin-bottom:18px;border-style:dashed;border-color:var(--border);">
      <!-- Form body -->
      <div id="addPropertyFormBody" style="display:${addPropertyFormOpen ? '' : 'none'};padding-top:4px;">
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:20px;margin-bottom:4px;">

          <!-- Col 1: Identity & purchase -->
          <div>
            <div class="section-label" style="margin-top:0;margin-bottom:10px;">Property details</div>

            ${multiPerson ? `
            <label class="form-label">Owner</label>
            <select class="form-input" id="propPerson">${personOptions}</select>` :
      `<input type="hidden" id="propPerson" value="${personIdx}">`}

            <label class="form-label" style="margin-top:10px;">Nickname / label</label>
            <input class="form-input" id="propNickname" placeholder="e.g. Main Home, The Cottage">

            <label class="form-label" style="margin-top:10px;">Full address</label>
            <input class="form-input" id="propAddress" placeholder="e.g. 12 Oak Lane, Leeds, LS1 1AA">

            <label class="form-label" style="margin-top:10px;">Property type</label>
            <select class="form-input" id="propType">${propTypeOptions}</select>

            <label class="form-label" style="margin-top:10px;">Tenure</label>
            <select class="form-input" id="propTenure"
              onchange="togglePropLeaseFields()">${tenureOptions}</select>

            <div id="propLeaseFields" style="display:none;">
              <label class="form-label" style="margin-top:10px;">Lease years remaining</label>
              <input class="form-input" id="propLeaseYears" type="number" placeholder="e.g. 85">
              <label class="form-label" style="margin-top:10px;">Service charge /yr (£)</label>
              <input class="form-input" id="propServiceCharge" placeholder="e.g. 2,400" onfocus="addCurrencyPrefix(this)" onblur="removeCurrencyPrefix(this)">
              <label class="form-label" style="margin-top:10px;">Ground rent /yr (£)</label>
              <input class="form-input" id="propGroundRent" placeholder="e.g. 250" onfocus="addCurrencyPrefix(this)" onblur="removeCurrencyPrefix(this)">
            </div>

            <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border);">
              <div class="section-label" style="margin-top:0;margin-bottom:10px;">Purchase</div>
              <label class="form-label">Purchase price (£)</label>
              <input class="form-input" id="propPurchasePrice" placeholder="e.g. 350,000" onfocus="addCurrencyPrefix(this)" onblur="removeCurrencyPrefix(this)">
              <label class="form-label" style="margin-top:10px;">Deposit paid (£)</label>
              <input class="form-input" id="propDeposit" placeholder="e.g. 35,000" onfocus="addCurrencyPrefix(this)" onblur="removeCurrencyPrefix(this)">
              <label class="form-label" style="margin-top:10px;">Purchase date</label>
              <input class="form-input" id="propPurchaseDate" type="date">
              <label class="form-label" style="margin-top:10px;">
                Current est. value (£)
                <span style="color:var(--muted);font-variation-settings:'wght' 400;"> — optional</span>
              </label>
              <input class="form-input" id="propEstValue" placeholder="defaults to purchase price" onfocus="addCurrencyPrefix(this)" onblur="removeCurrencyPrefix(this)">
            </div>
          </div>

          <!-- Col 2: Mortgage -->
          <div>
            <div class="section-label" style="margin-top:0;margin-bottom:10px;">Mortgage</div>
            <label class="form-label">Mortgage type</label>
            <select class="form-input" id="propMortgageType"
              onchange="togglePropMortgageFields()">${mortTypeOptions}</select>

            <div id="propMortgageFields">
              <label class="form-label" style="margin-top:10px;">Lender</label>
              <input class="form-input" id="propMortgageLender" placeholder="e.g. Nationwide">

              <label class="form-label" style="margin-top:10px;">Outstanding balance (£)</label>
              <input class="form-input" id="propMortgageBalance" placeholder="e.g. 210,000" onfocus="addCurrencyPrefix(this)" onblur="removeCurrencyPrefix(this)">

              <label class="form-label" style="margin-top:10px;">Interest rate (%)</label>
              <input class="form-input" id="propMortgageRate" type="number" step="0.01" placeholder="e.g. 4.29" onfocus="addPercentSuffix(this)" onblur="removePercentSuffix(this)">

              <label class="form-label" style="margin-top:10px;">Monthly payment (£)</label>
              <div style="display:flex;gap:6px;align-items:stretch;">
                <input class="form-input" id="propMortgageMonthly" placeholder="e.g. 1,150" onfocus="addCurrencyPrefix(this)" onblur="removeCurrencyPrefix(this)"
                  style="flex:1;margin:0;">
                <button class="icon-btn" onclick="calcAndFillMonthlyPayment()"
                  title="Estimate from balance, rate & end date"
                  style="flex-shrink:0;font-size:11px;padding:0 10px;width:auto;
                         border-radius:var(--radius-sm);height:auto;">
                  Calc
                </button>
              </div>

              <label class="form-label" style="margin-top:10px;">Deal / fix end date</label>
              <input class="form-input" id="propMortgageEndDate" type="date">

              <label class="form-label" style="margin-top:10px;">
                Account number
                <span style="color:var(--muted);font-variation-settings:'wght' 400;"> — optional</span>
              </label>
              <input class="form-input" id="propMortgageAccountNo" placeholder="e.g. HSBC123456">
            </div>
          </div>

          <!-- Col 3: Rental & notes -->
          <div>
            <div class="section-label" style="margin-top:0;margin-bottom:10px;">Rental income</div>
            <label class="form-label" style="display:flex;align-items:center;gap:8px;cursor:pointer;">
              <input type="checkbox" id="propIsRented" onchange="togglePropRentalFields()">
              Currently rented out
            </label>

            <div id="propRentalFields" style="display:none;">
              <label class="form-label" style="margin-top:10px;">Monthly rent received (£)</label>
              <input class="form-input" id="propRentalMonthly" placeholder="e.g. 1,400" onfocus="addCurrencyPrefix(this)" onblur="removeCurrencyPrefix(this)">
              <label class="form-label" style="margin-top:10px;">Tenancy start</label>
              <input class="form-input" id="propTenancyStart" type="date">
              <label class="form-label" style="margin-top:10px; display:flex; align-items:center; gap:8px; cursor:pointer;">
                <input type="checkbox" id="propHasTenancyEnd" onchange="togglePropTenancyEnd()">
                ADD TENANCY END DATE
              </label>
              <div id="propTenancyEndDateWrapper" style="display:none;">
                <label class="form-label" style="margin-top:10px;">Tenancy end</label>
                <input class="form-input" id="propTenancyEnd" type="date">
              </div>
              <label class="form-label" style="margin-top:10px;">Agent fees</label>
              <div style="display:flex;gap:8px;align-items:center;">
                <select class="form-input" id="propAgentFeesType" onchange="togglePropAgentFeesType()" style="width:80px;">
                  <option value="percent">%</option>
                  <option value="fixed">£</option>
                </select>
                <input class="form-input" id="propAgentFees" type="number" step="0.01" placeholder="e.g. 10" style="flex:1;" onfocus="addPercentSuffix(this)" onblur="removePercentSuffix(this)">
              </div>
              <label class="form-label" style="margin-top:10px;">Tenant names</label>
              <input class="form-input" id="propTenantNames" placeholder="e.g. John Smith, Jane Doe">
              <label class="form-label" style="margin-top:10px;">Tenant since</label>
              <input class="form-input" id="propTenantSince" type="date" placeholder="When did they move in?">
            </div>

            <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border);">
              <div class="section-label" style="margin-top:0;margin-bottom:8px;">Notes</div>
              <textarea class="form-input" id="propNotes" rows="3"
                style="resize:vertical;min-height:70px;"
                placeholder="Any notes about this property…"></textarea>
            </div>

            <div style="display:flex;gap:8px;margin-top:16px;">
              <button class="icon-btn" onclick="toggleAddPropertyForm()"
                style="font-size:12px;padding:6px 14px;width:auto;border-radius:var(--radius-sm);">
                Cancel
              </button>
              <button class="icon-btn edit" onclick="addProperty()"
                style="flex:1;font-size:13px;padding:9px 0;width:auto;border-radius:var(--radius-sm);
                       background:var(--green);color:#fff;border-color:var(--green);">
                Save property
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  `;
}

function toggleAddPropertyForm() {
  addPropertyFormOpen = !addPropertyFormOpen;
  if (addPropertyFormOpen) addRentedPropertyFormOpen = false;
  renderProperties();
}

function addCurrencyPrefix(input) {
  if (!input.value) {
    input.value = '£';
  }
}

function removeCurrencyPrefix(input) {
  if (input.value === '£') {
    input.value = '';
  }
}

function addPercentSuffix(input) {
  if (!input.value) {
    input.value = '%';
  }
}

function removePercentSuffix(input) {
  if (input.value === '%') {
    input.value = '';
  }
}

// ─── Delete ───────────────────────────────────────────────────────

function deleteProperty(i) {
  if (!confirm('Delete this property? This cannot be undone.')) return;
  if (!Number.isInteger(i) || i < 0 || i >= (S.properties || []).length) return;
  const billLinkSnapshot = snapshotBillPropertyReferences('owned');
  const deleted = S.properties.splice(i, 1)[0];
  remapBillPropertyReferences('owned', 'delete', i);
  window._lastDeletedProperty = { item: deleted, index: i, billLinkSnapshot };
  updateUndoButton('propertiesUndoBtn', window._lastDeletedProperty);
  save(); renderProperties(); toast('Deleted');
}

function undoLastPropertyDelete() {
  if (!window._lastDeletedProperty) return;
  const { item, index, billLinkSnapshot } = window._lastDeletedProperty;
  S.properties.splice(index, 0, item);
  remapBillPropertyReferences('owned', 'restore', index, billLinkSnapshot);
  window._lastDeletedProperty = null;
  updateUndoButton('propertiesUndoBtn', null);
  save(); renderProperties(); toast('Restored');
}

// ─── Add property (submit) ────────────────────────────────────────

function addProperty() {
  if (!S.properties) S.properties = [];
  const gV = id => (document.getElementById(id)?.value || '').trim();
  const gM = id => parseMoney(document.getElementById(id)?.value) || 0;
  const gF = id => parseFloat(document.getElementById(id)?.value) || 0;
  const gC = id => document.getElementById(id)?.checked || false;

  const purchasePrice = gM('propPurchasePrice');
  const estValue = gM('propEstValue') || purchasePrice;
  const mortgageType = gV('propMortgageType');
  const financials = {
    purchasePrice, estValue,
    depositAmount: gM('propDeposit'),
    mortgageBalance: mortgageType === 'none' ? 0 : gM('propMortgageBalance'),
    mortgageRate: mortgageType === 'none' ? 0 : gF('propMortgageRate'),
    mortgageMonthly: mortgageType === 'none' ? 0 : gM('propMortgageMonthly'),
    serviceCharge: gM('propServiceCharge'),
    groundRent: gM('propGroundRent'),
    rentalMonthly: gM('propRentalMonthly'),
    leaseYears: gF('propLeaseYears'),
    agentFeesPct: gF('propAgentFees'),
    agentFeesType: gV('propAgentFeesType') || 'percent',
    isRented: gC('propIsRented')
  };
  if (!isValidPropertyFinancials(financials)) { toast('Check property values, deposit, mortgage terms and recurring costs. Amounts must be non-negative, deposit cannot exceed purchase price, and rental income must be positive for a rented property.'); return; }
  if (![gV('propPurchaseDate'), gV('propMortgageEndDate'), gV('propTenancyStart'), gV('propTenancyEnd'), gV('propTenantSince')].every(isValidPropertyDate) || !isValidTenancyPeriod(gV('propTenancyStart'), gV('propTenancyEnd'), gC('propHasTenancyEnd'))) { toast('Enter valid property, mortgage and tenancy dates.'); return; }

  const prop = {
    person: parseInt(gV('propPerson')) || 0,
    nickname: gV('propNickname'),
    address: gV('propAddress'),
    type: gV('propType'),
    tenure: gV('propTenure'),
    purchasePrice: financials.purchasePrice,
    depositAmount: financials.depositAmount,
    purchaseDate: gV('propPurchaseDate'),
    estValue: financials.estValue,
    valueHistory: [{ date: new Date().toISOString(), value: estValue }],
    mortgageType,
    mortgageLender: mortgageType === 'none' ? '' : gV('propMortgageLender'),
    mortgageBalance: financials.mortgageBalance,
    mortgageRate: financials.mortgageRate,
    mortgageMonthly: financials.mortgageMonthly,
    mortgageEndDate: mortgageType === 'none' ? '' : gV('propMortgageEndDate'),
    mortgageAccountNo: mortgageType === 'none' ? '' : gV('propMortgageAccountNo'),
    mortgageLedger: mortgageType !== 'none' ? [{ date: new Date().toISOString().split('T')[0], lender: gV('propMortgageLender'), type: mortgageType, balance: financials.mortgageBalance, rate: financials.mortgageRate, monthly: financials.mortgageMonthly, endDate: gV('propMortgageEndDate') }] : [],
    leaseYears: financials.leaseYears || null,
    serviceCharge: financials.serviceCharge || null,
    groundRent: financials.groundRent || null,
    isRented: financials.isRented,
    rentalMonthly: financials.rentalMonthly,
    tenancyStart: gV('propTenancyStart'),
    tenancyEnd: gV('propTenancyEnd'),
    hasTenancyEnd: gC('propHasTenancyEnd'),
    agentFeesPct: financials.agentFeesPct || null,
    agentFeesType: financials.agentFeesType,
    tenantNames: gV('propTenantNames'),
    tenantSince: gV('propTenantSince'),
    notes: gV('propNotes'),
  };

  S.properties.push(prop);
  save();
  addPropertyFormOpen = false;
  toast('Property saved ✓');
  window.closeFinanceFormModal?.();
  switchPropPerson(prop.person);
  renderProperties();
}

// ─── Add-form field toggle helpers ───────────────────────────────

function togglePropMortgageFields() {
  const f = document.getElementById('propMortgageFields');
  if (f) f.style.display = document.getElementById('propMortgageType')?.value === 'none' ? 'none' : '';
}
function togglePropRentalFields() {
  const f = document.getElementById('propRentalFields');
  if (f) f.style.display = document.getElementById('propIsRented')?.checked ? '' : 'none';
}
function togglePropLeaseFields() {
  const f = document.getElementById('propLeaseFields');
  if (f) f.style.display = document.getElementById('propTenure')?.value === 'leasehold' ? '' : 'none';
}
function togglePropTenancyEnd() {
  const f = document.getElementById('propTenancyEndDateWrapper');
  const hasEnd = document.getElementById('propHasTenancyEnd')?.checked;
  if (f) f.style.display = hasEnd ? '' : 'none';
}
function togglePropAgentFeesType() {
  const type = document.getElementById('propAgentFeesType')?.value;
  const input = document.getElementById('propAgentFees');
  if (input) {
    input.placeholder = type === 'percent' ? '% e.g. 10' : '£ e.g. 150';
    input.step = type === 'percent' ? '0.1' : '0.01';
  }
}

function calcAndFillMonthlyPayment() {
  const principal = parseMoney(document.getElementById('propMortgageBalance')?.value) || 0;
  const rate = parseFloat(document.getElementById('propMortgageRate')?.value) || 0;
  const endDate = document.getElementById('propMortgageEndDate')?.value;
  if (!principal || !rate || !endDate) { toast('Fill in balance, rate & end date first'); return; }
  const years = Math.max(0.5, (new Date(endDate) - new Date()) / (1000 * 60 * 60 * 24 * 365.25));
  const monthly = calcMortgageMonthly(principal, rate, years);
  const el = document.getElementById('propMortgageMonthly');
  if (el) { el.value = monthly.toLocaleString('en-GB'); toast(`Estimated: £${monthly.toLocaleString('en-GB')}/mo`); }
}

// ─── Render: household view ───────────────────────────────────────

const PROP_SORT_COLS = ['property', 'owner', 'type', 'value', 'mortgage', 'equity', 'ltv', 'rental', 'yield'];

function setPropSort(col) {
  if (!PROP_SORT_COLS.includes(col)) return;
  if (propSort.col === col) {
    propSort.dir = propSort.dir === 'asc' ? 'desc' : 'asc';
  } else {
    const numericCols = ['value', 'mortgage', 'equity', 'ltv', 'rental', 'yield'];
    propSort = { col, dir: numericCols.includes(col) ? 'desc' : 'asc' };
  }
  _syncPropSortHeaders();
  renderProperties();
}

function _syncPropSortHeaders() {
  document.querySelectorAll('#page-properties th[data-sort]').forEach(th => {
    const col = th.dataset.sort;
    th.classList.toggle('sort-active', col === propSort.col);
    th.dataset.dir = col === propSort.col ? propSort.dir : '';
    const arrow = th.querySelector('.sort-arrow');
    if (arrow) {
      arrow.textContent = col !== propSort.col ? '↕' : propSort.dir === 'asc' ? '↑' : '↓';
    }
  });
}

function _applyPropSort(arr) {
  const { col, dir } = propSort;
  return [...arr].sort((a, b) => {
    let va, vb;
    const ma = calcPropertyMetrics(a);
    const mb = calcPropertyMetrics(b);
    switch (col) {
      case 'property': va = a.nickname || a.address || ''; vb = b.nickname || b.address || ''; break;
      case 'owner': va = S.settings.personNames[a.person || 0] || ''; vb = S.settings.personNames[b.person || 0] || ''; break;
      case 'type': va = PROPERTY_TYPES.find(t => t.value === a.type)?.label || ''; vb = PROPERTY_TYPES.find(t => t.value === b.type)?.label || ''; break;
      case 'value': va = ma.estValue; vb = mb.estValue; break;
      case 'mortgage': va = ma.mortgageBalance; vb = mb.mortgageBalance; break;
      case 'equity': va = ma.equity; vb = mb.equity; break;
      case 'ltv': va = ma.ltv; vb = mb.ltv; break;
      case 'rental': va = ma.rentalMonthly; vb = mb.rentalMonthly; break;
      case 'yield': va = ma.rentalYield; vb = mb.rentalYield; break;
      default: return 0;
    }
    if (va < vb) return dir === 'asc' ? -1 : 1;
    if (va > vb) return dir === 'asc' ? 1 : -1;
    return 0;
  });
}

function renderHouseholdProperties(el) {
  const props = S.properties || [];
  const personNames = S.settings.personNames || [];
  const personCount = personNames.length;
  const propSort = S.settings.propSort || { col: 'nickname', dir: 'asc' };

  const sortedProps = [...props].sort((a, b) => {
    const aVal = a[propSort.col] || '';
    const bVal = b[propSort.col] || '';
    const cmp = String(aVal).localeCompare(String(bVal), undefined, { numeric: true });
    return propSort.dir === 'asc' ? cmp : -cmp;
  });

  if (!sortedProps.length) {
    const hasRentedHome = (S.rentedProperties || []).length > 0;
    el.innerHTML = hasRentedHome
      ? ''
      : '<div class="empty"><div class="ei">🏠</div><p>No property details added yet.</p><p>Use Add property or Add rent above to get started.</p></div>';
    return;
  }

  let totalValue = 0, totalMortgage = 0, totalEquity = 0, totalGain = 0;
  sortedProps.forEach(p => {
    const m = calcPropertyMetrics(p);
    totalValue += m.estValue;
    totalMortgage += m.mortgageBalance;
    totalEquity += m.equity;
    totalGain += m.capitalGain;
  });
  const gainColor = totalGain >= 0 ? 'var(--green)' : 'var(--red)';

  el.innerHTML = `
    <div class="sal-breakdown-grid" style="grid-template-columns:repeat(4,1fr);margin-bottom:16px;">
      <div class="sal-card">
        <div class="sal-label">Portfolio value</div>
        <div class="sal-val val">${fmt(totalValue)}</div>
        <div class="sal-sub">${sortedProps.length} propert${sortedProps.length !== 1 ? 'ies' : 'y'}</div>
      </div>
      <div class="sal-card">
        <div class="sal-label">Mortgage debt</div>
        <div class="sal-val neg val">${fmt(totalMortgage)}</div>
        <div class="sal-sub">outstanding balance</div>
      </div>
      <div class="sal-card" style="border-color:var(--green);">
        <div class="sal-label">Total equity</div>
        <div class="sal-val pos val">${fmt(totalEquity)}</div>
        <div class="sal-sub">${totalValue > 0 ? ((totalEquity / totalValue) * 100).toFixed(1) : 0}% of portfolio</div>
      </div>
      <div class="sal-card" style="border-color:${gainColor};">
        <div class="sal-label">Unrealised gain</div>
        <div class="sal-val val" style="color:${gainColor};">${totalGain >= 0 ? '+' : ''}${fmt(totalGain)}</div>
        <div class="sal-sub">est. capital gain</div>
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
      <div class="section-label" style="margin:0;">All properties</div>
      </div>

    ${addRentedPropertyFormOpen ? renderAddRentedPropertyForm() : ''}

    ${addPropertyFormOpen ? renderAddPropertyFormHTML() : ''}

    <div class="card">
      <table class="tax-band-table" style="background:white;">
        <thead>
          <tr>
            <th data-sort="property" onclick="setPropSort('property')" class="${propSort.col === 'property' ? 'sort-active' : ''}" style="cursor:pointer;">
              Property ${propSort.col === 'property' ? `<span class="sort-arrow">${propSort.dir === 'asc' ? '↑' : '↓'}</span>` : ''}
            </th>
            <th data-sort="type" onclick="setPropSort('type')" class="${propSort.col === 'type' ? 'sort-active' : ''}" style="cursor:pointer;">
              Type ${propSort.col === 'type' ? `<span class="sort-arrow">${propSort.dir === 'asc' ? '↑' : '↓'}</span>` : ''}
            </th>
            <th data-sort="owner" onclick="setPropSort('owner')" class="${propSort.col === 'owner' ? 'sort-active' : ''}" style="cursor:pointer;">
              Owner ${propSort.col === 'owner' ? `<span class="sort-arrow">${propSort.dir === 'asc' ? '↑' : '↓'}</span>` : ''}
            </th>
            <th data-sort="value" onclick="setPropSort('value')" class="${propSort.col === 'value' ? 'sort-active' : ''}" style="cursor:pointer;">
              Value ${propSort.col === 'value' ? `<span class="sort-arrow">${propSort.dir === 'asc' ? '↑' : '↓'}</span>` : ''}
            </th>
            <th data-sort="mortgage" onclick="setPropSort('mortgage')" class="${propSort.col === 'mortgage' ? 'sort-active' : ''}" style="cursor:pointer;">
              Mortgage ${propSort.col === 'mortgage' ? `<span class="sort-arrow">${propSort.dir === 'asc' ? '↑' : '↓'}</span>` : ''}
            </th>
            <th data-sort="equity" onclick="setPropSort('equity')" class="${propSort.col === 'equity' ? 'sort-active' : ''}" style="cursor:pointer;">
              Equity ${propSort.col === 'equity' ? `<span class="sort-arrow">${propSort.dir === 'asc' ? '↑' : '↓'}</span>` : ''}
            </th>
            <th data-sort="rental" onclick="setPropSort('rental')" class="${propSort.col === 'rental' ? 'sort-active' : ''}" style="cursor:pointer;">
              Rent ${propSort.col === 'rental' ? `<span class="sort-arrow">${propSort.dir === 'asc' ? '↑' : '↓'}</span>` : ''}
            </th>
          </tr>
        </thead>
        <tbody id="hhPropBody">
          ${sortedProps.map((p, i) => {
    const m = calcPropertyMetrics(p);
    const ownerName = personNames[p.person] || 'Unknown';
    return `
            <tr>
              <td>${escHtml(p.nickname || p.address || 'Property')}</td>
              <td>${PROPERTY_TYPES.find(t => t.value === p.type)?.label || '—'}</td>
              <td>${escHtml(ownerName)}</td>
              <td class="val">${fmt(m.estValue)}</td>
              <td class="neg val">${fmt(m.mortgageBalance)}</td>
              <td class="pos val">${fmt(m.equity)}</td>
              <td class="${m.rentalMonthly > 0 ? 'pos' : ''} val">${m.rentalMonthly > 0 ? fmt(m.rentalMonthly) + '/mo' : '—'}</td>
            </tr>
          `;
  }).join('')}
        </tbody>
      </table>
    </div>

    ${addPropertyFormOpen ? renderAddPropertyFormHTML() : ''}
  `;

  setTimeout(() => _syncPropSortHeaders(), 0);
}

  if (!Array.isArray(prop.mortgageLedger)) prop.mortgageLedger = [];
  const currentMortgage = {
    lender: prop.mortgageLender || '',
    type: prop.mortgageType || '',
    balance: Number(prop.mortgageBalance || 0),
    rate: Number(prop.mortgageRate || 0),
    monthly: Number(prop.mortgageMonthly || 0),
    endDate: prop.mortgageEndDate || '',
  };
  const changed = Object.keys(currentMortgage).some(key => String(currentMortgage[key]) !== String(previousMortgage[key]));
  if (changed) {
    const snapshot = currentMortgage.type === 'none'
      ? { ...previousMortgage, type: 'none', balance: 0, monthly: 0, endDate: '' }
      : currentMortgage;
    prop.mortgageLedger.push({ date: new Date().toISOString().split('T')[0], ...snapshot });
    prop.mortgageLedger = prop.mortgageLedger.slice(-24);
  }

  if (!Array.isArray(prop.tenantTimeline)) prop.tenantTimeline = [];
  if (prop.isRented && (prop.tenantNames || prop.tenancyStart || prop.rentalMonthly)) {
    const latest = prop.tenantTimeline[prop.tenantTimeline.length - 1];
    const entry = {
      tenantNames: prop.tenantNames || 'Current tenant',
      rent: Number(prop.rentalMonthly || 0),
      start: prop.tenancyStart || prop.tenantSince || '',
      end: prop.hasTenancyEnd ? prop.tenancyEnd : '',
    };
    const same = latest && latest.tenantNames === entry.tenantNames && latest.rent === entry.rent && latest.start === entry.start && latest.end === entry.end;
    if (!same) prop.tenantTimeline.push(entry);
    prop.tenantTimeline = prop.tenantTimeline.slice(-20);
  }
}

// ─── Add property form (collapsible card) ─────────────────────────

function renderAddPropertyFormHTML(personIdx) {
  const propTypeOptions = PROPERTY_TYPES.map(t =>
    `<option value="${t.value}">${t.label}</option>`).join('');
  const mortTypeOptions = MORTGAGE_TYPES.map(t =>
    `<option value="${t.value}">${t.label}</option>`).join('');
  const tenureOptions = TENURE_TYPES.map(t =>
    `<option value="${t.value}">${t.label}</option>`).join('');
  const personOptions = (S.settings.personNames || []).map((n, i) =>
    `<option value="${i}" ${i === personIdx ? 'selected' : ''}>${escHtml(n)}</option>`).join('');
  const multiPerson = (S.settings.personNames || []).length > 1;

  return `
    <div class="card" id="addPropertyCard"
      style="margin-bottom:18px;border-style:dashed;border-color:var(--border);">
      <!-- Form body -->
      <div id="addPropertyFormBody" style="display:${addPropertyFormOpen ? '' : 'none'};padding-top:4px;">
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:20px;margin-bottom:4px;">

          <!-- Col 1: Identity & purchase -->
          <div>
            <div class="section-label" style="margin-top:0;margin-bottom:10px;">Property details</div>

            ${multiPerson ? `
            <label class="form-label">Owner</label>
            <select class="form-input" id="propPerson">${personOptions}</select>` :
      `<input type="hidden" id="propPerson" value="${personIdx}">`}

            <label class="form-label" style="margin-top:10px;">Nickname / label</label>
            <input class="form-input" id="propNickname" placeholder="e.g. Main Home, The Cottage">

            <label class="form-label" style="margin-top:10px;">Full address</label>
            <input class="form-input" id="propAddress" placeholder="e.g. 12 Oak Lane, Leeds, LS1 1AA">

            <label class="form-label" style="margin-top:10px;">Property type</label>
            <select class="form-input" id="propType">${propTypeOptions}</select>

            <label class="form-label" style="margin-top:10px;">Tenure</label>
            <select class="form-input" id="propTenure"
              onchange="togglePropLeaseFields()">${tenureOptions}</select>

            <div id="propLeaseFields" style="display:none;">
              <label class="form-label" style="margin-top:10px;">Lease years remaining</label>
              <input class="form-input" id="propLeaseYears" type="number" placeholder="e.g. 85">
              <label class="form-label" style="margin-top:10px;">Service charge /yr (£)</label>
              <input class="form-input" id="propServiceCharge" placeholder="e.g. 2,400" onfocus="addCurrencyPrefix(this)" onblur="removeCurrencyPrefix(this)">
              <label class="form-label" style="margin-top:10px;">Ground rent /yr (£)</label>
              <input class="form-input" id="propGroundRent" placeholder="e.g. 250" onfocus="addCurrencyPrefix(this)" onblur="removeCurrencyPrefix(this)">
            </div>

            <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border);">
              <div class="section-label" style="margin-top:0;margin-bottom:10px;">Purchase</div>
              <label class="form-label">Purchase price (£)</label>
              <input class="form-input" id="propPurchasePrice" placeholder="e.g. 350,000" onfocus="addCurrencyPrefix(this)" onblur="removeCurrencyPrefix(this)">
              <label class="form-label" style="margin-top:10px;">Deposit paid (£)</label>
              <input class="form-input" id="propDeposit" placeholder="e.g. 35,000" onfocus="addCurrencyPrefix(this)" onblur="removeCurrencyPrefix(this)">
              <label class="form-label" style="margin-top:10px;">Purchase date</label>
              <input class="form-input" id="propPurchaseDate" type="date">
              <label class="form-label" style="margin-top:10px;">
                Current est. value (£)
                <span style="color:var(--muted);font-variation-settings:'wght' 400;"> — optional</span>
              </label>
              <input class="form-input" id="propEstValue" placeholder="defaults to purchase price" onfocus="addCurrencyPrefix(this)" onblur="removeCurrencyPrefix(this)">
            </div>
          </div>

          <!-- Col 2: Mortgage -->
          <div>
            <div class="section-label" style="margin-top:0;margin-bottom:10px;">Mortgage</div>
            <label class="form-label">Mortgage type</label>
            <select class="form-input" id="propMortgageType"
              onchange="togglePropMortgageFields()">${mortTypeOptions}</select>

            <div id="propMortgageFields">
              <label class="form-label" style="margin-top:10px;">Lender</label>
              <input class="form-input" id="propMortgageLender" placeholder="e.g. Nationwide">

              <label class="form-label" style="margin-top:10px;">Outstanding balance (£)</label>
              <input class="form-input" id="propMortgageBalance" placeholder="e.g. 210,000" onfocus="addCurrencyPrefix(this)" onblur="removeCurrencyPrefix(this)">

              <label class="form-label" style="margin-top:10px;">Interest rate (%)</label>
              <input class="form-input" id="propMortgageRate" type="number" step="0.01" placeholder="e.g. 4.29" onfocus="addPercentSuffix(this)" onblur="removePercentSuffix(this)">

              <label class="form-label" style="margin-top:10px;">Monthly payment (£)</label>
              <div style="display:flex;gap:6px;align-items:stretch;">
                <input class="form-input" id="propMortgageMonthly" placeholder="e.g. 1,150" onfocus="addCurrencyPrefix(this)" onblur="removeCurrencyPrefix(this)"
                  style="flex:1;margin:0;">
                <button class="icon-btn" onclick="calcAndFillMonthlyPayment()"
                  title="Estimate from balance, rate & end date"
                  style="flex-shrink:0;font-size:11px;padding:0 10px;width:auto;
                         border-radius:var(--radius-sm);height:auto;">
                  Calc
                </button>
              </div>

              <label class="form-label" style="margin-top:10px;">Deal / fix end date</label>
              <input class="form-input" id="propMortgageEndDate" type="date">

              <label class="form-label" style="margin-top:10px;">
                Account number
                <span style="color:var(--muted);font-variation-settings:'wght' 400;"> — optional</span>
              </label>
              <input class="form-input" id="propMortgageAccountNo" placeholder="e.g. HSBC123456">
            </div>
          </div>

          <!-- Col 3: Rental & notes -->
          <div>
            <div class="section-label" style="margin-top:0;margin-bottom:10px;">Rental income</div>
            <label class="form-label" style="display:flex;align-items:center;gap:8px;cursor:pointer;">
              <input type="checkbox" id="propIsRented" onchange="togglePropRentalFields()">
              Currently rented out
            </label>

            <div id="propRentalFields" style="display:none;">
              <label class="form-label" style="margin-top:10px;">Monthly rent received (£)</label>
              <input class="form-input" id="propRentalMonthly" placeholder="e.g. 1,400" onfocus="addCurrencyPrefix(this)" onblur="removeCurrencyPrefix(this)">
              <label class="form-label" style="margin-top:10px;">Tenancy start</label>
              <input class="form-input" id="propTenancyStart" type="date">
              <label class="form-label" style="margin-top:10px; display:flex; align-items:center; gap:8px; cursor:pointer;">
                <input type="checkbox" id="propHasTenancyEnd" onchange="togglePropTenancyEnd()">
                ADD TENANCY END DATE
              </label>
              <div id="propTenancyEndDateWrapper" style="display:none;">
                <label class="form-label" style="margin-top:10px;">Tenancy end</label>
                <input class="form-input" id="propTenancyEnd" type="date">
              </div>
              <label class="form-label" style="margin-top:10px;">Agent fees</label>
              <div style="display:flex;gap:8px;align-items:center;">
                <select class="form-input" id="propAgentFeesType" onchange="togglePropAgentFeesType()" style="width:80px;">
                  <option value="percent">%</option>
                  <option value="fixed">£</option>
                </select>
                <input class="form-input" id="propAgentFees" type="number" step="0.01" placeholder="e.g. 10" style="flex:1;" onfocus="addPercentSuffix(this)" onblur="removePercentSuffix(this)">
              </div>
              <label class="form-label" style="margin-top:10px;">Tenant names</label>
              <input class="form-input" id="propTenantNames" placeholder="e.g. John Smith, Jane Doe">
              <label class="form-label" style="margin-top:10px;">Tenant since</label>
              <input class="form-input" id="propTenantSince" type="date" placeholder="When did they move in?">
            </div>

            <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border);">
              <div class="section-label" style="margin-top:0;margin-bottom:8px;">Notes</div>
              <textarea class="form-input" id="propNotes" rows="3"
                style="resize:vertical;min-height:70px;"
                placeholder="Any notes about this property…"></textarea>
            </div>

            <div style="display:flex;gap:8px;margin-top:16px;">
              <button class="icon-btn" onclick="toggleAddPropertyForm()"
                style="font-size:12px;padding:6px 14px;width:auto;border-radius:var(--radius-sm);">
                Cancel
              </button>
              <button class="icon-btn edit" onclick="addProperty()"
                style="flex:1;font-size:13px;padding:9px 0;width:auto;border-radius:var(--radius-sm);
                       background:var(--green);color:#fff;border-color:var(--green);">
                Save property
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  `;
}

function toggleAddPropertyForm() {
  addPropertyFormOpen = !addPropertyFormOpen;
  if (addPropertyFormOpen) addRentedPropertyFormOpen = false;
  renderProperties();
}

function addCurrencyPrefix(input) {
  if (!input.value) {
    input.value = '£';
  }
}

function removeCurrencyPrefix(input) {
  if (input.value === '£') {
    input.value = '';
  }
}

function addPercentSuffix(input) {
  if (!input.value) {
    input.value = '%';
  }
}

function removePercentSuffix(input) {
  if (input.value === '%') {
    input.value = '';
  }
}

// ─── Delete ───────────────────────────────────────────────────────

function deleteProperty(i) {
  if (!confirm('Delete this property? This cannot be undone.')) return;
  if (!Number.isInteger(i) || i < 0 || i >= (S.properties || []).length) return;
  const billLinkSnapshot = snapshotBillPropertyReferences('owned');
  const deleted = S.properties.splice(i, 1)[0];
  remapBillPropertyReferences('owned', 'delete', i);
  window._lastDeletedProperty = { item: deleted, index: i, billLinkSnapshot };
  updateUndoButton('propertiesUndoBtn', window._lastDeletedProperty);
  save(); renderProperties(); toast('Deleted');
}

function undoLastPropertyDelete() {
  if (!window._lastDeletedProperty) return;
  const { item, index, billLinkSnapshot } = window._lastDeletedProperty;
  S.properties.splice(index, 0, item);
  remapBillPropertyReferences('owned', 'restore', index, billLinkSnapshot);
  window._lastDeletedProperty = null;
  updateUndoButton('propertiesUndoBtn', null);
  save(); renderProperties(); toast('Restored');
}

// ─── Add property (submit) ────────────────────────────────────────

function addProperty() {
  if (!S.properties) S.properties = [];
  const gV = id => (document.getElementById(id)?.value || '').trim();
  const gM = id => parseMoney(document.getElementById(id)?.value) || 0;
  const gF = id => parseFloat(document.getElementById(id)?.value) || 0;
  const gC = id => document.getElementById(id)?.checked || false;

  const purchasePrice = gM('propPurchasePrice');
  const estValue = gM('propEstValue') || purchasePrice;
  const mortgageType = gV('propMortgageType');
  const financials = {
    purchasePrice, estValue,
    depositAmount: gM('propDeposit'),
    mortgageBalance: mortgageType === 'none' ? 0 : gM('propMortgageBalance'),
    mortgageRate: mortgageType === 'none' ? 0 : gF('propMortgageRate'),
    mortgageMonthly: mortgageType === 'none' ? 0 : gM('propMortgageMonthly'),
    serviceCharge: gM('propServiceCharge'),
    groundRent: gM('propGroundRent'),
    rentalMonthly: gM('propRentalMonthly'),
    leaseYears: gF('propLeaseYears'),
    agentFeesPct: gF('propAgentFees'),
    agentFeesType: gV('propAgentFeesType') || 'percent',
    isRented: gC('propIsRented')
  };
  if (!isValidPropertyFinancials(financials)) { toast('Check property values, deposit, mortgage terms and recurring costs. Amounts must be non-negative, deposit cannot exceed purchase price, and rental income must be positive for a rented property.'); return; }
  if (![gV('propPurchaseDate'), gV('propMortgageEndDate'), gV('propTenancyStart'), gV('propTenancyEnd'), gV('propTenantSince')].every(isValidPropertyDate) || !isValidTenancyPeriod(gV('propTenancyStart'), gV('propTenancyEnd'), gC('propHasTenancyEnd'))) { toast('Enter valid property, mortgage and tenancy dates.'); return; }

  const prop = {
    person: parseInt(gV('propPerson')) || 0,
    nickname: gV('propNickname'),
    address: gV('propAddress'),
    type: gV('propType'),
    tenure: gV('propTenure'),
    purchasePrice: financials.purchasePrice,
    depositAmount: financials.depositAmount,
    purchaseDate: gV('propPurchaseDate'),
    estValue: financials.estValue,
    valueHistory: [{ date: new Date().toISOString(), value: estValue }],
    mortgageType,
    mortgageLender: mortgageType === 'none' ? '' : gV('propMortgageLender'),
    mortgageBalance: financials.mortgageBalance,
    mortgageRate: financials.mortgageRate,
    mortgageMonthly: financials.mortgageMonthly,
    mortgageEndDate: mortgageType === 'none' ? '' : gV('propMortgageEndDate'),
    mortgageAccountNo: mortgageType === 'none' ? '' : gV('propMortgageAccountNo'),
    mortgageLedger: mortgageType !== 'none' ? [{ date: new Date().toISOString().split('T')[0], lender: gV('propMortgageLender'), type: mortgageType, balance: financials.mortgageBalance, rate: financials.mortgageRate, monthly: financials.mortgageMonthly, endDate: gV('propMortgageEndDate') }] : [],
    leaseYears: financials.leaseYears || null,
    serviceCharge: financials.serviceCharge || null,
    groundRent: financials.groundRent || null,
    isRented: financials.isRented,
    rentalMonthly: financials.rentalMonthly,
    tenancyStart: gV('propTenancyStart'),
    tenancyEnd: gV('propTenancyEnd'),
    hasTenancyEnd: gC('propHasTenancyEnd'),
    agentFeesPct: financials.agentFeesPct || null,
    agentFeesType: financials.agentFeesType,
    tenantNames: gV('propTenantNames'),
    tenantSince: gV('propTenantSince'),
    notes: gV('propNotes'),
  };

  S.properties.push(prop);
  save();
  addPropertyFormOpen = false;
  toast('Property saved ✓');
  window.closeFinanceFormModal?.();
  switchPropPerson(prop.person);
  renderProperties();
}

// ─── Add-form field toggle helpers ───────────────────────────────

function togglePropMortgageFields() {
  const f = document.getElementById('propMortgageFields');
  if (f) f.style.display = document.getElementById('propMortgageType')?.value === 'none' ? 'none' : '';
}
function togglePropRentalFields() {
  const f = document.getElementById('propRentalFields');
  if (f) f.style.display = document.getElementById('propIsRented')?.checked ? '' : 'none';
}
function togglePropLeaseFields() {
  const f = document.getElementById('propLeaseFields');
  if (f) f.style.display = document.getElementById('propTenure')?.value === 'leasehold' ? '' : 'none';
}
function togglePropTenancyEnd() {
  const f = document.getElementById('propTenancyEndDateWrapper');
  const hasEnd = document.getElementById('propHasTenancyEnd')?.checked;
  if (f) f.style.display = hasEnd ? '' : 'none';
}
function togglePropAgentFeesType() {
  const type = document.getElementById('propAgentFeesType')?.value;
  const input = document.getElementById('propAgentFees');
  if (input) {
    input.placeholder = type === 'percent' ? '% e.g. 10' : '£ e.g. 150';
    input.step = type === 'percent' ? '0.1' : '0.01';
  }
}

function calcAndFillMonthlyPayment() {
  const principal = parseMoney(document.getElementById('propMortgageBalance')?.value) || 0;
  const rate = parseFloat(document.getElementById('propMortgageRate')?.value) || 0;
  const endDate = document.getElementById('propMortgageEndDate')?.value;
  if (!principal || !rate || !endDate) { toast('Fill in balance, rate & end date first'); return; }
  const years = Math.max(0.5, (new Date(endDate) - new Date()) / (1000 * 60 * 60 * 24 * 365.25));
  const monthly = calcMortgageMonthly(principal, rate, years);
  const el = document.getElementById('propMortgageMonthly');
  if (el) { el.value = monthly.toLocaleString('en-GB'); toast(`Estimated: £${monthly.toLocaleString('en-GB')}/mo`); }
}

// ─── Render: household view ───────────────────────────────────────

const PROP_SORT_COLS = ['property', 'owner', 'type', 'value', 'mortgage', 'equity', 'ltv', 'rental', 'yield'];

function setPropSort(col) {
  if (!PROP_SORT_COLS.includes(col)) return;
  if (propSort.col === col) {
    propSort.dir = propSort.dir === 'asc' ? 'desc' : 'asc';
  } else {
    const numericCols = ['value', 'mortgage', 'equity', 'ltv', 'rental', 'yield'];
    propSort = { col, dir: numericCols.includes(col) ? 'desc' : 'asc' };
  }
  _syncPropSortHeaders();
  renderProperties();
}

function _syncPropSortHeaders() {
  document.querySelectorAll('#page-properties th[data-sort]').forEach(th => {
    const col = th.dataset.sort;
    th.classList.toggle('sort-active', col === propSort.col);
    th.dataset.dir = col === propSort.col ? propSort.dir : '';
    const arrow = th.querySelector('.sort-arrow');
    if (arrow) {
      arrow.textContent = col !== propSort.col ? '↕' : propSort.dir === 'asc' ? '↑' : '↓';
    }
  });
}

function _applyPropSort(arr) {
  const { col, dir } = propSort;
  return [...arr].sort((a, b) => {
    let va, vb;
    const ma = calcPropertyMetrics(a);
    const mb = calcPropertyMetrics(b);
    switch (col) {
      case 'property': va = a.nickname || a.address || ''; vb = b.nickname || b.address || ''; break;
      case 'owner': va = S.settings.personNames[a.person || 0] || ''; vb = S.settings.personNames[b.person || 0] || ''; break;
      case 'type': va = PROPERTY_TYPES.find(t => t.value === a.type)?.label || ''; vb = PROPERTY_TYPES.find(t => t.value === b.type)?.label || ''; break;
      case 'value': va = ma.estValue; vb = mb.estValue; break;
      case 'mortgage': va = ma.mortgageBalance; vb = mb.mortgageBalance; break;
      case 'equity': va = ma.equity; vb = mb.equity; break;
      case 'ltv': va = ma.ltv; vb = mb.ltv; break;
      case 'rental': va = ma.rentalMonthly; vb = mb.rentalMonthly; break;
      case 'yield': va = ma.rentalYield; vb = mb.rentalYield; break;
      default: return 0;
    }
    if (va < vb) return dir === 'asc' ? -1 : 1;
    if (va > vb) return dir === 'asc' ? 1 : -1;
    return 0;
  });
}

function renderHouseholdProperties(el) {
  const props = S.properties || [];
  const personNames = S.settings.personNames || [];
  const personCount = personNames.length;
  const propSort = S.settings.propSort || { col: 'nickname', dir: 'asc' };

  const sortedProps = [...props].sort((a, b) => {
    const aVal = a[propSort.col] || '';
    const bVal = b[propSort.col] || '';
    const cmp = String(aVal).localeCompare(String(bVal), undefined, { numeric: true });
    return propSort.dir === 'asc' ? cmp : -cmp;
  });

  if (!sortedProps.length) {
    const hasRentedHome = (S.rentedProperties || []).length > 0;
    el.innerHTML = hasRentedHome
      ? ''
      : '<div class="empty"><div class="ei">🏠</div><p>No property details added yet.</p><p>Use Add property or Add rent above to get started.</p></div>';
    return;
  }

  let totalValue = 0, totalMortgage = 0, totalEquity = 0, totalGain = 0;
  sortedProps.forEach(p => {
    const m = calcPropertyMetrics(p);
    totalValue += m.estValue;
    totalMortgage += m.mortgageBalance;
    totalEquity += m.equity;
    totalGain += m.capitalGain;
  });
  const gainColor = totalGain >= 0 ? 'var(--green)' : 'var(--red)';

  el.innerHTML = `
    <div class="sal-breakdown-grid" style="grid-template-columns:repeat(4,1fr);margin-bottom:16px;">
      <div class="sal-card">
        <div class="sal-label">Portfolio value</div>
        <div class="sal-val val">${fmt(totalValue)}</div>
        <div class="sal-sub">${sortedProps.length} propert${sortedProps.length !== 1 ? 'ies' : 'y'}</div>
      </div>
      <div class="sal-card">
        <div class="sal-label">Mortgage debt</div>
        <div class="sal-val neg val">${fmt(totalMortgage)}</div>
        <div class="sal-sub">outstanding balance</div>
      </div>
      <div class="sal-card" style="border-color:var(--green);">
        <div class="sal-label">Total equity</div>
        <div class="sal-val pos val">${fmt(totalEquity)}</div>
        <div class="sal-sub">${totalValue > 0 ? ((totalEquity / totalValue) * 100).toFixed(1) : 0}% of portfolio</div>
      </div>
      <div class="sal-card" style="border-color:${gainColor};">
        <div class="sal-label">Unrealised gain</div>
        <div class="sal-val val" style="color:${gainColor};">${totalGain >= 0 ? '+' : ''}${fmt(totalGain)}</div>
        <div class="sal-sub">est. capital gain</div>
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
      <div class="section-label" style="margin:0;">All properties</div>
      </div>

    ${addRentedPropertyFormOpen ? renderAddRentedPropertyForm() : ''}

    ${addPropertyFormOpen ? renderAddPropertyFormHTML() : ''}

    <div class="card">
      <table class="tax-band-table" style="background:white;">
        <thead>
          <tr>
            <th data-sort="property" onclick="setPropSort('property')" class="${propSort.col === 'property' ? 'sort-active' : ''}" style="cursor:pointer;">
              Property ${propSort.col === 'property' ? `<span class="sort-arrow">${propSort.dir === 'asc' ? '↑' : '↓'}</span>` : ''}
            </th>
            <th data-sort="type" onclick="setPropSort('type')" class="${propSort.col === 'type' ? 'sort-active' : ''}" style="cursor:pointer;">
              Type ${propSort.col === 'type' ? `<span class="sort-arrow">${propSort.dir === 'asc' ? '↑' : '↓'}</span>` : ''}
            </th>
            <th data-sort="owner" onclick="setPropSort('owner')" class="${propSort.col === 'owner' ? 'sort-active' : ''}" style="cursor:pointer;">
              Owner ${propSort.col === 'owner' ? `<span class="sort-arrow">${propSort.dir === 'asc' ? '↑' : '↓'}</span>` : ''}
            </th>
            <th data-sort="value" onclick="setPropSort('value')" class="${propSort.col === 'value' ? 'sort-active' : ''}" style="cursor:pointer;">
              Value ${propSort.col === 'value' ? `<span class="sort-arrow">${propSort.dir === 'asc' ? '↑' : '↓'}</span>` : ''}
            </th>
            <th data-sort="mortgage" onclick="setPropSort('mortgage')" class="${propSort.col === 'mortgage' ? 'sort-active' : ''}" style="cursor:pointer;">
              Mortgage ${propSort.col === 'mortgage' ? `<span class="sort-arrow">${propSort.dir === 'asc' ? '↑' : '↓'}</span>` : ''}
            </th>
            <th data-sort="equity" onclick="setPropSort('equity')" class="${propSort.col === 'equity' ? 'sort-active' : ''}" style="cursor:pointer;">
              Equity ${propSort.col === 'equity' ? `<span class="sort-arrow">${propSort.dir === 'asc' ? '↑' : '↓'}</span>` : ''}
            </th>
            <th data-sort="rental" onclick="setPropSort('rental')" class="${propSort.col === 'rental' ? 'sort-active' : ''}" style="cursor:pointer;">
              Rent ${propSort.col === 'rental' ? `<span class="sort-arrow">${propSort.dir === 'asc' ? '↑' : '↓'}</span>` : ''}
            </th>
          </tr>
        </thead>
        <tbody id="hhPropBody">
          ${sortedProps.map((p, i) => {
    const m = calcPropertyMetrics(p);
    const ownerName = personNames[p.person] || 'Unknown';
    return `
            <tr>
              <td>${escHtml(p.nickname || p.address || 'Property')}</td>
              <td>${PROPERTY_TYPES.find(t => t.value === p.type)?.label || '—'}</td>
              <td>${escHtml(ownerName)}</td>
              <td class="val">${fmt(m.estValue)}</td>
              <td class="neg val">${fmt(m.mortgageBalance)}</td>
              <td class="pos val">${fmt(m.equity)}</td>
              <td class="${m.rentalMonthly > 0 ? 'pos' : ''} val">${m.rentalMonthly > 0 ? fmt(m.rentalMonthly) + '/mo' : '—'}</td>
            </tr>
          `;
  }).join('')}
        </tbody>
      </table>
    </div>

    ${addPropertyFormOpen ? renderAddPropertyFormHTML() : ''}
  `;

  setTimeout(() => _syncPropSortHeaders(), 0);
}
