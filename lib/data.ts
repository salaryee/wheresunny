import weeklyJson from "@/data/weekly.json";
import seasonsJson from "@/data/seasons.json";
import type { City, WeekRow } from "./types";
import { monthIndex, weekOfMonth } from "./format";

type DataFile = {
  meta: {
    generated: string;
    source: string;
    years: number[];
    rainThresholdMm: number;
    model?: string;
    weekDefinition: string;
    gradeRule?: string;
    climateNormals?: {
      stationCities?: number;
      regionalCities?: number;
      demotedStations?: string[];
      bands?: Record<string, number>;
    };
    excluded?: { slug: string; ko?: string; en?: string; reason?: string }[];
    brokenGridYears?: Record<string, number[]>;
  };
  cities: Omit<City, "season">[];
};

type SeasonsFile = {
  meta: {
    generated: string;
    source: string;
    measure: string;
    dataAsOf: string | null;
    delayedTo: string | null;
    index: string | null;
    countries: number;
  };
  countries: Record<string, { name: string; m: number[] }>;
};

const DATA = weeklyJson as unknown as DataFile;
const SEASONS = seasonsJson as unknown as SeasonsFile;

export const META = DATA.meta;
export const SEASONS_META = SEASONS.meta;
/** the city list with its country's 12 monthly arrival indexes joined on */
export const CITIES: City[] = DATA.cities.map((c) => ({ ...c, season: SEASONS.countries[c.cc]?.m ?? null }));
export const CITY_BY_SLUG = new Map(CITIES.map((c) => [c.slug, c]));

/** how many destinations the site actually serves — every count in the copy reads this */
export const CITY_COUNT = CITIES.length;
/** cities whose rain level comes straight from their own WMO station */
export const STATION_CITIES = META.climateNormals?.stationCities ?? CITY_COUNT;
/** cities corrected by the region × month factor (station >150 km, or a broken row) */
export const REGIONAL_CITIES = META.climateNormals?.regionalCities ?? 0;
/** cities held out of the site because the model cannot describe them honestly */
export const EXCLUDED_CITIES = META.excluded ?? [];

export function getCity(slug: string): City | undefined {
  return CITY_BY_SLUG.get(slug);
}

export function weekRows(cities: City[], w: number): WeekRow[] {
  return cities.map((c) => {
    const k = c.weeks[w - 1];
    return {
      slug: c.slug,
      score: k.score,
      rain: k.rain,
      mm: k.mm,
      tmax: k.tmax,
      tmin: k.tmin,
      rh: k.rh,
      beads: k.beads,
      badge: k.badge,
      v: k.v,
    };
  });
}

/** "w43", "43" or "oct-w4" -> 43 (a week label is resolved against 2026, a non-leap year) */
export function resolveWeek(token: string | undefined): number {
  if (!token) return 43;
  const t = token.trim().toLowerCase();
  const m = /^w?(\d{1,2})$/.exec(t);
  if (m) {
    const n = Number(m[1]);
    return n >= 1 && n <= 52 ? n : 43;
  }
  const l = /^([a-z]{3})-w([1-5])$/.exec(t);
  if (l) {
    const idx = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(l[1]);
    if (idx >= 0) {
      const want = Number(l[2]);
      for (let w = 1; w <= 52; w++) {
        if (monthIndex(w, 2026) === idx && weekOfMonth(w, 2026) === want) return w;
      }
    }
  }
  return 43;
}

export function weekParam(w: number): string {
  return `w${w}`;
}

export function pairParam(a: string, b: string): string {
  return `${a}-vs-${b}`;
}

export function resolvePair(pair: string): [City, City] | null {
  const i = pair.indexOf("-vs-");
  if (i < 0) return null;
  const a = getCity(pair.slice(0, i));
  const b = getCity(pair.slice(i + 4));
  if (!a || !b || a.slug === b.slug) return null;
  return [a, b];
}

export function cityName(c: City, lang: "en" | "ko"): string {
  return lang === "ko" ? c.ko : c.en;
}

export function countryName(c: City, lang: "en" | "ko"): string {
  return lang === "ko" ? c.countryKo : c.countryEn;
}

export { REGIONS, REGION_LABEL } from "./data-regions";
