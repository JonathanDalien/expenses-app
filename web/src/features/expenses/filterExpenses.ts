import type { Expense } from "./api";
import { normalizeForMatch, normalizeQuery } from "./matchText";

export const ALL_CATEGORIES = "all";
export const NO_CATEGORY = "none";

export function filterExpenses(
  expenses: Expense[],
  filter: string,
  query = "",
): Expense[] {
  const byCategory =
    filter === ALL_CATEGORIES
      ? expenses
      : filter === NO_CATEGORY
        ? expenses.filter((expense) => expense.category === null)
        : expenses.filter((expense) => expense.category?.id === Number(filter));
  const needle = normalizeQuery(query);
  if (needle === "") return byCategory;
  return byCategory.filter((expense) =>
    normalizeForMatch(expense.name).includes(needle),
  );
}
