import { test } from 'node:test';
import assert from 'node:assert/strict';
import { walletSummary, balanceForecast } from '../src/forecast.js';

const wallets=[{id:1,balance:1000000},{id:2,balance:200000}];
const goals=[{id:1,walletId:2,openingSaved:0}];
const allocations=[
  {goalId:1,walletId:1,mode:'reserve',amount:200000},
  {goalId:1,walletId:2,mode:'add',amount:100000}
];
const budgets=[{recurring:true,limit:30000},{recurring:true,limit:10000},{month:'2026-12',limit:500000}];
test('Wallet summaries separate saved, planned and spendable money',()=>{
  assert.deepEqual(walletSummary(wallets[0],allocations,goals),{
    balance:1000000,planned:200000,saved:0,spendable:800000
  });
  assert.equal(walletSummary(wallets[1],allocations,goals).saved,100000);
});
test('Forecast uses recurring daily limits for the selected wallet or all wallets',()=>{
  const date=new Date(2026,11,28,12);
  const forecast=balanceForecast(wallets,allocations,goals,budgets,'1',7,date);
  assert.equal(forecast.start,800000);
  assert.equal(forecast.daily,40000);
  assert.equal(forecast.end,520000);
  assert.equal(forecast.points.length,8);
  assert.equal(balanceForecast(wallets,allocations,goals,budgets,'all',30,date).end,-300000);
});
test('Unlinked opening savings reduce the overall forecast',()=>{
  const forecast=balanceForecast(wallets,[],[{id:1,openingSaved:100000}],budgets,'all',7,new Date());
  assert.equal(forecast.start,1100000);
});
