// Personal assets — separate from investment holdings.
let editingPersonalAssetId = null;
function isPersonalAssetDebtLinked(asset) {
  return !!asset?.linkedDebtId && (S.debts || []).some(item => String(item.id ?? item._id ?? '') === String(asset.linkedDebtId));
}
function getPersonalAssetFinanceBalance(asset) {
  if (!asset) return 0;
  if (isPersonalAssetDebtLinked(asset)) {
    const debt = (S.debts || []).find(item => String(item.id ?? item._id ?? '') === String(asset.linkedDebtId));
    return Math.max(0, Number(debt?.remaining ?? debt?.total) || 0);
  }
  return Math.max(0, Number(asset.financeBalance) || 0);
}
function populatePersonalAssetDebtOptions(selectedId = '') {
  const select = document.getElementById('paLinkedDebt');
  if (!select) return;
  (S.debts || []).forEach((debt, index) => { if (debt && !debt.id) debt.id = 'debt-link-' + index + '-' + String(debt.name || 'debt').replace(/[^a-z0-9]/gi, '').slice(0,12); });
  const debts = (S.debts || []).filter(debt => debt && !/student/i.test(String(debt.type || '') + ' ' + String(debt.name || '')));
  select.innerHTML = '<option value="">Not linked — use amount above</option>' + debts.map(debt => {
    const id = String(debt.id ?? debt._id ?? '');
    return `<option value="${escHtml(id)}">${escHtml(`${debt.name || debt.type || 'Debt'} · ${fmt(Number(debt.remaining ?? debt.total) || 0)} remaining`)}</option>`;
  }).join('');
  select.value = debts.some(debt => String(debt.id ?? debt._id ?? '') === String(selectedId)) ? String(selectedId) : '';
}
function syncPersonalAssetDebtField() {
  const select = document.getElementById('paLinkedDebt'), input = document.getElementById('paFinanceBalance');
  const debt = select?.value ? (S.debts || []).find(item => String(item.id ?? item._id ?? '') === String(select.value)) : null;
  if (input) { input.disabled = !!debt; if (debt) input.value = Number(debt.remaining ?? debt.total ?? 0).toLocaleString('en-GB'); }
}
function renderPersonalAssets() {
  if (!Array.isArray(S.personalAssets)) S.personalAssets = [];
  const rows = document.getElementById('personalAssetsBody'), summary = document.getElementById('personalAssetsSummary');
  if (!rows || !summary) return;
  // Delegate row actions so IDs are read from data attributes, not inline JS strings.
  rows.onclick = event => {
    const button = event.target.closest('button[data-pa-action]');
    if (!button || !rows.contains(button)) return;
    const id = button.dataset.paId;
    if (button.dataset.paAction === 'edit') editPersonalAsset(id);
    if (button.dataset.paAction === 'delete') deletePersonalAsset(id);
  };
  const assets = S.personalAssets;
  const value = assets.reduce((sum, a) => sum + Math.max(0, Number(a.currentValue || 0)), 0);
  const finance = assets.reduce((sum, a) => sum + getPersonalAssetFinanceBalance(a), 0);
  const equity = assets.reduce((sum, a) => sum + Number(a.currentValue || 0) - getPersonalAssetFinanceBalance(a), 0);
  summary.innerHTML = [
    ['Personal asset value', value, 'personal-asset-value-card'],
    ['Finance outstanding', finance, 'finance-outstanding-card'],
    ['Personal asset equity', equity, 'personal-asset-equity-card']
  ].map(item => '<div class="stat-card ' + item[2] + '"><div class="stat-label">' + item[0] + '</div><div class="stat-val val">' + fmt(item[1]) + '</div></div>').join('');
  if (!assets.length) { rows.innerHTML = '<tr><td colspan="7"><div class="empty-state">No personal assets yet. Add your car or another asset above.</div></td></tr>'; return; }
  rows.innerHTML = assets.map(a => {
    const net = Number(a.currentValue || 0) - getPersonalAssetFinanceBalance(a);
    return '<tr><td><strong>' + escHtml(a.name || 'Personal asset') + '</strong>' + (a.notes ? '<div class="text-muted">' + escHtml(a.notes) + '</div>' : '') + '</td>' +
      '<td>' + escHtml(a.type || 'Other') + '</td><td>' + (a.purchaseDate ? fmtDate(a.purchaseDate) : '—') + '</td>' +
      '<td class="val">' + fmt(Number(a.currentValue || 0)) + '</td><td class="val">' + fmt(getPersonalAssetFinanceBalance(a)) + '</td><td class="val">' + fmt(net) + '</td>' +
      '<td><button class="icon-btn edit" type="button" data-pa-action="edit" data-pa-id="' + escHtml(String(a.id ?? '')) + '" aria-label="Edit ' + escHtml(a.name || 'personal asset') + '">✎</button> <button class="icon-btn del" type="button" data-pa-action="delete" data-pa-id="' + escHtml(String(a.id ?? '')) + '" aria-label="Delete ' + escHtml(a.name || 'personal asset') + '">✕</button></td></tr>';
  }).join('');
}
function savePersonalAsset() {
  if (!Array.isArray(S.personalAssets)) S.personalAssets = [];
  const name = (document.getElementById('paName')?.value || '').trim();
  const currentRaw = document.getElementById('paCurrentValue')?.value ?? '', financeRaw = document.getElementById('paFinanceBalance')?.value ?? '';
  const parseAssetMoney = raw => {
    if (String(raw).trim() === '') return 0;
    if (typeof parseMoney === 'function') return parseMoney(raw);
    return Number(String(raw).replace(/[£,\s]/g, ''));
  };
  const currentValue = parseAssetMoney(currentRaw), financeBalance = parseAssetMoney(financeRaw);
  if (!name) { toast('Enter an asset name.'); document.getElementById('paName')?.focus(); return false; }
  if (currentRaw === '' || !Number.isFinite(currentValue) || currentValue < 0) { toast('Enter a valid current value of zero or more.'); return false; }
  if (!Number.isFinite(financeBalance) || financeBalance < 0) { toast('Enter a valid finance balance of zero or more.'); return false; }
  const wasEditing = editingPersonalAssetId != null;
  const linkedDebtId = document.getElementById('paLinkedDebt')?.value || '';
  const linkedDebt = linkedDebtId ? (S.debts || []).find(debt => String(debt.id ?? debt._id ?? '') === linkedDebtId) : null;
  const asset = { id: wasEditing ? editingPersonalAssetId : 'personal-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8), name, type: document.getElementById('paType')?.value || 'Other', purchaseDate: document.getElementById('paPurchaseDate')?.value || '', currentValue, financeBalance: linkedDebt ? Math.max(0, Number(linkedDebt.remaining ?? linkedDebt.total) || 0) : financeBalance, linkedDebtId: linkedDebt ? linkedDebtId : '', notes: (document.getElementById('paNotes')?.value || '').trim() };
  if (wasEditing) { const i = S.personalAssets.findIndex(a => String(a.id) === String(editingPersonalAssetId)); if (i < 0) { toast('This personal asset could not be found.'); return false; } S.personalAssets[i] = asset; } else S.personalAssets.push(asset);
  save(); cancelPersonalAssetEdit(); closeModal('personalAssetModal'); renderPersonalAssets(); renderOverview(); renderOverviewCharts(); toast(wasEditing ? 'Personal asset updated' : 'Personal asset added'); return true;
}
function openPersonalAssetModal() {
  cancelPersonalAssetEdit();
  populatePersonalAssetDebtOptions('');
  syncPersonalAssetDebtField();
  return openModal('personalAssetModal');
}
function closePersonalAssetModal() {
  cancelPersonalAssetEdit();
  closeModal('personalAssetModal');
}
function editPersonalAsset(id) {
  const a = (S.personalAssets || []).find(item => String(item.id) === String(id));
  if (!a) { toast('This personal asset could not be found.'); return; }
  editingPersonalAssetId = a.id;
  const fields = { paName: a.name || '', paType: a.type || 'Other', paPurchaseDate: a.purchaseDate || '', paCurrentValue: Number(a.currentValue || 0), paFinanceBalance: getPersonalAssetFinanceBalance(a), paNotes: a.notes || '' };
  Object.entries(fields).forEach(([fieldId, value]) => { const field = document.getElementById(fieldId); if (field) field.value = value; });
  populatePersonalAssetDebtOptions(a.linkedDebtId || '');
  syncPersonalAssetDebtField();
  const title = document.getElementById('personalAssetFormTitle'); if (title) title.textContent = 'Edit personal asset';
  const cancel = document.getElementById('paCancelEdit'); if (cancel) cancel.hidden = false;
  openModal('personalAssetModal');
  document.getElementById('paName')?.focus();
}
function cancelPersonalAssetEdit() {
  editingPersonalAssetId = null;
  ['paName','paPurchaseDate','paCurrentValue','paFinanceBalance','paNotes'].forEach(id => { const el = document.getElementById(id); if (el) { el.value = ''; el.disabled = false; } });
  populatePersonalAssetDebtOptions('');
  const type = document.getElementById('paType'); if (type) type.value = 'Vehicle';
  const title = document.getElementById('personalAssetFormTitle'); if (title) title.textContent = 'Add a personal asset';
  const cancel = document.getElementById('paCancelEdit'); if (cancel) cancel.hidden = true;
}
function deletePersonalAsset(id) {
  const i = (S.personalAssets || []).findIndex(a => String(a.id) === String(id));
  if (i < 0) { toast('This personal asset could not be found.'); return; }
  S.personalAssets.splice(i, 1); save(); renderPersonalAssets(); renderOverview(); renderOverviewCharts(); toast('Personal asset deleted');
}