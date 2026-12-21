import { reportingEntries } from './balances.js';

export function recurringBudgets(budgets) {
  return budgets.filter(b => b.recurring === true);
}

export function daysInMonth(month) {
  const [year, number] = month.split('-').map(Number);
  return new Date(year, number, 0).getDate();
}

// A daily limit applies every day, including days with no spending.
export function budgetSpent(budget, transactions, period) {
  return reportingEntries(transactions)
    .filter(t => t.type === 'expense' && t.category === budget.category &&
      t.date.slice(0, period.length) === period)
    .reduce((sum, t) => sum + Number(t.amount), 0);
}

export function monthlyBudgetSummary(budgets, transactions, month) {
  const days = daysInMonth(month);
  const categories = recurringBudgets(budgets).map(b => ({
    category: b.category,
    planned: Number(b.limit) * days,
    spent: budgetSpent(b, transactions, month)
  }));
  return {
    days,
    categories,
    planned: categories.reduce((sum, c) => sum + c.planned, 0),
    spent: categories.reduce((sum, c) => sum + c.spent, 0)
  };
}
