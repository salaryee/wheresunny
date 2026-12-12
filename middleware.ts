import { NextRequest, NextResponse } from "next/server";

/**
 * A Korean reader who lands on the English home gets the Korean home.
 *
 * The pages stay statically prerendered: this only looks at the two headers Vercel
 * already adds to the request (`x-vercel-ip-country`) and redirects before the page
 * is served, so there is no flash of the wrong language and no per-request render.
 * An explicit choice always wins — the EN/KO switch writes the `ws-lang` cookie and
 * `?lang=en` is honoured too, so a Korean reader who wants English stays in English.
 *
 * Crawlers, link previews and social unfurlers are never redirected, so Googlebot
 * still indexes `/` and `/ko` as two canonical pages.
 */

const BOTS =
  /bot|crawler|spider|facebookexternalhit|slackbot|telegrambot|kakaotalk|whatsapp|discordbot|embedly|preview|headless/i;

const YEAR = 60 * 60 * 24 * 365;

/**
 * How long the CDN may keep each page. The same table lives in next.config.mjs —
 * and this copy is the one that counts on Vercel: a page here is rendered by a
 * function, and a function's own `Cache-Control: private, no-store` outranks the
 * header next.config sets, while a header set in middleware lands on the response
 * that actually leaves the platform. Pages that are prerendered (prerendered about
 * and privacy) take the next.config value instead, which is the same number.
 *
 * Nothing a page prints depends on the reader, so this is safe for everyone: the
 * departure city, °C/°F and the holiday list all arrive client-side.
 */
const CACHE_RULES: { test: RegExp; value: string }[] = [
  // the home board is this month's; the ticker behind it is at most five minutes old
  { test: /^\/(ko)?$/, value: "public, max-age=60, s-maxage=300, stale-while-revalidate=3600" },
  // city screens: 52 weeks of normals, rebuilt only when the dataset is rebuilt
  { test: /^(\/ko)?\/city\/[^/]+$/, value: "public, max-age=300, s-maxage=86400, stale-while-revalidate=604800" },
  // one week of one city (where a `?w=` link lands): a week of normals never changes
  { test: /^(\/ko)?\/city\/[^/]+\/w\/\d{1,2}$/, value: "public, max-age=3600, s-maxage=604800, stale-while-revalidate=2592000" },
  // a head-to-head of two cities in one week never changes
  { test: /^(\/ko)?\/compare\/[^/]+\/[^/]+$/, value: "public, max-age=3600, s-maxage=604800, stale-while-revalidate=2592000" },
  // the explorer re-orders by month
  { test: /^(\/ko)?\/destinations$/, value: "public, max-age=60, s-maxage=3600, stale-while-revalidate=86400" },
  { test: /^(\/ko)?\/(about|privacy)$/, value: "public, max-age=3600, s-maxage=604800, stale-while-revalidate=2592000" },
];

function cacheHeader(pathname: string): string | null {
  for (const rule of CACHE_RULES) if (rule.test.test(pathname)) return rule.value;
  return null;
}

/**
 * Cities the site no longer serves (v7). Their city pages are redirected in
 * next.config; a compare pair that names one has to be caught here, because the
 * pair is a single URL segment (`cusco-vs-lima`) that redirects cannot enumerate.
 */
const HELD_OUT = new Set(["cusco", "galapagos", "madeira-funchal", "florianopolis", "sao-paulo", "crete-chania", "lisbon"]);

function comparePairHeldOut(pathname: string): { ko: boolean } | null {
  const m = /^(\/ko)?\/compare\/([^/]+)\//.exec(pathname);
  if (!m) return null;
  const i = m[2].indexOf("-vs-");
  if (i < 0) return null;
  const a = m[2].slice(0, i);
  const b = m[2].slice(i + 4);
  if (!HELD_OUT.has(a) && !HELD_OUT.has(b)) return null;
  return { ko: Boolean(m[1]) };
}

export function middleware(req: NextRequest) {
  const { nextUrl } = req;
  const pairGone = comparePairHeldOut(nextUrl.pathname);
  if (pairGone) {
    const to = nextUrl.clone();
    to.pathname = pairGone.ko ? "/ko/destinations" : "/destinations";
    to.search = "";
    return NextResponse.redirect(to, 308);
  }

  /**
   * `?w=20` on a city screen becomes the week page `/city/bangkok/w/20` — the address
   * in the bar does not change (this is a rewrite, not a redirect), so every link
   * shared so far keeps working, while the page behind it can be a cached one.
   */
  const week = nextUrl.searchParams.get("w");
  if (week && /^[1-9]\d?$/.test(week) && Number(week) <= 52 && /^(\/ko)?\/city\/[^/]+$/.test(nextUrl.pathname)) {
    const to = nextUrl.clone();
    to.pathname = `${nextUrl.pathname}/w/${week}`;
    to.searchParams.delete("w");
    const res = NextResponse.rewrite(to);
    // the week page's own rule, not the overview's: this response is that page
    if (req.method === "GET") res.headers.set("cache-control", "public, max-age=3600, s-maxage=604800, stale-while-revalidate=2592000");
    return res;
  }

  /** a page that is the same for every reader leaves here cacheable */
  const withCache = (res: NextResponse) => {
    if (req.method === "GET") {
      const value = cacheHeader(nextUrl.pathname);
      if (value) res.headers.set("cache-control", value);
    }
    return res;
  };

  if (nextUrl.pathname !== "/") return withCache(NextResponse.next());

  const country = (req.headers.get("x-vercel-ip-country") || "").toUpperCase();
  if (country !== "KR") return withCache(NextResponse.next());

  const ua = req.headers.get("user-agent") || "";
  if (BOTS.test(ua)) return withCache(NextResponse.next());

  const lang = nextUrl.searchParams.get("lang");
  const cookie = req.cookies.get("ws-lang")?.value;

  if (lang === "en") {
    const res = withCache(NextResponse.next());
    res.cookies.set("ws-lang", "en", { path: "/", maxAge: YEAR, sameSite: "lax" });
    return res;
  }
  if (cookie === "en") return withCache(NextResponse.next());

  const to = nextUrl.clone();
  to.pathname = "/ko";
  to.searchParams.delete("lang");
  const res = NextResponse.redirect(to, 307);
  res.cookies.set("ws-lang", "ko", { path: "/", maxAge: YEAR, sameSite: "lax" });
  return res;
}

export const config = {
  matcher: ["/", "/city/:path*", "/destinations", "/compare/:path*", "/about", "/privacy", "/ko/:path*"],
};
