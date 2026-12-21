import type { Expense } from "./api";
import { containsQuery, normalizeQuery } from "./matchesQuery";

export const ALL_CATEGORIES = "all";
export const NO_CATEGORY = "none";

export function filterExpenses(
  expenses: Expense[],
  filter: string,
  query = "",
): Expense[] {
  const needle = normalizeQuery(query);
  const byCategory = expenses.filter((expense) => {
    if (filter === ALL_CATEGORIES) return true;
    if (filter === NO_CATEGORY) return expense.category === null;
    return expense.category?.id === Number(filter);
  });
  if (needle === "") return byCategory;
  return byCategory.filter((expense) => containsQuery(expense.name, needle));
}
