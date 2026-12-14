import { NextResponse } from "next/server";
import { canonicalCompare } from "@/lib/compare-pairs";
import { SITE_URL } from "@/lib/metadata";

/**
 * Korean mirror of `/compare/[pair]`: `/ko/compare/bali-seminyak-vs-phuket` → 301 →
 * `/ko/compare/bali-seminyak-vs-phuket/w5`.
 *
 * Same rule as the English route — one permanent hop to the one address a comparison
 * is filed under (`canonicalCompare`), 404 when the pair names a city the site does not
 * serve. `NextResponse.redirect(..., 301)` on purpose: `permanentRedirect()` would
 * answer 308.
 */
export const dynamic = "force-dynamic";

export function GET(_req: Request, { params }: { params: { pair: string } }) {
  const canon = canonicalCompare(params.pair);
  if (!canon) return new NextResponse("Not found", { status: 404 });
  return NextResponse.redirect(`${SITE_URL}/ko/compare/${canon.address}/w${canon.week}`, 301);
}
