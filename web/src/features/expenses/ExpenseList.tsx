import { Alert } from "../../shared/ui/alert";
import { Badge } from "../../shared/ui/badge";
import { Button } from "../../shared/ui/button";
import { Input } from "../../shared/ui/input";
import { Label } from "../../shared/ui/label";
import { Card, CardContent, CardHeader } from "../../shared/ui/card";
import { Skeleton } from "../../shared/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../shared/ui/table";
import type { CategoriesState } from "../categories";
import { averageCents, formatAmount } from "./amount";
import type { Expense } from "./api";
import { CategoryFilter } from "./CategoryFilter";
import { ALL_CATEGORIES, filterExpenses } from "./filterExpenses";
import { sortExpenses, type ExpenseSortOrder } from "./sortExpenses";
import type { ExpenseListState } from "./useExpenses";

type Props = {
  list: ExpenseListState;
  onSelectForDeletion: (expense: Expense) => void;
  categories?: CategoriesState;
  categoryFilter?: string;
  onCategoryFilterChange?: (value: string) => void;
  searchQuery?: string;
  onSearchQueryChange?: (value: string) => void;
  sortOrder?: ExpenseSortOrder;
  onSortOrderChange?: (value: ExpenseSortOrder) => void;
};

const SORT_OPTIONS: { value: ExpenseSortOrder; label: string }[] = [
  { value: "newest", label: "Neueste zuerst" },
  { value: "highest", label: "Höchster Betrag zuerst" },
];

export function ExpenseList({
  list,
  onSelectForDeletion,
  categories = { status: "error" },
  categoryFilter = ALL_CATEGORIES,
  onCategoryFilterChange,
  searchQuery = "",
  onSearchQueryChange,
  sortOrder = "newest",
  onSortOrderChange,
}: Props) {
  if (list.status === "loading") {
    return (
      <Card>
        <CardContent className="grid gap-3 pt-6">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-full" />
          <p role="status" className="text-sm text-muted-foreground">
            Ausgaben werden geladen …
          </p>
        </CardContent>
      </Card>
    );
  }
  if (list.status === "error") {
    return (
      <Card>
        <CardContent className="pt-6">
          <Alert variant="destructive" role="alert">
            Ausgaben konnten nicht geladen werden. Bitte lade die Seite erneut.
          </Alert>
        </CardContent>
      </Card>
    );
  }
  if (list.expenses.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6">
          <Alert>
            Noch keine Ausgaben. Erfasse deine erste Ausgabe im Formular.
          </Alert>
        </CardContent>
      </Card>
    );
  }

  const visible = sortExpenses(
    filterExpenses(list.expenses, categoryFilter, searchQuery),
    sortOrder,
  );
  const totalCents = visible.reduce(
    (sum, expense) => sum + BigInt(expense.amount_cents),
    0n,
  );

  return (
    <Card>
      <CardHeader>
        {onSearchQueryChange && (
          <div className="grid gap-2">
            <Label htmlFor="expense-search">Ausgaben durchsuchen</Label>
            <Input
              id="expense-search"
              type="search"
              value={searchQuery}
              onChange={(event) => onSearchQueryChange(event.target.value)}
            />
          </div>
        )}
        {onCategoryFilterChange && (
          <CategoryFilter
            categories={categories}
            value={categoryFilter}
            onChange={onCategoryFilterChange}
          />
        )}
        {onSortOrderChange && (
          <div role="group" aria-label="Sortierung" className="flex gap-2">
            {SORT_OPTIONS.map((option) => (
              <Button
                key={option.value}
                type="button"
                aria-pressed={sortOrder === option.value}
                className={
                  sortOrder === option.value
                    ? "h-8 px-3"
                    : "h-8 bg-transparent px-3 text-foreground ring-1 ring-border hover:bg-muted"
                }
                onClick={() => onSortOrderChange(option.value)}
              >
                {option.label}
              </Button>
            ))}
          </div>
        )}
        <p className="text-sm text-muted-foreground">
          {visible.length === 1 ? "1 Ausgabe" : `${visible.length} Ausgaben`}
        </p>
      </CardHeader>
      <CardContent>
        {visible.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Keine Ausgaben in dieser Auswahl.
          </p>
        ) : (
          <Table aria-label="Ausgabenliste">
            <TableHeader>
              <TableRow>
                <TableHead>Bezeichnung</TableHead>
                <TableHead className="text-right">Betrag</TableHead>
                <TableHead>Kategorie</TableHead>
                <TableHead>Datum</TableHead>
                <TableHead>
                  <span className="sr-only">Aktionen</span>
                </TableHead>
              </TableRow>
              <TableRow className="border-b-4 border-foreground/30 bg-muted text-base font-semibold text-foreground hover:bg-muted">
                <TableCell className="font-semibold">Summe:</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">
                  {formatAmount(totalCents)}
                </TableCell>
                <TableCell />
                <TableCell />
                <TableCell />
              </TableRow>
              <TableRow className="border-b-4 border-foreground/30 bg-muted text-base font-semibold text-foreground hover:bg-muted">
                <TableCell className="font-semibold">Durchschnitt:</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">
                  {formatAmount(averageCents(totalCents, visible.length))}
                </TableCell>
                <TableCell />
                <TableCell />
                <TableCell />
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((expense) => (
                <TableRow key={expense.id}>
                  <TableCell>{expense.name}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatAmount(expense.amount_cents)}
                  </TableCell>
                  <TableCell>
                    <Badge>{expense.category?.name ?? "Ohne Kategorie"}</Badge>
                  </TableCell>
                  <TableCell>
                    <time dateTime={expense.paid_on}>{expense.paid_on}</time>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      type="button"
                      className="h-8 px-3"
                      aria-label={`${expense.name} löschen`}
                      onClick={() => onSelectForDeletion(expense)}
                    >
                      Löschen
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
