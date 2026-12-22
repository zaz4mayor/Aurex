import { db, recalculateWallet } from './db.js';

import { walletChange } from './balances.js';
import { adjustmentTotal, makeAdjustment } from './wallet-sync.js';
import { allocationTotal, goalSaved, walletAvailable, goalWalletId, goalBreakdown, reservedTotal } from './savings.js';
export { allocationTotal, goalSaved, walletAvailable } from './savings.js';

// Read everything the screen needs in one database transaction.
export function readLedger() {
  return db.transaction('r', db.tables, async () => ({
    wallets: await db.wallets.toArray(),
    transactions: (await db.transactions.toArray()).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id),
    goals: await db.goals.toArray(),
    allocations: await db.allocations.toArray(),
    budgets: await db.budgets.toArray(),
    alertPreferences: (await db.settings.get('alertPreferences'))?.value,
    alertRead: (await db.settings.get('alertRead'))?.value || []
  }));
}

export async function syncWallet(id, actual) {
  return db.transaction('rw', db.wallets, db.transactions, async () => {
    await recalculateWallet(id);
    const wallet = await db.wallets.get(id);
    if (!wallet) throw Error('Wallet not found.');
    const adjustment = makeAdjustment(wallet, actual);
    await db.wallets.update(id, {
      balance: actual,
      adjustments: [...(wallet.adjustments || []), adjustment]
    });
    return adjustment;
  });
}

export function saveAlertSetting(key, value) {
  return db.settings.put({ key, value });
}

export async function saveRecord(kind, values, id) {
  if (kind === 'transactions') {
    return db.transaction('rw', db.transactions, db.wallets, async () => {
      const old = id ? await db.transactions.get(id) : null;
      if (old?.savingsGoalId) throw Error('Undo this transfer from Savings goals first.');
      if (!await db.wallets.get(values.walletId)) throw Error('Choose a valid wallet.');
      if (values.type === 'transfer') {
        if (values.walletId === values.toWalletId || !await db.wallets.get(values.toWalletId)) {
          throw Error('Choose two different wallets.');
        }
        if (!Number.isFinite(values.fee) || values.fee < 0) throw Error('Enter a valid fee.');
      }
      if (id) await db.transactions.put({ ...old, ...values, id, toWalletId: values.toWalletId ?? null, fee: values.fee ?? 0 });
      else await db.transactions.add(values);
      const wallets = new Set([values.walletId, values.toWalletId, old?.walletId, old?.toWalletId]);
      for (const walletId of wallets) if (walletId) await recalculateWallet(walletId);
    });
  }
  if (kind === 'wallets') {
    return db.transaction('rw', db.wallets, db.transactions, async () => {
      if (id) {
        await db.wallets.update(id, values);
        await recalculateWallet(id);
      } else {
        await db.wallets.add({ ...values, balance: values.openingBalance });
      }
    });
  }
  if (kind === 'budgets') {
    const existing = await db.budgets.filter(b => b.recurring === true && b.category === values.category && b.id !== id).first();
    if (existing) throw Error('A daily limit for this category already exists.');
    // Clear old date fields when converting a previous budget.
    values = { ...values, recurring: true, date: null, month: null };
  }
  if (kind === 'goals') {
    return db.transaction('rw', db.goals, db.wallets, db.allocations, async () => {
      const wallet = await db.wallets.get(values.walletId);
      if (!wallet) throw Error('Choose an existing wallet.');
      const allocations = await db.allocations.toArray();
      const goals = await db.goals.toArray();
      const old = id ? goals.find(g => g.id === id) : null;
      if (old) {
        const balances = goalBreakdown(old, allocations);
        if (balances.some(b => b.saved > 0 && b.walletId !== wallet.id)) {
          throw Error('Take back the savings from the other wallet before changing this link.');
        }
        const linked = goalWalletId(old, allocations);
        if (linked && linked !== wallet.id && Number(old.openingSaved ?? old.saved ?? 0) > 0) {
          throw Error('This goal has an opening balance linked to its current wallet.');
        }
        if (!linked && walletAvailable(wallet, allocations, goals) < Number(old.openingSaved ?? old.saved ?? 0)) {
          throw Error('This wallet cannot cover the opening savings balance.');
        }
        if (walletAvailable(wallet, allocations, goals) < 0) throw Error('This wallet has insufficient available money.');
        await db.goals.update(id, values);
      } else {
        await db.goals.add({ ...values, openingSaved: 0, saved: 0 });
      }
    });
  }
  if (id) await db.table(kind).update(id, values);
  else await db.table(kind).add(values);
}

export async function deleteRecord(kind, id) {
  if (kind === 'transactions') {
    return db.transaction('rw', db.transactions, db.wallets, async () => {
      const entry = await db.transactions.get(id);
      if (entry?.savingsGoalId) throw Error('Undo this transfer from Savings goals first.');
      await db.transactions.delete(id);
      if (entry) await recalculateWallet(entry.walletId);
      if (entry?.type === 'transfer') await recalculateWallet(entry.toWalletId);
    });
  }
  if (kind === 'wallets') {
    if ((await db.transactions.toArray()).some(t => t.walletId === id || t.toWalletId === id) ||
        await db.allocations.where('walletId').equals(id).count() ||
        (await db.goals.toArray()).some(g => g.walletId === id)) {
      throw Error('Move or remove this wallet’s transactions and allocations first.');
    }
  }
  if (kind === 'goals') {
    if ((await db.transactions.toArray()).some(t => t.savingsGoalId === id) && id) {
      throw Error('Undo this goal’s recorded savings transfers before deleting it.');
    }
    return db.transaction('rw', db.goals, db.allocations, async () => {
      await db.allocations.where('goalId').equals(id).delete();
      await db.goals.delete(id);
    });
  }
  await db.table(kind).delete(id);
}

export function sum(items, field = 'amount') {
  return items.reduce((total, item) => total + Number(item[field] || 0), 0);
}
export async function addAllocation(goalId, walletId, amount, mode, date) {
  return db.transaction('rw', db.wallets, db.goals, db.allocations, async () => {
    const wallet = await db.wallets.get(walletId);
    const goal = await db.goals.get(goalId);
    if (!wallet || !goal || !['add','remove'].includes(mode) || !Number.isFinite(amount) || amount <= 0) {
      throw Error('Choose a valid wallet, goal and amount.');
    }
    const all = await db.allocations.toArray();
    const goals = await db.goals.toArray();
    const wallets = await db.wallets.toArray();
    const available = sum(wallets, 'balance') - goals.reduce((s, g) => s + goalSaved(g, all), 0) - reservedTotal(all);
    if (mode === 'add' && goalWalletId(goal, all) !== walletId) {
      throw Error('Link this goal to a wallet before adding money.');
    }
    if (mode === 'add' && (walletAvailable(wallet, all, goals) < amount || available < amount)) {
      throw Error('Not enough available money in this wallet.');
    }
    const allocated = goalBreakdown(goal, all).find(b => b.walletId === walletId)?.saved || 0;
    if (mode === 'remove' && allocated < amount) throw Error('This wallet has not allocated that much to this goal.');
    if (mode === 'add' && !goal.walletId) await db.goals.update(goalId, { walletId });
    await db.allocations.add({ goalId, walletId, amount, mode, date });
  });
}

// A plan reserves money in the source wallet until a transfer is recorded.
export async function saveSavingsPlan(goalId, walletId, amount, mode, date, fee = 0) {
  return db.transaction('rw', db.goals, db.wallets, db.allocations, db.transactions, async () => {
    const goal=await db.goals.get(goalId);
    const source=await db.wallets.get(walletId);
    const all=await db.allocations.toArray();
    const goals=await db.goals.toArray();
    const destinationId=goal && goalWalletId(goal,all);
    const destination=destinationId ? await db.wallets.get(destinationId) : null;
    if (!goal || !source || !destination || source.id===destination.id ||
        !Number.isFinite(amount) || amount<=0 || !Number.isFinite(fee) || fee<0) {
      throw Error('Choose a different source wallet and a valid amount.');
    }
    const pending=reservedTotal(all.filter(a=>a.goalId===goalId && a.walletId===walletId));
    const spendable=walletAvailable(source,all,goals);
    if (mode==='reserve') {
      if (amount>spendable) throw Error('This amount exceeds the spendable balance.');
      await db.allocations.add({goalId,walletId,amount,mode,date});
    } else if (mode==='release' || mode==='transfer') {
      if (amount>pending) throw Error('This amount exceeds the planned savings in this wallet.');
      if (mode==='transfer' && fee>spendable) throw Error('Not enough spendable money for the fee.');
      const releaseId=await db.allocations.add({goalId,walletId,amount,mode:'release',date});
      if (mode==='transfer') {
        const transactionId=await db.transactions.add({
          type:'transfer',category:'Transfer',walletId,toWalletId:destination.id,amount,fee,
          date:new Date(date+'T12:00:00').toISOString(),note:'Savings: '+goal.name,savingsGoalId:goalId
        });
        // Link all three records so an incorrect transfer can be undone together.
        await db.allocations.update(releaseId,{savingsTransferId:transactionId});
        await db.allocations.add({goalId,walletId:destination.id,amount,mode:'add',date,savingsTransferId:transactionId});
        await db.goals.update(goalId,{walletId:destination.id});
        await recalculateWallet(walletId);
        await recalculateWallet(destination.id);
      }
    } else throw Error('Invalid savings action.');
  });
}

export async function undoSavingsTransfer(id) {
  return db.transaction('rw', db.goals, db.wallets, db.allocations, db.transactions, async () => {
    const entry=await db.transactions.get(id);
    if (!entry?.savingsGoalId) throw Error('Savings transfer not found.');
    const all=await db.allocations.toArray();
    const goal=await db.goals.get(entry.savingsGoalId);
    const saved=goal && goalBreakdown(goal,all).find(b=>b.walletId===entry.toWalletId)?.saved;
    if (!goal || saved<entry.amount) throw Error('Take back later savings activity before undoing this transfer.');
    const linked=all.filter(a=>a.savingsTransferId===id);
    await db.allocations.bulkDelete(linked.map(a=>a.id));
    await db.transactions.delete(id);
    await recalculateWallet(entry.walletId);
    await recalculateWallet(entry.toWalletId);
  });
}

export async function backup() {
  return { version: 5, exportedAt: new Date().toISOString(), ...await readLedger() };
}

// Only call after the user has entered the confirmation word.
export async function resetLedger(confirmation) {
  if (confirmation !== 'RESET') throw Error('Type RESET to confirm.');
  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) await table.clear();
    // Prevent the starter wallet from returning on the next visit.
    await db.settings.put({ key: 'ledgerInitialized', value: true });
  });
}

export async function restore(data) {
  if (!data || !['wallets', 'transactions', 'goals'].every(k => Array.isArray(data[k]))) {
    throw Error('Invalid backup file.');
  }
  // Validate references before replacing anything. Older backups may lack opening balances.
  const wallets = data.wallets.map(w => {
    const net = data.transactions.reduce((s, t) => s + walletChange(t, w.id), 0);
    return { ...w, openingBalance: Number(w.openingBalance ?? (Number(w.balance || 0) - net - adjustmentTotal(w))) };
  });
  const validId = id => Number.isInteger(id) && id > 0;
  if (wallets.some(w => !validId(w.id) || !Number.isFinite(w.openingBalance) ||
        (w.adjustments != null && (!Array.isArray(w.adjustments) ||
          w.adjustments.some(a => !a || !Number.isSafeInteger(a.delta) || !Number.isFinite(Date.parse(a.date)))))) ||
      data.goals.some(g => !validId(g.id)) ||
      data.transactions.some(t => !validId(t.id) || !wallets.some(w => w.id === t.walletId) ||
        !['income', 'expense', 'transfer'].includes(t.type) ||
        (t.type === 'transfer' && (t.walletId === t.toWalletId || !wallets.some(w => w.id === t.toWalletId) ||
          !Number.isFinite(Number(t.fee || 0)) || Number(t.fee || 0) < 0)) || !Number.isFinite(Number(t.amount)) ||
        Number(t.amount) <= 0 || typeof t.date !== 'string')) throw Error('Invalid backup file.');
  const allocations = Array.isArray(data.allocations) ? data.allocations : [];
  const budgets = Array.isArray(data.budgets) ? data.budgets : [];
  if (allocations.some(a => !wallets.some(w => w.id === a.walletId) ||
      !data.goals.some(g => g.id === a.goalId))) throw Error('Invalid allocation in backup.');
  if (data.goals.some(g => g.walletId && !wallets.some(w => w.id === g.walletId))) throw Error('Invalid goal wallet in backup.');
  await db.transaction('rw', db.wallets, db.transactions, db.goals, db.allocations, db.budgets, db.settings, async () => {
    for (const table of [db.wallets, db.transactions, db.goals, db.allocations, db.budgets]) await table.clear();
    await db.wallets.bulkAdd(wallets);
    await db.transactions.bulkAdd(data.transactions);
    await db.goals.bulkAdd(data.goals.map(g => ({ ...g, openingSaved: Number(g.openingSaved ?? g.saved ?? 0) })));
    await db.allocations.bulkAdd(allocations);
    await db.budgets.bulkAdd(budgets);
    await db.settings.put({ key:'alertPreferences', value:data.alertPreferences || {} });
    await db.settings.put({ key:'alertRead', value:Array.isArray(data.alertRead) ? data.alertRead.slice(-200) : [] });
    for (const w of wallets) await recalculateWallet(w.id);
  });
}
