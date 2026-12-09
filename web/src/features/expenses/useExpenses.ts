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
  const deletionsDuringInitialLoad = useRef<Set<number> | null>(null);
  const deletionsDuringRefresh = useRef<Set<number> | null>(null);

  useEffect(() => {
    const deleted = new Set<number>();
    deletionsDuringInitialLoad.current = deleted;
    fetchExpenses()
      .then((expenses) => {
        if (deletionsDuringInitialLoad.current !== deleted) return;
        deletionsDuringInitialLoad.current = null;
        const remaining = expenses.filter(
          (expense) => !deleted.has(expense.id),
        );
        const loadedIds = new Set(remaining.map((expense) => expense.id));
        setList((current) => ({
          status: "ready",
          expenses:
            current.status === "ready"
              ? [
                  ...current.expenses.filter(
                    (expense) => !loadedIds.has(expense.id),
                  ),
                  ...remaining,
                ].sort((first, second) =>
                  second.paid_on.localeCompare(first.paid_on),
                )
              : remaining,
        }));
      })
      .catch(() => {
        if (deletionsDuringInitialLoad.current === deleted) {
          deletionsDuringInitialLoad.current = null;
          setList((current) =>
            current.status === "loading" ? { status: "error" } : current,
          );
        }
      });
    return () => {
      deletionsDuringInitialLoad.current = null;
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
        deletionsDuringInitialLoad.current = null;
        setList({
          status: "ready",
          expenses: expenses.filter((expense) => !deleted.has(expense.id)),
        });
        setListWarning("");
      } catch {
        if (!deleted.has(created.id)) {
          setList((current) => {
            const expenses = current.status === "ready" ? current.expenses : [];
            if (expenses.some((expense) => expense.id === created.id))
              return current;
            return { status: "ready", expenses: [created, ...expenses] };
          });
        }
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
    deletionsDuringInitialLoad.current?.add(id);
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
