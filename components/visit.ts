"use client";

/**
 * `?from=` is this tab's departure city, and it only exists in the address bar:
 * a page is the same HTML for every reader, so the server cannot see it. Reading
 * it after mount keeps the page prerenderable and still lets a link carry a
 * departure (the board rows and the ticker all send one).
 */
export function readFromParam(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return new URLSearchParams(window.location.search).get("from");
  } catch {
    return null;
  }
}
