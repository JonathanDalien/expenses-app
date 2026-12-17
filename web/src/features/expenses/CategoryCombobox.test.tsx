import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CategoryCombobox } from "./CategoryCombobox";

const categories = [
  { id: 1, name: "Wohnen" },
  { id: 2, name: "Mobilität" },
  { id: 3, name: "Lebensmittel" },
  { id: 4, name: "Sonstiges" },
];

function Harness({ onChange = () => {} }: { onChange?: (v: string) => void }) {
  const [value, setValue] = useState<string | null>(null);
  return (
    <CategoryCombobox
      aria-label="Kategorie"
      categories={categories}
      value={value}
      onChange={(v) => {
        setValue(v);
        onChange(v);
      }}
      topOptions={[{ value: "all", label: "Alle Kategorien" }]}
      bottomOptions={[{ value: "none", label: "Ohne Kategorie" }]}
    />
  );
}

afterEach(cleanup);

const trigger = () => screen.getByRole("combobox", { name: "Kategorie" });
const search = () => screen.getByRole("combobox", { name: "Kategorie suchen" });
const optionNames = () =>
  screen.getAllByRole("option").map((o) => o.textContent);
const type = (text: string) =>
  fireEvent.change(search(), { target: { value: text } });

async function open() {
  fireEvent.click(trigger());
  await screen.findByRole("listbox");
}

describe("CategoryCombobox", () => {
  it("zeigt den Platzhalter und ist geschlossen", () => {
    render(<Harness />);
    expect(trigger()).toHaveTextContent("Bitte wählen");
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
  });

  it("hat ein Suchfeld und schränkt auf Teiltreffer ein", async () => {
    render(<Harness />);
    await open();
    type("ität");
    expect(optionNames()).toEqual([
      "Alle Kategorien",
      "Mobilität",
      "Ohne Kategorie",
    ]);
  });

  it("zeigt genau die Treffer von filterCategories alphabetisch", async () => {
    render(<Harness />);
    await open();
    // Teiltreffer "n": Fuzzy-Matching würde auch Mobilität (n fehlt) anders reihen/treffen
    type("n");
    expect(optionNames()).toEqual([
      "Alle Kategorien",
      "Lebensmittel",
      "Sonstiges",
      "Wohnen",
      "Ohne Kategorie",
    ]);
    type("ls");
    expect(optionNames()).toEqual(["Alle Kategorien", "Ohne Kategorie"]);
  });

  it("zeigt ohne Treffer den Leertext statt der Kategorien", async () => {
    render(<Harness />);
    await open();
    type("xyz");
    expect(screen.getByText("Keine Kategorie gefunden.")).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Wohnen" })).toBeNull();
    expect(
      screen.getByRole("option", { name: "Alle Kategorien" }),
    ).toBeVisible();
  });

  it.each([["Enter"], [" "], ["ArrowDown"]])(
    "öffnet mit Taste %j und fokussiert das Suchfeld",
    async (key) => {
      render(<Harness />);
      trigger().focus();
      fireEvent.keyDown(trigger(), { key });
      await screen.findByRole("listbox");
      expect(trigger()).toHaveAttribute("aria-expanded", "true");
      await waitFor(() => expect(search()).toHaveFocus());
    },
  );

  it("wählt per Pfeiltasten und Enter und gibt den Fokus zurück", async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await open();
    await waitFor(() => expect(search()).toHaveFocus());
    // Start: "Alle Kategorien"; zwei Schritte nach unten: Lebensmittel? (1: Lebensmittel)
    fireEvent.keyDown(search(), { key: "ArrowDown" });
    fireEvent.keyDown(search(), { key: "ArrowDown" });
    fireEvent.keyDown(search(), { key: "Enter" });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("2");
    expect(trigger()).toHaveTextContent("Mobilität");
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(trigger()).toHaveFocus());
  });

  it("schließt mit Escape ohne Änderung und gibt den Fokus zurück", async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await open();
    await waitFor(() => expect(search()).toHaveFocus());
    fireEvent.keyDown(search(), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(onChange).not.toHaveBeenCalled();
    expect(trigger()).toHaveTextContent("Bitte wählen");
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(trigger()).toHaveFocus());
  });

  it("leert das Suchfeld beim Schließen und zeigt wieder alle Einträge", async () => {
    render(<Harness />);
    await open();
    type("wohn");
    expect(optionNames()).toEqual([
      "Alle Kategorien",
      "Wohnen",
      "Ohne Kategorie",
    ]);
    fireEvent.keyDown(search(), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await open();
    expect(search()).toHaveValue("");
    expect(optionNames()).toEqual([
      "Alle Kategorien",
      "Lebensmittel",
      "Mobilität",
      "Sonstiges",
      "Wohnen",
      "Ohne Kategorie",
    ]);
  });

  it("reicht disabled und aria-describedby an den Auslöser durch", () => {
    render(
      <CategoryCombobox
        aria-label="Kategorie"
        aria-describedby="category-error"
        disabled
        categories={categories}
        value={null}
        onChange={() => {}}
      />,
    );
    expect(trigger()).toBeDisabled();
    expect(trigger()).toHaveAttribute("aria-describedby", "category-error");
  });
});
