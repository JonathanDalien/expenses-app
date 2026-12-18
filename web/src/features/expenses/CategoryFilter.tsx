import type { CategoriesState } from "../categories";
import { Label } from "../../shared/ui/label";
import { CategoryCombobox } from "./CategoryCombobox";
import { ALL_CATEGORIES, NO_CATEGORY } from "./filterExpenses";

type Props = {
  categories: CategoriesState;
  value: string;
  onChange: (value: string) => void;
};

const TOP_OPTIONS = [{ value: ALL_CATEGORIES, label: "Alle Kategorien" }];
const BOTTOM_OPTIONS = [{ value: NO_CATEGORY, label: "Ohne Kategorie" }];

export function CategoryFilter({ categories, value, onChange }: Props) {
  return (
    <div className="grid gap-2">
      <Label htmlFor="category-filter">Kategoriefilter</Label>
      <CategoryCombobox
        id="category-filter"
        aria-label="Kategoriefilter"
        categories={categories.status === "ready" ? categories.categories : []}
        value={value}
        onChange={onChange}
        topOptions={TOP_OPTIONS}
        bottomOptions={BOTTOM_OPTIONS}
      />
      {categories.status === "loading" && (
        <p className="text-sm text-muted-foreground">
          Kategorien werden geladen …
        </p>
      )}
    </div>
  );
}
