import whitelistJson from "@/data/seo-compare-whitelist.json";
import type { City } from "./types";
import { resolvePair } from "./data";
import { timingOf } from "./timing";

/**
 * Which head-to-head pages a search engine may keep.
 *
 * 239 destinations make 28,441 unordered pairs, and every one of them renders: a
 * reader who compares two cities the site never linked still gets the answer. What
 * a search engine may index is a much smaller set — the pairs travellers actually
 * type ("bali vs phuket", "da-nang vs nha-trang") — kept by hand in
 * `data/seo-compare-whitelist.json`. Everything else answers `noindex, follow`, so
 * the crawl budget goes to the pages that can earn a ranking, and a thousand
 * thin near-duplicates never drag the domain down.
 *
 * The address of a pair is alphabetical (`london-vs-paris`, never `paris-vs-london`),
 * so one comparison has one URL, one canonical and one sitemap line however a reader
 * arrived at it. `resolvePair` still reads either order; only the address is fixed.
 */

type WhitelistFile = { meta: { count: number; updated: string }; pairs: string[] };

const FILE = whitelistJson as WhitelistFile;

/** every indexable pair, `a-vs-b`, alphabetical — also the sitemap's order */
export const COMPARE_WHITELIST: readonly string[] = FILE.pairs;

/** the day the list was last edited; the sitemap's compare lines share it */
export const COMPARE_WHITELIST_UPDATED = FILE.meta.updated;

const INDEXABLE = new Set(COMPARE_WHITELIST);

/** slug -> the whitelist pairs that name it, in list order */
const PAIRS_OF = new Map<string, string[]>();
for (const pair of COMPARE_WHITELIST) {
  const [a, b] = pair.split("-vs-");
  for (const slug of [a, b]) {
    const list = PAIRS_OF.get(slug);
    if (list) list.push(pair);
    else PAIRS_OF.set(slug, [pair]);
  }
}

/** `phuket-vs-bali-seminyak` and `bali-seminyak-vs-phuket` are one pair, one address */
export function normalizePair(pair: string): string | null {
  const i = pair.indexOf("-vs-");
  if (i <= 0) return null;
  const a = pair.slice(0, i);
  const b = pair.slice(i + 4);
  if (!a || !b || a === b) return null;
  return a <= b ? `${a}-vs-${b}` : `${b}-vs-${a}`;
}

/** may a search engine keep this comparison? either order of a listed pair may */
export function isIndexablePair(pair: string): boolean {
  const norm = normalizePair(pair);
  return norm !== null && INDEXABLE.has(norm);
}

/** the same pair, written the way the site links to it (null when it is not a pair) */
export function pairAddress(pair: string): string | null {
  const norm = normalizePair(pair);
  if (!norm) return null;
  return resolvePair(norm) ? norm : null;
}

/**
 * The week a pair is listed and linked at: the first week of the drier city's dry
 * run. Two cities compared at their respective wet weeks would say nothing useful,
 * and at this week the page is the argument a traveller is looking for ("go to the
 * one on the left"). Same function for the sitemap and for a city page's links, so
 * the two never disagree.
 */
export function pairWeek(a: City, b: City): number {
  const ta = timingOf(a).dry;
  const tb = timingOf(b).dry;
  return ta.rain <= tb.rain ? ta.a : tb.a;
}

/** the whitelist pairs that name this city, in list order */
export function pairsOfCity(slug: string): readonly string[] {
  return PAIRS_OF.get(slug) ?? [];
}

/**
 * The one address a comparison is filed under: the alphabetical pair, at the week the
 * comparison is worth reading — the drier city's first dry week.
 *
 * A pair is reachable at 52 weeks and in either order (`phuket-vs-bali-seminyak`,
 * `…/w34`), but a search engine should keep one page per comparison. Everything that
 * has to agree on which one — the sitemap line, the compare page's canonical and
 * hreflang, the weekless `/compare/[pair]` redirect — asks this one function, so they
 * cannot drift apart. Null when the pair names a city the site does not serve.
 */
export function canonicalCompare(pair: string): { address: string; week: number } | null {
  const address = pairAddress(pair);
  if (!address) return null;
  const resolved = resolvePair(address);
  if (!resolved) return null;
  return { address, week: pairWeek(resolved[0], resolved[1]) };
}
