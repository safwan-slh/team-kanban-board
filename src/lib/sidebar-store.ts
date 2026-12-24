const SIDEBAR_STORAGE_KEY = "linearboard.sidebar.collapsed";
const SIDEBAR_CHANGE_EVENT = "linearboard:sidebar-collapsed-change";

export function subscribeSidebarCollapsed(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(SIDEBAR_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(SIDEBAR_CHANGE_EVENT, callback);
  };
}

export function getSidebarCollapsedSnapshot(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function getSidebarCollapsedServerSnapshot(): boolean {
  return false;
}

export function setSidebarCollapsedPreference(next: boolean) {
  try {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
  } catch {
    // Ignore storage errors (private browsing / quota)
  }
  window.dispatchEvent(new Event(SIDEBAR_CHANGE_EVENT));
}
