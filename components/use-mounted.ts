"use client";

import { useEffect, useState } from "react";

/**
 * False on the server render and on the hydration render, true right after.
 *
 * Why a link needs it: the server HTML every crawler reads must carry only clean
 * URLs — no `?from=` and no `?w=` — because those parameter URLs were being counted
 * as "alternate page with proper canonical tag" in Search Console (508 SSR anchors
 * on 2026-12-21). Once the page is interactive, the same link can again carry the
 * reader's departure city and the recommended week, so a click still opens the same
 * week and keeps the departure comparison the reader chose.
 *
 * The first client render must equal the server HTML (hydration), so the parameter
 * form is only applied from the effect onward — an attribute update, no re-layout.
 */
export function useMounted(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}
