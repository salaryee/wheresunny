import { NextResponse } from "next/server";
import { canonicalCompare } from "@/lib/compare-pairs";
import { SITE_URL } from "@/lib/metadata";

/**
 * `/compare/bali-seminyak-vs-phuket` (no week) → 301 → `…/w5`.
 *
 * A comparison's address carries a week; the pair alone used to be a 404, which is a
 * dead end for a link someone types or shares. A permanent redirect sends both the
 * reader and whatever weight the link carries to the page that exists — the single
 * address `canonicalCompare` names, the same one sitemap.xml lists and the compare
 * page calls canonical.
 *
 * `NextResponse.redirect(url, 301)` rather than `permanentRedirect()`: that helper
 * answers 308, and the SEO checklist records this move as 301. The target is built
 * from SITE_URL, not from the request's host, so a preview deployment's redirect still
 * points a crawler at the production address.
 *
 * A pair naming a city the site does not serve is a 404 — redirecting into a page that
 * does not exist would only turn one dead URL into a chain of two.
 */
export const dynamic = "force-dynamic";

export function GET(_req: Request, { params }: { params: { pair: string } }) {
  const canon = canonicalCompare(params.pair);
  if (!canon) return new NextResponse("Not found", { status: 404 });
  return NextResponse.redirect(`${SITE_URL}/compare/${canon.address}/w${canon.week}`, 301);
}
