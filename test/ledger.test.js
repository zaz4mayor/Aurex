import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sum, goalSaved, walletAvailable, allocationTotal } from '../src/ledger.js';
import { filteredEntries, renderPage, pages, escapeHtml, monthNow } from '../src/views.js';

const data = {
  wallets: [{id:1,name:'Cash',balance:900,openingBalance:1000}],
  transactions: [
    {id:1,walletId:1,type:'expense',amount:100,category:'Food',note:'Lunch',date:monthNow()+'-02'},
    {id:2,walletId:1,type:'income',amount:500,category:'Gift',note:'',date:monthNow()+'-01'}
  ],
  goals:[{id:1,name:'Laptop',target:2000,openingSaved:0}],
  allocations:[{id:1,goalId:1,walletId:1,amount:200,mode:'add'},
    {id:2,goalId:1,walletId:1,amount:50,mode:'remove'}],
  budgets:[{id:1,month:monthNow(),category:'Food',limit:200}]
};
const filters={search:'',type:'all',wallet:'all',category:'all',from:'',to:''};

test('Savings allocations change available money without spending wallet balance',()=>{
  assert.equal(allocationTotal(data.allocations),150);
  assert.equal(goalSaved(data.goals[0],data.allocations),150);
  assert.equal(walletAvailable(data.wallets[0],data.allocations),750);
  assert.equal(sum(data.transactions),600);
});
test('History filters combine search, type, wallet, category and dates',()=>{
  assert.deepEqual(filteredEntries(data,{...filters,search:'lunch',type:'expense',wallet:'1',category:'Food',from:monthNow()+'-02'}).map(t=>t.id),[1]);
  assert.equal(filteredEntries(data,{...filters,type:'income',category:'Food'}).length,0);
  assert.equal(filteredEntries(data,{...filters,to:monthNow()+'-01'}).length,1);
});
test('All screens render with data and with an empty ledger',()=>{
  for (const page of pages) {
    const state={page,filters,dark:false,budgetMonth:monthNow(),insightsMonth:monthNow()};
    assert.ok(renderPage(data,state).length>0,page);
    assert.ok(renderPage({wallets:[],transactions:[],goals:[],allocations:[],budgets:[]},state).length>0,page);
  }
});
test('User text is escaped before rendering',()=>{
  assert.equal(escapeHtml('<script>'), '&lt;script&gt;');
  const html=renderPage({...data,wallets:[{id:1,name:'<script>',balance:0}]},{page:'Wallets'});
  assert.ok(!html.includes('<script>'));
});
