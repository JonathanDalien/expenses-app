import { useState, type FormEvent } from "react";
import { parseAmount } from "./amount";
import { ExpenseValidationError, type NewExpense } from "./api";

type Props = {
  saving: boolean;
  onSave: (expense: NewExpense, onSaved: () => void) => Promise<void>;
};

function validateForm(
  name: string,
  amount: string,
  paidOn: string,
): NewExpense {
  const trimmedName = name.trim();
  if (!trimmedName) throw new Error("Bitte eine Bezeichnung eingeben.");
  const amountCents = parseAmount(amount);
  if (!paidOn) throw new Error("Bitte ein Zahlungsdatum eingeben.");
  return { name: trimmedName, amount_cents: amountCents, paid_on: paidOn };
}

export function ExpenseForm({ saving, onSave }: Props) {
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [paidOn, setPaidOn] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    let expense: NewExpense;
    try {
      expense = validateForm(name, amount, paidOn);
    } catch (failure) {
      if (!(failure instanceof Error)) throw failure;
      setError(failure.message);
      return;
    }

    setError("");
    try {
      await onSave(expense, () => {
        setName("");
        setAmount("");
        setPaidOn("");
      });
    } catch (failure) {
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
        <button type="submit" disabled={saving}>
          {saving ? "Wird gespeichert …" : "Ausgabe anlegen"}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
