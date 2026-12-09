import { useEffect, useState } from "react";

type Expense = {
  id: number;
  name: string;
  amount_cents: number;
  paid_on: string;
};

type ListState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; expenses: Expense[] };

export function App() {
  const [list, setList] = useState<ListState>({ status: "loading" });

  useEffect(() => {
    let active = true;
    fetch("/api/expenses")
      .then((response) => {
        if (!response.ok) throw new Error("Abruf fehlgeschlagen");
        return response.json() as Promise<Expense[]>;
      })
      .then((expenses) => {
        if (active) setList({ status: "ready", expenses });
      })
      .catch(() => {
        if (active) setList({ status: "error" });
      });
    return () => { active = false; };
  }, []);

  return (
    <main>
      <h1>Ausgaben</h1>
      {list.status === "loading" && <p role="status">Ausgaben werden geladen …</p>}
      {list.status === "error" && <p role="alert">Ausgaben konnten nicht geladen werden. Bitte lade die Seite erneut.</p>}
      {list.status === "ready" && list.expenses.length === 0 && (
        <p>Noch keine Ausgaben</p>
      )}
      {list.status === "ready" && list.expenses.length > 0 && (
        <ul aria-label="Ausgabenliste">
          {list.expenses.map((expense) => (
            <li key={expense.id}>
              <span>{expense.name}</span>
              <span>{expense.amount_cents} Cent</span>
              <time dateTime={expense.paid_on}>{expense.paid_on}</time>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
