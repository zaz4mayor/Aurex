import { test } from 'node:test';
import assert from 'node:assert/strict';
import { budgetSpent, recurringBudgets, daysInMonth, monthlyBudgetSummary } from '../src/budgets.js';

const budgets = [
  {id:1,recurring:true,category:'Food',limit:30000},
  {id:2,recurring:true,category:'Transport',limit:10000},
  {id:3,date:'2026-12-01',month:'2026-12',category:'Food',limit:500000}
];
const entries = [
  {type:'expense',category:'Food',amount:25000,date:'2026-12-01T12:00:00.000Z'},
  {type:'expense',category:'Food',amount:5000,date:'2026-12-02T12:00:00.000Z'},
  {type:'transfer',amount:100000,fee:1500,date:'2026-12-02T12:00:00.000Z'}
];
test('Daily limit applies on any day and spending matches the date',()=>{
  assert.equal(budgetSpent(budgets[0],entries,'2026-12-01'),25000);
  assert.equal(budgetSpent(budgets[0],entries,'2026-12-02'),5000);
  assert.equal(budgetSpent({...budgets[0],category:'Transfer fees'},entries,'2026-12-02'),1500);
});
test('Monthly totals use the number of days and exclude old budgets',()=>{
  assert.equal(recurringBudgets(budgets).length,2);
  assert.equal(daysInMonth('2028-02'),29);
  assert.equal(daysInMonth('2026-02'),28);
  const summary=monthlyBudgetSummary(budgets,entries,'2026-12');
  assert.equal(summary.days,31);
  assert.equal(summary.planned,1240000);
  assert.equal(summary.spent,30000);
  assert.equal(summary.categories[0].planned,930000);
});
