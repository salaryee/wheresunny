/**
 * Count one look at one city per browsing session. The detail screen and every
 * route into it (search, a list row, the ticker) land on the same URL, so the count
 * lives there and this helper only guards against counting the same city twice in
 * one session — a reader flicking between months on a city page is one visit.
 *
 * Nothing is sent when the page is driven by a browser automation flag.
 */
const SEEN_KEY = "ws-viewed";

export function trackCityView(slug: string): void {
  if (typeof window === "undefined" || !slug) return;
  if ((navigator as Navigator & { webdriver?: boolean }).webdriver) return;

  try {
    const raw = sessionStorage.getItem(SEEN_KEY);
    const seen: string[] = raw ? (JSON.parse(raw) as string[]) : [];
    if (Array.isArray(seen) && seen.includes(slug)) return;
    sessionStorage.setItem(SEEN_KEY, JSON.stringify([...(Array.isArray(seen) ? seen : []), slug].slice(-80)));
  } catch {
    /* private mode: count it, just without the session guard */
  }

  const body = JSON.stringify({ slug });
  try {
    if (typeof navigator.sendBeacon === "function") {
      const sent = navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
      if (sent) return;
    }
  } catch {
    /* fall through to fetch */
  }
  fetch("/api/track", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => undefined);
}
