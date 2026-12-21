import { CITIES, resolvePair } from "./data";
import { gradeOf } from "./comfort";
import { timingOf } from "./timing";
import { fameOf } from "./region-board";
import { shortCityName } from "./v3";
import { COMPARE_WHITELIST, pairsOfCity, pairWeek } from "./compare-pairs";
import type { City } from "./types";

/**
 * The two link blocks at the foot of a city screen.
 *
 * A city page used to end at its own FAQ: 239 pages, each a dead end, reachable
 * only from the explorer. These two blocks give a crawler (and a reader) the next
 * step — four sunny destinations in the same region, three popular comparisons that
 * name this city — and they are plain paths (`/city/chicago`, `/compare/a-vs-b/w34`),
 * no `?from=` and no `?w=`, so every hop is a URL that is prerendered or cached and
 * that a sitemap already lists.
 *
 * Everything is decided here on the server from the same 52-week cells the page
 * draws, so the client bundle only receives four and three small objects.
 */

export type SunnyCityLink = {
  slug: string;
  /** the city's name alone ("Seminyak", not "Bali · Seminyak") — the row is narrow */
  en: string;
  ko: string;
  /** rainy days a week inside that city's own dry run */
  rain: number;
  /** daytime high of the same run, °C */
  hi: number;
  /** the first week of that run — where the link could point a week page later */
  week: number;
};

export type CompareLink = {
  /** `a-vs-b`, alphabetical — the address the site links to */
  pair: string;
  enA: string;
  koA: string;
  enB: string;
  koB: string;
  /** the week both are compared at (the drier city's dry run) */
  week: number;
  /** which city has fewer rainy days that week; null when they are within half a day */
  drier: "a" | "b" | null;
  /** the same answer for every week (index w−1) — the bottom block follows the reader's `?w=` */
  drierWeek: ("a" | "b" | null)[];
};

/**
 * The same-week board for one city's region: where the city stands that week, and
 * the three other cities in the region with the fewest rainy days.
 *
 * Built on the server from the same 52-week cells the page draws, once per city per
 * week, and sent to the client in a small shape: names live in `pool`, and each week
 * holds three `[pool index, rainy days × 10, daytime high × 10]` triples.
 */
export type SameWeekRegion = {
  region: string;
  /** cities in the region, including this one */
  total: number;
  /** rank[w−1] — this city's place in the region that week, 1 = fewest rainy days */
  rank: number[];
  pool: { slug: string; ko: string; en: string }[];
  alts: [number, number, number][][];
};

export type CityCrossLinks = {
  region: string;
  cities: SunnyCityLink[];
  compares: CompareLink[];
};

/** weeks of the year the city's sky is ideal or clearly clear (temperature guard included) */
function clearWeeks(city: City): number {
  let n = 0;
  for (const k of city.weeks) {
    const tone = gradeOf(k.rain, k.mm, k.tmax).tone;
    if (tone === "ideal" || tone === "clear") n++;
  }
  return n;
}

/**
 * Four destinations in the same region with the driest dry season of their own.
 *
 * The ranking is the block's subtitle, in order: fewest rainy days inside the city's
 * own dry run first, then how many weeks of the year are clear under the same
 * two-axis grade the 52-week grid paints (`lib/comfort`), then how well known the
 * place is (`fameOf`) — so the block cannot promise a sky the city's own page would
 * not show, and a reader still meets names they know. A frozen-but-dry city is held
 * back to the fill, because "sunny" must not mean "−5°C".
 */
export function sunnyCitiesInRegion(city: City, n = 4): SunnyCityLink[] {
  const scored = CITIES.filter((c) => c.slug !== city.slug && c.region === city.region).map((c) => {
    const dry = timingOf(c).dry;
    return { city: c, dry, clears: clearWeeks(c), fame: fameOf(c.slug) };
  });
  scored.sort(
    (x, y) =>
      x.dry.rain - y.dry.rain ||
      y.clears - x.clears ||
      y.fame - x.fame ||
      (x.city.slug < y.city.slug ? -1 : 1)
  );
  const warm = scored.filter((s) => s.dry.hi >= 10);
  const picked = (warm.length >= n ? warm : scored).slice(0, n);
  return picked.map((s) => ({
    slug: s.city.slug,
    en: shortCityName(s.city.en, s.city.countryEn, "en"),
    ko: shortCityName(s.city.ko, s.city.countryKo, "ko"),
    rain: Math.round(s.dry.rain * 10) / 10,
    hi: Math.round(s.dry.hi),
    week: s.dry.a,
  }));
}

function compareLink(pair: string): CompareLink | null {
  const resolved = resolvePair(pair);
  if (!resolved) return null;
  const [a, b] = resolved;
  const week = pairWeek(a, b);
  const ra = a.weeks[week - 1].rain;
  const rb = b.weeks[week - 1].rain;
  const drier = Math.abs(ra - rb) < 0.5 ? null : ra < rb ? "a" : "b";
  const drierWeek: ("a" | "b" | null)[] = [];
  for (let w = 1; w <= 52; w++) {
    const wa = a.weeks[w - 1].rain;
    const wb = b.weeks[w - 1].rain;
    drierWeek.push(Math.abs(wa - wb) < 0.5 ? null : wa < wb ? "a" : "b");
  }
  return {
    pair,
    enA: shortCityName(a.en, a.countryEn, "en"),
    koA: shortCityName(a.ko, a.countryKo, "ko"),
    enB: shortCityName(b.en, b.countryEn, "en"),
    koB: shortCityName(b.ko, b.countryKo, "ko"),
    week,
    drier,
    drierWeek,
  };
}

/**
 * Up to three comparisons that name this city, then the top of the whitelist to fill.
 *
 * A city nobody compares (65 of the 239 are outside the whitelist today) still gets
 * three links — the list's own first entries, which are the pairs travellers search
 * most — because the block's job is the next hop, not a claim about this city.
 */
export function comparesForCity(city: City, n = 3): CompareLink[] {
  const picked: string[] = [];
  for (const pair of pairsOfCity(city.slug)) {
    if (picked.length >= n) break;
    picked.push(pair);
  }
  for (const pair of COMPARE_WHITELIST) {
    if (picked.length >= n) break;
    if (!picked.includes(pair)) picked.push(pair);
  }
  return picked.map(compareLink).filter((l): l is CompareLink => l !== null);
}

export function cityCrossLinks(city: City): CityCrossLinks {
  return {
    region: city.region,
    cities: sunnyCitiesInRegion(city, 4),
    compares: comparesForCity(city, 3),
  };
}

const SAME_WEEK = new Map<string, SameWeekRegion>();

/**
 * For every week of the year: this city's rank in its region by rainy days (then mm),
 * and the three other cities in the region with the fewest rainy days that week.
 * Ties fall to the higher comfort score, then to the slug, so the order never drifts.
 */
export function sameWeekRegion(city: City): SameWeekRegion {
  const hit = SAME_WEEK.get(city.slug);
  if (hit) return hit;
  const region = CITIES.filter((c) => c.region === city.region);
  const pool: { slug: string; ko: string; en: string }[] = [];
  const poolIndex = new Map<string, number>();
  const indexOf = (c: City): number => {
    const found = poolIndex.get(c.slug);
    if (found !== undefined) return found;
    const i = pool.length;
    pool.push({
      slug: c.slug,
      ko: shortCityName(c.ko, c.countryKo, "ko"),
      en: shortCityName(c.en, c.countryEn, "en"),
    });
    poolIndex.set(c.slug, i);
    return i;
  };
  const rank: number[] = [];
  const alts: [number, number, number][][] = [];
  for (let w = 1; w <= 52; w++) {
    const sorted = region.slice().sort((x, y) => {
      const a = x.weeks[w - 1];
      const b = y.weeks[w - 1];
      return a.rain - b.rain || a.mm - b.mm || b.score - a.score || (x.slug < y.slug ? -1 : 1);
    });
    rank.push(sorted.findIndex((c) => c.slug === city.slug) + 1);
    alts.push(
      sorted
        .filter((c) => c.slug !== city.slug)
        .slice(0, 3)
        .map((c) => {
          const k = c.weeks[w - 1];
          return [indexOf(c), Math.round(k.rain * 10), Math.round(k.tmax * 10)] as [number, number, number];
        })
    );
  }
  const out: SameWeekRegion = { region: city.region, total: region.length, rank, pool, alts };
  SAME_WEEK.set(city.slug, out);
  return out;
}
