import { budgetSpent, recurringBudgets } from './budgets.js';
import { goalSaved, savingsPlans, walletAvailable } from './savings.js';

export const defaultAlertPreferences = {
  budgets: true, lowBalance: true, savings: true, lowThreshold: 10000
};

// Keep the first time each active alert was detected on this device.
export function trackAlertDates(alerts, previous = {}, now = new Date().toISOString()) {
  return Object.fromEntries(alerts.map(alert => [
    alert.id,
    typeof previous[alert.id] === 'string' && Number.isFinite(Date.parse(previous[alert.id]))
      ? previous[alert.id] : now
  ]));
}

export function buildAlerts(data, day, formatMoney, preferences = {}) {
  const prefs = { ...defaultAlertPreferences, ...preferences };
  const alerts = [];
  if (prefs.budgets) {
    for (const budget of recurringBudgets(data.budgets)) {
      const spent = budgetSpent(budget, data.transactions, day);
      if (!(budget.limit > 0) || spent < budget.limit * 0.8) continue;
      const over = spent > budget.limit;
      const level = over ? 'over' : 'near';
      alerts.push({
        id: 'budget:' + budget.id + ':' + day + ':' + level,
        tone: over ? 'danger' : 'warning',
        title: over ? 'Daily budget exceeded' : 'Daily budget warning',
        detail: budget.category + ' · ' + formatMoney(spent) + ' of ' + formatMoney(budget.limit),
        page: 'Budgets'
      });
    }
  }
  if (prefs.lowBalance) {
    for (const wallet of data.wallets) {
      const available = walletAvailable(wallet, data.allocations, data.goals);
      if (available > Number(prefs.lowThreshold)) continue;
      alerts.push({
        id: 'balance:' + wallet.id + ':' + day + ':' + (available < 0 ? 'over' : 'low'),
        tone: available < 0 ? 'danger' : 'warning',
        title: available < 0 ? 'Wallet commitments exceed balance' : 'Low wallet balance',
        detail: wallet.name + ' · ' + formatMoney(available) + ' spendable',
        page: 'Wallets'
      });
    }
  }
  if (prefs.savings) {
    for (const goal of data.goals) {
      const saved = goalSaved(goal, data.allocations);
      const percent = goal.target > 0 ? saved / goal.target * 100 : 0;
      const milestone = [100, 75, 50, 25].find(n => percent >= n);
      if (milestone) alerts.push({
        id: 'milestone:' + goal.id + ':' + milestone,
        tone: 'success', title: 'Savings milestone',
        detail: goal.name + ' · ' + milestone + '% of your goal', page: 'Savings goals'
      });
      const planned = savingsPlans(goal, data.allocations).reduce((sum, plan) => sum + plan.amount, 0);
      if (planned > 0) alerts.push({
        id: 'plan:' + goal.id + ':' + planned,
        tone: 'info', title: 'Savings transfer planned',
        detail: goal.name + ' · ' + formatMoney(planned) + ' waiting to transfer', page: 'Savings goals'
      });
    }
  }
  return alerts;
}
