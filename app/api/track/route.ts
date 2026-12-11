import { NextResponse } from "next/server";
import { CITY_BY_SLUG } from "@/lib/data";
import { addCityView } from "@/lib/views-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * One view of one city. The reader is never identified: the body is a slug, the
 * table keeps a day and a count, and nothing else is written down.
 *
 * Crawlers are ignored so the ranking counts people, not bots. A preview fetcher
 * (Slack, KakaoTalk, X) is a bot too even when it announces itself politely.
 */
const BOT =
  /bot|crawler|spider|headless|curl|wget|vercel|lighthouse|slurp|bingpreview|facebookexternalhit|kakaotalk-scrap|slackbot|twitterbot|discordbot|telegrambot|whatsapp|pinterest/i;

const NO_CONTENT = new NextResponse(null, { status: 204 });

export async function POST(req: Request) {
  const ua = req.headers.get("user-agent") ?? "";
  if (BOT.test(ua)) return NO_CONTENT;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const slug = typeof (body as { slug?: unknown } | null)?.slug === "string" ? (body as { slug: string }).slug.trim() : "";
  if (!slug || slug.length > 80 || !CITY_BY_SLUG.has(slug)) {
    return NextResponse.json({ ok: false, error: "unknown_city" }, { status: 400 });
  }

  try {
    await addCityView(slug);
  } catch {
    // a counter must never answer a reader with an error page
    return NO_CONTENT;
  }
  return NO_CONTENT;
}
