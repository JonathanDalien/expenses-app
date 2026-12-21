export function normalizeForMatch(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function normalizeQuery(query: string): string {
  return normalizeForMatch(query.trim());
}
