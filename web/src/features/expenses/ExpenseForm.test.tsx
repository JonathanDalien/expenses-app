import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import type { CategoriesState } from "../categories";
import { ExpenseForm } from "./ExpenseForm";

afterEach(cleanup);

const unsorted: CategoriesState = {
  status: "ready",
  categories: [
    { id: 3, name: "Bücher" },
    { id: 1, name: "Ärzte" },
    { id: 2, name: "Apotheke" },
  ],
};

function renderForm(categories: CategoriesState = unsorted, onSave = vi.fn()) {
  render(
    <ExpenseForm categories={categories} saving={false} onSave={onSave} />,
  );
  return onSave;
}

function optionTexts() {
  return screen.getAllByRole("option").map((option) => option.textContent);
}

test("sortiert Kategorien deutsch alphabetisch", () => {
  renderForm();
  expect(optionTexts().slice(1)).toEqual(["Apotheke", "Ärzte", "Bücher"]);
});

test("Platzhalter Bitte wählen bleibt erste Option mit leerem Wert", () => {
  renderForm();
  const first = screen.getAllByRole("option")[0] as HTMLOptionElement;
  expect(first.textContent).toBe("Bitte wählen");
  expect(first.value).toBe("");
});

test("onSave erhält die ID der gewählten Kategorie", async () => {
  const onSave = renderForm(unsorted, vi.fn().mockResolvedValue(undefined));
  fireEvent.change(screen.getByLabelText("Bezeichnung"), {
    target: { value: "Aspirin" },
  });
  fireEvent.change(screen.getByLabelText("Betrag (€)"), {
    target: { value: "4,50" },
  });
  fireEvent.change(screen.getByLabelText("Zahlungsdatum"), {
    target: { value: "2026-01-15" },
  });
  fireEvent.change(screen.getByLabelText("Kategorie"), {
    target: { value: "1" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Ausgabe anlegen" }));

  await vi.waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
  expect(onSave.mock.calls[0][0]).toMatchObject({
    name: "Aspirin",
    amount_cents: 450,
    paid_on: "2026-01-15",
    category_id: 1,
  });
});

test("lässt das übergebene Kategorien-Array unverändert", () => {
  const categories = [
    { id: 3, name: "Bücher" },
    { id: 1, name: "Ärzte" },
    { id: 2, name: "Apotheke" },
  ];
  renderForm({ status: "ready", categories });
  expect(categories.map((category) => category.name)).toEqual([
    "Bücher",
    "Ärzte",
    "Apotheke",
  ]);
});

function fillValid() {
  fireEvent.change(screen.getByLabelText("Bezeichnung"), {
    target: { value: "Aspirin" },
  });
  fireEvent.change(screen.getByLabelText("Betrag (€)"), {
    target: { value: "4,50" },
  });
  fireEvent.change(screen.getByLabelText("Zahlungsdatum"), {
    target: { value: "2026-01-15" },
  });
  fireEvent.change(screen.getByLabelText("Kategorie"), {
    target: { value: "1" },
  });
}

function submitForm() {
  fireEvent.click(screen.getByRole("button", { name: "Ausgabe anlegen" }));
}

test("setzt den Fokus nach erfolgreichem Speichern auf Bezeichnung", async () => {
  const onSave = vi.fn(async (_expense: unknown, onSaved: () => void) => {
    onSaved();
  });
  renderForm(unsorted, onSave);
  fillValid();
  screen.getByLabelText("Kategorie").focus();
  submitForm();

  await vi.waitFor(() =>
    expect(screen.getByLabelText("Bezeichnung")).toHaveFocus(),
  );
});

test("setzt den Fokus nicht auf Bezeichnung bei Eingabefehler", async () => {
  const onSave = renderForm(unsorted, vi.fn());
  fillValid();
  fireEvent.change(screen.getByLabelText("Betrag (€)"), {
    target: { value: "abc" },
  });
  screen.getByLabelText("Kategorie").focus();
  submitForm();

  await screen.findByRole("alert");
  expect(onSave).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Bezeichnung")).not.toHaveFocus();
});

test("setzt den Fokus nicht auf Bezeichnung bei Serverfehler", async () => {
  const onSave = vi.fn().mockRejectedValue(new Error("Serverfehler"));
  renderForm(unsorted, onSave);
  fillValid();
  screen.getByLabelText("Kategorie").focus();
  submitForm();

  await screen.findByRole("alert");
  expect(screen.getByLabelText("Bezeichnung")).not.toHaveFocus();
});

test("setzt den Fokus beim Öffnen nicht selbst", () => {
  renderForm();
  expect(screen.getByLabelText("Bezeichnung")).not.toHaveFocus();
  expect(document.body).toHaveFocus();
});
