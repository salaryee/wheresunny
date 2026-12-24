import type { Lang } from "./types";
import { shortCityName } from "./v3";

/**
 * How a destination is named on screen: `[국기] 도시명 · 국가/지역명`.
 *
 * The dataset stores a city-state's own name as its country ("싱가포르 / Singapore"),
 * so a plain `도시 · 국가` line printed the flag alone and the country vanished. These
 * two places get the region qualifier a traveller expects instead of a repeated name:
 *
 *   🇸🇬 싱가포르 · 도시국가          Singapore · City-State
 *   🇬🇺 괌 · 미국령                  Guam · US Territory
 *
 * v10.5 (2026-12-24): Hong Kong and Macau no longer carry `중국 특별행정구` / `SAR` —
 * the dataset already names both city and country the same (홍콩 / Hong Kong), so
 * `placeOf` now prints the city alone: `홍콩` · `Hong Kong`. Shorter rows for a spot
 * the Korean detail list shows often.
 *
 * Taiwan is not special-cased: its cities already carry `대만 / Taiwan` as the country,
 * which is exactly the `타이베이 · 대만` / `Taipei · Taiwan` the brief asks for.
 *
 * Safe in a client bundle — no dataset import, only the name helper from ./v3.
 */

export type PlaceLike = {
  slug: string;
  ko: string;
  en: string;
  cc: string;
  /** the two shapes the dataset and the wire index use for the country's name */
  cKo?: string;
  cEn?: string;
  countryKo?: string;
  countryEn?: string;
};

const COUNTRY_QUALIFIER: Record<string, { ko: string; en: string }> = {
  SG: { ko: "도시국가", en: "City-State" },
  GU: { ko: "미국령", en: "US Territory" },
};

/**
 * A city whose dataset name carries a district ("Guam · Tumon"). The card is about
 * where to go, so it shows the island, and the qualifier goes in the country slot.
 */
const CITY_NAME: Record<string, { ko: string; en: string }> = {
  GU: { ko: "괌", en: "Guam" },
};

/** the two halves, for a layout that styles them separately */
export function placeOf(c: PlaceLike, lang: Lang): { name: string; country: string } {
  const cEn = c.cEn ?? c.countryEn ?? "";
  const cKo = c.cKo ?? c.countryKo ?? "";
  const name =
    lang === "ko" ? (CITY_NAME[c.cc]?.ko ?? c.ko) : (CITY_NAME[c.cc]?.en ?? shortCityName(c.en, cEn, "en"));
  const country = COUNTRY_QUALIFIER[c.cc]?.[lang] ?? (lang === "ko" ? cKo : cEn);
  return { name, country: country === name ? "" : country };
}

/** the whole line, `도시명 · 국가명`, and just the city when the two are the same */
export function placeLabel(c: PlaceLike, lang: Lang): string {
  const { name, country } = placeOf(c, lang);
  return country ? `${name} · ${country}` : name;
}
