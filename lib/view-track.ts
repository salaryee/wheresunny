/**
 * Count one look at one city — once per visit, not once per refresh.
 *
 * The detail screen and every route into it (search, a list row, the ticker) land on the
 * same URL, so the count lives there. A reader who opens 다낭, goes back, and opens it
 * again is exploring one city, not two readings of it; a reader who reloads to check the
 * rain again is not a second reader either. So a slug already counted in this browser
 * session is skipped: the weekly ranking counts cities people read, and reloading your
 * own page twenty times should not walk a city up the row.
 *
 * The session, not a cookie: `sessionStorage` ends with the tab, and the same reader who
 * comes back tomorrow is a new visit and counts again. It holds nothing but city slugs
 * already seen, is read and written inside `try` because private mode can refuse it, and
 * if it refuses, the counter falls back to the old behaviour (every look counts) rather
 * than losing the whole count.
 *
 * The looks are collected for a few seconds and then posted together, because a visit is
 * rarely one screen: search → city → compare → another city used to be four function
 * calls and four Neon round trips, and it is now one. A page that is being hidden or
 * closed hands its queue over with `sendBeacon`, so the last look of a visit is not lost
 * to the flush it never reached.
 *
 * Nothing is sent when the page is driven by a browser automation flag.
 */

const FLUSH_AFTER_MS = 3000;
/** one request should carry a visit, not a scraping session */
const MAX_QUEUE = 24;
/** a session that reads more cities than this is browsing, and the oldest are let go */
const MAX_SEEN = 200;
const SEEN_KEY = "ws-city-seen";

let queue: string[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let watching = false;

/** in-memory mirror of SEEN_KEY, so a screen opened twice in one page never even asks */
let seen: Set<string> | null = null;

function seenNow(): Set<string> {
  if (seen) return seen;
  seen = new Set();
  try {
    const raw = window.sessionStorage.getItem(SEEN_KEY);
    if (raw) {
      const list: unknown = JSON.parse(raw);
      if (Array.isArray(list)) for (const v of list) if (typeof v === "string") seen.add(v);
    }
  } catch {
    /* private mode, or a value someone else wrote: start empty */
  }
  return seen;
}

function remember(set: Set<string>): void {
  try {
    const list = [...set];
    window.sessionStorage.setItem(SEEN_KEY, JSON.stringify(list.slice(-MAX_SEEN)));
  } catch {
    /* private mode: the in-memory set still dedupes this page */
  }
}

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

  const counted = seenNow();
  if (counted.has(slug)) return;
  counted.add(slug);
  remember(counted);

  watch();
  queue.push(slug);
  if (queue.length >= MAX_QUEUE) {
    flush();
    return;
  }
  if (timer === null) timer = setTimeout(() => flush(), FLUSH_AFTER_MS);
}
