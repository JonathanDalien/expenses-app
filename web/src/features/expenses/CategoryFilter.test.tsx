import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import type { CategoriesState } from "../categories";
import { CategoryFilter } from "./CategoryFilter";

afterEach(cleanup);

const ready: CategoriesState = {
  status: "ready",
  categories: [
    { id: 1, name: "Wohnen" },
    { id: 2, name: "Mobilität" },
  ],
} as CategoriesState;

function renderFilter(categories: CategoriesState, onChange = vi.fn()) {
  render(
    <CategoryFilter categories={categories} value="all" onChange={onChange} />,
  );
  return onChange;
}

const optionNames = () =>
  within(screen.getByRole("listbox"))
    .getAllByRole("option")
    .map((o) => o.textContent);

async function open() {
  fireEvent.click(screen.getByRole("combobox", { name: "Kategoriefilter" }));
  await screen.findByRole("listbox");
}

test("öffnet per Klick Einträge mit role option", async () => {
  renderFilter(ready);
  await open();
  expect(optionNames()).toEqual([
    "Alle Kategorien",
    "Mobilität",
    "Wohnen",
    "Ohne Kategorie",
  ]);
});

test("zeigt Sonderoptionen bei Suche ohne Treffer und lässt sie wählen", async () => {
  const onChange = renderFilter(ready);
  await open();
  fireEvent.change(screen.getByRole("combobox", { name: "Kategorie suchen" }), {
    target: { value: "xyz" },
  });

  expect(optionNames()).toEqual(["Alle Kategorien", "Ohne Kategorie"]);
  expect(screen.getByText("Keine Kategorie gefunden.")).toBeVisible();

  fireEvent.click(screen.getByRole("option", { name: "Ohne Kategorie" }));
  expect(onChange).toHaveBeenCalledWith("none");
});

test("bietet beim Laden nur die zwei Sonderoptionen an", async () => {
  renderFilter({ status: "loading" } as CategoriesState);
  await open();
  expect(optionNames()).toEqual(["Alle Kategorien", "Ohne Kategorie"]);
  expect(screen.getByText("Kategorien werden geladen …")).toBeVisible();
});
