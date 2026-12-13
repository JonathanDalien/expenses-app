import { useState, type FormEvent } from "react";
import type { CategoriesState } from "../categories";
import { parseAmount } from "./amount";
import { ExpenseValidationError, type NewExpense } from "./api";

type Props = {
  categories: CategoriesState;
  saving: boolean;
  onSave: (expense: NewExpense, onSaved: () => void) => Promise<void>;
};

class CategoryRequiredError extends Error {
  constructor() {
    super("Bitte eine Kategorie auswählen.");
  }
}

function validateForm(
  name: string,
  amount: string,
  paidOn: string,
  categoryId: string,
): NewExpense {
  const trimmedName = name.trim();
  if (!trimmedName) throw new Error("Bitte eine Bezeichnung eingeben.");
  const amountCents = parseAmount(amount);
  if (!paidOn) throw new Error("Bitte ein Zahlungsdatum eingeben.");
  if (!categoryId) throw new CategoryRequiredError();
  return {
    name: trimmedName,
    amount_cents: amountCents,
    paid_on: paidOn,
    category_id: Number(categoryId),
  };
}

export function ExpenseForm({ categories, saving, onSave }: Props) {
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [paidOn, setPaidOn] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [error, setError] = useState("");
  const [categoryError, setCategoryError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    let expense: NewExpense;
    try {
      expense = validateForm(name, amount, paidOn, categoryId);
    } catch (failure) {
      if (!(failure instanceof Error)) throw failure;
      if (failure instanceof CategoryRequiredError) {
        setError("");
        setCategoryError(failure.message);
      } else {
        setCategoryError("");
        setError(failure.message);
      }
      return;
    }

    setError("");
    setCategoryError("");
    try {
      await onSave(expense, () => {
        setName("");
        setAmount("");
        setPaidOn("");
        setCategoryId("");
      });
    } catch (failure) {
      if (
        failure instanceof ExpenseValidationError &&
        failure.field === "category_id"
      ) {
        setCategoryError(failure.message);
        return;
      }
      setError(
        failure instanceof ExpenseValidationError
          ? failure.message
          : "Ausgabe konnte nicht gespeichert werden. Bitte versuche es erneut.",
      );
    }
  }

  return (
    <>
      <form onSubmit={submit} noValidate>
        <label>
          Bezeichnung{" "}
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label>
          Betrag (€){" "}
          <input
            inputMode="decimal"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </label>
        <label>
          Zahlungsdatum{" "}
          <input
            type="date"
            value={paidOn}
            onChange={(event) => setPaidOn(event.target.value)}
          />
        </label>
        <label>
          Kategorie{" "}
          <select
            value={categoryId}
            disabled={categories.status !== "ready"}
            aria-describedby={categoryError ? "category-error" : undefined}
            onChange={(event) => setCategoryId(event.target.value)}
          >
            <option value="">Bitte wählen</option>
            {categories.status === "ready" &&
              categories.categories.map((category) => (
                <option key={category.id} value={String(category.id)}>
                  {category.name}
                </option>
              ))}
          </select>
        </label>
        {categories.status === "loading" && (
          <span>Kategorien werden geladen …</span>
        )}
        {categories.status === "error" && (
          <p role="alert">
            Kategorien konnten nicht geladen werden. Bitte lade die Seite
            erneut.
          </p>
        )}
        {categoryError && (
          <p id="category-error" role="alert">
            {categoryError}
          </p>
        )}
        <button type="submit" disabled={saving}>
          {saving ? "Wird gespeichert …" : "Ausgabe anlegen"}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
