import { MONTHS_EN, monthIndex, weekRangeShort, weekStart } from "./format";
import type { HolidayDay, HolidayFile } from "./holidays";
import type { CityIndexEntry } from "./home-types";
import { TIMING_YEAR, weekName } from "./timing-words";
import type { Lang } from "./types";

/**
 * "다음 연휴에 가장 맑은 곳" — the home card that fuses the reader's own public
 * holidays with the 52-week table.
 *
 * Everything here is pure (no dataset import), so the server seed and the browser
 * card share one implementation and can never disagree about a week, a chip or a
 * ranking. The weekly candidates come from `lib/holiday-table.ts` as a compact
 * table: per week, per region, the three clearest cities.
 *
 * The rules the brief fixed:
 *  · two short-haul places + one long-haul place per holiday, no toggle — the
 *    Korean home reads short-haul as Southeast + East Asia; the English home takes
 *    the departure's own region and its neighbours;
 *  · order: fewest rainy days → least rain → highest comfort, with the same
 *    temperature guard the site's grade uses (below 5° or 36°+ is never sold as
 *    the clearest week);
 *  · the departure city itself is never recommended (the Korean home also keeps
 *    its outbound promise and leaves out Korean cities);
 *  · the reader's country decides the English chips: its next three real days off
 *    (long weekends and multi-day holidays first), falling back to three
 *    representative season weeks when the country has no holiday file.
 */

/** the ten regions the table is bucketed by, in the order its arrays use */
export const HOLIDAY_REGIONS = [
  "europe",
  "east-asia",
  "southeast-asia",
  "north-america",
  "oceania",
  "latin-america",
  "middle-east",
  "africa",
  "caribbean",
  "south-asia",
] as const;

/** how many candidates each region keeps per week — a little slack for origin exclusion */
export const HOLIDAY_TOP = 3;

/** one candidate: [cityIndex, rainy days×10, rain mm×10, high×10, low×10, humidity %, comfort] */
export type HolidayCell = [number, number, number, number, number, number, number];

/** week 1–52 → one bucket per HOLIDAY_REGIONS entry, best first */
export type HolidayTable = Partial<Record<number, HolidayCell[][]>>;

export type HolidayChip = {
  /** stable key — the chip's identity and the GA event's `holiday` value */
  key: string;
  /** what the pill says: 설 연휴 · New Year's */
  label: string;
  /** the holiday's full name for the line under the pills and the pill's title */
  name: string;
  /** 1–52 */
  week: number;
  /** the week the holiday falls in: "2월 1주 (2월 5–11일)" · "Jan 1 – 7" */
  weekText: string;
};

export type HolidayPick = {
  slug: string;
  /** index into the home city index */
  idx: number;
  segment: "near" | "far";
  rain: number;
  mm: number;
  tmax: number;
  tmin: number;
  rh: number;
  score: number;
};

/**
 * Which regions count as "short-haul" for a departure. The Korean home answers
 * Southeast + East Asia (the brief's rule); the English home takes the departure's
 * own region and the ones next door.
 */
const NEIGHBOURS: Record<string, string[]> = {
  "east-asia": ["east-asia", "southeast-asia"],
  "southeast-asia": ["southeast-asia", "east-asia", "south-asia", "oceania"],
  "south-asia": ["south-asia", "southeast-asia", "middle-east"],
  "middle-east": ["middle-east", "africa", "south-asia"],
  europe: ["europe"],
  africa: ["africa", "middle-east"],
  "north-america": ["north-america", "caribbean", "latin-america"],
  caribbean: ["caribbean", "latin-america", "north-america"],
  "latin-america": ["latin-america", "caribbean", "north-america"],
  oceania: ["oceania", "southeast-asia"],
};

export function nearRegionsFor(originRegion: string, lang: Lang): string[] {
  if (lang === "ko") return ["southeast-asia", "east-asia"];
  return NEIGHBOURS[originRegion] ?? [originRegion];
}

/** the ranking key of one cell: rainy days, then mm, then comfort (higher first) */
function byWeather(a: HolidayCell, b: HolidayCell): number {
  return a[1] - b[1] || a[2] - b[2] || b[6] - a[6] || a[0] - b[0];
}

/**
 * The three rows for one holiday week: two short-haul, one long-haul, best weather
 * first. Empty until the table carries that week.
 */
export function pickHolidayCities(
  table: HolidayTable,
  week: number,
  cityIndex: CityIndexEntry[],
  lang: Lang,
  originSlug: string,
  originRegion: string
): HolidayPick[] {
  const buckets = table[week];
  if (!buckets) return [];
  const near = new Set(nearRegionsFor(originRegion, lang));
  const excluded = (c: CityIndexEntry) => c.slug === originSlug || (lang === "ko" && c.cc === "KR");

  const collect = (short: boolean): HolidayPick[] => {
    const cells: HolidayCell[] = [];
    HOLIDAY_REGIONS.forEach((r, i) => {
      if (near.has(r) === short && buckets[i]) cells.push(...buckets[i]);
    });
    return cells
      .slice()
      .sort(byWeather)
      .flatMap((cell) => {
        const c = cityIndex[cell[0]];
        if (!c || excluded(c)) return [];
        return [
          {
            slug: c.slug,
            idx: cell[0],
            segment: short ? ("near" as const) : ("far" as const),
            rain: cell[1] / 10,
            mm: cell[2] / 10,
            tmax: cell[3] / 10,
            tmin: cell[4] / 10,
            rh: cell[5],
            score: cell[6],
          },
        ];
      });
  };

  return [...collect(true).slice(0, 2), ...collect(false).slice(0, 1)];
}

/* ------------------------------------------------------------------ chips */

/** the reader's calendar day in Korea, as YYYY-MM-DD */
function kstDay(now: Date): string {
  return new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

type WeekHit = { year: number; week: number; days: HolidayDay[]; major: boolean };

/** holiday weeks on or after today, in calendar order, across every year in the file */
function upcomingWeekHits(file: HolidayFile, now: Date): WeekHit[] {
  const today = kstDay(now);
  const years = Object.keys(file.years ?? {})
    .map(Number)
    .sort((a, b) => a - b);
  const hits: WeekHit[] = [];
  for (const y of years) {
    const weeks = file.years[String(y)] ?? {};
    const keys = Object.keys(weeks)
      .map(Number)
      .sort((a, b) => a - b);
    for (const w of keys) {
      const days = (weeks[String(w)] ?? []).filter((d) => d.date >= today);
      if (!days.length) continue;
      // a name that repeats inside the week (설날, Golden Week) or the file's own
      // long-weekend flag makes it a break worth planning around
      const counts = new Map<string, number>();
      for (const d of days) counts.set(d.local, (counts.get(d.local) ?? 0) + 1);
      const major = days.some((d) => d.long) || [...counts.values()].some((n) => n >= 2);
      hits.push({ year: y, week: w, days, major });
    }
  }
  return hits;
}

/** the day that names a holiday week: a repeated name, else the long one, else the first */
function mainDayOf(days: HolidayDay[]): HolidayDay {
  const counts = new Map<string, { day: HolidayDay; n: number }>();
  for (const d of days) {
    const row = counts.get(d.local) ?? { day: d, n: 0 };
    row.n += 1;
    counts.set(d.local, row);
  }
  const repeated = [...counts.values()].filter((v) => v.n >= 2).sort((a, b) => b.n - a.n)[0];
  return repeated?.day ?? days.find((d) => d.long) ?? days[0];
}

/** "Martin Luther King, Jr. Day" on a pill reads "Martin Luther King" — the week line carries the full name */
function pillLabel(name: string): string {
  return name.replace(/\s+Day$/i, "").split(",")[0].trim();
}

function chipOf(hit: WeekHit, key: string, label: string, name: string, lang: Lang): HolidayChip {
  const weekText =
    lang === "ko"
      ? `${weekName(hit.week, "ko")} (${weekRangeShort(hit.week, "ko", hit.year)})`
      : weekRangeShort(hit.week, "en", hit.year);
  return { key, label, name, week: hit.week, weekText };
}

/** the Korean home's three fixed chips: 설 연휴 · 5월 연휴 · 추석 연휴, read from KR.json */
function koreanChips(file: HolidayFile, now: Date): HolidayChip[] {
  const hits = upcomingWeekHits(file, now);
  const seollal = hits.find((h) => h.days.some((d) => d.local === "설날"));
  // May Day / Children's Day week: the first May week from today onward
  const may = hits.find((h) => h.days.some((d) => new Date(`${d.date}T00:00:00Z`).getUTCMonth() === 4));
  const chuseok = hits.find((h) => h.days.some((d) => d.local === "추석"));
  const slots: [WeekHit | undefined, string, string][] = [
    [seollal, "kr-seollal", "설 연휴"],
    [may, "kr-may", "5월 연휴"],
    [chuseok, "kr-chuseok", "추석 연휴"],
  ];
  const out = slots
    .flatMap(([hit, key, label]) => (hit ? [{ hit, chip: chipOf(hit, key, label, label, "ko") }] : []))
    .sort((a, b) => a.hit.year - b.hit.year || a.hit.week - b.hit.week)
    .map((x) => x.chip);
  return out.length === 3 ? out : [];
}

/** the English home's chips: the country's next three days off, long breaks first */
function englishChips(file: HolidayFile, now: Date): HolidayChip[] {
  const hits = upcomingWeekHits(file, now);
  if (!hits.length) return [];
  const picked: WeekHit[] = [];
  for (const wantMajor of [true, false]) {
    for (const h of hits) {
      if (picked.length >= 3) break;
      if (wantMajor && !h.major) continue;
      if (picked.some((p) => p.week === h.week)) continue;
      picked.push(h);
    }
  }
  return picked
    .sort((a, b) => a.year - b.year || a.week - b.week)
    .map((h) => {
      const main = mainDayOf(h.days);
      const name = main.en || main.local || main.date;
      return chipOf(h, `holiday-${h.year}-w${h.week}`, pillLabel(name), name, "en");
    });
}

/**
 * Which third of its month a week opens in: w6 starts Feb 5 (Early), w19 starts May 7
 * (Mid), w37 starts Sep 10 (Mid). The pill says where in the season to go, not the
 * internal week number the calendar file counts in.
 */
function seasonPart(w: number): string {
  const startDay = weekStart(w, TIMING_YEAR).getUTCDate();
  return startDay <= 5 ? "Early" : startDay <= 15 ? "Mid" : "Late";
}

/** three representative season weeks for a country with no holiday file (Early Feb · Mid May · Mid Sep) */
export function fallbackHolidayChips(lang: Lang): HolidayChip[] {
  return [6, 19, 37].map((w) => {
    const label = lang === "ko" ? weekName(w, "ko") : `${seasonPart(w)} ${MONTHS_EN[monthIndex(w, TIMING_YEAR)]}`;
    return {
      key: `fallback-w${w}`,
      label,
      name: label,
      week: w,
      weekText: weekRangeShort(w, lang, TIMING_YEAR),
    };
  });
}

export function holidayChipsFromFile(file: HolidayFile | null, lang: Lang, now: Date = new Date()): HolidayChip[] {
  if (!file) return fallbackHolidayChips(lang);
  const chips = lang === "ko" ? koreanChips(file, now) : englishChips(file, now);
  return chips.length === 3 ? chips : fallbackHolidayChips(lang);
}

export function holidayChipsSignature(chips: HolidayChip[]): string {
  return chips.map((c) => `${c.key}@${c.week}:${c.label}`).join("|");
}
