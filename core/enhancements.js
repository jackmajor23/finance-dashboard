import { monthlyBillCost, annualBillCost, selectCurrentSalary, selectCurrentSalaries, projectPensionPot, isFinanceSnapshot, splitShares } from './finance-utils.js';
import { readRestorePoints, replaceWithRestorePoint } from './recovery.js';
const KEY='wealth-dashboard-v4', BACKUPS=KEY+':backups';
const money=n=>((typeof S !== 'undefined' ? S.settings?.currency : null)||'£')+(Number(n)||0).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2});
function downloadJson(filename, value) {
 const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' });
 const url = URL.createObjectURL(blob);
 const link = document.createElement('a');
 link.href = url;
 link.download = filename;
 link.click();
 window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportBackup() {
 if (typeof S === 'undefined' || !isFinanceSnapshot(S)) {
  window.toast?.('No finance data available to back up.');
  return;
 }
 const date = new Date().toISOString().slice(0, 10);
 downloadJson(`finance-tracker-backup-${date}.json`, {
  app: 'Finance Tracker', version: 1, exportedAt: new Date().toISOString(), data: S
 });
}

async function importBackup(file) {
 if (!file) return;
 try {
  const parsed = JSON.parse(await file.text());
  const data = parsed?.data || parsed;
  if (!isFinanceSnapshot(data)) throw new Error('This file is not a valid Finance Tracker backup.');
  if (window.vaultSync?.readPendingConflict?.()) {
   throw new Error('Resolve the pending cloud sync conflict before importing another backup.');
  }
  if (!window.confirm('Replace the data on this device? Your current data will be saved as an automatic restore point first.')) return;
  replaceWithRestorePoint({
   storage: localStorage, dataKey: KEY, backupsKey: BACKUPS,
   nextSnapshot: data, isValid: isFinanceSnapshot
  });
  window.location.reload();
 } catch (error) {
  window.toast?.(error.message || 'Could not import backup. Your current data was not intentionally replaced.');
 } finally {
  const input = document.getElementById('ftImport');
  if (input) input.value = '';
 }
}

function restorePrevious() {
 try {
  const points = readRestorePoints(localStorage, BACKUPS);
  const point = points.find(item => item && isFinanceSnapshot(item.data));
  if (!point) {
   window.toast?.('No valid automatic restore point available.');
   return;
  }
  if (window.vaultSync?.readPendingConflict?.()) {
   window.toast?.('Resolve the pending cloud sync conflict before restoring a local backup.');
   return;
  }
  const savedAt = new Date(point.savedAt);
  const label = Number.isNaN(savedAt.getTime()) ? 'an earlier save' : savedAt.toLocaleString('en-GB');
  if (!window.confirm(`Restore the automatic backup from ${label}? Current data will be saved as a restore point first.`)) return;
  replaceWithRestorePoint({
   storage: localStorage, dataKey: KEY, backupsKey: BACKUPS,
   nextSnapshot: point.data, isValid: isFinanceSnapshot
  });
  window.location.reload();
 } catch (error) {
  window.toast?.(error.message || 'Could not restore the automatic backup. Current data was left unchanged.');
 }
}
function safetyPanel(){
 const page=document.getElementById('page-settings');if(!page)return;
 let panel=document.getElementById('financeDataSafety');
 if(!panel){
  panel=document.createElement('section');panel.id='financeDataSafety';panel.className='card';panel.style.marginTop='16px';
  panel.innerHTML='<div class="card-header"><span class="card-title">Data safety & backups</span></div><p class="text-sm text-muted2">Up to five automatic local restore points are kept as you save. Export a separate copy regularly, especially before changing devices.</p><div class="flex-row gap-8 flex-wrap" style="margin-top:12px"><button class="btn btn-secondary" id="ftExport">Export backup</button><label class="btn btn-secondary" for="ftImport" style="cursor:pointer">Import backup</label><input id="ftImport" type="file" accept="application/json,.json" hidden><button class="btn btn-secondary" id="ftRestore">Restore previous save</button></div><p id="ftBackupMeta" class="text-xs text-muted2" style="margin-top:8px"></p>';
  const anchor=page.querySelector('#personManagement')?.closest('.card')||page.lastElementChild;
  if(anchor?.parentNode)anchor.parentNode.insertBefore(panel,anchor.nextSibling);else page.appendChild(panel);
  panel.querySelector('#ftExport').onclick=exportBackup;panel.querySelector('#ftImport').onchange=e=>importBackup(e.target.files?.[0]);panel.querySelector('#ftRestore').onclick=restorePrevious;
 }
 const meta = panel.querySelector('#ftBackupMeta');
 try {
  const list = readRestorePoints(localStorage, BACKUPS);
  if (meta) meta.textContent = list.length
   ? `${list.length} restore point(s); latest ${new Date(list[0].savedAt).toLocaleString('en-GB')}`
   : 'No automatic restore point yet — one is created after your next save.';
 } catch (error) {
  if (meta) meta.textContent = 'Backup history could not be read. It has been left untouched.';
 }
 const pendingBackup = window.vaultSync?.readPendingBackup?.();
 let backupNotice = panel.querySelector('#ftPendingBackup');
 if (pendingBackup) {
  if (!backupNotice) {
   backupNotice = document.createElement('p');
   backupNotice.id = 'ftPendingBackup';
   backupNotice.className = 'text-sm text-muted2';
   backupNotice.style.marginTop = '10px';
   panel.appendChild(backupNotice);
  }
  backupNotice.textContent = 'A local snapshot is waiting for confirmation before it can be uploaded to your signed-in cloud account. Use the Back up control in the sidebar only when this is the correct account.';
 } else if (backupNotice) backupNotice.remove();
 let conflictBox=panel.querySelector('#ftSyncConflict');
 const conflict=window.vaultSync?.readPendingConflict?.();
 if(conflict){
  if(!conflictBox){
   conflictBox=document.createElement('div');conflictBox.id='ftSyncConflict';conflictBox.className='tx-advanced-filter';conflictBox.style.marginTop='14px';
   conflictBox.innerHTML='<strong>Sync conflict needs your choice</strong><p class="text-sm text-muted2">This device and the cloud have different saved versions. Neither copy has been discarded. Compare the saved times, then choose which version should become the main copy.</p><p class="text-xs text-muted2" id="ftConflictTimes"></p><div class="flex-row gap-8 flex-wrap"><button type="button" class="btn btn-primary" id="ftKeepDevice">Keep this device</button><button type="button" class="btn btn-secondary" id="ftUseCloud">Use cloud copy</button><button type="button" class="btn btn-secondary" id="ftExportConflict">Download both copies</button></div>';
   panel.appendChild(conflictBox);
   const formatTime = value => { const date = new Date(value); return Number.isNaN(date.getTime()) ? 'Unknown time' : date.toLocaleString('en-GB'); };
   conflictBox.querySelector('#ftConflictTimes').textContent = `This device: ${formatTime(conflict.localUpdatedAt)} · Cloud: ${formatTime(conflict.cloudUpdatedAt)}`;
   const resolve = async choice => {
    const buttons = [...conflictBox.querySelectorAll('button')];
    buttons.forEach(button => { button.disabled = true; });
    try {
     await window.vaultSync.resolveConflict(choice);
     conflictBox.remove();
     window.toast?.(choice === 'local' ? 'This device is now the synced copy' : 'Cloud copy restored and synced');
    } catch (error) {
     buttons.forEach(button => { button.disabled = false; });
     window.toast?.(error.message || 'Could not resolve sync conflict. Both copies remain available.');
    }
   };
   conflictBox.querySelector('#ftKeepDevice').onclick = () => resolve('local');
   conflictBox.querySelector('#ftUseCloud').onclick = () => resolve('cloud');
   conflictBox.querySelector('#ftExportConflict').onclick = () => {
    const current = window.vaultSync?.readPendingConflict?.();
    if (!current) return;
    downloadJson('finance-tracker-sync-conflict.json', {
     app: 'Finance Tracker sync conflict', exportedAt: new Date().toISOString(),
     local: current.local, cloud: current.cloud
    });
   };
  }
 } else if(conflictBox) conflictBox.remove();
}
function dashboardInsights(){
 const page=document.getElementById('page-overview'),summary=document.getElementById('summarycards');
 if(!page||!summary||typeof S==='undefined')return;
 let panel=document.getElementById('financeInsights');
 if(!panel){panel=document.createElement('section');panel.id='financeInsights';panel.className='card';panel.style.margin='0 0 16px';summary.insertAdjacentElement('afterend',panel);}
 const personNames=Array.isArray(S.settings?.personNames)?S.settings.personNames:[];
 const isSinglePerson=personNames.length===1;
 const personName=String(personNames[0]||'').trim().toLowerCase();
 const appliesToUser=record=>!isSinglePerson||record.person==null||Number(record.person)===0;
 const billAmountForUser=bill=>{
  const total=Math.max(0,Number(bill.amount)||0);
  const count=Math.max(1,Number(bill.splitCount)||1);
  if(!isSinglePerson||count<=1)return total;
  const participants=Array.isArray(bill.splitParticipants)?bill.splitParticipants:[];
  const amounts=Array.isArray(bill.splitAmounts)?bill.splitAmounts:[];
  const splitIndex=personName?participants.findIndex(name=>String(name||'').trim().toLowerCase()===personName):-1;
  if(splitIndex>=0&&amounts[splitIndex]!=null&&String(amounts[splitIndex]).trim()!==''&&Number.isFinite(Number(amounts[splitIndex])))return Math.max(0,Number(amounts[splitIndex]));
  return total/count;
 };
 const recurring=(S.bills||[]).filter(b=>b&&b.occurrence!=='one-off'&&appliesToUser(b));
 const monthly=recurring.reduce((n,b)=>n+monthlyBillCost({...b,amount:billAmountForUser(b)}),0);
 const annual=monthly*12;
 const forecast=typeof window.computeFinancialForecast==='function'&&typeof window.computeOverviewFinancials==='function'?window.computeFinancialForecast(window.computeOverviewFinancials()):null;
 const takeHome=forecast?Number(forecast.monthlyIncome)||0:0;
 const committed=forecast?Number(forecast.monthlyCommittedOutgoings)||0:monthly;
 const ratio=takeHome>0?committed/takeHome*100:null;
 const after=takeHome-committed;
 const moneyText=value=>money(Math.max(0,Number(value)||0));
 const commitmentParts=[];
 const billsOnly=Math.max(0,(Number(forecast?.monthlyBills)||monthly)-(Number(forecast?.monthlyRentPaid)||0));
 if(billsOnly>0)commitmentParts.push('Bills '+moneyText(billsOnly));
 if(Number(forecast?.monthlyRentPaid)>0)commitmentParts.push('Rent '+moneyText(forecast.monthlyRentPaid));
 if(Number(forecast?.monthlyMortgagePayments)>0)commitmentParts.push('Mortgage '+moneyText(forecast.monthlyMortgagePayments));
 if(Number(forecast?.monthlyPropertyCosts)>0)commitmentParts.push('Property charges '+moneyText(forecast.monthlyPropertyCosts));
 if(!commitmentParts.length&&monthly>0)commitmentParts.push('Bills '+moneyText(monthly));
 const debtRows=(S.debts||[]).filter(d=>d&&appliesToUser(d)&&!(/student/i.test(String(d.type||'')+' '+String(d.name||'')))&&Number(d.remaining??d.total)>0);
 const debtRemaining=debtRows.reduce((sum,d)=>sum+Math.max(0,Number(d.remaining??d.total)||0),0);
 const debtMonthly=forecast?Math.max(0,Number(forecast.monthlyDebtPayments)||0):debtRows.reduce((sum,d)=>sum+Math.max(0,Number(d.monthly)||0),0);
 const debtMonths=debtMonthly>0?Math.ceil(debtRemaining/debtMonthly):null;
 const pensionAccounts=(S.accounts||[]).filter(a=>a.type==='pension'&&(!isSinglePerson||Number(a.person||0)===0));
 const pension=pensionAccounts.reduce((n,a)=>n+Math.max(0,Number(a.balance)||0),0);
 const pensionMonthly=pensionAccounts.reduce((n,a)=>{
  const linked=a.salaryId?(S.salaries||[]).find(s=>String(s.id??`${s.person||0}|${s.employer||''}|${s.startDate||''}`)===String(a.salaryId)):null;
  const salary=linked?Number(linked.gross)||0:Number(a.salary)||0;
  const empP=linked?Number(linked.pensionPct)||0:Number(a.empP)||0;
  const erP=linked?Number(linked.employerPension)||0:Number(a.erP)||0;
  return n+(Number(a.fixedM)||0)+(salary?salary*(empP+erP)/1200:0);
 },0);
 const projection=pension
  ? (typeof proj==='function' ? proj(pension,pensionMonthly*12,10,5).at(-1) : (()=>{let pot=pension;for(let year=0;year<10;year++)pot=pot*1.05+pensionMonthly*12;return Math.round(pot);})())
  : 0;
 const cards=[];
 cards.push('<div class="insight-priority"><div class="stat-label">Costs vs take-home</div><div class="stat-val">'+(ratio===null?'Add salary':ratio.toFixed(1)+'%')+'</div><div class="stat-sub">'+(ratio===null?'Add an active salary record for an estimate':moneyText(committed)+' per month')+'</div><div class="insight-detail">'+(commitmentParts.length?commitmentParts.join(' · '):'No recurring bills, rent or mortgage recorded')+'</div></div>');
 cards.push('<div><div class="stat-label">Recurring bills</div><div class="stat-val val">'+money(monthly)+'</div><div class="stat-sub">'+recurring.length+' bills · '+money(annual)+'/yr</div></div>');
 if(debtRows.length||debtMonthly>0)cards.push('<div><div class="stat-label">Debt payments</div><div class="stat-val val">'+money(debtMonthly)+'/mo</div><div class="stat-sub">'+money(debtRemaining)+' remaining'+(debtMonths!==null?' · approx. '+debtMonths+' months at current payments':'')+'</div></div>');
 if(pensionAccounts.length)cards.push('<div class="pension-insight-card"><div class="stat-label">Pension balances</div><div class="stat-val pension-insight-value">'+money(pension)+'</div><div class="stat-sub">'+(pension?'10-year estimate incl. current contributions at 5%: '+money(projection):'No pension balance recorded')+'</div></div>');
 panel.innerHTML='<div class="card-header"><span class="card-title">Monthly commitments &amp; planning</span></div><div class="summary-grid insight-grid" style="margin:0">'+cards.join('')+'</div><p class="text-xs text-muted2" style="margin:10px 0 0">Monthly costs use active recurring bills and your recorded personal share of shared commitments. Debt payoff months are a simple estimate and exclude future interest changes.</p>';
}
function billSummary(){
 const root=document.getElementById('billsPageStructure');if(!root)return;
 let panel=document.getElementById('billCostSummary');
 if(!panel){panel=document.createElement('section');panel.id='billCostSummary';panel.className='card';panel.style.margin='12px 0';(root.querySelector('#billsPersonTabs')||root.firstElementChild)?.insertAdjacentElement('afterend',panel);}
 const recurring=(S.bills||[]).filter(b=>b&&b.occurrence!=='one-off'),m=recurring.reduce((n,b)=>n+monthlyBillCost(b),0),y=recurring.reduce((n,b)=>n+annualBillCost(b),0);
 panel.innerHTML='<div class="flex-row-between flex-wrap gap-8"><div><div class="stat-label">Monthly equivalent</div><div class="stat-val val">'+money(m)+'</div></div><div><div class="stat-label">Annual equivalent</div><div class="stat-val val">'+money(y)+'</div></div><div><div class="stat-label">Recurring bills</div><div class="stat-val">'+recurring.length+'</div></div></div><p class="text-xs text-muted2" style="margin:8px 0 0">Different payment frequencies are converted to comparable monthly and yearly totals; one-off costs are excluded.</p>';
}
function install(){
 if(typeof window.renderSettings==='function'&&!window.renderSettings._ft){const f=window.renderSettings;const w=function(...a){const r=f.apply(this,a);safetyPanel();return r;};w._ft=true;window.renderSettings=w;}
 if(typeof window.renderOverview==='function'&&!window.renderOverview._ft){const f=window.renderOverview;const w=function(...a){const r=f.apply(this,a);dashboardInsights();return r;};w._ft=true;window.renderOverview=w;dashboardInsights();}
 if(typeof window.renderBills==='function'&&!window.renderBills._ft){const f=window.renderBills;const w=function(...a){const r=f.apply(this,a);billSummary();return r;};w._ft=true;window.renderBills=w;}
}
window.financeTools={monthlyBillCost,annualBillCost,selectCurrentSalary,selectCurrentSalaries,projectPensionPot,splitShares};
window.addEventListener('DOMContentLoaded',install);install();
