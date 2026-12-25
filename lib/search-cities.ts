import { ALIASES, normalize } from "./aliases";
import type { CityIndexEntry } from "./home-types";
import type { Lang } from "./types";

/**
 * The one ranking every home search box uses (v10.6, 2026-12-25).
 *
 * Three components filter the same in-memory index — the hero capsule
 * (HeroSearchCapsule), the header sheet (HomeSearchOverlay) and the old hero box
 * (HeroSearch). They used to share one comparator (`start` boolean → `best` score),
 * so a reader who typed `프` got whichever city with `프` in it happened to be
 * sunniest, not the place they meant. Now all three call `searchCities`:
 *
 *   1. prefix — the city's own name (KO or EN) or its country's name STARTS with the
 *      typed word (`파` → 파리, `프` → 프랑스 → 파리, `pr` → Prague)
 *   2. partial — the word sits inside a city name, a country name or an alias
 *      (`프` → 케이프타운, `칸사이` → 오사카)
 *   3. inside a tier: `fame` descending — how well known the place is as a leisure
 *      booking (lib/fame.ts, the language's own 4-tier table), so `프` puts Paris
 *      ahead of 프라하 and the rest of France's cities
 *   4. then `best` descending — the weather score, only as a tie-break between two
 *      places of the same renown
 *   5. then slug, so the order never depends on the index's order
 *
 * City-prefix and country-prefix share the top tier on purpose: `프` is the start of
 * 프랑스 (and so of 파리, the place the reader almost certainly wants) just as much
 * as it is the start of 프라하, and the fame table — not the accident of whether a
 * country name or a city name carries the syllable — decides who comes first.
 *
 * Matching is on the same normalised text the old index used (lower case, no
 * spaces/middots/hyphens), while the highlight works on the words as printed.
 * Pure functions, no dataset import: safe in the client bundle.
 */

export type PreparedCity = {
  c: CityIndexEntry;
  /** normalised ko, en, cKo, cEn — the order the index has always used */
  names: string[];
  /** normalised aliases for the slug (may be empty) */
  aliases: string[];
};

const ALIASES_BY_SLUG = new Map(Object.entries(ALIASES).map(([slug, list]) => [slug, list.map(normalize)]));

/** one pass over the index (memoised per cityIndex by the caller) */
export function prepareCitySearch(cityIndex: CityIndexEntry[]): PreparedCity[] {
  return cityIndex.map((c) => ({
    c,
    names: [c.ko, c.en, c.cKo, c.cEn].map(normalize),
    aliases: ALIASES_BY_SLUG.get(c.slug) ?? [],
  }));
}

/** 0 = a city or country name starts with the needle · 1 = the needle is inside a name or alias */
function tierOf(p: PreparedCity, needle: string): 0 | 1 | null {
  let partial = false;
  for (const n of p.names) {
    if (!n) continue;
    if (n.startsWith(needle)) return 0;
    if (n.includes(needle)) partial = true;
  }
  for (const a of p.aliases) {
    if (a.includes(needle)) partial = true;
  }
  return partial ? 1 : null;
}

/** the language's fame score carried on the wire entry (see lib/home-data.ts) */
function fameOfEntry(c: CityIndexEntry, lang: Lang): number {
  if (typeof c.fameKo !== "number" && typeof c.fameEn !== "number") return 0;
  return (lang === "en" ? c.fameEn : c.fameKo) ?? 0;
}

/** the ranked matches for `query`, at most `limit` */
export function searchCities(prepared: PreparedCity[], query: string, limit: number, lang: Lang): CityIndexEntry[] {
  const needle = normalize(query);
  if (!needle) return [];
  const hits: { p: PreparedCity; tier: 0 | 1 }[] = [];
  for (const p of prepared) {
    const tier = tierOf(p, needle);
    if (tier !== null) hits.push({ p, tier });
  }
  hits.sort(
    (a, b) =>
      a.tier - b.tier ||
      fameOfEntry(b.p.c, lang) - fameOfEntry(a.p.c, lang) ||
      b.p.c.best - a.p.c.best ||
      a.p.c.slug.localeCompare(b.p.c.slug)
  );
  return hits.slice(0, limit).map((h) => h.p.c);
}

export type TextRun = { text: string; hit: boolean };

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * `text` cut into unmatched / matched runs for the amber highlight. The typed word
 * is matched case-insensitively as printed (not normalised), with every regex
 * metacharacter escaped so `(` or `.` in the box is a character, never a pattern.
 */
export function highlightRuns(text: string, query: string): TextRun[] {
  const q = query.trim();
  if (!q || !text) return [{ text, hit: false }];
  const re = new RegExp(escapeRegExp(q), "gi");
  const runs: TextRun[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m[0].length === 0) {
      re.lastIndex += 1;
      continue;
    }
    const at = m.index;
    if (at > last) runs.push({ text: text.slice(last, at), hit: false });
    runs.push({ text: m[0], hit: true });
    last = at + m[0].length;
  }
  if (last < text.length) runs.push({ text: text.slice(last), hit: false });
  return runs.length ? runs : [{ text, hit: false }];
}
