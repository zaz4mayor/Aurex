import { reservedTotal, walletAvailable, goalWalletId } from './savings.js';
import { recurringBudgets } from './budgets.js';

export function walletSummary(wallet, allocations, goals) {
  const planned=reservedTotal(allocations.filter(a=>a.walletId===wallet.id));
  const spendable=walletAvailable(wallet,allocations,goals);
  const balance=Number(wallet.balance || 0);
  return { balance, planned, saved:balance-spendable-planned, spendable };
}

// A scenario using the full daily budget, starting tomorrow.
export function balanceForecast(wallets, allocations, goals, budgets, walletId, days, startDate) {
  const selected=walletId==='all' ? wallets : wallets.filter(w=>w.id===Number(walletId));
  const start=selected.reduce((s,w)=>s+walletAvailable(w,allocations,goals),0);
  // Older savings without a wallet still reduce the overall spendable amount.
  const unlinked=walletId==='all' ? goals.filter(g=>!goalWalletId(g,allocations))
    .reduce((s,g)=>s+Number(g.openingSaved ?? g.saved ?? 0),0) : 0;
  const daily=recurringBudgets(budgets).reduce((s,b)=>s+Number(b.limit),0);
  const points=Array.from({length:days+1},(_,i)=>{
    const date=new Date(startDate);
    date.setDate(date.getDate()+i);
    return {date:date.toLocaleDateString('en',{month:'short',day:'numeric'}),balance:start-unlinked-daily*i};
  });
  return {daily,points,start:start-unlinked,end:points[days].balance};
}
