import { formatAmount } from "./amount";
import type { Expense } from "./api";
import type { ExpenseListState } from "./useExpenses";

type Props = {
  list: ExpenseListState;
  onSelectForDeletion: (expense: Expense) => void;
};

export function ExpenseList({ list, onSelectForDeletion }: Props) {
  if (list.status === "loading")
    return <p role="status">Ausgaben werden geladen …</p>;
  if (list.status === "error") {
    return (
      <p role="alert">
        Ausgaben konnten nicht geladen werden. Bitte lade die Seite erneut.
      </p>
    );
  }
  if (list.expenses.length === 0)
    return <p>Noch keine Ausgaben. Erfasse deine erste Ausgabe im Formular.</p>;

  const totalCents = list.expenses.reduce(
    (sum, expense) => sum + BigInt(expense.amount_cents),
    0n,
  );

  return (
    <>
      <p>{`Gesamt: ${formatAmount(totalCents)}`}</p>
      <ul aria-label="Ausgabenliste">
        {list.expenses.map((expense) => (
          <li key={expense.id}>
            <span>{expense.name}</span>
            <span>{formatAmount(expense.amount_cents)}</span>
            <span>{expense.category?.name ?? "Ohne Kategorie"}</span>
            <time dateTime={expense.paid_on}>{expense.paid_on}</time>
            <button
              type="button"
              aria-label={`${expense.name} löschen`}
              onClick={() => onSelectForDeletion(expense)}
            >
              Löschen
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
