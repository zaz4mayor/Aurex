import { test } from 'node:test';
import assert from 'node:assert/strict';
import { walletColor, walletInk, defaultWalletColor } from '../src/wallet-colors.js';
import { renderPage } from '../src/views.js';

test('Wallet colors accept hex values and safely handle older colors',()=>{
  assert.equal(walletColor('#123abc'),'#123abc');
  assert.equal(walletColor('green'),'#24966b');
  assert.equal(walletColor('red; background:url(x)'),defaultWalletColor);
  assert.equal(walletInk('#000000'),'#ffffff');
  assert.equal(walletInk('#ffff00'),'#18202b');
});
test('Balance panel switches to the selected wallet and its color',()=>{
  const data={wallets:[{id:1,name:'GoPay',balance:100,color:'#112233'},
    {id:2,name:'OVO',balance:200,color:'#ffff00'}],
    transactions:[],goals:[],allocations:[],budgets:[]};
  const html=renderPage(data,{page:'Overview',overviewWallet:'2'});
  assert.ok(html.includes('--wallet-color:#ffff00'));
  assert.ok(html.includes('GoPay'));
  assert.ok(html.includes('OVO'));
  assert.ok(html.includes('aria-pressed="true"'));
});
