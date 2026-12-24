/**
 * Multi-term case-insensitive substring matcher for Command Palette items.
 * Every whitespace-separated query token must appear in at least one field.
 */
export function matchesCommandQuery(
  query: string,
  fields: Array<string | null | undefined>
): boolean {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return true;

  const terms = normalizedQuery.split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;

  const haystack = fields
    .filter((f): f is string => typeof f === "string" && f.length > 0)
    .map((f) => f.toLowerCase());

  if (haystack.length === 0) return false;

  return terms.every((term) => haystack.some((field) => field.includes(term)));
}

/**
 * Computes the next wrapped index for vertical keyboard navigation in a list.
 */
export function getNextCommandIndex(
  current: number,
  delta: 1 | -1,
  total: number
): number {
  if (total <= 0) return 0;
  return (current + delta + total) % total;
}
