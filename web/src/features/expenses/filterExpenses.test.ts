import { describe, expect, it } from "vitest";
import type { Expense } from "./api";
import { ALL_CATEGORIES, NO_CATEGORY, filterExpenses } from "./filterExpenses";

const food = { id: 3, name: "Lebensmittel" };
const mobility = { id: 2, name: "Mobilität" };

function expense(id: number, name: string, category: Expense["category"]) {
  return {
    id,
    name,
    amount_cents: 100,
    paid_on: "2026-01-01",
    category,
    created_at: "2026-01-01T00:00:00Z",
  } satisfies Expense;
}

const expenses = [
  expense(1, "Café am Markt", food),
  expense(2, "Tankstelle", mobility),
  expense(3, "Markthalle", null),
  expense(4, "Bäcker", food),
];

const ids = (list: Expense[]) => list.map((e) => e.id);

describe("filterExpenses", () => {
  it("findet Ausgaben, deren Bezeichnung den Suchbegriff enthält", () => {
    expect(ids(filterExpenses(expenses, ALL_CATEGORIES, "markt"))).toEqual([
      1, 3,
    ]);
  });

  it.each(["CAFE", "cafe"])(
    "ignoriert Groß-/Kleinschreibung und Akzente: %s",
    (q) => {
      expect(ids(filterExpenses(expenses, ALL_CATEGORIES, q))).toEqual([1]);
    },
  );

  it("ignoriert Leerzeichen am Rand der Anfrage", () => {
    expect(ids(filterExpenses(expenses, ALL_CATEGORIES, " markt "))).toEqual([
      1, 3,
    ]);
  });

  it.each(["", "   "])(
    "leere Anfrage %j entspricht dem Kategoriefilter allein",
    (q) => {
      expect(filterExpenses(expenses, ALL_CATEGORIES, q)).toEqual(expenses);
      expect(ids(filterExpenses(expenses, "3", q))).toEqual([1, 4]);
      expect(ids(filterExpenses(expenses, NO_CATEGORY, q))).toEqual([3]);
    },
  );

  it("ohne dritten Parameter bleibt das Verhalten gleich", () => {
    expect(ids(filterExpenses(expenses, "3"))).toEqual([1, 4]);
  });

  it("kombiniert Suche und Kategoriefilter", () => {
    expect(ids(filterExpenses(expenses, ALL_CATEGORIES, "markt"))).toEqual([
      1, 3,
    ]);
    expect(ids(filterExpenses(expenses, "3", "markt"))).toEqual([1]);
    expect(ids(filterExpenses(expenses, NO_CATEGORY, "markt"))).toEqual([3]);
    expect(ids(filterExpenses(expenses, "2", "markt"))).toEqual([]);
  });
});
