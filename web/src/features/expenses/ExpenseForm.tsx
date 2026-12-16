import { useRef, useState, type FormEvent } from "react";
import type { CategoriesState } from "../categories";
import { Alert } from "../../shared/ui/alert";
import { Button } from "../../shared/ui/button";
import { Input } from "../../shared/ui/input";
import { Label } from "../../shared/ui/label";
import { Select } from "../../shared/ui/select";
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
  const nameInput = useRef<HTMLInputElement>(null);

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
        nameInput.current?.focus();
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
      <form onSubmit={submit} noValidate className="grid gap-4">
        <Label>
          Bezeichnung{" "}
          <Input
            ref={nameInput}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </Label>
        <Label>
          Betrag (€){" "}
          <Input
            inputMode="decimal"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </Label>
        <Label>
          Zahlungsdatum{" "}
          <Input
            type="date"
            value={paidOn}
            onChange={(event) => setPaidOn(event.target.value)}
          />
        </Label>
        <Label>
          Kategorie{" "}
          <Select
            value={categoryId}
            disabled={categories.status !== "ready"}
            aria-describedby={categoryError ? "category-error" : undefined}
            onChange={(event) => setCategoryId(event.target.value)}
          >
            <option value="">Bitte wählen</option>
            {categories.status === "ready" &&
              [...categories.categories]
                .sort((a, b) => a.name.localeCompare(b.name, "de"))
                .map((category) => (
                  <option key={category.id} value={String(category.id)}>
                    {category.name}
                  </option>
                ))}
          </Select>
        </Label>
        {categories.status === "loading" && (
          <p className="text-sm text-muted-foreground">
            Kategorien werden geladen …
          </p>
        )}
        {categories.status === "error" && (
          <Alert role="alert" variant="destructive">
            Kategorien konnten nicht geladen werden. Bitte lade die Seite
            erneut.
          </Alert>
        )}
        {categoryError && (
          <Alert id="category-error" role="alert" variant="destructive">
            {categoryError}
          </Alert>
        )}
        <Button type="submit" disabled={saving} className="justify-self-start">
          {saving ? "Wird gespeichert …" : "Ausgabe anlegen"}
        </Button>
      </form>
      {error && (
        <Alert role="alert" variant="destructive" className="mt-4">
          {error}
        </Alert>
      )}
    </>
  );
}
