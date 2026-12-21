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

/* yeti is Naver's crawler and does not carry "bot" in its UA ("Yeti/1.1 (NHN
   Corp.; ...)"); a 307 to /ko would hide the root's verification meta from the
   Search Advisor ownership check, so it counts as a crawler here.
   mediapartners-google is the AdSense crawler: its UA carries neither "bot" nor
   "crawler" ("Mediapartners-Google"), so a KR country header would otherwise get
   the 307 to /ko instead of reading the English root. AdsBot-Google and
   AdsBot-Google-Mobile both contain "bot" and are matched by the same rule. */
const BOTS =
  /bot|crawler|spider|yeti|mediapartners-google|facebookexternalhit|slackbot|telegrambot|kakaotalk|whatsapp|discordbot|embedly|preview|headless/i;

const YEAR = 60 * 60 * 24 * 365;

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
   *
   * Why a path and not the query: a page that reads a search parameter cannot be
   * prerendered, and Vercel keeps the `private, no-store` such a page carries no
   * matter what next.config or this file says — measured on the deployment. A
   * prerendered page keeps the next.config header (that is the one table that
   * counts), so this rewrite is what lets a week be served from the edge.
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

  if (nextUrl.pathname !== "/") return NextResponse.next();

  const country = (req.headers.get("x-vercel-ip-country") || "").toUpperCase();
  if (country !== "KR") return NextResponse.next();

  const ua = req.headers.get("user-agent") || "";
  if (BOTS.test(ua)) return NextResponse.next();

  const lang = nextUrl.searchParams.get("lang");
  const cookie = req.cookies.get("ws-lang")?.value;

  if (lang === "en") {
    const res = NextResponse.next();
    res.cookies.set("ws-lang", "en", { path: "/", maxAge: YEAR, sameSite: "lax" });
    return res;
  }
  if (cookie === "en") return NextResponse.next();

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
