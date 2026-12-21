import { test } from 'node:test';
import assert from 'node:assert/strict';
import { safeWalletLink, walletLaunch } from '../src/wallet-links.js';

test('Wallet defaults use the documented links and label the website fallback',()=>{
  assert.equal(walletLaunch({name:'GoPay'}).url,'https://app.gopay.co.id/');
  assert.equal(walletLaunch({name:'ShopeePay'}).url,'shopeepayid://');
  assert.equal(walletLaunch({name:'OVO'}).label,'Visit OVO website');
  assert.equal(walletLaunch({name:'Cash'}),null);
});
test('Custom links reject unsafe protocols and credentials',()=>{
  assert.equal(safeWalletLink('javascript:alert(1)'),'');
  assert.equal(safeWalletLink('https://user:pass@example.com/'),'');
  assert.equal(walletLaunch({name:'Cash',appLink:'https://example.com/'}).url,'https://example.com/');
});
