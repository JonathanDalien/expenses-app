import { useEffect, useRef, useState } from "react";
import {
  createExpense,
  deleteExpense,
  fetchExpenses,
  type Expense,
  type NewExpense,
} from "./api";

export type ExpenseListState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; expenses: Expense[] };

export function useExpenses() {
  const [list, setList] = useState<ExpenseListState>({ status: "loading" });
  const [listWarning, setListWarning] = useState("");
  const [saving, setSaving] = useState(false);
  const deletionsDuringRefresh = useRef<Set<number> | null>(null);

  useEffect(() => {
    let active = true;
    fetchExpenses()
      .then((expenses) => {
        if (active) {
          setList((current) =>
            current.status === "loading"
              ? { status: "ready", expenses }
              : current,
          );
        }
      })
      .catch(() => {
        if (active) {
          setList((current) =>
            current.status === "loading" ? { status: "error" } : current,
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function saveExpense(
    input: NewExpense,
    onSaved: () => void,
  ): Promise<void> {
    setSaving(true);
    try {
      const created = await createExpense(input);
      onSaved();
      const deleted = new Set<number>();
      deletionsDuringRefresh.current = deleted;
      try {
        const expenses = await fetchExpenses();
        setList({
          status: "ready",
          expenses: expenses.filter((expense) => !deleted.has(expense.id)),
        });
        setListWarning("");
      } catch {
        setList((current) => ({
          status: "ready",
          expenses:
            current.status === "ready"
              ? [created, ...current.expenses]
              : [created],
        }));
        setListWarning(
          "Ausgaben konnten nicht vollständig geladen werden. Bitte lade die Seite erneut.",
        );
      } finally {
        deletionsDuringRefresh.current = null;
      }
    } finally {
      setSaving(false);
    }
  }

  async function removeExpense(id: number): Promise<void> {
    await deleteExpense(id);
    deletionsDuringRefresh.current?.add(id);
    setList((current) =>
      current.status === "ready"
        ? {
            status: "ready",
            expenses: current.expenses.filter((expense) => expense.id !== id),
          }
        : current,
    );
  }

  return { list, listWarning, saving, saveExpense, removeExpense };
}
