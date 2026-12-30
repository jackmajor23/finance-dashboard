import {monthlyBillCost,annualBillCost,selectCurrentSalary,selectCurrentSalaries,projectPensionPot,isFinanceSnapshot,splitShares} from './finance-utils.js';
const KEY='wealth-dashboard-v4', BACKUPS=KEY+':backups';
const money=n=>((typeof S !== 'undefined' ? S.settings?.currency : null)||'£')+(Number(n)||0).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2});
function exportBackup(){
 if(typeof S === 'undefined'||!isFinanceSnapshot(S))return window.toast?.('No finance data available to back up.');
 const blob=new Blob([JSON.stringify({app:'Finance Tracker',version:1,exportedAt:new Date().toISOString(),data:S},null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='finance-tracker-backup-'+new Date().toISOString().slice(0,10)+'.json';a.click();URL.revokeObjectURL(url);
}
async function importBackup(file){
 if(!file)return;
 try{
  const parsed=JSON.parse(await file.text()),data=parsed?.data||parsed;
  if(!isFinanceSnapshot(data))throw new Error('This file is not a valid Finance Tracker backup.');
  if(!confirm('Replace the data on this device? Your current data will be saved as an automatic restore point first.'))return;
  const old=localStorage.getItem(KEY),backups=JSON.parse(localStorage.getItem(BACKUPS)||'[]');
  if(old)backups.unshift({savedAt:new Date().toISOString(),data:JSON.parse(old)});
  localStorage.setItem(BACKUPS,JSON.stringify(backups.slice(0,5)));localStorage.setItem(KEY,JSON.stringify(data));location.reload();
 }catch(e){window.toast?.(e.message||'Could not import backup.');}
}
function restorePrevious(){
 const backups=JSON.parse(localStorage.getItem(BACKUPS)||'[]'),b=backups[0];
 if(!b||!isFinanceSnapshot(b.data))return window.toast?.('No valid automatic restore point available.');
 if(!confirm('Restore the automatic backup from '+new Date(b.savedAt).toLocaleString('en-GB')+'? Current data will be backed up first.'))return;
 const old=localStorage.getItem(KEY);if(old)backups.unshift({savedAt:new Date().toISOString(),data:JSON.parse(old)});
 localStorage.setItem(BACKUPS,JSON.stringify(backups.slice(0,5)));localStorage.setItem(KEY,JSON.stringify(b.data));location.reload();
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
 const list=JSON.parse(localStorage.getItem(BACKUPS)||'[]'),meta=panel.querySelector('#ftBackupMeta');
 if(meta)meta.textContent=list.length?list.length+' restore point(s); latest '+new Date(list[0].savedAt).toLocaleString('en-GB'):'No automatic restore point yet — one is created after your next save.';
 let conflictBox=panel.querySelector('#ftSyncConflict');
 const conflict=window.vaultSync?.readPendingConflict?.();
 if(conflict){
  if(!conflictBox){
   conflictBox=document.createElement('div');conflictBox.id='ftSyncConflict';conflictBox.className='tx-advanced-filter';conflictBox.style.marginTop='14px';
   conflictBox.innerHTML='<strong>Sync conflict needs your choice</strong><p class="text-sm text-muted2">This device and the cloud have different saved versions. Neither copy has been discarded. Choose which version should become the main copy.</p><div class="flex-row gap-8 flex-wrap"><button type="button" class="btn btn-primary" id="ftKeepDevice">Keep this device</button><button type="button" class="btn btn-secondary" id="ftUseCloud">Use cloud copy</button><button type="button" class="btn btn-secondary" id="ftExportConflict">Download both copies</button></div>';
   panel.appendChild(conflictBox);
   const resolve=async choice=>{try{await window.vaultSync.resolveConflict(choice);conflictBox.remove();window.toast?.(choice==='local'?'This device is now the synced copy':'Cloud copy restored and synced');}catch(error){window.toast?.(error.message||'Could not resolve sync conflict');}};
   conflictBox.querySelector('#ftKeepDevice').onclick=()=>resolve('local');
   conflictBox.querySelector('#ftUseCloud').onclick=()=>resolve('cloud');
   conflictBox.querySelector('#ftExportConflict').onclick=()=>{
    const blob=new Blob([JSON.stringify({app:'Finance Tracker sync conflict',exportedAt:new Date().toISOString(),local:conflict.local,cloud:conflict.cloud},null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='finance-tracker-sync-conflict.json';a.click();URL.revokeObjectURL(url);
   };
  }
 } else if(conflictBox) conflictBox.remove();
}
function dashboardInsights(){
 const page=document.getElementById('page-overview'),summary=document.getElementById('summarycards');if(!page||!summary||typeof S === 'undefined')return;
 let panel=document.getElementById('financeInsights');
 if(!panel){panel=document.createElement('section');panel.id='financeInsights';panel.className='card';panel.style.margin='0 0 16px';summary.insertAdjacentElement('afterend',panel);}
 const recurring=(S.bills||[]).filter(b=>b&&b.occurrence!=='one-off'),monthly=recurring.reduce((n,b)=>n+monthlyBillCost(b),0),annual=recurring.reduce((n,b)=>n+annualBillCost(b),0);
 const activeSalaries=selectCurrentSalaries(S.salaries||[]);
 const net=activeSalaries.reduce((sum,sal)=>sum+(typeof window.calcUKTax==='function'?window.calcUKTax(Number(sal.gross||sal.salary||0),Number(sal.pensionPct||0),Number(sal.bonus||0)).takeHomeMonthly:0),0);
 const ratio=net?Math.round(monthly/net*100):null;
 const pensionAccounts=(S.accounts||[]).filter(a=>a.type==='pension');
 const pension=pensionAccounts.reduce((n,a)=>n+Number(a.balance||0),0);
 const pensionMonthly=pensionAccounts.reduce((n,a)=>n+(Number(a.fixedM)||0)+(Number(a.salary)?Number(a.salary)*(Number(a.empP||0)+Number(a.erP||0))/1200:((Number(a.contrib)||0)/12)),0);
 const projection=pension?projectPensionPot(pension,pensionMonthly,10,5):0;
 panel.innerHTML='<div class="card-header"><span class="card-title">Monthly commitments & planning</span></div><div class="summary-grid" style="margin:0"><div><div class="stat-label">Recurring bills</div><div class="stat-val val">'+money(monthly)+'</div><div class="stat-sub">'+recurring.length+' bills · '+money(annual)+'/yr</div></div><div><div class="stat-label">Bills vs take-home</div><div class="stat-val">'+(ratio===null?'Add salary':ratio+'%')+'</div><div class="stat-sub">'+(ratio===null?'Add an active salary record for an estimate':money(net-monthly)+' after bills')+'</div></div><div><div class="stat-label">Pension balances in accounts</div><div class="stat-val val">'+money(pension)+'</div><div class="stat-sub">'+(pension?'10-year estimate incl. current contributions at 5%: '+money(projection):'Add pension accounts to include them')+'</div></div></div><p class="text-xs text-muted2" style="margin:10px 0 0">Estimates only. Pension projection assumes no further contributions and steady nominal growth; fees, inflation and tax are excluded.</p>';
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
