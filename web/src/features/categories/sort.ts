import type { Category } from "./api";

export function sortCategoriesByName(categories: Category[]): Category[] {
  return [...categories].sort((a, b) => a.name.localeCompare(b.name, "de"));
}
