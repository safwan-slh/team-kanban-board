export type BoardShortcutAction =
  | { type: "new-task" }
  | { type: "focus-search" }
  | { type: "set-view"; view: "board" | "list" | "calendar" }
  | { type: "toggle-shortcuts-help" }
  | { type: "toggle-command-palette" }
  | { type: "escape" };

export interface KeyboardEventLike {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  isComposing?: boolean;
}

/**
 * Returns true when focus is inside an input, textarea, select, or contenteditable element
 * so single-key board shortcuts never hijack text typing.
 */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== "object") {
    return false;
  }

  const el = target as {
    tagName?: string;
    isContentEditable?: boolean;
    getAttribute?: (name: string) => string | null;
    closest?: (selector: string) => unknown;
  };

  const tag = el.tagName?.toUpperCase();
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    return true;
  }

  if (el.isContentEditable) {
    return true;
  }

  const contentEditable = el.getAttribute?.("contenteditable");
  if (contentEditable === "" || contentEditable === "true") {
    return true;
  }

  const role = el.getAttribute?.("role");
  if (role === "textbox" || role === "combobox") {
    return true;
  }

  if (
    typeof el.closest === "function" &&
    el.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]')
  ) {
    return true;
  }

  return false;
}

/**
 * Resolves a keydown event into a board shortcut action.
 */
export function resolveBoardShortcut(
  event: KeyboardEventLike,
  options: { isEditable: boolean; hasOpenOverlay: boolean }
): BoardShortcutAction | null {
  if (event.isComposing) {
    return null;
  }

  if (
    (event.metaKey || event.ctrlKey) &&
    !event.altKey &&
    event.key.toLowerCase() === "k"
  ) {
    return { type: "toggle-command-palette" };
  }

  if (event.key === "Escape") {
    return { type: "escape" };
  }

  if (event.metaKey || event.ctrlKey || event.altKey) {
    return null;
  }

  if (options.isEditable || options.hasOpenOverlay) {
    return null;
  }

  switch (event.key) {
    case "c":
    case "C":
      return { type: "new-task" };
    case "/":
      return { type: "focus-search" };
    case "1":
      return { type: "set-view", view: "board" };
    case "2":
      return { type: "set-view", view: "list" };
    case "3":
      return { type: "set-view", view: "calendar" };
    case "?":
      return { type: "toggle-shortcuts-help" };
    default:
      return null;
  }
}
