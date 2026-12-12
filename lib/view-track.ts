/**
 * Count one look at one city. The detail screen and every route into it (search,
 * a list row, the ticker) land on the same URL, so the count lives there: every
 * time the city screen opens, that is one more look — reading the same city again
 * in the same browser counts again.
 *
 * The looks are collected for a few seconds and then posted together, because a
 * visit is rarely one screen: search → city → compare → another city used to be
 * four function calls and four Neon round trips, and it is now one. A page that is
 * being hidden or closed hands its queue over with `sendBeacon`, so the last look
 * of a visit is not lost to the flush it never reached. Nothing is deduplicated —
 * two looks at the same city travel as two counts, exactly as before.
 *
 * Nothing is sent when the page is driven by a browser automation flag.
 */

const FLUSH_AFTER_MS = 3000;
/** one request should carry a visit, not a scraping session */
const MAX_QUEUE = 24;

let queue: string[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let watching = false;

function post(slugs: string[], beacon: boolean): void {
  const body = JSON.stringify({ slugs });
  if (beacon && typeof navigator.sendBeacon === "function") {
    try {
      if (navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }))) return;
    } catch {
      /* fall through to fetch */
    }
  }
  fetch("/api/track", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => undefined);
}

function flush(beacon = false): void {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
  if (queue.length === 0) return;
  const slugs = queue;
  queue = [];
  post(slugs, beacon);
}

function watch(): void {
  if (watching) return;
  watching = true;
  // a hidden or closing page is the last chance to send what is queued
  window.addEventListener("pagehide", () => flush(true));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush(true);
  });
}

export function trackCityView(slug: string): void {
  if (typeof window === "undefined" || !slug) return;
  if ((navigator as Navigator & { webdriver?: boolean }).webdriver) return;

  watch();
  queue.push(slug);
  if (queue.length >= MAX_QUEUE) {
    flush();
    return;
  }
  if (timer === null) timer = setTimeout(() => flush(), FLUSH_AFTER_MS);
}
