import { describe, expect, it } from "vitest";
import type { Expense } from "./api";
import { ALL_CATEGORIES, NO_CATEGORY, filterExpenses } from "./filterExpenses";

function expense(
  id: number,
  name: string,
  category: Expense["category"],
): Expense {
  return {
    id,
    name,
    amount_cents: 100 * id,
    paid_on: "2026-01-01",
    category,
    created_at: "2026-01-01T00:00:00Z",
  };
}

const food = { id: 3, name: "Lebensmittel" };
const mobility = { id: 2, name: "Mobilität" };

const expenses = [
  expense(1, "Café am Markt", food),
  expense(2, "Tankstelle", mobility),
  expense(3, "Wochenmarkt", null),
  expense(4, "Bäcker", food),
];

const ids = (list: Expense[]) => list.map((e) => e.id);

describe("filterExpenses", () => {
  it("findet nur Ausgaben, deren Bezeichnung den Suchbegriff enthält", () => {
    expect(ids(filterExpenses(expenses, ALL_CATEGORIES, "markt"))).toEqual([
      1, 3,
    ]);
  });

  it.each(["CAFE", "cafe", "Café"])(
    "ignoriert Groß-/Kleinschreibung und Akzente bei %s",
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
    "liefert bei Anfrage %j dasselbe wie der Kategoriefilter allein",
    (q) => {
      for (const filter of [ALL_CATEGORIES, NO_CATEGORY, "3"]) {
        expect(filterExpenses(expenses, filter, q)).toEqual(
          filterExpenses(expenses, filter),
        );
      }
      expect(ids(filterExpenses(expenses, "3", q))).toEqual([1, 4]);
    },
  );

  it("kombiniert Suche mit bestimmter Kategorie", () => {
    expect(ids(filterExpenses(expenses, "3", "markt"))).toEqual([1]);
    expect(ids(filterExpenses(expenses, "2", "markt"))).toEqual([]);
  });

  it("kombiniert Suche mit Ohne Kategorie", () => {
    expect(ids(filterExpenses(expenses, NO_CATEGORY, "markt"))).toEqual([3]);
  });

  it("kombiniert Suche mit Alle Kategorien und behält die Reihenfolge", () => {
    expect(ids(filterExpenses(expenses, ALL_CATEGORIES, "a"))).toEqual([
      1, 2, 3, 4,
    ]);
  });
});
