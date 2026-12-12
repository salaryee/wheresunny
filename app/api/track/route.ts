import { NextResponse } from "next/server";
import { CITY_BY_SLUG } from "@/lib/data";
import { addCityViews } from "@/lib/views-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The views of one reader's visit — a list of city slugs, or a single `slug` from a
 * client that predates the list. Nothing else is accepted and nothing else is
 * written: the table keeps a slug, a day and a count, never an IP, a user agent or
 * a cookie.
 *
 * Batching is why this endpoint survives a spike: lib/view-track.ts collects the
 * cities a reader opens and sends them together, so one visit that goes city →
 * compare → city costs one function call and one statement instead of three. The
 * counts are still per look — the same city twice is sent twice and written twice.
 *
 * Crawlers are ignored so the ranking counts people, not bots. A preview fetcher
 * (Slack, KakaoTalk, X) is a bot too even when it announces itself politely.
 */
const BOT =
  /bot|crawler|spider|headless|curl|wget|vercel|lighthouse|slurp|bingpreview|facebookexternalhit|kakaotalk-scrap|slackbot|twitterbot|discordbot|telegrambot|whatsapp|pinterest/i;

const NO_STORE = { "cache-control": "no-store" };
const NO_CONTENT = new NextResponse(null, { status: 204, headers: NO_STORE });

/** one request may carry a short visit, not a scraping session */
const MAX_BATCH = 24;

export async function POST(req: Request) {
  const ua = req.headers.get("user-agent") ?? "";
  if (BOT.test(ua)) return NO_CONTENT;

  // A browser on another site can post here too; only our own pages may count.
  const origin = req.headers.get("origin");
  if (origin) {
    let host = "";
    try {
      host = new URL(origin).host;
    } catch {
      return new NextResponse(null, { status: 403, headers: NO_STORE });
    }
    const self = req.headers.get("host") ?? "";
    if (host !== self) return new NextResponse(null, { status: 403, headers: NO_STORE });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400, headers: NO_STORE });
  }

  const raw = body as { slug?: unknown; slugs?: unknown } | null;
  const list = Array.isArray(raw?.slugs) ? raw!.slugs : [raw?.slug];
  if (list.length === 0 || list.length > MAX_BATCH) {
    return NextResponse.json({ ok: false, error: "bad_batch" }, { status: 400, headers: NO_STORE });
  }

  /** slug → how many looks this request stands for */
  const counts = new Map<string, number>();
  for (const value of list) {
    if (typeof value !== "string") {
      return NextResponse.json({ ok: false, error: "unknown_city" }, { status: 400, headers: NO_STORE });
    }
    const slug = value.trim();
    if (!slug || slug.length > 80 || !CITY_BY_SLUG.has(slug)) {
      return NextResponse.json({ ok: false, error: "unknown_city" }, { status: 400, headers: NO_STORE });
    }
    counts.set(slug, (counts.get(slug) ?? 0) + 1);
  }

  try {
    await addCityViews(counts);
  } catch (err) {
    // a counter must never answer a reader with an error page, but a silent counter is
    // how a broken write hides: the log line is what tells us the count stopped
    console.error("track: could not record the view", err);
    return NO_CONTENT;
  }
  return NO_CONTENT;
}
