export const INITIAL_POSITION = 1024;
export const POSITION_STEP = 1024;
export const MIN_POSITION_GAP = 0.001;

/**
 * Computes a float fractional-index position between optional prev and next neighbor positions.
 */
export function getPositionBetween(
  prev: number | null | undefined,
  next: number | null | undefined
): number {
  const hasPrev = typeof prev === "number" && Number.isFinite(prev);
  const hasNext = typeof next === "number" && Number.isFinite(next);

  if (!hasPrev && !hasNext) {
    return INITIAL_POSITION;
  }

  if (hasPrev && !hasNext) {
    return prev + POSITION_STEP;
  }

  if (!hasPrev && hasNext) {
    if (next > POSITION_STEP) {
      return next - POSITION_STEP;
    }
    return next / 2;
  }

  return (prev! + next!) / 2;
}

/**
 * Checks whether the computed fractional position is too close to either neighbor or invalid,
 * indicating that the column's tasks should be rebalanced.
 */
export function needsRebalance(
  prev: number | null | undefined,
  next: number | null | undefined,
  computed: number
): boolean {
  if (!Number.isFinite(computed) || computed <= 0) {
    return true;
  }
  if (typeof prev === "number" && Number.isFinite(prev)) {
    if (computed - prev < MIN_POSITION_GAP) {
      return true;
    }
  }
  if (typeof next === "number" && Number.isFinite(next)) {
    if (next - computed < MIN_POSITION_GAP) {
      return true;
    }
  }
  return false;
}

/**
 * Generates evenly spaced integer-valued float positions starting at 1024.
 */
export function rebalancePositions(count: number): number[] {
  if (count <= 0) {
    return [];
  }
  return Array.from({ length: count }, (_, idx) => (idx + 1) * POSITION_STEP);
}
