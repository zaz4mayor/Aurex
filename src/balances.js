// How much one entry changes a particular wallet.
export function walletChange(entry, walletId) {
  const amount = Number(entry.amount);
  if (entry.type === 'transfer') {
    if (entry.walletId === walletId) return -amount - Number(entry.fee || 0);
    if (entry.toWalletId === walletId) return amount;
    return 0;
  }
  if (entry.walletId !== walletId) return 0;
  return entry.type === 'income' ? amount : -amount;
}

// Transfers are neither income nor spending. Their fees are spending.
export function reportingEntries(entries) {
  return entries.flatMap(entry => {
    if (entry.type !== 'transfer') return [entry];
    if (!Number(entry.fee)) return [];
    return [{ ...entry, type: 'expense', category: 'Transfer fees', amount: Number(entry.fee) }];
  });
}
