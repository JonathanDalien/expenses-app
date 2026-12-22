import { useState } from "react";
import { useCategories } from "../features/categories";
import {
  DeleteExpenseDialog,
  ExpenseForm,
  ExpenseList,
  useExpenses,
  type Expense,
  type ExpenseSortOrder,
} from "../features/expenses";
import { Alert } from "../shared/ui/alert";
import { Card, CardContent } from "../shared/ui/card";

export function ExpensesPage() {
  const { list, listWarning, saving, saveExpense, removeExpense } =
    useExpenses();
  const categories = useCategories();
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOrder, setSortOrder] = useState<ExpenseSortOrder>("newest");
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);

  return (
    <main className="mx-auto grid w-full max-w-3xl gap-6 px-4 py-10">
      <header className="grid gap-1">
        <h1 className="text-3xl font-bold tracking-tight">Ausgaben</h1>
        <p className="text-muted-foreground">
          Erfasse deine Ausgaben und behalte den Überblick.
        </p>
      </header>
      <Card>
        <CardContent className="pt-6">
          <ExpenseForm
            categories={categories}
            saving={saving}
            onSave={(expense, onSaved) =>
              saveExpense(expense, () => {
                onSaved();
                setCategoryFilter("all");
                setSearchQuery("");
              })
            }
          />
        </CardContent>
      </Card>
      {listWarning && <Alert role="alert">{listWarning}</Alert>}
      <ExpenseList
        list={list}
        onSelectForDeletion={setDeleteTarget}
        categories={categories}
        categoryFilter={categoryFilter}
        onCategoryFilterChange={setCategoryFilter}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        sortOrder={sortOrder}
        onSortOrderChange={setSortOrder}
      />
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
