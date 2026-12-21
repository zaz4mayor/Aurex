export function allocationTotal(items) {
  return items.reduce((sum, a) => {
    if (a.mode === 'reserve' || a.mode === 'release') return sum;
    return sum + (a.mode === 'remove' ? -1 : 1) * Number(a.amount);
  }, 0);
}
export function reservedTotal(items) {
  return items.reduce((sum, a) => sum +
    (a.mode === 'reserve' ? Number(a.amount) : a.mode === 'release' ? -Number(a.amount) : 0), 0);
}
export function savingsPlans(goal, allocations) {
  const rows = allocations.filter(a => a.goalId === goal.id && ['reserve','release'].includes(a.mode));
  return [...new Set(rows.map(a => a.walletId))].map(walletId => ({
    walletId, amount: reservedTotal(rows.filter(a => a.walletId === walletId))
  })).filter(p => p.amount > 0);
}
export function goalSaved(goal, allocations) {
  return Number(goal.openingSaved ?? goal.saved ?? 0) +
    allocationTotal(allocations.filter(a => a.goalId === goal.id));
}

// Keep older goals with several wallets usable without guessing where their money is.
export function goalWalletId(goal, allocations) {
  if (goal.walletId) return goal.walletId;
  const rows = allocations.filter(a => a.goalId === goal.id && !['reserve','release'].includes(a.mode));
  const ids = [...new Set(rows.map(a => a.walletId))];
  const funded = ids.filter(id => allocationTotal(rows.filter(a => a.walletId === id)) > 0);
  return funded.length === 1 ? funded[0] : funded.length === 0 && ids.length === 1 ? ids[0] : null;
}
export function walletAvailable(wallet, allocations, goals = []) {
  const reserved = allocationTotal(allocations.filter(a => a.walletId === wallet.id));
  const opening = goals.filter(g => goalWalletId(g, allocations) === wallet.id)
    .reduce((sum, g) => sum + Number(g.openingSaved ?? g.saved ?? 0), 0);
  return Number(wallet.balance || 0) - reserved - opening -
    reservedTotal(allocations.filter(a => a.walletId === wallet.id));
}
export function goalBreakdown(goal, allocations) {
  const rows = allocations.filter(a => a.goalId === goal.id && !['reserve','release'].includes(a.mode));
  const linked = goalWalletId(goal, allocations);
  const ids = [...new Set([...rows.map(a => a.walletId), ...(linked ? [linked] : [])])];
  return ids.map(walletId => {
    const entries = rows.filter(a => a.walletId === walletId);
    const allocated = entries.filter(a => a.mode !== 'remove').reduce((s,a)=>s+Number(a.amount),0);
    const withdrawn = entries.filter(a => a.mode === 'remove').reduce((s,a)=>s+Number(a.amount),0);
    const opening = walletId === linked ? Number(goal.openingSaved ?? goal.saved ?? 0) : 0;
    return { walletId, allocated, withdrawn, opening, saved: opening + allocated - withdrawn };
  });
}
