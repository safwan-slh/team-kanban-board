export const MAX_TASK_TITLE_LENGTH = 150;
const COPY_SUFFIX = " (Copy)";

/**
 * Builds a duplicated task title guaranteed to stay within the 150-char validation limit.
 */
export function buildDuplicateTaskTitle(originalTitle: string): string {
  const trimmed = originalTitle.trim();
  if (!trimmed) {
    return `Untitled${COPY_SUFFIX}`;
  }

  const candidate = `${trimmed}${COPY_SUFFIX}`;
  if (candidate.length <= MAX_TASK_TITLE_LENGTH) {
    return candidate;
  }

  const maxBaseLength = MAX_TASK_TITLE_LENGTH - COPY_SUFFIX.length;
  const truncatedBase = trimmed.slice(0, maxBaseLength).trimEnd();
  return `${truncatedBase}${COPY_SUFFIX}`;
}
