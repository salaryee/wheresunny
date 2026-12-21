/**
 * What a search engine may keep while the site is in its AdSense re-review window
 * (Phase 1, 2026-12-21).
 *
 * This is an *allowlist*, not a blocklist: only the pages named here render as
 * `index` and appear in `sitemap.xml`. Everything else still answers a reader
 * normally, but its metadata says `noindex, follow` — city-week pages
 * (`/city/{slug}/w/{week}`, 239 × 52 × 2), city overviews outside Tier 1
 * (239 − 52 × 2), and comparisons outside the 16 protected pairs (28,441 − 16 × 2).
 *
 * It lives on its own, apart from `data/seo-compare-whitelist.json` (the 195 pairs
 * the site still *links* for readers), so re-opening a city or a pair batch by batch
 * after approval is a one-file edit here and nothing else has to move:
 *
 *   - `app/sitemap.ts` lists exactly these cities (×2) and pairs (×2);
 *   - the city pages (`app/(en|ko)/.../city/[slug]/page.tsx`) read `isTier1City`;
 *   - the comparison pages (`app/(en|ko)/.../compare/[pair]/[week]/page.tsx`) read
 *     `isProtectedComparePair`;
 *   - `scripts/submit_indexnow.py` reads its URL list from sitemap.xml, so an
 *     IndexNow push can only carry the URLs that are allowed to be indexed.
 */

/**
 * Tier 1 — the 52 city overviews that stay indexed.
 *
 * The first 50 are the diagnostic report's three tiers:
 *   A (30) — GSC impressions/queries (denver 181, dubai, los-angeles, bora-bora, …)
 *   B (5)  — small query impressions (cebu, lombok, penang, tenerife, wellington)
 *   C (15) — Korean clicks, GA4 conversions and the Naver blog cities
 * plus `perth`, whose `/ko/city/perth` page drew a GSC click (the `/w/50` week page
 * it landed on is now `noindex` like every other week page, so the overview is the
 * page that has to keep the click), and `guam` (Phase 2, 2026-12-21: added alongside the
 * Tier 1 deep-content batch — Korean short-haul beach demand and the protected
 * `guam-vs-honolulu` comparison). 52 × 2 = 104 URLs.
 */
export const TIER1_CITY_SLUGS = [
  // Tier A — GSC impressions / queries
  "denver",
  "sarajevo",
  "tallinn",
  "los-angeles",
  "bora-bora",
  "new-york",
  "san-francisco",
  "queenstown",
  "toronto",
  "miami",
  "gold-coast",
  "san-diego",
  "lima",
  "vilnius",
  "cancun",
  "tulum",
  "boston",
  "jakarta",
  "san-juan",
  "las-vegas",
  "dubai",
  "san-sebastian",
  "dubrovnik",
  "brisbane",
  "phuket",
  "ushuaia",
  "chiang-mai",
  "amsterdam",
  "santorini",
  "bali-seminyak",
  // Tier B — small query impressions
  "cebu",
  "lombok",
  "penang",
  "tenerife",
  "wellington",
  // Tier C — Korean clicks, GA4 conversions, Naver blog
  "seoul",
  "lijiang",
  "yogyakarta",
  "da-nang",
  "kyoto",
  "bangkok",
  "osaka",
  "tokyo",
  "paris",
  "fukuoka",
  "sapporo",
  "nha-trang",
  "phu-quoc",
  "taipei",
  "kuala-lumpur",
  // GSC click (`/ko/city/perth?w=50&from=new-york`) — the one city added on top of 50
  "perth",
  // Phase 2 (2026-12-21): short-haul beach hub named by the guides and guam-vs-honolulu
  "guam",
] as const;

const TIER1 = new Set<string>(TIER1_CITY_SLUGS);

/** may a search engine index this city's overview page? */
export function isTier1City(slug: string): boolean {
  return TIER1.has(slug);
}

/**
 * The 16 comparisons that stay indexed (×2 = 32 URLs).
 *
 * GSC-impressed pairs (7) plus the comparisons the social/GA4 links landed on (9).
 * Each is listed at one canonical week — `canonicalCompare` computes it from the
 * drier city's dry run — and that is the address the sitemap lists and the page
 * calls canonical. The other 51 weeks and the reverse order still render, but their
 * canonical is the listed week; any pair outside this list is `noindex, follow`
 * with its own week as canonical.
 */
export const PROTECTED_COMPARE_PAIRS = [
  "seattle-vs-vancouver", // w28
  "hong-kong-vs-taipei", // w52
  "kathmandu-vs-pokhara", // w46
  "delhi-vs-jaipur", // w43
  "kyoto-vs-osaka", // w52
  "fukuoka-vs-osaka", // w52
  "el-nido-vs-siargao", // w8
  "bangkok-vs-taipei", // w49
  "guam-vs-honolulu", // w30
  "cebu-vs-phuket", // w5
  "san-pedro-belize-vs-tulum", // w12
  "bora-bora-vs-male", // w5
  "da-nang-vs-nha-trang", // w6
  "bangkok-vs-da-nang", // w49
  "bali-seminyak-vs-phuket", // w5
  "bangkok-vs-chiang-mai", // w49
] as const;

const PROTECTED = new Set<string>(PROTECTED_COMPARE_PAIRS);

/** `phuket-vs-bali-seminyak` and `bali-seminyak-vs-phuket` are one pair */
export function normalizeAllowPair(pair: string): string | null {
  const i = pair.indexOf("-vs-");
  if (i <= 0) return null;
  const a = pair.slice(0, i);
  const b = pair.slice(i + 4);
  if (!a || !b || a === b) return null;
  return a <= b ? `${a}-vs-${b}` : `${b}-vs-${a}`;
}

/** may a search engine index this comparison (at its one listed week)? */
export function isProtectedComparePair(pair: string): boolean {
  const norm = normalizeAllowPair(pair);
  return norm !== null && PROTECTED.has(norm);
}
