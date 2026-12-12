/**
 * GA4 custom events — the four things a reader does that a page view cannot tell apart:
 * picking a city from search, tapping the recent-destinations ticker, opening a
 * comparison, and sharing one. Page views stay the base; these ride on top of them.
 *
 * Sending must never be a reason a tap fails. The gtag script is loaded with
 * `afterInteractive`, an ad blocker can drop it entirely, and a reader can reach a
 * button in the first few hundred milliseconds, before `window.gtag` exists. Each of
 * those cases ends here quietly, with no error and no console noise.
 */

type GaValue = string | number | boolean | undefined | null;

type Gtag = (...args: unknown[]) => void;

declare global {
  interface Window {
    gtag?: Gtag;
  }
}

/** GA4 keeps string parameter values to 100 characters; a long search term is cut, not rejected */
const MAX_VALUE = 100;

export function trackGaEvent(name: string, params: Record<string, GaValue> = {}): void {
  if (typeof window === "undefined") return; // server render — there is nothing to measure yet
  const gtag = window.gtag;
  if (typeof gtag !== "function") return; // blocked, or the script has not landed yet

  // empty and missing values are dropped rather than sent as "(not set)"
  const clean: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    clean[key] = typeof value === "string" ? value.slice(0, MAX_VALUE) : value;
  }

  try {
    gtag("event", name, clean);
  } catch {
    /* a broken measurement layer is not the reader's problem */
  }
}
