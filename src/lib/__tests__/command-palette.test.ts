import { describe, expect, it } from "vitest";
import {
  getNextCommandIndex,
  matchesCommandQuery,
} from "@/lib/command-palette";

describe("command-palette helpers", () => {
  it("matches empty queries and multi-term queries across fields", () => {
    expect(matchesCommandQuery("", ["Fix bug"])).toBe(true);
    expect(matchesCommandQuery("   ", ["Fix bug"])).toBe(true);

    expect(
      matchesCommandQuery("high oauth", [
        "Implement OAuth callback",
        "HIGH",
        "In Progress",
      ])
    ).toBe(true);

    expect(
      matchesCommandQuery("high billing", [
        "Implement OAuth callback",
        "HIGH",
        "In Progress",
      ])
    ).toBe(false);

    expect(matchesCommandQuery("test", [null, undefined, ""])).toBe(false);
  });

  it("wraps keyboard navigation indices cleanly", () => {
    expect(getNextCommandIndex(0, 1, 5)).toBe(1);
    expect(getNextCommandIndex(4, 1, 5)).toBe(0);
    expect(getNextCommandIndex(0, -1, 5)).toBe(4);
    expect(getNextCommandIndex(0, 1, 0)).toBe(0);
  });
});
