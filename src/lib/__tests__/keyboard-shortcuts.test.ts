import { describe, expect, it } from "vitest";
import {
  isEditableTarget,
  resolveBoardShortcut,
} from "@/lib/keyboard-shortcuts";

function makeKeyEvent(
  key: string,
  overrides: Partial<{
    metaKey: boolean;
    ctrlKey: boolean;
    altKey: boolean;
    shiftKey: boolean;
    isComposing: boolean;
  }> = {}
) {
  return {
    key,
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    isComposing: false,
    ...overrides,
  };
}

describe("keyboard-shortcuts", () => {
  it("detects editable targets accurately", () => {
    expect(isEditableTarget(null)).toBe(false);
    expect(isEditableTarget({ tagName: "DIV" } as unknown as EventTarget)).toBe(
      false
    );
    expect(
      isEditableTarget({ tagName: "INPUT" } as unknown as EventTarget)
    ).toBe(true);
    expect(
      isEditableTarget({ tagName: "TEXTAREA" } as unknown as EventTarget)
    ).toBe(true);
    expect(
      isEditableTarget({ tagName: "SELECT" } as unknown as EventTarget)
    ).toBe(true);
    expect(
      isEditableTarget({
        tagName: "DIV",
        isContentEditable: true,
      } as unknown as EventTarget)
    ).toBe(true);
    expect(
      isEditableTarget({
        tagName: "DIV",
        getAttribute: (name: string) =>
          name === "role" ? "textbox" : null,
      } as unknown as EventTarget)
    ).toBe(true);
  });

  it("resolves board shortcuts when focus is outside inputs and overlays", () => {
    const opts = { isEditable: false, hasOpenOverlay: false };
    expect(resolveBoardShortcut(makeKeyEvent("c"), opts)).toEqual({
      type: "new-task",
    });
    expect(resolveBoardShortcut(makeKeyEvent("C"), opts)).toEqual({
      type: "new-task",
    });
    expect(resolveBoardShortcut(makeKeyEvent("/"), opts)).toEqual({
      type: "focus-search",
    });
    expect(resolveBoardShortcut(makeKeyEvent("1"), opts)).toEqual({
      type: "set-view",
      view: "board",
    });
    expect(resolveBoardShortcut(makeKeyEvent("2"), opts)).toEqual({
      type: "set-view",
      view: "list",
    });
    expect(resolveBoardShortcut(makeKeyEvent("3"), opts)).toEqual({
      type: "set-view",
      view: "calendar",
    });
    expect(resolveBoardShortcut(makeKeyEvent("?"), opts)).toEqual({
      type: "toggle-shortcuts-help",
    });
  });

  it("ignores single-key shortcuts while typing, when an overlay is open, or with modifiers", () => {
    expect(
      resolveBoardShortcut(makeKeyEvent("c"), {
        isEditable: true,
        hasOpenOverlay: false,
      })
    ).toBeNull();
    expect(
      resolveBoardShortcut(makeKeyEvent("1"), {
        isEditable: false,
        hasOpenOverlay: true,
      })
    ).toBeNull();
    expect(
      resolveBoardShortcut(makeKeyEvent("c", { metaKey: true }), {
        isEditable: false,
        hasOpenOverlay: false,
      })
    ).toBeNull();
    expect(
      resolveBoardShortcut(makeKeyEvent("c", { ctrlKey: true }), {
        isEditable: false,
        hasOpenOverlay: false,
      })
    ).toBeNull();
    expect(
      resolveBoardShortcut(makeKeyEvent("c", { isComposing: true }), {
        isEditable: false,
        hasOpenOverlay: false,
      })
    ).toBeNull();
  });

  it("always allows Escape even inside editable fields or open overlays", () => {
    expect(
      resolveBoardShortcut(makeKeyEvent("Escape"), {
        isEditable: true,
        hasOpenOverlay: false,
      })
    ).toEqual({ type: "escape" });
    expect(
      resolveBoardShortcut(makeKeyEvent("Escape"), {
        isEditable: false,
        hasOpenOverlay: true,
      })
    ).toEqual({ type: "escape" });
  });

  it("resolves Cmd+K and Ctrl+K for command palette even inside inputs or overlays", () => {
    expect(
      resolveBoardShortcut(makeKeyEvent("k", { metaKey: true }), {
        isEditable: true,
        hasOpenOverlay: false,
      })
    ).toEqual({ type: "toggle-command-palette" });
    expect(
      resolveBoardShortcut(makeKeyEvent("K", { ctrlKey: true }), {
        isEditable: false,
        hasOpenOverlay: true,
      })
    ).toEqual({ type: "toggle-command-palette" });
  });
});
