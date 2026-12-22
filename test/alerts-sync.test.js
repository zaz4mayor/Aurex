import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAlerts, trackAlertDates } from '../src/alerts.js';
import { adjustmentTotal, makeAdjustment } from '../src/wallet-sync.js';
import { reportingEntries } from '../src/balances.js';

test('Active alert dates survive renders and reset after an alert clears', () => {
  const first='2026-12-22T01:00:00Z', later='2026-12-23T01:00:00Z';
  const dates=trackAlertDates([{id:'a'}],{},first);
  assert.deepEqual(trackAlertDates([{id:'a'},{id:'b'}],dates,later),{a:first,b:later});
  const cleared=trackAlertDates([],dates,later);
  assert.deepEqual(trackAlertDates([{id:'a'}],cleared,later),{a:later});
});

test('Sync records the difference and keeps corrections separate from spending', () => {
  const wallet={balance:50000,adjustments:[{delta:2000}]};
  const adjustment=makeAdjustment(wallet,42000,'2026-12-22T00:00:00Z');
  assert.equal(adjustment.delta,-8000);
  assert.equal(adjustment.previous,50000);
  assert.equal(adjustmentTotal({...wallet,adjustments:[...wallet.adjustments,adjustment]}),-6000);
  assert.deepEqual(reportingEntries([]),[]);
  for (const invalid of [-1,1.5,NaN,Infinity]) assert.throws(()=>makeAdjustment(wallet,invalid));
});

test('Alerts cover daily limits, spendable balances, savings and plans', () => {
  const data={
    wallets:[{id:1,name:'GoPay',balance:9000}],
    transactions:[{type:'expense',category:'Food',amount:8500,date:'2026-12-22T12:00:00Z'}],
    budgets:[{id:2,category:'Food',limit:10000,recurring:true}],
    goals:[{id:3,name:'Laptop',walletId:1,target:20000,openingSaved:5000}],
    allocations:[{goalId:3,walletId:1,mode:'reserve',amount:1000}]
  };
  const alerts=buildAlerts(data,'2026-12-22',String);
  assert.deepEqual(alerts.map(a=>a.id),[
    'budget:2:2026-12-22:near','balance:1:2026-12-22:low','milestone:3:25','plan:3:1000'
  ]);
  assert.equal(buildAlerts(data,'2026-12-23',String).some(a=>a.id.startsWith('budget:')),false);
  assert.equal(buildAlerts(data,'2026-12-22',String,{budgets:false,lowBalance:false,savings:false}).length,0);
});

test('Exceeded alerts get a new ID after a warning', () => {
  const data={wallets:[],goals:[],allocations:[],
    budgets:[{id:1,category:'Food',limit:100,recurring:true}],
    transactions:[{type:'expense',category:'Food',amount:101,date:'2026-12-22'}]};
  assert.equal(buildAlerts(data,'2026-12-22',String)[0].id,'budget:1:2026-12-22:over');
});
