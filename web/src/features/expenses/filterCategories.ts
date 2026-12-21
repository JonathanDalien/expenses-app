import { normalizeForMatch, normalizeQuery } from "./matchText";

export function filterCategories<T extends { name: string }>(
  categories: readonly T[],
  query: string,
): T[] {
  const needle = normalizeQuery(query);
  return categories
    .filter((category) => normalizeForMatch(category.name).includes(needle))
    .sort((a, b) => a.name.localeCompare(b.name, "de"));
}
