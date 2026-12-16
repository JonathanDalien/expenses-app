import type { CategoriesState } from "../categories";
import { Label } from "../../shared/ui/label";
import { Select } from "../../shared/ui/select";
import { ALL_CATEGORIES, NO_CATEGORY } from "./filterExpenses";

type Props = {
  categories: CategoriesState;
  value: string;
  onChange: (value: string) => void;
};

export function CategoryFilter({ categories, value, onChange }: Props) {
  return (
    <div className="grid gap-2">
      <Label>
        Kategoriefilter{" "}
        <Select
          value={value}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value={ALL_CATEGORIES}>Alle Kategorien</option>
          {categories.status === "ready" &&
            [...categories.categories]
              .sort((a, b) => a.name.localeCompare(b.name, "de"))
              .map((category) => (
                <option key={category.id} value={String(category.id)}>
                  {category.name}
                </option>
              ))}
          <option value={NO_CATEGORY}>Ohne Kategorie</option>
        </Select>
      </Label>
      {categories.status === "loading" && (
        <p className="text-sm text-muted-foreground">
          Kategorien werden geladen …
        </p>
      )}
    </div>
  );
}
