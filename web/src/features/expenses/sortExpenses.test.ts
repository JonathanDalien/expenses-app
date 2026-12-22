import { describe, expect, it } from "vitest";
import type { Expense } from "./api";
import { sortExpenses } from "./sortExpenses";

function expense(
  id: number,
  paid_on: string,
  created_at: string,
  amount_cents = 100,
): Expense {
  return {
    id,
    name: `Ausgabe ${id}`,
    amount_cents,
    paid_on,
    category: null,
    created_at,
  };
}

const ids = (list: Expense[]) => list.map((e) => e.id);

describe("sortExpenses", () => {
  describe("Neueste zuerst", () => {
    it("ordnet nach Zahlungsdatum absteigend", () => {
      const list = [
        expense(1, "2026-01-01", "2026-03-01T00:00:00Z"),
        expense(2, "2026-02-01", "2026-01-01T00:00:00Z"),
      ];
      expect(ids(sortExpenses(list, "newest"))).toEqual([2, 1]);
    });

    it("ordnet bei gleichem Zahlungsdatum nach Erfassungszeitpunkt absteigend", () => {
      const list = [
        expense(1, "2026-01-01", "2026-01-01T08:00:00Z"),
        expense(2, "2026-01-01", "2026-01-01T09:00:00Z"),
      ];
      expect(ids(sortExpenses(list, "newest"))).toEqual([2, 1]);
    });

    it("vergleicht Zeitstempel als Zeitpunkte, nicht als Text", () => {
      const list = [
        expense(1, "2026-01-01", "2026-01-01T10:00:00+00:00"),
        expense(2, "2026-01-01", "2026-01-01T11:00:00+02:00"),
      ];
      expect(ids(sortExpenses(list, "newest"))).toEqual([1, 2]);
    });

    it("ordnet bei gleichem Zeitpunkt nach Kennung absteigend", () => {
      const list = [
        expense(2, "2026-01-01", "2026-01-01T08:00:00Z"),
        expense(10, "2026-01-01", "2026-01-01T08:00:00Z"),
        expense(3, "2026-01-01", "2026-01-01T08:00:00Z"),
      ];
      expect(ids(sortExpenses(list, "newest"))).toEqual([10, 3, 2]);
    });
  });

  describe("Höchster Betrag zuerst", () => {
    it("ordnet nach amount_cents absteigend", () => {
      const list = [
        expense(1, "2026-01-01", "2026-01-01T00:00:00Z", 500),
        expense(2, "2026-01-01", "2026-01-01T00:00:00Z", 90_000_000_000_001),
        expense(3, "2026-01-01", "2026-01-01T00:00:00Z", 1500),
      ];
      expect(ids(sortExpenses(list, "highest"))).toEqual([2, 3, 1]);
    });

    it("staffelt Gleichstände nach Zahlungsdatum, Erfassungszeitpunkt, Kennung", () => {
      const list = [
        expense(1, "2026-01-01", "2026-01-01T08:00:00Z", 500),
        expense(2, "2026-01-02", "2026-01-01T07:00:00Z", 500),
        expense(3, "2026-01-01", "2026-01-01T09:00:00Z", 500),
        expense(5, "2026-01-01", "2026-01-01T09:00:00Z", 500),
        expense(4, "2026-01-03", "2026-01-01T09:00:00Z", 100),
      ];
      expect(ids(sortExpenses(list, "highest"))).toEqual([2, 5, 3, 1, 4]);
    });
  });

  it.each(["newest", "highest"] as const)(
    "lässt die Eingabeliste unverändert und gibt eine neue Liste zurück: %s",
    (order) => {
      const list = [
        expense(1, "2026-01-01", "2026-01-01T00:00:00Z", 100),
        expense(2, "2026-02-01", "2026-01-01T00:00:00Z", 900),
      ];
      const before = [...list];
      const result = sortExpenses(list, order);
      expect(result).not.toBe(list);
      expect(list).toEqual(before);
      expect(ids(list)).toEqual([1, 2]);
    },
  );
});
