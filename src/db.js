import Dexie from 'dexie';
import { walletChange } from './balances.js';
import { adjustmentTotal } from './wallet-sync.js';

export const db = new Dexie('moneyTrackerCozy');

db.version(1).stores({
  transactions: '++id, type, category, date, walletId',
  wallets: '++id, name',
  goals: '++id, name',
  settings: 'key'
});

db.version(2).stores({
  transactions: '++id, type, category, date, walletId',
  wallets: '++id, name',
  goals: '++id, name',
  settings: 'key'
}).upgrade(async tx => {
  const wallets = await tx.table('wallets').toArray();
  const entries = await tx.table('transactions').toArray();
  for (const wallet of wallets) {
    if (wallet.openingBalance == null) {
      const net = entries.filter(entry => entry.walletId === wallet.id).reduce((sum, entry) =>
        sum + (entry.type === 'income' ? Number(entry.amount) : -Number(entry.amount)), 0);
      await tx.table('wallets').update(wallet.id, { openingBalance: Number(wallet.balance || 0) - net });
    }
  }
});

db.version(3).stores({
  transactions: '++id, type, category, date, walletId',
  wallets: '++id, name',
  goals: '++id, name',
  settings: 'key',
  allocations: '++id, goalId, walletId, date',
  budgets: '++id, month, category, [month+category]'
}).upgrade(async tx => {
  // Preserve the saved amounts already present in v2 as opening progress.
  const goals = await tx.table('goals').toArray();
  for (const goal of goals) {
    if (goal.openingSaved == null) {
      await tx.table('goals').update(goal.id, { openingSaved: Number(goal.saved || 0) });
    }
  }
});

export async function seed() {
  await db.transaction('rw', db.settings, db.wallets, db.goals, db.transactions, async () => {
    if (await db.settings.get('ledgerInitialized')) return;
    const existing = await db.wallets.count() + await db.goals.count() + await db.transactions.count();
    if (!existing) {
      await db.wallets.add({ name: 'Cash', openingBalance: 0, balance: 0, color: 'amber' });
    }
    await db.settings.put({ key: 'ledgerInitialized', value: true });
  });
}

export async function recalculateWallet(walletId) {
  const wallet = await db.wallets.get(walletId);
  if (!wallet) return;
  const entries = await db.transactions.toArray();
  const delta = entries.reduce((sum, entry) => sum + walletChange(entry, walletId), 0);
  wallet.balance = Number(wallet.openingBalance ?? wallet.balance ?? 0) + delta + adjustmentTotal(wallet);
  await db.wallets.put(wallet);
}
