import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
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
  render(<ExpenseList list={list} onSelectForDeletion={vi.fn()} />);
}

test("zeigt bei einer Ausgabe „1 Ausgabe“", () => {
  renderList({ status: "ready", expenses: [expense(1, 1250)] });

  expect(screen.getByText("1 Ausgabe")).toBeTruthy();
  expect(screen.getByRole("row", { name: /Summe:\s*12,50\s*€/ })).toBeTruthy();
});

test("zeigt bei mehreren Ausgaben Anzahl und richtige Gesamtsumme", () => {
  renderList({
    status: "ready",
    expenses: [expense(1, 1000), expense(2, 250), expense(3, 5)],
  });

  expect(screen.getByText("3 Ausgaben")).toBeTruthy();
  expect(screen.getByRole("row", { name: /Summe:\s*12,55\s*€/ })).toBeTruthy();
});

test("zeigt bei leerer Liste nur die Leeranzeige ohne Anzahl", () => {
  renderList({ status: "ready", expenses: [] });

  expect(
    screen.getByText(
      "Noch keine Ausgaben. Erfasse deine erste Ausgabe im Formular.",
    ),
  ).toBeTruthy();
  expect(screen.queryByText(/\d+ Ausgabe/)).toBeNull();
  expect(screen.queryByRole("row", { name: /Summe:/ })).toBeNull();
});

function named(
  id: number,
  name: string,
  amountCents: number,
  category: Expense["category"] = null,
): Expense {
  return { ...expense(id, amountCents), name, category };
}

const SAMPLE: Expense[] = [
  named(1, "Bäcker Müller", 350),
  named(2, "Café Central", 480, { id: 1, name: "Lebensmittel" }),
  named(3, "Bäckerei Schmidt", 220, { id: 1, name: "Lebensmittel" }),
];

function SearchHarness({ list }: { list: ExpenseListState }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  return (
    <ExpenseList
      list={list}
      onSelectForDeletion={vi.fn()}
      categories={{
        status: "ready",
        categories: [{ id: 1, name: "Lebensmittel" }],
      }}
      categoryFilter={filter}
      onCategoryFilterChange={setFilter}
      searchQuery={query}
      onSearchQueryChange={setQuery}
    />
  );
}

function renderSearch(expenses: Expense[] = SAMPLE) {
  render(<SearchHarness list={{ status: "ready", expenses }} />);
}

test("zeigt das Suchfeld mit Label vor dem Kategoriefilter", () => {
  renderSearch();

  const search = screen.getByRole("searchbox", {
    name: "Ausgaben durchsuchen",
  });
  const filter = screen.getByRole("combobox", { name: "Kategoriefilter" });
  expect(
    search.compareDocumentPosition(filter) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(screen.getAllByRole("searchbox")).toHaveLength(1);
});

test("Tippen filtert die Tabelle ohne Absende-Aktion", () => {
  renderSearch();

  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "bäcker" },
  });

  expect(screen.getByText("Bäcker Müller")).toBeTruthy();
  expect(screen.getByText("Bäckerei Schmidt")).toBeTruthy();
  expect(screen.queryByText("Café Central")).toBeNull();
});

test("Gesamtsumme und Anzahl folgen Suche und Kategoriefilter", () => {
  renderSearch();

  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "bäcker" },
  });
  expect(screen.getByText("2 Ausgaben")).toBeTruthy();
  expect(screen.getByRole("row", { name: /Summe:\s*5,70\s*€/ })).toBeTruthy();

  fireEvent.click(screen.getByRole("combobox", { name: "Kategoriefilter" }));
  fireEvent.click(screen.getByRole("option", { name: "Lebensmittel" }));
  expect(screen.getByText("1 Ausgabe")).toBeTruthy();
  expect(screen.getByRole("row", { name: /Summe:\s*2,20\s*€/ })).toBeTruthy();
});

test("ohne Treffer erscheinen Hinweis und Anzahl, aber keine Summenzeile und keine Tabelle", () => {
  renderSearch();

  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "xyz" },
  });

  expect(screen.getByText("Keine Ausgaben in dieser Auswahl.")).toBeTruthy();
  expect(screen.queryByRole("row", { name: /Summe:/ })).toBeNull();
  expect(screen.getByText("0 Ausgaben")).toBeTruthy();
  expect(screen.queryByRole("table")).toBeNull();
});

test("ohne Treffer durch Suche und Kategoriefilter zusammen", () => {
  renderSearch();

  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "müller" },
  });
  fireEvent.click(screen.getByRole("combobox", { name: "Kategoriefilter" }));
  fireEvent.click(screen.getByRole("option", { name: "Lebensmittel" }));

  expect(screen.getByText("Keine Ausgaben in dieser Auswahl.")).toBeTruthy();
  expect(screen.getByText("0 Ausgaben")).toBeTruthy();
  expect(screen.queryByRole("table")).toBeNull();
});

test("Lade-, Fehler- und Leerzustand zeigen kein Suchfeld", () => {
  const states: [ExpenseListState, string][] = [
    [{ status: "loading" }, "Ausgaben werden geladen …"],
    [
      { status: "error" },
      "Ausgaben konnten nicht geladen werden. Bitte lade die Seite erneut.",
    ],
    [
      { status: "ready", expenses: [] },
      "Noch keine Ausgaben. Erfasse deine erste Ausgabe im Formular.",
    ],
  ];
  for (const [list, text] of states) {
    const { unmount } = render(<SearchHarness list={list} />);
    expect(screen.getByText(text)).toBeTruthy();
    expect(screen.queryByRole("searchbox")).toBeNull();
    unmount();
  }
});

test("die Summenzeile steht im Tabellenkopf nach den Überschriften, Summe in „Bezeichnung“, Betrag in „Betrag“", () => {
  renderList({
    status: "ready",
    expenses: [expense(1, 1000), expense(2, 250), expense(3, 5)],
  });

  const table = screen.getByRole("table", { name: "Ausgabenliste" });
  const [head, sum, , first] = within(table).getAllByRole("row");
  expect(head.parentElement?.tagName).toBe("THEAD");
  expect(sum.parentElement?.tagName).toBe("THEAD");
  expect(first.parentElement?.tagName).toBe("TBODY");
  const cells = within(sum).getAllByRole("cell");
  expect(cells[0].textContent).toBe("Summe:");
  expect(cells[1].textContent).toMatch(/^12,55\s*€$/);
  expect(cells.slice(2).map((cell) => cell.textContent)).toEqual(["", "", ""]);
});

test("zeigt den Durchschnitt je sichtbarer Ausgabe im Format von formatAmount", () => {
  renderList({
    status: "ready",
    expenses: [expense(1, 1000), expense(2, 624)],
  });

  expect(
    screen.getByRole("row", { name: /Durchschnitt:\s*8,12\s*€/ }),
  ).toBeTruthy();
});

test.each([
  [[1, 2], "0,02 €"],
  [[100, 100, 101], "1,00 €"],
])("rundet den Durchschnitt von %j Cent kaufmännisch auf %s", (cents, text) => {
  renderList({
    status: "ready",
    expenses: cents.map((c, i) => expense(i + 1, c)),
  });

  const row = screen.getByRole("row", { name: /Durchschnitt:/ });
  expect(within(row).getAllByRole("cell")[1].textContent).toBe(text);
});

test("die Durchschnittszeile steht im Tabellenkopf direkt unter der Summenzeile, Text in „Bezeichnung“, Betrag in „Betrag“", () => {
  renderList({
    status: "ready",
    expenses: [expense(1, 1000), expense(2, 624)],
  });

  const table = screen.getByRole("table", { name: "Ausgabenliste" });
  const [, sum, average, first] = within(table).getAllByRole("row");
  expect(sum.textContent).toMatch(/^Summe:/);
  expect(average.parentElement?.tagName).toBe("THEAD");
  expect(first.parentElement?.tagName).toBe("TBODY");
  const cells = within(average).getAllByRole("cell");
  expect(cells).toHaveLength(5);
  expect(cells[0].textContent).toBe("Durchschnitt:");
  expect(cells[1].textContent).toMatch(/^8,12\s*€$/);
  expect(cells[1].className).toContain("tabular-nums");
  expect(cells.slice(2).map((cell) => cell.textContent)).toEqual(["", "", ""]);
});

test("die Durchschnittszeile fehlt bei leerer Liste, Auswahl ohne Treffer, Laden und Ladefehler", () => {
  renderList({ status: "ready", expenses: [] });
  expect(screen.queryByRole("row", { name: /Durchschnitt:/ })).toBeNull();
  cleanup();

  render(
    <ExpenseList
      list={{ status: "ready", expenses: [expense(1, 1000)] }}
      onSelectForDeletion={vi.fn()}
      categoryFilter="999"
    />,
  );
  expect(screen.getByText("Keine Ausgaben in dieser Auswahl.")).toBeTruthy();
  expect(screen.queryByRole("row", { name: /Durchschnitt:/ })).toBeNull();
  cleanup();

  renderList({ status: "loading" });
  expect(screen.queryByRole("row", { name: /Durchschnitt:/ })).toBeNull();
  cleanup();

  renderList({ status: "error" });
  expect(screen.queryByRole("row", { name: /Durchschnitt:/ })).toBeNull();
});

test("beim Laden und bei Ladefehler gibt es keine Summenzeile", () => {
  const { unmount } = render(
    <ExpenseList list={{ status: "loading" }} onSelectForDeletion={vi.fn()} />,
  );
  expect(screen.queryByRole("row", { name: /Summe:/ })).toBeNull();
  unmount();
  renderList({ status: "error" });
  expect(screen.queryByRole("row", { name: /Summe:/ })).toBeNull();
});

test("„Gesamt:“ erscheint nicht mehr, die Anzahl bleibt im Kartenkopf", () => {
  renderList({ status: "ready", expenses: [expense(1, 1250)] });

  expect(screen.queryByText(/Gesamt:/)).toBeNull();
  expect(screen.getByText("1 Ausgabe")).toBeTruthy();
});
