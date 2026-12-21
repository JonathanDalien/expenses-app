import { containsQuery, normalizeQuery } from "./matchesQuery";

export function filterCategories<T extends { name: string }>(
  categories: readonly T[],
  query: string,
): T[] {
  const needle = normalizeQuery(query);
  return categories
    .filter((category) => containsQuery(category.name, needle))
    .sort((a, b) => a.name.localeCompare(b.name, "de"));
}
