import { useSyncExternalStore } from "react";

// Keep in step with the `min-width: 1024px` rules in app/globals.css.
const QUERY = "(min-width: 1024px)";

const subscribe = (change: () => void) => {
  const list = window.matchMedia(QUERY);
  list.addEventListener("change", change);
  return () => list.removeEventListener("change", change);
};

/** True on a wide screen, where the page gets its desktop layout. */
export function useDesktop() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}

/** "⌘V" on a Mac, "Ctrl+V" elsewhere. */
export const pasteKeys = () => (typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘V" : "Ctrl+V");
