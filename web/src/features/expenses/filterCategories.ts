function normalize(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function filterCategories<T extends { name: string }>(
  categories: readonly T[],
  query: string,
): T[] {
  const needle = normalize(query.trim());
  return categories
    .filter((category) => normalize(category.name).includes(needle))
    .sort((a, b) => a.name.localeCompare(b.name, "de"));
}
