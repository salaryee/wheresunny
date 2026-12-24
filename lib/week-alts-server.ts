import { CITIES } from "./data";
import { gradeOf } from "./comfort";
import { cityStyleOf } from "./city-style";
import { fameOf } from "./fame";
import { holidayPool } from "./holiday-table";
import { placeOf } from "./labels";
import { defaultOrigin } from "./origin";
import { isProtectedComparePair, normalizeAllowPair } from "./seo-allowlist";
import { weekIsRainy, type WeekAlt, type WeekAltTable } from "./week-alts";
import type { City, Lang } from "./types";

/**
 * The wet-week alternatives table for one city screen — server-only.
 *
 * For each of the 52 weeks where the city's own week is a rainy week
 * (`weekIsRainy`: rainy days ≥ 3.0 or grade 🌧️) it picks up to two places that
 * are drier THAT SAME WEEK, from the language's popularity pool
 * (`holidayPool(lang)`: KO fame ≥ 2.3 (the 4-tier table's S and A), EN the Tier 1 city set), never the city
 * itself and never the reader's departure city.
 *
 * How a candidate is chosen (all from the same 52 weekly cells — nothing is
 * estimated):
 *   1. fewer rainy days than this city that week (`rain < cur − 0.05`), and
 *      inside the site's temperature guard (5 °C ≤ high < 35.5 °C) so a frozen or
 *      40 °C week is never sold as the fix;
 *   2. ☀️/🌤️ (ideal or clear grade) first — escaping the rain, not trading it
 *      for clouds;
 *   3. same travel style (resort / city, lib/city-style.ts), then same region;
 *   4. popularity — fame desc, then the week's own rainy days.
 * The top two are kept. When the pair (this city ↔ alternative) is one of the
 * protected comparisons (lib/seo-allowlist.ts) the row links to the comparison
 * at that week; otherwise the client links to the alternative's city page.
 *
 * Only weeks that are rainy get rows (the rest stay null), so a clear city
 * carries almost no data.
 */

const COLD_GUARD = 5;
const HOT_GUARD = 35.5;
const ALTS = 2;

const CACHE = new Map<string, WeekAltTable>();

export function weekAltTable(city: City, lang: Lang): WeekAltTable {
  const key = `${lang}:${city.slug}`;
  const hit = CACHE.get(key);
  if (hit) return hit;

  const pool = holidayPool(lang);
  const origin = defaultOrigin(lang);
  const selfStyle = cityStyleOf(city.slug);
  const candidates = CITIES.filter(
    (c) => c.slug !== city.slug && c.slug !== origin && pool.has(c.slug)
  );

  const out: WeekAltTable = [];
  for (let w = 1; w <= 52; w += 1) {
    const k = city.weeks[w - 1];
    if (!k || !weekIsRainy(k)) {
      out.push(null);
      continue;
    }
    const rows: { alt: WeekAlt; key: [number, number, number, number, number] }[] = [];
    for (const c of candidates) {
      const kk = c.weeks[w - 1];
      if (!kk) continue;
      if (kk.rain >= k.rain - 0.05) continue;
      if (kk.tmax < COLD_GUARD || kk.tmax >= HOT_GUARD) continue;
      const tone = gradeOf(kk.rain, kk.mm, kk.tmax).tone;
      const clear = tone === "ideal" || tone === "clear" ? 1 : 0;
      const sameStyle = cityStyleOf(c.slug) === selfStyle ? 1 : 0;
      const sameRegion = c.region === city.region ? 1 : 0;
      const raw = normalizeAllowPair(`${city.slug}-vs-${c.slug}`);
      const pair = raw && isProtectedComparePair(raw) ? raw : null;
      const { name } = placeOf(c, lang);
      rows.push({
        alt: {
          slug: c.slug,
          name,
          cc: c.cc,
          rain10: Math.round(kk.rain * 10),
          hi: Math.round(kk.tmax),
          pair,
        },
        key: [clear, sameStyle, sameRegion, fameOf(c.slug, lang), -kk.rain],
      });
    }
    rows.sort(
      (a, b) =>
        b.key[0] - a.key[0] ||
        b.key[1] - a.key[1] ||
        b.key[2] - a.key[2] ||
        b.key[3] - a.key[3] ||
        b.key[4] - a.key[4] ||
        (a.alt.slug < b.alt.slug ? -1 : a.alt.slug > b.alt.slug ? 1 : 0)
    );
    out.push(rows.slice(0, ALTS).map((r) => r.alt));
  }

  CACHE.set(key, out);
  return out;
}
