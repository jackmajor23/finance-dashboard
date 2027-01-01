// ── Stocks & live prices ─────────────────────────────
// JS: STOCKS / LIVE PRICES
// ═══════════════════════════════════════════════════
window.liveHistory = {};
function _fetchPrice(ticker) {
  const saved = S.marketPrices?.[ticker];
  return saved ? { price: Number(saved.price), change: 0, currency: saved.currency || 'GBP', name: ticker, updatedAt: saved.updatedAt } : null;
}
function _fetchHistory() { return Promise.resolve(null); }

function refreshPrices() {
  const tickers = [...new Set([
    ...(S.holdings || []).filter(h => h.ticker).map(h => h.ticker.toUpperCase()),
    ...(S.watchlist || []).map(t => typeof t === 'string' ? t.toUpperCase() : t.sym)
  ])];
  const time = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const label = document.getElementById('lastRefreshTime');
  if (label) label.textContent = 'manual prices · ' + time;
  renderStocks();
  renderHoldings();
  toast(tickers.length ? 'Prices are manual. Edit a price on its card.' : 'Add a holding or watchlist ticker first.');
}

function renderStocks() {
  const all = [...new Set([
    ...(S.holdings || []).filter(h => h.ticker).map(h => h.ticker.toUpperCase()),
    ...(S.watchlist || []).map(t => typeof t === 'string' ? t.toUpperCase() : t.sym)
  ])];
  const grid = document.getElementById('stocksGrid');
  if (!grid) return;
  if (!all.length) {
    grid.innerHTML = '<div class="empty" style="grid-column:1/-1"><div class="ei">◬</div><p>No tickers tracked yet. Add a holding with a ticker, or use the watchlist.</p></div>';
    return;
  }
  grid.innerHTML = all.map(t => {
    const p = _fetchPrice(t);
    const id = t.replace(/[^a-zA-Z0-9_-]/g, '_');
    const tickerArg = escHtml(JSON.stringify(String(t)));
    const currency = p?.currency || 'GBP';
    const symbol = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '£';
    const isWatch = !(S.holdings || []).some(h => (h.ticker || '').toUpperCase() === t);
    return `<div class="stock-card">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;">
        <div><div class="stock-ticker">${escHtml(t)}</div><div class="stock-name">${escHtml(p?.name || 'Manual price')}</div></div>
        ${isWatch ? `<button class="icon-btn del" onclick="removeWatch(${tickerArg})">✕</button>` : ''}
      </div>
      <div class="stock-price val">${p ? symbol + Number(p.price).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:4}) : 'No price entered'}</div>
      <div style="font-size:10px;color:var(--muted);margin:5px 0 8px;">${p?.updatedAt ? 'Updated ' + new Date(p.updatedAt).toLocaleString('en-GB') : 'Enter a price below'}</div>
      <div style="display:flex;gap:6px;">
        <select id="stock-currency-${id}" aria-label="Currency"><option value="GBP" ${currency==='GBP'?'selected':''}>GBP £</option><option value="USD" ${currency==='USD'?'selected':''}>USD $</option><option value="EUR" ${currency==='EUR'?'selected':''}>EUR €</option></select>
        <input id="stock-price-${id}" type="number" min="0" step="any" placeholder="Price" value="${p?.price ?? ''}" aria-label="Price for ${escHtml(t)}" />
        <button class="btn btn-primary btn-sm" onclick="saveStockManualPrice(${tickerArg})">Save</button>
      </div>
    </div>`;
  }).join('');
}

function saveStockManualPrice(ticker) {
  const id = ticker.replace(/[^a-zA-Z0-9_-]/g, '_');
  const price = Number(document.getElementById('stock-price-' + id)?.value);
  const currency = document.getElementById('stock-currency-' + id)?.value || 'GBP';
  if (!Number.isFinite(price) || price <= 0) { toast('Enter a valid price greater than zero.'); return; }
  if (!S.marketPrices) S.marketPrices = {};
  S.marketPrices[ticker] = { price, currency, updatedAt: new Date().toISOString() };
  livePrices[ticker] = { sym: ticker, price, currency, prevClose: price, change: 0, changePct: 0, sparkline: [price] };
  save();
  renderStocks();
  renderHoldings();
  toast(ticker + ' price updated');
}

function addWatchTicker() {
  const input = document.getElementById('watchTicker');
  const ticker = (input?.value || '').trim().toUpperCase();
  if (!ticker) return;
  if (!S.watchlist) S.watchlist = [];
  const exists = S.watchlist.some(item => (typeof item === 'string' ? item : item.sym) === ticker);
  if (!exists) S.watchlist.push(ticker);
  save();
  if (input) input.value = '';
  renderStocks();
  toast('Added ' + ticker + ' to watchlist');
}
function removeWatch(ticker) {
  S.watchlist = (S.watchlist || []).filter(item => (typeof item === 'string' ? item : item.sym) !== ticker);
  save();
  renderStocks();
}

function generateChart(history, width=500, height=200){
  if(!history || history.length<2) return '<div style="color:var(--muted);font-size:14px;padding:20px;">No data available</div>';
  const prices=history.map(p=>p.price);
  const min=Math.min(...prices), max=Math.max(...prices);
  const range=max-min||1;
  const points=history.map((p,i)=>`${(i/(history.length-1))*width},${height - ((p.price-min)/range)*height}`).join(' ');
  return `<svg width="${width}" height="${height}" style="border:1px solid var(--border);border-radius:4px;">
    <polyline fill="none" stroke="var(--accent)" stroke-width="2" points="${points}"/>
  </svg>`;
}

async function viewChart(ticker){
  document.getElementById('chartTitle').textContent=`${ticker} Chart`;
  document.getElementById('chartModal').classList.remove('hidden');
  await loadChart(ticker, '1y');
}

async function loadChart(ticker, range){
  document.getElementById('chartContainer').innerHTML='<div style="padding:20px;">Loading...</div>';
  const history = await _fetchHistory(ticker, range);
  if(history){
    window.liveHistory[ticker] = window.liveHistory[ticker] || {};
    window.liveHistory[ticker][range] = history;
  }
  const chart = generateChart(history);
  document.getElementById('chartContainer').innerHTML=chart;
}

function setChartRange(range, el){
  document.querySelectorAll('#chartModal .filter-btn').forEach(b=>b.classList.remove('active'));
  el.classList.add('active');
  const ticker = document.getElementById('chartTitle').textContent.split(' ')[0];
  loadChart(ticker, range);
}
