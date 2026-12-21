export function normalizeSearchText(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function normalizeQuery(query: string): string {
  return normalizeSearchText(query.trim());
}

export function containsQuery(text: string, normalizedQuery: string): boolean {
  return normalizeSearchText(text).includes(normalizedQuery);
}
