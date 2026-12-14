import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import type { Expense } from "./api";
import { ExpenseList } from "./ExpenseList";
import type { ExpenseListState } from "./useExpenses";

afterEach(cleanup);

function expense(id: number, amountCents: number): Expense {
  return {
    id,
    name: `Ausgabe ${id}`,
    amount_cents: amountCents,
    paid_on: "2026-01-15",
    category: { id: 1, name: "Lebensmittel" },
    created_at: "2026-01-15T10:00:00Z",
  };
}

function renderList(list: ExpenseListState) {
  render(<ExpenseList list={list} onSelectForDeletion={vi.fn()} />);
}

test("zeigt bei einer Ausgabe „1 Ausgabe“", () => {
  renderList({ status: "ready", expenses: [expense(1, 1250)] });

  expect(screen.getByText("1 Ausgabe")).toBeTruthy();
  expect(screen.getByText("Gesamt: 12,50 €")).toBeTruthy();
});

test("zeigt bei mehreren Ausgaben Anzahl und richtige Gesamtsumme", () => {
  renderList({
    status: "ready",
    expenses: [expense(1, 1000), expense(2, 250), expense(3, 5)],
  });

  expect(screen.getByText("3 Ausgaben")).toBeTruthy();
  expect(screen.getByText("Gesamt: 12,55 €")).toBeTruthy();
});

test("zeigt bei leerer Liste nur die Leeranzeige ohne Anzahl", () => {
  renderList({ status: "ready", expenses: [] });

  expect(
    screen.getByText(
      "Noch keine Ausgaben. Erfasse deine erste Ausgabe im Formular.",
    ),
  ).toBeTruthy();
  expect(screen.queryByText(/\d+ Ausgabe/)).toBeNull();
  expect(screen.queryByText(/Gesamt:/)).toBeNull();
});
