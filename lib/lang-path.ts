import { monthFromNumber, monthFromSlug, monthPath } from "./month-links";
import type { Lang } from "./types";

/**
 * The other language's address for the page the reader is on.
 *
 * Most routes are the same path with the `/ko` prefix, which a swap handles. The
 * twelve monthly landings are not: English lives at `/best-time/february` and Korean
 * at `/ko/month/2`, so the same swap sent a reader to `/ko/best-time/february` (404)
 * or `/month/2` (404) — the language switch was the one broken link on an otherwise
 * finished page. Those two shapes are mapped through the same `monthPath()` the
 * month chips, the sitemap and the page's own canonical use.
 */
export function twinPath(pathname: string, toKo: boolean): string {
  if (toKo) {
    // already Korean: the switch keeps the page where it is
    if (pathname === "/ko" || pathname.startsWith("/ko/")) return pathname;
    const m = /^\/best-time\/([a-z]+)$/.exec(pathname);
    const month = m ? monthFromSlug(m[1]) : null;
    if (month !== null) return monthPath("ko", month);
    return `/ko${pathname === "/" ? "" : pathname}`;
  }
  const m = /^\/ko\/month\/(\d{1,2})$/.exec(pathname);
  // monthFromNumber gives the plain 1..12 month; monthPath takes a 0-based index
  // (`/ko/month/2` ↔ `/best-time/february`, not `march`)
  const n = m ? monthFromNumber(m[1]) : null;
  if (n !== null) return monthPath("en", n - 1);
  return pathname.replace(/^\/ko/, "") || "/";
}

/**
 * Remember the reader's language choice, so the IP-based Korean redirect never
 * overrides it on the next visit.
 */
export function rememberLang(lang: Lang) {
  document.cookie = `ws-lang=${lang}; path=/; max-age=31536000; samesite=lax`;
  try {
    localStorage.setItem("ws-lang", lang);
  } catch {
    /* private mode */
  }
}
