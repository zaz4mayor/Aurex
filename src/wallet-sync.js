// Balance corrections are separate from income and spending.
export function adjustmentTotal(wallet) {
  return (wallet.adjustments || []).reduce((sum, row) => sum + Number(row.delta || 0), 0);
}

export function makeAdjustment(wallet, actual, date = new Date().toISOString()) {
  const balance = Number(wallet.balance);
  if (!Number.isSafeInteger(actual) || actual < 0 || !Number.isSafeInteger(balance)) {
    throw Error('Enter a valid whole rupiah balance.');
  }
  return { date, previous: balance, actual, delta: actual - balance };
}
