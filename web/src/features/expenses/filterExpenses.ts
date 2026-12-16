import type { Expense } from "./api";

export const ALL_CATEGORIES = "all";
export const NO_CATEGORY = "none";

export function filterExpenses(expenses: Expense[], filter: string): Expense[] {
  if (filter === ALL_CATEGORIES) return expenses;
  if (filter === NO_CATEGORY)
    return expenses.filter((expense) => expense.category === null);
  return expenses.filter((expense) => expense.category?.id === Number(filter));
}
