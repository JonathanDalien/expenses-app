import { useState } from "react";
import { useCategories } from "../features/categories";
import {
  DeleteExpenseDialog,
  ExpenseForm,
  ExpenseList,
  useExpenses,
  type Expense,
} from "../features/expenses";

export function ExpensesPage() {
  const { list, listWarning, saving, saveExpense, removeExpense } =
    useExpenses();
  const categories = useCategories();
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);

  return (
    <main>
      <h1>Ausgaben</h1>
      <ExpenseForm
        categories={categories}
        saving={saving}
        onSave={saveExpense}
      />
      {listWarning && <p role="alert">{listWarning}</p>}
      <ExpenseList list={list} onSelectForDeletion={setDeleteTarget} />
      <footer>Expenses</footer>
      {deleteTarget && (
        <DeleteExpenseDialog
          key={deleteTarget.id}
          expense={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onDelete={removeExpense}
        />
      )}
    </main>
  );
}
