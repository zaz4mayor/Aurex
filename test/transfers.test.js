import { test } from 'node:test';
import assert from 'node:assert/strict';
import { walletChange, reportingEntries } from '../src/balances.js';
import { filteredEntries, renderPage } from '../src/views.js';

const transfer = { id:1, type:'transfer', category:'Transfer', walletId:1, toWalletId:2,
  amount:100000, fee:2500, date:'2026-12-01T12:00:00.000Z' };

test('Transfer debits the source including fee and credits the destination', () => {
  assert.equal(walletChange(transfer,1),-102500);
  assert.equal(walletChange(transfer,2),100000);
  assert.equal(walletChange(transfer,3),0);
  assert.equal(walletChange({...transfer,fee:0},1),-100000);
});
test('Only the fee appears as spending in reports', () => {
  const rows=reportingEntries([transfer,{type:'income',amount:5000}]);
  assert.equal(rows[0].type,'expense');
  assert.equal(rows[0].category,'Transfer fees');
  assert.equal(rows[0].amount,2500);
  assert.equal(rows[1].type,'income');
  assert.deepEqual(reportingEntries([{...transfer,fee:0}]),[]);
});
test('Transfers can be found from either wallet and render in history', () => {
  const data={transactions:[transfer],wallets:[{id:1,name:'Wallet A'},{id:2,name:'Wallet B'}],
    goals:[],allocations:[],budgets:[]};
  const filters={search:'',type:'transfer',wallet:'2',category:'all',from:'',to:''};
  assert.equal(filteredEntries(data,filters).length,1);
  const html=renderPage(data,{page:'Transactions',filters});
  assert.ok(html.includes('Wallet A → Wallet B'));
  assert.ok(html.includes('class="transfer-fee"'));
  assert.ok(html.includes('−'));
});
