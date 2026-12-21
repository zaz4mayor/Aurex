import { test } from 'node:test';
import assert from 'node:assert/strict';
import { goalSaved, goalWalletId, goalBreakdown, walletAvailable } from '../src/savings.js';
import { reservedTotal, savingsPlans } from '../src/savings.js';

test('Savings show gross allocation, withdrawals and the actual balance', () => {
  const goal={id:1,walletId:2,openingSaved:0};
  const rows=[
    {goalId:1,walletId:2,mode:'add',amount:500000},
    {goalId:1,walletId:2,mode:'add',amount:50000},
    {goalId:1,walletId:2,mode:'remove',amount:530000},
    {goalId:1,walletId:2,mode:'remove',amount:20000}
  ];
  assert.equal(goalSaved(goal,rows),0);
  assert.deepEqual(goalBreakdown(goal,rows)[0],{
    walletId:2,allocated:550000,withdrawn:550000,opening:0,saved:0
  });
  assert.equal(walletAvailable({id:2,balance:1000000},rows,[goal]),1000000);
});
test('Opening savings reduce available wallet money once', () => {
  const goal={id:1,walletId:2,openingSaved:100};
  const rows=[{goalId:1,walletId:2,mode:'add',amount:50}];
  assert.equal(goalSaved(goal,rows),150);
  assert.equal(walletAvailable({id:2,balance:1000},rows,[goal]),850);
});
test('Legacy goals retain their wallet breakdown', () => {
  const goal={id:1};
  const rows=[{goalId:1,walletId:2,mode:'add',amount:50},
    {goalId:1,walletId:3,mode:'add',amount:70}];
  assert.equal(goalWalletId(goal,rows),null);
  assert.equal(goalSaved(goal,rows),120);
  assert.equal(goalBreakdown(goal,rows).length,2);
  assert.equal(goalWalletId(goal,rows.slice(0,1)),2);
});
test('Planning reduces source spendable money without claiming it is already saved', () => {
  const goal={id:1,walletId:2,openingSaved:0};
  const rows=[{goalId:1,walletId:1,mode:'reserve',amount:200000}];
  assert.equal(goalSaved(goal,rows),0);
  assert.equal(walletAvailable({id:1,balance:1000000},rows,[goal]),800000);
  assert.deepEqual(savingsPlans(goal,rows),[{walletId:1,amount:200000}]);
  rows.push({goalId:1,walletId:1,mode:'release',amount:200000},
    {goalId:1,walletId:2,mode:'add',amount:200000});
  assert.equal(reservedTotal(rows),0);
  assert.equal(goalSaved(goal,rows),200000);
  assert.equal(walletAvailable({id:1,balance:800000},rows,[goal]),800000);
  assert.equal(walletAvailable({id:2,balance:200000},rows,[goal]),0);
});
