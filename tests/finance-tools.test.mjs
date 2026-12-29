import test from 'node:test';
import assert from 'node:assert/strict';
import {monthlyBillCost,annualBillCost,splitShares,selectCurrentSalary,selectCurrentSalaries,projectPensionPot,isFinanceSnapshot} from '../core/finance-utils.js';
test('normalises bill frequencies',()=>{assert.equal(monthlyBillCost({amount:30,occurrence:'quarterly'}),10);assert.equal(annualBillCost({amount:120,occurrence:'annually'}),120);assert.equal(monthlyBillCost({amount:100,occurrence:'one-off'}),0);});
test('checks split amounts to the penny',()=>{assert.deepEqual(splitShares(100,[25,75]),[25,75]);assert.throws(()=>splitShares(100,[25,70]),/add up/);assert.throws(()=>splitShares(100,[-1,101]),/valid/);});
test('selects salary effective on date',()=>{const a=[{role:'Old',startDate:'2020-01-01',endDate:'2024-12-31'},{role:'Current',startDate:'2025-01-01'}];assert.equal(selectCurrentSalary(a,'2026-01-01').role,'Current');assert.equal(selectCurrentSalary(a,'2023-01-01').role,'Old');});
test('projects monthly compound pension growth',()=>{assert.equal(projectPensionPot(1000,0,0,5),1000);assert.ok(projectPensionPot(1000,100,10,5)>13000);assert.equal(projectPensionPot(-1,-2,1,5),0);});
test('validates backup snapshots',()=>{assert.equal(isFinanceSnapshot({bills:[],accounts:[]}),true);assert.equal(isFinanceSnapshot({hello:'world'}),false);});

test('selects only salary records effective today, one per person',()=>{
 const rows=[
  {person:0,role:'Ended',startDate:'2020-01-01',endDate:'2024-12-31'},
  {person:0,role:'Current',startDate:'2025-01-01'},
  {person:1,role:'Future',startDate:'2027-01-01'}
 ];
 assert.deepEqual(selectCurrentSalaries(rows,'2026-12-29').map(x=>x.role),['Current']);
 assert.equal(selectCurrentSalary(rows,'2026-12-29').role,'Current');
});
