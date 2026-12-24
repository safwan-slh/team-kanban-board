import { describe, expect, it } from "vitest";
import { formatActivityMessage } from "@/lib/format";
import {
  buildDuplicateTaskTitle,
  MAX_TASK_TITLE_LENGTH,
} from "@/lib/task-duplicate";

describe("task-duplicate", () => {
  it("appends (Copy) to normal task titles", () => {
    expect(buildDuplicateTaskTitle("Implement OAuth")).toBe(
      "Implement OAuth (Copy)"
    );
    expect(buildDuplicateTaskTitle("  Trim me  ")).toBe("Trim me (Copy)");
  });

  it("handles empty or whitespace-only titles safely", () => {
    expect(buildDuplicateTaskTitle("")).toBe("Untitled (Copy)");
    expect(buildDuplicateTaskTitle("   ")).toBe("Untitled (Copy)");
  });

  it("truncates long titles so the result never exceeds 150 characters", () => {
    const longTitle = "A".repeat(150);
    const result = buildDuplicateTaskTitle(longTitle);
    expect(result.length).toBeLessThanOrEqual(MAX_TASK_TITLE_LENGTH);
    expect(result.endsWith(" (Copy)")).toBe(true);
    expect(result.length).toBe(150);
  });

  it("formats duplicate task activity messages clearly", () => {
    expect(
      formatActivityMessage("TASK_CREATED", {
        taskTitle: "Design spec (Copy)",
        columnTitle: "To Do",
        duplicatedFrom: "Design spec",
      })
    ).toBe('duplicated "Design spec" as "Design spec (Copy)"');

    expect(
      formatActivityMessage("TASK_CREATED", {
        taskTitle: "Fresh task",
        columnTitle: "To Do",
      })
    ).toBe('created "Fresh task" in To Do');
  });
});
