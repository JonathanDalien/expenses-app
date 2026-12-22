import type { Expense } from "./api";

export type ExpenseSortOrder = "newest" | "highest";

function compare<T extends string | number>(a: T, b: T): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function compareNewestFirst(first: Expense, second: Expense): number {
  return (
    compare(second.paid_on, first.paid_on) ||
    compare(Date.parse(second.created_at), Date.parse(first.created_at)) ||
    compare(second.id, first.id)
  );
}

export function sortExpenses(
  expenses: Expense[],
  order: ExpenseSortOrder,
): Expense[] {
  const comparator =
    order === "highest"
      ? (first: Expense, second: Expense) =>
          compare(second.amount_cents, first.amount_cents) ||
          compareNewestFirst(first, second)
      : compareNewestFirst;
  return [...expenses].sort(comparator);
}
