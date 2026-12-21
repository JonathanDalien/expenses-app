import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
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
  render(<Harness list={list} />);
}

function Harness({ list }: { list: ExpenseListState }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  return (
    <ExpenseList
      list={list}
      onSelectForDeletion={vi.fn()}
      searchQuery={query}
      onSearchQueryChange={setQuery}
      categories={{
        status: "ready",
        categories: [
          { id: 1, name: "Lebensmittel" },
          { id: 2, name: "Freizeit" },
        ],
      }}
      categoryFilter={filter}
      onCategoryFilterChange={setFilter}
    />
  );
}

function named(id: number, name: string, cents: number, categoryId = 1) {
  return {
    ...expense(id, cents),
    name,
    category: {
      id: categoryId,
      name: categoryId === 1 ? "Lebensmittel" : "Freizeit",
    },
  };
}

const searchList: ExpenseListState = {
  status: "ready",
  expenses: [
    named(1, "Bäcker Brötchen", 300),
    named(2, "Café Latte", 450, 2),
    named(3, "Bäcker Kuchen", 700, 2),
  ],
};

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

test("zeigt das Suchfeld mit Label vor dem Kategoriefilter", () => {
  renderList(searchList);

  const search = screen.getByRole("searchbox", {
    name: "Ausgaben durchsuchen",
  });
  const filter = screen.getByText("Kategoriefilter", { selector: "label" });
  expect(
    search.compareDocumentPosition(filter) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

test("Tippen filtert die Tabelle ohne Absenden", () => {
  renderList(searchList);

  fireEvent.change(
    screen.getByRole("searchbox", { name: "Ausgaben durchsuchen" }),
    {
      target: { value: "backer" },
    },
  );

  expect(screen.getByText("Bäcker Brötchen")).toBeTruthy();
  expect(screen.getByText("Bäcker Kuchen")).toBeTruthy();
  expect(screen.queryByText("Café Latte")).toBeNull();
});

test("Gesamtsumme und Anzahl folgen der Suche", () => {
  renderList(searchList);

  fireEvent.change(
    screen.getByRole("searchbox", { name: "Ausgaben durchsuchen" }),
    {
      target: { value: "bäcker" },
    },
  );

  expect(screen.getByText("2 Ausgaben")).toBeTruthy();
  expect(screen.getByText("Gesamt: 10,00 €")).toBeTruthy();
});

test("Gesamtsumme und Anzahl folgen Suche und Kategoriefilter zusammen", () => {
  renderList(searchList);

  fireEvent.change(
    screen.getByRole("searchbox", { name: "Ausgaben durchsuchen" }),
    {
      target: { value: "bäcker" },
    },
  );
  fireEvent.click(screen.getByRole("combobox", { name: "Kategoriefilter" }));
  fireEvent.click(screen.getByRole("option", { name: "Freizeit" }));

  expect(screen.getByText("1 Ausgabe")).toBeTruthy();
  expect(screen.getByText("Gesamt: 7,00 €")).toBeTruthy();
});

test("zeigt ohne Treffer Hinweis, Nullsumme und keine Tabelle", () => {
  renderList(searchList);

  fireEvent.change(
    screen.getByRole("searchbox", { name: "Ausgaben durchsuchen" }),
    {
      target: { value: "xyz" },
    },
  );

  expect(screen.getByText("Keine Ausgaben in dieser Auswahl.")).toBeTruthy();
  expect(screen.getByText("Gesamt: 0,00 €")).toBeTruthy();
  expect(screen.getByText("0 Ausgaben")).toBeTruthy();
  expect(screen.queryByRole("table")).toBeNull();
});

test.each<[string, ExpenseListState]>([
  ["Laden", { status: "loading" }],
  ["Fehler", { status: "error" }],
  ["Leerzustand", { status: "ready", expenses: [] }],
])("zeigt im Zustand %s kein Suchfeld", (_name, list) => {
  renderList(list);

  expect(screen.queryByRole("searchbox")).toBeNull();
});
