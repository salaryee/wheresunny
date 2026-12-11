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

export const config = { matcher: ["/", "/compare/:path*", "/ko/compare/:path*"] };
