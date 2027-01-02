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
let invPortfolioChart = null;
let invHoldingCharts = {};
let invHoldingChartPeriods = {};
let expandedInvestmentHoldingChartId = null;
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
  if (!_marketRefreshInProgress) renderInvestmentCharts();
  if (typeof renderOverview === 'function') renderOverview();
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
      ensureInvestmentAccountCashBalances();
  fetchAllLivePrices();
      recordInvestmentPortfolioSnapshot();
      save();
      renderInvestmentCharts();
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
  if (liveInterval) clearInterval(liveInterval);
  // Quotes are refreshed periodically while the app is visible. Portfolio values
  // are recalculated from the latest quote × units whenever the data returns.
  if (typeof window.setInterval === 'function') {
    liveInterval = window.setInterval(() => {
      if (!document.hidden && !_marketRefreshInProgress) refreshMarketPrices({ automatic: true });
    }, 5 * 60 * 1000);
  }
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

function recordInvestmentPortfolioSnapshot() {
  if (!Array.isArray(S.investmentPortfolioSnapshots)) S.investmentPortfolioSnapshots = [];
  const holdingsValue = computeWithLive(Array.isArray(S.holdings) ? S.holdings : []).current;
  const cashValue = investmentAccountRecords().reduce((sum, account) => sum + investmentAccountCash(account), 0);
  const now = new Date();
  const snapshot = { date: now.toISOString().slice(0, 10), capturedAt: now.toISOString(), holdingsValue, cashValue, totalValue: holdingsValue + cashValue };
  const existing = S.investmentPortfolioSnapshots.find(item => item && item.date === snapshot.date);
  const changed = !existing
    || Number(existing.holdingsValue) !== holdingsValue
    || Number(existing.cashValue) !== cashValue
    || Number(existing.totalValue) !== snapshot.totalValue;
  if (existing) Object.assign(existing, snapshot);
  else S.investmentPortfolioSnapshots.push(snapshot);
  S.investmentPortfolioSnapshots.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (S.investmentPortfolioSnapshots.length > 365) S.investmentPortfolioSnapshots.splice(0, S.investmentPortfolioSnapshots.length - 365);
  return changed;
}

function buildInvestmentPortfolioTimeline() {
  const transactions = Array.isArray(S.transactions) ? S.transactions : [];
  const accounts = investmentAccountRecords();
  const accountEvents = [];
  const dates = new Set();
  const cashBaseline = new Map();

  accounts.forEach(account => {
    const accountId = String(account.id);
    const events = transactions.filter(tx => {
      if (!tx || String(tx.accountId ?? (tx.source === 'investment-account' ? tx.sourceId : '')) !== accountId) return false;
      if (!isValidInvestmentDate(String(tx.date || ''))) return false;
      const source = String(tx.source || '');
      if (!['investment-account', 'investment', 'dividend'].includes(source)) return false;
      return ['deposit', 'withdrawal', 'buy', 'opening', 'sell'].includes(String(tx.txtype || '').toLowerCase());
    }).map(tx => {
      const type = String(tx.txtype || '').toLowerCase();
      const amount = Math.abs(Number(tx.amount) || 0);
      const delta = ['deposit', 'sell'].includes(type) ? amount : -amount;
      return { date: String(tx.date), delta, type, tx };
    });
    const hasTrades = events.some(event => ['buy', 'opening', 'sell'].includes(event.type));
    const netMovement = events.reduce((sum, event) => sum + event.delta, 0);
    const baseline = hasTrades ? investmentAccountCash(account) - netMovement
      : events.length ? 0 : investmentAccountCash(account);
    cashBaseline.set(accountId, baseline);
    events.forEach(event => { accountEvents.push(event); dates.add(event.date); });
  });

  const holdings = (Array.isArray(S.holdings) ? S.holdings : []).filter(h =>
    h && h.ticker && ['stock', 'stocks', 'isa', 'etf'].includes(String(h.type || '').toLowerCase()));
  const holdingModels = holdings.map(holding => {
    const trades = transactions.filter(tx => tx && tx.source === 'investment'
      && String(tx.sourceId) === String(holding.id)
      && ['buy', 'opening', 'sell'].includes(String(tx.txtype || '').toLowerCase())
      && isValidInvestmentDate(String(tx.date || '')))
      .map(tx => {
        const type = String(tx.txtype).toLowerCase();
        const amount = Math.abs(Number(tx.amount) || 0);
        const shares = Math.abs(Number(tx.shares) || (Number(tx.buyPrice) > 0 ? amount / Number(tx.buyPrice) : 0));
        return { date: String(tx.date), type, amount, shares };
      });
    trades.forEach(trade => dates.add(trade.date));
    const history = (Array.isArray(S.marketHistory?.[holding.ticker]) ? S.marketHistory[holding.ticker] : [])
      .filter(point => point && Number(point.price) > 0 && isValidInvestmentDate(String(point.date || '').slice(0, 10)))
      .map(point => ({ date: String(point.date).slice(0, 10), price: Number(point.price) }))
      .sort((a, b) => a.date.localeCompare(b.date));
    history.forEach(point => dates.add(point.date));
    const sharesNow = Math.max(0, Number(holding.shares) || 0);
    const investedNow = Math.max(0, Number(holding.invested) || 0);
    const fallbackUnitCost = sharesNow > 0 ? investedNow / sharesNow : 0;
    return { holding, trades, history, sharesNow, fallbackUnitCost };
  });

  if (!dates.size) return [];
  const sortedDates = [...dates].sort();
  const today = new Date().toISOString().slice(0, 10);
  dates.add(today);
  const labels = [...dates].sort();
  const cash = new Map(cashBaseline);
  const points = [];
  labels.forEach(date => {
    accountEvents.filter(event => event.date === date).forEach(event => {
      const accountId = String(event.tx.accountId ?? (event.tx.source === 'investment-account' ? event.tx.sourceId : ''));
      cash.set(accountId, (cash.get(accountId) || 0) + event.delta);
    });
    const cashValue = [...cash.values()].reduce((sum, value) => sum + value, 0);
    const holdingsValue = holdingModels.reduce((sum, model) => {
      const { holding, trades, history, sharesNow, fallbackUnitCost } = model;
      const futureTrades = trades.filter(trade => trade.date > date);
      const shares = Math.max(0, sharesNow - futureTrades.reduce((total, trade) =>
        total + (trade.type === 'sell' ? -trade.shares : trade.shares), 0));
      if (!shares) return sum;
      const firstTrade = trades.length ? trades[0].date : String(holding.buyDate || holding.date || '').slice(0, 10);
      if (firstTrade && isValidInvestmentDate(firstTrade) && date < firstTrade) return sum;
      const quote = [...history].reverse().find(point => point.date <= date);
      const price = quote ? marketPriceInGBP({ price: quote.price, currency: S.marketQuotes?.[holding.ticker]?.currency || 'GBP' }) : fallbackUnitCost;
      return sum + shares * (Number(price) || 0);
    }, 0);
    points.push({ date, totalValue: cashValue + holdingsValue, cashValue, holdingsValue });
  });
  return points;
}

function renderInvestmentCharts() {
  // Refresh today's point from the same holdings + account-cash totals used by
  // the Investments summary. Older daily points remain historical snapshots.
  if (recordInvestmentPortfolioSnapshot()) save();
  const canvas = document.getElementById('investmentPortfolioChart');
  const empty = document.getElementById('investmentPortfolioChartEmpty');
  const snapshots = (Array.isArray(S.investmentPortfolioSnapshots) ? S.investmentPortfolioSnapshots : []).filter(item => item && Number.isFinite(Number(item.totalValue)) && item.date);
  const timeline = buildInvestmentPortfolioTimeline();
  const timelineByDate = new Map(timeline.map(point => [point.date, point.totalValue]));
  const tradeEvents = (Array.isArray(S.transactions) ? S.transactions : [])
    .filter(tx => tx && tx.source === 'investment' && ['buy', 'opening', 'sell'].includes(String(tx.txtype || '').toLowerCase()) && isValidInvestmentDate(String(tx.date || '')))
    .map(tx => ({ date: String(tx.date), type: String(tx.txtype).toLowerCase() === 'sell' ? 'sell' : 'buy', desc: String(tx.desc || ''), amount: Number(tx.amount) || 0 }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const chartLabels = [...new Set([...timeline.map(point => point.date), ...snapshots.map(item => String(item.date)), ...tradeEvents.map(event => event.date)])].sort();
  const snapshotValues = new Map(snapshots.map(item => [String(item.date), Number(item.totalValue)]));
  // Reconstructed dated cash, trade and market-price history takes precedence
  // over old snapshots that may contain a stale deleted-holding value.
  const chartValues = new Map([...snapshotValues, ...timelineByDate]);
  const eventList = document.getElementById('investmentPortfolioTradeEvents');
  if (eventList) eventList.innerHTML = tradeEvents.length
    ? '<span class="investment-trade-events-label">Trade dates</span>' + tradeEvents.map(event => '<span class="investment-trade-event ' + event.type + '"><span>' + (event.type === 'sell' ? 'Sell' : 'Buy') + '</span><time datetime="' + escHtml(event.date) + '">' + escHtml(fmtDate(event.date)) + '</time></span>').join('')
    : '';
  const tradeMarkerPlugin = {
    id: 'investmentTradeTimeline',
    afterDraw(chart) {
      const xScale = chart.scales?.x, area = chart.chartArea;
      const events = chart.$investmentTradeEvents || [];
      const labels = chart.$investmentTradeLabels || [];
      if (!xScale || !area || !events.length) return;
      const ctx = chart.ctx;
      ctx.save();
      events.forEach(event => {
        const index = labels.indexOf(event.date);
        if (index < 0) return;
        const x = xScale.getPixelForValue(index), y = area.bottom - 4;
        ctx.strokeStyle = event.type === 'sell' ? '#c44b4b' : '#21865a';
        ctx.fillStyle = ctx.strokeStyle;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, area.bottom - 13);
        ctx.lineTo(x, y - 3);
        ctx.stroke();
        ctx.beginPath();
        if (event.type === 'sell') { ctx.moveTo(x, y + 3); ctx.lineTo(x - 4, y - 3); ctx.lineTo(x + 4, y - 3); }
        else { ctx.moveTo(x, y - 4); ctx.lineTo(x - 4, y + 2); ctx.lineTo(x + 4, y + 2); }
        ctx.closePath();
        ctx.fill();
      });
      ctx.restore();
    }
  };
  if (canvas && typeof Chart !== 'undefined' && chartValues.size) {
    const chartData = chartLabels.map(date => chartValues.has(date) ? chartValues.get(date) : null);
    const pointRadius = chartLabels.map(date => chartValues.has(date) ? (chartValues.size > 1 ? 1.5 : 4) : 0);
    if (invPortfolioChart && invPortfolioChart.canvas !== canvas) {
      invPortfolioChart.destroy();
      invPortfolioChart = null;
    }
    if (!invPortfolioChart) {
      invPortfolioChart = new Chart(canvas, {
        type: 'line',
        data: { labels: chartLabels, datasets: [{ label: 'Portfolio value', data: chartData, borderColor: '#21865a', backgroundColor: 'rgba(33,134,90,.10)', fill: true, tension: .28, spanGaps: true, pointRadius, borderWidth: 2 }] },
        options: { responsive: true, maintainAspectRatio: false, interaction: { intersect: false, mode: 'index' }, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false }, ticks: { maxTicksLimit: 8 } }, y: { ticks: { callback: value => fmt(value) } } } },
        plugins: [tradeMarkerPlugin]
      });
    } else {
      invPortfolioChart.data.labels = chartLabels;
      invPortfolioChart.data.datasets[0].data = chartData;
      invPortfolioChart.data.datasets[0].pointRadius = pointRadius;
      invPortfolioChart.update('none');
    }
    invPortfolioChart.$investmentTradeEvents = tradeEvents;
    invPortfolioChart.$investmentTradeLabels = chartLabels;
    invPortfolioChart.update('none');
  } else if (invPortfolioChart) {
    invPortfolioChart.destroy();
    invPortfolioChart = null;
  }
  if (empty) empty.hidden = Boolean(canvas && typeof Chart !== 'undefined' && chartValues.size > 1);
  const container = document.getElementById('investmentHoldingCharts');
  if (!container) return;
  container.setAttribute?.('aria-busy', 'false');
  Object.values(invHoldingCharts).forEach(chart => chart && chart.destroy());
  invHoldingCharts = {};
  const holdings = (Array.isArray(S.holdings) ? S.holdings : []).filter(h => h && ['stock', 'stocks', 'isa', 'etf'].includes(String(h.type || '').toLowerCase()) && h.ticker);
  const section = document.getElementById('investmentHoldingChartsSection');
  if (section) section.hidden = holdings.length === 0;
  if (!holdings.length) { container.innerHTML = ''; return; }
  if (!container.dataset.chartControlsBound) {
    container.addEventListener('click', event => {
      const button = event.target?.closest?.('[data-chart-action]');
      if (!button || !container.contains(button)) return;
      const holdingId = button.getAttribute('data-holding-id');
      if (button.dataset.chartAction === 'period') {
        invHoldingChartPeriods[holdingId] = button.dataset.period || '1Y';
      } else if (button.dataset.chartAction === 'expand') {
        expandedInvestmentHoldingChartId = expandedInvestmentHoldingChartId === holdingId ? null : holdingId;
      }
      renderInvestmentCharts();
      const chart = invHoldingCharts[holdingId];
      if (chart) requestAnimationFrame(() => chart.resize());
    });
    container.dataset.chartControlsBound = 'true';
  }
  container.innerHTML = holdings.map((h, i) => {
    const units = Number(h.shares) || 0;
    const live = getLivePrice(h.ticker);
    const history = Array.isArray(S.marketHistory?.[h.ticker]) ? S.marketHistory[h.ticker] : [];
    const last = history[history.length - 1];
    const price = live ? marketPriceInGBP(live) : last ? marketPriceInGBP({ price: last.price, currency: S.marketQuotes?.[h.ticker]?.currency || 'GBP' }) : Number(h.buyPrice) || 0;
    const value = live && units > 0 ? price * units : Number(h.current) || 0;
    const chartKey = String(h.id ?? i);
    const chartId = 'investmentHoldingChart' + i;
    const period = invHoldingChartPeriods[chartKey] || '1Y';
    const expanded = expandedInvestmentHoldingChartId === chartKey;
    const averageCost = units > 0 ? (Number(h.invested) || 0) / units : 0;
    const invested = Math.max(0, Number(h.invested) || 0);
    const holdingPnl = value - invested;
    const holdingPnlPct = invested > 0 ? (holdingPnl / invested) * 100 : null;
    const pnlClass = holdingPnl > 0 ? 'pos' : holdingPnl < 0 ? 'neg' : '';
    const pnlSummary = invested > 0 ? '<span class="investment-chart-performance ' + pnlClass + '">' + fmtS(holdingPnl) + ' (' + (holdingPnl > 0 ? '+' : '') + holdingPnlPct.toFixed(2) + '%)</span>' : '';
    return '<article class="investment-holding-chart-card' + (expanded ? ' is-expanded' : '') + '"><div class="investment-holding-chart-head"><div><strong>' + escHtml(h.name || h.ticker) + '</strong><span>' + escHtml(h.ticker) + '</span></div><div class="investment-chart-head-actions"><div class="investment-chart-value-block"><strong class="investment-chart-value">' + fmt(value) + '</strong>' + pnlSummary + '</div><button type="button" class="investment-chart-expand" data-chart-action="expand" data-holding-id="' + escHtml(chartKey) + '" aria-label="' + (expanded ? 'Collapse chart' : 'Expand chart') + '" title="' + (expanded ? 'Collapse chart' : 'Expand chart') + '">' + (expanded ? '−' : '⤢') + '</button></div></div><div class="investment-holding-chart-meta"><span>' + (units ? units.toLocaleString('en-GB', { maximumFractionDigits: 6 }) + ' units' : 'Units not set') + '</span>' + (expanded ? '<span>Market price: ' + (price ? fmt(price) + ' / unit' : 'Unavailable') + ' · Average cost: ' + (averageCost ? fmt(averageCost) + ' / unit' : 'Unavailable') + '</span>' : '') + '</div>' + (expanded ? '<div class="investment-chart-expanded-tools"><div class="investment-chart-periods" role="group" aria-label="Chart timescale">' + ['1M','3M','6M','1Y','ALL'].map(value => '<button type="button" data-chart-action="period" data-holding-id="' + escHtml(chartKey) + '" data-period="' + value + '" class="' + (period === value ? 'active' : '') + '" aria-pressed="' + (period === value) + '">' + value + '</button>').join('') + '</div></div>' : '') + (history.length > 1 ? '<div class="investment-holding-chart-canvas"><canvas id="' + chartId + '" aria-label="' + escHtml(h.name || h.ticker) + ' share price history with average cost per share"></canvas></div>' : '<p class="investment-chart-empty">Price history will appear after a successful market refresh.</p>') + '</article>';
  }).join('');
  if (typeof Chart === 'undefined') return;
  holdings.forEach((h, i) => {
    const history = Array.isArray(S.marketHistory?.[h.ticker]) ? S.marketHistory[h.ticker] : [];
    const chartCanvas = document.getElementById('investmentHoldingChart' + i);
    if (!chartCanvas || history.length < 2) return;
    const currency = S.marketQuotes?.[h.ticker]?.currency || 'GBP';
    const allPoints = history.filter(point => Number.isFinite(Number(point.price)) && Number(point.price) > 0);
    const chartKey = String(h.id ?? i);
    const period = invHoldingChartPeriods[chartKey] || '1Y';
    const days = ({ '1M': 31, '3M': 92, '6M': 183, '1Y': 366 })[period];
    const cutoff = days ? Date.now() - days * 86400000 : 0;
    const points = allPoints.filter(point => !cutoff || new Date(point.date).getTime() >= cutoff);
    if (points.length < 2) points.splice(0, points.length, ...allPoints.slice(-2));
    const averageCostPerShare = Number(h.shares) > 0 ? (Number(h.invested) || 0) / Number(h.shares) : null;
    const datasets = [{
      label: 'Market price per share',
      data: points.map(point => marketPriceInGBP({ price: Number(point.price), currency })),
      borderColor: '#4778a8', backgroundColor: 'rgba(71,120,168,.09)',
      fill: true, tension: .25, pointRadius: 0, borderWidth: 2
    }];
    if (Number.isFinite(averageCostPerShare) && averageCostPerShare > 0) datasets.push({
      label: 'Average cost per share',
      data: points.map(() => averageCostPerShare),
      borderColor: '#c28a32', backgroundColor: 'transparent',
      borderDash: [6, 4], fill: false, tension: 0, pointRadius: 0, borderWidth: 2
    });
    invHoldingCharts[chartKey] = new Chart(chartCanvas, {
      type: 'line',
      data: { labels: points.map(point => point.date), datasets },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { intersect: false, mode: 'index' },
        plugins: { legend: { display: expandedInvestmentHoldingChartId === chartKey, position: 'bottom', labels: { usePointStyle: false, boxWidth: 18, boxHeight: 2, padding: 14 } } },
        scales: { x: { grid: { display: false }, ticks: { maxTicksLimit: expandedInvestmentHoldingChartId === chartKey ? 9 : 4 } }, y: { ticks: { callback: value => fmt(value) } } }
      }
    });
  });
}

// ─── Portfolio snapshot bar ───────────────────────────────────────
function renderPortfolioSnapshot() {
  const el = document.getElementById('portfolioSnapshot');
  if (!el) return;
  const { invested, current } = computeWithLive(S.holdings);
  const cash = investmentAccountRecords().reduce((sum, account) => sum + investmentAccountCash(account), 0);
  const portfolioValue = current + cash;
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
      <div class="snap-label">Current holdings cost basis</div>
      <div class="snap-val val">${sym}${fmt2(toDisplayCcy(invested))}</div>
    </div>
    <div class="snap-card snap-portfolio-value">
      <div class="snap-label">Portfolio value</div>
      <div class="snap-val val ${pl >= 0 ? 'pos' : 'neg'}">${sym}${fmt2(toDisplayCcy(portfolioValue))}</div>
      <div class="snap-sub">${ret >= 0 ? '+' : ''}${ret.toFixed(2)}% holdings return · includes ${sym}${fmt2(toDisplayCcy(cash))} account cash</div>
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
  const rawSymbol = (document.getElementById('alertSym') || {}).value || '';
  const sym = rawSymbol.trim().toUpperCase();
  const dir = (document.getElementById('alertDir') || {}).value || 'above';
  const price = Number(String((document.getElementById('alertPrice') || {}).value || '').replace(/,/g, '').trim());
  if (!/^[A-Z0-9.^=_-]{1,24}$/.test(sym) || !['above', 'below'].includes(dir) || !Number.isFinite(price) || price <= 0) {
    toast('Enter a valid symbol and a target price greater than zero.');
    return;
  }
  if (!Array.isArray(window.priceAlerts)) window.priceAlerts = [];
  window.priceAlerts.push({ sym, dir, targetPrice: price, triggered: false });
  renderAlertsList();
  toast(`Alert set: ${sym} ${dir} ${price}`);
}

function removeAlert(i) {
  if (!Array.isArray(window.priceAlerts) || !Number.isInteger(i) || i < 0 || i >= window.priceAlerts.length) return;
  window.priceAlerts.splice(i, 1);
  renderAlertsList();
}


function renderAlertsList() {
  const el = document.getElementById('alertsList');
  if (!el) return;
  const alerts = Array.isArray(window.priceAlerts) ? window.priceAlerts : [];
  if (!alerts.length) {
    el.innerHTML = '<div style="color:var(--muted);font-size:12px;padding:8px 0;">No alerts set.</div>';
    return;
  }
  el.innerHTML = alerts.map((alert, index) => {
    const sym = String(alert?.sym || '');
    const dir = alert?.dir === 'above' ? 'above' : 'below';
    const target = Number(alert?.targetPrice);
    const d = livePrices[sym];
    const cur = d ? fmtPrice(d.price, sym) : '—';
    const triggered = alert?.triggered === true;
    const stateLabel = triggered ? '🔔 HIT' : '⏳ watching';
    return `<div class="price-alert-row">
      <span class="pa-sym">${escHtml(sym)}</span>
      <span class="pa-dir ${dir === 'above' ? 'pa-above' : 'pa-below'}">${dir}</span>
      <span>${Number.isFinite(target) ? fmt(target) : '—'}</span>
      <span style="color:var(--muted);font-size:11px;">now: ${escHtml(cur)}</span>
      <span class="alert-active ${triggered ? 'alert-triggered' : ''}">${stateLabel}</span>
      <button class="icon-btn del" onclick="removeAlert(${index})">✕</button>
    </div>`;
  }).join('');
}


// ─── Dividend tracker ─────────────────────────────────────────────
function isValidDividendDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function dividendHoldingRecords() {
  if (!Array.isArray(S.holdings)) S.holdings = [];
  if (!Array.isArray(S.closedHoldings)) S.closedHoldings = [];
  if (typeof ensureInvestmentHoldingIds === 'function') ensureInvestmentHoldingIds();

  // The app stores the standard Stocks type as "stocks" (plural).
  // Include common legacy equity labels, but never crypto/cash/property.
  const isDividendStock = holding => ['stock', 'stocks', 'share', 'shares', 'equity', 'isa', 'etf']
    .includes(String(holding?.type || '').trim().toLowerCase());
  const assignIds = (records, prefix) => records.forEach((holding, index) => {
    if (!holding || typeof holding !== 'object' || Array.isArray(holding)) return;
    if (holding.id == null || holding.id === '') holding.id = prefix + '-' + index;
  });
  assignIds(S.closedHoldings, 'closed-holding');
  const current = S.holdings.filter(h => h && typeof h === 'object' && !Array.isArray(h) && isDividendStock(h) && h.id != null);
  const previous = S.closedHoldings.filter(h => h && typeof h === 'object' && !Array.isArray(h) && isDividendStock(h) && h.id != null);
  return { current, previous, all: [...current, ...previous] };
}

function populateDividendHoldingSelect() {
  const sel = document.getElementById('divHolding');
  if (!sel) return;
  const { current, previous } = dividendHoldingRecords();
  const previousSelection = sel.value;
  const optionLabel = h => {
    const name = String(h.name || h.ticker || 'Unnamed holding');
    const symbol = h.ticker || h.symbol || '';
    const suffix = symbol && symbol !== name ? ' (' + String(symbol) + ')' : '';
    return '<option value="' + escHtml(String(h.id)) + '">' + escHtml(name + suffix) + '</option>';
  };
  const currentOptions = current.map(optionLabel).join('');
  const previousOptions = previous.map(optionLabel).join('');
  sel.innerHTML = '<option value="">Select stock…</option>' +
    (currentOptions ? '<optgroup label="Current stocks">' + currentOptions + '</optgroup>' : '') +
    (previousOptions ? '<optgroup label="Previous stocks">' + previousOptions + '</optgroup>' : '');
  if ([...current, ...previous].some(h => String(h.id) === previousSelection)) sel.value = previousSelection;
  if (!current.length && !previous.length) {
    sel.innerHTML = '<option value="">No stock holdings found — add a stock or ETF first</option>';
  }
  updateDividendReceivingAccountSelect();
}

function updateDividendReceivingAccountSelect() {
  const select = document.getElementById('divAccount');
  if (!select) return;
  const accounts = typeof investmentAccountRecords === 'function' ? investmentAccountRecords() : [];
  const holding = findDividendHolding(document.getElementById('divHolding')?.value || '');
  const linkedIds = Array.isArray(holding?.linkedAccountIds) ? holding.linkedAccountIds.map(String) : [];
  const previous = String(select.value || '');
  const preferredId = linkedIds.find(id => accounts.some(account => String(account.id) === id))
    || (accounts.length === 1 ? String(accounts[0].id) : '');
  select.innerHTML = '<option value="">Select receiving account…</option>' +
    accounts.map(account => '<option value="' + escHtml(String(account.id)) + '">' +
      escHtml(account.name || account.provider || 'Investment account') + '</option>').join('');
  const nextId = preferredId || (accounts.some(account => String(account.id) === previous) ? previous : '');
  select.value = nextId;
  if (!accounts.length) {
    select.innerHTML = '<option value="">No investment accounts available</option>';
  }
}

function findDividendHolding(holdingId) {
  return dividendHoldingRecords().all.find(h => String(h.id) === String(holdingId)) || null;
}
function addDividend() {
  if (!Array.isArray(S.dividends)) S.dividends = [];
  if (!Array.isArray(S.transactions)) S.transactions = [];
  const holdingId = String(document.getElementById('divHolding')?.value || '').trim();
  const date = document.getElementById('divDate')?.value || new Date().toISOString().split('T')[0];
  const amount = parseMoney(document.getElementById('divAmount')?.value || '');
  const notes = (document.getElementById('divNotes')?.value || '').trim();
  const accountId = String(document.getElementById('divAccount')?.value || '').trim();
  const account = accountId ? (Array.isArray(S.accounts) ? S.accounts : []).find(item => String(item.id) === accountId) : null;
  const holding = findDividendHolding(holdingId);
  if (!holding || !Number.isFinite(amount) || amount <= 0) {
    toast('Select a holding and enter a dividend amount greater than zero.');
    return;
  }
  if (!isValidDividendDate(date)) { toast('Enter a valid dividend payment date.'); document.getElementById('divDate')?.focus(); return; }
  let id = Date.now();
  while (S.dividends.some(dividend => String(dividend.id) === String(id))) id += 1;
  S.dividends.push({ id, holdingId, date, amount, notes, ...(account ? { accountId: account.id, accountName: account.name } : {}) });
  holding.dividendsReceived = Number(holding.dividendsReceived || 0) + amount;
  if (account) {
    if (investmentAccountRecords().some(item => String(item.id) === String(account.id))) applyInvestmentCashMovement(account.id, amount);
    else { account.balance = (Number(account.balance) || 0) + amount; account.lastUpdated = new Date().toISOString(); }
    S.transactions.unshift({ id: 'dividend-' + id, txtype: 'deposit', date, desc: 'Dividend · ' + holding.name, amount, pnl: 0, notes: notes || 'Dividend received', source: 'dividend', sourceId: id, accountId: account.id });
  }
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

function deleteDividend(sourceIndex) {
  if (!Array.isArray(S.dividends) || !Number.isInteger(sourceIndex) || sourceIndex < 0 || sourceIndex >= S.dividends.length) return;
  const deleted = S.dividends.splice(sourceIndex, 1)[0];
  if (!deleted) return;
  const holding = findDividendHolding(deleted.holdingId);
  if (holding) holding.dividendsReceived = Math.max(0, Number(holding.dividendsReceived || 0) - Math.max(0, Number(deleted.amount) || 0));
  if (deleted.accountId != null) {
    const account = (Array.isArray(S.accounts) ? S.accounts : []).find(item => String(item.id) === String(deleted.accountId));
    const amount = Math.max(0, Number(deleted.amount) || 0);
    if (account && investmentAccountRecords().some(item => String(item.id) === String(account.id))) applyInvestmentCashMovement(account.id, -amount);
    else if (account) { account.balance = (Number(account.balance) || 0) - amount; account.lastUpdated = new Date().toISOString(); }
    S.transactions = (Array.isArray(S.transactions) ? S.transactions : []).filter(tx => !(tx?.source === 'dividend' && String(tx.sourceId) === String(deleted.id)));
  }
  save();
  renderDividends();
  renderPortfolioSnapshot();
}


function renderDividends() {
  populateDividendHoldingSelect();
  const el = document.getElementById('dividendsList');
  if (!el) return;
  const divs = Array.isArray(S.dividends) ? S.dividends : [];

  updateDividendReceivingAccountSelect();
  if (!divs.length) {
    el.innerHTML = '<div style="color:var(--muted);font-size:12px;padding:10px 0;">No dividends logged yet.</div>';
    return;
  }

  const totalDiv = divs.reduce((sum, dividend) => sum + (Number(dividend.amount) || 0), 0);
  const sortedDividends = divs.map((dividend, sourceIndex) => ({ dividend, sourceIndex })).sort((a, b) =>
    String(b.dividend.date || '').localeCompare(String(a.dividend.date || ''))
  );
  el.innerHTML = `
    <div class="div-row div-head">
      <span>Holding</span><span>Date</span><span>Amount</span><span>Yield</span><span>Notes</span><span></span>
    </div>
    ${sortedDividends.map(({ dividend: d, sourceIndex }) => {
      const h = findDividendHolding(d.holdingId);
      const name = h ? (h.ticker || h.name) : (d.holdingName || `Unknown (ID ${d.holdingId})`);
      const invested = h ? Number(h.invested) : 0;
      const amount = Number(d.amount) || 0;
      const yld = invested > 0 ? ((amount / invested) * 100).toFixed(2) : '—';
      return `<div class="div-row">
        <span style="font-variation-settings:'wght' 600;">${escHtml(name)}</span>
        <span>${escHtml(fmtDate(d.date))}</span>
        <span class="pos">${fmt(amount)}</span>
        <span><span class="div-yield-badge">${yld === '—' ? yld : yld + '%'}</span></span>
        <span style="color:var(--muted);font-size:11px;">${escHtml(d.notes || '—')}</span>
        <span><button class="icon-btn del" onclick="deleteDividend(${sourceIndex})">✕</button></span>
      </div>`;
    }).join('')}
    <div class="div-row" style="font-variation-settings:'wght' 700;border-top:2px solid var(--border);margin-top:4px;padding-top:8px;">
      <span>Total</span><span></span><span class="pos">${fmt(totalDiv)}</span><span></span><span></span><span></span>
    </div>
  `;
}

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
  const linkedIds = Array.isArray(holding?.linkedAccountIds) ? holding.linkedAccountIds : [];
  const accounts = Array.isArray(S.accounts) ? S.accounts : [];
  const availableAccounts = typeof investmentAccountRecords === 'function' ? investmentAccountRecords() : [];
  if (availableAccounts.length === 1) return '';
  const names = linkedIds.map(id => accounts.find(account => String(account.id) === String(id))?.name).filter(Boolean).map(String);
  return names.length ? `<div class="holding-account-links"><span class="holding-account-chip">${names.map(name => escHtml(name)).join(' · ')}</span></div>` : '';
}

function holdingPurchaseDatesMarkup(holding) {
  const purchases = (Array.isArray(S.transactions) ? S.transactions : [])
    .filter(tx => tx && tx.source === 'investment' && String(tx.sourceId) === String(holding?.id)
      && ['buy', 'opening'].includes(String(tx.txtype || '').toLowerCase())
      && typeof isValidInvestmentDate === 'function' && isValidInvestmentDate(String(tx.date || '')))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (purchases.length < 2) return '';
  const rows = purchases.map(tx => '<li><time datetime="' + escHtml(tx.date) + '">' + escHtml(fmtDate(tx.date)) + '</time><span>' + escHtml(fmt(Number(tx.amount) || 0)) + '</span></li>').join('');
  return '<details class="holding-purchase-dates"><summary>' + purchases.length + ' purchases · view dates</summary><ul>' + rows + '</ul></details>';
}

function normalizeInvestmentHoldingRecord(holding) {
  const rawType = typeof holding.type === 'string' && holding.type ? holding.type.toLowerCase() : 'other';
  const normalizedType = ['stock', 'share', 'shares', 'equity'].includes(rawType) ? 'stocks' : rawType;
  return {
    ...holding,
    name: String(holding.name || (typeof holding.ticker === 'string' ? holding.ticker : '') || 'Unnamed holding'),
    ticker: typeof holding.ticker === 'string' ? holding.ticker : '',
    type: normalizedType,
    invested: Number.isFinite(Number(holding.invested)) ? Number(holding.invested) : 0,
    current: Number.isFinite(Number(holding.current)) ? Number(holding.current) : 0,
    notes: holding.notes == null ? '' : String(holding.notes),
    category: holding.category == null ? '' : String(holding.category),
    linkedAccountIds: Array.isArray(holding.linkedAccountIds) ? holding.linkedAccountIds : []
  };
}

function safeInvestmentRecords(source = S.holdings) {
  return (Array.isArray(source) ? source : [])
    .filter(item => item && typeof item === 'object' && !Array.isArray(item))
    .map(normalizeInvestmentHoldingRecord);
}
function consolidateDuplicateMarketHoldings() {
  if (!Array.isArray(S.holdings) || S.holdings.length < 2) return false;
  const grouped = new Map();
  const mergedIds = new Map();
  const result = [];
  S.holdings.forEach(holding => {
    if (!holding || typeof holding !== 'object' || Array.isArray(holding)) { result.push(holding); return; }
    const type = String(holding.type || '').toLowerCase();
    const ticker = String(holding.ticker || '').trim().toUpperCase();
    const units = Number(holding.shares) || 0;
    if (!['stock', 'stocks', 'etf', 'isa'].includes(type) || !ticker || units <= 0) { result.push(holding); return; }
    const accountId = Array.isArray(holding.linkedAccountIds) && holding.linkedAccountIds.length ? String(holding.linkedAccountIds[0]) : '';
    const wrapper = String(holding.wrapper || '').toLowerCase();
    const ownershipKey = accountId ? 'account:' + accountId : 'wrapper:' + wrapper;
    const key = [type === 'stock' ? 'stocks' : type, ticker, ownershipKey].join('|');
    const primary = grouped.get(key);
    if (!primary) { grouped.set(key, holding); result.push(holding); return; }
    const oldUnits = Number(primary.shares) || 0;
    const addedUnits = units;
    primary.shares = String(oldUnits + addedUnits);
    primary.invested = (Number(primary.invested) || 0) + (Number(holding.invested) || 0);
    primary.current = (Number(primary.current) || 0) + (Number(holding.current) || 0);
    primary.buyPrice = String((oldUnits + addedUnits) > 0 ? primary.invested / (oldUnits + addedUnits) : 0);
    const dates = [primary.buyDate, holding.buyDate].filter(value => isValidInvestmentDate(String(value || '')));
    if (dates.length) primary.buyDate = dates.sort()[0];
    mergedIds.set(String(holding.id), String(primary.id));
  });
  if (!mergedIds.size) return false;
  S.holdings = result;
  if (Array.isArray(S.transactions)) S.transactions.forEach(tx => {
    const replacement = tx && tx.sourceId != null ? mergedIds.get(String(tx.sourceId)) : null;
    if (replacement) tx.sourceId = replacement;
  });
  if (Array.isArray(S.dividends)) S.dividends.forEach(item => {
    const replacement = item && item.sourceId != null ? mergedIds.get(String(item.sourceId)) : null;
    if (replacement) item.sourceId = replacement;
  });
  return true;
}

function ensureInvestmentHoldingIds() {
  if (!Array.isArray(S.holdings)) S.holdings = [];
  const seen = new Set();
  S.holdings.forEach((holding, index) => {
    if (!holding || typeof holding !== 'object' || Array.isArray(holding)) return;
    let id = holding.id == null ? '' : String(holding.id);
    if (!id || seen.has(id)) {
      let suffix = 0;
      do {
        id = 'legacy-holding-migrated-' + index + (suffix ? '-' + suffix : '');
        suffix++;
      } while (seen.has(id));
      holding.id = id;
    }
    seen.add(id);
  });
  if (typeof consolidateDuplicateMarketHoldings === 'function') consolidateDuplicateMarketHoldings();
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
      tb.innerHTML = emptyRow(9, q ? 'No holdings match your search.' : 'No investments yet. Add one via the Add holding button.');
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
          const liveTag = live ? '<span class="live-tag" title="Latest available market quote; it may be delayed">Market</span>' : '';
          const curDisp = toDisplayCcy(cur);
          const plDisp = toDisplayCcy(pl);
          const averageBuyPrice = Number(h.shares) > 0 ? invested / Number(h.shares) : Number(h.buyPrice) || 0;
          const safeId = h.id == null ? null : String(h.id);
          const actionId = safeId === null ? null : escHtml(JSON.stringify(safeId));
          const actions = actionId === null ? '' : `<button class="icon-btn edit" onclick="openEditHolding(${actionId})">✎</button>
            <button class="btn btn-danger btn-sm" onclick="markHoldingAsSold(${actionId})">Mark as sold</button>
            <button class="icon-btn del" onclick="deleteHolding(${actionId})">✕</button>`;
          const thesis = h.thesis ? `<div><button class="thesis-toggle" onclick="toggleThesis('th-${safeId ?? 'legacy'}')">▸ thesis</button><div class="thesis-panel" id="th-${safeId ?? 'legacy'}">${escHtml(h.thesis)}</div></div>` : '';
          return `<tr>
            <td><span class="fw6">${escHtml(h.name)}</span>${h.ticker ? tickerBadge(escHtml(h.ticker)) : ''}${holdingAccountLabel(h)}${holdingPurchaseDatesMarkup(h)}${thesis}</td>
            <td><span class="pill p-${escHtml(h.type)}">${escHtml(h.type)}</span></td>
            <td class="val">${averageBuyPrice > 0 ? CUR() + averageBuyPrice.toFixed(2) : '—'}</td>
            <td class="val">${sym}${fmt2(toDisplayCcy(invested))}</td>
            <td class="val">${sym}${fmt2(curDisp)} ${liveTag}</td>
            <td class="val ${cls(pl)}">${pl >= 0 ? '+' : ''}${sym}${fmt2(Math.abs(plDisp))}</td>
            <td>${pctBadge(ret)}</td>
            <td class="notes-cell">${escHtml(h.notes) || '—'}</td>
            <td style="white-space:nowrap;">${actions}</td>
          </tr>`;
        } catch (rowError) {
          console.error('Could not render an investment holding:', rowError, h);
          return '<tr><td colspan="9">This holding could not be displayed. Edit or remove the affected record.</td></tr>';
        }
      }).join('');
      const badge = document.getElementById('allHoldingsBadge');
      if (badge) badge.textContent = String(H.length);
    }
  } catch (error) {
    console.error('Investments holdings table failed to render:', error);
    tb.innerHTML = emptyRow(9, 'Your saved holdings could not be displayed. Please refresh; if this continues, contact support with the browser console error.');
  }

  // Stats are supplementary: never let a summary-card error prevent the holdings list.
  try { renderInvestmentStats(); }
  catch (statsError) { console.error('Investment summary could not be rendered:', statsError); }
  renderInvestmentHistory();
  if (typeof renderInvestmentAccountsPanel === 'function') renderInvestmentAccountsPanel();
  renderInvestmentCharts();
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

function deleteInvestmentHistory(sourceIndex) {
  if (!Array.isArray(S.transactions)) return;
  const index = Number(sourceIndex);
  const tx = Number.isInteger(index) && index >= 0 ? S.transactions[index] : null;
  const type = String(tx?.txtype || '').toLowerCase();
  if (!tx || !(['buy', 'sell'].includes(type) || (type === 'opening' && tx.source === 'investment') || tx.source === 'investment-account')) return;
  if (!confirm('Remove this investment history entry? This does not change your current holdings.')) return;
  const transactionType = String(tx.txtype || '').toLowerCase();
  const accountId = tx.accountId ?? (tx.source === 'investment-account' ? tx.sourceId : null);
  const accountCashEntry = accountId != null && ['deposit', 'withdrawal'].includes(transactionType);
  if (accountCashEntry) {
    const account = (Array.isArray(S.accounts) ? S.accounts : []).find(item => String(item.id) === String(accountId));
    const amount = Math.max(0, Number(tx.amount) || 0);
    if (account) {
      const reversal = transactionType === 'deposit' ? -amount : amount;
      applyInvestmentCashMovement(account.id, reversal);
      adjustInvestmentAccountSnapshotsForDeletedCashEntry(account.id, tx, reversal);
      if (transactionType === 'deposit') reverseInvestmentIsaContribution(account, tx, amount);
      account.lastUpdated = new Date().toISOString();
    }
  }
  S.transactions.splice(index, 1);
  if (accountCashEntry) recordInvestmentPortfolioSnapshot();
  save();
  renderInvestmentHistory();
  if (typeof renderInvestmentAccountsPanel === 'function') renderInvestmentAccountsPanel();
  if (typeof renderPortfolioSnapshot === 'function') renderPortfolioSnapshot();
  if (typeof renderInvestmentCharts === 'function') renderInvestmentCharts();
  if (typeof renderAccounts === 'function') renderAccounts();
  if (typeof renderOverview === 'function') renderOverview();
  if (typeof renderOverviewCharts === 'function') renderOverviewCharts();
  toast('Investment history entry removed');
}

function updateInvestmentTransactionDate(sourceIndex, nextDate) {
  const index = Number(sourceIndex);
  const tx = Number.isInteger(index) && index >= 0 ? S.transactions?.[index] : null;
  if (!tx) return false;
  if (!isValidInvestmentDate(String(nextDate || ''))) { toast('Enter a valid transaction date.'); renderInvestmentHistory(); return false; }
  const previousDate = String(tx.date || '');
  if (previousDate === nextDate) return true;
  const transactionType = String(tx.txtype || '').toLowerCase();
  const accountId = tx.accountId ?? (tx.source === 'investment-account' ? tx.sourceId : null);
  const account = accountId != null ? (S.accounts || []).find(item => String(item.id) === String(accountId)) : null;
  if (account && transactionType === 'deposit' && typeof isIsaType === 'function' && isIsaType(account.type)) {
    const oldTransaction = { ...tx };
    reverseInvestmentIsaContribution(account, oldTransaction, Math.max(0, Number(tx.amount) || 0));
    tx.date = nextDate;
    const amount = Math.max(0, Number(tx.amount) || 0);
    const currentTaxYear = typeof currentAccountTaxYear === 'function' ? currentAccountTaxYear() : '';
    const nextTaxYear = typeof currentAccountTaxYear === 'function' ? currentAccountTaxYear(new Date(nextDate + 'T12:00:00')) : '';
    if (nextTaxYear === currentTaxYear) {
      if (typeof ensureAccountTaxYear === 'function') ensureAccountTaxYear(account);
      account.contrib = (Number(account.contrib) || 0) + amount;
      tx.contributionBucket = 'current';
    } else if (nextTaxYear && currentTaxYear && nextTaxYear < currentTaxYear) {
      if (!account.contributionHistory || typeof account.contributionHistory !== 'object') account.contributionHistory = {};
      account.contributionHistory[nextTaxYear] = (Number(account.contributionHistory[nextTaxYear]) || 0) + amount;
      if (account.type === 'help-to-buy-isa') account.lifetimeContrib = (Number(account.lifetimeContrib) || 0) + amount;
      tx.contributionBucket = 'history';
    } else {
      tx.contributionBucket = '';
    }
  } else {
    tx.date = nextDate;
  }
  if (tx.source === 'investment' && tx.sourceId != null) {
    if (transactionType === 'sell') {
      const closed = (Array.isArray(S.closedHoldings) ? S.closedHoldings : []).find(item => String(item.saleTransactionId) === String(tx.id));
      if (closed) closed.sellDate = nextDate;
    }
    const holding = _findHoldingById(tx.sourceId);
    if (holding) {
      const dates = (Array.isArray(S.transactions) ? S.transactions : []).filter(item =>
        item && String(item.sourceId) === String(holding.id) &&
        ['buy', 'opening'].includes(String(item.txtype || '').toLowerCase()) &&
        isValidInvestmentDate(String(item.date || ''))
      ).map(item => item.date);
      if (dates.length) holding.buyDate = dates.sort()[0];
    }
  }
  save();
  refreshInvestmentViews();
  toast('Transaction date updated');
  return true;
}

function setSellAllRemainingShares() {
  const holding = _findHoldingById(editingId);
  const quantity = document.getElementById('editSellQuantity');
  const units = Number(holding?.shares);
  if (!holding || !quantity || !Number.isFinite(units) || units <= 0) {
    toast('No remaining shares or units available to sell.');
    return false;
  }
  quantity.value = String(units);
  quantity.focus?.();
  return true;
}

function markHoldingAsSold(id) {
  openEditHolding(id);
  const holding = _findHoldingById(id);
  const quantity = document.getElementById('editSellQuantity');
  if (quantity && holding) quantity.value = Number(holding.shares) > 0 ? holding.shares : '1';
  const date = document.getElementById('editSellDate');
  if (date) date.value = new Date().toISOString().slice(0, 10);
  document.getElementById('editSellTotal')?.focus();
}

let editingInvestmentHistoryIndex = null;

function editInvestmentHistoryEntry(sourceIndex) {
  const index = Number(sourceIndex);
  const tx = S.transactions?.[index];
  const type = String(tx?.txtype || '').toLowerCase();
  if (!Number.isInteger(index) || !tx || !['buy', 'opening', 'sell'].includes(type) || tx.source === 'investment-account') return;
  const modal = document.getElementById('investmentHistoryEditModal');
  const amount = document.getElementById('investmentHistoryEditAmount');
  const description = document.getElementById('investmentHistoryEditDescription');
  const notes = document.getElementById('investmentHistoryEditNotes');
  const date = document.getElementById('investmentHistoryEditDate');
  const shares = document.getElementById('investmentHistoryEditShares');
  const price = document.getElementById('investmentHistoryEditPrice');
  const account = document.getElementById('investmentHistoryEditAccount');
  const linkedHolding = _findHoldingById(tx.sourceId);
  if (!modal || !amount || !description || !notes || !date || !shares || !price || !account) { toast('The investment editor is unavailable. Please refresh the page.'); return; }
  editingInvestmentHistoryIndex = index;
  amount.value = String(Math.max(0, Number(tx.amount) || 0));
  description.value = String(tx.desc || '');
  notes.value = String(tx.notes || '');
  date.value = String(tx.date || '');
  shares.value = tx.shares == null ? '' : String(tx.shares);
  price.value = tx.buyPrice == null ? '' : String(tx.buyPrice);
  account.innerHTML = '<option value="">No linked account</option>' + investmentAccountRecords().map(item => `<option value="${escHtml(String(item.id))}">${escHtml(item.name || item.provider || item.type || 'Investment account')}</option>`).join('');
  account.value = tx.accountId == null ? '' : String(tx.accountId);
  modal.classList.remove('hidden');
  amount.focus();
}

function saveInvestmentHistoryEntry() {
  const index = editingInvestmentHistoryIndex;
  const tx = S.transactions?.[index];
  const type = String(tx?.txtype || '').toLowerCase();
  if (!tx || !['buy', 'opening', 'sell'].includes(type) || tx.source === 'investment-account') return false;
  const amountText = document.getElementById('investmentHistoryEditAmount')?.value ?? '';
  const nextAmount = parseMoney(amountText);
  const description = String(document.getElementById('investmentHistoryEditDescription')?.value || '').trim();
  const notes = String(document.getElementById('investmentHistoryEditNotes')?.value || '').trim();
  const nextDate = String(document.getElementById('investmentHistoryEditDate')?.value || '');
  const sharesText = String(document.getElementById('investmentHistoryEditShares')?.value || '').trim();
  const nextShares = sharesText === '' ? null : Number(sharesText);
  const priceText = String(document.getElementById('investmentHistoryEditPrice')?.value || '').trim();
  const nextPrice = priceText === '' ? null : parseMoney(priceText);
  const nextAccountId = String(document.getElementById('investmentHistoryEditAccount')?.value || '');
  if (!isValidInvestmentDate(nextDate)) { toast('Enter a valid transaction date.'); return false; }
  if (nextShares !== null && (!Number.isFinite(nextShares) || nextShares < 0)) { toast('Enter a valid non-negative share quantity.'); return false; }
  if (nextPrice !== null && (!Number.isFinite(nextPrice) || nextPrice < 0)) { toast('Enter a valid non-negative price per share.'); return false; }
  if (!Number.isFinite(nextAmount) || nextAmount < 0) { toast('Enter a valid non-negative transaction amount.'); return false; }
  if (!description) { toast('Enter an investment description.'); return false; }
  const oldAmount = Math.max(0, Number(tx.amount) || 0);
  const oldAccountId = tx.accountId == null ? '' : String(tx.accountId);
  const delta = nextAmount - oldAmount;
  if (Math.abs(delta) > 1e-9 && ['buy', 'opening'].includes(type) && (Array.isArray(S.closedHoldings) ? S.closedHoldings : []).some(item => String(item.id) === String(tx.sourceId))) { toast('This holding has sales recorded; its historical purchase amount cannot be changed safely.'); return false; }
  if (Math.abs(delta) > 1e-9 && ['buy', 'opening'].includes(type) && oldAccountId === nextAccountId) {
    const holding = _findHoldingById(tx.sourceId);
    if (!holding) { toast('The linked holding is no longer available; amount cannot be reconciled safely.'); return false; }
    holding.invested = Math.max(0, (Number(holding.invested) || 0) + delta);
    const units = Number(holding.shares) || 0;
    if (units > 0) holding.buyPrice = String(holding.invested / units);
    if (tx.accountId != null) applyInvestmentCashMovement(tx.accountId, -delta);
  } else if (Math.abs(delta) > 1e-9 && type === 'sell' && oldAccountId === nextAccountId) {
    const closed = (Array.isArray(S.closedHoldings) ? S.closedHoldings : []).find(item => String(item.saleTransactionId) === String(tx.id));
    if (!closed) { toast('The linked closed position is unavailable; amount cannot be reconciled safely.'); return false; }
    closed.soldFor = nextAmount; closed.current = nextAmount;
    tx.pnl = nextAmount - (Number(closed.invested) || 0);
    if (tx.accountId != null) applyInvestmentCashMovement(tx.accountId, delta);
  }
  if (oldAccountId !== nextAccountId) {
    if (oldAccountId) applyInvestmentCashMovement(oldAccountId, ['buy', 'opening'].includes(type) ? oldAmount : -oldAmount);
    if (nextAccountId) applyInvestmentCashMovement(nextAccountId, ['buy', 'opening'].includes(type) ? -nextAmount : nextAmount);
  } else if (Math.abs(delta) > 1e-9 && nextAccountId && type === 'sell') {
    // Sale amount adjustments were already applied above.
  }
  const previousTransactionShares = Number(tx.shares) || 0;
  tx.amount = nextAmount; tx.desc = description; tx.notes = notes; tx.date = nextDate;
  tx.accountId = nextAccountId || undefined;
  if (nextShares !== null) tx.shares = nextShares;
  if (nextPrice !== null) tx.buyPrice = nextPrice;
  const linkedHolding = _findHoldingById(tx.sourceId);
  if (linkedHolding && ['buy', 'opening'].includes(type)) {
    if (nextShares !== null) {
      const aggregateShares = Number(linkedHolding.shares) || 0;
      linkedHolding.shares = String(Math.max(0, aggregateShares + nextShares - previousTransactionShares));
    }
    const aggregateShares = Number(linkedHolding.shares) || 0;
    if (aggregateShares > 0) linkedHolding.buyPrice = String((Number(linkedHolding.invested) || 0) / aggregateShares);
    if (nextDate) linkedHolding.buyDate = nextDate;
    linkedHolding.linkedAccountIds = nextAccountId ? [nextAccountId] : [];
  }
  editingInvestmentHistoryIndex = null;
  closeModal('investmentHistoryEditModal');
  save(); refreshInvestmentViews();
  if (typeof renderTransactions === 'function') renderTransactions();
  toast('Investment history updated');
  return true;
}
let investmentHistorySort = { key: 'date', direction: 'desc' };

function sortInvestmentHistory(key) {
  if (!['date', 'action', 'investment', 'amount', 'buyPrice', 'shares', 'pnl', 'notes'].includes(key)) return;
  if (investmentHistorySort.key === key) {
    investmentHistorySort.direction = investmentHistorySort.direction === 'asc' ? 'desc' : 'asc';
  } else {
    investmentHistorySort = { key, direction: key === 'date' ? 'desc' : 'asc' };
  }
  renderInvestmentHistory();
}

function updateInvestmentHistorySortHeadings() {
  const table = document.querySelector('#investmentHistoryBody')?.closest('table');
  const headings = table?.querySelectorAll('thead th[data-sort-key]');
  if (!headings) return;
  headings.forEach(th => {
    const key = th.dataset.sortKey;
    const active = investmentHistorySort.key === key;
    th.setAttribute('aria-sort', active ? (investmentHistorySort.direction === 'asc' ? 'ascending' : 'descending') : 'none');
    const label = th.dataset.sortLabel || th.textContent.trim();
    th.innerHTML = '<button type="button" class="investment-history-sort" onclick="sortInvestmentHistory(\'' + key + '\')" aria-label="Sort by ' + label + '">' + label + (active ? (investmentHistorySort.direction === 'asc' ? ' ↑' : ' ↓') : ' ↕') + '</button>';
  });
}


function renderInvestmentHistory() {
  const body = document.getElementById('investmentHistoryBody');
  if (!body) return;
  body.setAttribute?.('aria-busy', 'false');
  const transactions = (Array.isArray(S.transactions) ? S.transactions : [])
    .map((tx, sourceIndex) => ({ tx, sourceIndex }))
    .filter(({ tx }) => tx && (['buy', 'sell'].includes(String(tx.txtype || '').toLowerCase()) || (tx.source === 'investment' && String(tx.txtype || '').toLowerCase() === 'opening')))
    .sort((a, b) => String(b.tx.date || '').localeCompare(String(a.tx.date || '')) || Number(b.tx.id || 0) - Number(a.tx.id || 0) || b.sourceIndex - a.sourceIndex);
  if (!transactions.length) {
    body.innerHTML = '<tr><td colspan="9"><span class="text-muted">No investment transactions yet. New holdings and sales will appear here.</span></td></tr>';
    return;
  }
  body.innerHTML = transactions.map(({ tx, sourceIndex }) => {
    const type = String(tx.txtype || 'transaction').toLowerCase();
    const action = type === 'sell' ? 'Sell' : 'Buy';
    const amount = Number(tx.amount || 0);
    const pnl = tx.pnl == null ? null : Number(tx.pnl);
    const recordedShares = Number(tx.shares);
    const originalAmount = Number(tx.originalAmount);
    const originalUnitPrice = Number(tx.originalUnitPrice);
    const noteUnits = String(tx.notes || '').match(/(?:^|[·;])\s*Units:\s*([\d,.]+)/i);
    const noteCostBasis = String(tx.notes || '').match(/Cost basis:\s*£?([\d,.]+)/i);
    const shares = Number.isFinite(recordedShares) && recordedShares > 0 ? recordedShares
      : originalAmount > 0 && originalUnitPrice > 0 ? originalAmount / originalUnitPrice
        : noteUnits ? Number(noteUnits[1].replace(/,/g, '')) : NaN;
    const costBasis = noteCostBasis ? Number(noteCostBasis[1].replace(/,/g, '')) : NaN;
    const buyPrice = type === 'sell'
      ? Number(tx.buyPrice) > 0 ? Number(tx.buyPrice) : costBasis > 0 && shares > 0 ? costBasis / shares : NaN
      : Number(originalUnitPrice > 0 ? originalUnitPrice : tx.buyPrice ?? (shares > 0 ? amount / shares : NaN));
    const priceCurrency = String(tx.originalCurrency || 'GBP').toUpperCase();
    return `<tr>
      <td><input class="investment-history-date" name="investmentTransactionDate[]" type="date" value="${escHtml(typeof isValidInvestmentDate === 'function' && isValidInvestmentDate(String(tx.date || '')) ? tx.date : '')}" aria-label="Transaction date for ${escHtml(tx.desc || 'investment transaction')}" onchange="updateInvestmentTransactionDate(${sourceIndex}, this.value)" /></td>
      <td><span class="pill p-${escHtml(type)}">${escHtml(action)}</span></td>
      <td>${escHtml(tx.desc || 'Investment transaction')}</td>
      <td class="val">${fmt(amount)}</td>
      <td class="val">${['buy', 'opening', 'sell'].includes(type) && Number.isFinite(buyPrice) && buyPrice > 0 ? (priceCurrency === 'USD' ? '$' : priceCurrency === 'EUR' ? '€' : '£') + buyPrice.toLocaleString('en-GB', {minimumFractionDigits: 2, maximumFractionDigits: 8}) : '—'}</td>
      <td class="val">${['buy', 'opening', 'sell'].includes(type) && Number.isFinite(shares) && shares > 0 ? shares.toLocaleString('en-GB', { maximumFractionDigits: 8 }) : '—'}</td>
      <td class="val ${type === 'sell' && pnl != null ? cls(pnl) : ''}">${type === 'sell' && pnl != null ? fmtS(pnl) : '—'}</td>
      <td>${renderInvestmentHistoryNotes(tx.notes)}</td>
      <td><button type="button" class="icon-btn edit" onclick="editInvestmentHistoryEntry(${sourceIndex})" aria-label="Edit investment history entry" title="Edit description and notes">✎</button><button type="button" class="icon-btn del" onclick="deleteInvestmentHistory(${sourceIndex})" aria-label="Remove investment history entry" title="Remove history entry">✕</button></td>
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
  let H = safeInvestmentRecords().filter(h => ['stock', 'stocks', 'isa', 'etf'].includes(String(h.type || '').toLowerCase()));
  if (q) H = H.filter(h => h.name.toLowerCase().includes(q.toLowerCase()) || (h.ticker || '').toLowerCase().includes(q.toLowerCase()));
  H = sortHoldingsByCols(H, 'stocks');
  const tb = document.getElementById('stocksBody');
  if (!tb) return;
  if (!H.length) { tb.innerHTML = emptyRow(10, 'No stock holdings yet.'); return; }
  const sym = displayCcySymbol();
  tb.innerHTML = H.map(h => {
    const idx = S.holdings.findIndex(x => x && String(x.id) === String(h.id));
    const live = getLivePrice(h.ticker);
    const cur = live ? marketPriceInGBP(live) * (parseFloat(h.shares) || 1) : h.current;
    const pl = cur - h.invested;
    const ret = pct(cur, h.invested);
    const liveTag = live ? `<span class="live-tag" title="Latest available market quote; it may be delayed">Market</span>` : '';
    const dayChg = live ? `<span style="font-size:10px;color:${live.changePct >= 0 ? 'var(--green)' : 'var(--red)'};">${live.changePct >= 0 ? '▲' : '▼'}${Math.abs(live.changePct).toFixed(2)}%</span>` : '';
    return `<tr>
      <td><span class="fw6">${escHtml(h.name)}</span>${h.ticker ? tickerBadge(escHtml(h.ticker)) : ''}${holdingAccountLabel(h)}${holdingPurchaseDatesMarkup(h)}</td>
      <td>${h.wrapper ? `<span class="pill p-isa">${escHtml(h.wrapper)}</span>` : '—'}</td>
      <td class="val">${Number(h.shares) > 0 && Number(h.invested) > 0 ? CUR() + (Number(h.invested) / Number(h.shares)).toFixed(2) : '—'}</td>
      <td class="val">${h.shares ? parseFloat(h.shares).toFixed(3) : '—'}</td>
      <td class="val">${sym}${fmt2(toDisplayCcy(h.invested))}</td>
      <td class="val">${sym}${fmt2(toDisplayCcy(cur))} ${liveTag} ${dayChg}</td>
      <td class="stock-trend-cell">${renderStockTrend(h.ticker)}</td>
      <td class="val ${cls(pl)}">${pl >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(pl)))}</td>
      <td>${pctBadge(ret)}</td>
      <td style="white-space:nowrap;">
        <button class="icon-btn" onclick="moveHoldingUp(${idx})" title="Move up">▲</button>
        <button class="icon-btn" onclick="moveHoldingDown(${idx})" title="Move down">▼</button>
        <button class="icon-btn edit" onclick="openEditHolding(${escHtml(JSON.stringify(String(h.id)))})">✎</button>
        <button class="btn btn-danger btn-sm" onclick="markHoldingAsSold(${escHtml(JSON.stringify(String(h.id)))})">Mark as sold</button>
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
  let H = safeInvestmentRecords().filter(h => h.type === 'crypto');
  if (q) H = H.filter(h => h.name.toLowerCase().includes(q.toLowerCase()) || (h.ticker || '').toLowerCase().includes(q.toLowerCase()));
  H = sortHoldingsByCols(H, 'crypto');
  const tb = document.getElementById('cryptoBody');
  if (!tb) return;
  if (!H.length) { tb.innerHTML = emptyRow(9, 'No crypto holdings yet.'); return; }
  const sym = displayCcySymbol();
  tb.innerHTML = H.map(h => {
    const idx = S.holdings.findIndex(x => x && String(x.id) === String(h.id));
    const live = getLivePrice(h.ticker);
    const cur = live ? marketPriceInGBP(live) * (parseFloat(h.shares) || 1) : h.current;
    const pl = cur - h.invested;
    const ret = pct(cur, h.invested);
    const liveTag = live ? `<span class="live-tag" title="Latest available market quote; it may be delayed">Market</span>` : '';
    const quoteSymbol = live?.currency === 'USD' ? '$' : live?.currency === 'EUR' ? '€' : '£';
    const liveUnit = live ? '<span class="live-tag">' + quoteSymbol + Number(live.price).toLocaleString('en-US', { maximumFractionDigits: 2 }) + '</span>' : '';
    return `<tr>
      <td><span class="fw6">${escHtml(h.name)}</span>${h.ticker ? tickerBadge(escHtml(h.ticker)) : ''}${holdingAccountLabel(h)}</td>
      <td class="val">${h.shares ? parseFloat(h.shares).toFixed(4) : '—'}</td>
      <td class="val">${(Number(h.buyPrice) || (Number(h.shares) > 0 ? Number(h.invested) / Number(h.shares) : 0)) > 0 ? CUR() + (Number(h.buyPrice) || Number(h.invested) / Number(h.shares)).toLocaleString() : '—'}</td>
      <td class="val">${liveUnit || '—'}</td>
      <td class="val">${sym}${fmt2(toDisplayCcy(h.invested))}</td>
      <td class="val">${sym}${fmt2(toDisplayCcy(cur))} ${liveTag}</td>
      <td class="val ${cls(pl)}">${pl >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(pl)))}</td>
      <td>${pctBadge(ret)}</td>
      <td style="white-space:nowrap;">
        <button class="icon-btn" onclick="moveHoldingUp(${idx})" title="Move up">▲</button>
        <button class="icon-btn" onclick="moveHoldingDown(${idx})" title="Move down">▼</button>
        <button class="icon-btn edit" onclick="openEditHolding(${escHtml(JSON.stringify(String(h.id)))})">✎</button>
        <button class="btn btn-danger btn-sm" onclick="markHoldingAsSold(${escHtml(JSON.stringify(String(h.id)))})">Mark as sold</button>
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
  let H = safeInvestmentRecords().filter(h => !['stock', 'stocks', 'isa', 'etf', 'crypto'].includes(String(h.type || '').toLowerCase()));
  H = sortHoldingsByCols(H, 'other');
  const tb = document.getElementById('otherBody');
  if (!tb) return;
  if (!H.length) { tb.innerHTML = emptyRow(8, 'No cars, art, collectibles or alternative assets yet.'); return; }
  tb.innerHTML = H.map(h => {
    const idx = S.holdings.findIndex(x => x && String(x.id) === String(h.id));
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
        <button class="btn btn-danger btn-sm" onclick="markHoldingAsSold(${escHtml(JSON.stringify(String(h.id)))})">Mark as sold</button>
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
  const closedHoldings = (Array.isArray(S.closedHoldings) ? S.closedHoldings : [])
    .map((holding, sourceIndex) => ({ holding: holding && typeof holding === 'object' && !Array.isArray(holding) ? normalizeInvestmentHoldingRecord(holding) : null, sourceIndex }))
    .filter(item => item.holding);
  if (!closedHoldings.length) { tb.innerHTML = emptyRow(11, 'No sold positions yet.'); return; }
  tb.innerHTML = closedHoldings.map(({ holding: h, sourceIndex }) => {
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
      <td><button class="icon-btn del" onclick="deleteClosedHolding(${sourceIndex})">✕</button></td>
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
    const itemCurrency = typeof item === 'object' && item ? item.currency : 'GBP';
    const type = ['stock', 'etf', 'crypto', 'index'].includes(itemType) ? itemType : 'stock';
    const currency = itemCurrency === String.fromCharCode(36) ? 'USD' : ['GBP', 'USD', 'EUR'].includes(itemCurrency) ? itemCurrency : 'GBP';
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
    const safeSym = escHtml(JSON.stringify(String(w.sym)));
    const currency = d?.currency || (w.currency === String.fromCharCode(36) || w.currency === 'USD' ? 'USD' : w.currency === 'EUR' ? 'EUR' : 'GBP');
    const symbol = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '£';
    const isUserWatch = (Array.isArray(S.watchlist) ? S.watchlist : []).some(x => (typeof x === 'string' ? x : x?.sym) === w.sym);
    const watchBtn = isUserWatch
      ? `<button class="icon-btn del" onclick="removeFromWatchlist(${safeSym})" title="Remove">✕</button>`
      : `<button class="icon-btn" onclick="addToWatchlist(${safeSym})" title="Add to watchlist">+</button>`;
    return `<div class="price-card">
      <div class="card-top"><div><div class="card-sym">${escHtml(w.sym)}</div><div class="card-name">${escHtml(w.name)}</div></div><div>${watchBtn}</div></div>
      <div class="card-price">${d ? symbol + fmtPrice(d.price, w.sym) : 'No price entered'}</div>
      <div class="card-vol" style="margin:6px 0 10px;">${d?.updatedAt ? 'Updated ' + new Date(d.updatedAt).toLocaleString('en-GB') : 'Enter your latest price below'}</div>
      <div style="display:flex;gap:6px;align-items:center;">
        <select id="manual-currency-${id}" aria-label="Currency" style="width:76px;"><option value="GBP" ${currency === 'GBP' ? 'selected' : ''}>GBP £</option><option value="USD" ${currency === 'USD' ? 'selected' : ''}>USD $</option><option value="EUR" ${currency === 'EUR' ? 'selected' : ''}>EUR €</option></select>
        <input id="manual-price-${id}" type="number" min="0" step="any" placeholder="Enter price" value="${d ? d.price : ''}" aria-label="Manual price for ${escHtml(w.name)}" style="min-width:0;width:100%;" />
        <button class="btn btn-primary btn-sm" onclick="saveManualPrice(${safeSym})">Save</button>
      </div>
    </div>`;
  }).join('') || '<p class="text-muted">No symbols in this view.</p>';
}

// ─── Watchlist add / remove ───────────────────────────────────────
function addWatchTicker() {
  const input = document.getElementById('watchTicker');
  if (!input) return;
  const sym = input.value.trim().toUpperCase();
  if (!/^[A-Z0-9.^=_-]{1,24}$/.test(sym)) { toast('Enter a valid ticker (1–24 letters, numbers or . ^ = _ -).'); return; }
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
  if (S.watchlist.some(w => (typeof w === 'string' ? w : w?.sym) === sym)) return;
  const meta = WATCHED_SYMBOLS.find(w => w.sym === sym);
  S.watchlist.push(meta || { sym, name: sym, type: 'stock', currency: '$' });
  save();
  toast(`${sym} added to watchlist`);
  renderPriceGrid();
}

function removeFromWatchlist(sym) {
  S.watchlist = (Array.isArray(S.watchlist) ? S.watchlist : []).filter(w => (typeof w === 'string' ? w : w?.sym) !== sym);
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
  // Portfolio value includes uninvested cash held in linked investment accounts.
  // Performance remains based on holdings only, so deposits are not mistaken for gains.
  const cash = investmentAccountRecords().reduce((sum, account) => sum + investmentAccountCash(account), 0);
  const portfolioValue = current + cash;
  const pl = current - invested;
  const ret = pct(current, invested);
  const el = document.getElementById('investmentStats');
  if (!el) return;
  const sym = displayCcySymbol();
  el.className = 'investment-stat-row';
  el.innerHTML = `
    <div class="stat-card sc-accent"><div class="stat-label">Current holdings cost basis</div><div class="stat-val val">${sym}${fmt2(toDisplayCcy(invested))}</div></div>
    <div class="stat-card sc-green"><div class="stat-label">Portfolio value</div><div class="stat-val ${cls(portfolioValue)} val">${sym}${fmt2(toDisplayCcy(portfolioValue))}</div><div class="stat-sub">Includes ${sym}${fmt2(toDisplayCcy(cash))} uninvested account cash</div></div>
    <div class="stat-card sc-amber"><div class="stat-label">Holdings P&amp;L</div><div class="stat-val ${cls(pl)} val">${pl >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(pl)))}</div><div class="stat-sub">${fmtP(ret)} · holdings only</div></div>
  `;
}
function renderOtherStats() {
  const { invested, current } = computeWithLive(S.holdings.filter(h => !['stock','stocks','isa','etf','crypto'].includes(String(h?.type || '').toLowerCase())));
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
  const { invested, current } = computeWithLive(S.holdings.filter(h => ['stock', 'stocks', 'isa', 'etf'].includes(String(h?.type || '').toLowerCase())));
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
function _addTx({ txtype, date, desc, amount, pnl, notes, source, sourceId, accountId, contributionBucket, feeAmount, fxFeeAmount, shares, buyPrice, originalCurrency, originalUnitPrice, originalAmount, fxRateToGBP }) {
  if (!Array.isArray(S.transactions)) S.transactions = [];
  let id = Date.now();
  while (S.transactions.some(tx => String(tx?.id) === String(id))) id += 1;
  const transaction = { id, txtype, date, desc, amount, pnl: pnl || 0, notes: notes || '' };
  if (Number.isFinite(Number(shares)) && Number(shares) > 0) transaction.shares = Number(shares);
  if (Number.isFinite(Number(buyPrice)) && Number(buyPrice) > 0) transaction.buyPrice = Number(buyPrice);
  if (originalCurrency) transaction.originalCurrency = String(originalCurrency).toUpperCase();
  if (Number.isFinite(Number(originalUnitPrice)) && Number(originalUnitPrice) > 0) transaction.originalUnitPrice = Number(originalUnitPrice);
  if (Number.isFinite(Number(originalAmount)) && Number(originalAmount) > 0) transaction.originalAmount = Number(originalAmount);
  if (Number.isFinite(Number(fxRateToGBP)) && Number(fxRateToGBP) > 0) transaction.fxRateToGBP = Number(fxRateToGBP);
  if (Number(feeAmount) > 0) transaction.feeAmount = Number(feeAmount);
  if (Number(fxFeeAmount) > 0) transaction.fxFeeAmount = Number(fxFeeAmount);
  if (source) transaction.source = source;
  if (sourceId != null) transaction.sourceId = sourceId;
  if (accountId != null) transaction.accountId = accountId;
  if (contributionBucket) transaction.contributionBucket = contributionBucket;
  S.transactions.unshift(transaction);
}

function renderInvestmentAccountOptions(containerId, selectedIds, defaultToSingle) {
  const options = document.getElementById(containerId);
  if (!options) return;
  const accounts = investmentAccountRecords();
  const selected = new Set((Array.isArray(selectedIds) ? selectedIds : []).map(String));
  if (defaultToSingle && accounts.length === 1 && !selected.size) selected.add(String(accounts[0].id));
  options.innerHTML = accounts.length ? accounts.map(account =>
    '<label class="investment-account-option"><input type="checkbox" name="linkedInvestmentAccounts[]" onchange="selectSingleInvestmentAccount(this)" value="' + escHtml(String(account.id)) + '"' + (selected.has(String(account.id)) ? ' checked' : '') + '><span>' + escHtml(account.name || 'Investment account') + ' · ' + escHtml(account.provider || account.type) + '</span></label>'
  ).join('') : '<p class="field-hint">No investment accounts yet. Add one on Accounts & ISAs.</p>';
}

function defaultInvestmentAccountIdsForHolding(type, selectedIds) {
  const selected = (Array.isArray(selectedIds) ? selectedIds : []).map(String).filter(Boolean);
  if (selected.length || !['stock', 'stocks', 'isa', 'etf'].includes(String(type || '').toLowerCase())) return selected.slice(0, 1);
  const accounts = investmentAccountRecords();
  return accounts.length === 1 ? [String(accounts[0].id)] : [];
}

function openAddHoldingModal(initialType = 'other') {
  const typeSelect = document.getElementById('qhType');
  if (typeSelect) typeSelect.value = initialType;
  if (typeof updateQuickHoldingFields === 'function') updateQuickHoldingFields();
  const addedDate = document.getElementById('qhBuyDate');
  if (addedDate) addedDate.value = new Date().toISOString().slice(0, 10);
  renderInvestmentAccountOptions('qhAccountOptions', [], ['stocks', 'isa', 'etf'].includes(initialType));
  return openModal('addHoldingModal');
}

function updateMainHoldingFields() {
  const addedDate = document.getElementById('hBuyDate');
  if (addedDate && !addedDate.value) addedDate.value = new Date().toISOString().slice(0, 10);
  const type = document.getElementById('hType')?.value || 'stocks';
  const accountOptions = document.getElementById('hAccountOptions');
  if (accountOptions) {
    const selectedIds = [...accountOptions.querySelectorAll('input[type="checkbox"]:checked')].map(input => String(input.value));
    renderInvestmentAccountOptions('hAccountOptions', selectedIds, ['stocks', 'isa', 'etf'].includes(type));
  }
  const marketAsset = ['stocks', 'isa', 'etf', 'crypto'].includes(type);
  const wrapperAsset = ['isa', 'pension'].includes(type);
  [['hTickerField', marketAsset], ['hBuyPriceField', marketAsset], ['hSharesField', marketAsset], ['hWrapperField', wrapperAsset], ['hCategoryField', ['property', 'other'].includes(type)], ['hInterestField', type === 'cash']]
    .forEach(([id, visible]) => document.getElementById(id)?.classList.toggle('hidden', !visible));
}

function updateQuickHoldingFields() {
  const type = document.getElementById('qhType')?.value || 'other';
  const accountOptions = document.getElementById('qhAccountOptions');
  if (accountOptions) {
    const selectedIds = [...accountOptions.querySelectorAll('input[type="checkbox"]:checked')].map(input => String(input.value));
    renderInvestmentAccountOptions('qhAccountOptions', selectedIds, ['stocks', 'isa', 'etf'].includes(type));
  }
  const show = (id, visible) => { const el = document.getElementById(id); if (el) el.classList.toggle('hidden', !visible); };
  const marketAsset = ['stocks', 'isa', 'etf', 'crypto'].includes(type);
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
  renderInvestmentCharts();
  if (typeof renderInvestmentHistory === 'function') renderInvestmentHistory();
  if (typeof renderInvestmentAccountsPanel === 'function') renderInvestmentAccountsPanel();
  renderOverview();
  renderOverviewCharts();
  renderClosed();
  renderDividends();
}

function isValidInvestmentDate(value, optional = false) {
  if (!value && optional) return true;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function syncInvestmentPurchaseTransaction(holding, previous) {
  if (!Array.isArray(S.transactions) || !holding || !previous) return false;
  const linkedPurchases = S.transactions.filter(tx =>
    tx && String(tx.sourceId) === String(holding.id) &&
    tx.source === 'investment' &&
    ['buy', 'opening'].includes(String(tx.txtype || '').toLowerCase())
  );
  const linkedSales = S.transactions.some(tx =>
    tx && String(tx.sourceId) === String(holding.id) &&
    tx.source === 'investment' &&
    String(tx.txtype || '').toLowerCase() === 'sell'
  );
  // Editing an aggregate holding must never overwrite one of several real
  // purchases, or rewrite a purchase after sales have already been recorded.
  if (linkedPurchases.length !== 1 || linkedSales) return false;
  const transaction = linkedPurchases[0];
  transaction.date = holding.buyDate || transaction.date;
  transaction.desc = 'Bought ' + holding.name + (holding.ticker ? ' (' + holding.ticker + ')' : '');
  transaction.amount = Number(holding.invested) || 0;
  const shares = Number(holding.shares);
  const buyPrice = Number(holding.buyPrice);
  if (Number.isFinite(shares) && shares > 0) transaction.shares = shares;
  if (Number.isFinite(buyPrice) && buyPrice > 0) transaction.buyPrice = buyPrice;
  return true;
}

function isValidMarketEntry(ticker, buyPrice, units) {
  const symbol = String(ticker || '').trim();
  if (symbol && !/^[A-Z0-9.^=_-]{1,24}$/.test(symbol)) return false;
  const priceText = String(buyPrice ?? '').trim();
  if (priceText) {
    const price = parseMoney(priceText);
    if (!Number.isFinite(price) || price <= 0) return false;
  }
  const unitsText = String(units ?? '').trim();
  if (unitsText) {
    const quantity = Number(unitsText);
    if (!Number.isFinite(quantity) || quantity <= 0) return false;
  }
  return true;
}

function getLinkedAccountNames(accountIds) {
  const accounts = Array.isArray(S.accounts) ? S.accounts : [];
  return (Array.isArray(accountIds) ? accountIds : [])
    .map(id => accounts.find(account => String(account.id) === String(id))?.name)
    .filter(name => name !== undefined && name !== null && String(name).trim() !== '')
    .map(name => String(name));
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
  if (['stocks', 'isa', 'etf', 'crypto'].includes(type) && !isValidMarketEntry(ticker, '', units)) { toast('Enter a valid ticker and a positive number of units.'); return false; }
  if (type === 'cash' && (!Number.isFinite(interestRate) || interestRate < 0 || interestRate > 100)) { toast('Enter a valid interest rate between 0 and 100%.'); return false; }
  const invested = Number.isNaN(investedParsed) ? currentParsed : investedParsed;
  const current = Number.isNaN(currentParsed) ? invested : currentParsed;
  const selectedAccountIds = [...document.querySelectorAll('#qhAccountOptions input[type="checkbox"]:checked')].map(input => String(input.value)).filter(Boolean);
  const linkedAccountIds = defaultInvestmentAccountIdsForHolding(type, selectedAccountIds);
  if (linkedAccountIds.length > 1) { toast('A holding can belong to one investment account only.'); return false; }
  ensureInvestmentAccountCashBalances();
  const linkedAccountNames = getLinkedAccountNames(linkedAccountIds);
  const holding = { id: nextHoldingId(), name, ticker: ['stocks','etf','crypto'].includes(type) ? ticker : '', type, invested, current, buyDate, linkedAccountIds, notes: '', thesis: '', ...(units ? { shares: units } : {}), ...(wrapper ? { wrapper } : {}), ...(category ? { category } : {}), ...(type === 'cash' ? { interestRate } : {}) };
  S.holdings.push(holding);
  if (linkedAccountIds.length) applyInvestmentCashMovement(linkedAccountIds[0], -invested);
  _addTx({ txtype: linkedAccountIds.length ? 'opening' : 'buy', date: buyDate, desc: (linkedAccountIds.length ? 'Opening holding · ' : 'Added ') + name + (ticker ? ' (' + ticker + ')' : ''), amount: invested, ...(Number(units) > 0 ? { shares: Number(units), buyPrice: invested / Number(units) } : {}), pnl: 0, notes: linkedAccountNames.length ? 'Existing holding linked to: ' + linkedAccountNames.join(', ') : '', source: 'investment', sourceId: holding.id, ...(linkedAccountIds.length ? { accountId: linkedAccountIds[0] } : {}) });
  if (typeof consolidateDuplicateMarketHoldings === 'function') consolidateDuplicateMarketHoldings();
  save();
  closeModal('addHoldingModal');
  ['qhName', 'qhTicker', 'qhInvested', 'qhCurrent', 'qhUnits'].forEach(id => { const input = field(id); if (input) input.value = ''; });
  document.querySelectorAll('#qhAccountOptions input[type="checkbox"]').forEach(input => { input.checked = false; });
  const qhType = document.getElementById('qhType'); if (qhType) qhType.value = 'other';
  ['qhWrapper','qhCategory','qhInterest'].forEach(id => { const input = field(id); if (input) input.value = ''; });
  if (typeof updateQuickHoldingFields === 'function') updateQuickHoldingFields();
  if (typeof updateMainHoldingFields === 'function') updateMainHoldingFields();
  refreshInvestmentViews();
  toast('Added ' + name);
  return true;
}
function addSharesToHolding(holdingId) {
  const holding = (S.holdings || []).find(item => String(item.id) === String(holdingId));
  if (!holding || !['stocks', 'etf', 'crypto', 'isa'].includes(holding.type)) { toast('This holding cannot accept additional shares.'); return false; }
  const quantity = Number(window.prompt(`How many additional units of ${holding.name}?`, '1'));
  if (!Number.isFinite(quantity) || quantity <= 0) { if (quantity !== 0 && quantity !== null) toast('Enter a positive unit quantity.'); return false; }
  const unitPrice = Number(window.prompt('Purchase price per share/unit in its original currency', ''));
  if (!Number.isFinite(unitPrice) || unitPrice <= 0) { toast('Enter a valid purchase price greater than zero.'); return false; }
  const currency = String(window.prompt('Purchase currency (GBP, USD or EUR)', 'GBP') || '').trim().toUpperCase();
  if (!['GBP', 'USD', 'EUR'].includes(currency)) { toast('Use GBP, USD or EUR for the purchase currency.'); return false; }
  const fxRate = currency === 'GBP' ? 1 : Number(window.prompt(`GBP received for 1 ${currency} (the actual broker exchange rate)`, ''));
  if (!Number.isFinite(fxRate) || fxRate <= 0) { toast('Enter a valid positive GBP exchange rate.'); return false; }
  const dealingFeeRaw = window.prompt('Broker / dealing fee in GBP (£), or 0 if none', '0');
  if (dealingFeeRaw === null) return false;
  const fxFeeRaw = window.prompt('FX conversion fee in GBP (£), or 0 if none', '0');
  if (fxFeeRaw === null) return false;
  const dealingFee = String(dealingFeeRaw).trim() ? parseMoney(dealingFeeRaw) : 0;
  const fxFee = String(fxFeeRaw).trim() ? parseMoney(fxFeeRaw) : 0;
  if (!Number.isFinite(dealingFee) || dealingFee < 0 || !Number.isFinite(fxFee) || fxFee < 0) { toast('Enter non-negative, valid GBP fees.'); return false; }
  const date = String(window.prompt('Transaction date (YYYY-MM-DD)', new Date().toISOString().slice(0, 10)) || '').trim();
  if (!isValidInvestmentDate(date)) { toast('Enter a valid transaction date in YYYY-MM-DD format.'); return false; }
  const oldUnits = Number(holding.shares) || 0, oldInvested = Number(holding.invested) || 0;
  const purchaseValue = quantity * unitPrice;
  const purchaseValueGBP = purchaseValue * fxRate;
  const addedCost = purchaseValueGBP + dealingFee + fxFee, newUnits = oldUnits + quantity;
  ensureInvestmentAccountCashBalances();
  const linkedAccountId = Array.isArray(holding.linkedAccountIds) ? holding.linkedAccountIds[0] : null;
  const linkedAccount = linkedAccountId ? investmentAccountRecords().find(account => String(account.id) === String(linkedAccountId)) : null;
  if (linkedAccount && addedCost > investmentAccountCash(linkedAccount)) { toast('Not enough cash in the linked account for this purchase.'); return false; }
  holding.shares = String(newUnits);
  holding.invested = oldInvested + addedCost;
  holding.buyPrice = String(holding.invested / newUnits);
  const quote = getLivePrice(holding.ticker);
  holding.current = quote ? marketPriceInGBP(quote) * newUnits : Math.max(0, Number(holding.current) || 0) + purchaseValueGBP;
  const priorDates = (Array.isArray(S.transactions) ? S.transactions : []).filter(tx =>
    tx && String(tx.sourceId) === String(holding.id) && ['buy', 'opening'].includes(String(tx.txtype || '').toLowerCase()) && isValidInvestmentDate(String(tx.date || ''))
  ).map(tx => tx.date);
  holding.buyDate = [...priorDates, date].sort()[0] || date;
  if (linkedAccount) applyInvestmentCashMovement(linkedAccount.id, -addedCost);
  _addTx({ txtype: 'buy', date, desc: `Added ${quantity} units to ${holding.name}${holding.ticker ? ' (' + holding.ticker + ')' : ''}`, amount: addedCost, shares: quantity, buyPrice: unitPrice, pnl: 0, feeAmount: dealingFee, fxFeeAmount: fxFee, originalCurrency: currency, originalUnitPrice: unitPrice, originalAmount: purchaseValue, fxRateToGBP: fxRate, notes: `Purchase: ${currency} ${purchaseValue.toFixed(2)} · FX: ${fxRate} GBP per ${currency} · dealing fee: ${fmt(dealingFee)} · FX fee: ${fmt(fxFee)}`, source: 'investment', sourceId: holding.id, ...(linkedAccount ? { accountId: linkedAccount.id } : {}) });
  save(); refreshInvestmentViews(); toast(`Added ${quantity} units to ${holding.name}`); return true;
}
function addHolding() {
  if (!Array.isArray(S.holdings)) S.holdings = [];
  const field = id => document.getElementById(id);
  const name = (field('hName')?.value || '').trim();
  const type = field('hType')?.value || 'stocks';
  const marketAsset = ['stocks', 'isa', 'etf', 'crypto'].includes(type);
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
  if (!isValidInvestmentDate(buyDate)) { toast('Enter a valid purchase date.'); field('hBuyDate')?.focus(); return false; }
  if (!Number.isFinite(invested) || invested < 0) { toast('Enter a valid amount invested (zero is allowed).'); field('hInvested')?.focus(); return false; }
  if ((currentRaw.trim() && !Number.isFinite(currentParsed)) || (!Number.isNaN(currentParsed) && currentParsed < 0)) { toast('Enter a valid current value.'); field('hCurrent')?.focus(); return false; }
  if (marketAsset && !isValidMarketEntry(ticker, buyPrice, shares)) { toast('Enter a valid ticker, positive buy price and positive share/unit quantity.'); return false; }
  if (type === 'cash' && (!Number.isFinite(interestRate) || interestRate < 0 || interestRate > 100)) { toast('Enter a valid interest rate between 0 and 100%.'); return false; }
  const current = Number.isNaN(currentParsed) ? invested : currentParsed;
  const selectedAccountIds = [...document.querySelectorAll('#hAccountOptions input[type="checkbox"]:checked')].map(input => String(input.value)).filter(Boolean);
  const linkedAccountIds = defaultInvestmentAccountIdsForHolding(type, selectedAccountIds);
  if (linkedAccountIds.length > 1) { toast('A holding can belong to one investment account only.'); return false; }
  ensureInvestmentAccountCashBalances();
  const holding = { id: nextHoldingId(), name, ticker, type, invested, current, buyPrice, shares, buyDate, wrapper, category, interestRate, notes, thesis, linkedAccountIds };
  S.holdings.push(holding);
  if (linkedAccountIds.length) applyInvestmentCashMovement(linkedAccountIds[0], -invested);
  _addTx({ txtype: linkedAccountIds.length ? 'opening' : 'buy', date: buyDate, desc: (linkedAccountIds.length ? 'Opening holding · ' : 'Bought ') + name + (ticker ? ' (' + ticker + ')' : ''), amount: invested, ...(Number(shares) > 0 ? { shares: Number(shares), buyPrice: Number(buyPrice), originalUnitPrice: Number(buyPrice), originalCurrency: 'GBP' } : {}), pnl: 0, notes, source: 'investment', sourceId: holding.id, ...(linkedAccountIds.length ? { accountId: linkedAccountIds[0] } : {}) });
  if (typeof consolidateDuplicateMarketHoldings === 'function') consolidateDuplicateMarketHoldings();
  save();
  ['hName', 'hTicker', 'hInvested', 'hCurrent', 'hBuyPrice', 'hShares', 'hBuyDate', 'hCategory', 'hInterest', 'hNotes', 'hThesis'].forEach(id => { const el = field(id); if (el) el.value = ''; });
  if (field('hType')) field('hType').value = 'stocks';
  document.querySelectorAll('#hAccountOptions input[type="checkbox"]').forEach(input => { input.checked = false; });
  if (field('hWrapper')) field('hWrapper').value = '';
  if (typeof updateMainHoldingFields === 'function') updateMainHoldingFields();
  refreshInvestmentViews();
  toast(`Added ${name}`);
  return true;
}

function addInlineHolding(kind) {
  if (!Array.isArray(S.holdings)) S.holdings = [];
  ensureInvestmentHoldingIds();
  const prefix = kind === 'crypto' ? 'cryptoInline' : 'stockInline';
  const field = suffix => document.getElementById(prefix + suffix);
  const name = (field('Name')?.value || '').trim();
  const ticker = (field('Ticker')?.value || '').trim().toUpperCase();
  const investedRaw = field('Invested')?.value || '';
  // Stock inline entries derive current value from live quotes; crypto retains its manual value field.
  const currentRaw = kind === 'stocks' ? '' : (field('Current')?.value || '');
  const investedParsed = investedRaw.trim() ? parseMoney(investedRaw) : NaN;
  const currentParsed = currentRaw.trim() ? parseMoney(currentRaw) : NaN;
  const shares = field('Shares')?.value || '';
  const buyDate = ['stocks', 'crypto'].includes(kind) ? (field('Date')?.value || new Date().toISOString().slice(0, 10)) : new Date().toISOString().slice(0, 10);
  if (!name) { toast(`Enter a ${kind === 'crypto' ? 'token' : 'stock'} name.`); field('Name')?.focus(); return false; }
  if ((investedRaw.trim() && !Number.isFinite(investedParsed)) || (currentRaw.trim() && !Number.isFinite(currentParsed))) { toast('Enter valid numbers for invested and current value.'); return false; }
  if (Number.isNaN(investedParsed) && Number.isNaN(currentParsed)) { toast('Enter either invested amount or current value.'); field('Invested')?.focus(); return false; }
  if ((!Number.isNaN(investedParsed) && investedParsed < 0) || (!Number.isNaN(currentParsed) && currentParsed < 0)) { toast('Investment values cannot be negative.'); return false; }
  if (!isValidMarketEntry(ticker, '', shares)) { toast('Enter a valid ticker and a positive number of units.'); return false; }
  if (!isValidInvestmentDate(buyDate)) { toast('Enter a valid transaction date.'); field('Date')?.focus(); return false; }
  const invested = Number.isNaN(investedParsed) ? currentParsed : investedParsed;
  const current = Number.isNaN(currentParsed) ? invested : currentParsed;
  const stockAccounts = kind === 'stocks' ? investmentAccountRecords() : [];
  const selectedAccountId = kind === 'stocks' ? (document.getElementById('stockInlineAccount')?.value || (stockAccounts.length === 1 ? String(stockAccounts[0].id) : '')) : '';
  const linkedAccountIds = defaultInvestmentAccountIdsForHolding(kind, selectedAccountId ? [selectedAccountId] : []);
  const wrapper = kind === 'stocks' ? 'GIA' : '';
  const key = kind === 'stocks' ? ticker : '';
  const existing = key ? S.holdings.find(item =>
    ['stock', 'stocks'].includes(String(item.type || '').toLowerCase()) && String(item.ticker || '').trim().toUpperCase() === key &&
    String((item.linkedAccountIds || [])[0] || '') === String(linkedAccountIds[0] || '') &&
    (linkedAccountIds.length > 0 || String(item.wrapper || '').toLowerCase() === wrapper.toLowerCase())
  ) : null;
  let holding;
  if (existing) {
    const oldUnits = Number(existing.shares) || 0, nextUnits = oldUnits + Number(shares);
    existing.shares = String(nextUnits);
    existing.invested = (Number(existing.invested) || 0) + invested;
    existing.current = (Number(existing.current) || 0) + current;
    existing.buyPrice = nextUnits > 0 ? existing.invested / nextUnits : 0;
    const dates = [existing.buyDate, buyDate].filter(value => isValidInvestmentDate(String(value || '')));
    if (dates.length) existing.buyDate = dates.sort()[0];
    holding = existing;
  } else {
    holding = { id: nextHoldingId(), name, ticker, type: kind, invested, current, shares, buyPrice: Number(shares) > 0 ? invested / Number(shares) : 0, buyDate, wrapper, notes: '', thesis: '', linkedAccountIds };
    S.holdings.push(holding);
  }
  if (linkedAccountIds.length) applyInvestmentCashMovement(linkedAccountIds[0], -invested);
  _addTx({ txtype: linkedAccountIds.length ? 'opening' : 'buy', date: buyDate, desc: `Bought ${name}${ticker ? ' (' + ticker + ')' : ''}`, amount: invested, shares: Number(shares), buyPrice: Number(shares) > 0 ? invested / Number(shares) : null, pnl: 0, notes: '', source: 'investment', sourceId: holding.id, ...(linkedAccountIds.length ? { accountId: linkedAccountIds[0] } : {}) });
  ['Name', 'Ticker', 'Invested', ...(kind === 'crypto' ? ['Current'] : []), 'Shares', 'Date'].forEach(suffix => { const el = field(suffix); if (el) el.value = ''; });
  save();
  refreshInvestmentViews();
  toast(existing ? `Added to ${name}` : `Added ${name}`);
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
  recordInvestmentPortfolioSnapshot();
  save(); renderHoldings(); renderOverview(); renderStocksHoldings(); renderCryptoHoldings(); renderOverviewCharts(); renderPortfolioSnapshot(); renderInvestmentCharts(); renderInvestmentAccountsPanel(); renderHeatmap(); toast('Holding deleted');
}

function deleteClosedHolding(i) {
  if (!Array.isArray(S.closedHoldings) || !Number.isInteger(i) || i < 0 || i >= S.closedHoldings.length) return;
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

function updateEditHoldingAverageCost(force = false) {
  const invested = parseMoney(document.getElementById('em-invested')?.value || '');
  const units = Number(document.getElementById('em-shares')?.value || 0);
  const price = document.getElementById('em-buyprice');
  if (!price || (!force && price.dataset.autoCalculated !== 'true')) return;
  const calculated = Number.isFinite(invested) && invested >= 0 && Number.isFinite(units) && units > 0
    ? invested / units
    : null;
  price.value = calculated != null
    ? calculated.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 6 })
    : '';
  price.dataset.autoCalculated = 'true';
}

function updateEditHoldingFields() {
  const type = document.getElementById('em-type')?.value || 'other';
  const show = (selector, visible) => document.querySelectorAll(selector).forEach(el => el.classList.toggle('hidden', !visible));
  const marketAsset = ['stocks', 'isa', 'etf', 'crypto'].includes(type);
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
    <div class="ff"><label for="em-name">Name</label><input type="text" id="em-name" value="${escHtml(h.name)}" required /></div>
    <div class="ff em-ticker-field"><label for="em-ticker">Ticker / symbol</label><input type="text" id="em-ticker" value="${escHtml(h.ticker || '')}" style="text-transform:uppercase;" /></div>
    <div class="ff"><label for="em-type">Type</label>
      <select id="em-type" onchange="updateEditHoldingFields()">
        ${[['stocks','Stocks'],['isa','ISA / ETF'],['etf','ETF'],['crypto','Crypto'],['cash','Cash investment'],['pension','Pension'],['property','Property'],['other','Other']].map(([value,label]) => `<option value="${value}"${h.type === value ? ' selected' : ''}>${label}</option>`).join('')}
      </select>
    </div>
    <div class="ff em-units-field"><label for="em-shares">Units / shares</label><input type="number" id="em-shares" value="${escHtml(h.shares || '')}" min="0" step="any" oninput="updateEditHoldingAverageCost()" /></div>
    <div class="ff money-field"><label for="em-invested">Invested (£)</label><input type="text" id="em-invested" value="${Number(h.invested || 0).toLocaleString('en-GB')}" oninput="formatMoney(this); updateEditHoldingAverageCost();" /><span class="currency">£</span></div>
    <div class="ff money-field em-buyprice-field"><label for="em-buyprice">Average cost per share / unit (£)</label><input type="text" id="em-buyprice" value="${h.buyPrice ? parseFloat(h.buyPrice).toLocaleString('en-GB') : ''}" placeholder="Auto-calculate if blank" aria-describedby="em-buyprice-hint" oninput="this.dataset.autoCalculated='false';" /><span class="currency">£</span><small id="em-buyprice-hint" class="field-hint">Optional. Leave blank to calculate from invested amount ÷ units / shares.</small></div>
    <div class="ff"><label for="em-buydate">Added date</label><input type="date" id="em-buydate" value="${escHtml(h.buyDate || '')}" /></div>
    <div class="ff em-wrapper-field"><label for="em-wrapper">Wrapper</label>
      <select id="em-wrapper">${['', 'ISA', 'SIPP', 'GIA', 'LISA'].map(w => `<option value="${w}"${h.wrapper === w ? ' selected' : ''}>${w || 'None'}</option>`).join('')}</select>
    </div>
    <div class="ff em-category-field"><label for="em-category">Asset category</label><select id="em-category"><option value="">Choose category</option>${['Property','Vehicle','Art','Collectible','Business','Other'].map(v => `<option value="${v}"${(h.category || (h.type === 'property' ? 'Property' : '')) === v ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="ff em-interest-field"><label for="em-interest">Interest rate (%)</label><input type="number" id="em-interest" min="0" step="0.01" value="${h.interestRate || ''}" /></div>
    <div class="ff full-col"><label for="em-notes">Notes</label><textarea id="em-notes">${escHtml(h.notes || '')}</textarea></div>
    <details class="ff full-col investment-account-disclosure"><summary>Linked account <span class="field-hint">Optional · expand to link an account</span></summary><div id="em-account-options" class="investment-account-options">${investmentAccountRecords().map(account => `<label class="investment-account-option"><input type="checkbox" name="linkedInvestmentAccounts[]" onchange="selectSingleInvestmentAccount(this)" value="${escHtml(account.id || '')}" ${(h.linkedAccountIds || []).includes(String(account.id || '')) ? 'checked' : ''}><span>${escHtml(account.name)} · ${escHtml(account.provider || account.type)}</span></label>`).join('')}</div></details>
    <div class="ff full-col"><label for="em-thesis">Investment thesis</label><textarea id="em-thesis" placeholder="Why do you hold this? Target price, catalyst…">${escHtml(h.thesis || '')}</textarea></div>
  `;
  ['editSellPrice', 'editSellDate', 'editSellTotal', 'editSellQuantity'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  openModal('editModal');
  updateEditHoldingFields();
  const averageCostInput = document.getElementById('em-buyprice');
  if (averageCostInput) averageCostInput.dataset.autoCalculated = averageCostInput.value.trim() ? 'false' : 'true';
  updateEditHoldingAverageCost(true);
}

function saveEditHolding() {
  const h = _findHoldingById(editingId);
  if (!h) { toast('This holding could not be found. Close the editor and try again.'); return; }
  const previous = { name: h.name, ticker: h.ticker || '', invested: h.invested, current: h.current, buyDate: h.buyDate || '', linkedAccountIds: [...(h.linkedAccountIds || [])] };
  const name = document.getElementById('em-name')?.value.trim();
  const invested = parseMoney(document.getElementById('em-invested')?.value || '');
  if (!name) { toast('Enter a holding name.'); document.getElementById('em-name')?.focus(); return; }
  if (!Number.isFinite(invested) || invested < 0) { toast('Enter a valid non-negative invested amount.'); return; }
  const nextBuyDate = document.getElementById('em-buydate')?.value || '';
  if (!isValidInvestmentDate(nextBuyDate, true)) { toast('Enter a valid purchase date.'); document.getElementById('em-buydate')?.focus(); return; }
  const nextType = document.getElementById('em-type').value;
  const marketEntry = ['stocks', 'isa', 'etf', 'crypto'].includes(nextType);
  const nextTicker = marketEntry ? (document.getElementById('em-ticker')?.value || '').trim().toUpperCase() : '';
  const buyPriceInput = document.getElementById('em-buyprice');
  const enteredBuyPrice = buyPriceInput?.value.trim() || '';
  const nextShares = marketEntry ? document.getElementById('em-shares')?.value || '' : '';
  const units = Number(nextShares);
  const calculatedBuyPrice = units > 0 && invested >= 0 ? invested / units : 0;
  const nextBuyPrice = marketEntry
    ? (enteredBuyPrice ? String(parseMoney(enteredBuyPrice)) : (calculatedBuyPrice > 0 ? String(calculatedBuyPrice) : ''))
    : '';
  const nextInterestRate = nextType === 'cash' ? Number(document.getElementById('em-interest')?.value || 0) : 0;
  if (marketEntry && (!nextTicker || !Number.isFinite(units) || units <= 0 || !Number.isFinite(Number(nextBuyPrice)) || Number(nextBuyPrice) <= 0)) {
    toast('Enter a valid ticker and positive share/unit quantity. Add a cost per share or leave it blank to calculate automatically.');
    return;
  }
  if (nextType === 'cash' && (!Number.isFinite(nextInterestRate) || nextInterestRate < 0 || nextInterestRate > 100)) { toast('Enter a valid interest rate between 0 and 100%.'); return; }
  h.name = name;
  h.type = nextType;
  const marketAsset = marketEntry;
  h.ticker = nextTicker;
  h.invested = invested;
  // Current market value is maintained by live pricing / the existing holding record,
  // not manually edited in this form.
  h.buyPrice = nextBuyPrice;
  h.shares = nextShares;
  h.buyDate = nextBuyDate;
  h.wrapper = ['isa', 'pension'].includes(h.type) ? (document.getElementById('em-wrapper')?.value || '') : '';
  h.category = ['property', 'other'].includes(h.type) ? (document.getElementById('em-category')?.value || '') : '';
  h.interestRate = nextInterestRate;
  h.notes = document.getElementById('em-notes').value;
  h.thesis = (document.getElementById('em-thesis') || {}).value || '';
  const nextLinkedIds = [...document.querySelectorAll('#em-account-options input[type="checkbox"]')].filter(input => input.checked).map(input => String(input.value)).filter(Boolean);
  if (nextLinkedIds.length > 1) { toast('A holding can belong to one investment account only.'); return; }
  ensureInvestmentAccountCashBalances();
  const oldAccountId = previous.linkedAccountIds[0], nextAccountId = nextLinkedIds[0];
  if (oldAccountId !== nextAccountId) {
    if (oldAccountId) applyInvestmentCashMovement(oldAccountId, Math.max(0, Number(previous.current) || 0));
    if (nextAccountId) applyInvestmentCashMovement(nextAccountId, -investmentHoldingValue(h));
  }
  h.linkedAccountIds = nextLinkedIds;
  syncInvestmentPurchaseTransaction(h, previous);
  save(); closeModal('editModal'); renderHoldings(); renderStocksHoldings(); renderCryptoHoldings(); renderOverview(); renderOverviewCharts(); renderPortfolioSnapshot(); renderHeatmap(); toast('Saved');
}

function sellHolding() {
  const h = _findHoldingById(editingId);
  if (!h) return;
  const totalUnits = Number(h.shares) || 0;
  const quantityRaw = document.getElementById('editSellQuantity')?.value ?? '';
  const quantity = totalUnits > 0 ? (String(quantityRaw).trim() ? Number(quantityRaw) : totalUnits) : 1;
  if (!Number.isFinite(quantity) || quantity <= 0 || (totalUnits > 0 && quantity > totalUnits + 1e-9) || (totalUnits <= 0 && quantity !== 1)) { toast('Enter a valid sale quantity no greater than the units held.'); return; }
  const sellPriceRaw = document.getElementById('editSellPrice')?.value || '';
  const sellPrice = sellPriceRaw.trim() ? parseMoney(sellPriceRaw) : '';
  const sellDate = document.getElementById('editSellDate')?.value || new Date().toISOString().split('T')[0];
  if (!isValidInvestmentDate(sellDate)) { toast('Enter a valid sale date.'); return; }
  if (sellPriceRaw.trim() && (!Number.isFinite(sellPrice) || sellPrice < 0)) { toast('Enter a valid non-negative sell price per unit.'); return; }
  const fraction = totalUnits > 0 ? quantity / totalUnits : 1;
  const oldInvested = Math.max(0, Number(h.invested) || 0);
  const disposedCost = oldInvested * fraction;
  const currentValue = Math.max(0, Number(h.current) || 0);
  const estimatedProceeds = currentValue * fraction;
  const totalRaw = document.getElementById('editSellTotal')?.value ?? '';
  const proceeds = String(totalRaw).trim() === '' ? estimatedProceeds : parseMoney(totalRaw);
  if (!Number.isFinite(proceeds) || proceeds < 0) { toast('Enter a valid sale total of £0 or more.'); return; }
  const realised = proceeds - disposedCost;
  const accountId = Array.isArray(h.linkedAccountIds) ? h.linkedAccountIds[0] : null;
  const sold = { ...h, shares: totalUnits > 0 ? String(quantity) : h.shares, invested: disposedCost, current: proceeds, sellPrice, sellDate, soldFor: proceeds, saleQuantity: quantity, remainingSharesAfterSale: Math.max(0, totalUnits - quantity) };
  _addTx({ txtype:'sell', date:sellDate, desc:'Sold ' + quantity + ' ' + h.name + (h.ticker ? ' (' + h.ticker + ')' : ''), amount:proceeds, shares:quantity, buyPrice:quantity > 0 ? disposedCost / quantity : null, pnl:realised, notes:'Units: ' + quantity + ' · Cost basis: ' + fmt(disposedCost) + ' · Proceeds: ' + fmt(proceeds), source:'investment', sourceId:h.id, ...(accountId ? {accountId} : {}) });
  sold.saleTransactionId = S.transactions?.[0]?.id ?? null;
  S.closedHoldings.push(sold);
  if (accountId) applyInvestmentCashMovement(accountId, proceeds);
  const remaining = Math.max(0, totalUnits - quantity);
  if (totalUnits > 0 && remaining > 1e-9) { h.shares = String(remaining); h.invested = Math.max(0, oldInvested - disposedCost); h.current = Math.max(0, currentValue - currentValue * fraction); h.buyPrice = String(h.invested / remaining); }
  else S.holdings = S.holdings.filter(item => !_holdingIdMatches(item, editingId));
  save(); closeModal('editModal'); renderHoldings(); renderStocksHoldings(); renderCryptoHoldings(); renderClosed(); renderOverview(); renderOverviewCharts(); renderPortfolioSnapshot(); renderHeatmap(); renderInvestmentHistory();
  toast('Sold ' + quantity + ' ' + h.name + ' · Realised P&L: ' + fmtS(realised));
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
  populateDividendHoldingSelect();
  if (!S.dividends) S.dividends = [];
  if (!S.watchlist) S.watchlist = [];
  if (!S.closedHoldings) S.closedHoldings = [];
  const bdEl = document.getElementById('hBuyDate');
  if (bdEl && !bdEl.value) bdEl.value = new Date().toISOString().split('T')[0];
  // No FX provider or currency selector is configured; render stored GBP values.
  fetchAllLivePrices();
  startLiveRefresh();
}

function investmentAccountRecords() {
  const accounts = Array.isArray(S.accounts) ? S.accounts : [];
  return accounts.filter(account => account && account.id != null
    && String(account.type || '').toLowerCase() !== 'help-to-buy-isa'
    && (typeof isIsaType === 'function' && isIsaType(account.type)
      || ['investment', 'brokerage', 'trading', 'stocks'].includes(String(account.type || '').toLowerCase())));
}

function investmentHoldingValue(holding) {
  return Math.max(0, Number(typeof overviewHoldingCurrentValue === 'function'
    ? overviewHoldingCurrentValue(holding) : holding?.current) || 0);
}

function investmentAccountLinkedValue(accountId) {
  return (Array.isArray(S.holdings) ? S.holdings : []).reduce((sum, holding) => {
    const ids = Array.isArray(holding?.linkedAccountIds) ? holding.linkedAccountIds : [];
    return ids.some(id => String(id) === String(accountId)) ? sum + investmentHoldingValue(holding) : sum;
  }, 0);
}

// One-time migration: existing account.balance is the whole account value.
// Preserve it and derive opening cash after subtracting already-linked holdings.
function ensureInvestmentAccountCashBalances() {
  const accounts = investmentAccountRecords();
  const validIds = new Set(accounts.map(account => String(account.id)));
  (Array.isArray(S.holdings) ? S.holdings : []).forEach(holding => {
    const ids = [...new Set((Array.isArray(holding.linkedAccountIds) ? holding.linkedAccountIds : [])
      .map(String).filter(id => validIds.has(id)))];
    if (ids.length > 1) holding.linkedAccountIds = [ids[0]];
    else if (Array.isArray(holding.linkedAccountIds)) holding.linkedAccountIds = ids;
  });
  accounts.forEach(account => {
    if (!Object.prototype.hasOwnProperty.call(account, 'investmentCashBalance')) {
      account.investmentCashBalance = (Number(account.balance) || 0) - investmentAccountLinkedValue(account.id);
      account.investmentCashInitializedAt = new Date().toISOString();
    }

    // When no holdings or trade records remain, dated deposits and withdrawals
    // are the reliable cash source, not a stale wrapper balance from a deleted holding.
    const accountId = String(account.id);
    const linkedHoldings = (Array.isArray(S.holdings) ? S.holdings : []).filter(holding =>
      Array.isArray(holding?.linkedAccountIds) && holding.linkedAccountIds.some(id => String(id) === accountId));
    const accountTransactions = (Array.isArray(S.transactions) ? S.transactions : []).filter(tx =>
      tx && String(tx.accountId ?? (tx.source === 'investment-account' ? tx.sourceId : '')) === accountId);
    const cashTransactions = accountTransactions.filter(tx =>
      tx.source === 'investment-account' && ['deposit', 'withdrawal'].includes(String(tx.txtype || '').toLowerCase()));
    const hasTradeHistory = accountTransactions.some(tx =>
      ['buy', 'sell', 'opening'].includes(String(tx.txtype || '').toLowerCase()));
    if (!linkedHoldings.length && cashTransactions.length && !hasTradeHistory) {
      const ledgerCash = cashTransactions.reduce((total, tx) => {
        const amount = Math.max(0, Number(tx.amount) || 0);
        return total + (String(tx.txtype).toLowerCase() === 'deposit' ? amount : -amount);
      }, 0);
      if (Number.isFinite(ledgerCash) && ledgerCash >= 0) {
        account.investmentCashBalance = ledgerCash;
        account.balance = ledgerCash;
      }
    }
  });
}

function investmentAccountCash(account) {
  if (!account) return 0;
  ensureInvestmentAccountCashBalances();
  return Number(account.investmentCashBalance) || 0;
}

function investmentAccountTotalValue(account) {
  if (!account) return 0;
  return investmentAccountCash(account) + investmentAccountLinkedValue(account.id);
}

function captureInvestmentAccountSnapshot(account, transaction) {
  if (!account || !transaction) return;
  const cash = investmentAccountCash(account);
  const investments = investmentAccountLinkedValue(account.id);
  transaction.accountCashAfter = cash;
  transaction.accountInvestmentsAtRecord = investments;
  transaction.accountValueAtRecord = cash + investments;
  transaction.snapshotCapturedAt = new Date().toISOString();
}

function applyInvestmentCashMovement(accountId, amount) {
  ensureInvestmentAccountCashBalances();
  const account = investmentAccountRecords().find(item => String(item.id) === String(accountId));
  if (!account) return false;
  account.investmentCashBalance = (Number(account.investmentCashBalance) || 0) + Number(amount || 0);
  account.balance = investmentAccountTotalValue(account);
  account.lastUpdated = new Date().toISOString();
  return true;
}

function adjustInvestmentAccountSnapshotsForDeletedCashEntry(accountId, deletedTransaction, cashDelta) {
  if (!Array.isArray(S.transactions) || accountId == null) return;
  const deletedCapture = Date.parse(deletedTransaction?.snapshotCapturedAt || '');
  const deletedDate = String(deletedTransaction?.date || '');
  S.transactions.forEach(transaction => {
    if (!transaction || transaction === deletedTransaction
        || !['deposit', 'withdrawal'].includes(String(transaction.txtype || '').toLowerCase())
        || !['investment-account', 'investment'].includes(transaction.source)) return;
    const linkedAccountId = transaction.accountId ?? (transaction.source === 'investment-account' ? transaction.sourceId : null);
    if (String(linkedAccountId ?? '') !== String(accountId)) return;
    const laterCapture = Date.parse(transaction.snapshotCapturedAt || '');
    const isLater = Number.isFinite(deletedCapture) && Number.isFinite(laterCapture)
      ? laterCapture > deletedCapture
      : Boolean(deletedDate && String(transaction.date || '') > deletedDate);
    if (!isLater) return;
    if (transaction.accountCashAfter != null && Number.isFinite(Number(transaction.accountCashAfter))) {
      transaction.accountCashAfter = Number(transaction.accountCashAfter) + cashDelta;
    }
    if (transaction.accountValueAtRecord != null && Number.isFinite(Number(transaction.accountValueAtRecord))) {
      transaction.accountValueAtRecord = Number(transaction.accountValueAtRecord) + cashDelta;
    }
  });
}

function reverseInvestmentIsaContribution(account, transaction, amount) {
  if (!account || !transaction || String(transaction.txtype || '').toLowerCase() !== 'deposit'
      || typeof isIsaType !== 'function' || !isIsaType(account.type)) return false;
  const date = isValidInvestmentDate(transaction.date) ? new Date(transaction.date + 'T12:00:00') : new Date();
  const taxYear = typeof currentAccountTaxYear === 'function' ? currentAccountTaxYear(date) : '';
  const bucket = String(transaction.contributionBucket || '');
  if (bucket === 'lifetime') {
    account.lifetimeContrib = Math.max(0, (Number(account.lifetimeContrib) || 0) - amount);
    return true;
  }
  const history = account.contributionHistory && typeof account.contributionHistory === 'object'
    ? account.contributionHistory : null;
  if (history && Object.prototype.hasOwnProperty.call(history, taxYear)
      && String(account.contribTaxYear || '') !== taxYear) {
    history[taxYear] = Math.max(0, (Number(history[taxYear]) || 0) - amount);
    if (account.type === 'help-to-buy-isa') {
      account.lifetimeContrib = Math.max(0, (Number(account.lifetimeContrib) || 0) - amount);
    }
    return true;
  }
  if (!account.contribTaxYear || String(account.contribTaxYear) === taxYear) {
    account.contrib = Math.max(0, (Number(account.contrib) || 0) - amount);
    return true;
  }
  if (bucket === 'current' && account.type === 'help-to-buy-isa') {
    account.lifetimeContrib = Math.max(0, (Number(account.lifetimeContrib) || 0) - amount);
    return true;
  }
  return false;
}

function selectSingleInvestmentAccount(input) {
  if (!input?.checked) return;
  const group = input.closest('.investment-account-options');
  group?.querySelectorAll('input[type="checkbox"]').forEach(other => {
    if (other !== input) other.checked = false;
  });
}

function openInvestmentAccountSetup() {
  const accountsNav = document.querySelector('[data-page="accounts"]');
  if (typeof nav === 'function') nav('accounts', accountsNav);
  if (typeof toggleAccountsForm === 'function') toggleAccountsForm(true);
  const type = document.getElementById('accType');
  if (type) { type.value = 'stocks-isa'; if (typeof updateAccountContribVisibility === 'function') updateAccountContribVisibility(); }
  document.getElementById('accName')?.focus({ preventScroll: true });
}

function visibleInvestmentAccountRecords() {
  const hidden = new Set((Array.isArray(S.hiddenInvestmentAccountIds) ? S.hiddenInvestmentAccountIds : []).map(String));
  return investmentAccountRecords().filter(account => !hidden.has(String(account.id)));
}

function setInvestmentAccountVisibility(accountId, visible) {
  if (accountId == null) return false;
  if (!Array.isArray(S.hiddenInvestmentAccountIds)) S.hiddenInvestmentAccountIds = [];
  const id = String(accountId);
  S.hiddenInvestmentAccountIds = S.hiddenInvestmentAccountIds.map(String).filter(value => value !== id);
  if (!visible) S.hiddenInvestmentAccountIds.push(id);
  save();
  renderInvestmentAccountsPanel();
  toast(visible ? 'Account added to Investments' : 'Account hidden from Investments');
  return true;
}

function handleInvestmentAccountPickerChange(select) {
  const value = String(select?.value || '');
  if (select) select.value = '';
  if (value === '__create__') { openInvestmentAccountSetup(); return; }
  if (value) setInvestmentAccountVisibility(value, true);
}
function toggleInvestmentAccountsArea() {
  const page = document.getElementById('page-investments');
  const panel = document.getElementById('investmentAccountsPanel');
  const button = document.getElementById('investmentAccountsToggle');
  const toggleRow = button?.closest('.investment-account-toggle-row');
  const header = page?.querySelector(':scope > .page-header');
  if (!page || !panel || !button || !toggleRow) return;
  const opening = panel.hidden;
  panel.hidden = !opening;
  page.querySelectorAll(':scope > *').forEach(element => {
    if (element === header || element === toggleRow || element === panel) return;
    element.hidden = opening;
  });
  button.setAttribute('aria-expanded', String(opening));
  if (opening) panel.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
}

// Rebuild dated cash balances from the account's current cash and every recorded
// cash-affecting investment event. Stored accountCashAfter values are capture-time
// snapshots, so they are not reliable when users enter transactions out of date order.
function investmentAccountLedgerCashAfter(transactions, accountId, currentCash) {
  const events = [];
  (Array.isArray(transactions) ? transactions : []).forEach((tx, index) => {
    if (!tx || !/^\d{4}-\d{2}-\d{2}$/.test(String(tx.date || ''))) return;
    const source = String(tx.source || '');
    if (!['investment-account', 'investment', 'dividend'].includes(source)) return;
    const linkedId = tx.accountId ?? (source === 'investment-account' ? tx.sourceId : null);
    if (String(linkedId ?? '') !== String(accountId)) return;
    const type = String(tx.txtype || '').toLowerCase();
    const amount = Math.abs(Number(tx.amount) || 0);
    if (!amount) return;
    let delta = 0;
    if (type === 'deposit' || type === 'sell') delta = amount;
    else if (type === 'withdrawal' || type === 'buy' || type === 'opening') delta = -amount;
    else return;
    events.push({ tx, index, date: String(tx.date), delta });
  });
  const totalMovement = events.reduce((sum, event) => sum + event.delta, 0);
  // A deposit/withdrawal-only ledger defines the cash balance from zero.
  // Do not anchor historical rows to a stale account balance (for example,
  // one that still includes a deleted holding). Where trades exist, retain
  // the current-balance back-calculation so intervening buys and sells count.
  const hasTradeHistory = events.some(event =>
    ['buy', 'sell', 'opening'].includes(String(event.tx.txtype || '').toLowerCase()));
  let cash = hasTradeHistory ? (Number(currentCash) || 0) - totalMovement : 0;
  const byDate = new Map();
  events.forEach(event => {
    if (!byDate.has(event.date)) byDate.set(event.date, []);
    byDate.get(event.date).push(event);
  });
  const result = new Map();
  [...byDate.keys()].sort().forEach(date => {
    const dayEvents = byDate.get(date);
    cash += dayEvents.reduce((sum, event) => sum + event.delta, 0);
    // Transactions only store a calendar date, not a time. Show end-of-day cash
    // for every deposit/withdrawal on that date rather than inventing an order.
    dayEvents.forEach(event => {
      if (['deposit', 'withdrawal'].includes(String(event.tx.txtype || '').toLowerCase())) {
        result.set(event.tx, cash);
      }
    });
  });
  return result;
}

function renderInvestmentAccountLedger() {
  const body = document.getElementById('investmentAccountLedgerBody');
  if (!body) return;
  body.setAttribute?.('aria-busy', 'false');
  const transactions = (Array.isArray(S.transactions) ? S.transactions : []).filter(tx =>
    tx && ['deposit', 'withdrawal'].includes(String(tx.txtype || '').toLowerCase())
    && (tx.source === 'investment-account' || (tx.source === 'investment' && tx.accountId != null))
  );
  const netDeposits = transactions.reduce((total, tx) => {
    const amount = Math.abs(Number(tx.amount) || 0);
    return total + (String(tx.txtype).toLowerCase() === 'deposit' ? amount : -amount);
  }, 0);
  const netCard = document.getElementById('investmentNetDeposits');
  if (netCard) netCard.innerHTML = '<span class="snap-label">Net deposits</span><strong class="snap-val val">' + fmt(netDeposits) + '</strong><small class="snap-sub">Deposits minus withdrawals · excludes buys, sells and market movements</small>';
  const rows = transactions.slice().sort((a,b) => String(b.date || '').localeCompare(String(a.date || '')));
  const cashAfterByTransaction = new Map();
  const accountIds = [...new Set(rows.map(tx => String(tx.accountId ?? tx.sourceId ?? '')).filter(Boolean))];
  accountIds.forEach(accountId => {
    const account = (S.accounts || []).find(item => String(item.id) === accountId);
    if (!account) return;
    investmentAccountLedgerCashAfter(S.transactions, accountId, investmentAccountCash(account))
      .forEach((cashAfter, transaction) => cashAfterByTransaction.set(transaction, cashAfter));
  });
  body.innerHTML = rows.length ? rows.map(tx => {
    const account = (S.accounts || []).find(item => String(item.id) === String(tx.accountId ?? tx.sourceId));
    const activity = String(tx.txtype || '').toLowerCase();
    const cashAfter = cashAfterByTransaction.get(tx);
    return '<tr><td>' + (tx.date ? fmtDate(tx.date) : '—') + '</td><td>' + (activity === 'withdrawal' ? 'Withdrawal' : 'Deposit') + '</td><td>' + escHtml(account?.name || tx.desc || 'Investment account') + '</td><td class="val">' + fmt(Math.abs(Number(tx.amount) || 0)) + '</td><td class="val">' + (Number.isFinite(cashAfter) ? fmt(cashAfter) : '—') + '</td><td>' + escHtml(tx.notes || '—') + '</td></tr>';
  }).join('') : '<tr><td colspan="6"><span class="text-muted">No deposits or withdrawals recorded yet.</span></td></tr>';
}

function renderInvestmentAccountsPanel() {
  const list = document.getElementById('investmentAccountsList');
  const select = document.getElementById('investmentDepositAccount');
  if (!list || !select) return;
  list.setAttribute?.('aria-busy', 'false');
  const allAccounts = investmentAccountRecords();
  const accounts = visibleInvestmentAccountRecords();
  ensureInvestmentAccountCashBalances();
  const previous = select.value;
  const accountLabel = select.closest('label');
  if (accountLabel) accountLabel.hidden = accounts.length <= 1;
  const holdings = Array.isArray(S.holdings) ? S.holdings : [];
  const transactions = Array.isArray(S.transactions) ? S.transactions : [];
  const money = value => fmt(Number(value) || 0);
  const accountHoldings = account => holdings.filter(holding =>
    Array.isArray(holding.linkedAccountIds) && holding.linkedAccountIds.some(id => String(id) === String(account.id)));
  const accountActivity = account => transactions.filter(tx => tx && (
    String(tx.accountId ?? '') === String(account.id) ||
    (tx.source === 'investment-account' && String(tx.sourceId ?? '') === String(account.id)) ||
    (tx.source === 'investment' && holdings.some(holding => String(holding.id) === String(tx.sourceId) &&
      Array.isArray(holding.linkedAccountIds) && holding.linkedAccountIds.some(id => String(id) === String(account.id))))
  )).sort((a,b) => String(b.date || '').localeCompare(String(a.date || '')));
  const picker = document.getElementById('investmentAccountPicker');
  if (picker) {
    const hidden = allAccounts.filter(account => !accounts.some(visible => String(visible.id) === String(account.id)));
    picker.innerHTML = '<option value="">＋ Add an account to this view…</option>' +
      hidden.map(account => '<option value="' + escHtml(String(account.id)) + '">' + escHtml(account.name || account.provider || account.type || 'Investment account') + '</option>').join('') +
      '<option value="__create__">＋ Create account…</option>';
  }
  list.onclick = event => {
    const sectionToggle = event.target?.closest?.('[data-investment-account-section-toggle]');
    if (sectionToggle) {
      const expanded = sectionToggle.getAttribute('aria-expanded') === 'true';
      sectionToggle.setAttribute('aria-expanded', String(!expanded));
      const content = sectionToggle.nextElementSibling;
      if (content) content.hidden = expanded;
      return;
    }
    const button = event.target?.closest?.('[data-investment-account-action="hide"]');
    if (button) setInvestmentAccountVisibility(button.dataset.accountId, false);
  };
  list.innerHTML = accounts.length ? accounts.map(account => {
    const linked = accountHoldings(account);
    const cash = investmentAccountCash(account);
    const investedValue = linked.reduce((sum, holding) => sum + investmentHoldingValue(holding), 0);
    const costBasis = linked.reduce((sum, holding) => sum + (Number(holding.invested) || 0), 0);
    const total = cash + investedValue;
    const gain = investedValue - costBasis;
    const gainPct = costBasis > 0 ? gain / costBasis * 100 : 0;
    const activity = accountActivity(account).slice(0, 5);
    const holdingsMarkup = linked.length ? linked.map(holding => {
      const current = investmentHoldingValue(holding);
      const pnl = current - (Number(holding.invested) || 0);
      const units = holding.shares ? ' · ' + escHtml(String(holding.shares)) + ' units' : '';
      return '<div class="investment-account-holding"><div class="investment-account-holding-main"><strong>' + escHtml(holding.name || holding.ticker || 'Holding') + '</strong><span>' + escHtml(String(holding.type || 'Investment').toUpperCase()) + units + '</span></div><div class="investment-account-holding-values"><strong>' + money(current) + '</strong><span class="' + (pnl >= 0 ? 'positive' : 'negative') + '">' + (pnl >= 0 ? '+' : '−') + money(Math.abs(pnl)) + '</span></div></div>';
    }).join('') : '<p class="text-muted investment-account-empty">No holdings linked to this account yet.</p>';
    const activityMarkup = activity.length ? activity.map(tx => {
      const kind = String(tx.txtype || '').toLowerCase();
      const label = kind === 'withdrawal' ? 'Withdrawal' : ['buy', 'opening'].includes(kind) ? 'Purchase' : kind === 'sell' ? 'Sale' : kind === 'dividend' ? 'Dividend' : 'Deposit';
      const positive = kind === 'deposit' || kind === 'sell' || kind === 'dividend';
      const negative = kind === 'withdrawal' || ['buy', 'opening'].includes(kind);
      return '<div class="investment-account-activity-item"><span class="investment-account-activity-dot" aria-hidden="true"></span><div><strong>' + label + '</strong><span>' + (tx.date ? escHtml(fmtDate(tx.date)) : 'Date not set') + (tx.notes ? ' · ' + escHtml(tx.notes) : '') + '</span></div><strong class="' + (positive ? 'positive' : negative ? 'negative' : '') + '">' + (positive ? '+' : negative ? '−' : '') + money(Math.abs(Number(tx.amount) || 0)) + '</strong></div>';
    }).join('') : '<p class="text-muted investment-account-empty">No activity recorded for this account yet.</p>';
    return '<article class="investment-account-card"><div class="investment-account-card-top"><div><span class="investment-account-provider">' + escHtml(account.provider || account.type || 'Investment account') + '</span><h3>' + escHtml(account.name || 'Investment account') + '</h3></div><div class="investment-account-total"><span>Account value</span><strong>' + money(total) + '</strong></div><button type="button" class="btn btn-secondary btn-sm investment-account-hide" data-investment-account-action="hide" data-account-id="' + escHtml(String(account.id)) + '" aria-label="Remove ' + escHtml(account.name || 'account') + ' from Investments">Remove from view</button></div><div class="investment-account-metrics"><div><span>Cash</span><strong>' + money(cash) + '</strong></div><div><span>Investments</span><strong>' + money(investedValue) + '</strong></div><div><span>Unrealised gain/loss</span><strong class="' + (gain >= 0 ? 'positive' : 'negative') + '">' + (gain >= 0 ? '+' : '−') + money(Math.abs(gain)) + '</strong><small>' + (gain >= 0 ? '+' : '') + gainPct.toFixed(2) + '% on invested holdings</small></div></div><div class="investment-account-detail-grid"><section><button type="button" class="investment-account-section-toggle" data-investment-account-section-toggle aria-expanded="false"><strong>Holdings</strong><span>' + linked.length + '</span><span class="investment-account-toggle-arrow" aria-hidden="true"></span></button><div class="investment-account-section-content" hidden>' + holdingsMarkup + '</div></section><section><button type="button" class="investment-account-section-toggle" data-investment-account-section-toggle aria-expanded="false"><strong>Recent activity</strong><span>Last ' + activity.length + '</span><span class="investment-account-toggle-arrow" aria-hidden="true"></span></button><div class="investment-account-section-content" hidden><div class="investment-account-activity">' + activityMarkup + '</div></div></section></div></article>';
  }).join('') : '<p class="text-muted">No investment accounts linked yet. Add an ISA or investment account on Accounts & ISAs, then it will appear here.</p>';
  select.innerHTML = (accounts.length > 1 ? '<option value="">Choose an account</option>' : '') + accounts.map(account =>
    '<option value="' + escHtml(String(account.id)) + '">' + escHtml(account.name || account.provider || account.type) + '</option>').join('');
  if (accounts.length === 1) select.value = String(accounts[0].id);
  else if (accounts.some(account => String(account.id) === previous)) select.value = previous;
  const amountInput = document.getElementById('investmentDepositAmount');
  document.querySelectorAll('#investmentAccountsPanel .investment-account-actions button').forEach(button => { button.disabled = accounts.length === 0; });
  if (amountInput) amountInput.disabled = accounts.length === 0;
  const inlineSelect = document.getElementById('stockInlineAccount');
  if (inlineSelect) {
    const accountField = inlineSelect.closest('.inline-ingest-field');
    // The selector is only useful when the user has a choice. A single connected
    // account is still selected automatically by addInlineHolding().
    if (accountField) accountField.hidden = accounts.length <= 1;
    const previousInline = inlineSelect.value;
    inlineSelect.innerHTML = '<option value="">Account (optional)</option>' + accounts.map(account => '<option value="' + escHtml(String(account.id)) + '">' + escHtml(account.name || account.provider || account.type) + '</option>').join('');
    if (accounts.some(account => String(account.id) === previousInline)) inlineSelect.value = previousInline;
    else if (accounts.length === 1) inlineSelect.value = String(accounts[0].id);
  }
  const mainOptions = document.getElementById('hAccountOptions');
  if (mainOptions) {
    const selectedMainIds = [...mainOptions.querySelectorAll('input[type="checkbox"]:checked')].map(input => String(input.value));
    renderInvestmentAccountOptions('hAccountOptions', selectedMainIds, false);
  }
  renderInvestmentAccountLedger();
}
function addInvestmentWithdrawal() {
  const accounts = investmentAccountRecords();
  const accountId = document.getElementById('investmentDepositAccount')?.value || (accounts.length === 1 ? String(accounts[0].id) : '');
  const amount = parseMoney(document.getElementById('investmentDepositAmount')?.value || '');
  const date = document.getElementById('investmentDepositDate')?.value || new Date().toISOString().slice(0, 10);
  const notes = (document.getElementById('investmentDepositNotes')?.value || '').trim();
  const account = accounts.find(item => String(item.id) === String(accountId));
  if (!account) { toast('Choose an investment account.'); return false; }
  if (!Number.isFinite(amount) || amount <= 0) { toast('Enter a withdrawal greater than £0.'); return false; }
  if (!isValidInvestmentDate(date)) { toast('Enter a valid withdrawal date.'); return false; }
  if (amount > investmentAccountCash(account)) { toast('The withdrawal is greater than the available account cash. Sell investments or reduce the amount first.'); return false; }
  applyInvestmentCashMovement(account.id, -amount);
  _addTx({ txtype: 'withdrawal', date, desc: 'Withdrawal · ' + (account.name || account.provider || 'Investment account'), amount, pnl: 0, notes, source: 'investment-account', accountId: account.id, sourceId: account.id });
  captureInvestmentAccountSnapshot(account, S.transactions[0]);
  save();
  const amountInput = document.getElementById('investmentDepositAmount'); if (amountInput) amountInput.value = '';
  const notesInput = document.getElementById('investmentDepositNotes'); if (notesInput) notesInput.value = '';
  refreshInvestmentViews();
  toast('Withdrawal logged from ' + (account.name || 'investment account'));
  return true;
}

function addInvestmentDeposit() {
  const accounts = investmentAccountRecords();
  const accountId = document.getElementById('investmentDepositAccount')?.value || (accounts.length === 1 ? String(accounts[0].id) : '');
  const amountText = document.getElementById('investmentDepositAmount')?.value || '';
  const amount = parseMoney(amountText);
  const date = document.getElementById('investmentDepositDate')?.value || new Date().toISOString().slice(0, 10);
  const notes = (document.getElementById('investmentDepositNotes')?.value || '').trim();
  const account = accounts.find(item => String(item.id) === String(accountId));
  if (!account) { toast('Choose an investment account.'); document.getElementById('investmentDepositAccount')?.focus(); return false; }
  if (!Number.isFinite(amount) || amount <= 0) { toast('Enter a deposit greater than £0.'); document.getElementById('investmentDepositAmount')?.focus(); return false; }
  if (!isValidInvestmentDate(date)) { toast('Enter a valid deposit date.'); document.getElementById('investmentDepositDate')?.focus(); return false; }
  const currentTaxYear = typeof currentAccountTaxYear === 'function' ? currentAccountTaxYear() : '';
  const depositTaxYear = typeof currentAccountTaxYear === 'function' ? currentAccountTaxYear(new Date(date + 'T12:00:00')) : '';
  let contributionBucket = '';
  if (typeof isIsaType === 'function' && isIsaType(account.type)) {
    if (depositTaxYear === currentTaxYear) {
      if (typeof ensureAccountTaxYear === 'function') ensureAccountTaxYear(account);
      account.contrib = (Number(account.contrib) || 0) + amount;
      contributionBucket = 'current';
    } else if (depositTaxYear && currentTaxYear && depositTaxYear < currentTaxYear) {
      if (!account.contributionHistory || typeof account.contributionHistory !== 'object') account.contributionHistory = {};
      account.contributionHistory[depositTaxYear] = (Number(account.contributionHistory[depositTaxYear]) || 0) + amount;
      if (account.type === 'help-to-buy-isa') account.lifetimeContrib = (Number(account.lifetimeContrib) || 0) + amount;
      contributionBucket = 'history';
    }
  }
  applyInvestmentCashMovement(account.id, amount);
  account.lastUpdated = new Date().toISOString();
  _addTx({ txtype: 'deposit', date, desc: 'Deposit · ' + (account.name || account.provider || 'Investment account'), amount, pnl: 0, notes, source: 'investment-account', accountId: account.id, sourceId: account.id, contributionBucket });
  captureInvestmentAccountSnapshot(account, S.transactions[0]);
  save();
  const amountInput = document.getElementById('investmentDepositAmount'); if (amountInput) amountInput.value = '';
  const notesInput = document.getElementById('investmentDepositNotes'); if (notesInput) notesInput.value = '';
  refreshInvestmentViews();
  toast('Deposit logged to ' + (account.name || 'investment account'));
  return true;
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
  let H = safeInvestmentRecords().filter(h => ['stock', 'stocks', 'isa', 'etf'].includes(String(h.type || '').toLowerCase()));
  if (q) H = H.filter(h => h.name.toLowerCase().includes(q.toLowerCase()) || (h.ticker || '').toLowerCase().includes(q.toLowerCase()));
  H = sortHoldingsByCols(H, 'stocks');
  const tb = document.getElementById('stocksBody');
  if (!tb) return;
  if (!H.length) { tb.innerHTML = emptyRow(10, 'No stock holdings yet.'); return; }
  const sym = displayCcySymbol();
  tb.innerHTML = H.map(h => {
    const idx = S.holdings.findIndex(x => x && String(x.id) === String(h.id));
    const live = getLivePrice(h.ticker);
    const cur = live ? marketPriceInGBP(live) * (parseFloat(h.shares) || 1) : h.current;
    const pl = cur - h.invested;
    const ret = pct(cur, h.invested);
    const liveTag = live ? `<span class="live-tag" title="Latest available market quote; it may be delayed">Market</span>` : '';
    const dayChg = live ? `<span style="font-size:10px;color:${live.changePct >= 0 ? 'var(--green)' : 'var(--red)'};">${live.changePct >= 0 ? '▲' : '▼'}${Math.abs(live.changePct).toFixed(2)}%</span>` : '';
    return `<tr>
      <td><span class="fw6">${escHtml(h.name)}</span>${h.ticker ? tickerBadge(escHtml(h.ticker)) : ''}${holdingAccountLabel(h)}${holdingPurchaseDatesMarkup(h)}</td>
      <td>${h.wrapper ? `<span class="pill p-isa">${escHtml(h.wrapper)}</span>` : '—'}</td>
      <td class="val">${Number(h.shares) > 0 && Number(h.invested) > 0 ? CUR() + (Number(h.invested) / Number(h.shares)).toFixed(2) : '—'}</td>
      <td class="val">${h.shares ? parseFloat(h.shares).toFixed(3) : '—'}</td>
      <td class="val">${sym}${fmt2(toDisplayCcy(h.invested))}</td>
      <td class="val">${sym}${fmt2(toDisplayCcy(cur))} ${liveTag} ${dayChg}</td>
      <td class="stock-trend-cell">${renderStockTrend(h.ticker)}</td>
      <td class="val ${cls(pl)}">${pl >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(pl)))}</td>
      <td>${pctBadge(ret)}</td>
      <td style="white-space:nowrap;">
        <button class="icon-btn" onclick="moveHoldingUp(${idx})" title="Move up">▲</button>
        <button class="icon-btn" onclick="moveHoldingDown(${idx})" title="Move down">▼</button>
        <button class="icon-btn edit" onclick="openEditHolding(${escHtml(JSON.stringify(String(h.id)))})">✎</button>
        <button class="btn btn-danger btn-sm" onclick="markHoldingAsSold(${escHtml(JSON.stringify(String(h.id)))})">Mark as sold</button>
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
  let H = safeInvestmentRecords().filter(h => h.type === 'crypto');
  if (q) H = H.filter(h => h.name.toLowerCase().includes(q.toLowerCase()) || (h.ticker || '').toLowerCase().includes(q.toLowerCase()));
  H = sortHoldingsByCols(H, 'crypto');
  const tb = document.getElementById('cryptoBody');
  if (!tb) return;
  if (!H.length) { tb.innerHTML = emptyRow(9, 'No crypto holdings yet.'); return; }
  const sym = displayCcySymbol();
  tb.innerHTML = H.map(h => {
    const idx = S.holdings.findIndex(x => x && String(x.id) === String(h.id));
    const live = getLivePrice(h.ticker);
    const cur = live ? marketPriceInGBP(live) * (parseFloat(h.shares) || 1) : h.current;
    const pl = cur - h.invested;
    const ret = pct(cur, h.invested);
    const liveTag = live ? `<span class="live-tag" title="Latest available market quote; it may be delayed">Market</span>` : '';
    const quoteSymbol = live?.currency === 'USD' ? '$' : live?.currency === 'EUR' ? '€' : '£';
    const liveUnit = live ? '<span class="live-tag">' + quoteSymbol + Number(live.price).toLocaleString('en-US', { maximumFractionDigits: 2 }) + '</span>' : '';
    return `<tr>
      <td><span class="fw6">${escHtml(h.name)}</span>${h.ticker ? tickerBadge(escHtml(h.ticker)) : ''}${holdingAccountLabel(h)}</td>
      <td class="val">${h.shares ? parseFloat(h.shares).toFixed(4) : '—'}</td>
      <td class="val">${(Number(h.buyPrice) || (Number(h.shares) > 0 ? Number(h.invested) / Number(h.shares) : 0)) > 0 ? CUR() + (Number(h.buyPrice) || Number(h.invested) / Number(h.shares)).toLocaleString() : '—'}</td>
      <td class="val">${liveUnit || '—'}</td>
      <td class="val">${sym}${fmt2(toDisplayCcy(h.invested))}</td>
      <td class="val">${sym}${fmt2(toDisplayCcy(cur))} ${liveTag}</td>
      <td class="val ${cls(pl)}">${pl >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(pl)))}</td>
      <td>${pctBadge(ret)}</td>
      <td style="white-space:nowrap;">
        <button class="icon-btn" onclick="moveHoldingUp(${idx})" title="Move up">▲</button>
        <button class="icon-btn" onclick="moveHoldingDown(${idx})" title="Move down">▼</button>
        <button class="icon-btn edit" onclick="openEditHolding(${escHtml(JSON.stringify(String(h.id)))})">✎</button>
        <button class="btn btn-danger btn-sm" onclick="markHoldingAsSold(${escHtml(JSON.stringify(String(h.id)))})">Mark as sold</button>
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
  let H = safeInvestmentRecords().filter(h => !['stock', 'stocks', 'isa', 'etf', 'crypto'].includes(String(h.type || '').toLowerCase()));
  H = sortHoldingsByCols(H, 'other');
  const tb = document.getElementById('otherBody');
  if (!tb) return;
  if (!H.length) { tb.innerHTML = emptyRow(8, 'No cars, art, collectibles or alternative assets yet.'); return; }
  tb.innerHTML = H.map(h => {
    const idx = S.holdings.findIndex(x => x && String(x.id) === String(h.id));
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
        <button class="btn btn-danger btn-sm" onclick="markHoldingAsSold(${escHtml(JSON.stringify(String(h.id)))})">Mark as sold</button>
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
  const closedHoldings = (Array.isArray(S.closedHoldings) ? S.closedHoldings : [])
    .map((holding, sourceIndex) => ({ holding: holding && typeof holding === 'object' && !Array.isArray(holding) ? normalizeInvestmentHoldingRecord(holding) : null, sourceIndex }))
    .filter(item => item.holding);
  if (!closedHoldings.length) { tb.innerHTML = emptyRow(11, 'No sold positions yet.'); return; }
  tb.innerHTML = closedHoldings.map(({ holding: h, sourceIndex }) => {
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
      <td><button class="icon-btn del" onclick="deleteClosedHolding(${sourceIndex})">✕</button></td>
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
    const itemCurrency = typeof item === 'object' && item ? item.currency : 'GBP';
    const type = ['stock', 'etf', 'crypto', 'index'].includes(itemType) ? itemType : 'stock';
    const currency = itemCurrency === String.fromCharCode(36) ? 'USD' : ['GBP', 'USD', 'EUR'].includes(itemCurrency) ? itemCurrency : 'GBP';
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
    const safeSym = escHtml(JSON.stringify(String(w.sym)));
    const currency = d?.currency || (w.currency === String.fromCharCode(36) || w.currency === 'USD' ? 'USD' : w.currency === 'EUR' ? 'EUR' : 'GBP');
    const symbol = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '£';
    const isUserWatch = (Array.isArray(S.watchlist) ? S.watchlist : []).some(x => (typeof x === 'string' ? x : x?.sym) === w.sym);
    const watchBtn = isUserWatch
      ? `<button class="icon-btn del" onclick="removeFromWatchlist(${safeSym})" title="Remove">✕</button>`
      : `<button class="icon-btn" onclick="addToWatchlist(${safeSym})" title="Add to watchlist">+</button>`;
    return `<div class="price-card">
      <div class="card-top"><div><div class="card-sym">${escHtml(w.sym)}</div><div class="card-name">${escHtml(w.name)}</div></div><div>${watchBtn}</div></div>
      <div class="card-price">${d ? symbol + fmtPrice(d.price, w.sym) : 'No price entered'}</div>
      <div class="card-vol" style="margin:6px 0 10px;">${d?.updatedAt ? 'Updated ' + new Date(d.updatedAt).toLocaleString('en-GB') : 'Enter your latest price below'}</div>
      <div style="display:flex;gap:6px;align-items:center;">
        <select id="manual-currency-${id}" aria-label="Currency" style="width:76px;"><option value="GBP" ${currency === 'GBP' ? 'selected' : ''}>GBP £</option><option value="USD" ${currency === 'USD' ? 'selected' : ''}>USD $</option><option value="EUR" ${currency === 'EUR' ? 'selected' : ''}>EUR €</option></select>
        <input id="manual-price-${id}" type="number" min="0" step="any" placeholder="Enter price" value="${d ? d.price : ''}" aria-label="Manual price for ${escHtml(w.name)}" style="min-width:0;width:100%;" />
        <button class="btn btn-primary btn-sm" onclick="saveManualPrice(${safeSym})">Save</button>
      </div>
    </div>`;
  }).join('') || '<p class="text-muted">No symbols in this view.</p>';
}

// ─── Watchlist add / remove ───────────────────────────────────────
function addWatchTicker() {
  const input = document.getElementById('watchTicker');
  if (!input) return;
  const sym = input.value.trim().toUpperCase();
  if (!/^[A-Z0-9.^=_-]{1,24}$/.test(sym)) { toast('Enter a valid ticker (1–24 letters, numbers or . ^ = _ -).'); return; }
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
  if (S.watchlist.some(w => (typeof w === 'string' ? w : w?.sym) === sym)) return;
  const meta = WATCHED_SYMBOLS.find(w => w.sym === sym);
  S.watchlist.push(meta || { sym, name: sym, type: 'stock', currency: '$' });
  save();
  toast(`${sym} added to watchlist`);
  renderPriceGrid();
}

function removeFromWatchlist(sym) {
  S.watchlist = (Array.isArray(S.watchlist) ? S.watchlist : []).filter(w => (typeof w === 'string' ? w : w?.sym) !== sym);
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
  // Portfolio value includes uninvested cash held in linked investment accounts.
  // Performance remains based on holdings only, so deposits are not mistaken for gains.
  const cash = investmentAccountRecords().reduce((sum, account) => sum + investmentAccountCash(account), 0);
  const portfolioValue = current + cash;
  const pl = current - invested;
  const ret = pct(current, invested);
  const el = document.getElementById('investmentStats');
  if (!el) return;
  const sym = displayCcySymbol();
  el.className = 'investment-stat-row';
  el.innerHTML = `
    <div class="stat-card sc-accent"><div class="stat-label">Current holdings cost basis</div><div class="stat-val val">${sym}${fmt2(toDisplayCcy(invested))}</div></div>
    <div class="stat-card sc-green"><div class="stat-label">Portfolio value</div><div class="stat-val ${cls(portfolioValue)} val">${sym}${fmt2(toDisplayCcy(portfolioValue))}</div><div class="stat-sub">Includes ${sym}${fmt2(toDisplayCcy(cash))} uninvested account cash</div></div>
    <div class="stat-card sc-amber"><div class="stat-label">Holdings P&amp;L</div><div class="stat-val ${cls(pl)} val">${pl >= 0 ? '+' : ''}${sym}${fmt2(toDisplayCcy(Math.abs(pl)))}</div><div class="stat-sub">${fmtP(ret)} · holdings only</div></div>
  `;
}
function renderOtherStats() {
  const { invested, current } = computeWithLive(S.holdings.filter(h => !['stock','stocks','isa','etf','crypto'].includes(String(h?.type || '').toLowerCase())));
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
  const { invested, current } = computeWithLive(S.holdings.filter(h => ['stock', 'stocks', 'isa', 'etf'].includes(String(h?.type || '').toLowerCase())));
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
function _addTx({ txtype, date, desc, amount, pnl, notes, source, sourceId, accountId, contributionBucket, feeAmount, fxFeeAmount, shares, buyPrice, originalCurrency, originalUnitPrice, originalAmount, fxRateToGBP }) {
  if (!Array.isArray(S.transactions)) S.transactions = [];
  let id = Date.now();
  while (S.transactions.some(tx => String(tx?.id) === String(id))) id += 1;
  const transaction = { id, txtype, date, desc, amount, pnl: pnl || 0, notes: notes || '' };
  if (Number.isFinite(Number(shares)) && Number(shares) > 0) transaction.shares = Number(shares);
  if (Number.isFinite(Number(buyPrice)) && Number(buyPrice) > 0) transaction.buyPrice = Number(buyPrice);
  if (originalCurrency) transaction.originalCurrency = String(originalCurrency).toUpperCase();
  if (Number.isFinite(Number(originalUnitPrice)) && Number(originalUnitPrice) > 0) transaction.originalUnitPrice = Number(originalUnitPrice);
  if (Number.isFinite(Number(originalAmount)) && Number(originalAmount) > 0) transaction.originalAmount = Number(originalAmount);
  if (Number.isFinite(Number(fxRateToGBP)) && Number(fxRateToGBP) > 0) transaction.fxRateToGBP = Number(fxRateToGBP);
  if (Number(feeAmount) > 0) transaction.feeAmount = Number(feeAmount);
  if (Number(fxFeeAmount) > 0) transaction.fxFeeAmount = Number(fxFeeAmount);
  if (source) transaction.source = source;
  if (sourceId != null) transaction.sourceId = sourceId;
  if (accountId != null) transaction.accountId = accountId;
  if (contributionBucket) transaction.contributionBucket = contributionBucket;
  S.transactions.unshift(transaction);
}

function renderInvestmentAccountOptions(containerId, selectedIds, defaultToSingle) {
  const options = document.getElementById(containerId);
  if (!options) return;
  const accounts = investmentAccountRecords();
  const selected = new Set((Array.isArray(selectedIds) ? selectedIds : []).map(String));
  if (defaultToSingle && accounts.length === 1 && !selected.size) selected.add(String(accounts[0].id));
  options.innerHTML = accounts.length ? accounts.map(account =>
    '<label class="investment-account-option"><input type="checkbox" name="linkedInvestmentAccounts[]" onchange="selectSingleInvestmentAccount(this)" value="' + escHtml(String(account.id)) + '"' + (selected.has(String(account.id)) ? ' checked' : '') + '><span>' + escHtml(account.name || 'Investment account') + ' · ' + escHtml(account.provider || account.type) + '</span></label>'
  ).join('') : '<p class="field-hint">No investment accounts yet. Add one on Accounts & ISAs.</p>';
}

function defaultInvestmentAccountIdsForHolding(type, selectedIds) {
  const selected = (Array.isArray(selectedIds) ? selectedIds : []).map(String).filter(Boolean);
  if (selected.length || !['stock', 'stocks', 'isa', 'etf'].includes(String(type || '').toLowerCase())) return selected.slice(0, 1);
  const accounts = investmentAccountRecords();
  return accounts.length === 1 ? [String(accounts[0].id)] : [];
}

function openAddHoldingModal(initialType = 'other') {
  const typeSelect = document.getElementById('qhType');
  if (typeSelect) typeSelect.value = initialType;
  if (typeof updateQuickHoldingFields === 'function') updateQuickHoldingFields();
  const addedDate = document.getElementById('qhBuyDate');
  if (addedDate) addedDate.value = new Date().toISOString().slice(0, 10);
  renderInvestmentAccountOptions('qhAccountOptions', [], ['stocks', 'isa', 'etf'].includes(initialType));
  return openModal('addHoldingModal');
}

function updateMainHoldingFields() {
  const addedDate = document.getElementById('hBuyDate');
  if (addedDate && !addedDate.value) addedDate.value = new Date().toISOString().slice(0, 10);
  const type = document.getElementById('hType')?.value || 'stocks';
  const accountOptions = document.getElementById('hAccountOptions');
  if (accountOptions) {
    const selectedIds = [...accountOptions.querySelectorAll('input[type="checkbox"]:checked')].map(input => String(input.value));
    renderInvestmentAccountOptions('hAccountOptions', selectedIds, ['stocks', 'isa', 'etf'].includes(type));
  }
  const marketAsset = ['stocks', 'isa', 'etf', 'crypto'].includes(type);
  const wrapperAsset = ['isa', 'pension'].includes(type);
  [['hTickerField', marketAsset], ['hBuyPriceField', marketAsset], ['hSharesField', marketAsset], ['hWrapperField', wrapperAsset], ['hCategoryField', ['property', 'other'].includes(type)], ['hInterestField', type === 'cash']]
    .forEach(([id, visible]) => document.getElementById(id)?.classList.toggle('hidden', !visible));
}

function updateQuickHoldingFields() {
  const type = document.getElementById('qhType')?.value || 'other';
  const accountOptions = document.getElementById('qhAccountOptions');
  if (accountOptions) {
    const selectedIds = [...accountOptions.querySelectorAll('input[type="checkbox"]:checked')].map(input => String(input.value));
    renderInvestmentAccountOptions('qhAccountOptions', selectedIds, ['stocks', 'isa', 'etf'].includes(type));
  }
  const show = (id, visible) => { const el = document.getElementById(id); if (el) el.classList.toggle('hidden', !visible); };
  const marketAsset = ['stocks', 'isa', 'etf', 'crypto'].includes(type);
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
  renderInvestmentCharts();
  if (typeof renderInvestmentHistory === 'function') renderInvestmentHistory();
  if (typeof renderInvestmentAccountsPanel === 'function') renderInvestmentAccountsPanel();
  renderOverview();
  renderOverviewCharts();
  renderClosed();
  renderDividends();
}

function isValidInvestmentDate(value, optional = false) {
  if (!value && optional) return true;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function syncInvestmentPurchaseTransaction(holding, previous) {
  if (!Array.isArray(S.transactions) || !holding || !previous) return false;
  const linkedPurchases = S.transactions.filter(tx =>
    tx && String(tx.sourceId) === String(holding.id) &&
    tx.source === 'investment' &&
    ['buy', 'opening'].includes(String(tx.txtype || '').toLowerCase())
  );
  const linkedSales = S.transactions.some(tx =>
    tx && String(tx.sourceId) === String(holding.id) &&
    tx.source === 'investment' &&
    String(tx.txtype || '').toLowerCase() === 'sell'
  );
  // Editing an aggregate holding must never overwrite one of several real
  // purchases, or rewrite a purchase after sales have already been recorded.
  if (linkedPurchases.length !== 1 || linkedSales) return false;
  const transaction = linkedPurchases[0];
  transaction.date = holding.buyDate || transaction.date;
  transaction.desc = 'Bought ' + holding.name + (holding.ticker ? ' (' + holding.ticker + ')' : '');
  transaction.amount = Number(holding.invested) || 0;
  const shares = Number(holding.shares);
  const buyPrice = Number(holding.buyPrice);
  if (Number.isFinite(shares) && shares > 0) transaction.shares = shares;
  if (Number.isFinite(buyPrice) && buyPrice > 0) transaction.buyPrice = buyPrice;
  return true;
}

function isValidMarketEntry(ticker, buyPrice, units) {
  const symbol = String(ticker || '').trim();
  if (symbol && !/^[A-Z0-9.^=_-]{1,24}$/.test(symbol)) return false;
  const priceText = String(buyPrice ?? '').trim();
  if (priceText) {
    const price = parseMoney(priceText);
    if (!Number.isFinite(price) || price <= 0) return false;
  }
  const unitsText = String(units ?? '').trim();
  if (unitsText) {
    const quantity = Number(unitsText);
    if (!Number.isFinite(quantity) || quantity <= 0) return false;
  }
  return true;
}

function getLinkedAccountNames(accountIds) {
  const accounts = Array.isArray(S.accounts) ? S.accounts : [];
  return (Array.isArray(accountIds) ? accountIds : [])
    .map(id => accounts.find(account => String(account.id) === String(id))?.name)
    .filter(name => name !== undefined && name !== null && String(name).trim() !== '')
    .map(name => String(name));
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
  if (['stocks', 'isa', 'etf', 'crypto'].includes(type) && !isValidMarketEntry(ticker, '', units)) { toast('Enter a valid ticker and a positive number of units.'); return false; }
  if (type === 'cash' && (!Number.isFinite(interestRate) || interestRate < 0 || interestRate > 100)) { toast('Enter a valid interest rate between 0 and 100%.'); return false; }
  const invested = Number.isNaN(investedParsed) ? currentParsed : investedParsed;
  const current = Number.isNaN(currentParsed) ? invested : currentParsed;
  const selectedAccountIds = [...document.querySelectorAll('#qhAccountOptions input[type="checkbox"]:checked')].map(input => String(input.value)).filter(Boolean);
  const linkedAccountIds = defaultInvestmentAccountIdsForHolding(type, selectedAccountIds);
  if (linkedAccountIds.length > 1) { toast('A holding can belong to one investment account only.'); return false; }
  ensureInvestmentAccountCashBalances();
  const linkedAccountNames = getLinkedAccountNames(linkedAccountIds);
  const holding = { id: nextHoldingId(), name, ticker: ['stocks','etf','crypto'].includes(type) ? ticker : '', type, invested, current, buyDate, linkedAccountIds, notes: '', thesis: '', ...(units ? { shares: units } : {}), ...(wrapper ? { wrapper } : {}), ...(category ? { category } : {}), ...(type === 'cash' ? { interestRate } : {}) };
  S.holdings.push(holding);
  if (linkedAccountIds.length) applyInvestmentCashMovement(linkedAccountIds[0], -invested);
  _addTx({ txtype: linkedAccountIds.length ? 'opening' : 'buy', date: buyDate, desc: (linkedAccountIds.length ? 'Opening holding · ' : 'Added ') + name + (ticker ? ' (' + ticker + ')' : ''), amount: invested, ...(Number(units) > 0 ? { shares: Number(units), buyPrice: invested / Number(units) } : {}), pnl: 0, notes: linkedAccountNames.length ? 'Existing holding linked to: ' + linkedAccountNames.join(', ') : '', source: 'investment', sourceId: holding.id, ...(linkedAccountIds.length ? { accountId: linkedAccountIds[0] } : {}) });
  if (typeof consolidateDuplicateMarketHoldings === 'function') consolidateDuplicateMarketHoldings();
  save();
  closeModal('addHoldingModal');
  ['qhName', 'qhTicker', 'qhInvested', 'qhCurrent', 'qhUnits'].forEach(id => { const input = field(id); if (input) input.value = ''; });
  document.querySelectorAll('#qhAccountOptions input[type="checkbox"]').forEach(input => { input.checked = false; });
  const qhType = document.getElementById('qhType'); if (qhType) qhType.value = 'other';
  ['qhWrapper','qhCategory','qhInterest'].forEach(id => { const input = field(id); if (input) input.value = ''; });
  if (typeof updateQuickHoldingFields === 'function') updateQuickHoldingFields();
  if (typeof updateMainHoldingFields === 'function') updateMainHoldingFields();
  refreshInvestmentViews();
  toast('Added ' + name);
  return true;
}
function addSharesToHolding(holdingId) {
  const holding = (S.holdings || []).find(item => String(item.id) === String(holdingId));
  if (!holding || !['stocks', 'etf', 'crypto', 'isa'].includes(holding.type)) { toast('This holding cannot accept additional shares.'); return false; }
  const quantity = Number(window.prompt(`How many additional units of ${holding.name}?`, '1'));
  if (!Number.isFinite(quantity) || quantity <= 0) { if (quantity !== 0 && quantity !== null) toast('Enter a positive unit quantity.'); return false; }
  const unitPrice = Number(window.prompt('Purchase price per share/unit in its original currency', ''));
  if (!Number.isFinite(unitPrice) || unitPrice <= 0) { toast('Enter a valid purchase price greater than zero.'); return false; }
  const currency = String(window.prompt('Purchase currency (GBP, USD or EUR)', 'GBP') || '').trim().toUpperCase();
  if (!['GBP', 'USD', 'EUR'].includes(currency)) { toast('Use GBP, USD or EUR for the purchase currency.'); return false; }
  const fxRate = currency === 'GBP' ? 1 : Number(window.prompt(`GBP received for 1 ${currency} (the actual broker exchange rate)`, ''));
  if (!Number.isFinite(fxRate) || fxRate <= 0) { toast('Enter a valid positive GBP exchange rate.'); return false; }
  const dealingFeeRaw = window.prompt('Broker / dealing fee in GBP (£), or 0 if none', '0');
  if (dealingFeeRaw === null) return false;
  const fxFeeRaw = window.prompt('FX conversion fee in GBP (£), or 0 if none', '0');
  if (fxFeeRaw === null) return false;
  const dealingFee = String(dealingFeeRaw).trim() ? parseMoney(dealingFeeRaw) : 0;
  const fxFee = String(fxFeeRaw).trim() ? parseMoney(fxFeeRaw) : 0;
  if (!Number.isFinite(dealingFee) || dealingFee < 0 || !Number.isFinite(fxFee) || fxFee < 0) { toast('Enter non-negative, valid GBP fees.'); return false; }
  const date = String(window.prompt('Transaction date (YYYY-MM-DD)', new Date().toISOString().slice(0, 10)) || '').trim();
  if (!isValidInvestmentDate(date)) { toast('Enter a valid transaction date in YYYY-MM-DD format.'); return false; }
  const oldUnits = Number(holding.shares) || 0, oldInvested = Number(holding.invested) || 0;
  const purchaseValue = quantity * unitPrice;
  const purchaseValueGBP = purchaseValue * fxRate;
  const addedCost = purchaseValueGBP + dealingFee + fxFee, newUnits = oldUnits + quantity;
  ensureInvestmentAccountCashBalances();
  const linkedAccountId = Array.isArray(holding.linkedAccountIds) ? holding.linkedAccountIds[0] : null;
  const linkedAccount = linkedAccountId ? investmentAccountRecords().find(account => String(account.id) === String(linkedAccountId)) : null;
  if (linkedAccount && addedCost > investmentAccountCash(linkedAccount)) { toast('Not enough cash in the linked account for this purchase.'); return false; }
  holding.shares = String(newUnits);
  holding.invested = oldInvested + addedCost;
  holding.buyPrice = String(holding.invested / newUnits);
  const quote = getLivePrice(holding.ticker);
  holding.current = quote ? marketPriceInGBP(quote) * newUnits : Math.max(0, Number(holding.current) || 0) + purchaseValueGBP;
  const priorDates = (Array.isArray(S.transactions) ? S.transactions : []).filter(tx =>
    tx && String(tx.sourceId) === String(holding.id) && ['buy', 'opening'].includes(String(tx.txtype || '').toLowerCase()) && isValidInvestmentDate(String(tx.date || ''))
  ).map(tx => tx.date);
  holding.buyDate = [...priorDates, date].sort()[0] || date;
  if (linkedAccount) applyInvestmentCashMovement(linkedAccount.id, -addedCost);
  _addTx({ txtype: 'buy', date, desc: `Added ${quantity} units to ${holding.name}${holding.ticker ? ' (' + holding.ticker + ')' : ''}`, amount: addedCost, shares: quantity, buyPrice: unitPrice, pnl: 0, feeAmount: dealingFee, fxFeeAmount: fxFee, originalCurrency: currency, originalUnitPrice: unitPrice, originalAmount: purchaseValue, fxRateToGBP: fxRate, notes: `Purchase: ${currency} ${purchaseValue.toFixed(2)} · FX: ${fxRate} GBP per ${currency} · dealing fee: ${fmt(dealingFee)} · FX fee: ${fmt(fxFee)}`, source: 'investment', sourceId: holding.id, ...(linkedAccount ? { accountId: linkedAccount.id } : {}) });
  save(); refreshInvestmentViews(); toast(`Added ${quantity} units to ${holding.name}`); return true;
}
function addHolding() {
  if (!Array.isArray(S.holdings)) S.holdings = [];
  const field = id => document.getElementById(id);
  const name = (field('hName')?.value || '').trim();
  const type = field('hType')?.value || 'stocks';
  const marketAsset = ['stocks', 'isa', 'etf', 'crypto'].includes(type);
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
  if (!isValidInvestmentDate(buyDate)) { toast('Enter a valid purchase date.'); field('hBuyDate')?.focus(); return false; }
  if (!Number.isFinite(invested) || invested < 0) { toast('Enter a valid amount invested (zero is allowed).'); field('hInvested')?.focus(); return false; }
  if ((currentRaw.trim() && !Number.isFinite(currentParsed)) || (!Number.isNaN(currentParsed) && currentParsed < 0)) { toast('Enter a valid current value.'); field('hCurrent')?.focus(); return false; }
  if (marketAsset && !isValidMarketEntry(ticker, buyPrice, shares)) { toast('Enter a valid ticker, positive buy price and positive share/unit quantity.'); return false; }
  if (type === 'cash' && (!Number.isFinite(interestRate) || interestRate < 0 || interestRate > 100)) { toast('Enter a valid interest rate between 0 and 100%.'); return false; }
  const current = Number.isNaN(currentParsed) ? invested : currentParsed;
  const selectedAccountIds = [...document.querySelectorAll('#hAccountOptions input[type="checkbox"]:checked')].map(input => String(input.value)).filter(Boolean);
  const linkedAccountIds = defaultInvestmentAccountIdsForHolding(type, selectedAccountIds);
  if (linkedAccountIds.length > 1) { toast('A holding can belong to one investment account only.'); return false; }
  ensureInvestmentAccountCashBalances();
  const holding = { id: nextHoldingId(), name, ticker, type, invested, current, buyPrice, shares, buyDate, wrapper, category, interestRate, notes, thesis, linkedAccountIds };
  S.holdings.push(holding);
  if (linkedAccountIds.length) applyInvestmentCashMovement(linkedAccountIds[0], -invested);
  _addTx({ txtype: linkedAccountIds.length ? 'opening' : 'buy', date: buyDate, desc: (linkedAccountIds.length ? 'Opening holding · ' : 'Bought ') + name + (ticker ? ' (' + ticker + ')' : ''), amount: invested, ...(Number(shares) > 0 ? { shares: Number(shares), buyPrice: Number(buyPrice), originalUnitPrice: Number(buyPrice), originalCurrency: 'GBP' } : {}), pnl: 0, notes, source: 'investment', sourceId: holding.id, ...(linkedAccountIds.length ? { accountId: linkedAccountIds[0] } : {}) });
  if (typeof consolidateDuplicateMarketHoldings === 'function') consolidateDuplicateMarketHoldings();
  save();
  ['hName', 'hTicker', 'hInvested', 'hCurrent', 'hBuyPrice', 'hShares', 'hBuyDate', 'hCategory', 'hInterest', 'hNotes', 'hThesis'].forEach(id => { const el = field(id); if (el) el.value = ''; });
  if (field('hType')) field('hType').value = 'stocks';
  document.querySelectorAll('#hAccountOptions input[type="checkbox"]').forEach(input => { input.checked = false; });
  if (field('hWrapper')) field('hWrapper').value = '';
  if (typeof updateMainHoldingFields === 'function') updateMainHoldingFields();
  refreshInvestmentViews();
  toast(`Added ${name}`);
  return true;
}

function addInlineHolding(kind) {
  if (!Array.isArray(S.holdings)) S.holdings = [];
  ensureInvestmentHoldingIds();
  const prefix = kind === 'crypto' ? 'cryptoInline' : 'stockInline';
  const field = suffix => document.getElementById(prefix + suffix);
  const name = (field('Name')?.value || '').trim();
  const ticker = (field('Ticker')?.value || '').trim().toUpperCase();
  const investedRaw = field('Invested')?.value || '';
  // Stock inline entries derive current value from live quotes; crypto retains its manual value field.
  const currentRaw = kind === 'stocks' ? '' : (field('Current')?.value || '');
  const investedParsed = investedRaw.trim() ? parseMoney(investedRaw) : NaN;
  const currentParsed = currentRaw.trim() ? parseMoney(currentRaw) : NaN;
  const shares = field('Shares')?.value || '';
  const buyDate = ['stocks', 'crypto'].includes(kind) ? (field('Date')?.value || new Date().toISOString().slice(0, 10)) : new Date().toISOString().slice(0, 10);
  if (!name) { toast(`Enter a ${kind === 'crypto' ? 'token' : 'stock'} name.`); field('Name')?.focus(); return false; }
  if ((investedRaw.trim() && !Number.isFinite(investedParsed)) || (currentRaw.trim() && !Number.isFinite(currentParsed))) { toast('Enter valid numbers for invested and current value.'); return false; }
  if (Number.isNaN(investedParsed) && Number.isNaN(currentParsed)) { toast('Enter either invested amount or current value.'); field('Invested')?.focus(); return false; }
  if ((!Number.isNaN(investedParsed) && investedParsed < 0) || (!Number.isNaN(currentParsed) && currentParsed < 0)) { toast('Investment values cannot be negative.'); return false; }
  if (!isValidMarketEntry(ticker, '', shares)) { toast('Enter a valid ticker and a positive number of units.'); return false; }
  if (!isValidInvestmentDate(buyDate)) { toast('Enter a valid transaction date.'); field('Date')?.focus(); return false; }
  const invested = Number.isNaN(investedParsed) ? currentParsed : investedParsed;
  const current = Number.isNaN(currentParsed) ? invested : currentParsed;
  const stockAccounts = kind === 'stocks' ? investmentAccountRecords() : [];
  const selectedAccountId = kind === 'stocks' ? (document.getElementById('stockInlineAccount')?.value || (stockAccounts.length === 1 ? String(stockAccounts[0].id) : '')) : '';
  const linkedAccountIds = defaultInvestmentAccountIdsForHolding(kind, selectedAccountId ? [selectedAccountId] : []);
  const wrapper = kind === 'stocks' ? 'GIA' : '';
  const key = kind === 'stocks' ? ticker : '';
  const existing = key ? S.holdings.find(item =>
    ['stock', 'stocks'].includes(String(item.type || '').toLowerCase()) && String(item.ticker || '').trim().toUpperCase() === key &&
    String((item.linkedAccountIds || [])[0] || '') === String(linkedAccountIds[0] || '') &&
    (linkedAccountIds.length > 0 || String(item.wrapper || '').toLowerCase() === wrapper.toLowerCase())
  ) : null;
  let holding;
  if (existing) {
    const oldUnits = Number(existing.shares) || 0, nextUnits = oldUnits + Number(shares);
    existing.shares = String(nextUnits);
    existing.invested = (Number(existing.invested) || 0) + invested;
    existing.current = (Number(existing.current) || 0) + current;
    existing.buyPrice = nextUnits > 0 ? existing.invested / nextUnits : 0;
    const dates = [existing.buyDate, buyDate].filter(value => isValidInvestmentDate(String(value || '')));
    if (dates.length) existing.buyDate = dates.sort()[0];
    holding = existing;
  } else {
    holding = { id: nextHoldingId(), name, ticker, type: kind, invested, current, shares, buyPrice: Number(shares) > 0 ? invested / Number(shares) : 0, buyDate, wrapper, notes: '', thesis: '', linkedAccountIds };
    S.holdings.push(holding);
  }
  if (linkedAccountIds.length) applyInvestmentCashMovement(linkedAccountIds[0], -invested);
  _addTx({ txtype: linkedAccountIds.length ? 'opening' : 'buy', date: buyDate, desc: `Bought ${name}${ticker ? ' (' + ticker + ')' : ''}`, amount: invested, shares: Number(shares), buyPrice: Number(shares) > 0 ? invested / Number(shares) : null, pnl: 0, notes: '', source: 'investment', sourceId: holding.id, ...(linkedAccountIds.length ? { accountId: linkedAccountIds[0] } : {}) });
  ['Name', 'Ticker', 'Invested', ...(kind === 'crypto' ? ['Current'] : []), 'Shares', 'Date'].forEach(suffix => { const el = field(suffix); if (el) el.value = ''; });
  save();
  refreshInvestmentViews();
  toast(existing ? `Added to ${name}` : `Added ${name}`);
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
  recordInvestmentPortfolioSnapshot();
  save(); renderHoldings(); renderOverview(); renderStocksHoldings(); renderCryptoHoldings(); renderOverviewCharts(); renderPortfolioSnapshot(); renderInvestmentCharts(); renderInvestmentAccountsPanel(); renderHeatmap(); toast('Holding deleted');
}

function deleteClosedHolding(i) {
  if (!Array.isArray(S.closedHoldings) || !Number.isInteger(i) || i < 0 || i >= S.closedHoldings.length) return;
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

function updateEditHoldingAverageCost(force = false) {
  const invested = parseMoney(document.getElementById('em-invested')?.value || '');
  const units = Number(document.getElementById('em-shares')?.value || 0);
  const price = document.getElementById('em-buyprice');
  if (!price || (!force && price.dataset.autoCalculated !== 'true')) return;
  const calculated = Number.isFinite(invested) && invested >= 0 && Number.isFinite(units) && units > 0
    ? invested / units
    : null;
  price.value = calculated != null
    ? calculated.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 6 })
    : '';
  price.dataset.autoCalculated = 'true';
}

function updateEditHoldingFields() {
  const type = document.getElementById('em-type')?.value || 'other';
  const show = (selector, visible) => document.querySelectorAll(selector).forEach(el => el.classList.toggle('hidden', !visible));
  const marketAsset = ['stocks', 'isa', 'etf', 'crypto'].includes(type);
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
    <div class="ff"><label for="em-name">Name</label><input type="text" id="em-name" value="${escHtml(h.name)}" required /></div>
    <div class="ff em-ticker-field"><label for="em-ticker">Ticker / symbol</label><input type="text" id="em-ticker" value="${escHtml(h.ticker || '')}" style="text-transform:uppercase;" /></div>
    <div class="ff"><label for="em-type">Type</label>
      <select id="em-type" onchange="updateEditHoldingFields()">
        ${[['stocks','Stocks'],['isa','ISA / ETF'],['etf','ETF'],['crypto','Crypto'],['cash','Cash investment'],['pension','Pension'],['property','Property'],['other','Other']].map(([value,label]) => `<option value="${value}"${h.type === value ? ' selected' : ''}>${label}</option>`).join('')}
      </select>
    </div>
    <div class="ff em-units-field"><label for="em-shares">Units / shares</label><input type="number" id="em-shares" value="${escHtml(h.shares || '')}" min="0" step="any" oninput="updateEditHoldingAverageCost()" /></div>
    <div class="ff money-field"><label for="em-invested">Invested (£)</label><input type="text" id="em-invested" value="${Number(h.invested || 0).toLocaleString('en-GB')}" oninput="formatMoney(this); updateEditHoldingAverageCost();" /><span class="currency">£</span></div>
    <div class="ff money-field em-buyprice-field"><label for="em-buyprice">Average cost per share / unit (£)</label><input type="text" id="em-buyprice" value="${h.buyPrice ? parseFloat(h.buyPrice).toLocaleString('en-GB') : ''}" placeholder="Auto-calculate if blank" aria-describedby="em-buyprice-hint" oninput="this.dataset.autoCalculated='false';" /><span class="currency">£</span><small id="em-buyprice-hint" class="field-hint">Optional. Leave blank to calculate from invested amount ÷ units / shares.</small></div>
    <div class="ff"><label for="em-buydate">Added date</label><input type="date" id="em-buydate" value="${escHtml(h.buyDate || '')}" /></div>
    <div class="ff em-wrapper-field"><label for="em-wrapper">Wrapper</label>
      <select id="em-wrapper">${['', 'ISA', 'SIPP', 'GIA', 'LISA'].map(w => `<option value="${w}"${h.wrapper === w ? ' selected' : ''}>${w || 'None'}</option>`).join('')}</select>
    </div>
    <div class="ff em-category-field"><label for="em-category">Asset category</label><select id="em-category"><option value="">Choose category</option>${['Property','Vehicle','Art','Collectible','Business','Other'].map(v => `<option value="${v}"${(h.category || (h.type === 'property' ? 'Property' : '')) === v ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="ff em-interest-field"><label for="em-interest">Interest rate (%)</label><input type="number" id="em-interest" min="0" step="0.01" value="${h.interestRate || ''}" /></div>
    <div class="ff full-col"><label for="em-notes">Notes</label><textarea id="em-notes">${escHtml(h.notes || '')}</textarea></div>
    <details class="ff full-col investment-account-disclosure"><summary>Linked account <span class="field-hint">Optional · expand to link an account</span></summary><div id="em-account-options" class="investment-account-options">${investmentAccountRecords().map(account => `<label class="investment-account-option"><input type="checkbox" name="linkedInvestmentAccounts[]" onchange="selectSingleInvestmentAccount(this)" value="${escHtml(account.id || '')}" ${(h.linkedAccountIds || []).includes(String(account.id || '')) ? 'checked' : ''}><span>${escHtml(account.name)} · ${escHtml(account.provider || account.type)}</span></label>`).join('')}</div></details>
    <div class="ff full-col"><label for="em-thesis">Investment thesis</label><textarea id="em-thesis" placeholder="Why do you hold this? Target price, catalyst…">${escHtml(h.thesis || '')}</textarea></div>
  `;
  ['editSellPrice', 'editSellDate', 'editSellTotal', 'editSellQuantity'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  openModal('editModal');
  updateEditHoldingFields();
  const averageCostInput = document.getElementById('em-buyprice');
  if (averageCostInput) averageCostInput.dataset.autoCalculated = averageCostInput.value.trim() ? 'false' : 'true';
  updateEditHoldingAverageCost(true);
}

function saveEditHolding() {
  const h = _findHoldingById(editingId);
  if (!h) { toast('This holding could not be found. Close the editor and try again.'); return; }
  const previous = { name: h.name, ticker: h.ticker || '', invested: h.invested, current: h.current, buyDate: h.buyDate || '', linkedAccountIds: [...(h.linkedAccountIds || [])] };
  const name = document.getElementById('em-name')?.value.trim();
  const invested = parseMoney(document.getElementById('em-invested')?.value || '');
  if (!name) { toast('Enter a holding name.'); document.getElementById('em-name')?.focus(); return; }
  if (!Number.isFinite(invested) || invested < 0) { toast('Enter a valid non-negative invested amount.'); return; }
  const nextBuyDate = document.getElementById('em-buydate')?.value || '';
  if (!isValidInvestmentDate(nextBuyDate, true)) { toast('Enter a valid purchase date.'); document.getElementById('em-buydate')?.focus(); return; }
  const nextType = document.getElementById('em-type').value;
  const marketEntry = ['stocks', 'isa', 'etf', 'crypto'].includes(nextType);
  const nextTicker = marketEntry ? (document.getElementById('em-ticker')?.value || '').trim().toUpperCase() : '';
  const buyPriceInput = document.getElementById('em-buyprice');
  const enteredBuyPrice = buyPriceInput?.value.trim() || '';
  const nextShares = marketEntry ? document.getElementById('em-shares')?.value || '' : '';
  const units = Number(nextShares);
  const calculatedBuyPrice = units > 0 && invested >= 0 ? invested / units : 0;
  const nextBuyPrice = marketEntry
    ? (enteredBuyPrice ? String(parseMoney(enteredBuyPrice)) : (calculatedBuyPrice > 0 ? String(calculatedBuyPrice) : ''))
    : '';
  const nextInterestRate = nextType === 'cash' ? Number(document.getElementById('em-interest')?.value || 0) : 0;
  if (marketEntry && (!nextTicker || !Number.isFinite(units) || units <= 0 || !Number.isFinite(Number(nextBuyPrice)) || Number(nextBuyPrice) <= 0)) {
    toast('Enter a valid ticker and positive share/unit quantity. Add a cost per share or leave it blank to calculate automatically.');
    return;
  }
  if (nextType === 'cash' && (!Number.isFinite(nextInterestRate) || nextInterestRate < 0 || nextInterestRate > 100)) { toast('Enter a valid interest rate between 0 and 100%.'); return; }
  h.name = name;
  h.type = nextType;
  const marketAsset = marketEntry;
  h.ticker = nextTicker;
  h.invested = invested;
  // Current market value is maintained by live pricing / the existing holding record,
  // not manually edited in this form.
  h.buyPrice = nextBuyPrice;
  h.shares = nextShares;
  h.buyDate = nextBuyDate;
  h.wrapper = ['isa', 'pension'].includes(h.type) ? (document.getElementById('em-wrapper')?.value || '') : '';
  h.category = ['property', 'other'].includes(h.type) ? (document.getElementById('em-category')?.value || '') : '';
  h.interestRate = nextInterestRate;
  h.notes = document.getElementById('em-notes').value;
  h.thesis = (document.getElementById('em-thesis') || {}).value || '';
  const nextLinkedIds = [...document.querySelectorAll('#em-account-options input[type="checkbox"]')].filter(input => input.checked).map(input => String(input.value)).filter(Boolean);
  if (nextLinkedIds.length > 1) { toast('A holding can belong to one investment account only.'); return; }
  ensureInvestmentAccountCashBalances();
  const oldAccountId = previous.linkedAccountIds[0], nextAccountId = nextLinkedIds[0];
  if (oldAccountId !== nextAccountId) {
    if (oldAccountId) applyInvestmentCashMovement(oldAccountId, Math.max(0, Number(previous.current) || 0));
    if (nextAccountId) applyInvestmentCashMovement(nextAccountId, -investmentHoldingValue(h));
  }
  h.linkedAccountIds = nextLinkedIds;
  syncInvestmentPurchaseTransaction(h, previous);
  save(); closeModal('editModal'); renderHoldings(); renderStocksHoldings(); renderCryptoHoldings(); renderOverview(); renderOverviewCharts(); renderPortfolioSnapshot(); renderHeatmap(); toast('Saved');
}

function sellHolding() {
  const h = _findHoldingById(editingId);
  if (!h) return;
  const totalUnits = Number(h.shares) || 0;
  const quantityRaw = document.getElementById('editSellQuantity')?.value ?? '';
  const quantity = totalUnits > 0 ? (String(quantityRaw).trim() ? Number(quantityRaw) : totalUnits) : 1;
  if (!Number.isFinite(quantity) || quantity <= 0 || (totalUnits > 0 && quantity > totalUnits + 1e-9) || (totalUnits <= 0 && quantity !== 1)) { toast('Enter a valid sale quantity no greater than the units held.'); return; }
  const sellPriceRaw = document.getElementById('editSellPrice')?.value || '';
  const sellPrice = sellPriceRaw.trim() ? parseMoney(sellPriceRaw) : '';
  const sellDate = document.getElementById('editSellDate')?.value || new Date().toISOString().split('T')[0];
  if (!isValidInvestmentDate(sellDate)) { toast('Enter a valid sale date.'); return; }
  if (sellPriceRaw.trim() && (!Number.isFinite(sellPrice) || sellPrice < 0)) { toast('Enter a valid non-negative sell price per unit.'); return; }
  const fraction = totalUnits > 0 ? quantity / totalUnits : 1;
  const oldInvested = Math.max(0, Number(h.invested) || 0);
  const disposedCost = oldInvested * fraction;
  const currentValue = Math.max(0, Number(h.current) || 0);
  const estimatedProceeds = currentValue * fraction;
  const totalRaw = document.getElementById('editSellTotal')?.value ?? '';
  const proceeds = String(totalRaw).trim() === '' ? estimatedProceeds : parseMoney(totalRaw);
  if (!Number.isFinite(proceeds) || proceeds < 0) { toast('Enter a valid sale total of £0 or more.'); return; }
  const realised = proceeds - disposedCost;
  const accountId = Array.isArray(h.linkedAccountIds) ? h.linkedAccountIds[0] : null;
  const sold = { ...h, shares: totalUnits > 0 ? String(quantity) : h.shares, invested: disposedCost, current: proceeds, sellPrice, sellDate, soldFor: proceeds, saleQuantity: quantity, remainingSharesAfterSale: Math.max(0, totalUnits - quantity) };
  _addTx({ txtype:'sell', date:sellDate, desc:'Sold ' + quantity + ' ' + h.name + (h.ticker ? ' (' + h.ticker + ')' : ''), amount:proceeds, shares:quantity, buyPrice:quantity > 0 ? disposedCost / quantity : null, pnl:realised, notes:'Units: ' + quantity + ' · Cost basis: ' + fmt(disposedCost) + ' · Proceeds: ' + fmt(proceeds), source:'investment', sourceId:h.id, ...(accountId ? {accountId} : {}) });
  sold.saleTransactionId = S.transactions?.[0]?.id ?? null;
  S.closedHoldings.push(sold);
  if (accountId) applyInvestmentCashMovement(accountId, proceeds);
  const remaining = Math.max(0, totalUnits - quantity);
  if (totalUnits > 0 && remaining > 1e-9) { h.shares = String(remaining); h.invested = Math.max(0, oldInvested - disposedCost); h.current = Math.max(0, currentValue - currentValue * fraction); h.buyPrice = String(h.invested / remaining); }
  else S.holdings = S.holdings.filter(item => !_holdingIdMatches(item, editingId));
  save(); closeModal('editModal'); renderHoldings(); renderStocksHoldings(); renderCryptoHoldings(); renderClosed(); renderOverview(); renderOverviewCharts(); renderPortfolioSnapshot(); renderHeatmap(); renderInvestmentHistory();
  toast('Sold ' + quantity + ' ' + h.name + ' · Realised P&L: ' + fmtS(realised));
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
  populateDividendHoldingSelect();
  if (!S.dividends) S.dividends = [];
  if (!S.watchlist) S.watchlist = [];
  if (!S.closedHoldings) S.closedHoldings = [];
  const bdEl = document.getElementById('hBuyDate');
  if (bdEl && !bdEl.value) bdEl.value = new Date().toISOString().split('T')[0];
  // No FX provider or currency selector is configured; render stored GBP values.
  fetchAllLivePrices();
  startLiveRefresh();
}

function investmentAccountRecords() {
  const accounts = Array.isArray(S.accounts) ? S.accounts : [];
  return accounts.filter(account => account && account.id != null
    && String(account.type || '').toLowerCase() !== 'help-to-buy-isa'
    && (typeof isIsaType === 'function' && isIsaType(account.type)
      || ['investment', 'brokerage', 'trading', 'stocks'].includes(String(account.type || '').toLowerCase())));
}

function investmentHoldingValue(holding) {
  return Math.max(0, Number(typeof overviewHoldingCurrentValue === 'function'
    ? overviewHoldingCurrentValue(holding) : holding?.current) || 0);
}

function investmentAccountLinkedValue(accountId) {
  return (Array.isArray(S.holdings) ? S.holdings : []).reduce((sum, holding) => {
    const ids = Array.isArray(holding?.linkedAccountIds) ? holding.linkedAccountIds : [];
    return ids.some(id => String(id) === String(accountId)) ? sum + investmentHoldingValue(holding) : sum;
  }, 0);
}

// One-time migration: existing account.balance is the whole account value.
// Preserve it and derive opening cash after subtracting already-linked holdings.
function ensureInvestmentAccountCashBalances() {
  const accounts = investmentAccountRecords();
  const validIds = new Set(accounts.map(account => String(account.id)));
  (Array.isArray(S.holdings) ? S.holdings : []).forEach(holding => {
    const ids = [...new Set((Array.isArray(holding.linkedAccountIds) ? holding.linkedAccountIds : [])
      .map(String).filter(id => validIds.has(id)))];
    if (ids.length > 1) holding.linkedAccountIds = [ids[0]];
    else if (Array.isArray(holding.linkedAccountIds)) holding.linkedAccountIds = ids;
  });
  accounts.forEach(account => {
    if (!Object.prototype.hasOwnProperty.call(account, 'investmentCashBalance')) {
      account.investmentCashBalance = (Number(account.balance) || 0) - investmentAccountLinkedValue(account.id);
      account.investmentCashInitializedAt = new Date().toISOString();
    }

    // When no holdings or trade records remain, dated deposits and withdrawals
    // are the reliable cash source, not a stale wrapper balance from a deleted holding.
    const accountId = String(account.id);
    const linkedHoldings = (Array.isArray(S.holdings) ? S.holdings : []).filter(holding =>
      Array.isArray(holding?.linkedAccountIds) && holding.linkedAccountIds.some(id => String(id) === accountId));
    const accountTransactions = (Array.isArray(S.transactions) ? S.transactions : []).filter(tx =>
      tx && String(tx.accountId ?? (tx.source === 'investment-account' ? tx.sourceId : '')) === accountId);
    const cashTransactions = accountTransactions.filter(tx =>
      tx.source === 'investment-account' && ['deposit', 'withdrawal'].includes(String(tx.txtype || '').toLowerCase()));
    const hasTradeHistory = accountTransactions.some(tx =>
      ['buy', 'sell', 'opening'].includes(String(tx.txtype || '').toLowerCase()));
    if (!linkedHoldings.length && cashTransactions.length && !hasTradeHistory) {
      const ledgerCash = cashTransactions.reduce((total, tx) => {
        const amount = Math.max(0, Number(tx.amount) || 0);
        return total + (String(tx.txtype).toLowerCase() === 'deposit' ? amount : -amount);
      }, 0);
      if (Number.isFinite(ledgerCash) && ledgerCash >= 0) {
        account.investmentCashBalance = ledgerCash;
        account.balance = ledgerCash;
      }
    }
  });
}

function investmentAccountCash(account) {
  if (!account) return 0;
  ensureInvestmentAccountCashBalances();
  return Number(account.investmentCashBalance) || 0;
}

function investmentAccountTotalValue(account) {
  if (!account) return 0;
  return investmentAccountCash(account) + investmentAccountLinkedValue(account.id);
}

function captureInvestmentAccountSnapshot(account, transaction) {
  if (!account || !transaction) return;
  const cash = investmentAccountCash(account);
  const investments = investmentAccountLinkedValue(account.id);
  transaction.accountCashAfter = cash;
  transaction.accountInvestmentsAtRecord = investments;
  transaction.accountValueAtRecord = cash + investments;
  transaction.snapshotCapturedAt = new Date().toISOString();
}

function applyInvestmentCashMovement(accountId, amount) {
  ensureInvestmentAccountCashBalances();
  const account = investmentAccountRecords().find(item => String(item.id) === String(accountId));
  if (!account) return false;
  account.investmentCashBalance = (Number(account.investmentCashBalance) || 0) + Number(amount || 0);
  account.balance = investmentAccountTotalValue(account);
  account.lastUpdated = new Date().toISOString();
  return true;
}

function adjustInvestmentAccountSnapshotsForDeletedCashEntry(accountId, deletedTransaction, cashDelta) {
  if (!Array.isArray(S.transactions) || accountId == null) return;
  const deletedCapture = Date.parse(deletedTransaction?.snapshotCapturedAt || '');
  const deletedDate = String(deletedTransaction?.date || '');
  S.transactions.forEach(transaction => {
    if (!transaction || transaction === deletedTransaction
        || !['deposit', 'withdrawal'].includes(String(transaction.txtype || '').toLowerCase())
        || !['investment-account', 'investment'].includes(transaction.source)) return;
    const linkedAccountId = transaction.accountId ?? (transaction.source === 'investment-account' ? transaction.sourceId : null);
    if (String(linkedAccountId ?? '') !== String(accountId)) return;
    const laterCapture = Date.parse(transaction.snapshotCapturedAt || '');
    const isLater = Number.isFinite(deletedCapture) && Number.isFinite(laterCapture)
      ? laterCapture > deletedCapture
      : Boolean(deletedDate && String(transaction.date || '') > deletedDate);
    if (!isLater) return;
    if (transaction.accountCashAfter != null && Number.isFinite(Number(transaction.accountCashAfter))) {
      transaction.accountCashAfter = Number(transaction.accountCashAfter) + cashDelta;
    }
    if (transaction.accountValueAtRecord != null && Number.isFinite(Number(transaction.accountValueAtRecord))) {
      transaction.accountValueAtRecord = Number(transaction.accountValueAtRecord) + cashDelta;
    }
  });
}

function reverseInvestmentIsaContribution(account, transaction, amount) {
  if (!account || !transaction || String(transaction.txtype || '').toLowerCase() !== 'deposit'
      || typeof isIsaType !== 'function' || !isIsaType(account.type)) return false;
  const date = isValidInvestmentDate(transaction.date) ? new Date(transaction.date + 'T12:00:00') : new Date();
  const taxYear = typeof currentAccountTaxYear === 'function' ? currentAccountTaxYear(date) : '';
  const bucket = String(transaction.contributionBucket || '');
  if (bucket === 'lifetime') {
    account.lifetimeContrib = Math.max(0, (Number(account.lifetimeContrib) || 0) - amount);
    return true;
  }
  const history = account.contributionHistory && typeof account.contributionHistory === 'object'
    ? account.contributionHistory : null;
  if (history && Object.prototype.hasOwnProperty.call(history, taxYear)
      && String(account.contribTaxYear || '') !== taxYear) {
    history[taxYear] = Math.max(0, (Number(history[taxYear]) || 0) - amount);
    if (account.type === 'help-to-buy-isa') {
      account.lifetimeContrib = Math.max(0, (Number(account.lifetimeContrib) || 0) - amount);
    }
    return true;
  }
  if (!account.contribTaxYear || String(account.contribTaxYear) === taxYear) {
    account.contrib = Math.max(0, (Number(account.contrib) || 0) - amount);
    return true;
  }
  if (bucket === 'current' && account.type === 'help-to-buy-isa') {
    account.lifetimeContrib = Math.max(0, (Number(account.lifetimeContrib) || 0) - amount);
    return true;
  }
  return false;
}

function selectSingleInvestmentAccount(input) {
  if (!input?.checked) return;
  const group = input.closest('.investment-account-options');
  group?.querySelectorAll('input[type="checkbox"]').forEach(other => {
    if (other !== input) other.checked = false;
  });
}

function openInvestmentAccountSetup() {
  const accountsNav = document.querySelector('[data-page="accounts"]');
  if (typeof nav === 'function') nav('accounts', accountsNav);
  if (typeof toggleAccountsForm === 'function') toggleAccountsForm(true);
  const type = document.getElementById('accType');
  if (type) { type.value = 'stocks-isa'; if (typeof updateAccountContribVisibility === 'function') updateAccountContribVisibility(); }
  document.getElementById('accName')?.focus({ preventScroll: true });
}

function visibleInvestmentAccountRecords() {
  const hidden = new Set((Array.isArray(S.hiddenInvestmentAccountIds) ? S.hiddenInvestmentAccountIds : []).map(String));
  return investmentAccountRecords().filter(account => !hidden.has(String(account.id)));
}

function setInvestmentAccountVisibility(accountId, visible) {
  if (accountId == null) return false;
  if (!Array.isArray(S.hiddenInvestmentAccountIds)) S.hiddenInvestmentAccountIds = [];
  const id = String(accountId);
  S.hiddenInvestmentAccountIds = S.hiddenInvestmentAccountIds.map(String).filter(value => value !== id);
  if (!visible) S.hiddenInvestmentAccountIds.push(id);
  save();
  renderInvestmentAccountsPanel();
  toast(visible ? 'Account added to Investments' : 'Account hidden from Investments');
  return true;
}

function handleInvestmentAccountPickerChange(select) {
  const value = String(select?.value || '');
  if (select) select.value = '';
  if (value === '__create__') { openInvestmentAccountSetup(); return; }
  if (value) setInvestmentAccountVisibility(value, true);
}
function toggleInvestmentAccountsArea() {
  const page = document.getElementById('page-investments');
  const panel = document.getElementById('investmentAccountsPanel');
  const button = document.getElementById('investmentAccountsToggle');
  const toggleRow = button?.closest('.investment-account-toggle-row');
  const header = page?.querySelector(':scope > .page-header');
  if (!page || !panel || !button || !toggleRow) return;
  const opening = panel.hidden;
  panel.hidden = !opening;
  page.querySelectorAll(':scope > *').forEach(element => {
    if (element === header || element === toggleRow || element === panel) return;
    element.hidden = opening;
  });
  button.setAttribute('aria-expanded', String(opening));
  if (opening) panel.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
}

// Rebuild dated cash balances from the account's current cash and every recorded
// cash-affecting investment event. Stored accountCashAfter values are capture-time
// snapshots, so they are not reliable when users enter transactions out of date order.
function investmentAccountLedgerCashAfter(transactions, accountId, currentCash) {
  const events = [];
  (Array.isArray(transactions) ? transactions : []).forEach((tx, index) => {
    if (!tx || !/^\d{4}-\d{2}-\d{2}$/.test(String(tx.date || ''))) return;
    const source = String(tx.source || '');
    if (!['investment-account', 'investment', 'dividend'].includes(source)) return;
    const linkedId = tx.accountId ?? (source === 'investment-account' ? tx.sourceId : null);
    if (String(linkedId ?? '') !== String(accountId)) return;
    const type = String(tx.txtype || '').toLowerCase();
    const amount = Math.abs(Number(tx.amount) || 0);
    if (!amount) return;
    let delta = 0;
    if (type === 'deposit' || type === 'sell') delta = amount;
    else if (type === 'withdrawal' || type === 'buy' || type === 'opening') delta = -amount;
    else return;
    events.push({ tx, index, date: String(tx.date), delta });
  });
  const totalMovement = events.reduce((sum, event) => sum + event.delta, 0);
  // A deposit/withdrawal-only ledger defines the cash balance from zero.
  // Do not anchor historical rows to a stale account balance (for example,
  // one that still includes a deleted holding). Where trades exist, retain
  // the current-balance back-calculation so intervening buys and sells count.
  const hasTradeHistory = events.some(event =>
    ['buy', 'sell', 'opening'].includes(String(event.tx.txtype || '').toLowerCase()));
  let cash = hasTradeHistory ? (Number(currentCash) || 0) - totalMovement : 0;
  const byDate = new Map();
  events.forEach(event => {
    if (!byDate.has(event.date)) byDate.set(event.date, []);
    byDate.get(event.date).push(event);
  });
  const result = new Map();
  [...byDate.keys()].sort().forEach(date => {
    const dayEvents = byDate.get(date);
    cash += dayEvents.reduce((sum, event) => sum + event.delta, 0);
    // Transactions only store a calendar date, not a time. Show end-of-day cash
    // for every deposit/withdrawal on that date rather than inventing an order.
    dayEvents.forEach(event => {
      if (['deposit', 'withdrawal'].includes(String(event.tx.txtype || '').toLowerCase())) {
        result.set(event.tx, cash);
      }
    });
  });
  return result;
}

function renderInvestmentAccountLedger() {
  const body = document.getElementById('investmentAccountLedgerBody');
  if (!body) return;
  body.setAttribute?.('aria-busy', 'false');
  const transactions = (Array.isArray(S.transactions) ? S.transactions : []).filter(tx =>
    tx && ['deposit', 'withdrawal'].includes(String(tx.txtype || '').toLowerCase())
    && (tx.source === 'investment-account' || (tx.source === 'investment' && tx.accountId != null))
  );
  const netDeposits = transactions.reduce((total, tx) => {
    const amount = Math.abs(Number(tx.amount) || 0);
    return total + (String(tx.txtype).toLowerCase() === 'deposit' ? amount : -amount);
  }, 0);
  const netCard = document.getElementById('investmentNetDeposits');
  if (netCard) netCard.innerHTML = '<span class="snap-label">Net deposits</span><strong class="snap-val val">' + fmt(netDeposits) + '</strong><small class="snap-sub">Deposits minus withdrawals · excludes buys, sells and market movements</small>';
  const rows = transactions.slice().sort((a,b) => String(b.date || '').localeCompare(String(a.date || '')));
  const cashAfterByTransaction = new Map();
  const accountIds = [...new Set(rows.map(tx => String(tx.accountId ?? tx.sourceId ?? '')).filter(Boolean))];
  accountIds.forEach(accountId => {
    const account = (S.accounts || []).find(item => String(item.id) === accountId);
    if (!account) return;
    investmentAccountLedgerCashAfter(S.transactions, accountId, investmentAccountCash(account))
      .forEach((cashAfter, transaction) => cashAfterByTransaction.set(transaction, cashAfter));
  });
  body.innerHTML = rows.length ? rows.map(tx => {
    const account = (S.accounts || []).find(item => String(item.id) === String(tx.accountId ?? tx.sourceId));
    const activity = String(tx.txtype || '').toLowerCase();
    const cashAfter = cashAfterByTransaction.get(tx);
    return '<tr><td>' + (tx.date ? fmtDate(tx.date) : '—') + '</td><td>' + (activity === 'withdrawal' ? 'Withdrawal' : 'Deposit') + '</td><td>' + escHtml(account?.name || tx.desc || 'Investment account') + '</td><td class="val">' + fmt(Math.abs(Number(tx.amount) || 0)) + '</td><td class="val">' + (Number.isFinite(cashAfter) ? fmt(cashAfter) : '—') + '</td><td>' + escHtml(tx.notes || '—') + '</td></tr>';
  }).join('') : '<tr><td colspan="6"><span class="text-muted">No deposits or withdrawals recorded yet.</span></td></tr>';
}

function renderInvestmentAccountsPanel() {
  const list = document.getElementById('investmentAccountsList');
  const select = document.getElementById('investmentDepositAccount');
  if (!list || !select) return;
  list.setAttribute?.('aria-busy', 'false');
  const allAccounts = investmentAccountRecords();
  const accounts = visibleInvestmentAccountRecords();
  ensureInvestmentAccountCashBalances();
  const previous = select.value;
  const accountLabel = select.closest('label');
  if (accountLabel) accountLabel.hidden = accounts.length <= 1;
  const holdings = Array.isArray(S.holdings) ? S.holdings : [];
  const transactions = Array.isArray(S.transactions) ? S.transactions : [];
  const money = value => fmt(Number(value) || 0);
  const accountHoldings = account => holdings.filter(holding =>
    Array.isArray(holding.linkedAccountIds) && holding.linkedAccountIds.some(id => String(id) === String(account.id)));
  const accountActivity = account => transactions.filter(tx => tx && (
    String(tx.accountId ?? '') === String(account.id) ||
    (tx.source === 'investment-account' && String(tx.sourceId ?? '') === String(account.id)) ||
    (tx.source === 'investment' && holdings.some(holding => String(holding.id) === String(tx.sourceId) &&
      Array.isArray(holding.linkedAccountIds) && holding.linkedAccountIds.some(id => String(id) === String(account.id))))
  )).sort((a,b) => String(b.date || '').localeCompare(String(a.date || '')));
  const picker = document.getElementById('investmentAccountPicker');
  if (picker) {
    const hidden = allAccounts.filter(account => !accounts.some(visible => String(visible.id) === String(account.id)));
    picker.innerHTML = '<option value="">＋ Add an account to this view…</option>' +
      hidden.map(account => '<option value="' + escHtml(String(account.id)) + '">' + escHtml(account.name || account.provider || account.type || 'Investment account') + '</option>').join('') +
      '<option value="__create__">＋ Create account…</option>';
  }
  list.onclick = event => {
    const sectionToggle = event.target?.closest?.('[data-investment-account-section-toggle]');
    if (sectionToggle) {
      const expanded = sectionToggle.getAttribute('aria-expanded') === 'true';
      sectionToggle.setAttribute('aria-expanded', String(!expanded));
      const content = sectionToggle.nextElementSibling;
      if (content) content.hidden = expanded;
      return;
    }
    const button = event.target?.closest?.('[data-investment-account-action="hide"]');
    if (button) setInvestmentAccountVisibility(button.dataset.accountId, false);
  };
  list.innerHTML = accounts.length ? accounts.map(account => {
    const linked = accountHoldings(account);
    const cash = investmentAccountCash(account);
    const investedValue = linked.reduce((sum, holding) => sum + investmentHoldingValue(holding), 0);
    const costBasis = linked.reduce((sum, holding) => sum + (Number(holding.invested) || 0), 0);
    const total = cash + investedValue;
    const gain = investedValue - costBasis;
    const gainPct = costBasis > 0 ? gain / costBasis * 100 : 0;
    const activity = accountActivity(account).slice(0, 5);
    const holdingsMarkup = linked.length ? linked.map(holding => {
      const current = investmentHoldingValue(holding);
      const pnl = current - (Number(holding.invested) || 0);
      const units = holding.shares ? ' · ' + escHtml(String(holding.shares)) + ' units' : '';
      return '<div class="investment-account-holding"><div class="investment-account-holding-main"><strong>' + escHtml(holding.name || holding.ticker || 'Holding') + '</strong><span>' + escHtml(String(holding.type || 'Investment').toUpperCase()) + units + '</span></div><div class="investment-account-holding-values"><strong>' + money(current) + '</strong><span class="' + (pnl >= 0 ? 'positive' : 'negative') + '">' + (pnl >= 0 ? '+' : '−') + money(Math.abs(pnl)) + '</span></div></div>';
    }).join('') : '<p class="text-muted investment-account-empty">No holdings linked to this account yet.</p>';
    const activityMarkup = activity.length ? activity.map(tx => {
      const kind = String(tx.txtype || '').toLowerCase();
      const label = kind === 'withdrawal' ? 'Withdrawal' : ['buy', 'opening'].includes(kind) ? 'Purchase' : kind === 'sell' ? 'Sale' : kind === 'dividend' ? 'Dividend' : 'Deposit';
      const positive = kind === 'deposit' || kind === 'sell' || kind === 'dividend';
      const negative = kind === 'withdrawal' || ['buy', 'opening'].includes(kind);
      return '<div class="investment-account-activity-item"><span class="investment-account-activity-dot" aria-hidden="true"></span><div><strong>' + label + '</strong><span>' + (tx.date ? escHtml(fmtDate(tx.date)) : 'Date not set') + (tx.notes ? ' · ' + escHtml(tx.notes) : '') + '</span></div><strong class="' + (positive ? 'positive' : negative ? 'negative' : '') + '">' + (positive ? '+' : negative ? '−' : '') + money(Math.abs(Number(tx.amount) || 0)) + '</strong></div>';
    }).join('') : '<p class="text-muted investment-account-empty">No activity recorded for this account yet.</p>';
    return '<article class="investment-account-card"><div class="investment-account-card-top"><div><span class="investment-account-provider">' + escHtml(account.provider || account.type || 'Investment account') + '</span><h3>' + escHtml(account.name || 'Investment account') + '</h3></div><div class="investment-account-total"><span>Account value</span><strong>' + money(total) + '</strong></div><button type="button" class="btn btn-secondary btn-sm investment-account-hide" data-investment-account-action="hide" data-account-id="' + escHtml(String(account.id)) + '" aria-label="Remove ' + escHtml(account.name || 'account') + ' from Investments">Remove from view</button></div><div class="investment-account-metrics"><div><span>Cash</span><strong>' + money(cash) + '</strong></div><div><span>Investments</span><strong>' + money(investedValue) + '</strong></div><div><span>Unrealised gain/loss</span><strong class="' + (gain >= 0 ? 'positive' : 'negative') + '">' + (gain >= 0 ? '+' : '−') + money(Math.abs(gain)) + '</strong><small>' + (gain >= 0 ? '+' : '') + gainPct.toFixed(2) + '% on invested holdings</small></div></div><div class="investment-account-detail-grid"><section><button type="button" class="investment-account-section-toggle" data-investment-account-section-toggle aria-expanded="false"><strong>Holdings</strong><span>' + linked.length + '</span><span class="investment-account-toggle-arrow" aria-hidden="true"></span></button><div class="investment-account-section-content" hidden>' + holdingsMarkup + '</div></section><section><button type="button" class="investment-account-section-toggle" data-investment-account-section-toggle aria-expanded="false"><strong>Recent activity</strong><span>Last ' + activity.length + '</span><span class="investment-account-toggle-arrow" aria-hidden="true"></span></button><div class="investment-account-section-content" hidden><div class="investment-account-activity">' + activityMarkup + '</div></div></section></div></article>';
  }).join('') : '<p class="text-muted">No investment accounts linked yet. Add an ISA or investment account on Accounts & ISAs, then it will appear here.</p>';
  select.innerHTML = (accounts.length > 1 ? '<option value="">Choose an account</option>' : '') + accounts.map(account =>
    '<option value="' + escHtml(String(account.id)) + '">' + escHtml(account.name || account.provider || account.type) + '</option>').join('');
  if (accounts.length === 1) select.value = String(accounts[0].id);
  else if (accounts.some(account => String(account.id) === previous)) select.value = previous;
  const amountInput = document.getElementById('investmentDepositAmount');
  document.querySelectorAll('#investmentAccountsPanel .investment-account-actions button').forEach(button => { button.disabled = accounts.length === 0; });
  if (amountInput) amountInput.disabled = accounts.length === 0;
  const inlineSelect = document.getElementById('stockInlineAccount');
  if (inlineSelect) {
    const accountField = inlineSelect.closest('.inline-ingest-field');
    // The selector is only useful when the user has a choice. A single connected
    // account is still selected automatically by addInlineHolding().
    if (accountField) accountField.hidden = accounts.length <= 1;
    const previousInline = inlineSelect.value;
    inlineSelect.innerHTML = '<option value="">Account (optional)</option>' + accounts.map(account => '<option value="' + escHtml(String(account.id)) + '">' + escHtml(account.name || account.provider || account.type) + '</option>').join('');
    if (accounts.some(account => String(account.id) === previousInline)) inlineSelect.value = previousInline;
    else if (accounts.length === 1) inlineSelect.value = String(accounts[0].id);
  }
  const mainOptions = document.getElementById('hAccountOptions');
  if (mainOptions) {
    const selectedMainIds = [...mainOptions.querySelectorAll('input[type="checkbox"]:checked')].map(input => String(input.value));
    renderInvestmentAccountOptions('hAccountOptions', selectedMainIds, false);
  }
  renderInvestmentAccountLedger();
}
function addInvestmentWithdrawal() {
  const accounts = investmentAccountRecords();
  const accountId = document.getElementById('investmentDepositAccount')?.value || (accounts.length === 1 ? String(accounts[0].id) : '');
  const amount = parseMoney(document.getElementById('investmentDepositAmount')?.value || '');
  const date = document.getElementById('investmentDepositDate')?.value || new Date().toISOString().slice(0, 10);
  const notes = (document.getElementById('investmentDepositNotes')?.value || '').trim();
  const account = accounts.find(item => String(item.id) === String(accountId));
  if (!account) { toast('Choose an investment account.'); return false; }
  if (!Number.isFinite(amount) || amount <= 0) { toast('Enter a withdrawal greater than £0.'); return false; }
  if (!isValidInvestmentDate(date)) { toast('Enter a valid withdrawal date.'); return false; }
  if (amount > investmentAccountCash(account)) { toast('The withdrawal is greater than the available account cash. Sell investments or reduce the amount first.'); return false; }
  applyInvestmentCashMovement(account.id, -amount);
  _addTx({ txtype: 'withdrawal', date, desc: 'Withdrawal · ' + (account.name || account.provider || 'Investment account'), amount, pnl: 0, notes, source: 'investment-account', accountId: account.id, sourceId: account.id });
  captureInvestmentAccountSnapshot(account, S.transactions[0]);
  save();
  const amountInput = document.getElementById('investmentDepositAmount'); if (amountInput) amountInput.value = '';
  const notesInput = document.getElementById('investmentDepositNotes'); if (notesInput) notesInput.value = '';
  refreshInvestmentViews();
  toast('Withdrawal logged from ' + (account.name || 'investment account'));
  return true;
}

function addInvestmentDeposit() {
  const accounts = investmentAccountRecords();
  const accountId = document.getElementById('investmentDepositAccount')?.value || (accounts.length === 1 ? String(accounts[0].id) : '');
  const amountText = document.getElementById('investmentDepositAmount')?.value || '';
  const amount = parseMoney(amountText);
  const date = document.getElementById('investmentDepositDate')?.value || new Date().toISOString().slice(0, 10);
  const notes = (document.getElementById('investmentDepositNotes')?.value || '').trim();
  const account = accounts.find(item => String(item.id) === String(accountId));
  if (!account) { toast('Choose an investment account.'); document.getElementById('investmentDepositAccount')?.focus(); return false; }
  if (!Number.isFinite(amount) || amount <= 0) { toast('Enter a deposit greater than £0.'); document.getElementById('investmentDepositAmount')?.focus(); return false; }
  if (!isValidInvestmentDate(date)) { toast('Enter a valid deposit date.'); document.getElementById('investmentDepositDate')?.focus(); return false; }
  const currentTaxYear = typeof currentAccountTaxYear === 'function' ? currentAccountTaxYear() : '';
  const depositTaxYear = typeof currentAccountTaxYear === 'function' ? currentAccountTaxYear(new Date(date + 'T12:00:00')) : '';
  let contributionBucket = '';
  if (typeof isIsaType === 'function' && isIsaType(account.type)) {
    if (depositTaxYear === currentTaxYear) {
      if (typeof ensureAccountTaxYear === 'function') ensureAccountTaxYear(account);
      account.contrib = (Number(account.contrib) || 0) + amount;
      contributionBucket = 'current';
    } else if (depositTaxYear && currentTaxYear && depositTaxYear < currentTaxYear) {
      if (!account.contributionHistory || typeof account.contributionHistory !== 'object') account.contributionHistory = {};
      account.contributionHistory[depositTaxYear] = (Number(account.contributionHistory[depositTaxYear]) || 0) + amount;
      if (account.type === 'help-to-buy-isa') account.lifetimeContrib = (Number(account.lifetimeContrib) || 0) + amount;
      contributionBucket = 'history';
    }
  }
  applyInvestmentCashMovement(account.id, amount);
  account.lastUpdated = new Date().toISOString();
  _addTx({ txtype: 'deposit', date, desc: 'Deposit · ' + (account.name || account.provider || 'Investment account'), amount, pnl: 0, notes, source: 'investment-account', accountId: account.id, sourceId: account.id, contributionBucket });
  captureInvestmentAccountSnapshot(account, S.transactions[0]);
  save();
  const amountInput = document.getElementById('investmentDepositAmount'); if (amountInput) amountInput.value = '';
  const notesInput = document.getElementById('investmentDepositNotes'); if (notesInput) notesInput.value = '';
  refreshInvestmentViews();
  toast('Deposit logged to ' + (account.name || 'investment account'));
  return true;
}

