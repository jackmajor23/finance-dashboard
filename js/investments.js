// ══════════════════════════════════════════════════════════════════
// investments.js  –  Upgraded Investment Dashboard
// New: price alerts · dividend tracker · heatmap · CSV export
//      currency toggle (GBP/USD) · sortable columns · 52w badges
//      investment thesis notes · portfolio snapshot bar · FX rate
//      watchlist fix · holdings count badges · cell flash on refresh
// ══════════════════════════════════════════════════════════════════

// ─── State ───────────────────────────────────────────────────────
let lastPrices = {};
let sparkHistory = {};
let sparkCharts = {};
let invAllocDoughnut = null, invHoldingsValueBar = null, invPlBar = null;
let liveInterval = null;
let fxRate = 1.27;   // Display conversion estimate only; prices are entered manually
let displayCcy = 'GBP';  // 'GBP' | 'USD'

// Display helpers used by every Investments summary and holdings renderer.
function displayCcySymbol() {
  return displayCcy === 'USD' ? '$' : '£';
}

function toDisplayCcy(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return 0;
  return displayCcy === 'USD' ? amount * fxRate : amount;
}

// Sort state per tab: { col, dir }
let sortStates = {
  all: { col: 'name', dir: 'asc' },
  stocks: { col: 'name', dir: 'asc' },
  crypto: { col: 'name', dir: 'asc' },
  other: { col: 'name', dir: 'asc' },
};

// allFilter — filter chips in "All" tab
let allFilter = 'all';

// Price alerts: [{ sym, dir:'above'|'below', price, triggered:bool }]
if (!window.priceAlerts) window.priceAlerts = [];

// Dividends: [{ holdingId, date, amount, notes }]
// stored on S.dividends

const WATCHED_SYMBOLS = [
  { sym: 'AAPL', name: 'Apple Inc.', type: 'stock', currency: '$' },
  { sym: 'MSFT', name: 'Microsoft', type: 'stock', currency: '$' },
  { sym: 'NVDA', name: 'NVIDIA', type: 'stock', currency: '$' },
  { sym: 'TSLA', name: 'Tesla', type: 'stock', currency: '$' },
  { sym: 'AMZN', name: 'Amazon', type: 'stock', currency: '$' },
  { sym: 'GOOGL', name: 'Alphabet', type: 'stock', currency: '$' },
  { sym: 'META', name: 'Meta Platforms', type: 'stock', currency: '$' },
  { sym: 'VUSA.L', name: 'S&P 500 ETF', type: 'etf', currency: '£' },
  { sym: 'BTC-USD', name: 'Bitcoin', type: 'crypto', currency: '$' },
  { sym: 'ETH-USD', name: 'Ethereum', type: 'crypto', currency: '$' },
  { sym: 'SOL-USD', name: 'Solana', type: 'crypto', currency: '$' },
  { sym: 'BNB-USD', name: 'BNB', type: 'crypto', currency: '$' },
  { sym: '^GSPC', name: 'S&P 500', type: 'index', currency: '' },
  { sym: '^IXIC', name: 'NASDAQ', type: 'index', currency: '' },
  { sym: '^FTSE', name: 'FTSE 100', type: 'index', currency: '' },
  { sym: '^DJI', name: 'Dow Jones', type: 'index', currency: '' },
];

const MKT_SUMMARY_SYMS = ['^GSPC', '^IXIC', '^FTSE', '^DJI'];
const LIVE_REFRESH_MS = 60_000;

// ─── Free market prices ──────────────────────────────────────────
// Uses Yahoo Finance's undocumented chart endpoint via the free cors.dev
// bridge. No API key or paid plan is required. This is an unofficial source:
// availability, symbols and rate limits can change without notice.
function fetchAllLivePrices() {
  if (!S.marketPrices) S.marketPrices = {};
  const currentGBPUSD = Number(S.marketQuotes?.['GBPUSD=X']?.price);
  if (Number.isFinite(currentGBPUSD) && currentGBPUSD > 0) fxRate = currentGBPUSD;
  livePrices = {};
  Object.entries(S.marketQuotes || {}).forEach(([sym, entry]) => {
    const price = Number(entry?.price);
    if (!Number.isFinite(price) || price <= 0) return;
    livePrices[sym] = {
      sym, price, currency: entry.currency || 'USD',
      prevClose: Number(entry.prevClose) || price,
      change: Number(entry.change) || 0,
      changePct: Number(entry.changePct) || 0,
      updatedAt: entry.updatedAt || null,
      sparkline: [price],
    };
    sparkHistory[sym] = [price];
  });
  Object.entries(S.marketPrices).forEach(([sym, entry]) => {
    const price = Number(entry?.price);
    if (!Number.isFinite(price) || price <= 0) return;
    livePrices[sym] = {
      sym, price, currency: entry.currency || 'GBP',
      prevClose: price, change: 0, changePct: 0,
      updatedAt: entry.updatedAt || null,
      sparkline: [price],
    };
    sparkHistory[sym] = [price];
  });
  setStatusBar('Yahoo Finance quotes · unofficial feed · may be delayed');
  renderTickerTape();
  renderMarketSummary();
  renderPriceGrid();
  renderInvestmentStats();
  renderHoldingsWithLive();
  if (document.getElementById('page-investments')?.dataset.invTab === 'stocks') renderStocksHoldings();
  renderStocksStats();
  renderCryptoStats();
  renderPortfolioSnapshot();
}

let _marketRefreshInProgress = false;
let _annualMarketRefreshStarted = false;

function _marketSymbolsToRefresh() {
  const held = (Array.isArray(S.holdings) ? S.holdings : []).map(h => String(h?.ticker || '').trim().toUpperCase());
  const watched = (Array.isArray(S.watchlist) ? S.watchlist : []).map(w => String(typeof w === 'string' ? w : w?.sym || '').trim().toUpperCase());
  return [...new Set([...held, ...watched, ...WATCHED_SYMBOLS.map(w => w.sym), ...MKT_SUMMARY_SYMS, 'GBPUSD=X'])]
    .filter(sym => sym && sym.length <= 24);
}

function _stockHistorySymbols() {
  const held = (Array.isArray(S.holdings) ? S.holdings : [])
    .filter(h => ['stocks','etf','isa'].includes(h?.type))
    .map(h => String(h?.ticker || '').trim().toUpperCase());
  const watched = (Array.isArray(S.watchlist) ? S.watchlist : [])
    .filter(w => typeof w === 'string' || ['stock','etf'].includes(w?.type))
    .map(w => String(typeof w === 'string' ? w : w?.sym || '').trim().toUpperCase());
  return new Set([...held, ...watched].filter(Boolean));
}

async function refreshMarketPrices(options = {}) {
  if (_marketRefreshInProgress) return false;
  const symbols = _marketSymbolsToRefresh();
  const historySymbols = _stockHistorySymbols();
  if (!symbols.length) { setStatusBar('Add a ticker to refresh prices'); return false; }
  _marketRefreshInProgress = true;
  const button = document.getElementById('marketRefreshBtn');
  if (button) { button.disabled = true; button.textContent = 'Refreshing…'; }
  setStatusBar('Refreshing ' + symbols.length + ' market prices…');
  let refreshed = 0;
  const failures = [];
  try {
    if (!S.marketQuotes) S.marketQuotes = {};
    // Keep concurrency modest to avoid triggering upstream rate limits.
    for (let i = 0; i < symbols.length; i += 4) {
      const batch = symbols.slice(i, i + 4);
      const results = await Promise.allSettled(batch.map(async sym => {
        const historyRequested = historySymbols.has(sym);
        const target = 'https://query1.finance.yahoo.com/v8/finance/chart/' +
          encodeURIComponent(sym) + (historyRequested ? '?range=1y&interval=1wk' : '?range=1d&interval=1d');
        const response = await fetch('https://proxy.cors.dev/' + target, {
          method: 'GET', cache: 'no-store', headers: { Accept: 'application/json' }
        });
        if (!response.ok) throw new Error(sym + ' returned HTTP ' + response.status);
        const payload = await response.json();
        const result = payload?.chart?.result?.[0];
        if (!result || payload?.chart?.error) throw new Error(sym + ' quote unavailable');
        const meta = result.meta || {};
        const price = Number(meta.regularMarketPrice);
        if (!Number.isFinite(price) || price <= 0) throw new Error(sym + ' has no current price');
        const prevClose = Number(meta.chartPreviousClose || meta.previousClose || price);
        const timestamps = result.timestamp || [];
        const closes = result.indicators?.quote?.[0]?.close || [];
        const history = historyRequested ? timestamps.map((stamp, index) => ({
          date: new Date(stamp * 1000).toISOString().slice(0, 10),
          price: Number(closes[index])
        })).filter(point => Number.isFinite(point.price) && point.price > 0) : undefined;
        return {
          sym, price, currency: meta.currency || 'USD',
          prevClose, change: price - prevClose,
          changePct: prevClose ? ((price / prevClose) - 1) * 100 : 0,
          history,
          updatedAt: meta.regularMarketTime ? new Date(meta.regularMarketTime * 1000).toISOString() : new Date().toISOString()
        };
      }));
      results.forEach(result => {
        if (result.status === 'fulfilled') {
          S.marketQuotes[result.value.sym] = result.value;
          if (Array.isArray(result.value.history) && result.value.history.length > 1) {
            if (!S.marketHistory) S.marketHistory = {};
            S.marketHistory[result.value.sym] = result.value.history;
          }
          refreshed++;
        }
        else failures.push(String(result.reason?.message || result.reason));
      });
    }
    if (refreshed > 0) {
      S.marketQuotesUpdatedAt = new Date().toISOString();
      S.marketPriceAnnualYear = new Date().getFullYear();
      save();
      fetchAllLivePrices();
    }
    const stamp = refreshed && S.marketQuotesUpdatedAt
      ? new Date(S.marketQuotesUpdatedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
      : '';
    setStatusBar(refreshed
      ? 'Updated ' + refreshed + ' prices' + (failures.length ? ' · ' + failures.length + ' unavailable' : '') + ' · ' + stamp
      : 'No prices updated · showing last saved values');
    if (!options.automatic) toast('Updated ' + refreshed + ' market prices');
    return refreshed > 0;
  } catch (error) {
    console.warn('Market price refresh failed:', error);
    setStatusBar(refreshed ? 'Updated ' + refreshed + ' prices; some symbols unavailable' : 'Price refresh unavailable · showing last saved prices');
    if (!options.automatic) toast('Could not refresh prices. Your saved prices are unchanged.');
    return refreshed > 0;
  } finally {
    _marketRefreshInProgress = false;
    if (button) { button.disabled = false; button.textContent = '↻ Refresh prices'; }
  }
}

function maybeAnnualMarketRefresh() {
  const year = new Date().getFullYear();
  if (_annualMarketRefreshStarted || Number(S.marketPriceAnnualYear) === year) return;
  _annualMarketRefreshStarted = true;
  if (typeof window.setTimeout === 'function') window.setTimeout(() => refreshMarketPrices({ automatic: true }), 900);
}

function startLiveRefresh() {
  clearInterval(liveInterval);
}

function setStatusBar(msg) {
  const el = document.getElementById('liveStatusBar');
  if (el) el.textContent = msg;
}

function saveManualPrice(sym) {
  const input = document.getElementById('manual-price-' + sym.replace(/[^a-zA-Z0-9_-]/g, '_'));
  const currencyEl = document.getElementById('manual-currency-' + sym.replace(/[^a-zA-Z0-9_-]/g, '_'));
  const price = Number(String(input?.value || '').replace(/,/g, '').trim());
  if (!Number.isFinite(price) || price <= 0) {
    toast('Enter a valid price greater than zero.');
    return;
  }
  if (!S.marketPrices) S.marketPrices = {};
  S.marketPrices[sym] = {
    price,
    currency: currencyEl?.value || 'GBP',
    updatedAt: new Date().toISOString(),
  };
  save();
  fetchAllLivePrices();
  toast(sym + ' price updated');
}

// ─── Ticker tape ─────────────────────────────────────────────────
function renderTickerTape() {
  const el = document.getElementById('tickerInner');
  if (!el) return;
  const items = WATCHED_SYMBOLS
    .filter(w => livePrices[w.sym])
    .map(w => {
      const d = livePrices[w.sym];
      const dir = d.changePct >= 0 ? 'up' : 'dn';
      const pfx = d.currency === 'GBP' ? '£' : d.currency === 'USD' ? '$' : '';
      return `<span class="ticker-item">
        <span class="ticker-sym">${w.sym.replace('-USD', '').replace('.L', '')}</span>
        <span class="ticker-price">${pfx}${fmtPrice(d.price, d.sym)}</span>
        <span class="ticker-chg ${dir}">${d.changePct >= 0 ? '▲' : '▼'} ${Math.abs(d.changePct).toFixed(2)}%</span>
      </span>`;
    });
  const doubled = items.join('') + items.join('');
  el.innerHTML = doubled || '<span class="ticker-item">Enter prices manually in the cards below</span>';
}

// ─── Market summary ───────────────────────────────────────────────
function renderMarketSummary() {
  const el = document.getElementById('mktSummaryStrip');
  if (!el) return;
  el.innerHTML = MKT_SUMMARY_SYMS.map(sym => {
    const info = WATCHED_SYMBOLS.find(w => w.sym === sym);
    const d = livePrices[sym];
    if (!d) return `<div class="mkt-card"><div class="mkt-label">${info?.name || sym}</div><div class="mkt-val">—</div></div>`;
    const dir = d.changePct >= 0;
    return `<div class="mkt-card">
      <div class="mkt-label">${info?.name || sym}</div>
      <div class="mkt-val">${fmtPrice(d.price, sym, 0)}</div>
      <div class="mkt-sub ${dir ? 'pos' : 'neg'}">${dir ? '+' : ''}${d.change.toFixed(2)} (${dir ? '+' : ''}${d.changePct.toFixed(2)}%)</div>
    </div>`;
  }).join('');
}

// ─── Portfolio snapshot bar ───────────────────────────────────────
function renderPortfolioSnapshot() {
  const el = document.getElementById('portfolioSnapshot');
  if (!el) return;
  const { invested, current } = computeWithLive(S.holdings);
  const pl = current - invested;
  const ret = invested ? ((current / invested - 1) * 100) : 0;
  const dayPL = S.holdings.reduce((sum, h) => {
    const d = getLivePrice(h.ticker);
    if (!d || !d.changePct) return sum;
    const val = marketPriceInGBP(d) * (parseFloat(h.shares) || 1);
    return sum + (val * d.changePct / 100);
  }, 0);
  const div = (S.dividends || []).reduce((s, d) => s + d.amount, 0);
  const sym = displayCcySymbol();

  el.innerHTML = `
    <div class="snap-card snap-accent">
      <div class="snap-label">Total invested</div>
      <div class="snap-val val">${sym}${fmt2(toDisplayCcy(invested))}</div>
    </div>
    <div class="snap-card ${pl >= 0 ? 'snap-green' : 'snap-red'}">
      <div class="snap-label">Portfolio value</div>
      <div class="snap-val val ${pl >= 0 ? 'pos' : 'neg'}">${sym}${fmt2(toDisplayCcy(current))}</div>
      <div class="snap-sub">${ret >= 0 ? '+' : ''}${ret.toFixed(2)}% total</div>
    </div>
    <div class="snap-card ${pl >= 0 ? 'snap-green' : 'snap-red'}">
      <div class="snap-label">Unrealised P&amp;L</div>
      <div class="snap-val val ${pl >= 0 ? 'pos' : 'neg'}">${pl >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(pl)))}</div>
    </div>
    <div class="snap-card ${dayPL > 0 ? 'snap-green' : 'snap-red'}">
      <div class="snap-label">Today's move</div>
      <div class="snap-val val ${dayPL >= 0 ? 'pos' : 'neg'}">${dayPL >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(dayPL)))}</div>
    </div>
    <div class="snap-card snap-blue">
      <div class="snap-label">Dividends received</div>
      <div class="snap-val val">${sym}${fmt2(toDisplayCcy(div))}</div>
    </div>
  `;
}

// ─── Heatmap ──────────────────────────────────────────────────────
function renderHeatmap() {
  const el = document.getElementById('heatmapGrid');
  if (!el || !S.holdings.length) {
    if (el) el.innerHTML = '<div style="color:var(--muted);font-size:12px;padding:16px;">Add holdings to see heatmap.</div>';
    return;
  }
  el.innerHTML = S.holdings.map(h => {
    const live = getLivePrice(h.ticker);
    const cur = live ? marketPriceInGBP(live) * (parseFloat(h.shares) || 1) : h.current;
    const ret = h.invested ? ((cur / h.invested - 1) * 100) : 0;
    const cls = heatClass(ret);
    return `<div class="heatmap-cell ${cls}" title="${escHtml(h.name)}: ${ret >= 0 ? '+' : ''}${ret.toFixed(2)}%">
      <div class="hm-name">${escHtml(h.ticker || h.name.split(' ')[0])}</div>
      <div class="hm-pct">${ret >= 0 ? '+' : ''}${ret.toFixed(1)}%</div>
      <div class="hm-val">${displayCcySymbol()}${fmt2(toDisplayCcy(cur))}</div>
    </div>`;
  }).join('');
}

function heatClass(ret) {
  if (ret >= 20) return 'hm-hot5';
  if (ret >= 10) return 'hm-hot4';
  if (ret >= 5) return 'hm-hot3';
  if (ret >= 2) return 'hm-hot2';
  if (ret > 0) return 'hm-hot1';
  if (ret === 0) return 'hm-flat';
  if (ret >= -2) return 'hm-cold1';
  if (ret >= -5) return 'hm-cold2';
  if (ret >= -10) return 'hm-cold3';
  if (ret >= -20) return 'hm-cold4';
  return 'hm-cold5';
}

// ─── Price alerts ─────────────────────────────────────────────────
function checkPriceAlerts() {
  window.priceAlerts.forEach(a => {
    const d = livePrices[a.sym];
    if (!d) return;
    const wasTriggered = a.triggered;
    a.triggered = a.dir === 'above' ? d.price >= a.targetPrice : d.price <= a.targetPrice;
    if (a.triggered && !wasTriggered) {
      toast(`🔔 Alert: ${a.sym} ${a.dir === 'above' ? '≥' : '≤'} ${a.targetPrice}`);
    }
  });
  renderAlertsList();
}

function addPriceAlert() {
  const sym = (document.getElementById('alertSym') || {}).value || '';
  const dir = (document.getElementById('alertDir') || {}).value || 'above';
  const price = parseFloat((document.getElementById('alertPrice') || {}).value || '0');
  if (!sym || isNaN(price) || price <= 0) { toast('Enter symbol and target price.'); return; }
  window.priceAlerts.push({ sym: sym.toUpperCase(), dir, targetPrice: price, triggered: false });
  renderAlertsList();
  toast(`Alert set: ${sym} ${dir} ${price}`);
}

function removeAlert(i) {
  window.priceAlerts.splice(i, 1);
  renderAlertsList();
}

function renderAlertsList() {
  const el = document.getElementById('alertsList');
  if (!el) return;
  if (!window.priceAlerts.length) {
    el.innerHTML = '<div style="color:var(--muted);font-size:12px;padding:8px 0;">No alerts set.</div>';
    return;
  }
  el.innerHTML = window.priceAlerts.map((a, i) => {
    const d = livePrices[a.sym];
    const cur = d ? fmtPrice(d.price, a.sym) : '—';
    const stateCls = a.triggered ? 'alert-triggered' : 'alert-active';
    const stateLabel = a.triggered ? '🔔 HIT' : '⏳ watching';
    return `<div class="price-alert-row">
      <span class="pa-sym">${a.sym}</span>
      <span class="pa-dir ${a.dir === 'above' ? 'pa-above' : 'pa-below'}">${a.dir}</span>
      <span>${a.targetPrice}</span>
      <span style="color:var(--muted);font-size:11px;">now: ${cur}</span>
      <span class="alert-active ${a.triggered ? 'alert-triggered' : ''}">${stateLabel}</span>
      <button class="icon-btn del" onclick="removeAlert(${i})">✕</button>
    </div>`;
  }).join('');
}

// ─── Dividend tracker ─────────────────────────────────────────────
function addDividend() {
  if (!Array.isArray(S.dividends)) S.dividends = [];
  const holdingId = String(document.getElementById('divHolding')?.value || '').trim();
  const date = document.getElementById('divDate')?.value || new Date().toISOString().split('T')[0];
  const amount = parseMoney(document.getElementById('divAmount')?.value || '');
  const notes = (document.getElementById('divNotes')?.value || '').trim();
  const holding = S.holdings.find(h => String(h.id) === holdingId);
  if (!holding || !Number.isFinite(amount) || amount <= 0) {
    toast('Select a holding and enter a dividend amount greater than zero.');
    return;
  }
  S.dividends.push({ id: Date.now(), holdingId, date, amount, notes });
  holding.dividendsReceived = Number(holding.dividendsReceived || 0) + amount;
  save();
  const amountInput = document.getElementById('divAmount');
  const notesInput = document.getElementById('divNotes');
  if (amountInput) amountInput.value = '';
  if (notesInput) notesInput.value = '';
  renderDividends();
  renderPortfolioSnapshot();
  renderStocksStats();
  toast('Dividend logged');
}

function logDividendForHolding(holdingId) {
  invTab('dividends', document.querySelector('#page-investments .tab-btn[onclick*="dividends"]'));
  const select = document.getElementById('divHolding');
  if (select) select.value = String(holdingId);
  document.getElementById('divAmount')?.focus();
}

function deleteDividend(id) {
  const deleted = (S.dividends || []).find(d => d.id === id);
  if (deleted) {
    const holding = S.holdings.find(h => String(h.id) === String(deleted.holdingId));
    if (holding) holding.dividendsReceived = Math.max(0, Number(holding.dividendsReceived || 0) - Number(deleted.amount || 0));
  }
  S.dividends = (S.dividends || []).filter(d => d.id !== id);
  save();
  renderDividends();
  renderPortfolioSnapshot();
}

function renderDividends() {
  const el = document.getElementById('dividendsList');
  if (!el) return;
  const divs = S.dividends || [];

  // Populate holding select
  const sel = document.getElementById('divHolding');
  if (sel) {
    const stockHoldings = (Array.isArray(S.holdings) ? S.holdings : []).filter(h => h && h.id != null);
    const previous = sel.value;
    sel.innerHTML = '<option value="">Select stock / ETF…</option>' +
      stockHoldings.map(h => `<option value="${escHtml(h.id)}">${escHtml(h.name)}${h.ticker ? ' (' + escHtml(h.ticker) + ')' : ''}</option>`).join('');
    if (stockHoldings.some(h => String(h.id) === previous)) sel.value = previous;
  }

  if (!divs.length) {
    el.innerHTML = '<div style="color:var(--muted);font-size:12px;padding:10px 0;">No dividends logged yet.</div>';
    return;
  }

  // Group by holding
  const byHolding = {};
  divs.forEach(d => {
    const h = S.holdings.find(x => String(x.id) === String(d.holdingId));
    const key = h ? h.name : `ID ${d.holdingId}`;
    if (!byHolding[key]) byHolding[key] = { total: 0, entries: [], h };
    byHolding[key].total += d.amount;
    byHolding[key].entries.push(d);
  });

  const totalDiv = divs.reduce((s, d) => s + d.amount, 0);
  el.innerHTML = `
    <div class="div-row div-head">
      <span>Holding</span><span>Date</span><span>Amount</span><span>Yield</span><span>Notes</span><span></span>
    </div>
    ${divs.sort((a, b) => b.date.localeCompare(a.date)).map(d => {
    const h = S.holdings.find(x => x.id === d.holdingId);
    const name = h ? (h.ticker || h.name) : `Unknown`;
    const inv = h ? h.invested : 1;
    const yld = inv ? ((d.amount / inv) * 100).toFixed(2) : '—';
    return `<div class="div-row">
        <span style="font-variation-settings:'wght' 600;">${name}</span>
        <span>${fmtDate(d.date)}</span>
        <span class="pos">${fmt(d.amount)}</span>
        <span><span class="div-yield-badge">${yld}%</span></span>
        <span style="color:var(--muted);font-size:11px;">${d.notes || '—'}</span>
        <span><button class="icon-btn del" onclick="deleteDividend(${d.id})">✕</button></span>
      </div>`;
  }).join('')}
    <div class="div-row" style="font-variation-settings:'wght' 700;border-top:2px solid var(--border);margin-top:4px;padding-top:8px;">
      <span>Total</span><span></span><span class="pos">${fmt(totalDiv)}</span><span></span><span></span><span></span>
    </div>
  `;
}

// ─── CSV export ───────────────────────────────────────────────────
function exportHoldingsCSV() {
  const rows = [['Name', 'Ticker', 'Type', 'Invested', 'Current Value', 'P&L', 'Return %', 'Buy Price', 'Shares', 'Buy Date', 'Wrapper', 'Notes']];
  S.holdings.forEach(h => {
    const live = getLivePrice(h.ticker);
    const invested = Number(h.invested) || 0;
    const storedCurrent = Number(h.current) || 0;
    const cur = live ? marketPriceInGBP(live) * (parseFloat(h.shares) || 1) : storedCurrent;
    const pl = cur - invested;
    const ret = h.invested ? ((cur / h.invested - 1) * 100).toFixed(2) : '0';
    rows.push([h.name, h.ticker || '', h.type, h.invested.toFixed(2), cur.toFixed(2), pl.toFixed(2), ret, h.buyPrice || '', h.shares || '', h.buyDate || '', h.wrapper || '', (h.notes || '').replace(/,/g, ' ')]);
  });
  const csv = rows.map(r => r.join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `holdings-${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  toast('CSV exported');
}

function exportClosedCSV() {
  const rows = [['Name', 'Ticker', 'Type', 'Invested', 'Sold For', 'P&L', 'Return %', 'Buy Date', 'Sell Date', 'Sell Price']];
  S.closedHoldings.forEach(h => {
    const pl = (h.soldFor || 0) - h.invested;
    const ret = h.invested ? ((pl / h.invested) * 100).toFixed(2) : '0';
    rows.push([h.name, h.ticker || '', h.type, h.invested.toFixed(2), (h.soldFor || 0).toFixed(2), pl.toFixed(2), ret, h.buyDate || '', h.sellDate || '', h.sellPrice || '']);
  });
  const csv = rows.map(r => r.join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `closed-positions-${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  toast('CSV exported');
}

// ─── Sortable table helpers ───────────────────────────────────────
function getHoldingVal(h, col) {
  const live = getLivePrice(h.ticker);
  const cur = live ? marketPriceInGBP(live) * (parseFloat(h.shares) || 1) : h.current;
  switch (col) {
    case 'name': return String(h.name || h.ticker || 'Unnamed holding').toLowerCase();
    case 'ticker': return (h.ticker || '').toLowerCase();
    case 'type': return h.type;
    case 'invested': return h.invested;
    case 'current': return cur;
    case 'pl': return cur - h.invested;
    case 'ret': return h.invested ? (cur / h.invested - 1) : 0;
    case 'buyDate': return h.buyDate || '';
    default: return 0;
  }
}

function sortHoldingsByCols(arr, tab) {
  const { col, dir } = sortStates[tab] || { col: 'name', dir: 'asc' };
  return [...arr].sort((a, b) => {
    const av = getHoldingVal(a, col);
    const bv = getHoldingVal(b, col);
    const cmp = typeof av === 'string' ? av.localeCompare(bv) : av - bv;
    return dir === 'asc' ? cmp : -cmp;
  });
}

function setSortCol(tab, col) {
  const st = sortStates[tab];
  if (st.col === col) {
    st.dir = st.dir === 'asc' ? 'desc' : 'asc';
  } else {
    st.col = col;
    st.dir = 'asc';
  }
  // Update header arrows
  document.querySelectorAll(`#invtab-${tab} th[data-sort]`).forEach(th => {
    th.classList.remove('sort-asc', 'sort-desc');
    if (th.dataset.sort === col) th.classList.add(st.dir === 'asc' ? 'sort-asc' : 'sort-desc');
  });
  if (tab === 'all') renderInvestments();
  if (tab === 'stocks') renderStocksHoldings();
  if (tab === 'crypto') renderCryptoHoldings();
}

// ─── Holdings rendering — All tab ────────────────────────────────
function holdingAccountLabel(holding) {
  // Older saved records may have missing or non-array account links.
  const linkedIds = Array.isArray(holding?.linkedAccountIds) ? holding.linkedAccountIds : [];
  const accounts = Array.isArray(S.accounts) ? S.accounts : [];
  const names = linkedIds
    .map(id => accounts.find(account => String(account.id) === String(id))?.name)
    .filter(Boolean)
    .map(name => String(name));
  return names.length ? `<div class="holding-account-links">Account: ${names.map(name => escHtml(name)).join(' · ')}</div>` : '';
}

function ensureInvestmentHoldingIds() {
  if (!Array.isArray(S.holdings)) S.holdings = [];
  S.holdings.forEach((holding, index) => {
    if (holding && typeof holding === 'object' && (holding.id == null || holding.id === '')) {
      holding.id = 'legacy-holding-migrated-' + index;
    }
  });
}

function renderInvestments() {
  ensureInvestmentHoldingIds();
  const page = document.getElementById('page-investments');
  if (page) page.setAttribute('data-inv-tab', 'all');
  const tb = document.getElementById('holdingsBody');
  if (!tb) return;

  try {
    const q = String(document.getElementById('investmentsSearch')?.value || '').trim().toLowerCase();
    const source = Array.isArray(S.holdings) ? S.holdings : [];
    // Ignore corrupt non-record entries and normalize legacy field shapes before
    // sorting/rendering so one old record cannot blank the entire holdings table.
    let H = source
      .filter(h => h && typeof h === 'object' && !Array.isArray(h))
      .map(h => ({
        ...h,
        name: String(h.name || h.ticker || 'Unnamed holding'),
        ticker: typeof h.ticker === 'string' ? h.ticker : '',
        type: typeof h.type === 'string' && h.type ? h.type : 'other',
        invested: Number.isFinite(Number(h.invested)) ? Number(h.invested) : 0,
        current: Number.isFinite(Number(h.current)) ? Number(h.current) : 0,
        notes: h.notes == null ? '' : String(h.notes),
        thesis: h.thesis == null ? '' : String(h.thesis),
        linkedAccountIds: Array.isArray(h.linkedAccountIds) ? h.linkedAccountIds : [],
      }));
    if (q) H = H.filter(h => h.name.toLowerCase().includes(q) || h.ticker.toLowerCase().includes(q));
    H = sortHoldingsByCols(H, 'all');

    if (!H.length) {
      tb.innerHTML = emptyRow(10, q ? 'No holdings match your search.' : 'No investments yet. Add one via the Add holding button.');
      const badge = document.getElementById('allHoldingsBadge');
      if (badge) badge.textContent = '0';
    } else {
      const sym = displayCcySymbol();
      tb.innerHTML = H.map(h => {
        try {
          const live = getLivePrice(h.ticker);
          const invested = h.invested;
          const cur = live ? marketPriceInGBP(live) * (parseFloat(h.shares) || 1) : h.current;
          const pl = cur - invested;
          const ret = pct(cur, invested);
          const liveTag = live ? '<span class="live-tag">quote</span>' : '';
          const curDisp = toDisplayCcy(cur);
          const plDisp = toDisplayCcy(pl);
          const safeId = h.id == null ? null : String(h.id);
          const actionId = safeId === null ? null : escHtml(JSON.stringify(safeId));
          const actions = actionId === null ? '' : `<button class="icon-btn edit" onclick="openEditHolding(${actionId})">✎</button>
            <button class="icon-btn del" onclick="deleteHolding(${actionId})">✕</button>`;
          const thesis = h.thesis ? `<div><button class="thesis-toggle" onclick="toggleThesis('th-${safeId ?? 'legacy'}')">▸ thesis</button><div class="thesis-panel" id="th-${safeId ?? 'legacy'}">${escHtml(h.thesis)}</div></div>` : '';
          return `<tr>
            <td><span class="fw6">${escHtml(h.name)}</span>${h.ticker ? tickerBadge(escHtml(h.ticker)) : ''}${holdingAccountLabel(h)}${thesis}</td>
            <td><span class="pill p-${escHtml(h.type)}">${escHtml(h.type)}</span></td>
            <td class="val">${h.buyPrice && Number.isFinite(Number(h.buyPrice)) ? CUR() + Number(h.buyPrice).toFixed(2) : '—'}</td>
            <td>${fmtDate(h.buyDate || '')}</td>
            <td class="val">${sym}${fmt2(toDisplayCcy(invested))}</td>
            <td class="val">${sym}${fmt2(curDisp)} ${liveTag}</td>
            <td class="val ${cls(pl)}">${pl >= 0 ? '+' : ''}${sym}${fmt2(Math.abs(plDisp))}</td>
            <td>${pctBadge(ret)}</td>
            <td class="notes-cell">${escHtml(h.notes) || '—'}</td>
            <td style="white-space:nowrap;">${actions}</td>
          </tr>`;
        } catch (rowError) {
          console.error('Could not render an investment holding:', rowError, h);
          return '<tr><td colspan="10">This holding could not be displayed. Edit or remove the affected record.</td></tr>';
        }
      }).join('');
      const badge = document.getElementById('allHoldingsBadge');
      if (badge) badge.textContent = String(H.length);
    }
  } catch (error) {
    console.error('Investments holdings table failed to render:', error);
    tb.innerHTML = emptyRow(10, 'Your saved holdings could not be displayed. Please refresh; if this continues, contact support with the browser console error.');
  }

  // Stats are supplementary: never let a summary-card error prevent the holdings list.
  try { renderInvestmentStats(); }
  catch (statsError) { console.error('Investment summary could not be rendered:', statsError); }
  renderInvestmentHistory();
  maybeAnnualMarketRefresh();
}


function renderInvestmentHistoryNotes(notes) {
  const raw = String(notes || '');
  const linked = raw.match(/(?:^|\s)Linked account IDs:\s*(.+)$/i);
  if (!linked) return escHtml(raw || '—');
  const ids = linked[1].split(',').map(id => id.trim()).filter(Boolean);
  const names = ids.map(id => (S.accounts || []).find(account => String(account?.id) === id)?.name || id);
  const prefix = raw.slice(0, linked.index).trim();
  return (prefix ? escHtml(prefix) + ' · ' : '') + 'Linked account: ' + names.map(escHtml).join(', ');
}

function deleteInvestmentHistory(id) {
  if (!Array.isArray(S.transactions)) return;
  const index = S.transactions.findIndex(tx => String(tx?.id) === String(id));
  if (index < 0) return;
  if (!confirm('Remove this investment history entry? This does not change your current holdings.')) return;
  S.transactions.splice(index, 1);
  save();
  renderInvestmentHistory();
  toast('Investment history entry removed');
}

function renderInvestmentHistory() {
  const body = document.getElementById('investmentHistoryBody');
  if (!body) return;
  const transactions = (Array.isArray(S.transactions) ? S.transactions : [])
    .filter(tx => tx && (['buy', 'sell'].includes(String(tx.txtype || '').toLowerCase()) || tx.source === 'investment'))
    .slice()
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || Number(b.id || 0) - Number(a.id || 0));
  if (!transactions.length) {
    body.innerHTML = '<tr><td colspan="7"><span class="text-muted">No investment transactions yet. New holdings and sales will appear here.</span></td></tr>';
    return;
  }
  body.innerHTML = transactions.map(tx => {
    const type = String(tx.txtype || 'transaction').toLowerCase();
    const action = type === 'buy' ? 'Buy' : type === 'sell' ? 'Sell' : type.charAt(0).toUpperCase() + type.slice(1);
    const amount = Number(tx.amount || 0);
    const pnl = tx.pnl == null ? null : Number(tx.pnl);
    return `<tr>
      <td>${tx.date ? fmtDate(tx.date) : '—'}</td>
      <td><span class="pill p-${escHtml(type)}">${escHtml(action)}</span></td>
      <td>${escHtml(tx.desc || 'Investment transaction')}</td>
      <td class="val">${fmt(amount)}</td>
      <td class="val ${pnl == null ? '' : cls(pnl)}">${pnl == null ? '—' : fmtS(pnl)}</td>
      <td>${renderInvestmentHistoryNotes(tx.notes)}</td>
      <td><button type="button" class="icon-btn del" onclick="deleteInvestmentHistory('${escHtml(String(tx.id))}')" aria-label="Remove investment history entry" title="Remove history entry">✕</button></td>
    </tr>`;
  }).join('');
}

function renderStockTrend(ticker) {
  const sym = String(ticker || '').trim().toUpperCase();
  const history = S.marketHistory?.[sym] || S.marketQuotes?.[sym]?.history || [];
  const values = history.map(point => Number(point?.price)).filter(value => Number.isFinite(value) && value > 0);
  if (values.length < 2) return '<span class="stock-trend-empty">Refresh for 1Y trend</span>';
  const width = 116, height = 32, pad = 3;
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const points = values.map((value, index) => {
    const x = pad + index * (width - pad * 2) / (values.length - 1);
    const y = height - pad - ((value - min) / span) * (height - pad * 2);
    return x.toFixed(1) + ',' + y.toFixed(1);
  }).join(' ');
  const up = values[values.length - 1] >= values[0];
  const stroke = up ? '#16834a' : '#c34b4b';
  const firstDate = history[0]?.date || '';
  const lastDate = history[history.length - 1]?.date || '';
  return '<span class="stock-trend-wrap" title="1Y history: ' + firstDate + ' to ' + lastDate + '">' +
    '<svg class="stock-trend-chart" viewBox="0 0 116 32" role="img" aria-label="One-year stock price trend">' +
    '<polyline points="' + points + '" fill="none" stroke="' + stroke + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
    '<small>1Y</small></span>';
}

// ─── Holdings rendering — Stocks tab ─────────────────────────────
function renderStocksHoldings() {
  ensureInvestmentHoldingIds();
  document.getElementById('page-investments')?.setAttribute('data-inv-tab', 'stocks');
  const q = (document.getElementById('holdingsSearch') || {}).value || '';
  let H = S.holdings.filter(h => h.type === 'stocks' || h.type === 'isa' || h.type === 'etf');
  if (q) H = H.filter(h => h.name.toLowerCase().includes(q.toLowerCase()) || (h.ticker || '').toLowerCase().includes(q.toLowerCase()));
  H = sortHoldingsByCols(H, 'stocks');
  const tb = document.getElementById('stocksBody');
  if (!tb) return;
  if (!H.length) { tb.innerHTML = emptyRow(10, 'No stock holdings yet.'); return; }
  const sym = displayCcySymbol();
  tb.innerHTML = H.map(h => {
    const idx = S.holdings.findIndex(x => x.id === h.id);
    const live = getLivePrice(h.ticker);
    const cur = live ? marketPriceInGBP(live) * (parseFloat(h.shares) || 1) : h.current;
    const pl = cur - h.invested;
    const ret = pct(cur, h.invested);
    const liveTag = live ? `<span class="live-tag">quote</span>` : '';
    const dayChg = live ? `<span style="font-size:10px;color:${live.changePct >= 0 ? 'var(--green)' : 'var(--red)'};">${live.changePct >= 0 ? '▲' : '▼'}${Math.abs(live.changePct).toFixed(2)}%</span>` : '';
    return `<tr>
      <td><span class="fw6">${escHtml(h.name)}</span>${h.ticker ? tickerBadge(escHtml(h.ticker)) : ''}${holdingAccountLabel(h)}</td>
      <td>${h.wrapper ? `<span class="pill p-isa">${h.wrapper}</span>` : '—'}</td>
      <td class="val">${h.buyPrice ? CUR() + parseFloat(h.buyPrice).toFixed(2) : '—'}</td>
      <td class="val">${h.shares ? parseFloat(h.shares).toFixed(3) : '—'}</td>
      <td class="val">${sym}${fmt2(toDisplayCcy(h.invested))}</td>
      <td class="val">${sym}${fmt2(toDisplayCcy(cur))} ${liveTag} ${dayChg}</td>
      <td class="stock-trend-cell">${renderStockTrend(h.ticker)}</td>
      <td class="val ${cls(pl)}">${pl >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(pl)))}</td>
      <td>${pctBadge(ret)}</td>
      <td style="white-space:nowrap;">
        <button class="icon-btn" onclick="moveHoldingUp(${idx})" title="Move up">▲</button>
        <button class="icon-btn" onclick="moveHoldingDown(${idx})" title="Move down">▼</button>
        <button class="icon-btn" onclick="logDividendForHolding(${h.id})" title="Log dividend">£+</button>
        <button class="icon-btn edit" onclick="openEditHolding(${escHtml(JSON.stringify(String(h.id)))})">✎</button>
        <button class="icon-btn del"  onclick="deleteHolding(${escHtml(JSON.stringify(String(h.id)))})">✕</button>
      </td>
    </tr>`;
  }).join('');
  const badge = document.getElementById('stocksBadge');
  if (badge) badge.textContent = H.length;
}

// ─── Holdings rendering — Crypto tab ─────────────────────────────
function renderCryptoHoldings() {
  ensureInvestmentHoldingIds();
  document.getElementById('page-investments')?.setAttribute('data-inv-tab', 'crypto');
  const q = (document.getElementById('cryptoSearch') || {}).value || '';
  let H = S.holdings.filter(h => h.type === 'crypto');
  if (q) H = H.filter(h => h.name.toLowerCase().includes(q.toLowerCase()) || (h.ticker || '').toLowerCase().includes(q.toLowerCase()));
  H = sortHoldingsByCols(H, 'crypto');
  const tb = document.getElementById('cryptoBody');
  if (!tb) return;
  if (!H.length) { tb.innerHTML = emptyRow(9, 'No crypto holdings yet.'); return; }
  const sym = displayCcySymbol();
  tb.innerHTML = H.map(h => {
    const idx = S.holdings.findIndex(x => x.id === h.id);
    const live = getLivePrice(h.ticker);
    const cur = live ? marketPriceInGBP(live) * (parseFloat(h.shares) || 1) : h.current;
    const pl = cur - h.invested;
    const ret = pct(cur, h.invested);
    const liveTag = live ? `<span class="live-tag">quote</span>` : '';
    const quoteSymbol = live?.currency === 'USD' ? '$' : live?.currency === 'EUR' ? '€' : '£';
    const liveUnit = live ? '<span class="live-tag">' + quoteSymbol + Number(live.price).toLocaleString('en-US', { maximumFractionDigits: 2 }) + '</span>' : '';
    return `<tr>
      <td><span class="fw6">${escHtml(h.name)}</span>${h.ticker ? tickerBadge(escHtml(h.ticker)) : ''}${holdingAccountLabel(h)}</td>
      <td class="val">${h.shares ? parseFloat(h.shares).toFixed(4) : '—'}</td>
      <td class="val">${h.buyPrice ? CUR() + parseFloat(h.buyPrice).toLocaleString() : '—'}</td>
      <td class="val">${liveUnit || '—'}</td>
      <td class="val">${sym}${fmt2(toDisplayCcy(h.invested))}</td>
      <td class="val">${sym}${fmt2(toDisplayCcy(cur))} ${liveTag}</td>
      <td class="val ${cls(pl)}">${pl >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(pl)))}</td>
      <td>${pctBadge(ret)}</td>
      <td style="white-space:nowrap;">
        <button class="icon-btn" onclick="moveHoldingUp(${idx})" title="Move up">▲</button>
        <button class="icon-btn" onclick="moveHoldingDown(${idx})" title="Move down">▼</button>
        <button class="icon-btn edit" onclick="openEditHolding(${escHtml(JSON.stringify(String(h.id)))})">✎</button>
        <button class="icon-btn del"  onclick="deleteHolding(${escHtml(JSON.stringify(String(h.id)))})">✕</button>
      </td>
    </tr>`;
  }).join('');
  const badge = document.getElementById('cryptoBadge');
  if (badge) badge.textContent = H.length;
}

function renderOtherHoldings() {
  ensureInvestmentHoldingIds();
  document.getElementById('page-investments')?.setAttribute('data-inv-tab', 'other');
  let H = S.holdings.filter(h => !['stocks', 'isa', 'etf', 'crypto'].includes(h.type));
  H = sortHoldingsByCols(H, 'other');
  const tb = document.getElementById('otherBody');
  if (!tb) return;
  if (!H.length) { tb.innerHTML = emptyRow(8, 'No cars, art, collectibles or alternative assets yet.'); return; }
  tb.innerHTML = H.map(h => {
    const idx = S.holdings.findIndex(x => x.id === h.id);
    const pl = Number(h.current || 0) - Number(h.invested || 0);
    const ret = pct(h.current, h.invested);
    const category = h.category || h.altCategory || inferAlternativeCategory(h);
    return `<tr>
      <td><span class="fw6">${escHtml(h.name)}</span>${h.ticker ? tickerBadge(escHtml(h.ticker)) : ''}${holdingAccountLabel(h)}</td>
      <td><span class="alt-asset-chip">${escHtml(category)}</span></td>
      <td>${fmtDate(h.buyDate)}</td>
      <td class="val">${fmt(h.invested)}</td>
      <td class="val">${fmt(h.current)}</td>
      <td class="val ${cls(pl)}">${pl >= 0 ? '+' : ''}${fmt(Math.abs(pl))} <span style="font-size:11px;">${fmtP(ret)}</span></td>
      <td class="notes-cell">${escHtml(h.notes) || '—'}</td>
      <td style="white-space:nowrap;">
        <button class="icon-btn edit" onclick="openEditHolding(${escHtml(JSON.stringify(String(h.id)))})">✎</button>
        <button class="icon-btn del" onclick="deleteHolding(${escHtml(JSON.stringify(String(h.id)))})">✕</button>
      </td>
    </tr>`;
  }).join('');
  const badge = document.getElementById('otherBadge');
  if (badge) badge.textContent = H.length;
}

function inferAlternativeCategory(h) {
  const text = `${h.name || ''} ${h.notes || ''}`.toLowerCase();
  if (/(car|vehicle|motor|bmw|tesla|porsche|audi|mercedes)/.test(text)) return 'Car';
  if (/(art|painting|print|sculpture|artist)/.test(text)) return 'Art';
  if (/(watch|collectible|coin|wine|whisky|card|memorabilia)/.test(text)) return 'Collectible';
  return 'Alternative';
}

function renderHoldings() { renderInvestments(); renderOtherHoldings(); }
function renderHoldingsWithLive() { renderInvestments(); renderStocksHoldings(); renderCryptoHoldings(); renderOtherHoldings(); renderHeatmap(); }

// ─── Closed positions ─────────────────────────────────────────────
function renderClosed() {
  const tb = document.getElementById('closedBody');
  if (!tb) return;
  if (!S.closedHoldings.length) { tb.innerHTML = emptyRow(11, 'No sold positions yet.'); return; }
  tb.innerHTML = S.closedHoldings.map((h, i) => {
    const pl = (h.soldFor || 0) - h.invested;
    const ret = pct(h.soldFor || 0, h.invested);
    return `<tr>
      <td><span class="fw6">${escHtml(h.name)}</span>${h.ticker ? tickerBadge(escHtml(h.ticker)) : ''}${holdingAccountLabel(h)}</td>
      <td><span class="pill p-${escHtml(h.type)}">${escHtml(h.type)}</span></td>
      <td class="val">${h.buyPrice ? CUR() + parseFloat(h.buyPrice).toFixed(2) : '—'}</td>
      <td>${fmtDate(h.buyDate)}</td>
      <td class="val">${h.sellPrice ? CUR() + parseFloat(h.sellPrice).toFixed(2) : '—'}</td>
      <td>${fmtDate(h.sellDate)}</td>
      <td class="val">${fmt(h.invested)}</td>
      <td class="val">${fmt(h.soldFor || 0)}</td>
      <td class="val ${cls(pl)}">${fmtS(pl)}</td>
      <td>${pctBadge(ret)}</td>
      <td><button class="icon-btn del" onclick="deleteClosedHolding(${i})">✕</button></td>
    </tr>`;
  }).join('');
}

// ─── Watchlist / price grid ───────────────────────────────────────
function renderStocks() { renderPriceGrid(); }
function renderPriceGrid(filterType) {
  const grid = document.getElementById('priceGrid');
  if (!grid) return;
  const type = filterType || window._priceGridFilter || 'all';
  window._priceGridFilter = type;
  const watchlistSyms = (Array.isArray(S.watchlist) ? S.watchlist : []).map(item => {
    const sym = String(typeof item === 'string' ? item : item?.sym || '').trim().toUpperCase();
    if (!/^[A-Z0-9.^=_-]{1,24}$/.test(sym)) return null;
    const itemType = typeof item === 'object' && item ? item.type : 'stock';
    const type = ['stock', 'etf', 'crypto', 'index'].includes(itemType) ? itemType : 'stock';
    const rawCurrency = typeof item === 'object' && item ? item.currency : 'GBP';
    const currency = rawCurrency === 'dollar' ? 'USD' : ['GBP', 'USD', 'EUR'].includes(rawCurrency) ? rawCurrency : 'GBP';
    const name = String((typeof item === 'object' && item?.name) || sym);
    return { sym, name, type, currency };
  }).filter(Boolean);
  const allWatched = [...WATCHED_SYMBOLS, ...watchlistSyms.filter(w => !WATCHED_SYMBOLS.find(x => x.sym === w.sym))];
  const filtered = type === 'all' ? allWatched
    : type === 'stocks' ? allWatched.filter(w => w.type === 'stock' || w.type === 'etf')
    : type === 'crypto' ? allWatched.filter(w => w.type === 'crypto')
    : allWatched.filter(w => w.type === 'index');
  Object.values(sparkCharts).forEach(c => { try { c.destroy(); } catch {} });
  sparkCharts = {};
  grid.innerHTML = filtered.map(w => {
    const d = livePrices[w.sym];
    const id = w.sym.replace(/[^a-zA-Z0-9_-]/g, '_');
    const currency = d?.currency || (w.currency === '$' ? 'USD' : 'GBP');
    const symbol = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '£';
    const isUserWatch = (Array.isArray(S.watchlist) ? S.watchlist : []).some(x => (typeof x === 'string' ? x : x?.sym) === w.sym);
    const watchBtn = isUserWatch
      ? `<button class="icon-btn del" onclick="removeFromWatchlist('${w.sym}')" title="Remove">✕</button>`
      : `<button class="icon-btn" onclick="addToWatchlist('${w.sym}')" title="Add to watchlist">+</button>`;
    return `<div class="price-card">
      <div class="card-top"><div><div class="card-sym">${escHtml(w.sym)}</div><div class="card-name">${escHtml(w.name)}</div></div><div>${watchBtn}</div></div>
      <div class="card-price">${d ? symbol + fmtPrice(d.price, w.sym) : 'No price entered'}</div>
      <div class="card-vol" style="margin:6px 0 10px;">${d?.updatedAt ? 'Updated ' + new Date(d.updatedAt).toLocaleString('en-GB') : 'Enter your latest price below'}</div>
      <div style="display:flex;gap:6px;align-items:center;">
        <select id="manual-currency-${id}" aria-label="Currency" style="width:76px;"><option value="GBP" ${currency === 'GBP' ? 'selected' : ''}>GBP £</option><option value="USD" ${currency === 'USD' ? 'selected' : ''}>USD $</option><option value="EUR" ${currency === 'EUR' ? 'selected' : ''}>EUR €</option></select>
        <input id="manual-price-${id}" type="number" min="0" step="any" placeholder="Enter price" value="${d ? d.price : ''}" aria-label="Manual price for ${escHtml(w.name)}" style="min-width:0;width:100%;" />
        <button class="btn btn-primary btn-sm" onclick="saveManualPrice('${w.sym}')">Save</button>
      </div>
    </div>`;
  }).join('') || '<p class="text-muted">No symbols in this view.</p>';
}

// ─── Watchlist add / remove ───────────────────────────────────────
function addWatchTicker() {
  const input = document.getElementById('watchTicker');
  if (!input) return;
  const sym = input.value.trim().toUpperCase();
  if (!/^[A-Z0-9.^=_-]{1,24}$/.test(sym)) { toast('Use 1–24 letters, numbers or ticker characters (., ^, =, _, -).'); return; }
  if (!S.watchlist) S.watchlist = [];
  if (S.watchlist.some(w => (typeof w === 'string' ? w : w?.sym) === sym)) { toast(`${sym} already in watchlist.`); return; }
  S.watchlist.push({ sym, name: sym, type: 'stock', currency: '$' });
  save();
  input.value = '';
  toast(`Added ${sym} to watchlist. Enter its price below.`);
  renderPriceGrid();
}

function addToWatchlist(sym) {
  if (!S.watchlist) S.watchlist = [];
  if (S.watchlist.some(w => (typeof w === 'string' ? w : w.sym) === sym)) return;
  const meta = WATCHED_SYMBOLS.find(w => w.sym === sym);
  S.watchlist.push(meta || { sym, name: sym, type: 'stock', currency: '$' });
  save();
  toast(`${sym} added to watchlist`);
  renderPriceGrid();
}

function removeFromWatchlist(sym) {
  S.watchlist = (S.watchlist || []).filter(w => (typeof w === 'string' ? w : w.sym) !== sym);
  save();
  toast(`${sym} removed from watchlist`);
  renderPriceGrid();
}

// ─── Stats cards ──────────────────────────────────────────────────
function marketPriceInGBP(quote) {
  const price = Number(quote?.price);
  if (!Number.isFinite(price)) return 0;
  // Holdings are stored in GBP. Reuse the dashboard's stated USD display
  // conversion estimate when a quote is returned in dollars.
  return quote?.currency === 'USD' && Number(fxRate) > 0 ? price / fxRate : price;
}

function computeWithLive(holdings) {
  return (Array.isArray(holdings) ? holdings : []).reduce((acc, h) => {
    if (!h || typeof h !== 'object') return acc;
    const invested = Number(h.invested) || 0;
    const storedCurrent = Number(h.current) || 0;
    const live = getLivePrice(h.ticker);
    const shares = Number.parseFloat(h.shares) || 1;
    const cur = live ? marketPriceInGBP(live) * shares : storedCurrent;
    acc.invested += invested;
    acc.current += Number.isFinite(cur) ? cur : 0;
    return acc;
  }, { invested: 0, current: 0 });
}

function getLivePrice(ticker) {
  if (!ticker) return null;
  const sym = ticker.toUpperCase();
  return livePrices[sym] || livePrices[sym + '-USD'] || livePrices[sym + '.L'] || null;
}

function renderInvestmentStats() {
  const { invested, current } = computeWithLive(S.holdings);
  const pl = current - invested;
  const ret = pct(current, invested);
  const el = document.getElementById('investmentStats');
  if (!el) return;
  const sym = displayCcySymbol();
  el.className = 'investment-stat-row';
  el.innerHTML = `
    <div class="stat-card sc-accent"><div class="stat-label">Total invested</div><div class="stat-val val">${sym}${fmt2(toDisplayCcy(invested))}</div></div>
    <div class="stat-card sc-green"><div class="stat-label">Portfolio value</div><div class="stat-val ${cls(pl)} val">${sym}${fmt2(toDisplayCcy(current))}</div></div>
    <div class="stat-card sc-amber"><div class="stat-label">Total P&amp;L</div><div class="stat-val ${cls(pl)} val">${pl >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(pl)))}</div><div class="stat-sub">${fmtP(ret)}</div></div>
  `;
}
function renderOtherStats() {
  const { invested, current } = computeWithLive(S.holdings.filter(h => !['stocks','etf','crypto'].includes(h.type)));
  const pl = current - invested;
  const el = document.getElementById('otherStats');
  if (!el) return;
  const sym = displayCcySymbol();
  el.className = 'investment-stat-row';
  el.innerHTML = `
    <div class="stat-card sc-accent"><div class="stat-label">Other assets cost</div><div class="stat-val val">${sym}${fmt2(toDisplayCcy(invested))}</div></div>
    <div class="stat-card sc-green"><div class="stat-label">Current value</div><div class="stat-val ${cls(pl)} val">${sym}${fmt2(toDisplayCcy(current))}</div></div>
    <div class="stat-card sc-amber"><div class="stat-label">Gain / loss</div><div class="stat-val ${cls(pl)} val">${pl >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(pl)))}</div></div>
  `;
}

function renderStocksStats() {
  const { invested, current } = computeWithLive(S.holdings.filter(h => h.type === 'stocks' || h.type === 'etf'));
  const pl = current - invested;
  const ret = pct(current, invested);
  const el = document.getElementById('stocksStats');
  if (!el) return;
  const sym = displayCcySymbol();
  el.className = 'investment-stat-row';
  el.innerHTML = `
    <div class="stat-card sc-accent"><div class="stat-label">Stocks invested</div><div class="stat-val val">${sym}${fmt2(toDisplayCcy(invested))}</div></div>
    <div class="stat-card sc-green"><div class="stat-label">Current value</div><div class="stat-val ${cls(pl)} val">${sym}${fmt2(toDisplayCcy(current))}</div></div>
    <div class="stat-card sc-amber"><div class="stat-label">P&amp;L</div><div class="stat-val ${cls(pl)} val">${pl >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(pl)))}</div><div class="stat-sub">${fmtP(ret)}</div></div>
  `;
}

function renderCryptoStats() {
  const { invested, current } = computeWithLive(S.holdings.filter(h => h.type === 'crypto'));
  const pl = current - invested;
  const ret = pct(current, invested);
  const el = document.getElementById('cryptoStats');
  if (!el) return;
  const sym = displayCcySymbol();
  el.className = 'investment-stat-row';
  el.innerHTML = `
    <div class="stat-card sc-accent"><div class="stat-label">Crypto invested</div><div class="stat-val val">${sym}${fmt2(toDisplayCcy(invested))}</div></div>
    <div class="stat-card sc-green"><div class="stat-label">Current value</div><div class="stat-val ${cls(pl)} val">${sym}${fmt2(toDisplayCcy(current))}</div></div>
    <div class="stat-card sc-amber"><div class="stat-label">P&amp;L</div><div class="stat-val ${cls(pl)} val">${pl >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(pl)))}</div><div class="stat-sub">${fmtP(ret)}</div></div>
  `;
}

// ─── Thesis toggle ───────────────────────────────────────────────
function toggleThesis(id) {
  const el = document.getElementById(id);
  if (el) el.classList.toggle('open');
}

// ─── Add / edit / sell modals ─────────────────────────────────────
function _addTx({ txtype, date, desc, amount, pnl, notes }) {
  if (!Array.isArray(S.transactions)) S.transactions = [];
  let id = Date.now();
  while (S.transactions.some(tx => String(tx?.id) === String(id))) id += 1;
  S.transactions.unshift({ id, txtype, date, desc, amount, pnl: pnl || 0, notes: notes || '' });
}

function openAddHoldingModal(initialType = 'other') {
  const typeSelect = document.getElementById('qhType');
  if (typeSelect) typeSelect.value = initialType;
  if (typeof updateQuickHoldingFields === 'function') updateQuickHoldingFields();
  const options = document.getElementById('qhAccountOptions');
  const accounts = Array.isArray(S.accounts) ? S.accounts : [];
  if (options) options.innerHTML = accounts.length ? accounts.map(account => `<label class="investment-account-option"><input type="checkbox" value="${escHtml(String(account.id || ''))}" ${account.id ? '' : 'disabled'}><span>${escHtml(account.name)} · ${escHtml(account.provider || account.type)}</span></label>`).join('') : '<p class="field-hint">No accounts available yet. Add accounts on the Accounts & ISAs page.</p>';
  return openModal('addHoldingModal');
}

function updateMainHoldingFields() {
  const type = document.getElementById('hType')?.value || 'stocks';
  const marketAsset = ['stocks', 'etf', 'crypto'].includes(type);
  const wrapperAsset = ['isa', 'pension'].includes(type);
  [['hTickerField', marketAsset], ['hBuyPriceField', marketAsset], ['hSharesField', marketAsset], ['hWrapperField', wrapperAsset], ['hCategoryField', ['property', 'other'].includes(type)], ['hInterestField', type === 'cash']]
    .forEach(([id, visible]) => document.getElementById(id)?.classList.toggle('hidden', !visible));
}

function updateQuickHoldingFields() {
  const type = document.getElementById('qhType')?.value || 'other';
  const show = (id, visible) => { const el = document.getElementById(id); if (el) el.classList.toggle('hidden', !visible); };
  const marketAsset = ['stocks', 'etf', 'crypto'].includes(type);
  show('qhTickerField', marketAsset);
  show('qhUnitsField', marketAsset);
  show('qhWrapperField', ['isa', 'pension'].includes(type));
  show('qhCategoryField', ['property', 'other'].includes(type));
  show('qhInterestField', type === 'cash');
  const category = document.getElementById('qhCategory');
  if (category) {
    if (type === 'property' && !category.value) category.value = 'Property';
    if (type !== 'property' && category.value === 'Property') category.value = '';
  }
  const ticker = document.getElementById('qhTicker');
  if (ticker) ticker.placeholder = type === 'crypto' ? 'BTC / ETH' : 'AAPL / VUSA.L';
  const units = document.getElementById('qhUnits');
  if (units) units.placeholder = type === 'crypto' ? 'Number of coins' : 'Number of shares / units';
}

function nextHoldingId() {
  const ids = (Array.isArray(S.holdings) ? S.holdings : []).map(h => Number(h.id)).filter(Number.isFinite);
  return Math.max(Date.now(), ...ids.map(id => id + 1));
}

function refreshInvestmentViews() {
  renderHoldingsWithLive();
  renderInvestmentStats();
  renderStocksStats();
  renderCryptoStats();
  if (typeof renderOtherStats === 'function') renderOtherStats();
  renderPortfolioSnapshot();
  if (typeof renderInvestmentHistory === 'function') renderInvestmentHistory();
  renderOverview();
  renderOverviewCharts();
  renderClosed();
  renderDividends();
}

function quickAddHoldingFromModal() {
  if (!Array.isArray(S.holdings)) S.holdings = [];
  const field = id => document.getElementById(id);
  const name = (field('qhName')?.value || '').trim();
  const ticker = (field('qhTicker')?.value || '').trim().toUpperCase();
  const type = field('qhType')?.value || 'other';
  const investedRaw = field('qhInvested')?.value || '';
  const currentRaw = field('qhCurrent')?.value || '';
  const investedParsed = investedRaw.trim() ? parseMoney(investedRaw) : NaN;
  const currentParsed = currentRaw.trim() ? parseMoney(currentRaw) : NaN;
  const buyDate = field('qhBuyDate')?.value || new Date().toISOString().slice(0, 10);
  const units = field('qhUnits')?.value || '';
  const wrapper = ['isa', 'pension'].includes(type) ? (field('qhWrapper')?.value || '') : '';
  const category = ['property', 'other'].includes(type) ? (field('qhCategory')?.value || '') : '';
  const interestRate = type === 'cash' ? Number(field('qhInterest')?.value || 0) : 0;
  if (!name) { window.setFormFieldError?.('qhName', 'Enter the holding name.'); toast('Enter a holding name.'); field('qhName')?.focus(); return false; }
  if ((investedRaw.trim() && !Number.isFinite(investedParsed)) || (currentRaw.trim() && !Number.isFinite(currentParsed))) { toast('Enter valid numbers for invested and current value.'); return false; }
  if (Number.isNaN(investedParsed) && Number.isNaN(currentParsed)) { toast('Enter either the amount invested or the current value.'); field('qhInvested')?.focus(); return false; }
  if ((!Number.isNaN(investedParsed) && investedParsed < 0) || (!Number.isNaN(currentParsed) && currentParsed < 0)) { toast('Investment values cannot be negative.'); return false; }
  const invested = Number.isNaN(investedParsed) ? currentParsed : investedParsed;
  const current = Number.isNaN(currentParsed) ? invested : currentParsed;
  const linkedAccountIds = [...document.querySelectorAll('#qhAccountOptions input[type="checkbox"]:checked')].map(input => String(input.value)).filter(Boolean);
  const holding = { id: nextHoldingId(), name, ticker: ['stocks','etf','crypto'].includes(type) ? ticker : '', type, invested, current, buyDate, linkedAccountIds, notes: '', thesis: '', ...(units ? { shares: units } : {}), ...(wrapper ? { wrapper } : {}), ...(category ? { category } : {}), ...(type === 'cash' ? { interestRate } : {}) };
  S.holdings.push(holding);
  _addTx({ txtype: 'buy', date: buyDate, desc: 'Added ' + name + (ticker ? ' (' + ticker + ')' : ''), amount: invested, pnl: 0, notes: linkedAccountIds.length ? 'Linked account IDs: ' + linkedAccountIds.join(', ') : '' });
  save();
  closeModal('addHoldingModal');
  ['qhName', 'qhTicker', 'qhInvested', 'qhCurrent', 'qhBuyDate', 'qhUnits'].forEach(id => { const input = field(id); if (input) input.value = ''; });
  document.querySelectorAll('#qhAccountOptions input[type="checkbox"]').forEach(input => { input.checked = false; });
  const qhType = document.getElementById('qhType'); if (qhType) qhType.value = 'other';
  ['qhWrapper','qhCategory','qhInterest'].forEach(id => { const input = field(id); if (input) input.value = ''; });
  if (typeof updateQuickHoldingFields === 'function') updateQuickHoldingFields();
  if (typeof updateMainHoldingFields === 'function') updateMainHoldingFields();
  refreshInvestmentViews();
  toast('Added ' + name);
  return true;
}
function addHolding() {
  if (!Array.isArray(S.holdings)) S.holdings = [];
  const field = id => document.getElementById(id);
  const name = (field('hName')?.value || '').trim();
  const type = field('hType')?.value || 'stocks';
  const marketAsset = ['stocks', 'etf', 'crypto'].includes(type);
  const wrapperAsset = ['isa', 'pension'].includes(type);
  const ticker = marketAsset ? (field('hTicker')?.value || '').trim().toUpperCase() : '';
  const invested = parseMoney(field('hInvested')?.value || '');
  const currentRaw = field('hCurrent')?.value || '';
  const currentParsed = currentRaw.trim() ? parseMoney(currentRaw) : NaN;
  const buyPrice = marketAsset ? (field('hBuyPrice')?.value || '') : '';
  const shares = marketAsset ? (field('hShares')?.value || '') : '';
  const buyDate = field('hBuyDate')?.value || new Date().toISOString().slice(0, 10);
  const wrapper = wrapperAsset ? (field('hWrapper')?.value || '') : '';
  const category = ['property', 'other'].includes(type) ? (field('hCategory')?.value || '') : '';
  const interestRate = type === 'cash' ? Number(field('hInterest')?.value || 0) : 0;
  const notes = field('hNotes')?.value || '';
  const thesis = field('hThesis')?.value || '';
  if (!name) { toast('Enter a holding name.'); field('hName')?.focus(); return false; }
  if (!Number.isFinite(invested) || invested < 0) { toast('Enter a valid amount invested (zero is allowed).'); field('hInvested')?.focus(); return false; }
  if ((currentRaw.trim() && !Number.isFinite(currentParsed)) || (!Number.isNaN(currentParsed) && currentParsed < 0)) { toast('Enter a valid current value.'); field('hCurrent')?.focus(); return false; }
  const current = Number.isNaN(currentParsed) ? invested : currentParsed;
  S.holdings.push({ id: nextHoldingId(), name, ticker, type, invested, current, buyPrice, shares, buyDate, wrapper, category, interestRate, notes, thesis, linkedAccountIds: [] });
  _addTx({ txtype: 'buy', date: buyDate, desc: `Bought ${name}${ticker ? ' (' + ticker + ')' : ''}`, amount: invested, pnl: 0, notes });
  save();
  ['hName', 'hTicker', 'hInvested', 'hCurrent', 'hBuyPrice', 'hShares', 'hBuyDate', 'hCategory', 'hInterest', 'hNotes', 'hThesis'].forEach(id => { const el = field(id); if (el) el.value = ''; });
  if (field('hType')) field('hType').value = 'stocks';
  if (field('hWrapper')) field('hWrapper').value = '';
  if (typeof updateMainHoldingFields === 'function') updateMainHoldingFields();
  refreshInvestmentViews();
  toast(`Added ${name}`);
  return true;
}

function addInlineHolding(kind) {
  if (!Array.isArray(S.holdings)) S.holdings = [];
  const prefix = kind === 'crypto' ? 'cryptoInline' : 'stockInline';
  const field = suffix => document.getElementById(prefix + suffix);
  const name = (field('Name')?.value || '').trim();
  const ticker = (field('Ticker')?.value || '').trim().toUpperCase();
  const investedRaw = field('Invested')?.value || '';
  const currentRaw = field('Current')?.value || '';
  const investedParsed = investedRaw.trim() ? parseMoney(investedRaw) : NaN;
  const currentParsed = currentRaw.trim() ? parseMoney(currentRaw) : NaN;
  const shares = field('Shares')?.value || '';
  if (!name) { toast(`Enter a ${kind === 'crypto' ? 'token' : 'stock'} name.`); field('Name')?.focus(); return false; }
  if ((investedRaw.trim() && !Number.isFinite(investedParsed)) || (currentRaw.trim() && !Number.isFinite(currentParsed))) { toast('Enter valid numbers for invested and current value.'); return false; }
  if (Number.isNaN(investedParsed) && Number.isNaN(currentParsed)) { toast('Enter either invested amount or current value.'); field('Invested')?.focus(); return false; }
  if ((!Number.isNaN(investedParsed) && investedParsed < 0) || (!Number.isNaN(currentParsed) && currentParsed < 0)) { toast('Investment values cannot be negative.'); return false; }
  const invested = Number.isNaN(investedParsed) ? currentParsed : investedParsed;
  const current = Number.isNaN(currentParsed) ? invested : currentParsed;
  const buyDate = new Date().toISOString().slice(0, 10);
  S.holdings.push({ id: nextHoldingId(), name, ticker, type: kind, invested, current, shares, buyDate, wrapper: kind === 'stocks' ? 'GIA' : '', notes: '', thesis: '', linkedAccountIds: [] });
  _addTx({ txtype: 'buy', date: buyDate, desc: `Bought ${name}${ticker ? ' (' + ticker + ')' : ''}`, amount: invested, pnl: 0, notes: 'Inline entry' });
  ['Name', 'Ticker', 'Invested', 'Current', 'Shares'].forEach(suffix => { const el = field(suffix); if (el) el.value = ''; });
  save();
  refreshInvestmentViews();
  toast(`Added ${name}`);
  return true;
}

function _holdingIdMatches(holding, id) {
  return holding && id != null && String(holding.id) === String(id);
}

function _findHoldingById(id) {
  return (Array.isArray(S.holdings) ? S.holdings : []).find(h => _holdingIdMatches(h, id));
}

function deleteHolding(id) {
  const idx = (Array.isArray(S.holdings) ? S.holdings : []).findIndex(h => _holdingIdMatches(h, id));
  if (idx === -1) return;
  const deleted = S.holdings.splice(idx, 1)[0];
  window._lastDeletedHolding = { item: deleted, index: idx };
  save(); renderHoldings(); renderOverview(); renderStocksHoldings(); renderCryptoHoldings(); renderOverviewCharts(); renderPortfolioSnapshot(); renderHeatmap(); toast('Holding deleted');
}

function deleteClosedHolding(i) {
  const deleted = S.closedHoldings.splice(i, 1)[0];
  window._lastDeletedClosedHolding = { item: deleted, index: i };
  save(); renderClosed(); toast('Deleted');
}

function moveHoldingUp(i) {
  if (i <= 0) return;
  [S.holdings[i], S.holdings[i - 1]] = [S.holdings[i - 1], S.holdings[i]];
  save(); renderHoldings(); renderStocksHoldings(); renderCryptoHoldings(); toast('Moved up');
}

function moveHoldingDown(i) {
  if (i >= S.holdings.length - 1) return;
  [S.holdings[i], S.holdings[i + 1]] = [S.holdings[i + 1], S.holdings[i]];
  save(); renderHoldings(); renderStocksHoldings(); renderCryptoHoldings(); toast('Moved down');
}

function updateEditHoldingFields() {
  const type = document.getElementById('em-type')?.value || 'other';
  const show = (selector, visible) => document.querySelectorAll(selector).forEach(el => el.classList.toggle('hidden', !visible));
  const marketAsset = ['stocks', 'etf', 'crypto'].includes(type);
  show('.em-ticker-field', marketAsset);
  show('.em-units-field', marketAsset);
  show('.em-buyprice-field', marketAsset);
  show('.em-wrapper-field', ['isa', 'pension'].includes(type));
  show('.em-category-field', ['property', 'other'].includes(type));
  show('.em-interest-field', type === 'cash');
}

function openEditHolding(id) {
  const h = _findHoldingById(id);
  if (!h) { toast('This holding could not be found. Refresh the page and try again.'); return; }
  editingId = h.id;
  const editGrid = document.getElementById('editFormGrid');
  if (!editGrid) { toast('The holding editor is unavailable. Please refresh the page.'); return; }
  editGrid.innerHTML = `
    <div class="ff"><label>Name</label><input type="text" id="em-name" value="${escHtml(h.name)}"/></div>
    <div class="ff em-ticker-field"><label>Ticker / symbol</label><input type="text" id="em-ticker" value="${escHtml(h.ticker || '')}"/></div>
    <div class="ff"><label>Type</label>
      <select id="em-type" onchange="updateEditHoldingFields()">${['stocks', 'isa', 'etf', 'crypto', 'cash', 'pension', 'property', 'other'].map(t => `<option value="${t}"${h.type === t ? ' selected' : ''}>${t}</option>`).join('')}</select>
    </div>
    <div class="ff money-field"><label>Invested</label><input type="text" id="em-invested" value="${h.invested.toLocaleString('en-GB')}" oninput="formatMoney(this)"/><span class="currency">£</span></div>
    <div class="ff money-field"><label>Current value</label><input type="text" id="em-current" value="${h.current.toLocaleString('en-GB')}" oninput="formatMoney(this)"/><span class="currency">£</span></div>
    <div class="ff money-field"><label>Buy price / unit</label><input type="text" id="em-buyprice" value="${h.buyPrice ? parseFloat(h.buyPrice).toLocaleString('en-GB') : ''}" oninput="formatMoney(this)"/><span class="currency">£</span></div>
    <div class="ff em-units-field"><label>Shares / units</label><input type="number" id="em-shares" value="${h.shares || ''}" step="any"/></div>
    <div class="ff"><label>Buy date</label><input type="date" id="em-buydate" value="${h.buyDate || ''}"/></div>
    <div class="ff em-wrapper-field"><label>Wrapper</label>
      <select id="em-wrapper">${['', 'ISA', 'SIPP', 'GIA', 'LISA'].map(w => `<option value="${w}"${h.wrapper === w ? ' selected' : ''}>${w || 'None'}</option>`).join('')}</select>
    </div>
    <div class="ff em-category-field"><label>Asset category</label><select id="em-category"><option value="">Choose category</option>${['Property','Vehicle','Art','Collectible','Business','Other'].map(v => `<option value="${v}"${(h.category || (h.type === 'property' ? 'Property' : '')) === v ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="ff em-interest-field"><label>Interest rate (%)</label><input type="number" id="em-interest" min="0" step="0.01" value="${h.interestRate || ''}"/></div>
    <div class="ff full-col"><label>Notes</label><textarea id="em-notes">${escHtml(h.notes || '')}</textarea></div>
    <details class="ff full-col investment-account-disclosure"><summary>Linked account(s) <span class="field-hint">Optional · expand to manage</span></summary><div id="em-account-options" class="investment-account-options">${S.accounts.map(account => `<label class="investment-account-option"><input type="checkbox" value="${account.id || ''}" ${(h.linkedAccountIds || []).includes(String(account.id || '')) ? 'checked' : ''}><span>${escHtml(account.name)} · ${escHtml(account.provider || account.type)}</span></label>`).join('')}</div></details>
    <div class="ff full-col"><label>Investment thesis</label><textarea id="em-thesis" placeholder="Why do you hold this? Target price, catalyst…">${escHtml(h.thesis || '')}</textarea></div>
  `;
  ['editSellPrice', 'editSellDate', 'editSellTotal'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  openModal('editModal');
  updateEditHoldingFields();
}

function saveEditHolding() {
  const h = _findHoldingById(editingId);
  if (!h) { toast('This holding could not be found. Close the editor and try again.'); return; }
  const name = document.getElementById('em-name')?.value.trim();
  const invested = parseMoney(document.getElementById('em-invested')?.value || '');
  const current = parseMoney(document.getElementById('em-current')?.value || '');
  if (!name) { toast('Enter a holding name.'); document.getElementById('em-name')?.focus(); return; }
  if (!Number.isFinite(invested) || invested < 0 || !Number.isFinite(current) || current < 0) { toast('Enter valid non-negative invested and current values.'); return; }
  h.name = name;
  h.type = document.getElementById('em-type').value;
  const marketAsset = ['stocks', 'etf', 'crypto'].includes(h.type);
  h.ticker = marketAsset ? (document.getElementById('em-ticker')?.value || '').trim().toUpperCase() : '';
  h.invested = invested;
  h.current = current;
  h.buyPrice = marketAsset ? document.getElementById('em-buyprice').value : '';
  h.shares = marketAsset ? (document.getElementById('em-shares')?.value || '') : '';
  h.buyDate = document.getElementById('em-buydate').value;
  h.wrapper = ['isa', 'pension'].includes(h.type) ? (document.getElementById('em-wrapper')?.value || '') : '';
  h.category = ['property', 'other'].includes(h.type) ? (document.getElementById('em-category')?.value || '') : '';
  h.interestRate = h.type === 'cash' ? Number(document.getElementById('em-interest')?.value || 0) : 0;
  h.notes = document.getElementById('em-notes').value;
  h.thesis = (document.getElementById('em-thesis') || {}).value || '';
  h.linkedAccountIds = [...document.querySelectorAll('#em-account-options input[type="checkbox"]')].filter(input => input.checked).map(input => input.value).filter(Boolean);
  save(); closeModal('editModal'); renderHoldings(); renderStocksHoldings(); renderCryptoHoldings(); renderOverview(); renderOverviewCharts(); renderPortfolioSnapshot(); renderHeatmap(); toast('Saved');
}

function sellHolding() {
  const h = _findHoldingById(editingId);
  if (!h) return;
  const sellPrice = document.getElementById('editSellPrice').value;
  const sellDate = document.getElementById('editSellDate').value || new Date().toISOString().split('T')[0];
  const sellTotalInput = document.getElementById('editSellTotal')?.value ?? '';
  const sellTotal = String(sellTotalInput).trim() === '' ? Number(h.current) : parseMoney(sellTotalInput);
  if (!Number.isFinite(sellTotal) || sellTotal < 0) {
    toast('Enter a valid sale total of £0 or more.');
    return;
  }
  const pl = sellTotal - h.invested;
  S.closedHoldings.push({ ...h, sellPrice, sellDate, soldFor: sellTotal });
  S.holdings = S.holdings.filter(x => !_holdingIdMatches(x, editingId));
  _addTx({ txtype: 'sell', date: sellDate, desc: `Sold ${h.name}${h.ticker ? ' (' + h.ticker + ')' : ''}`, amount: sellTotal, pnl: pl, notes: `Cost: ${fmt(h.invested)} · Proceeds: ${fmt(sellTotal)}` });
  save(); closeModal('editModal'); renderHoldings(); renderStocksHoldings(); renderCryptoHoldings(); renderClosed(); renderOverview(); renderOverviewCharts(); renderPortfolioSnapshot(); renderHeatmap();
  renderInvestmentHistory();
  toast(`Sold ${h.name} · P&L: ${fmtS(pl)}`);
}

// ─── Overview charts (unchanged logic, kept for compatibility) ────
function renderOverviewCharts() {
  const H = S.holdings;
  const isDark = matchMedia('(prefers-color-scheme: dark)').matches;
  const textCol = isDark ? '#b4b2a9' : '#5f5e5a';
  const gridCol = isDark ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.06)';
  const typeColors = { stocks: '#185FA5', crypto: '#534AB7', isa: '#3B6D11', pension: '#BA7517', cash: '#888780', other: '#5F5E5A' };

  const types = [...new Set(H.map(h => h.type))];
  const allocData = types.map(t => {
    const { current } = computeWithLive(H.filter(h => h.type === t));
    return { type: t, val: current };
  });
  const total = allocData.reduce((s, d) => s + d.val, 0);

  if (invAllocDoughnut) invAllocDoughnut.destroy();
  const allocEl = document.getElementById('allocChart');
  if (allocEl) {
    invAllocDoughnut = new Chart(allocEl, {
      type: 'doughnut',
      data: {
        labels: allocData.map(d => d.type),
        datasets: [{ data: allocData.map(d => d.val), backgroundColor: allocData.map(d => typeColors[d.type] || '#888'), borderWidth: 0, hoverOffset: 4 }],
      },
      options: {
        responsive: true, maintainAspectRatio: false, cutout: '68%',
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${c.label}: ${fmt(c.raw)} (${((c.raw / total) * 100).toFixed(0)}%)` } } },
      },
    });
  }

  const legendEl = document.getElementById('allocLegend');
  if (legendEl) {
    legendEl.innerHTML = allocData.map(d => `
      <div class="alloc-row">
        <span class="alloc-label"><span class="alloc-dot" style="background:${typeColors[d.type] || '#888'}"></span>${d.type}</span>
        <div class="alloc-bar-track"><div class="alloc-bar-fill" style="width:${Math.round((d.val / total) * 100)}%;background:${typeColors[d.type] || '#888'};"></div></div>
        <span class="alloc-pct">${Math.round((d.val / total) * 100)}%</span>
      </div>`).join('');
  }

  if (invPlBar) invPlBar.destroy();
  const plEl = document.getElementById('plChart');
  if (plEl) {
    invPlBar = new Chart(plEl, {
      type: 'bar',
      data: {
        labels: H.map(h => h.ticker || h.name.split(' ')[0]),
        datasets: [{
          label: 'P&L',
          data: H.map(h => { const cur = (getLivePrice(h.ticker)?.price * (parseFloat(h.shares) || 1)) || h.current; return cur - h.invested; }),
          backgroundColor: H.map(h => { const cur = (getLivePrice(h.ticker)?.price * (parseFloat(h.shares) || 1)) || h.current; return (cur - h.invested) >= 0 ? '#639922' : '#E24B4A'; }),
          borderRadius: 4, barThickness: 14,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `P&L: ${fmtS(c.raw)}` } } },
        scales: {
          x: { ticks: { color: textCol, font: { size: 11 } }, grid: { display: false } },
          y: { ticks: { color: textCol, font: { size: 11 }, callback: v => (v >= 0 ? '+' : '') + '£' + Math.round(Math.abs(v) / 1000) + 'k' }, grid: { color: gridCol } },
        },
      },
    });
  }
}

// ─── Tab switching ────────────────────────────────────────────────
function invTab(tab, el) {
  document.getElementById('page-investments')?.setAttribute('data-inv-tab', tab);
  document.querySelectorAll('#page-investments .tab-btn').forEach(b => b.classList.remove('active'));
  if (el) el.classList.add('active');
  document.querySelectorAll('#page-investments .tab-pane').forEach(t => t.classList.remove('active'));
  const pane = document.getElementById('invtab-' + tab);
  if (pane) pane.classList.add('active');
  if (tab === 'all') { renderInvestments(); renderInvestmentStats(); }
  if (tab === 'stocks') { renderStocksHoldings(); renderStocksStats(); }
  if (tab === 'crypto') { renderCryptoHoldings(); renderCryptoStats(); }
  if (tab === 'other') { renderOtherHoldings(); renderOtherStats(); }
  if (tab === 'watchlist') { renderPriceGrid(); }
  if (tab === 'closed') { renderClosed(); }
  if (tab === 'heatmap') { renderHeatmap(); }
  if (tab === 'dividends') { renderDividends(); }
  if (tab === 'alerts') { renderAlertsList(); }
}

function setHFilter(f, el) {
  allFilter = f;
  document.querySelectorAll('#invtab-all .filter-btn').forEach(b => b.classList.remove('active'));
  if (el) el.classList.add('active');
  renderInvestments();
}

// ─── Utility formatters ───────────────────────────────────────────
function fmtPrice(p, sym, dec) {
  if (p == null || isNaN(p)) return '—';
  const d = dec !== undefined ? dec : (p < 10 ? 4 : p < 1000 ? 2 : 0);
  return p.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
}
function fmtVol(v) {
  if (!v) return '—';
  if (v >= 1e9) return (v / 1e9).toFixed(1) + 'B';
  if (v >= 1e6) return (v / 1e6).toFixed(1) + 'M';
  if (v >= 1e3) return (v / 1e3).toFixed(0) + 'K';
  return v;
}
function fmt2(n) {
  if (n == null || isNaN(n)) return '—';
  return n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function tickerBadge(t) { return `<span class="ticker-badge">${t}</span>`; }
function pctBadge(ret) { return `<span class="pct-badge ${ret >= 0 ? 'pct-pos' : 'pct-neg'}">${fmtP(ret)}</span>`; }
function emptyRow(cols, msg) {
  return `<tr><td colspan="${cols}"><div class="empty"><div class="ei">◫</div><p>${msg}</p></div></td></tr>`;
}
function escHtml(s) {
  return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ─── CSS injection ────────────────────────────────────────────────
function injectLiveStyles() {
  if (document.getElementById('inv-live-styles')) return;
  const s = document.createElement('style');
  s.id = 'inv-live-styles';
  s.textContent = `
    .live-tag{display:inline-block;background:#EAF3DE;color:#27500A;border-radius:4px;padding:1px 5px;font-size:10px;font-weight:500;margin-left:4px;vertical-align:middle;}
    .pct-badge{display:inline-block;border-radius:4px;padding:2px 6px;font-size:11px;font-weight:500;}
    .pct-pos{background:#EAF3DE;color:#27500A;}
    .pct-neg{background:#FCEBEB;color:#791F1F;}
    .fw6{font-variation-settings:'wght' 600;}
    .ticker-badge{display:inline-block;background:var(--bg,#f1efe8);border:0.5px solid rgba(0,0,0,.1);border-radius:4px;padding:1px 5px;font-size:10px;color:var(--muted,#888);margin-left:4px;vertical-align:middle;}
    .price-card{position:relative;transition:border-color .15s;}
    .price-card.flash-up{animation:flashUp .7s ease;}
    .price-card.flash-dn{animation:flashDn .7s ease;}
    @keyframes flashUp{0%{background:#EAF3DE;}100%{background:inherit;}}
    @keyframes flashDn{0%{background:#FCEBEB;}100%{background:inherit;}}
    .sparkline-wrap{height:38px;margin-top:8px;}
    .sparkline-wrap canvas{width:100%!important;height:38px!important;}
    .range-bar-wrap{margin-top:6px;}
    .range-labels{display:flex;justify-content:space-between;font-size:10px;color:var(--muted,#888);margin-bottom:2px;}
    .range-track{height:3px;background:rgba(0,0,0,.08);border-radius:4px;position:relative;}
    .range-thumb{position:absolute;top:-3px;width:9px;height:9px;border-radius:50%;background:var(--text,#222);border:2px solid var(--surface,#fff);}
    .card-type-badge{font-size:10px;padding:2px 7px;border-radius:12px;font-weight:500;}
    .badge-stock{background:#E6F1FB;color:#0C447C;}
    .badge-crypto{background:#EEEDFE;color:#3C3489;}
    .badge-index{background:#FAEEDA;color:#854F0B;}
    .badge-etf{background:#EAF3DE;color:#27500A;}
    .chg-badge{font-size:11px;font-weight:500;padding:2px 6px;border-radius:4px;}
    .chg-up{background:#EAF3DE;color:#27500A;}
    .chg-dn{background:#FCEBEB;color:#791F1F;}
    .alloc-row{display:flex;align-items:center;justify-content:space-between;font-size:12px;gap:6px;margin-bottom:5px;}
    .alloc-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0;display:inline-block;}
    .alloc-label{display:flex;align-items:center;gap:5px;min-width:64px;color:var(--muted,#888);}
    .alloc-bar-track{flex:1;background:rgba(0,0,0,.07);border-radius:4px;height:4px;}
    .alloc-bar-fill{height:4px;border-radius:4px;}
    .alloc-pct{font-weight:500;min-width:28px;text-align:right;}
    .mkt-card{background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:10px 14px;}
    .mkt-label{font-size:10px;color:var(--muted);text-transform:uppercase;letter-spacing:.4px;margin-bottom:4px;font-variation-settings:'wght' 600;}
    .mkt-val{font-size:16px;font-variation-settings:'wght' 700;font-variant-numeric:tabular-nums;}
    .mkt-sub{font-size:11px;margin-top:2px;}
    .ticker-tape{overflow:hidden;border-top:1px solid var(--border);border-bottom:1px solid var(--border);padding:5px 0;background:var(--surface2);margin-bottom:18px;user-select:none;}
    .ticker-inner{display:flex;white-space:nowrap;animation:tickerScroll 35s linear infinite;}
    .ticker-inner:hover{animation-play-state:paused;}
    .ticker-item{display:inline-flex;align-items:center;gap:6px;padding:0 20px;font-size:12px;border-right:1px solid var(--border);}
    .ticker-sym{font-variation-settings:'wght' 700;}
    .ticker-price{font-variant-numeric:tabular-nums;}
    .ticker-chg{font-size:11px;}
    .up{color:var(--green,#0a8f5c);}
    .dn{color:var(--red,#cc3333);}
    @keyframes tickerScroll{from{transform:translateX(0);}to{transform:translateX(-50%);}}
    .loading-card{border:1px solid var(--border);border-radius:12px;padding:16px;background:var(--surface);}
    @keyframes shimmer{0%,100%{opacity:.4;}50%{opacity:.9;}}
    .loading-bar{height:10px;background:var(--border2);border-radius:4px;margin-bottom:8px;animation:shimmer 1.5s infinite;}
    .loading-bar.wide{width:80%;}
    .loading-bar.short{width:50%;}
    .loading-bar.price{height:20px;width:65%;}
    .investment-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:18px;}
  `;
  document.head.appendChild(s);
}

// ─── Init ─────────────────────────────────────────────────────────
function initInvestments() {
  injectLiveStyles();
  if (!S.dividends) S.dividends = [];
  if (!S.watchlist) S.watchlist = [];
  if (!S.closedHoldings) S.closedHoldings = [];
  const bdEl = document.getElementById('hBuyDate');
  if (bdEl && !bdEl.value) bdEl.value = new Date().toISOString().split('T')[0];
  // No FX provider or currency selector is configured; render stored GBP values.
  fetchAllLivePrices();
  startLiveRefresh();
}
].includes(item.currency) ? item.currency : 'GBP';
    return { sym, name: String((typeof item === 'object' && item?.name) || sym), type, currency };
  }).filter(Boolean);
  const allWatched = [...WATCHED_SYMBOLS, ...watchlistSyms.filter(w => !WATCHED_SYMBOLS.find(x => x.sym === w.sym))];
  const filtered = type === 'all' ? allWatched
    : type === 'stocks' ? allWatched.filter(w => w.type === 'stock' || w.type === 'etf')
    : type === 'crypto' ? allWatched.filter(w => w.type === 'crypto')
    : allWatched.filter(w => w.type === 'index');
  Object.values(sparkCharts).forEach(c => { try { c.destroy(); } catch {} });
  sparkCharts = {};
  grid.innerHTML = filtered.map(w => {
    const d = livePrices[w.sym];
    const id = w.sym.replace(/[^a-zA-Z0-9_-]/g, '_');
    const currency = d?.currency || (w.currency === '$' ? 'USD' : 'GBP');
    const symbol = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '£';
    const isUserWatch = (S.watchlist || []).some(x => (typeof x === 'string' ? x : x.sym) === w.sym);
    const watchBtn = isUserWatch
      ? `<button class="icon-btn del" onclick="removeFromWatchlist('${w.sym}')" title="Remove">✕</button>`
      : `<button class="icon-btn" onclick="addToWatchlist('${w.sym}')" title="Add to watchlist">+</button>`;
    return `<div class="price-card">
      <div class="card-top"><div><div class="card-sym">${w.sym}</div><div class="card-name">${w.name}</div></div><div>${watchBtn}</div></div>
      <div class="card-price">${d ? symbol + fmtPrice(d.price, w.sym) : 'No price entered'}</div>
      <div class="card-vol" style="margin:6px 0 10px;">${d?.updatedAt ? 'Updated ' + new Date(d.updatedAt).toLocaleString('en-GB') : 'Enter your latest price below'}</div>
      <div style="display:flex;gap:6px;align-items:center;">
        <select id="manual-currency-${id}" aria-label="Currency" style="width:76px;"><option value="GBP" ${currency === 'GBP' ? 'selected' : ''}>GBP £</option><option value="USD" ${currency === 'USD' ? 'selected' : ''}>USD $</option><option value="EUR" ${currency === 'EUR' ? 'selected' : ''}>EUR €</option></select>
        <input id="manual-price-${id}" type="number" min="0" step="any" placeholder="Enter price" value="${d ? d.price : ''}" aria-label="Manual price for ${w.name}" style="min-width:0;width:100%;" />
        <button class="btn btn-primary btn-sm" onclick="saveManualPrice('${w.sym}')">Save</button>
      </div>
    </div>`;
  }).join('') || '<p class="text-muted">No symbols in this view.</p>';
}

// ─── Watchlist add / remove ───────────────────────────────────────
function addWatchTicker() {
  const input = document.getElementById('watchTicker');
  if (!input) return;
  const sym = input.value.trim().toUpperCase();
  if (!sym) { toast('Enter a ticker symbol.'); return; }
  if (!S.watchlist) S.watchlist = [];
  if (S.watchlist.find(w => w.sym === sym)) { toast(`${sym} already in watchlist.`); return; }
  S.watchlist.push({ sym, name: sym, type: 'stock', currency: '$' });
  save();
  input.value = '';
  toast(`Added ${sym} to watchlist. Enter its price below.`);
  renderPriceGrid();
}

function addToWatchlist(sym) {
  if (!S.watchlist) S.watchlist = [];
  if (S.watchlist.some(w => (typeof w === 'string' ? w : w.sym) === sym)) return;
  const meta = WATCHED_SYMBOLS.find(w => w.sym === sym);
  S.watchlist.push(meta || { sym, name: sym, type: 'stock', currency: '$' });
  save();
  toast(`${sym} added to watchlist`);
  renderPriceGrid();
}

function removeFromWatchlist(sym) {
  S.watchlist = (S.watchlist || []).filter(w => (typeof w === 'string' ? w : w.sym) !== sym);
  save();
  toast(`${sym} removed from watchlist`);
  renderPriceGrid();
}

// ─── Stats cards ──────────────────────────────────────────────────
function marketPriceInGBP(quote) {
  const price = Number(quote?.price);
  if (!Number.isFinite(price)) return 0;
  // Holdings are stored in GBP. Reuse the dashboard's stated USD display
  // conversion estimate when a quote is returned in dollars.
  return quote?.currency === 'USD' && Number(fxRate) > 0 ? price / fxRate : price;
}

function computeWithLive(holdings) {
  return (Array.isArray(holdings) ? holdings : []).reduce((acc, h) => {
    if (!h || typeof h !== 'object') return acc;
    const invested = Number(h.invested) || 0;
    const storedCurrent = Number(h.current) || 0;
    const live = getLivePrice(h.ticker);
    const shares = Number.parseFloat(h.shares) || 1;
    const cur = live ? marketPriceInGBP(live) * shares : storedCurrent;
    acc.invested += invested;
    acc.current += Number.isFinite(cur) ? cur : 0;
    return acc;
  }, { invested: 0, current: 0 });
}

function getLivePrice(ticker) {
  if (!ticker) return null;
  const sym = ticker.toUpperCase();
  return livePrices[sym] || livePrices[sym + '-USD'] || livePrices[sym + '.L'] || null;
}

function renderInvestmentStats() {
  const { invested, current } = computeWithLive(S.holdings);
  const pl = current - invested;
  const ret = pct(current, invested);
  const el = document.getElementById('investmentStats');
  if (!el) return;
  const sym = displayCcySymbol();
  el.className = 'investment-stat-row';
  el.innerHTML = `
    <div class="stat-card sc-accent"><div class="stat-label">Total invested</div><div class="stat-val val">${sym}${fmt2(toDisplayCcy(invested))}</div></div>
    <div class="stat-card sc-green"><div class="stat-label">Portfolio value</div><div class="stat-val ${cls(pl)} val">${sym}${fmt2(toDisplayCcy(current))}</div></div>
    <div class="stat-card sc-amber"><div class="stat-label">Total P&amp;L</div><div class="stat-val ${cls(pl)} val">${pl >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(pl)))}</div><div class="stat-sub">${fmtP(ret)}</div></div>
  `;
}
function renderOtherStats() {
  const { invested, current } = computeWithLive(S.holdings.filter(h => !['stocks','etf','crypto'].includes(h.type)));
  const pl = current - invested;
  const el = document.getElementById('otherStats');
  if (!el) return;
  const sym = displayCcySymbol();
  el.className = 'investment-stat-row';
  el.innerHTML = `
    <div class="stat-card sc-accent"><div class="stat-label">Other assets cost</div><div class="stat-val val">${sym}${fmt2(toDisplayCcy(invested))}</div></div>
    <div class="stat-card sc-green"><div class="stat-label">Current value</div><div class="stat-val ${cls(pl)} val">${sym}${fmt2(toDisplayCcy(current))}</div></div>
    <div class="stat-card sc-amber"><div class="stat-label">Gain / loss</div><div class="stat-val ${cls(pl)} val">${pl >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(pl)))}</div></div>
  `;
}

function renderStocksStats() {
  const { invested, current } = computeWithLive(S.holdings.filter(h => h.type === 'stocks' || h.type === 'etf'));
  const pl = current - invested;
  const ret = pct(current, invested);
  const el = document.getElementById('stocksStats');
  if (!el) return;
  const sym = displayCcySymbol();
  el.className = 'investment-stat-row';
  el.innerHTML = `
    <div class="stat-card sc-accent"><div class="stat-label">Stocks invested</div><div class="stat-val val">${sym}${fmt2(toDisplayCcy(invested))}</div></div>
    <div class="stat-card sc-green"><div class="stat-label">Current value</div><div class="stat-val ${cls(pl)} val">${sym}${fmt2(toDisplayCcy(current))}</div></div>
    <div class="stat-card sc-amber"><div class="stat-label">P&amp;L</div><div class="stat-val ${cls(pl)} val">${pl >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(pl)))}</div><div class="stat-sub">${fmtP(ret)}</div></div>
  `;
}

function renderCryptoStats() {
  const { invested, current } = computeWithLive(S.holdings.filter(h => h.type === 'crypto'));
  const pl = current - invested;
  const ret = pct(current, invested);
  const el = document.getElementById('cryptoStats');
  if (!el) return;
  const sym = displayCcySymbol();
  el.className = 'investment-stat-row';
  el.innerHTML = `
    <div class="stat-card sc-accent"><div class="stat-label">Crypto invested</div><div class="stat-val val">${sym}${fmt2(toDisplayCcy(invested))}</div></div>
    <div class="stat-card sc-green"><div class="stat-label">Current value</div><div class="stat-val ${cls(pl)} val">${sym}${fmt2(toDisplayCcy(current))}</div></div>
    <div class="stat-card sc-amber"><div class="stat-label">P&amp;L</div><div class="stat-val ${cls(pl)} val">${pl >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(pl)))}</div><div class="stat-sub">${fmtP(ret)}</div></div>
  `;
}

// ─── Thesis toggle ───────────────────────────────────────────────
function toggleThesis(id) {
  const el = document.getElementById(id);
  if (el) el.classList.toggle('open');
}

// ─── Add / edit / sell modals ─────────────────────────────────────
function _addTx({ txtype, date, desc, amount, pnl, notes }) {
  if (!Array.isArray(S.transactions)) S.transactions = [];
  let id = Date.now();
  while (S.transactions.some(tx => String(tx?.id) === String(id))) id += 1;
  S.transactions.unshift({ id, txtype, date, desc, amount, pnl: pnl || 0, notes: notes || '' });
}

function openAddHoldingModal(initialType = 'other') {
  const typeSelect = document.getElementById('qhType');
  if (typeSelect) typeSelect.value = initialType;
  if (typeof updateQuickHoldingFields === 'function') updateQuickHoldingFields();
  const options = document.getElementById('qhAccountOptions');
  const accounts = Array.isArray(S.accounts) ? S.accounts : [];
  if (options) options.innerHTML = accounts.length ? accounts.map(account => `<label class="investment-account-option"><input type="checkbox" value="${escHtml(String(account.id || ''))}" ${account.id ? '' : 'disabled'}><span>${escHtml(account.name)} · ${escHtml(account.provider || account.type)}</span></label>`).join('') : '<p class="field-hint">No accounts available yet. Add accounts on the Accounts & ISAs page.</p>';
  return openModal('addHoldingModal');
}

function updateMainHoldingFields() {
  const type = document.getElementById('hType')?.value || 'stocks';
  const marketAsset = ['stocks', 'etf', 'crypto'].includes(type);
  const wrapperAsset = ['isa', 'pension'].includes(type);
  [['hTickerField', marketAsset], ['hBuyPriceField', marketAsset], ['hSharesField', marketAsset], ['hWrapperField', wrapperAsset], ['hCategoryField', ['property', 'other'].includes(type)], ['hInterestField', type === 'cash']]
    .forEach(([id, visible]) => document.getElementById(id)?.classList.toggle('hidden', !visible));
}

function updateQuickHoldingFields() {
  const type = document.getElementById('qhType')?.value || 'other';
  const show = (id, visible) => { const el = document.getElementById(id); if (el) el.classList.toggle('hidden', !visible); };
  const marketAsset = ['stocks', 'etf', 'crypto'].includes(type);
  show('qhTickerField', marketAsset);
  show('qhUnitsField', marketAsset);
  show('qhWrapperField', ['isa', 'pension'].includes(type));
  show('qhCategoryField', ['property', 'other'].includes(type));
  show('qhInterestField', type === 'cash');
  const category = document.getElementById('qhCategory');
  if (category) {
    if (type === 'property' && !category.value) category.value = 'Property';
    if (type !== 'property' && category.value === 'Property') category.value = '';
  }
  const ticker = document.getElementById('qhTicker');
  if (ticker) ticker.placeholder = type === 'crypto' ? 'BTC / ETH' : 'AAPL / VUSA.L';
  const units = document.getElementById('qhUnits');
  if (units) units.placeholder = type === 'crypto' ? 'Number of coins' : 'Number of shares / units';
}

function nextHoldingId() {
  const ids = (Array.isArray(S.holdings) ? S.holdings : []).map(h => Number(h.id)).filter(Number.isFinite);
  return Math.max(Date.now(), ...ids.map(id => id + 1));
}

function refreshInvestmentViews() {
  renderHoldingsWithLive();
  renderInvestmentStats();
  renderStocksStats();
  renderCryptoStats();
  if (typeof renderOtherStats === 'function') renderOtherStats();
  renderPortfolioSnapshot();
  if (typeof renderInvestmentHistory === 'function') renderInvestmentHistory();
  renderOverview();
  renderOverviewCharts();
  renderClosed();
  renderDividends();
}

function quickAddHoldingFromModal() {
  if (!Array.isArray(S.holdings)) S.holdings = [];
  const field = id => document.getElementById(id);
  const name = (field('qhName')?.value || '').trim();
  const ticker = (field('qhTicker')?.value || '').trim().toUpperCase();
  const type = field('qhType')?.value || 'other';
  const investedRaw = field('qhInvested')?.value || '';
  const currentRaw = field('qhCurrent')?.value || '';
  const investedParsed = investedRaw.trim() ? parseMoney(investedRaw) : NaN;
  const currentParsed = currentRaw.trim() ? parseMoney(currentRaw) : NaN;
  const buyDate = field('qhBuyDate')?.value || new Date().toISOString().slice(0, 10);
  const units = field('qhUnits')?.value || '';
  const wrapper = ['isa', 'pension'].includes(type) ? (field('qhWrapper')?.value || '') : '';
  const category = ['property', 'other'].includes(type) ? (field('qhCategory')?.value || '') : '';
  const interestRate = type === 'cash' ? Number(field('qhInterest')?.value || 0) : 0;
  if (!name) { window.setFormFieldError?.('qhName', 'Enter the holding name.'); toast('Enter a holding name.'); field('qhName')?.focus(); return false; }
  if ((investedRaw.trim() && !Number.isFinite(investedParsed)) || (currentRaw.trim() && !Number.isFinite(currentParsed))) { toast('Enter valid numbers for invested and current value.'); return false; }
  if (Number.isNaN(investedParsed) && Number.isNaN(currentParsed)) { toast('Enter either the amount invested or the current value.'); field('qhInvested')?.focus(); return false; }
  if ((!Number.isNaN(investedParsed) && investedParsed < 0) || (!Number.isNaN(currentParsed) && currentParsed < 0)) { toast('Investment values cannot be negative.'); return false; }
  const invested = Number.isNaN(investedParsed) ? currentParsed : investedParsed;
  const current = Number.isNaN(currentParsed) ? invested : currentParsed;
  const linkedAccountIds = [...document.querySelectorAll('#qhAccountOptions input[type="checkbox"]:checked')].map(input => String(input.value)).filter(Boolean);
  const holding = { id: nextHoldingId(), name, ticker: ['stocks','etf','crypto'].includes(type) ? ticker : '', type, invested, current, buyDate, linkedAccountIds, notes: '', thesis: '', ...(units ? { shares: units } : {}), ...(wrapper ? { wrapper } : {}), ...(category ? { category } : {}), ...(type === 'cash' ? { interestRate } : {}) };
  S.holdings.push(holding);
  _addTx({ txtype: 'buy', date: buyDate, desc: 'Added ' + name + (ticker ? ' (' + ticker + ')' : ''), amount: invested, pnl: 0, notes: linkedAccountIds.length ? 'Linked account IDs: ' + linkedAccountIds.join(', ') : '' });
  save();
  closeModal('addHoldingModal');
  ['qhName', 'qhTicker', 'qhInvested', 'qhCurrent', 'qhBuyDate', 'qhUnits'].forEach(id => { const input = field(id); if (input) input.value = ''; });
  document.querySelectorAll('#qhAccountOptions input[type="checkbox"]').forEach(input => { input.checked = false; });
  const qhType = document.getElementById('qhType'); if (qhType) qhType.value = 'other';
  ['qhWrapper','qhCategory','qhInterest'].forEach(id => { const input = field(id); if (input) input.value = ''; });
  if (typeof updateQuickHoldingFields === 'function') updateQuickHoldingFields();
  if (typeof updateMainHoldingFields === 'function') updateMainHoldingFields();
  refreshInvestmentViews();
  toast('Added ' + name);
  return true;
}
function addHolding() {
  if (!Array.isArray(S.holdings)) S.holdings = [];
  const field = id => document.getElementById(id);
  const name = (field('hName')?.value || '').trim();
  const type = field('hType')?.value || 'stocks';
  const marketAsset = ['stocks', 'etf', 'crypto'].includes(type);
  const wrapperAsset = ['isa', 'pension'].includes(type);
  const ticker = marketAsset ? (field('hTicker')?.value || '').trim().toUpperCase() : '';
  const invested = parseMoney(field('hInvested')?.value || '');
  const currentRaw = field('hCurrent')?.value || '';
  const currentParsed = currentRaw.trim() ? parseMoney(currentRaw) : NaN;
  const buyPrice = marketAsset ? (field('hBuyPrice')?.value || '') : '';
  const shares = marketAsset ? (field('hShares')?.value || '') : '';
  const buyDate = field('hBuyDate')?.value || new Date().toISOString().slice(0, 10);
  const wrapper = wrapperAsset ? (field('hWrapper')?.value || '') : '';
  const category = ['property', 'other'].includes(type) ? (field('hCategory')?.value || '') : '';
  const interestRate = type === 'cash' ? Number(field('hInterest')?.value || 0) : 0;
  const notes = field('hNotes')?.value || '';
  const thesis = field('hThesis')?.value || '';
  if (!name) { toast('Enter a holding name.'); field('hName')?.focus(); return false; }
  if (!Number.isFinite(invested) || invested < 0) { toast('Enter a valid amount invested (zero is allowed).'); field('hInvested')?.focus(); return false; }
  if ((currentRaw.trim() && !Number.isFinite(currentParsed)) || (!Number.isNaN(currentParsed) && currentParsed < 0)) { toast('Enter a valid current value.'); field('hCurrent')?.focus(); return false; }
  const current = Number.isNaN(currentParsed) ? invested : currentParsed;
  S.holdings.push({ id: nextHoldingId(), name, ticker, type, invested, current, buyPrice, shares, buyDate, wrapper, category, interestRate, notes, thesis, linkedAccountIds: [] });
  _addTx({ txtype: 'buy', date: buyDate, desc: `Bought ${name}${ticker ? ' (' + ticker + ')' : ''}`, amount: invested, pnl: 0, notes });
  save();
  ['hName', 'hTicker', 'hInvested', 'hCurrent', 'hBuyPrice', 'hShares', 'hBuyDate', 'hCategory', 'hInterest', 'hNotes', 'hThesis'].forEach(id => { const el = field(id); if (el) el.value = ''; });
  if (field('hType')) field('hType').value = 'stocks';
  if (field('hWrapper')) field('hWrapper').value = '';
  if (typeof updateMainHoldingFields === 'function') updateMainHoldingFields();
  refreshInvestmentViews();
  toast(`Added ${name}`);
  return true;
}

function addInlineHolding(kind) {
  if (!Array.isArray(S.holdings)) S.holdings = [];
  const prefix = kind === 'crypto' ? 'cryptoInline' : 'stockInline';
  const field = suffix => document.getElementById(prefix + suffix);
  const name = (field('Name')?.value || '').trim();
  const ticker = (field('Ticker')?.value || '').trim().toUpperCase();
  const investedRaw = field('Invested')?.value || '';
  const currentRaw = field('Current')?.value || '';
  const investedParsed = investedRaw.trim() ? parseMoney(investedRaw) : NaN;
  const currentParsed = currentRaw.trim() ? parseMoney(currentRaw) : NaN;
  const shares = field('Shares')?.value || '';
  if (!name) { toast(`Enter a ${kind === 'crypto' ? 'token' : 'stock'} name.`); field('Name')?.focus(); return false; }
  if ((investedRaw.trim() && !Number.isFinite(investedParsed)) || (currentRaw.trim() && !Number.isFinite(currentParsed))) { toast('Enter valid numbers for invested and current value.'); return false; }
  if (Number.isNaN(investedParsed) && Number.isNaN(currentParsed)) { toast('Enter either invested amount or current value.'); field('Invested')?.focus(); return false; }
  if ((!Number.isNaN(investedParsed) && investedParsed < 0) || (!Number.isNaN(currentParsed) && currentParsed < 0)) { toast('Investment values cannot be negative.'); return false; }
  const invested = Number.isNaN(investedParsed) ? currentParsed : investedParsed;
  const current = Number.isNaN(currentParsed) ? invested : currentParsed;
  const buyDate = new Date().toISOString().slice(0, 10);
  S.holdings.push({ id: nextHoldingId(), name, ticker, type: kind, invested, current, shares, buyDate, wrapper: kind === 'stocks' ? 'GIA' : '', notes: '', thesis: '', linkedAccountIds: [] });
  _addTx({ txtype: 'buy', date: buyDate, desc: `Bought ${name}${ticker ? ' (' + ticker + ')' : ''}`, amount: invested, pnl: 0, notes: 'Inline entry' });
  ['Name', 'Ticker', 'Invested', 'Current', 'Shares'].forEach(suffix => { const el = field(suffix); if (el) el.value = ''; });
  save();
  refreshInvestmentViews();
  toast(`Added ${name}`);
  return true;
}

function _holdingIdMatches(holding, id) {
  return holding && id != null && String(holding.id) === String(id);
}

function _findHoldingById(id) {
  return (Array.isArray(S.holdings) ? S.holdings : []).find(h => _holdingIdMatches(h, id));
}

function deleteHolding(id) {
  const idx = (Array.isArray(S.holdings) ? S.holdings : []).findIndex(h => _holdingIdMatches(h, id));
  if (idx === -1) return;
  const deleted = S.holdings.splice(idx, 1)[0];
  window._lastDeletedHolding = { item: deleted, index: idx };
  save(); renderHoldings(); renderOverview(); renderStocksHoldings(); renderCryptoHoldings(); renderOverviewCharts(); renderPortfolioSnapshot(); renderHeatmap(); toast('Holding deleted');
}

function deleteClosedHolding(i) {
  const deleted = S.closedHoldings.splice(i, 1)[0];
  window._lastDeletedClosedHolding = { item: deleted, index: i };
  save(); renderClosed(); toast('Deleted');
}

function moveHoldingUp(i) {
  if (i <= 0) return;
  [S.holdings[i], S.holdings[i - 1]] = [S.holdings[i - 1], S.holdings[i]];
  save(); renderHoldings(); renderStocksHoldings(); renderCryptoHoldings(); toast('Moved up');
}

function moveHoldingDown(i) {
  if (i >= S.holdings.length - 1) return;
  [S.holdings[i], S.holdings[i + 1]] = [S.holdings[i + 1], S.holdings[i]];
  save(); renderHoldings(); renderStocksHoldings(); renderCryptoHoldings(); toast('Moved down');
}

function updateEditHoldingFields() {
  const type = document.getElementById('em-type')?.value || 'other';
  const show = (selector, visible) => document.querySelectorAll(selector).forEach(el => el.classList.toggle('hidden', !visible));
  const marketAsset = ['stocks', 'etf', 'crypto'].includes(type);
  show('.em-ticker-field', marketAsset);
  show('.em-units-field', marketAsset);
  show('.em-buyprice-field', marketAsset);
  show('.em-wrapper-field', ['isa', 'pension'].includes(type));
  show('.em-category-field', ['property', 'other'].includes(type));
  show('.em-interest-field', type === 'cash');
}

function openEditHolding(id) {
  const h = _findHoldingById(id);
  if (!h) { toast('This holding could not be found. Refresh the page and try again.'); return; }
  editingId = h.id;
  const editGrid = document.getElementById('editFormGrid');
  if (!editGrid) { toast('The holding editor is unavailable. Please refresh the page.'); return; }
  editGrid.innerHTML = `
    <div class="ff"><label>Name</label><input type="text" id="em-name" value="${escHtml(h.name)}"/></div>
    <div class="ff em-ticker-field"><label>Ticker / symbol</label><input type="text" id="em-ticker" value="${escHtml(h.ticker || '')}"/></div>
    <div class="ff"><label>Type</label>
      <select id="em-type" onchange="updateEditHoldingFields()">${['stocks', 'isa', 'etf', 'crypto', 'cash', 'pension', 'property', 'other'].map(t => `<option value="${t}"${h.type === t ? ' selected' : ''}>${t}</option>`).join('')}</select>
    </div>
    <div class="ff money-field"><label>Invested</label><input type="text" id="em-invested" value="${h.invested.toLocaleString('en-GB')}" oninput="formatMoney(this)"/><span class="currency">£</span></div>
    <div class="ff money-field"><label>Current value</label><input type="text" id="em-current" value="${h.current.toLocaleString('en-GB')}" oninput="formatMoney(this)"/><span class="currency">£</span></div>
    <div class="ff money-field"><label>Buy price / unit</label><input type="text" id="em-buyprice" value="${h.buyPrice ? parseFloat(h.buyPrice).toLocaleString('en-GB') : ''}" oninput="formatMoney(this)"/><span class="currency">£</span></div>
    <div class="ff em-units-field"><label>Shares / units</label><input type="number" id="em-shares" value="${h.shares || ''}" step="any"/></div>
    <div class="ff"><label>Buy date</label><input type="date" id="em-buydate" value="${h.buyDate || ''}"/></div>
    <div class="ff em-wrapper-field"><label>Wrapper</label>
      <select id="em-wrapper">${['', 'ISA', 'SIPP', 'GIA', 'LISA'].map(w => `<option value="${w}"${h.wrapper === w ? ' selected' : ''}>${w || 'None'}</option>`).join('')}</select>
    </div>
    <div class="ff em-category-field"><label>Asset category</label><select id="em-category"><option value="">Choose category</option>${['Property','Vehicle','Art','Collectible','Business','Other'].map(v => `<option value="${v}"${(h.category || (h.type === 'property' ? 'Property' : '')) === v ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="ff em-interest-field"><label>Interest rate (%)</label><input type="number" id="em-interest" min="0" step="0.01" value="${h.interestRate || ''}"/></div>
    <div class="ff full-col"><label>Notes</label><textarea id="em-notes">${escHtml(h.notes || '')}</textarea></div>
    <details class="ff full-col investment-account-disclosure"><summary>Linked account(s) <span class="field-hint">Optional · expand to manage</span></summary><div id="em-account-options" class="investment-account-options">${S.accounts.map(account => `<label class="investment-account-option"><input type="checkbox" value="${account.id || ''}" ${(h.linkedAccountIds || []).includes(String(account.id || '')) ? 'checked' : ''}><span>${escHtml(account.name)} · ${escHtml(account.provider || account.type)}</span></label>`).join('')}</div></details>
    <div class="ff full-col"><label>Investment thesis</label><textarea id="em-thesis" placeholder="Why do you hold this? Target price, catalyst…">${escHtml(h.thesis || '')}</textarea></div>
  `;
  ['editSellPrice', 'editSellDate', 'editSellTotal'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  openModal('editModal');
  updateEditHoldingFields();
}

function saveEditHolding() {
  const h = _findHoldingById(editingId);
  if (!h) { toast('This holding could not be found. Close the editor and try again.'); return; }
  const name = document.getElementById('em-name')?.value.trim();
  const invested = parseMoney(document.getElementById('em-invested')?.value || '');
  const current = parseMoney(document.getElementById('em-current')?.value || '');
  if (!name) { toast('Enter a holding name.'); document.getElementById('em-name')?.focus(); return; }
  if (!Number.isFinite(invested) || invested < 0 || !Number.isFinite(current) || current < 0) { toast('Enter valid non-negative invested and current values.'); return; }
  h.name = name;
  h.type = document.getElementById('em-type').value;
  const marketAsset = ['stocks', 'etf', 'crypto'].includes(h.type);
  h.ticker = marketAsset ? (document.getElementById('em-ticker')?.value || '').trim().toUpperCase() : '';
  h.invested = invested;
  h.current = current;
  h.buyPrice = marketAsset ? document.getElementById('em-buyprice').value : '';
  h.shares = marketAsset ? (document.getElementById('em-shares')?.value || '') : '';
  h.buyDate = document.getElementById('em-buydate').value;
  h.wrapper = ['isa', 'pension'].includes(h.type) ? (document.getElementById('em-wrapper')?.value || '') : '';
  h.category = ['property', 'other'].includes(h.type) ? (document.getElementById('em-category')?.value || '') : '';
  h.interestRate = h.type === 'cash' ? Number(document.getElementById('em-interest')?.value || 0) : 0;
  h.notes = document.getElementById('em-notes').value;
  h.thesis = (document.getElementById('em-thesis') || {}).value || '';
  h.linkedAccountIds = [...document.querySelectorAll('#em-account-options input[type="checkbox"]')].filter(input => input.checked).map(input => input.value).filter(Boolean);
  save(); closeModal('editModal'); renderHoldings(); renderStocksHoldings(); renderCryptoHoldings(); renderOverview(); renderOverviewCharts(); renderPortfolioSnapshot(); renderHeatmap(); toast('Saved');
}

function sellHolding() {
  const h = _findHoldingById(editingId);
  if (!h) return;
  const sellPrice = document.getElementById('editSellPrice').value;
  const sellDate = document.getElementById('editSellDate').value || new Date().toISOString().split('T')[0];
  const sellTotalInput = document.getElementById('editSellTotal')?.value ?? '';
  const sellTotal = String(sellTotalInput).trim() === '' ? Number(h.current) : parseMoney(sellTotalInput);
  if (!Number.isFinite(sellTotal) || sellTotal < 0) {
    toast('Enter a valid sale total of £0 or more.');
    return;
  }
  const pl = sellTotal - h.invested;
  S.closedHoldings.push({ ...h, sellPrice, sellDate, soldFor: sellTotal });
  S.holdings = S.holdings.filter(x => !_holdingIdMatches(x, editingId));
  _addTx({ txtype: 'sell', date: sellDate, desc: `Sold ${h.name}${h.ticker ? ' (' + h.ticker + ')' : ''}`, amount: sellTotal, pnl: pl, notes: `Cost: ${fmt(h.invested)} · Proceeds: ${fmt(sellTotal)}` });
  save(); closeModal('editModal'); renderHoldings(); renderStocksHoldings(); renderCryptoHoldings(); renderClosed(); renderOverview(); renderOverviewCharts(); renderPortfolioSnapshot(); renderHeatmap();
  renderInvestmentHistory();
  toast(`Sold ${h.name} · P&L: ${fmtS(pl)}`);
}

// ─── Overview charts (unchanged logic, kept for compatibility) ────
function renderOverviewCharts() {
  const H = S.holdings;
  const isDark = matchMedia('(prefers-color-scheme: dark)').matches;
  const textCol = isDark ? '#b4b2a9' : '#5f5e5a';
  const gridCol = isDark ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.06)';
  const typeColors = { stocks: '#185FA5', crypto: '#534AB7', isa: '#3B6D11', pension: '#BA7517', cash: '#888780', other: '#5F5E5A' };

  const types = [...new Set(H.map(h => h.type))];
  const allocData = types.map(t => {
    const { current } = computeWithLive(H.filter(h => h.type === t));
    return { type: t, val: current };
  });
  const total = allocData.reduce((s, d) => s + d.val, 0);

  if (invAllocDoughnut) invAllocDoughnut.destroy();
  const allocEl = document.getElementById('allocChart');
  if (allocEl) {
    invAllocDoughnut = new Chart(allocEl, {
      type: 'doughnut',
      data: {
        labels: allocData.map(d => d.type),
        datasets: [{ data: allocData.map(d => d.val), backgroundColor: allocData.map(d => typeColors[d.type] || '#888'), borderWidth: 0, hoverOffset: 4 }],
      },
      options: {
        responsive: true, maintainAspectRatio: false, cutout: '68%',
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${c.label}: ${fmt(c.raw)} (${((c.raw / total) * 100).toFixed(0)}%)` } } },
      },
    });
  }

  const legendEl = document.getElementById('allocLegend');
  if (legendEl) {
    legendEl.innerHTML = allocData.map(d => `
      <div class="alloc-row">
        <span class="alloc-label"><span class="alloc-dot" style="background:${typeColors[d.type] || '#888'}"></span>${d.type}</span>
        <div class="alloc-bar-track"><div class="alloc-bar-fill" style="width:${Math.round((d.val / total) * 100)}%;background:${typeColors[d.type] || '#888'};"></div></div>
        <span class="alloc-pct">${Math.round((d.val / total) * 100)}%</span>
      </div>`).join('');
  }

  if (invPlBar) invPlBar.destroy();
  const plEl = document.getElementById('plChart');
  if (plEl) {
    invPlBar = new Chart(plEl, {
      type: 'bar',
      data: {
        labels: H.map(h => h.ticker || h.name.split(' ')[0]),
        datasets: [{
          label: 'P&L',
          data: H.map(h => { const cur = (getLivePrice(h.ticker)?.price * (parseFloat(h.shares) || 1)) || h.current; return cur - h.invested; }),
          backgroundColor: H.map(h => { const cur = (getLivePrice(h.ticker)?.price * (parseFloat(h.shares) || 1)) || h.current; return (cur - h.invested) >= 0 ? '#639922' : '#E24B4A'; }),
          borderRadius: 4, barThickness: 14,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `P&L: ${fmtS(c.raw)}` } } },
        scales: {
          x: { ticks: { color: textCol, font: { size: 11 } }, grid: { display: false } },
          y: { ticks: { color: textCol, font: { size: 11 }, callback: v => (v >= 0 ? '+' : '') + '£' + Math.round(Math.abs(v) / 1000) + 'k' }, grid: { color: gridCol } },
        },
      },
    });
  }
}

// ─── Tab switching ────────────────────────────────────────────────
function invTab(tab, el) {
  document.getElementById('page-investments')?.setAttribute('data-inv-tab', tab);
  document.querySelectorAll('#page-investments .tab-btn').forEach(b => b.classList.remove('active'));
  if (el) el.classList.add('active');
  document.querySelectorAll('#page-investments .tab-pane').forEach(t => t.classList.remove('active'));
  const pane = document.getElementById('invtab-' + tab);
  if (pane) pane.classList.add('active');
  if (tab === 'all') { renderInvestments(); renderInvestmentStats(); }
  if (tab === 'stocks') { renderStocksHoldings(); renderStocksStats(); }
  if (tab === 'crypto') { renderCryptoHoldings(); renderCryptoStats(); }
  if (tab === 'other') { renderOtherHoldings(); renderOtherStats(); }
  if (tab === 'watchlist') { renderPriceGrid(); }
  if (tab === 'closed') { renderClosed(); }
  if (tab === 'heatmap') { renderHeatmap(); }
  if (tab === 'dividends') { renderDividends(); }
  if (tab === 'alerts') { renderAlertsList(); }
}

function setHFilter(f, el) {
  allFilter = f;
  document.querySelectorAll('#invtab-all .filter-btn').forEach(b => b.classList.remove('active'));
  if (el) el.classList.add('active');
  renderInvestments();
}

// ─── Utility formatters ───────────────────────────────────────────
function fmtPrice(p, sym, dec) {
  if (p == null || isNaN(p)) return '—';
  const d = dec !== undefined ? dec : (p < 10 ? 4 : p < 1000 ? 2 : 0);
  return p.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
}
function fmtVol(v) {
  if (!v) return '—';
  if (v >= 1e9) return (v / 1e9).toFixed(1) + 'B';
  if (v >= 1e6) return (v / 1e6).toFixed(1) + 'M';
  if (v >= 1e3) return (v / 1e3).toFixed(0) + 'K';
  return v;
}
function fmt2(n) {
  if (n == null || isNaN(n)) return '—';
  return n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function tickerBadge(t) { return `<span class="ticker-badge">${t}</span>`; }
function pctBadge(ret) { return `<span class="pct-badge ${ret >= 0 ? 'pct-pos' : 'pct-neg'}">${fmtP(ret)}</span>`; }
function emptyRow(cols, msg) {
  return `<tr><td colspan="${cols}"><div class="empty"><div class="ei">◫</div><p>${msg}</p></div></td></tr>`;
}
function escHtml(s) {
  return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ─── CSS injection ────────────────────────────────────────────────
function injectLiveStyles() {
  if (document.getElementById('inv-live-styles')) return;
  const s = document.createElement('style');
  s.id = 'inv-live-styles';
  s.textContent = `
    .live-tag{display:inline-block;background:#EAF3DE;color:#27500A;border-radius:4px;padding:1px 5px;font-size:10px;font-weight:500;margin-left:4px;vertical-align:middle;}
    .pct-badge{display:inline-block;border-radius:4px;padding:2px 6px;font-size:11px;font-weight:500;}
    .pct-pos{background:#EAF3DE;color:#27500A;}
    .pct-neg{background:#FCEBEB;color:#791F1F;}
    .fw6{font-variation-settings:'wght' 600;}
    .ticker-badge{display:inline-block;background:var(--bg,#f1efe8);border:0.5px solid rgba(0,0,0,.1);border-radius:4px;padding:1px 5px;font-size:10px;color:var(--muted,#888);margin-left:4px;vertical-align:middle;}
    .price-card{position:relative;transition:border-color .15s;}
    .price-card.flash-up{animation:flashUp .7s ease;}
    .price-card.flash-dn{animation:flashDn .7s ease;}
    @keyframes flashUp{0%{background:#EAF3DE;}100%{background:inherit;}}
    @keyframes flashDn{0%{background:#FCEBEB;}100%{background:inherit;}}
    .sparkline-wrap{height:38px;margin-top:8px;}
    .sparkline-wrap canvas{width:100%!important;height:38px!important;}
    .range-bar-wrap{margin-top:6px;}
    .range-labels{display:flex;justify-content:space-between;font-size:10px;color:var(--muted,#888);margin-bottom:2px;}
    .range-track{height:3px;background:rgba(0,0,0,.08);border-radius:4px;position:relative;}
    .range-thumb{position:absolute;top:-3px;width:9px;height:9px;border-radius:50%;background:var(--text,#222);border:2px solid var(--surface,#fff);}
    .card-type-badge{font-size:10px;padding:2px 7px;border-radius:12px;font-weight:500;}
    .badge-stock{background:#E6F1FB;color:#0C447C;}
    .badge-crypto{background:#EEEDFE;color:#3C3489;}
    .badge-index{background:#FAEEDA;color:#854F0B;}
    .badge-etf{background:#EAF3DE;color:#27500A;}
    .chg-badge{font-size:11px;font-weight:500;padding:2px 6px;border-radius:4px;}
    .chg-up{background:#EAF3DE;color:#27500A;}
    .chg-dn{background:#FCEBEB;color:#791F1F;}
    .alloc-row{display:flex;align-items:center;justify-content:space-between;font-size:12px;gap:6px;margin-bottom:5px;}
    .alloc-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0;display:inline-block;}
    .alloc-label{display:flex;align-items:center;gap:5px;min-width:64px;color:var(--muted,#888);}
    .alloc-bar-track{flex:1;background:rgba(0,0,0,.07);border-radius:4px;height:4px;}
    .alloc-bar-fill{height:4px;border-radius:4px;}
    .alloc-pct{font-weight:500;min-width:28px;text-align:right;}
    .mkt-card{background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:10px 14px;}
    .mkt-label{font-size:10px;color:var(--muted);text-transform:uppercase;letter-spacing:.4px;margin-bottom:4px;font-variation-settings:'wght' 600;}
    .mkt-val{font-size:16px;font-variation-settings:'wght' 700;font-variant-numeric:tabular-nums;}
    .mkt-sub{font-size:11px;margin-top:2px;}
    .ticker-tape{overflow:hidden;border-top:1px solid var(--border);border-bottom:1px solid var(--border);padding:5px 0;background:var(--surface2);margin-bottom:18px;user-select:none;}
    .ticker-inner{display:flex;white-space:nowrap;animation:tickerScroll 35s linear infinite;}
    .ticker-inner:hover{animation-play-state:paused;}
    .ticker-item{display:inline-flex;align-items:center;gap:6px;padding:0 20px;font-size:12px;border-right:1px solid var(--border);}
    .ticker-sym{font-variation-settings:'wght' 700;}
    .ticker-price{font-variant-numeric:tabular-nums;}
    .ticker-chg{font-size:11px;}
    .up{color:var(--green,#0a8f5c);}
    .dn{color:var(--red,#cc3333);}
    @keyframes tickerScroll{from{transform:translateX(0);}to{transform:translateX(-50%);}}
    .loading-card{border:1px solid var(--border);border-radius:12px;padding:16px;background:var(--surface);}
    @keyframes shimmer{0%,100%{opacity:.4;}50%{opacity:.9;}}
    .loading-bar{height:10px;background:var(--border2);border-radius:4px;margin-bottom:8px;animation:shimmer 1.5s infinite;}
    .loading-bar.wide{width:80%;}
    .loading-bar.short{width:50%;}
    .loading-bar.price{height:20px;width:65%;}
    .investment-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:18px;}
  `;
  document.head.appendChild(s);
}

// ─── Init ─────────────────────────────────────────────────────────
function initInvestments() {
  injectLiveStyles();
  if (!S.dividends) S.dividends = [];
  if (!S.watchlist) S.watchlist = [];
  if (!S.closedHoldings) S.closedHoldings = [];
  const bdEl = document.getElementById('hBuyDate');
  if (bdEl && !bdEl.value) bdEl.value = new Date().toISOString().split('T')[0];
  // No FX provider or currency selector is configured; render stored GBP values.
  fetchAllLivePrices();
  startLiveRefresh();
}
 ? 'USD' : ['GBP', 'USD', 'EUR'].includes(rawCurrency) ? rawCurrency : 'GBP';
    const name = String((typeof item === 'object' && item?.name) || sym);
    return { sym, name, type, currency };
  }).filter(Boolean);
  const allWatched = [...WATCHED_SYMBOLS, ...watchlistSyms.filter(w => !WATCHED_SYMBOLS.find(x => x.sym === w.sym))];
  const filtered = type === 'all' ? allWatched
    : type === 'stocks' ? allWatched.filter(w => w.type === 'stock' || w.type === 'etf')
    : type === 'crypto' ? allWatched.filter(w => w.type === 'crypto')
    : allWatched.filter(w => w.type === 'index');
  Object.values(sparkCharts).forEach(c => { try { c.destroy(); } catch {} });
  sparkCharts = {};
  grid.innerHTML = filtered.map(w => {
    const d = livePrices[w.sym];
    const id = w.sym.replace(/[^a-zA-Z0-9_-]/g, '_');
    const currency = d?.currency || (w.currency === '$' ? 'USD' : 'GBP');
    const symbol = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '£';
    const isUserWatch = (Array.isArray(S.watchlist) ? S.watchlist : []).some(x => (typeof x === 'string' ? x : x?.sym) === w.sym);
    const watchBtn = isUserWatch
      ? `<button class="icon-btn del" onclick="removeFromWatchlist('${w.sym}')" title="Remove">✕</button>`
      : `<button class="icon-btn" onclick="addToWatchlist('${w.sym}')" title="Add to watchlist">+</button>`;
    return `<div class="price-card">
      <div class="card-top"><div><div class="card-sym">${escHtml(w.sym)}</div><div class="card-name">${escHtml(w.name)}</div></div><div>${watchBtn}</div></div>
      <div class="card-price">${d ? symbol + fmtPrice(d.price, w.sym) : 'No price entered'}</div>
      <div class="card-vol" style="margin:6px 0 10px;">${d?.updatedAt ? 'Updated ' + new Date(d.updatedAt).toLocaleString('en-GB') : 'Enter your latest price below'}</div>
      <div style="display:flex;gap:6px;align-items:center;">
        <select id="manual-currency-${id}" aria-label="Currency" style="width:76px;"><option value="GBP" ${currency === 'GBP' ? 'selected' : ''}>GBP £</option><option value="USD" ${currency === 'USD' ? 'selected' : ''}>USD $</option><option value="EUR" ${currency === 'EUR' ? 'selected' : ''}>EUR €</option></select>
        <input id="manual-price-${id}" type="number" min="0" step="any" placeholder="Enter price" value="${d ? d.price : ''}" aria-label="Manual price for ${escHtml(w.name)}" style="min-width:0;width:100%;" />
        <button class="btn btn-primary btn-sm" onclick="saveManualPrice('${w.sym}')">Save</button>
      </div>
    </div>`;
  }).join('') || '<p class="text-muted">No symbols in this view.</p>';
}

// ─── Watchlist add / remove ───────────────────────────────────────
function addWatchTicker() {
  const input = document.getElementById('watchTicker');
  if (!input) return;
  const sym = input.value.trim().toUpperCase();
  if (!/^[A-Z0-9.^=_-]{1,24}$/.test(sym)) { toast('Use 1–24 letters, numbers or ticker characters (., ^, =, _, -).'); return; }
  if (!S.watchlist) S.watchlist = [];
  if (S.watchlist.some(w => (typeof w === 'string' ? w : w?.sym) === sym)) { toast(`${sym} already in watchlist.`); return; }
  S.watchlist.push({ sym, name: sym, type: 'stock', currency: '$' });
  save();
  input.value = '';
  toast(`Added ${sym} to watchlist. Enter its price below.`);
  renderPriceGrid();
}

function addToWatchlist(sym) {
  if (!S.watchlist) S.watchlist = [];
  if (S.watchlist.some(w => (typeof w === 'string' ? w : w.sym) === sym)) return;
  const meta = WATCHED_SYMBOLS.find(w => w.sym === sym);
  S.watchlist.push(meta || { sym, name: sym, type: 'stock', currency: '$' });
  save();
  toast(`${sym} added to watchlist`);
  renderPriceGrid();
}

function removeFromWatchlist(sym) {
  S.watchlist = (S.watchlist || []).filter(w => (typeof w === 'string' ? w : w.sym) !== sym);
  save();
  toast(`${sym} removed from watchlist`);
  renderPriceGrid();
}

// ─── Stats cards ──────────────────────────────────────────────────
function marketPriceInGBP(quote) {
  const price = Number(quote?.price);
  if (!Number.isFinite(price)) return 0;
  // Holdings are stored in GBP. Reuse the dashboard's stated USD display
  // conversion estimate when a quote is returned in dollars.
  return quote?.currency === 'USD' && Number(fxRate) > 0 ? price / fxRate : price;
}

function computeWithLive(holdings) {
  return (Array.isArray(holdings) ? holdings : []).reduce((acc, h) => {
    if (!h || typeof h !== 'object') return acc;
    const invested = Number(h.invested) || 0;
    const storedCurrent = Number(h.current) || 0;
    const live = getLivePrice(h.ticker);
    const shares = Number.parseFloat(h.shares) || 1;
    const cur = live ? marketPriceInGBP(live) * shares : storedCurrent;
    acc.invested += invested;
    acc.current += Number.isFinite(cur) ? cur : 0;
    return acc;
  }, { invested: 0, current: 0 });
}

function getLivePrice(ticker) {
  if (!ticker) return null;
  const sym = ticker.toUpperCase();
  return livePrices[sym] || livePrices[sym + '-USD'] || livePrices[sym + '.L'] || null;
}

function renderInvestmentStats() {
  const { invested, current } = computeWithLive(S.holdings);
  const pl = current - invested;
  const ret = pct(current, invested);
  const el = document.getElementById('investmentStats');
  if (!el) return;
  const sym = displayCcySymbol();
  el.className = 'investment-stat-row';
  el.innerHTML = `
    <div class="stat-card sc-accent"><div class="stat-label">Total invested</div><div class="stat-val val">${sym}${fmt2(toDisplayCcy(invested))}</div></div>
    <div class="stat-card sc-green"><div class="stat-label">Portfolio value</div><div class="stat-val ${cls(pl)} val">${sym}${fmt2(toDisplayCcy(current))}</div></div>
    <div class="stat-card sc-amber"><div class="stat-label">Total P&amp;L</div><div class="stat-val ${cls(pl)} val">${pl >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(pl)))}</div><div class="stat-sub">${fmtP(ret)}</div></div>
  `;
}
function renderOtherStats() {
  const { invested, current } = computeWithLive(S.holdings.filter(h => !['stocks','etf','crypto'].includes(h.type)));
  const pl = current - invested;
  const el = document.getElementById('otherStats');
  if (!el) return;
  const sym = displayCcySymbol();
  el.className = 'investment-stat-row';
  el.innerHTML = `
    <div class="stat-card sc-accent"><div class="stat-label">Other assets cost</div><div class="stat-val val">${sym}${fmt2(toDisplayCcy(invested))}</div></div>
    <div class="stat-card sc-green"><div class="stat-label">Current value</div><div class="stat-val ${cls(pl)} val">${sym}${fmt2(toDisplayCcy(current))}</div></div>
    <div class="stat-card sc-amber"><div class="stat-label">Gain / loss</div><div class="stat-val ${cls(pl)} val">${pl >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(pl)))}</div></div>
  `;
}

function renderStocksStats() {
  const { invested, current } = computeWithLive(S.holdings.filter(h => h.type === 'stocks' || h.type === 'etf'));
  const pl = current - invested;
  const ret = pct(current, invested);
  const el = document.getElementById('stocksStats');
  if (!el) return;
  const sym = displayCcySymbol();
  el.className = 'investment-stat-row';
  el.innerHTML = `
    <div class="stat-card sc-accent"><div class="stat-label">Stocks invested</div><div class="stat-val val">${sym}${fmt2(toDisplayCcy(invested))}</div></div>
    <div class="stat-card sc-green"><div class="stat-label">Current value</div><div class="stat-val ${cls(pl)} val">${sym}${fmt2(toDisplayCcy(current))}</div></div>
    <div class="stat-card sc-amber"><div class="stat-label">P&amp;L</div><div class="stat-val ${cls(pl)} val">${pl >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(pl)))}</div><div class="stat-sub">${fmtP(ret)}</div></div>
  `;
}

function renderCryptoStats() {
  const { invested, current } = computeWithLive(S.holdings.filter(h => h.type === 'crypto'));
  const pl = current - invested;
  const ret = pct(current, invested);
  const el = document.getElementById('cryptoStats');
  if (!el) return;
  const sym = displayCcySymbol();
  el.className = 'investment-stat-row';
  el.innerHTML = `
    <div class="stat-card sc-accent"><div class="stat-label">Crypto invested</div><div class="stat-val val">${sym}${fmt2(toDisplayCcy(invested))}</div></div>
    <div class="stat-card sc-green"><div class="stat-label">Current value</div><div class="stat-val ${cls(pl)} val">${sym}${fmt2(toDisplayCcy(current))}</div></div>
    <div class="stat-card sc-amber"><div class="stat-label">P&amp;L</div><div class="stat-val ${cls(pl)} val">${pl >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(pl)))}</div><div class="stat-sub">${fmtP(ret)}</div></div>
  `;
}

// ─── Thesis toggle ───────────────────────────────────────────────
function toggleThesis(id) {
  const el = document.getElementById(id);
  if (el) el.classList.toggle('open');
}

// ─── Add / edit / sell modals ─────────────────────────────────────
function _addTx({ txtype, date, desc, amount, pnl, notes }) {
  if (!Array.isArray(S.transactions)) S.transactions = [];
  let id = Date.now();
  while (S.transactions.some(tx => String(tx?.id) === String(id))) id += 1;
  S.transactions.unshift({ id, txtype, date, desc, amount, pnl: pnl || 0, notes: notes || '' });
}

function openAddHoldingModal(initialType = 'other') {
  const typeSelect = document.getElementById('qhType');
  if (typeSelect) typeSelect.value = initialType;
  if (typeof updateQuickHoldingFields === 'function') updateQuickHoldingFields();
  const options = document.getElementById('qhAccountOptions');
  const accounts = Array.isArray(S.accounts) ? S.accounts : [];
  if (options) options.innerHTML = accounts.length ? accounts.map(account => `<label class="investment-account-option"><input type="checkbox" value="${escHtml(String(account.id || ''))}" ${account.id ? '' : 'disabled'}><span>${escHtml(account.name)} · ${escHtml(account.provider || account.type)}</span></label>`).join('') : '<p class="field-hint">No accounts available yet. Add accounts on the Accounts & ISAs page.</p>';
  return openModal('addHoldingModal');
}

function updateMainHoldingFields() {
  const type = document.getElementById('hType')?.value || 'stocks';
  const marketAsset = ['stocks', 'etf', 'crypto'].includes(type);
  const wrapperAsset = ['isa', 'pension'].includes(type);
  [['hTickerField', marketAsset], ['hBuyPriceField', marketAsset], ['hSharesField', marketAsset], ['hWrapperField', wrapperAsset], ['hCategoryField', ['property', 'other'].includes(type)], ['hInterestField', type === 'cash']]
    .forEach(([id, visible]) => document.getElementById(id)?.classList.toggle('hidden', !visible));
}

function updateQuickHoldingFields() {
  const type = document.getElementById('qhType')?.value || 'other';
  const show = (id, visible) => { const el = document.getElementById(id); if (el) el.classList.toggle('hidden', !visible); };
  const marketAsset = ['stocks', 'etf', 'crypto'].includes(type);
  show('qhTickerField', marketAsset);
  show('qhUnitsField', marketAsset);
  show('qhWrapperField', ['isa', 'pension'].includes(type));
  show('qhCategoryField', ['property', 'other'].includes(type));
  show('qhInterestField', type === 'cash');
  const category = document.getElementById('qhCategory');
  if (category) {
    if (type === 'property' && !category.value) category.value = 'Property';
    if (type !== 'property' && category.value === 'Property') category.value = '';
  }
  const ticker = document.getElementById('qhTicker');
  if (ticker) ticker.placeholder = type === 'crypto' ? 'BTC / ETH' : 'AAPL / VUSA.L';
  const units = document.getElementById('qhUnits');
  if (units) units.placeholder = type === 'crypto' ? 'Number of coins' : 'Number of shares / units';
}

function nextHoldingId() {
  const ids = (Array.isArray(S.holdings) ? S.holdings : []).map(h => Number(h.id)).filter(Number.isFinite);
  return Math.max(Date.now(), ...ids.map(id => id + 1));
}

function refreshInvestmentViews() {
  renderHoldingsWithLive();
  renderInvestmentStats();
  renderStocksStats();
  renderCryptoStats();
  if (typeof renderOtherStats === 'function') renderOtherStats();
  renderPortfolioSnapshot();
  if (typeof renderInvestmentHistory === 'function') renderInvestmentHistory();
  renderOverview();
  renderOverviewCharts();
  renderClosed();
  renderDividends();
}

function quickAddHoldingFromModal() {
  if (!Array.isArray(S.holdings)) S.holdings = [];
  const field = id => document.getElementById(id);
  const name = (field('qhName')?.value || '').trim();
  const ticker = (field('qhTicker')?.value || '').trim().toUpperCase();
  const type = field('qhType')?.value || 'other';
  const investedRaw = field('qhInvested')?.value || '';
  const currentRaw = field('qhCurrent')?.value || '';
  const investedParsed = investedRaw.trim() ? parseMoney(investedRaw) : NaN;
  const currentParsed = currentRaw.trim() ? parseMoney(currentRaw) : NaN;
  const buyDate = field('qhBuyDate')?.value || new Date().toISOString().slice(0, 10);
  const units = field('qhUnits')?.value || '';
  const wrapper = ['isa', 'pension'].includes(type) ? (field('qhWrapper')?.value || '') : '';
  const category = ['property', 'other'].includes(type) ? (field('qhCategory')?.value || '') : '';
  const interestRate = type === 'cash' ? Number(field('qhInterest')?.value || 0) : 0;
  if (!name) { window.setFormFieldError?.('qhName', 'Enter the holding name.'); toast('Enter a holding name.'); field('qhName')?.focus(); return false; }
  if ((investedRaw.trim() && !Number.isFinite(investedParsed)) || (currentRaw.trim() && !Number.isFinite(currentParsed))) { toast('Enter valid numbers for invested and current value.'); return false; }
  if (Number.isNaN(investedParsed) && Number.isNaN(currentParsed)) { toast('Enter either the amount invested or the current value.'); field('qhInvested')?.focus(); return false; }
  if ((!Number.isNaN(investedParsed) && investedParsed < 0) || (!Number.isNaN(currentParsed) && currentParsed < 0)) { toast('Investment values cannot be negative.'); return false; }
  const invested = Number.isNaN(investedParsed) ? currentParsed : investedParsed;
  const current = Number.isNaN(currentParsed) ? invested : currentParsed;
  const linkedAccountIds = [...document.querySelectorAll('#qhAccountOptions input[type="checkbox"]:checked')].map(input => String(input.value)).filter(Boolean);
  const holding = { id: nextHoldingId(), name, ticker: ['stocks','etf','crypto'].includes(type) ? ticker : '', type, invested, current, buyDate, linkedAccountIds, notes: '', thesis: '', ...(units ? { shares: units } : {}), ...(wrapper ? { wrapper } : {}), ...(category ? { category } : {}), ...(type === 'cash' ? { interestRate } : {}) };
  S.holdings.push(holding);
  _addTx({ txtype: 'buy', date: buyDate, desc: 'Added ' + name + (ticker ? ' (' + ticker + ')' : ''), amount: invested, pnl: 0, notes: linkedAccountIds.length ? 'Linked account IDs: ' + linkedAccountIds.join(', ') : '' });
  save();
  closeModal('addHoldingModal');
  ['qhName', 'qhTicker', 'qhInvested', 'qhCurrent', 'qhBuyDate', 'qhUnits'].forEach(id => { const input = field(id); if (input) input.value = ''; });
  document.querySelectorAll('#qhAccountOptions input[type="checkbox"]').forEach(input => { input.checked = false; });
  const qhType = document.getElementById('qhType'); if (qhType) qhType.value = 'other';
  ['qhWrapper','qhCategory','qhInterest'].forEach(id => { const input = field(id); if (input) input.value = ''; });
  if (typeof updateQuickHoldingFields === 'function') updateQuickHoldingFields();
  if (typeof updateMainHoldingFields === 'function') updateMainHoldingFields();
  refreshInvestmentViews();
  toast('Added ' + name);
  return true;
}
function addHolding() {
  if (!Array.isArray(S.holdings)) S.holdings = [];
  const field = id => document.getElementById(id);
  const name = (field('hName')?.value || '').trim();
  const type = field('hType')?.value || 'stocks';
  const marketAsset = ['stocks', 'etf', 'crypto'].includes(type);
  const wrapperAsset = ['isa', 'pension'].includes(type);
  const ticker = marketAsset ? (field('hTicker')?.value || '').trim().toUpperCase() : '';
  const invested = parseMoney(field('hInvested')?.value || '');
  const currentRaw = field('hCurrent')?.value || '';
  const currentParsed = currentRaw.trim() ? parseMoney(currentRaw) : NaN;
  const buyPrice = marketAsset ? (field('hBuyPrice')?.value || '') : '';
  const shares = marketAsset ? (field('hShares')?.value || '') : '';
  const buyDate = field('hBuyDate')?.value || new Date().toISOString().slice(0, 10);
  const wrapper = wrapperAsset ? (field('hWrapper')?.value || '') : '';
  const category = ['property', 'other'].includes(type) ? (field('hCategory')?.value || '') : '';
  const interestRate = type === 'cash' ? Number(field('hInterest')?.value || 0) : 0;
  const notes = field('hNotes')?.value || '';
  const thesis = field('hThesis')?.value || '';
  if (!name) { toast('Enter a holding name.'); field('hName')?.focus(); return false; }
  if (!Number.isFinite(invested) || invested < 0) { toast('Enter a valid amount invested (zero is allowed).'); field('hInvested')?.focus(); return false; }
  if ((currentRaw.trim() && !Number.isFinite(currentParsed)) || (!Number.isNaN(currentParsed) && currentParsed < 0)) { toast('Enter a valid current value.'); field('hCurrent')?.focus(); return false; }
  const current = Number.isNaN(currentParsed) ? invested : currentParsed;
  S.holdings.push({ id: nextHoldingId(), name, ticker, type, invested, current, buyPrice, shares, buyDate, wrapper, category, interestRate, notes, thesis, linkedAccountIds: [] });
  _addTx({ txtype: 'buy', date: buyDate, desc: `Bought ${name}${ticker ? ' (' + ticker + ')' : ''}`, amount: invested, pnl: 0, notes });
  save();
  ['hName', 'hTicker', 'hInvested', 'hCurrent', 'hBuyPrice', 'hShares', 'hBuyDate', 'hCategory', 'hInterest', 'hNotes', 'hThesis'].forEach(id => { const el = field(id); if (el) el.value = ''; });
  if (field('hType')) field('hType').value = 'stocks';
  if (field('hWrapper')) field('hWrapper').value = '';
  if (typeof updateMainHoldingFields === 'function') updateMainHoldingFields();
  refreshInvestmentViews();
  toast(`Added ${name}`);
  return true;
}

function addInlineHolding(kind) {
  if (!Array.isArray(S.holdings)) S.holdings = [];
  const prefix = kind === 'crypto' ? 'cryptoInline' : 'stockInline';
  const field = suffix => document.getElementById(prefix + suffix);
  const name = (field('Name')?.value || '').trim();
  const ticker = (field('Ticker')?.value || '').trim().toUpperCase();
  const investedRaw = field('Invested')?.value || '';
  const currentRaw = field('Current')?.value || '';
  const investedParsed = investedRaw.trim() ? parseMoney(investedRaw) : NaN;
  const currentParsed = currentRaw.trim() ? parseMoney(currentRaw) : NaN;
  const shares = field('Shares')?.value || '';
  if (!name) { toast(`Enter a ${kind === 'crypto' ? 'token' : 'stock'} name.`); field('Name')?.focus(); return false; }
  if ((investedRaw.trim() && !Number.isFinite(investedParsed)) || (currentRaw.trim() && !Number.isFinite(currentParsed))) { toast('Enter valid numbers for invested and current value.'); return false; }
  if (Number.isNaN(investedParsed) && Number.isNaN(currentParsed)) { toast('Enter either invested amount or current value.'); field('Invested')?.focus(); return false; }
  if ((!Number.isNaN(investedParsed) && investedParsed < 0) || (!Number.isNaN(currentParsed) && currentParsed < 0)) { toast('Investment values cannot be negative.'); return false; }
  const invested = Number.isNaN(investedParsed) ? currentParsed : investedParsed;
  const current = Number.isNaN(currentParsed) ? invested : currentParsed;
  const buyDate = new Date().toISOString().slice(0, 10);
  S.holdings.push({ id: nextHoldingId(), name, ticker, type: kind, invested, current, shares, buyDate, wrapper: kind === 'stocks' ? 'GIA' : '', notes: '', thesis: '', linkedAccountIds: [] });
  _addTx({ txtype: 'buy', date: buyDate, desc: `Bought ${name}${ticker ? ' (' + ticker + ')' : ''}`, amount: invested, pnl: 0, notes: 'Inline entry' });
  ['Name', 'Ticker', 'Invested', 'Current', 'Shares'].forEach(suffix => { const el = field(suffix); if (el) el.value = ''; });
  save();
  refreshInvestmentViews();
  toast(`Added ${name}`);
  return true;
}

function _holdingIdMatches(holding, id) {
  return holding && id != null && String(holding.id) === String(id);
}

function _findHoldingById(id) {
  return (Array.isArray(S.holdings) ? S.holdings : []).find(h => _holdingIdMatches(h, id));
}

function deleteHolding(id) {
  const idx = (Array.isArray(S.holdings) ? S.holdings : []).findIndex(h => _holdingIdMatches(h, id));
  if (idx === -1) return;
  const deleted = S.holdings.splice(idx, 1)[0];
  window._lastDeletedHolding = { item: deleted, index: idx };
  save(); renderHoldings(); renderOverview(); renderStocksHoldings(); renderCryptoHoldings(); renderOverviewCharts(); renderPortfolioSnapshot(); renderHeatmap(); toast('Holding deleted');
}

function deleteClosedHolding(i) {
  const deleted = S.closedHoldings.splice(i, 1)[0];
  window._lastDeletedClosedHolding = { item: deleted, index: i };
  save(); renderClosed(); toast('Deleted');
}

function moveHoldingUp(i) {
  if (i <= 0) return;
  [S.holdings[i], S.holdings[i - 1]] = [S.holdings[i - 1], S.holdings[i]];
  save(); renderHoldings(); renderStocksHoldings(); renderCryptoHoldings(); toast('Moved up');
}

function moveHoldingDown(i) {
  if (i >= S.holdings.length - 1) return;
  [S.holdings[i], S.holdings[i + 1]] = [S.holdings[i + 1], S.holdings[i]];
  save(); renderHoldings(); renderStocksHoldings(); renderCryptoHoldings(); toast('Moved down');
}

function updateEditHoldingFields() {
  const type = document.getElementById('em-type')?.value || 'other';
  const show = (selector, visible) => document.querySelectorAll(selector).forEach(el => el.classList.toggle('hidden', !visible));
  const marketAsset = ['stocks', 'etf', 'crypto'].includes(type);
  show('.em-ticker-field', marketAsset);
  show('.em-units-field', marketAsset);
  show('.em-buyprice-field', marketAsset);
  show('.em-wrapper-field', ['isa', 'pension'].includes(type));
  show('.em-category-field', ['property', 'other'].includes(type));
  show('.em-interest-field', type === 'cash');
}

function openEditHolding(id) {
  const h = _findHoldingById(id);
  if (!h) { toast('This holding could not be found. Refresh the page and try again.'); return; }
  editingId = h.id;
  const editGrid = document.getElementById('editFormGrid');
  if (!editGrid) { toast('The holding editor is unavailable. Please refresh the page.'); return; }
  editGrid.innerHTML = `
    <div class="ff"><label>Name</label><input type="text" id="em-name" value="${escHtml(h.name)}"/></div>
    <div class="ff em-ticker-field"><label>Ticker / symbol</label><input type="text" id="em-ticker" value="${escHtml(h.ticker || '')}"/></div>
    <div class="ff"><label>Type</label>
      <select id="em-type" onchange="updateEditHoldingFields()">${['stocks', 'isa', 'etf', 'crypto', 'cash', 'pension', 'property', 'other'].map(t => `<option value="${t}"${h.type === t ? ' selected' : ''}>${t}</option>`).join('')}</select>
    </div>
    <div class="ff money-field"><label>Invested</label><input type="text" id="em-invested" value="${h.invested.toLocaleString('en-GB')}" oninput="formatMoney(this)"/><span class="currency">£</span></div>
    <div class="ff money-field"><label>Current value</label><input type="text" id="em-current" value="${h.current.toLocaleString('en-GB')}" oninput="formatMoney(this)"/><span class="currency">£</span></div>
    <div class="ff money-field"><label>Buy price / unit</label><input type="text" id="em-buyprice" value="${h.buyPrice ? parseFloat(h.buyPrice).toLocaleString('en-GB') : ''}" oninput="formatMoney(this)"/><span class="currency">£</span></div>
    <div class="ff em-units-field"><label>Shares / units</label><input type="number" id="em-shares" value="${h.shares || ''}" step="any"/></div>
    <div class="ff"><label>Buy date</label><input type="date" id="em-buydate" value="${h.buyDate || ''}"/></div>
    <div class="ff em-wrapper-field"><label>Wrapper</label>
      <select id="em-wrapper">${['', 'ISA', 'SIPP', 'GIA', 'LISA'].map(w => `<option value="${w}"${h.wrapper === w ? ' selected' : ''}>${w || 'None'}</option>`).join('')}</select>
    </div>
    <div class="ff em-category-field"><label>Asset category</label><select id="em-category"><option value="">Choose category</option>${['Property','Vehicle','Art','Collectible','Business','Other'].map(v => `<option value="${v}"${(h.category || (h.type === 'property' ? 'Property' : '')) === v ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="ff em-interest-field"><label>Interest rate (%)</label><input type="number" id="em-interest" min="0" step="0.01" value="${h.interestRate || ''}"/></div>
    <div class="ff full-col"><label>Notes</label><textarea id="em-notes">${escHtml(h.notes || '')}</textarea></div>
    <details class="ff full-col investment-account-disclosure"><summary>Linked account(s) <span class="field-hint">Optional · expand to manage</span></summary><div id="em-account-options" class="investment-account-options">${S.accounts.map(account => `<label class="investment-account-option"><input type="checkbox" value="${account.id || ''}" ${(h.linkedAccountIds || []).includes(String(account.id || '')) ? 'checked' : ''}><span>${escHtml(account.name)} · ${escHtml(account.provider || account.type)}</span></label>`).join('')}</div></details>
    <div class="ff full-col"><label>Investment thesis</label><textarea id="em-thesis" placeholder="Why do you hold this? Target price, catalyst…">${escHtml(h.thesis || '')}</textarea></div>
  `;
  ['editSellPrice', 'editSellDate', 'editSellTotal'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  openModal('editModal');
  updateEditHoldingFields();
}

function saveEditHolding() {
  const h = _findHoldingById(editingId);
  if (!h) { toast('This holding could not be found. Close the editor and try again.'); return; }
  const name = document.getElementById('em-name')?.value.trim();
  const invested = parseMoney(document.getElementById('em-invested')?.value || '');
  const current = parseMoney(document.getElementById('em-current')?.value || '');
  if (!name) { toast('Enter a holding name.'); document.getElementById('em-name')?.focus(); return; }
  if (!Number.isFinite(invested) || invested < 0 || !Number.isFinite(current) || current < 0) { toast('Enter valid non-negative invested and current values.'); return; }
  h.name = name;
  h.type = document.getElementById('em-type').value;
  const marketAsset = ['stocks', 'etf', 'crypto'].includes(h.type);
  h.ticker = marketAsset ? (document.getElementById('em-ticker')?.value || '').trim().toUpperCase() : '';
  h.invested = invested;
  h.current = current;
  h.buyPrice = marketAsset ? document.getElementById('em-buyprice').value : '';
  h.shares = marketAsset ? (document.getElementById('em-shares')?.value || '') : '';
  h.buyDate = document.getElementById('em-buydate').value;
  h.wrapper = ['isa', 'pension'].includes(h.type) ? (document.getElementById('em-wrapper')?.value || '') : '';
  h.category = ['property', 'other'].includes(h.type) ? (document.getElementById('em-category')?.value || '') : '';
  h.interestRate = h.type === 'cash' ? Number(document.getElementById('em-interest')?.value || 0) : 0;
  h.notes = document.getElementById('em-notes').value;
  h.thesis = (document.getElementById('em-thesis') || {}).value || '';
  h.linkedAccountIds = [...document.querySelectorAll('#em-account-options input[type="checkbox"]')].filter(input => input.checked).map(input => input.value).filter(Boolean);
  save(); closeModal('editModal'); renderHoldings(); renderStocksHoldings(); renderCryptoHoldings(); renderOverview(); renderOverviewCharts(); renderPortfolioSnapshot(); renderHeatmap(); toast('Saved');
}

function sellHolding() {
  const h = _findHoldingById(editingId);
  if (!h) return;
  const sellPrice = document.getElementById('editSellPrice').value;
  const sellDate = document.getElementById('editSellDate').value || new Date().toISOString().split('T')[0];
  const sellTotalInput = document.getElementById('editSellTotal')?.value ?? '';
  const sellTotal = String(sellTotalInput).trim() === '' ? Number(h.current) : parseMoney(sellTotalInput);
  if (!Number.isFinite(sellTotal) || sellTotal < 0) {
    toast('Enter a valid sale total of £0 or more.');
    return;
  }
  const pl = sellTotal - h.invested;
  S.closedHoldings.push({ ...h, sellPrice, sellDate, soldFor: sellTotal });
  S.holdings = S.holdings.filter(x => !_holdingIdMatches(x, editingId));
  _addTx({ txtype: 'sell', date: sellDate, desc: `Sold ${h.name}${h.ticker ? ' (' + h.ticker + ')' : ''}`, amount: sellTotal, pnl: pl, notes: `Cost: ${fmt(h.invested)} · Proceeds: ${fmt(sellTotal)}` });
  save(); closeModal('editModal'); renderHoldings(); renderStocksHoldings(); renderCryptoHoldings(); renderClosed(); renderOverview(); renderOverviewCharts(); renderPortfolioSnapshot(); renderHeatmap();
  renderInvestmentHistory();
  toast(`Sold ${h.name} · P&L: ${fmtS(pl)}`);
}

// ─── Overview charts (unchanged logic, kept for compatibility) ────
function renderOverviewCharts() {
  const H = S.holdings;
  const isDark = matchMedia('(prefers-color-scheme: dark)').matches;
  const textCol = isDark ? '#b4b2a9' : '#5f5e5a';
  const gridCol = isDark ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.06)';
  const typeColors = { stocks: '#185FA5', crypto: '#534AB7', isa: '#3B6D11', pension: '#BA7517', cash: '#888780', other: '#5F5E5A' };

  const types = [...new Set(H.map(h => h.type))];
  const allocData = types.map(t => {
    const { current } = computeWithLive(H.filter(h => h.type === t));
    return { type: t, val: current };
  });
  const total = allocData.reduce((s, d) => s + d.val, 0);

  if (invAllocDoughnut) invAllocDoughnut.destroy();
  const allocEl = document.getElementById('allocChart');
  if (allocEl) {
    invAllocDoughnut = new Chart(allocEl, {
      type: 'doughnut',
      data: {
        labels: allocData.map(d => d.type),
        datasets: [{ data: allocData.map(d => d.val), backgroundColor: allocData.map(d => typeColors[d.type] || '#888'), borderWidth: 0, hoverOffset: 4 }],
      },
      options: {
        responsive: true, maintainAspectRatio: false, cutout: '68%',
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${c.label}: ${fmt(c.raw)} (${((c.raw / total) * 100).toFixed(0)}%)` } } },
      },
    });
  }

  const legendEl = document.getElementById('allocLegend');
  if (legendEl) {
    legendEl.innerHTML = allocData.map(d => `
      <div class="alloc-row">
        <span class="alloc-label"><span class="alloc-dot" style="background:${typeColors[d.type] || '#888'}"></span>${d.type}</span>
        <div class="alloc-bar-track"><div class="alloc-bar-fill" style="width:${Math.round((d.val / total) * 100)}%;background:${typeColors[d.type] || '#888'};"></div></div>
        <span class="alloc-pct">${Math.round((d.val / total) * 100)}%</span>
      </div>`).join('');
  }

  if (invPlBar) invPlBar.destroy();
  const plEl = document.getElementById('plChart');
  if (plEl) {
    invPlBar = new Chart(plEl, {
      type: 'bar',
      data: {
        labels: H.map(h => h.ticker || h.name.split(' ')[0]),
        datasets: [{
          label: 'P&L',
          data: H.map(h => { const cur = (getLivePrice(h.ticker)?.price * (parseFloat(h.shares) || 1)) || h.current; return cur - h.invested; }),
          backgroundColor: H.map(h => { const cur = (getLivePrice(h.ticker)?.price * (parseFloat(h.shares) || 1)) || h.current; return (cur - h.invested) >= 0 ? '#639922' : '#E24B4A'; }),
          borderRadius: 4, barThickness: 14,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `P&L: ${fmtS(c.raw)}` } } },
        scales: {
          x: { ticks: { color: textCol, font: { size: 11 } }, grid: { display: false } },
          y: { ticks: { color: textCol, font: { size: 11 }, callback: v => (v >= 0 ? '+' : '') + '£' + Math.round(Math.abs(v) / 1000) + 'k' }, grid: { color: gridCol } },
        },
      },
    });
  }
}

// ─── Tab switching ────────────────────────────────────────────────
function invTab(tab, el) {
  document.getElementById('page-investments')?.setAttribute('data-inv-tab', tab);
  document.querySelectorAll('#page-investments .tab-btn').forEach(b => b.classList.remove('active'));
  if (el) el.classList.add('active');
  document.querySelectorAll('#page-investments .tab-pane').forEach(t => t.classList.remove('active'));
  const pane = document.getElementById('invtab-' + tab);
  if (pane) pane.classList.add('active');
  if (tab === 'all') { renderInvestments(); renderInvestmentStats(); }
  if (tab === 'stocks') { renderStocksHoldings(); renderStocksStats(); }
  if (tab === 'crypto') { renderCryptoHoldings(); renderCryptoStats(); }
  if (tab === 'other') { renderOtherHoldings(); renderOtherStats(); }
  if (tab === 'watchlist') { renderPriceGrid(); }
  if (tab === 'closed') { renderClosed(); }
  if (tab === 'heatmap') { renderHeatmap(); }
  if (tab === 'dividends') { renderDividends(); }
  if (tab === 'alerts') { renderAlertsList(); }
}

function setHFilter(f, el) {
  allFilter = f;
  document.querySelectorAll('#invtab-all .filter-btn').forEach(b => b.classList.remove('active'));
  if (el) el.classList.add('active');
  renderInvestments();
}

// ─── Utility formatters ───────────────────────────────────────────
function fmtPrice(p, sym, dec) {
  if (p == null || isNaN(p)) return '—';
  const d = dec !== undefined ? dec : (p < 10 ? 4 : p < 1000 ? 2 : 0);
  return p.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
}
function fmtVol(v) {
  if (!v) return '—';
  if (v >= 1e9) return (v / 1e9).toFixed(1) + 'B';
  if (v >= 1e6) return (v / 1e6).toFixed(1) + 'M';
  if (v >= 1e3) return (v / 1e3).toFixed(0) + 'K';
  return v;
}
function fmt2(n) {
  if (n == null || isNaN(n)) return '—';
  return n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function tickerBadge(t) { return `<span class="ticker-badge">${t}</span>`; }
function pctBadge(ret) { return `<span class="pct-badge ${ret >= 0 ? 'pct-pos' : 'pct-neg'}">${fmtP(ret)}</span>`; }
function emptyRow(cols, msg) {
  return `<tr><td colspan="${cols}"><div class="empty"><div class="ei">◫</div><p>${msg}</p></div></td></tr>`;
}
function escHtml(s) {
  return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ─── CSS injection ────────────────────────────────────────────────
function injectLiveStyles() {
  if (document.getElementById('inv-live-styles')) return;
  const s = document.createElement('style');
  s.id = 'inv-live-styles';
  s.textContent = `
    .live-tag{display:inline-block;background:#EAF3DE;color:#27500A;border-radius:4px;padding:1px 5px;font-size:10px;font-weight:500;margin-left:4px;vertical-align:middle;}
    .pct-badge{display:inline-block;border-radius:4px;padding:2px 6px;font-size:11px;font-weight:500;}
    .pct-pos{background:#EAF3DE;color:#27500A;}
    .pct-neg{background:#FCEBEB;color:#791F1F;}
    .fw6{font-variation-settings:'wght' 600;}
    .ticker-badge{display:inline-block;background:var(--bg,#f1efe8);border:0.5px solid rgba(0,0,0,.1);border-radius:4px;padding:1px 5px;font-size:10px;color:var(--muted,#888);margin-left:4px;vertical-align:middle;}
    .price-card{position:relative;transition:border-color .15s;}
    .price-card.flash-up{animation:flashUp .7s ease;}
    .price-card.flash-dn{animation:flashDn .7s ease;}
    @keyframes flashUp{0%{background:#EAF3DE;}100%{background:inherit;}}
    @keyframes flashDn{0%{background:#FCEBEB;}100%{background:inherit;}}
    .sparkline-wrap{height:38px;margin-top:8px;}
    .sparkline-wrap canvas{width:100%!important;height:38px!important;}
    .range-bar-wrap{margin-top:6px;}
    .range-labels{display:flex;justify-content:space-between;font-size:10px;color:var(--muted,#888);margin-bottom:2px;}
    .range-track{height:3px;background:rgba(0,0,0,.08);border-radius:4px;position:relative;}
    .range-thumb{position:absolute;top:-3px;width:9px;height:9px;border-radius:50%;background:var(--text,#222);border:2px solid var(--surface,#fff);}
    .card-type-badge{font-size:10px;padding:2px 7px;border-radius:12px;font-weight:500;}
    .badge-stock{background:#E6F1FB;color:#0C447C;}
    .badge-crypto{background:#EEEDFE;color:#3C3489;}
    .badge-index{background:#FAEEDA;color:#854F0B;}
    .badge-etf{background:#EAF3DE;color:#27500A;}
    .chg-badge{font-size:11px;font-weight:500;padding:2px 6px;border-radius:4px;}
    .chg-up{background:#EAF3DE;color:#27500A;}
    .chg-dn{background:#FCEBEB;color:#791F1F;}
    .alloc-row{display:flex;align-items:center;justify-content:space-between;font-size:12px;gap:6px;margin-bottom:5px;}
    .alloc-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0;display:inline-block;}
    .alloc-label{display:flex;align-items:center;gap:5px;min-width:64px;color:var(--muted,#888);}
    .alloc-bar-track{flex:1;background:rgba(0,0,0,.07);border-radius:4px;height:4px;}
    .alloc-bar-fill{height:4px;border-radius:4px;}
    .alloc-pct{font-weight:500;min-width:28px;text-align:right;}
    .mkt-card{background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:10px 14px;}
    .mkt-label{font-size:10px;color:var(--muted);text-transform:uppercase;letter-spacing:.4px;margin-bottom:4px;font-variation-settings:'wght' 600;}
    .mkt-val{font-size:16px;font-variation-settings:'wght' 700;font-variant-numeric:tabular-nums;}
    .mkt-sub{font-size:11px;margin-top:2px;}
    .ticker-tape{overflow:hidden;border-top:1px solid var(--border);border-bottom:1px solid var(--border);padding:5px 0;background:var(--surface2);margin-bottom:18px;user-select:none;}
    .ticker-inner{display:flex;white-space:nowrap;animation:tickerScroll 35s linear infinite;}
    .ticker-inner:hover{animation-play-state:paused;}
    .ticker-item{display:inline-flex;align-items:center;gap:6px;padding:0 20px;font-size:12px;border-right:1px solid var(--border);}
    .ticker-sym{font-variation-settings:'wght' 700;}
    .ticker-price{font-variant-numeric:tabular-nums;}
    .ticker-chg{font-size:11px;}
    .up{color:var(--green,#0a8f5c);}
    .dn{color:var(--red,#cc3333);}
    @keyframes tickerScroll{from{transform:translateX(0);}to{transform:translateX(-50%);}}
    .loading-card{border:1px solid var(--border);border-radius:12px;padding:16px;background:var(--surface);}
    @keyframes shimmer{0%,100%{opacity:.4;}50%{opacity:.9;}}
    .loading-bar{height:10px;background:var(--border2);border-radius:4px;margin-bottom:8px;animation:shimmer 1.5s infinite;}
    .loading-bar.wide{width:80%;}
    .loading-bar.short{width:50%;}
    .loading-bar.price{height:20px;width:65%;}
    .investment-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:18px;}
  `;
  document.head.appendChild(s);
}

// ─── Init ─────────────────────────────────────────────────────────
function initInvestments() {
  injectLiveStyles();
  if (!S.dividends) S.dividends = [];
  if (!S.watchlist) S.watchlist = [];
  if (!S.closedHoldings) S.closedHoldings = [];
  const bdEl = document.getElementById('hBuyDate');
  if (bdEl && !bdEl.value) bdEl.value = new Date().toISOString().split('T')[0];
  // No FX provider or currency selector is configured; render stored GBP values.
  fetchAllLivePrices();
  startLiveRefresh();
}
].includes(item.currency) ? item.currency : 'GBP';
    return { sym, name: String((typeof item === 'object' && item?.name) || sym), type, currency };
  }).filter(Boolean);
  const allWatched = [...WATCHED_SYMBOLS, ...watchlistSyms.filter(w => !WATCHED_SYMBOLS.find(x => x.sym === w.sym))];
  const filtered = type === 'all' ? allWatched
    : type === 'stocks' ? allWatched.filter(w => w.type === 'stock' || w.type === 'etf')
    : type === 'crypto' ? allWatched.filter(w => w.type === 'crypto')
    : allWatched.filter(w => w.type === 'index');
  Object.values(sparkCharts).forEach(c => { try { c.destroy(); } catch {} });
  sparkCharts = {};
  grid.innerHTML = filtered.map(w => {
    const d = livePrices[w.sym];
    const id = w.sym.replace(/[^a-zA-Z0-9_-]/g, '_');
    const currency = d?.currency || (w.currency === '$' ? 'USD' : 'GBP');
    const symbol = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '£';
    const isUserWatch = (S.watchlist || []).some(x => (typeof x === 'string' ? x : x.sym) === w.sym);
    const watchBtn = isUserWatch
      ? `<button class="icon-btn del" onclick="removeFromWatchlist('${w.sym}')" title="Remove">✕</button>`
      : `<button class="icon-btn" onclick="addToWatchlist('${w.sym}')" title="Add to watchlist">+</button>`;
    return `<div class="price-card">
      <div class="card-top"><div><div class="card-sym">${w.sym}</div><div class="card-name">${w.name}</div></div><div>${watchBtn}</div></div>
      <div class="card-price">${d ? symbol + fmtPrice(d.price, w.sym) : 'No price entered'}</div>
      <div class="card-vol" style="margin:6px 0 10px;">${d?.updatedAt ? 'Updated ' + new Date(d.updatedAt).toLocaleString('en-GB') : 'Enter your latest price below'}</div>
      <div style="display:flex;gap:6px;align-items:center;">
        <select id="manual-currency-${id}" aria-label="Currency" style="width:76px;"><option value="GBP" ${currency === 'GBP' ? 'selected' : ''}>GBP £</option><option value="USD" ${currency === 'USD' ? 'selected' : ''}>USD $</option><option value="EUR" ${currency === 'EUR' ? 'selected' : ''}>EUR €</option></select>
        <input id="manual-price-${id}" type="number" min="0" step="any" placeholder="Enter price" value="${d ? d.price : ''}" aria-label="Manual price for ${w.name}" style="min-width:0;width:100%;" />
        <button class="btn btn-primary btn-sm" onclick="saveManualPrice('${w.sym}')">Save</button>
      </div>
    </div>`;
  }).join('') || '<p class="text-muted">No symbols in this view.</p>';
}

// ─── Watchlist add / remove ───────────────────────────────────────
function addWatchTicker() {
  const input = document.getElementById('watchTicker');
  if (!input) return;
  const sym = input.value.trim().toUpperCase();
  if (!sym) { toast('Enter a ticker symbol.'); return; }
  if (!S.watchlist) S.watchlist = [];
  if (S.watchlist.find(w => w.sym === sym)) { toast(`${sym} already in watchlist.`); return; }
  S.watchlist.push({ sym, name: sym, type: 'stock', currency: '$' });
  save();
  input.value = '';
  toast(`Added ${sym} to watchlist. Enter its price below.`);
  renderPriceGrid();
}

function addToWatchlist(sym) {
  if (!S.watchlist) S.watchlist = [];
  if (S.watchlist.some(w => (typeof w === 'string' ? w : w.sym) === sym)) return;
  const meta = WATCHED_SYMBOLS.find(w => w.sym === sym);
  S.watchlist.push(meta || { sym, name: sym, type: 'stock', currency: '$' });
  save();
  toast(`${sym} added to watchlist`);
  renderPriceGrid();
}

function removeFromWatchlist(sym) {
  S.watchlist = (S.watchlist || []).filter(w => (typeof w === 'string' ? w : w.sym) !== sym);
  save();
  toast(`${sym} removed from watchlist`);
  renderPriceGrid();
}

// ─── Stats cards ──────────────────────────────────────────────────
function marketPriceInGBP(quote) {
  const price = Number(quote?.price);
  if (!Number.isFinite(price)) return 0;
  // Holdings are stored in GBP. Reuse the dashboard's stated USD display
  // conversion estimate when a quote is returned in dollars.
  return quote?.currency === 'USD' && Number(fxRate) > 0 ? price / fxRate : price;
}

function computeWithLive(holdings) {
  return (Array.isArray(holdings) ? holdings : []).reduce((acc, h) => {
    if (!h || typeof h !== 'object') return acc;
    const invested = Number(h.invested) || 0;
    const storedCurrent = Number(h.current) || 0;
    const live = getLivePrice(h.ticker);
    const shares = Number.parseFloat(h.shares) || 1;
    const cur = live ? marketPriceInGBP(live) * shares : storedCurrent;
    acc.invested += invested;
    acc.current += Number.isFinite(cur) ? cur : 0;
    return acc;
  }, { invested: 0, current: 0 });
}

function getLivePrice(ticker) {
  if (!ticker) return null;
  const sym = ticker.toUpperCase();
  return livePrices[sym] || livePrices[sym + '-USD'] || livePrices[sym + '.L'] || null;
}

function renderInvestmentStats() {
  const { invested, current } = computeWithLive(S.holdings);
  const pl = current - invested;
  const ret = pct(current, invested);
  const el = document.getElementById('investmentStats');
  if (!el) return;
  const sym = displayCcySymbol();
  el.className = 'investment-stat-row';
  el.innerHTML = `
    <div class="stat-card sc-accent"><div class="stat-label">Total invested</div><div class="stat-val val">${sym}${fmt2(toDisplayCcy(invested))}</div></div>
    <div class="stat-card sc-green"><div class="stat-label">Portfolio value</div><div class="stat-val ${cls(pl)} val">${sym}${fmt2(toDisplayCcy(current))}</div></div>
    <div class="stat-card sc-amber"><div class="stat-label">Total P&amp;L</div><div class="stat-val ${cls(pl)} val">${pl >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(pl)))}</div><div class="stat-sub">${fmtP(ret)}</div></div>
  `;
}
function renderOtherStats() {
  const { invested, current } = computeWithLive(S.holdings.filter(h => !['stocks','etf','crypto'].includes(h.type)));
  const pl = current - invested;
  const el = document.getElementById('otherStats');
  if (!el) return;
  const sym = displayCcySymbol();
  el.className = 'investment-stat-row';
  el.innerHTML = `
    <div class="stat-card sc-accent"><div class="stat-label">Other assets cost</div><div class="stat-val val">${sym}${fmt2(toDisplayCcy(invested))}</div></div>
    <div class="stat-card sc-green"><div class="stat-label">Current value</div><div class="stat-val ${cls(pl)} val">${sym}${fmt2(toDisplayCcy(current))}</div></div>
    <div class="stat-card sc-amber"><div class="stat-label">Gain / loss</div><div class="stat-val ${cls(pl)} val">${pl >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(pl)))}</div></div>
  `;
}

function renderStocksStats() {
  const { invested, current } = computeWithLive(S.holdings.filter(h => h.type === 'stocks' || h.type === 'etf'));
  const pl = current - invested;
  const ret = pct(current, invested);
  const el = document.getElementById('stocksStats');
  if (!el) return;
  const sym = displayCcySymbol();
  el.className = 'investment-stat-row';
  el.innerHTML = `
    <div class="stat-card sc-accent"><div class="stat-label">Stocks invested</div><div class="stat-val val">${sym}${fmt2(toDisplayCcy(invested))}</div></div>
    <div class="stat-card sc-green"><div class="stat-label">Current value</div><div class="stat-val ${cls(pl)} val">${sym}${fmt2(toDisplayCcy(current))}</div></div>
    <div class="stat-card sc-amber"><div class="stat-label">P&amp;L</div><div class="stat-val ${cls(pl)} val">${pl >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(pl)))}</div><div class="stat-sub">${fmtP(ret)}</div></div>
  `;
}

function renderCryptoStats() {
  const { invested, current } = computeWithLive(S.holdings.filter(h => h.type === 'crypto'));
  const pl = current - invested;
  const ret = pct(current, invested);
  const el = document.getElementById('cryptoStats');
  if (!el) return;
  const sym = displayCcySymbol();
  el.className = 'investment-stat-row';
  el.innerHTML = `
    <div class="stat-card sc-accent"><div class="stat-label">Crypto invested</div><div class="stat-val val">${sym}${fmt2(toDisplayCcy(invested))}</div></div>
    <div class="stat-card sc-green"><div class="stat-label">Current value</div><div class="stat-val ${cls(pl)} val">${sym}${fmt2(toDisplayCcy(current))}</div></div>
    <div class="stat-card sc-amber"><div class="stat-label">P&amp;L</div><div class="stat-val ${cls(pl)} val">${pl >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(pl)))}</div><div class="stat-sub">${fmtP(ret)}</div></div>
  `;
}

// ─── Thesis toggle ───────────────────────────────────────────────
function toggleThesis(id) {
  const el = document.getElementById(id);
  if (el) el.classList.toggle('open');
}

// ─── Add / edit / sell modals ─────────────────────────────────────
function _addTx({ txtype, date, desc, amount, pnl, notes }) {
  if (!Array.isArray(S.transactions)) S.transactions = [];
  let id = Date.now();
  while (S.transactions.some(tx => String(tx?.id) === String(id))) id += 1;
  S.transactions.unshift({ id, txtype, date, desc, amount, pnl: pnl || 0, notes: notes || '' });
}

function openAddHoldingModal(initialType = 'other') {
  const typeSelect = document.getElementById('qhType');
  if (typeSelect) typeSelect.value = initialType;
  if (typeof updateQuickHoldingFields === 'function') updateQuickHoldingFields();
  const options = document.getElementById('qhAccountOptions');
  const accounts = Array.isArray(S.accounts) ? S.accounts : [];
  if (options) options.innerHTML = accounts.length ? accounts.map(account => `<label class="investment-account-option"><input type="checkbox" value="${escHtml(String(account.id || ''))}" ${account.id ? '' : 'disabled'}><span>${escHtml(account.name)} · ${escHtml(account.provider || account.type)}</span></label>`).join('') : '<p class="field-hint">No accounts available yet. Add accounts on the Accounts & ISAs page.</p>';
  return openModal('addHoldingModal');
}

function updateMainHoldingFields() {
  const type = document.getElementById('hType')?.value || 'stocks';
  const marketAsset = ['stocks', 'etf', 'crypto'].includes(type);
  const wrapperAsset = ['isa', 'pension'].includes(type);
  [['hTickerField', marketAsset], ['hBuyPriceField', marketAsset], ['hSharesField', marketAsset], ['hWrapperField', wrapperAsset], ['hCategoryField', ['property', 'other'].includes(type)], ['hInterestField', type === 'cash']]
    .forEach(([id, visible]) => document.getElementById(id)?.classList.toggle('hidden', !visible));
}

function updateQuickHoldingFields() {
  const type = document.getElementById('qhType')?.value || 'other';
  const show = (id, visible) => { const el = document.getElementById(id); if (el) el.classList.toggle('hidden', !visible); };
  const marketAsset = ['stocks', 'etf', 'crypto'].includes(type);
  show('qhTickerField', marketAsset);
  show('qhUnitsField', marketAsset);
  show('qhWrapperField', ['isa', 'pension'].includes(type));
  show('qhCategoryField', ['property', 'other'].includes(type));
  show('qhInterestField', type === 'cash');
  const category = document.getElementById('qhCategory');
  if (category) {
    if (type === 'property' && !category.value) category.value = 'Property';
    if (type !== 'property' && category.value === 'Property') category.value = '';
  }
  const ticker = document.getElementById('qhTicker');
  if (ticker) ticker.placeholder = type === 'crypto' ? 'BTC / ETH' : 'AAPL / VUSA.L';
  const units = document.getElementById('qhUnits');
  if (units) units.placeholder = type === 'crypto' ? 'Number of coins' : 'Number of shares / units';
}

function nextHoldingId() {
  const ids = (Array.isArray(S.holdings) ? S.holdings : []).map(h => Number(h.id)).filter(Number.isFinite);
  return Math.max(Date.now(), ...ids.map(id => id + 1));
}

function refreshInvestmentViews() {
  renderHoldingsWithLive();
  renderInvestmentStats();
  renderStocksStats();
  renderCryptoStats();
  if (typeof renderOtherStats === 'function') renderOtherStats();
  renderPortfolioSnapshot();
  if (typeof renderInvestmentHistory === 'function') renderInvestmentHistory();
  renderOverview();
  renderOverviewCharts();
  renderClosed();
  renderDividends();
}

function quickAddHoldingFromModal() {
  if (!Array.isArray(S.holdings)) S.holdings = [];
  const field = id => document.getElementById(id);
  const name = (field('qhName')?.value || '').trim();
  const ticker = (field('qhTicker')?.value || '').trim().toUpperCase();
  const type = field('qhType')?.value || 'other';
  const investedRaw = field('qhInvested')?.value || '';
  const currentRaw = field('qhCurrent')?.value || '';
  const investedParsed = investedRaw.trim() ? parseMoney(investedRaw) : NaN;
  const currentParsed = currentRaw.trim() ? parseMoney(currentRaw) : NaN;
  const buyDate = field('qhBuyDate')?.value || new Date().toISOString().slice(0, 10);
  const units = field('qhUnits')?.value || '';
  const wrapper = ['isa', 'pension'].includes(type) ? (field('qhWrapper')?.value || '') : '';
  const category = ['property', 'other'].includes(type) ? (field('qhCategory')?.value || '') : '';
  const interestRate = type === 'cash' ? Number(field('qhInterest')?.value || 0) : 0;
  if (!name) { window.setFormFieldError?.('qhName', 'Enter the holding name.'); toast('Enter a holding name.'); field('qhName')?.focus(); return false; }
  if ((investedRaw.trim() && !Number.isFinite(investedParsed)) || (currentRaw.trim() && !Number.isFinite(currentParsed))) { toast('Enter valid numbers for invested and current value.'); return false; }
  if (Number.isNaN(investedParsed) && Number.isNaN(currentParsed)) { toast('Enter either the amount invested or the current value.'); field('qhInvested')?.focus(); return false; }
  if ((!Number.isNaN(investedParsed) && investedParsed < 0) || (!Number.isNaN(currentParsed) && currentParsed < 0)) { toast('Investment values cannot be negative.'); return false; }
  const invested = Number.isNaN(investedParsed) ? currentParsed : investedParsed;
  const current = Number.isNaN(currentParsed) ? invested : currentParsed;
  const linkedAccountIds = [...document.querySelectorAll('#qhAccountOptions input[type="checkbox"]:checked')].map(input => String(input.value)).filter(Boolean);
  const holding = { id: nextHoldingId(), name, ticker: ['stocks','etf','crypto'].includes(type) ? ticker : '', type, invested, current, buyDate, linkedAccountIds, notes: '', thesis: '', ...(units ? { shares: units } : {}), ...(wrapper ? { wrapper } : {}), ...(category ? { category } : {}), ...(type === 'cash' ? { interestRate } : {}) };
  S.holdings.push(holding);
  _addTx({ txtype: 'buy', date: buyDate, desc: 'Added ' + name + (ticker ? ' (' + ticker + ')' : ''), amount: invested, pnl: 0, notes: linkedAccountIds.length ? 'Linked account IDs: ' + linkedAccountIds.join(', ') : '' });
  save();
  closeModal('addHoldingModal');
  ['qhName', 'qhTicker', 'qhInvested', 'qhCurrent', 'qhBuyDate', 'qhUnits'].forEach(id => { const input = field(id); if (input) input.value = ''; });
  document.querySelectorAll('#qhAccountOptions input[type="checkbox"]').forEach(input => { input.checked = false; });
  const qhType = document.getElementById('qhType'); if (qhType) qhType.value = 'other';
  ['qhWrapper','qhCategory','qhInterest'].forEach(id => { const input = field(id); if (input) input.value = ''; });
  if (typeof updateQuickHoldingFields === 'function') updateQuickHoldingFields();
  if (typeof updateMainHoldingFields === 'function') updateMainHoldingFields();
  refreshInvestmentViews();
  toast('Added ' + name);
  return true;
}
function addHolding() {
  if (!Array.isArray(S.holdings)) S.holdings = [];
  const field = id => document.getElementById(id);
  const name = (field('hName')?.value || '').trim();
  const type = field('hType')?.value || 'stocks';
  const marketAsset = ['stocks', 'etf', 'crypto'].includes(type);
  const wrapperAsset = ['isa', 'pension'].includes(type);
  const ticker = marketAsset ? (field('hTicker')?.value || '').trim().toUpperCase() : '';
  const invested = parseMoney(field('hInvested')?.value || '');
  const currentRaw = field('hCurrent')?.value || '';
  const currentParsed = currentRaw.trim() ? parseMoney(currentRaw) : NaN;
  const buyPrice = marketAsset ? (field('hBuyPrice')?.value || '') : '';
  const shares = marketAsset ? (field('hShares')?.value || '') : '';
  const buyDate = field('hBuyDate')?.value || new Date().toISOString().slice(0, 10);
  const wrapper = wrapperAsset ? (field('hWrapper')?.value || '') : '';
  const category = ['property', 'other'].includes(type) ? (field('hCategory')?.value || '') : '';
  const interestRate = type === 'cash' ? Number(field('hInterest')?.value || 0) : 0;
  const notes = field('hNotes')?.value || '';
  const thesis = field('hThesis')?.value || '';
  if (!name) { toast('Enter a holding name.'); field('hName')?.focus(); return false; }
  if (!Number.isFinite(invested) || invested < 0) { toast('Enter a valid amount invested (zero is allowed).'); field('hInvested')?.focus(); return false; }
  if ((currentRaw.trim() && !Number.isFinite(currentParsed)) || (!Number.isNaN(currentParsed) && currentParsed < 0)) { toast('Enter a valid current value.'); field('hCurrent')?.focus(); return false; }
  const current = Number.isNaN(currentParsed) ? invested : currentParsed;
  S.holdings.push({ id: nextHoldingId(), name, ticker, type, invested, current, buyPrice, shares, buyDate, wrapper, category, interestRate, notes, thesis, linkedAccountIds: [] });
  _addTx({ txtype: 'buy', date: buyDate, desc: `Bought ${name}${ticker ? ' (' + ticker + ')' : ''}`, amount: invested, pnl: 0, notes });
  save();
  ['hName', 'hTicker', 'hInvested', 'hCurrent', 'hBuyPrice', 'hShares', 'hBuyDate', 'hCategory', 'hInterest', 'hNotes', 'hThesis'].forEach(id => { const el = field(id); if (el) el.value = ''; });
  if (field('hType')) field('hType').value = 'stocks';
  if (field('hWrapper')) field('hWrapper').value = '';
  if (typeof updateMainHoldingFields === 'function') updateMainHoldingFields();
  refreshInvestmentViews();
  toast(`Added ${name}`);
  return true;
}

function addInlineHolding(kind) {
  if (!Array.isArray(S.holdings)) S.holdings = [];
  const prefix = kind === 'crypto' ? 'cryptoInline' : 'stockInline';
  const field = suffix => document.getElementById(prefix + suffix);
  const name = (field('Name')?.value || '').trim();
  const ticker = (field('Ticker')?.value || '').trim().toUpperCase();
  const investedRaw = field('Invested')?.value || '';
  const currentRaw = field('Current')?.value || '';
  const investedParsed = investedRaw.trim() ? parseMoney(investedRaw) : NaN;
  const currentParsed = currentRaw.trim() ? parseMoney(currentRaw) : NaN;
  const shares = field('Shares')?.value || '';
  if (!name) { toast(`Enter a ${kind === 'crypto' ? 'token' : 'stock'} name.`); field('Name')?.focus(); return false; }
  if ((investedRaw.trim() && !Number.isFinite(investedParsed)) || (currentRaw.trim() && !Number.isFinite(currentParsed))) { toast('Enter valid numbers for invested and current value.'); return false; }
  if (Number.isNaN(investedParsed) && Number.isNaN(currentParsed)) { toast('Enter either invested amount or current value.'); field('Invested')?.focus(); return false; }
  if ((!Number.isNaN(investedParsed) && investedParsed < 0) || (!Number.isNaN(currentParsed) && currentParsed < 0)) { toast('Investment values cannot be negative.'); return false; }
  const invested = Number.isNaN(investedParsed) ? currentParsed : investedParsed;
  const current = Number.isNaN(currentParsed) ? invested : currentParsed;
  const buyDate = new Date().toISOString().slice(0, 10);
  S.holdings.push({ id: nextHoldingId(), name, ticker, type: kind, invested, current, shares, buyDate, wrapper: kind === 'stocks' ? 'GIA' : '', notes: '', thesis: '', linkedAccountIds: [] });
  _addTx({ txtype: 'buy', date: buyDate, desc: `Bought ${name}${ticker ? ' (' + ticker + ')' : ''}`, amount: invested, pnl: 0, notes: 'Inline entry' });
  ['Name', 'Ticker', 'Invested', 'Current', 'Shares'].forEach(suffix => { const el = field(suffix); if (el) el.value = ''; });
  save();
  refreshInvestmentViews();
  toast(`Added ${name}`);
  return true;
}

function _holdingIdMatches(holding, id) {
  return holding && id != null && String(holding.id) === String(id);
}

function _findHoldingById(id) {
  return (Array.isArray(S.holdings) ? S.holdings : []).find(h => _holdingIdMatches(h, id));
}

function deleteHolding(id) {
  const idx = (Array.isArray(S.holdings) ? S.holdings : []).findIndex(h => _holdingIdMatches(h, id));
  if (idx === -1) return;
  const deleted = S.holdings.splice(idx, 1)[0];
  window._lastDeletedHolding = { item: deleted, index: idx };
  save(); renderHoldings(); renderOverview(); renderStocksHoldings(); renderCryptoHoldings(); renderOverviewCharts(); renderPortfolioSnapshot(); renderHeatmap(); toast('Holding deleted');
}

function deleteClosedHolding(i) {
  const deleted = S.closedHoldings.splice(i, 1)[0];
  window._lastDeletedClosedHolding = { item: deleted, index: i };
  save(); renderClosed(); toast('Deleted');
}

function moveHoldingUp(i) {
  if (i <= 0) return;
  [S.holdings[i], S.holdings[i - 1]] = [S.holdings[i - 1], S.holdings[i]];
  save(); renderHoldings(); renderStocksHoldings(); renderCryptoHoldings(); toast('Moved up');
}

function moveHoldingDown(i) {
  if (i >= S.holdings.length - 1) return;
  [S.holdings[i], S.holdings[i + 1]] = [S.holdings[i + 1], S.holdings[i]];
  save(); renderHoldings(); renderStocksHoldings(); renderCryptoHoldings(); toast('Moved down');
}

function updateEditHoldingFields() {
  const type = document.getElementById('em-type')?.value || 'other';
  const show = (selector, visible) => document.querySelectorAll(selector).forEach(el => el.classList.toggle('hidden', !visible));
  const marketAsset = ['stocks', 'etf', 'crypto'].includes(type);
  show('.em-ticker-field', marketAsset);
  show('.em-units-field', marketAsset);
  show('.em-buyprice-field', marketAsset);
  show('.em-wrapper-field', ['isa', 'pension'].includes(type));
  show('.em-category-field', ['property', 'other'].includes(type));
  show('.em-interest-field', type === 'cash');
}

function openEditHolding(id) {
  const h = _findHoldingById(id);
  if (!h) { toast('This holding could not be found. Refresh the page and try again.'); return; }
  editingId = h.id;
  const editGrid = document.getElementById('editFormGrid');
  if (!editGrid) { toast('The holding editor is unavailable. Please refresh the page.'); return; }
  editGrid.innerHTML = `
    <div class="ff"><label>Name</label><input type="text" id="em-name" value="${escHtml(h.name)}"/></div>
    <div class="ff em-ticker-field"><label>Ticker / symbol</label><input type="text" id="em-ticker" value="${escHtml(h.ticker || '')}"/></div>
    <div class="ff"><label>Type</label>
      <select id="em-type" onchange="updateEditHoldingFields()">${['stocks', 'isa', 'etf', 'crypto', 'cash', 'pension', 'property', 'other'].map(t => `<option value="${t}"${h.type === t ? ' selected' : ''}>${t}</option>`).join('')}</select>
    </div>
    <div class="ff money-field"><label>Invested</label><input type="text" id="em-invested" value="${h.invested.toLocaleString('en-GB')}" oninput="formatMoney(this)"/><span class="currency">£</span></div>
    <div class="ff money-field"><label>Current value</label><input type="text" id="em-current" value="${h.current.toLocaleString('en-GB')}" oninput="formatMoney(this)"/><span class="currency">£</span></div>
    <div class="ff money-field"><label>Buy price / unit</label><input type="text" id="em-buyprice" value="${h.buyPrice ? parseFloat(h.buyPrice).toLocaleString('en-GB') : ''}" oninput="formatMoney(this)"/><span class="currency">£</span></div>
    <div class="ff em-units-field"><label>Shares / units</label><input type="number" id="em-shares" value="${h.shares || ''}" step="any"/></div>
    <div class="ff"><label>Buy date</label><input type="date" id="em-buydate" value="${h.buyDate || ''}"/></div>
    <div class="ff em-wrapper-field"><label>Wrapper</label>
      <select id="em-wrapper">${['', 'ISA', 'SIPP', 'GIA', 'LISA'].map(w => `<option value="${w}"${h.wrapper === w ? ' selected' : ''}>${w || 'None'}</option>`).join('')}</select>
    </div>
    <div class="ff em-category-field"><label>Asset category</label><select id="em-category"><option value="">Choose category</option>${['Property','Vehicle','Art','Collectible','Business','Other'].map(v => `<option value="${v}"${(h.category || (h.type === 'property' ? 'Property' : '')) === v ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="ff em-interest-field"><label>Interest rate (%)</label><input type="number" id="em-interest" min="0" step="0.01" value="${h.interestRate || ''}"/></div>
    <div class="ff full-col"><label>Notes</label><textarea id="em-notes">${escHtml(h.notes || '')}</textarea></div>
    <details class="ff full-col investment-account-disclosure"><summary>Linked account(s) <span class="field-hint">Optional · expand to manage</span></summary><div id="em-account-options" class="investment-account-options">${S.accounts.map(account => `<label class="investment-account-option"><input type="checkbox" value="${account.id || ''}" ${(h.linkedAccountIds || []).includes(String(account.id || '')) ? 'checked' : ''}><span>${escHtml(account.name)} · ${escHtml(account.provider || account.type)}</span></label>`).join('')}</div></details>
    <div class="ff full-col"><label>Investment thesis</label><textarea id="em-thesis" placeholder="Why do you hold this? Target price, catalyst…">${escHtml(h.thesis || '')}</textarea></div>
  `;
  ['editSellPrice', 'editSellDate', 'editSellTotal'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  openModal('editModal');
  updateEditHoldingFields();
}

function saveEditHolding() {
  const h = _findHoldingById(editingId);
  if (!h) { toast('This holding could not be found. Close the editor and try again.'); return; }
  const name = document.getElementById('em-name')?.value.trim();
  const invested = parseMoney(document.getElementById('em-invested')?.value || '');
  const current = parseMoney(document.getElementById('em-current')?.value || '');
  if (!name) { toast('Enter a holding name.'); document.getElementById('em-name')?.focus(); return; }
  if (!Number.isFinite(invested) || invested < 0 || !Number.isFinite(current) || current < 0) { toast('Enter valid non-negative invested and current values.'); return; }
  h.name = name;
  h.type = document.getElementById('em-type').value;
  const marketAsset = ['stocks', 'etf', 'crypto'].includes(h.type);
  h.ticker = marketAsset ? (document.getElementById('em-ticker')?.value || '').trim().toUpperCase() : '';
  h.invested = invested;
  h.current = current;
  h.buyPrice = marketAsset ? document.getElementById('em-buyprice').value : '';
  h.shares = marketAsset ? (document.getElementById('em-shares')?.value || '') : '';
  h.buyDate = document.getElementById('em-buydate').value;
  h.wrapper = ['isa', 'pension'].includes(h.type) ? (document.getElementById('em-wrapper')?.value || '') : '';
  h.category = ['property', 'other'].includes(h.type) ? (document.getElementById('em-category')?.value || '') : '';
  h.interestRate = h.type === 'cash' ? Number(document.getElementById('em-interest')?.value || 0) : 0;
  h.notes = document.getElementById('em-notes').value;
  h.thesis = (document.getElementById('em-thesis') || {}).value || '';
  h.linkedAccountIds = [...document.querySelectorAll('#em-account-options input[type="checkbox"]')].filter(input => input.checked).map(input => input.value).filter(Boolean);
  save(); closeModal('editModal'); renderHoldings(); renderStocksHoldings(); renderCryptoHoldings(); renderOverview(); renderOverviewCharts(); renderPortfolioSnapshot(); renderHeatmap(); toast('Saved');
}

function sellHolding() {
  const h = _findHoldingById(editingId);
  if (!h) return;
  const sellPrice = document.getElementById('editSellPrice').value;
  const sellDate = document.getElementById('editSellDate').value || new Date().toISOString().split('T')[0];
  const sellTotalInput = document.getElementById('editSellTotal')?.value ?? '';
  const sellTotal = String(sellTotalInput).trim() === '' ? Number(h.current) : parseMoney(sellTotalInput);
  if (!Number.isFinite(sellTotal) || sellTotal < 0) {
    toast('Enter a valid sale total of £0 or more.');
    return;
  }
  const pl = sellTotal - h.invested;
  S.closedHoldings.push({ ...h, sellPrice, sellDate, soldFor: sellTotal });
  S.holdings = S.holdings.filter(x => !_holdingIdMatches(x, editingId));
  _addTx({ txtype: 'sell', date: sellDate, desc: `Sold ${h.name}${h.ticker ? ' (' + h.ticker + ')' : ''}`, amount: sellTotal, pnl: pl, notes: `Cost: ${fmt(h.invested)} · Proceeds: ${fmt(sellTotal)}` });
  save(); closeModal('editModal'); renderHoldings(); renderStocksHoldings(); renderCryptoHoldings(); renderClosed(); renderOverview(); renderOverviewCharts(); renderPortfolioSnapshot(); renderHeatmap();
  renderInvestmentHistory();
  toast(`Sold ${h.name} · P&L: ${fmtS(pl)}`);
}

// ─── Overview charts (unchanged logic, kept for compatibility) ────
function renderOverviewCharts() {
  const H = S.holdings;
  const isDark = matchMedia('(prefers-color-scheme: dark)').matches;
  const textCol = isDark ? '#b4b2a9' : '#5f5e5a';
  const gridCol = isDark ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.06)';
  const typeColors = { stocks: '#185FA5', crypto: '#534AB7', isa: '#3B6D11', pension: '#BA7517', cash: '#888780', other: '#5F5E5A' };

  const types = [...new Set(H.map(h => h.type))];
  const allocData = types.map(t => {
    const { current } = computeWithLive(H.filter(h => h.type === t));
    return { type: t, val: current };
  });
  const total = allocData.reduce((s, d) => s + d.val, 0);

  if (invAllocDoughnut) invAllocDoughnut.destroy();
  const allocEl = document.getElementById('allocChart');
  if (allocEl) {
    invAllocDoughnut = new Chart(allocEl, {
      type: 'doughnut',
      data: {
        labels: allocData.map(d => d.type),
        datasets: [{ data: allocData.map(d => d.val), backgroundColor: allocData.map(d => typeColors[d.type] || '#888'), borderWidth: 0, hoverOffset: 4 }],
      },
      options: {
        responsive: true, maintainAspectRatio: false, cutout: '68%',
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${c.label}: ${fmt(c.raw)} (${((c.raw / total) * 100).toFixed(0)}%)` } } },
      },
    });
  }

  const legendEl = document.getElementById('allocLegend');
  if (legendEl) {
    legendEl.innerHTML = allocData.map(d => `
      <div class="alloc-row">
        <span class="alloc-label"><span class="alloc-dot" style="background:${typeColors[d.type] || '#888'}"></span>${d.type}</span>
        <div class="alloc-bar-track"><div class="alloc-bar-fill" style="width:${Math.round((d.val / total) * 100)}%;background:${typeColors[d.type] || '#888'};"></div></div>
        <span class="alloc-pct">${Math.round((d.val / total) * 100)}%</span>
      </div>`).join('');
  }

  if (invPlBar) invPlBar.destroy();
  const plEl = document.getElementById('plChart');
  if (plEl) {
    invPlBar = new Chart(plEl, {
      type: 'bar',
      data: {
        labels: H.map(h => h.ticker || h.name.split(' ')[0]),
        datasets: [{
          label: 'P&L',
          data: H.map(h => { const cur = (getLivePrice(h.ticker)?.price * (parseFloat(h.shares) || 1)) || h.current; return cur - h.invested; }),
          backgroundColor: H.map(h => { const cur = (getLivePrice(h.ticker)?.price * (parseFloat(h.shares) || 1)) || h.current; return (cur - h.invested) >= 0 ? '#639922' : '#E24B4A'; }),
          borderRadius: 4, barThickness: 14,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `P&L: ${fmtS(c.raw)}` } } },
        scales: {
          x: { ticks: { color: textCol, font: { size: 11 } }, grid: { display: false } },
          y: { ticks: { color: textCol, font: { size: 11 }, callback: v => (v >= 0 ? '+' : '') + '£' + Math.round(Math.abs(v) / 1000) + 'k' }, grid: { color: gridCol } },
        },
      },
    });
  }
}

// ─── Tab switching ────────────────────────────────────────────────
function invTab(tab, el) {
  document.getElementById('page-investments')?.setAttribute('data-inv-tab', tab);
  document.querySelectorAll('#page-investments .tab-btn').forEach(b => b.classList.remove('active'));
  if (el) el.classList.add('active');
  document.querySelectorAll('#page-investments .tab-pane').forEach(t => t.classList.remove('active'));
  const pane = document.getElementById('invtab-' + tab);
  if (pane) pane.classList.add('active');
  if (tab === 'all') { renderInvestments(); renderInvestmentStats(); }
  if (tab === 'stocks') { renderStocksHoldings(); renderStocksStats(); }
  if (tab === 'crypto') { renderCryptoHoldings(); renderCryptoStats(); }
  if (tab === 'other') { renderOtherHoldings(); renderOtherStats(); }
  if (tab === 'watchlist') { renderPriceGrid(); }
  if (tab === 'closed') { renderClosed(); }
  if (tab === 'heatmap') { renderHeatmap(); }
  if (tab === 'dividends') { renderDividends(); }
  if (tab === 'alerts') { renderAlertsList(); }
}

function setHFilter(f, el) {
  allFilter = f;
  document.querySelectorAll('#invtab-all .filter-btn').forEach(b => b.classList.remove('active'));
  if (el) el.classList.add('active');
  renderInvestments();
}

// ─── Utility formatters ───────────────────────────────────────────
function fmtPrice(p, sym, dec) {
  if (p == null || isNaN(p)) return '—';
  const d = dec !== undefined ? dec : (p < 10 ? 4 : p < 1000 ? 2 : 0);
  return p.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
}
function fmtVol(v) {
  if (!v) return '—';
  if (v >= 1e9) return (v / 1e9).toFixed(1) + 'B';
  if (v >= 1e6) return (v / 1e6).toFixed(1) + 'M';
  if (v >= 1e3) return (v / 1e3).toFixed(0) + 'K';
  return v;
}
function fmt2(n) {
  if (n == null || isNaN(n)) return '—';
  return n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function tickerBadge(t) { return `<span class="ticker-badge">${t}</span>`; }
function pctBadge(ret) { return `<span class="pct-badge ${ret >= 0 ? 'pct-pos' : 'pct-neg'}">${fmtP(ret)}</span>`; }
function emptyRow(cols, msg) {
  return `<tr><td colspan="${cols}"><div class="empty"><div class="ei">◫</div><p>${msg}</p></div></td></tr>`;
}
function escHtml(s) {
  return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ─── CSS injection ────────────────────────────────────────────────
function injectLiveStyles() {
  if (document.getElementById('inv-live-styles')) return;
  const s = document.createElement('style');
  s.id = 'inv-live-styles';
  s.textContent = `
    .live-tag{display:inline-block;background:#EAF3DE;color:#27500A;border-radius:4px;padding:1px 5px;font-size:10px;font-weight:500;margin-left:4px;vertical-align:middle;}
    .pct-badge{display:inline-block;border-radius:4px;padding:2px 6px;font-size:11px;font-weight:500;}
    .pct-pos{background:#EAF3DE;color:#27500A;}
    .pct-neg{background:#FCEBEB;color:#791F1F;}
    .fw6{font-variation-settings:'wght' 600;}
    .ticker-badge{display:inline-block;background:var(--bg,#f1efe8);border:0.5px solid rgba(0,0,0,.1);border-radius:4px;padding:1px 5px;font-size:10px;color:var(--muted,#888);margin-left:4px;vertical-align:middle;}
    .price-card{position:relative;transition:border-color .15s;}
    .price-card.flash-up{animation:flashUp .7s ease;}
    .price-card.flash-dn{animation:flashDn .7s ease;}
    @keyframes flashUp{0%{background:#EAF3DE;}100%{background:inherit;}}
    @keyframes flashDn{0%{background:#FCEBEB;}100%{background:inherit;}}
    .sparkline-wrap{height:38px;margin-top:8px;}
    .sparkline-wrap canvas{width:100%!important;height:38px!important;}
    .range-bar-wrap{margin-top:6px;}
    .range-labels{display:flex;justify-content:space-between;font-size:10px;color:var(--muted,#888);margin-bottom:2px;}
    .range-track{height:3px;background:rgba(0,0,0,.08);border-radius:4px;position:relative;}
    .range-thumb{position:absolute;top:-3px;width:9px;height:9px;border-radius:50%;background:var(--text,#222);border:2px solid var(--surface,#fff);}
    .card-type-badge{font-size:10px;padding:2px 7px;border-radius:12px;font-weight:500;}
    .badge-stock{background:#E6F1FB;color:#0C447C;}
    .badge-crypto{background:#EEEDFE;color:#3C3489;}
    .badge-index{background:#FAEEDA;color:#854F0B;}
    .badge-etf{background:#EAF3DE;color:#27500A;}
    .chg-badge{font-size:11px;font-weight:500;padding:2px 6px;border-radius:4px;}
    .chg-up{background:#EAF3DE;color:#27500A;}
    .chg-dn{background:#FCEBEB;color:#791F1F;}
    .alloc-row{display:flex;align-items:center;justify-content:space-between;font-size:12px;gap:6px;margin-bottom:5px;}
    .alloc-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0;display:inline-block;}
    .alloc-label{display:flex;align-items:center;gap:5px;min-width:64px;color:var(--muted,#888);}
    .alloc-bar-track{flex:1;background:rgba(0,0,0,.07);border-radius:4px;height:4px;}
    .alloc-bar-fill{height:4px;border-radius:4px;}
    .alloc-pct{font-weight:500;min-width:28px;text-align:right;}
    .mkt-card{background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:10px 14px;}
    .mkt-label{font-size:10px;color:var(--muted);text-transform:uppercase;letter-spacing:.4px;margin-bottom:4px;font-variation-settings:'wght' 600;}
    .mkt-val{font-size:16px;font-variation-settings:'wght' 700;font-variant-numeric:tabular-nums;}
    .mkt-sub{font-size:11px;margin-top:2px;}
    .ticker-tape{overflow:hidden;border-top:1px solid var(--border);border-bottom:1px solid var(--border);padding:5px 0;background:var(--surface2);margin-bottom:18px;user-select:none;}
    .ticker-inner{display:flex;white-space:nowrap;animation:tickerScroll 35s linear infinite;}
    .ticker-inner:hover{animation-play-state:paused;}
    .ticker-item{display:inline-flex;align-items:center;gap:6px;padding:0 20px;font-size:12px;border-right:1px solid var(--border);}
    .ticker-sym{font-variation-settings:'wght' 700;}
    .ticker-price{font-variant-numeric:tabular-nums;}
    .ticker-chg{font-size:11px;}
    .up{color:var(--green,#0a8f5c);}
    .dn{color:var(--red,#cc3333);}
    @keyframes tickerScroll{from{transform:translateX(0);}to{transform:translateX(-50%);}}
    .loading-card{border:1px solid var(--border);border-radius:12px;padding:16px;background:var(--surface);}
    @keyframes shimmer{0%,100%{opacity:.4;}50%{opacity:.9;}}
    .loading-bar{height:10px;background:var(--border2);border-radius:4px;margin-bottom:8px;animation:shimmer 1.5s infinite;}
    .loading-bar.wide{width:80%;}
    .loading-bar.short{width:50%;}
    .loading-bar.price{height:20px;width:65%;}
    .investment-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:18px;}
  `;
  document.head.appendChild(s);
}

// ─── Init ─────────────────────────────────────────────────────────
function initInvestments() {
  injectLiveStyles();
  if (!S.dividends) S.dividends = [];
  if (!S.watchlist) S.watchlist = [];
  if (!S.closedHoldings) S.closedHoldings = [];
  const bdEl = document.getElementById('hBuyDate');
  if (bdEl && !bdEl.value) bdEl.value = new Date().toISOString().split('T')[0];
  // No FX provider or currency selector is configured; render stored GBP values.
  fetchAllLivePrices();
  startLiveRefresh();
}
