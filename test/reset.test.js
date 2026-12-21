import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resetLedger } from '../src/ledger.js';
import { renderPage } from '../src/views.js';

test('Erasing requires the exact confirmation word', async () => {
  await assert.rejects(resetLedger(''), /Type RESET/);
  await assert.rejects(resetLedger('reset'), /Type RESET/);
});
test('Settings includes the erase option', () => {
  const html=renderPage({wallets:[],goals:[],allocations:[],transactions:[],budgets:[]},
    {page:'Settings',dark:false});
  assert.ok(html.includes('reset-ledger'));
});
