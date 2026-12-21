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

function trigger() {
  return screen.getByRole("combobox", { name: "Kategorie" });
}

async function choose(name: string) {
  fireEvent.click(trigger());
  fireEvent.click(await screen.findByRole("option", { name }));
}

test("sortiert Kategorien deutsch alphabetisch", () => {
  renderForm();
  fireEvent.click(trigger());
  expect(optionTexts()).toEqual(["Apotheke", "Ärzte", "Bücher"]);
});

test("Bitte wählen ist nur Platzhalter und keine Option", () => {
  renderForm();
  expect(trigger()).toHaveTextContent("Bitte wählen");
  fireEvent.click(trigger());
  expect(optionTexts()).not.toContain("Bitte wählen");
});

test("zeigt die gewählte Kategorie und erlaubt den Wechsel, aber kein Leeren", async () => {
  renderForm();
  await choose("Ärzte");
  expect(trigger()).toHaveTextContent("Ärzte");
  await choose("Bücher");
  expect(trigger()).toHaveTextContent("Bücher");
  fireEvent.click(trigger());
  expect(optionTexts()).toEqual(["Apotheke", "Ärzte", "Bücher"]);
});

test("onSave erhält die ID der gewählten Kategorie", async () => {
  const onSave = renderForm(unsorted, vi.fn().mockResolvedValue(undefined));
  await fillValid();
  submitForm();

  await vi.waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
  expect(onSave.mock.calls[0][0]).toMatchObject({
    name: "Aspirin",
    amount_cents: 450,
    paid_on: "2026-01-15",
    category_id: 1,
  });
});

test("verlangt eine Kategorie und verweist per aria-describedby auf die Meldung", async () => {
  const onSave = renderForm(unsorted, vi.fn());
  await fillValid(false);
  submitForm();

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Bitte eine Kategorie auswählen.",
  );
  expect(onSave).not.toHaveBeenCalled();
  expect(trigger()).toHaveAttribute("aria-describedby", "category-error");
});

test("leert die Kategorie nach dem Speichern auf Bitte wählen", async () => {
  const onSave = vi.fn(async (_expense: unknown, onSaved: () => void) => {
    onSaved();
  });
  renderForm(unsorted, onSave);
  await fillValid();
  submitForm();

  await vi.waitFor(() => expect(trigger()).toHaveTextContent("Bitte wählen"));
});

test.each(["loading", "error"] as const)(
  "sperrt den Auslöser bei Status %s",
  (status) => {
    renderForm({ status } as CategoriesState);
    expect(trigger()).toBeDisabled();
  },
);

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

async function fillValid(withCategory = true) {
  fireEvent.change(screen.getByLabelText("Bezeichnung"), {
    target: { value: "Aspirin" },
  });
  fireEvent.change(screen.getByLabelText("Betrag (€)"), {
    target: { value: "4,50" },
  });
  fireEvent.change(screen.getByLabelText("Zahlungsdatum"), {
    target: { value: "2026-01-15" },
  });
  if (withCategory) await choose("Ärzte");
}

function submitForm() {
  fireEvent.click(screen.getByRole("button", { name: "Ausgabe anlegen" }));
}

test("setzt den Fokus nach erfolgreichem Speichern auf Bezeichnung", async () => {
  const onSave = vi.fn(async (_expense: unknown, onSaved: () => void) => {
    onSaved();
  });
  renderForm(unsorted, onSave);
  await fillValid();
  trigger().focus();
  submitForm();

  await vi.waitFor(() =>
    expect(screen.getByLabelText("Bezeichnung")).toHaveFocus(),
  );
});

test("setzt den Fokus nicht auf Bezeichnung bei Eingabefehler", async () => {
  const onSave = renderForm(unsorted, vi.fn());
  await fillValid();
  fireEvent.change(screen.getByLabelText("Betrag (€)"), {
    target: { value: "abc" },
  });
  trigger().focus();
  submitForm();

  await screen.findByRole("alert");
  expect(onSave).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Bezeichnung")).not.toHaveFocus();
});

test("setzt den Fokus nicht auf Bezeichnung bei Serverfehler", async () => {
  const onSave = vi.fn().mockRejectedValue(new Error("Serverfehler"));
  renderForm(unsorted, onSave);
  await fillValid();
  trigger().focus();
  submitForm();

  await screen.findByRole("alert");
  expect(screen.getByLabelText("Bezeichnung")).not.toHaveFocus();
});

test("setzt den Fokus beim Öffnen nicht selbst", () => {
  renderForm();
  expect(screen.getByLabelText("Bezeichnung")).not.toHaveFocus();
  expect(document.body).toHaveFocus();
});
