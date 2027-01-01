export function monthlyBillCost(bill) {
 const amount=Number(bill?.amount)||0, factors={weekly:52/12,fortnightly:26/12,monthly:1,quarterly:1/3,annually:1/12,'one-off':0};
 return amount*(factors[bill?.occurrence||'monthly']??1);
}
export function annualBillCost(bill){return monthlyBillCost(bill)*12;}
export function splitShares(total,shares=[]){
 const amount=Number(total);
 if(!Number.isFinite(amount)||amount<0)throw new Error('Total must be a non-negative number.');
 if(!Array.isArray(shares)||!shares.length||shares.some(v=>!Number.isFinite(Number(v))||Number(v)<0))throw new Error('Enter valid non-negative shares.');
 const cents=shares.map(v=>Math.round(Number(v)*100));
 if(cents.reduce((a,b)=>a+b,0)!==Math.round(amount*100))throw new Error('Split shares must add up to the bill total.');
 return cents.map(v=>v/100);
}
export function selectCurrentSalary(records = [], date = new Date()) {
 return selectCurrentSalaries(records, date)[0] || null;
}
export function projectPensionPot(balance,monthlyContribution,years,annualGrowthPct=5){
 let pot=Math.max(0,Number(balance)||0);const monthly=Math.max(0,Number(monthlyContribution)||0);
 const months=Math.max(0,Math.min(1200,Math.round((Number(years)||0)*12)));
 const rate=Math.pow(1+Number(annualGrowthPct||0)/100,1/12)-1;
 for(let i=0;i<months;i++)pot=pot*(1+rate)+monthly;
 return Math.round(pot*100)/100;
}
const FINANCE_COLLECTIONS = [
 'holdings', 'closedHoldings', 'accounts', 'debts', 'goals',
 'salaries', 'bills', 'properties', 'transactions', 'invoices',
 'dividends', 'creditScores', 'watchlist', 'netWorthHistory'
];

export function isFinanceSnapshot(value) {
 if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
 if (value.settings != null && (typeof value.settings !== 'object' || Array.isArray(value.settings))) return false;
 if (value.premiumBonds != null && (typeof value.premiumBonds !== 'object' || Array.isArray(value.premiumBonds))) return false;
 return FINANCE_COLLECTIONS.filter(key => Array.isArray(value[key])).length >= 2;
}

export function selectCurrentSalaries(records = [], date = new Date()) {
 const today = date instanceof Date ? [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-') : String(date).slice(0, 10);
 const people = new Map();
 for (const record of records.filter(Boolean)) {
  const start = record.startDate || '';
  const end = record.endDate || (record.ongoing === false ? '' : '9999-12-31');
  if ((start && start > today) || !end || end < today) continue;
  const key = record.person ?? 0;
  const current = people.get(key);
  if (!current || (record.startDate || '') > (current.startDate || '')) people.set(key, record);
 }
 return [...people.values()];
}
