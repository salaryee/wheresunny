/**
 * Count one look at one city. The detail screen and every route into it (search,
 * a list row, the ticker) land on the same URL, so the count lives there: every
 * time the city screen opens, that is one more look — reading the same city again
 * in the same browser counts again.
 *
 * Nothing is sent when the page is driven by a browser automation flag.
 */
export function trackCityView(slug: string): void {
  if (typeof window === "undefined" || !slug) return;
  if ((navigator as Navigator & { webdriver?: boolean }).webdriver) return;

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
