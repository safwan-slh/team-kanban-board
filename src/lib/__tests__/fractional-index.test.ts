import { describe, expect, it } from "vitest";
import {
  getPositionBetween,
  INITIAL_POSITION,
  MIN_POSITION_GAP,
  needsRebalance,
  POSITION_STEP,
  rebalancePositions,
} from "@/lib/fractional-index";

describe("Fractional Indexing", () => {
  it("returns INITIAL_POSITION for an empty column", () => {
    expect(getPositionBetween(null, null)).toBe(INITIAL_POSITION);
    expect(getPositionBetween(undefined, undefined)).toBe(INITIAL_POSITION);
  });

  it("appends after the last item using POSITION_STEP", () => {
    expect(getPositionBetween(1024, null)).toBe(1024 + POSITION_STEP);
    expect(getPositionBetween(2048, undefined)).toBe(2048 + POSITION_STEP);
  });

  it("prepends before the first item", () => {
    expect(getPositionBetween(null, 2048)).toBe(1024);
    expect(getPositionBetween(null, 1024)).toBe(512);
    expect(getPositionBetween(null, 100)).toBe(50);
  });

  it("computes the exact midpoint between two items", () => {
    expect(getPositionBetween(1024, 2048)).toBe(1536);
    expect(getPositionBetween(512, 1024)).toBe(768);
  });

  it("detects when gap becomes too small and requires rebalance", () => {
    const tightComputed = getPositionBetween(100, 100 + MIN_POSITION_GAP);
    expect(needsRebalance(100, 100 + MIN_POSITION_GAP, tightComputed)).toBe(
      true
    );

    const healthyComputed = getPositionBetween(1024, 2048);
    expect(needsRebalance(1024, 2048, healthyComputed)).toBe(false);

    expect(needsRebalance(null, 1, 0)).toBe(true);
    expect(needsRebalance(null, null, Number.NaN)).toBe(true);
  });

  it("rebalances positions cleanly at regular intervals", () => {
    expect(rebalancePositions(0)).toEqual([]);
    expect(rebalancePositions(4)).toEqual([1024, 2048, 3072, 4096]);
  });
});
