import { MONTHS_EN, monthIndex, weekRangeShort, weekStart } from "./format";
import type { HolidayDay, HolidayFile } from "./holidays";
import type { CityIndexEntry } from "./home-types";
import { rankReco, RECO_TOP_N, type RecoCandidate, type RecoRanked, type RecoScore, type RecoSlot } from "./reco";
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
 * The rules the brief fixed (2026-12-22, 연휴·징검다리 업그레이드):
 *  · the chips are no longer a fixed 설·5월·추석 list — for both languages the next
 *    three real breaks are computed from the country's holiday file by walking the
 *    calendar from today. One break is one connected cluster of days off (weekends,
 *    public holidays, and the weekdays between them when leave bridges the gap);
 *    the nearest three clusters by start date become the chips.
 *  · each cluster carries every worthwhile way to take it — at most one option per
 *    leave count 0–3, the longest window for that count, starting and ending on a
 *    natural day off (leave is never booked just to end a trip early):
 *        0 days of leave → 3+ days off   (3일 연휴 · 4일 연휴)
 *        1 day  of leave → 4+ days off   (5/4 연차 시 5일)
 *        2 days of leave → 6+ days off   (9/13·9/17 연차 시 9일)
 *        3 days of leave → 8+ days off   (2/10–12 연차 시 9일)
 *    A longer leave that buys no extra day over a shorter one is dropped.
 *  · the line under the pills says what the break is worth: `3일 연휴` or
 *    `5/4 연차 시 5일` (KO) · `3-day weekend` or `5 days with May 4 off` (EN).
 *    A break with two or more options turns that line into option pills, each
 *    naming its dates and length: `2/6–9 · 4일` | `2/6–14 · 연차 3일(9일)`
 *    (EN: `Feb 6–9 · 4d` | `Feb 6–14 · +3d off (9d)`). The chip's own days/leave/
 *    detail follow the first option (fewest leave days).
 *  · the city rows follow the break length: a 3–4 day break stays short-haul
 *    (3 near places); a 5+ day break gets two near and one long-haul place, so a
 *    one-week trip can justify the long flight.
 *  · order: the 60/25/15 recommendation score (lib/reco.ts, 2026-12-23) — W is the
 *    week's clear_score, P is fame + access from the departure, and the top five
 *    passes the qualification guard (☀️/🌤️ and W ≥ 60; a shortfall fills from the
 *    clearest down) with the style quota (at most three of one style). Before this
 *    the order was fewest rainy days → least rain → highest comfort (weather only);
 *    the same temperature guard still applies (below 5° or 35.5°+ is never sold as
 *    the clearest week);
 *  · the departure city itself is never recommended (the Korean home also keeps
 *    its outbound promise and leaves out Korean cities);
 *  · the reader's country decides the English chips: its holiday file, falling back
 *    to three representative season weeks when the country has no holiday file.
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

/**
 * how many candidates each region keeps per week. Was 3 (two near + one long-haul row);
 * the standalone `다가오는 연휴` / `연차로 만드는 황금연휴` sections (2026-12-23) show
 * 5 rows on mobile and a 3×2 grid on PC, and expand with `더 보기` to 12, so each
 * region now keeps 10: a near region (KO east-asia 8 · southeast-asia 7; EN
 * north-america + caribbean + latin-america 14) is deep enough to fill the expanded list
 * while the whole-dataset safety bucket still covers any gap under the temperature guard.
 */
export const HOLIDAY_TOP = 10;

/**
 * Index of the whole-dataset safety bucket every week carries after the ten regions.
 * It is only read when the language's popularity pool cannot fill a row (a region whose
 * pool cities are all under the temperature guard that week): the bucket holds the
 * clearest cities of all 239, comfort first, never a low-demand city of the same region.
 */
export const HOLIDAY_FALLBACK_INDEX = HOLIDAY_REGIONS.length;

/** one candidate: [cityIndex, rainy days×10, rain mm×10, high×10, low×10, humidity %, comfort] */
export type HolidayCell = [number, number, number, number, number, number, number];

/** week 1–52 → one bucket per HOLIDAY_REGIONS entry (best first), then the fallback bucket at HOLIDAY_FALLBACK_INDEX */
export type HolidayTable = Partial<Record<number, HolidayCell[][]>>;

/** one way to take a break: a date range and the leave it costs */
export type HolidayOption = {
  /** stable key — the option's identity and the GA event's `option` value */
  key: string;
  /** first and last day of the break, YYYY-MM-DD */
  start: string;
  end: string;
  /** consecutive days off from start to end, both inclusive */
  days: number;
  /** weekdays of leave inside the break: 0–3 */
  leaveDays: number;
  /** the leave dates, YYYY-MM-DD (empty for a natural break) */
  leaveDates: string[];
  /** compact date range: "2/6–14" · "Feb 6–14" */
  span: string;
  /** the option pill's text: "2/6–9 · 4일" · "2/6–14 · 연차 3일(9일)" */
  pill: string;
  /** the full line, for the pill's title/aria: "설날 · 2/6–14 · 2/10–12 연차 시 9일" */
  detail: string;
  /** the KO title of this one window — what the 다가오는 연휴 row shows when this option
   *  is the one listed: `노동절` (5/1–3) · `어린이날 연휴` (5/1–5/5) · `설 연휴` (2/6–9).
   *  Absent on EN (the chip's `breakName` is used there). */
  title?: string;
};

export type HolidayChip = {
  /** stable key — the chip's identity and the GA event's `holiday` value */
  key: string;
  /** what the pill says: 설 연휴 · Christmas */
  label: string;
  /** a pill-sized short form for the chip row when the name is long (EN: Martin Luther King → MLK Day) */
  short?: string;
  /** the break's short name for the `황금연휴` chips — no 연휴 suffix: 설날 · 추석 · 5월 · 부처님오신날 */
  breakName?: string;
  /** the holiday's full name for the pill's title */
  name: string;
  /** 1–52 */
  week: number;
  /** the week the holiday falls in: "2월 1주 (2월 5–11일)" · "Jan 1 – 7" */
  weekText: string;
  /** the line under the pills — name · dates · break length or leave hint.
   *  Absent on the season-week fallback of a country with no holiday file.
   *  For a multi-option break this is the first option's line (the card shows the
   *  options as pills instead). */
  detail?: string;
  /** days off in the break: natural run, or the bridged run with leave */
  days?: number;
  /** the first weekday leave date (YYYY-MM-DD) the break needs; null for a natural break */
  leave?: string | null;
  /** every worthwhile way to take the break (연차 0·1·2·3일), longest per leave count.
   *  A single-option break keeps a one-item list: the card shows a detail line when
   *  there is only one, and the year sheet reads the widest entry (the last one). */
  options?: HolidayOption[];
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
  /** W — the week's clear_score (0–100) */
  weather: number;
  /** 60/25/15 recommendation score, 0–100 = (0.60 · W + 0.25 · P) / 0.85, one decimal */
  score: number;
  /** the score's full breakdown — grade, fame, access, qualification, style */
  reco: RecoScore;
  /** "balance" = brought into the top five by the style quota */
  slot: RecoSlot;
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
 * The rows for one holiday week, in recommendation order, up to `limit` (default 12:
 * the card shows 5/6 by default and 12 after `더 보기`).
 *
 * Order is the 60/25/15 recommendation score (lib/reco.ts): the whole reachable pool
 * is scored (W = the week's clear_score, P = fame + access from the departure), the
 * top five passes the qualification guard (☀️/🌤️ and W ≥ 60, a shortfall filled in
 * clear_score order) and the style quota (at most three of one style). Before
 * 2026-12-23 the rows were cut to 12 by weather (rain → mm → comfort) and re-ranked
 * by clear_score in the card; now the pool itself is ranked, so a famous, close place
 * (Tokyo in Christmas week) can take the fifth row.
 *
 * A short break (3–4 days) stays short-haul: near places only. A 5+ day break keeps
 * the two-near-to-one-long-haul mix at any length (3 → 2+1, 6 → 4+2, 12 → 8+4) — each
 * half is ranked on its own with the same score.
 *
 * The buckets are already the language's popularity pool (lib/holiday-table.ts: KO the
 * well-known-outbound shortlist, EN the 52 Tier 1 cities), so a row is always a place
 * people book. Only when the pool cannot fill a row under the temperature guard does the
 * picker fall back to the week's whole-dataset bucket (comfort first) — the rows are
 * never left empty. (EN Christmas is the case this shows: 11 Tier 1 near cities under
 * the guard, so the 12th row is Santiago from the safety bucket.)
 */
export function pickHolidayCities(
  table: HolidayTable,
  week: number,
  cityIndex: CityIndexEntry[],
  lang: Lang,
  originSlug: string,
  originRegion: string,
  days?: number,
  /** how many cities to return — the card shows 5/6 by default and 12 after `더 보기` */
  limit = 12
): HolidayPick[] {
  const buckets = table[week];
  if (!buckets) return [];
  const origin = cityIndex.find((c) => c.slug === originSlug);
  if (!origin) return [];
  const originLL = { lat: origin.lat, lon: origin.lon };
  const near = new Set(nearRegionsFor(originRegion, lang));
  const excluded = (c: CityIndexEntry) => c.slug === originSlug || (lang === "ko" && c.cc === "KR");

  /** the week's pool cells of the near (short-haul) or far (long-haul) regions */
  const collect = (short: boolean): HolidayCell[] => {
    const cells: HolidayCell[] = [];
    HOLIDAY_REGIONS.forEach((r, i) => {
      if (near.has(r) === short && buckets[i]) cells.push(...buckets[i]);
    });
    return cells.sort(byWeather);
  };

  type Item = { cell: HolidayCell; segment: "near" | "far" };
  const seen = new Set<string>();
  /** append distinct candidates until `cands` holds `cap` (safety fills only the shortfall) */
  const add = (cands: RecoCandidate<Item>[], cells: HolidayCell[], segment: "near" | "far", cap: number) => {
    for (const cell of cells) {
      if (cands.length >= cap) break;
      const c = cityIndex[cell[0]];
      if (!c || excluded(c) || seen.has(c.slug)) continue;
      seen.add(c.slug);
      cands.push({
        item: { cell, segment },
        input: { slug: c.slug, weather: cell[6], rain: cell[1] / 10, mm: cell[2] / 10, lat: c.lat, lon: c.lon },
      });
    }
  };
  const toPick = ({ item, reco, slot }: RecoRanked<Item>): HolidayPick => {
    const { cell, segment } = item;
    const c = cityIndex[cell[0]];
    return {
      slug: c.slug,
      idx: cell[0],
      segment,
      rain: cell[1] / 10,
      mm: cell[2] / 10,
      tmax: cell[3] / 10,
      tmin: cell[4] / 10,
      rh: cell[5],
      weather: reco.weather,
      score: Math.round(reco.total * 10) / 10,
      reco,
      slot,
    };
  };

  // the whole-dataset safety bucket, comfort first as the table built it; a far row never
  // borrows a near region's city, so the short-haul / long-haul promise still reads true
  const safety = buckets[HOLIDAY_FALLBACK_INDEX] ?? [];
  const safetyCells = (segment: "near" | "far") => {
    const cityRegion = (cell: HolidayCell) => cityIndex[cell[0]]?.region ?? "";
    return segment === "far" ? safety.filter((cell) => !near.has(cityRegion(cell))) : safety;
  };

  // a short break cannot justify a long flight: near places only, up to the limit
  if (days !== undefined && days <= 4) {
    const cands: RecoCandidate<Item>[] = [];
    add(cands, collect(true), "near", Infinity);
    if (cands.length < limit) add(cands, safetyCells("near"), "near", limit);
    return rankReco(cands, originLL, RECO_TOP_N, lang)
      .slice(0, limit)
      .map(toPick);
  }
  // 5+ days keeps the same 2 near : 1 long-haul mix at any length
  // (limit 3 → 2+1, limit 6 → 4+2, limit 12 → 8+4); each half takes the same ranking
  const nearWant = Math.ceil((limit * 2) / 3);
  const farWant = limit - nearWant;
  const nearCands: RecoCandidate<Item>[] = [];
  add(nearCands, collect(true), "near", Infinity);
  if (nearCands.length < nearWant) add(nearCands, safetyCells("near"), "near", nearWant);
  const farCands: RecoCandidate<Item>[] = [];
  add(farCands, collect(false), "far", Infinity);
  if (farCands.length < farWant) add(farCands, safetyCells("far"), "far", farWant);
  const picks = [
    ...rankReco(nearCands, originLL, RECO_TOP_N, lang).slice(0, nearWant),
    ...rankReco(farCands, originLL, RECO_TOP_N, lang).slice(0, farWant),
  ].map(toPick);
  if (picks.length < limit) {
    const extra: RecoCandidate<Item>[] = [];
    add(extra, safetyCells("far"), "far", limit - picks.length);
    picks.push(...rankReco(extra, originLL, RECO_TOP_N, lang).slice(0, limit - picks.length).map(toPick));
  }
  return picks;
}

/* ------------------------------------------------ v10 span helpers (2026-12-24) */

/**
 * Every week (1–52) that a date range touches: 12/30–1/2 → [52, 1], 5/1–5 → [18].
 * The bin is the same Jan 1–7 = week 1 rule the holiday file and the weekly data use,
 * so a 5–9 day break that straddles two weeks averages exactly the weeks it spends
 * its days in.
 */
export function weeksOfSpan(start: string, end: string): number[] {
  const a = dayNum(start);
  const b = dayNum(end);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) return [];
  const out: number[] = [];
  for (let n = a; n <= b; n += 1) {
    const w = weekOfIso(isoOfDay(n));
    if (!out.includes(w)) out.push(w);
  }
  return out;
}

/** the synthetic key a merged span table is stored under — never a real week number */
export const HOLIDAY_SPAN_KEY = -1;

/**
 * Merge the compact candidate table over several weeks (a long break that spans
 * w06 + w07, for example): each city's rainy days, mm, high, low, humidity and
 * comfort are averaged over the weeks it appears in, and each bucket is re-sorted in
 * the same weather order the table was built with. Returns null when none of the
 * weeks is in the table.
 */
export function spanHolidayTable(table: HolidayTable, weeks: number[]): HolidayTable | null {
  const hit = weeks.filter((w) => table[w]);
  if (!hit.length) return null;
  const buckets: HolidayCell[][] = [];
  for (let b = 0; b <= HOLIDAY_FALLBACK_INDEX; b += 1) {
    const acc = new Map<number, { sum: number[]; n: number }>();
    for (const w of hit) {
      for (const cell of table[w]?.[b] ?? []) {
        const row = acc.get(cell[0]) ?? { sum: [0, 0, 0, 0, 0, 0], n: 0 };
        for (let k = 1; k <= 6; k += 1) row.sum[k - 1] += cell[k];
        row.n += 1;
        acc.set(cell[0], row);
      }
    }
    const cells: HolidayCell[] = [...acc.entries()].map(([idx, { sum, n }]) => {
      const avg = (k: number) => Math.round(sum[k] / n);
      return [idx, avg(0), avg(1), avg(2), avg(3), avg(4), avg(5)];
    });
    cells.sort(byWeather);
    buckets.push(cells);
  }
  return { [HOLIDAY_SPAN_KEY]: buckets };
}

/**
 * The rows for a break that may span several weeks — the table is merged over the
 * span first (`spanHolidayTable`), then ranked by the same picker as a single week.
 */
export function pickHolidayCitiesSpan(
  table: HolidayTable,
  weeks: number[],
  cityIndex: CityIndexEntry[],
  lang: Lang,
  originSlug: string,
  originRegion: string,
  days?: number,
  limit = 12
): HolidayPick[] {
  const merged = spanHolidayTable(table, weeks);
  if (!merged) return [];
  return pickHolidayCities(merged, HOLIDAY_SPAN_KEY, cityIndex, lang, originSlug, originRegion, days, limit);
}

/* ------------------------------------------------------------------ calendar */

const DAY_MS = 86400000;

/** the reader's calendar day in Korea, as YYYY-MM-DD */
export function kstDay(now: Date = new Date()): string {
  return new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

/** days from the KST today to a date: 0 = today, 7 = a week away, negative = past */
export function daysFromKstToday(iso: string, todayKst: string): number {
  return dayNum(iso) - dayNum(todayKst);
}

/** v10.4 — a break this many days away or fewer carries the `임박` (Soon) tag */
export const HOLIDAY_SOON_DAYS = 7;

/**
 * v10.6 (2026-12-25) — where today sits in a break (server's KST day, YYYY-MM-DD):
 *   · `today` — today IS the first day of the cluster (earliest option start)
 *   · `now`   — the cluster began and has not ended (today ≤ latest option end)
 *   · `soon`  — begins within HOLIDAY_SOON_DAYS (1–7 days away)
 *   · null    — anything else, no tag
 */
export type HolidayDayState = "today" | "now" | "soon" | null;

export function holidayDayState(startIso: string, endIso: string, todayKst: string): HolidayDayState {
  if (!startIso) return null;
  const daysLeft = daysFromKstToday(startIso, todayKst);
  if (daysLeft === 0) return "today";
  if (daysLeft < 0 && !!endIso && daysFromKstToday(endIso, todayKst) >= 0) return "now";
  if (daysLeft >= 1 && daysLeft <= HOLIDAY_SOON_DAYS) return "soon";
  return null;
}

/** a day as a whole number of days since 1970-01-01 (UTC) */
function dayNum(iso: string): number {
  return Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY_MS);
}

/** day number → YYYY-MM-DD */
function isoOfDay(n: number): string {
  return new Date(n * DAY_MS).toISOString().slice(0, 10);
}

/** 0 Sunday … 6 Saturday */
function weekdayOf(n: number): number {
  return new Date(n * DAY_MS).getUTCDay();
}

function isWeekend(n: number): boolean {
  const d = weekdayOf(n);
  return d === 0 || d === 6;
}

/** week 1 = Jan 1–7 … week 52 = Dec 24–31, the same bins the holiday file and data use */
function weekOfIso(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  const doy = (Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / DAY_MS;
  return Math.min(52, Math.floor(doy / 7) + 1);
}

/** every holiday date in the file, keyed by day number */
function allHolidays(file: HolidayFile): Map<number, HolidayDay> {
  const map = new Map<number, HolidayDay>();
  for (const y of Object.keys(file.years ?? {})) {
    const weeks = file.years[y] ?? {};
    for (const w of Object.keys(weeks)) {
      for (const d of weeks[w] ?? []) {
        const n = dayNum(d.date);
        if (!map.has(n)) map.set(n, d);
      }
    }
  }
  return map;
}

type Run = { start: number; end: number; days: number };
/** one way to take a cluster: a consecutive window and the weekdays of leave inside it */
type BreakWindow = { start: number; end: number; days: number; leave: number[] };
/** one break (공휴일 클러스터) and every worthwhile way to take it, fewest leave first */
type HolidayCluster = { start: number; end: number; windows: BreakWindow[] };

/** the most leave days an option may ask for (연차 3일) */
const MAX_LEAVE = 3;
/** the shortest break each leave count has to buy to be worth showing: 0일→3+, 1일→4+, 2일→6+, 3일→8+ */
const MIN_DAYS = [3, 4, 6, 8];

/**
 * Every break from today, with its leave options. A break is a connected cluster of
 * natural days off (weekends + public holidays) where the gaps between them fit in the
 * leave budget. Inside a cluster a window is a run of consecutive day-off blocks: it
 * starts and ends on a natural day off (leave is never booked just to end a trip
 * early) and the weekdays between the blocks are the leave it costs. For each leave
 * count 0–3 the longest qualifying window is kept — 0일 3+ · 1일 4+ · 2일 6+ · 3일 8+ —
 * and an option that buys no extra day over a shorter leave is dropped. Clusters are
 * sorted by their earliest option's start date.
 */
function holidayClusters(hols: Map<number, HolidayDay>, todayN: number): HolidayCluster[] {
  const dates = [...hols.keys()].sort((a, b) => a - b);
  if (!dates.length) return [];
  const lo = dates[0] - 7;
  const hi = dates[dates.length - 1] + 7;
  const off = (n: number) => n >= lo && n <= hi && (isWeekend(n) || hols.has(n));

  // maximal runs of consecutive natural days off
  const runs: Run[] = [];
  for (let n = lo; n <= hi; ) {
    if (!off(n)) {
      n += 1;
      continue;
    }
    let e = n;
    while (e + 1 <= hi && off(e + 1)) e += 1;
    runs.push({ start: n, end: e, days: e - n + 1 });
    n = e + 1;
  }

  // every window of consecutive runs whose gaps fit in the leave budget
  const wins: BreakWindow[] = [];
  for (let i = 0; i < runs.length; i += 1) {
    const leave: number[] = [];
    for (let j = i; j < runs.length; j += 1) {
      if (j > i) {
        for (let d = runs[j - 1].end + 1; d < runs[j].start; d += 1) leave.push(d);
      }
      const lc = leave.length;
      if (lc > MAX_LEAVE) break;
      const start = runs[i].start;
      const end = runs[j].end;
      const days = end - start + 1;
      if (days < MIN_DAYS[lc]) continue;
      const w: BreakWindow = { start, end, days, leave: [...leave] };
      if (!holidaysIn(hols, w).length) continue; // a break needs a public holiday
      if (end < todayN || !upcomingHoliday(hols, w, todayN)) continue;
      wins.push(w);
    }
  }

  // windows that overlap are ways to take the same break — one cluster per break
  wins.sort((a, b) => a.start - b.start || b.end - a.end);
  const groups: BreakWindow[][] = [];
  let reach = -1;
  for (const w of wins) {
    if (groups.length && w.start <= reach) {
      groups[groups.length - 1].push(w);
      reach = Math.max(reach, w.end);
    } else {
      groups.push([w]);
      reach = w.end;
    }
  }

  const out: HolidayCluster[] = [];
  for (const g of groups) {
    // one option per leave count, fewest leave first: the longest window for that
    // leave count, and a longer leave that buys no extra day over a shorter one dropped
    const best = new Map<number, BreakWindow>();
    for (const w of g) {
      const lc = w.leave.length;
      const prev = best.get(lc);
      if (!prev || w.days > prev.days) best.set(lc, w);
    }
    const windows: BreakWindow[] = [];
    for (const lc of [...best.keys()].sort((a, b) => a - b)) {
      const w = best.get(lc)!;
      if (windows.length && w.days <= windows[windows.length - 1].days) continue;
      windows.push(w);
    }
    out.push({
      start: Math.min(...windows.map((w) => w.start)),
      end: Math.max(...windows.map((w) => w.end)),
      windows,
    });
  }
  return out.sort((a, b) => a.start - b.start);
}

/** the window still has a public holiday on or after today (a break already over is not "next") */
function upcomingHoliday(hols: Map<number, HolidayDay>, w: BreakWindow, todayN: number): boolean {
  for (let n = Math.max(w.start, todayN); n <= w.end; n += 1) {
    if (hols.has(n)) return true;
  }
  return false;
}

function holidaysIn(hols: Map<number, HolidayDay>, w: BreakWindow): { day: HolidayDay; n: number }[] {
  const out: { day: HolidayDay; n: number }[] = [];
  for (let n = w.start; n <= w.end; n += 1) {
    const h = hols.get(n);
    if (h) out.push({ day: h, n });
  }
  return out;
}

/** "12/25–27" · "12/30–1/2" · "Dec 25–27" · "Dec 30 – Jan 2" */
function spanText(start: number, end: number, lang: Lang): string {
  const s = new Date(start * DAY_MS);
  const e = new Date(end * DAY_MS);
  const sm = s.getUTCMonth() + 1;
  const sd = s.getUTCDate();
  const em = e.getUTCMonth() + 1;
  const ed = e.getUTCDate();
  if (lang === "ko") return sm === em ? `${sm}/${sd}–${ed}` : `${sm}/${sd}–${em}/${ed}`;
  return sm === em ? `${MONTHS_EN[sm - 1]} ${sd}–${ed}` : `${MONTHS_EN[sm - 1]} ${sd} – ${MONTHS_EN[em - 1]} ${ed}`;
}

/** the leave dates compactly: "2/10–12" (a run) · "5/4·5/6·5/7" (scattered) · "May 4–6" / "May 4, 6, 7" */
function leaveList(leave: number[], lang: Lang): string {
  const groups: number[][] = [];
  for (const d of leave) {
    const g = groups[groups.length - 1];
    if (g && d === g[g.length - 1] + 1) g.push(d);
    else groups.push([d]);
  }
  const part = (g: number[]): string => {
    const s = new Date(g[0] * DAY_MS);
    const e = new Date(g[g.length - 1] * DAY_MS);
    if (lang === "ko") {
      const head = `${s.getUTCMonth() + 1}/${s.getUTCDate()}`;
      return g.length > 1 ? `${head}–${e.getUTCDate()}` : head;
    }
    const head = `${MONTHS_EN[s.getUTCMonth()]} ${s.getUTCDate()}`;
    return g.length > 1 ? `${head}–${e.getUTCDate()}` : head;
  };
  return groups.map(part).join(lang === "ko" ? "·" : ", ");
}

/** `3일 연휴` · `5/4 연차 시 5일` · `3-day weekend` · `5 days with May 4 off` */
function breakHint(w: BreakWindow, lang: Lang): string {
  if (w.leave.length) {
    const list = leaveList(w.leave, lang);
    return lang === "ko" ? `${list} 연차 시 ${w.days}일` : `${w.days} days with ${list} off`;
  }
  if (lang === "ko") return `${w.days}일 연휴`;
  return w.days === 3 ? "3-day weekend" : `${w.days}-day break`;
}

/** `a 6-day break` · `an 8-day break` — the article follows how the number is said, not its first digit */
function enArticle(days: number): string {
  const n = Math.abs(days);
  return n === 8 || n === 11 || n === 18 || (n >= 80 && n <= 89) || Math.floor((n % 1000) / 100) === 8 ? "an" : "a";
}

/** the option pill: `2/6–9 · 4일` · `2/6–14 · 연차 3일(9일)` (EN: `Feb 6–9 · 4d` · `Feb 6–14 · +3d off (9d)`) */
function optionPill(w: BreakWindow, lang: Lang): string {
  const span = spanText(w.start, w.end, lang);
  if (lang === "ko") {
    return w.leave.length ? `${span} · 연차 ${w.leave.length}일(${w.days}일)` : `${span} · ${w.days}일`;
  }
  return w.leave.length ? `${span} · +${w.leave.length}d off (${w.days}d)` : `${span} · ${w.days}d`;
}

/** "Christmas Day" on a pill reads "Christmas" — the detail line uses the same short form */
function pillLabel(name: string): string {
  return name.replace(/\s+Day$/i, "").split(",")[0].trim();
}

/** the chip row fits three pills and `All` in 304 px: long US names get a short pill form */
const EN_SHORT: Record<string, string> = {
  "Martin Luther King": "MLK Day",
  "Juneteenth National Independence": "Juneteenth",
  "Independence": "July 4th",
};

function shortLabel(label: string): string | undefined {
  const s = EN_SHORT[label];
  return s && s.length < label.length ? s : undefined;
}

/** EN break names for the PTO chips: the pill drops `Day` from a one-word name, the chip keeps the real name */
const EN_BREAK_NAME: Record<string, string> = {
  Veterans: "Veterans Day",
  Memorial: "Memorial Day",
  Presidents: "Presidents Day",
  Columbus: "Columbus Day",
  Labour: "Labour Day",
};

/**
 * When one window holds several different holidays (노동절 + 어린이날 in May), the break
 * is named after the holiday a Korean reader actually calls it by instead of the bare
 * month (`5월 연휴` · `5월 · 5일 휴가` → `어린이날 연휴` · `어린이날 · 5일 휴가`, 2026-12-23).
 * First listed wins; an unlisted name falls back to the latest holiday of the window.
 */
const KO_BREAK_REPRESENTATIVE = [
  "어린이날",
  "설날",
  "추석",
  "부처님 오신 날",
  "크리스마스",
  "3·1절",
  "광복절",
  "개천절",
  "한글날",
  "현충일",
  "제헌절",
  "새해",
  "노동절",
];

/** the KO name a window's holidays read as: a repeated name (`설날`), or the representative one */
function koWindowName(rows: { day: HolidayDay }[]): { name: string; repeated: boolean; distinct: number } {
  const counts = new Map<string, number>();
  for (const r of rows) counts.set(r.day.local, (counts.get(r.day.local) ?? 0) + 1);
  const names = [...counts.keys()];
  let repeated: string | null = null;
  for (const [n, c] of counts) {
    if (c >= 2 && (!repeated || c > (counts.get(repeated) ?? 0))) repeated = n;
  }
  if (repeated) return { name: repeated, repeated: true, distinct: names.length };
  if (names.length === 1) return { name: names[0], repeated: false, distinct: 1 };
  const rank = (n: string) => {
    const i = KO_BREAK_REPRESENTATIVE.indexOf(n);
    return i === -1 ? KO_BREAK_REPRESENTATIVE.length : i;
  };
  let pick = names[names.length - 1];
  for (const n of names) if (rank(n) < rank(pick)) pick = n;
  return { name: pick, repeated: false, distinct: names.length };
}

/** the KO title of one window: `설 연휴` · `노동절·어린이날` · `노동절` */
function koWindowTitle(rows: { day: HolidayDay }[]): string {
  const w = koWindowName(rows);
  if (w.repeated) return `${w.name === "설날" ? "설" : w.name} 연휴`;
  if (w.distinct >= 2) {
    // two holidays in one window (노동절 + 어린이날) are named together in calendar order
    // — `노동절·어린이날` (v10.4, 2026-12-24; was `어린이날 연휴`)
    const order: string[] = [];
    for (const r of rows) if (!order.includes(r.day.local)) order.push(r.day.local);
    return order.join("·");
  }
  return w.name;
}

/** the full line of one option, for its title/aria: `설날 · 2/6–14 · 2/10–14 연차 시 9일` */
function optionDetail(hols: Map<number, HolidayDay>, w: BreakWindow, lang: Lang): string {
  const rows = holidaysIn(hols, w);
  const nameOf = (d: HolidayDay) => (lang === "ko" ? d.local : d.en || d.local);
  const names = [...new Set(rows.map((r) => nameOf(r.day)))];
  const head = lang === "ko" ? names.join("·") : names.map(pillLabel).join(", ");
  return `${head} · ${spanText(w.start, w.end, lang)} · ${breakHint(w, lang)}`;
}

function chipFromCluster(hols: Map<number, HolidayDay>, c: HolidayCluster, lang: Lang): HolidayChip {
  // the break's name and anchor come from its widest option — the holiday (or pair of
  // holidays) the whole cluster is about, e.g. 노동절 + 어린이날 → 5월 연휴
  const widest = c.windows[c.windows.length - 1];
  const rows = holidaysIn(hols, widest);
  const nameOf = (d: HolidayDay) => (lang === "ko" ? d.local : d.en || d.local);

  const counts = new Map<string, { n: number; first: { day: HolidayDay; n: number } }>();
  for (const row of rows) {
    const k = nameOf(row.day);
    const hit = counts.get(k);
    if (hit) hit.n += 1;
    else counts.set(k, { n: 1, first: row });
  }
  const repeated = [...counts.values()]
    .filter((v) => v.n >= 2)
    .sort((a, b) => b.n - a.n)[0]?.first;
  const anchor = repeated ?? rows.find((r) => r.day.long) ?? rows[0];

  const anchorIso = isoOfDay(anchor.n);
  const anchorDate = new Date(anchor.n * DAY_MS);
  const anchorYear = anchorDate.getUTCFullYear();
  const week = weekOfIso(anchorIso);
  const weekText =
    lang === "ko"
      ? `${weekName(week, "ko")} (${weekRangeShort(week, "ko", anchorYear)})`
      : weekRangeShort(week, "en", anchorYear);

  const names = [...new Set(rows.map((r) => nameOf(r.day)))];
  const mainName = nameOf(anchor.day);

  let label: string;
  let name: string;
  let breakName: string;
  if (lang === "ko") {
    name = repeated ? mainName : names.length >= 2 ? names.join("·") : mainName;
    if (repeated) {
      // 설날 → 설 연휴, 추석 → 추석 연휴 (a repeated name is a multi-day holiday)
      label = `${mainName === "설날" ? "설" : mainName} 연휴`;
      breakName = mainName;
    } else if (names.length >= 2) {
      // two different holidays in one break (노동절 + 어린이날) are named together in
      // calendar order, never the bare month nor one holiday alone — `노동절·어린이날`
      // (v10.4, 2026-12-24; was `어린이날 연휴`)
      breakName = names.join("·");
      label = breakName;
    } else {
      label = mainName;
      // 부처님 오신 날 → 부처님오신날 (the PTO chip writes it as one word)
      breakName = mainName.replace(/\s+/g, "");
    }
  } else {
    name = mainName;
    label = pillLabel(mainName);
    breakName = EN_BREAK_NAME[label] ?? shortLabel(label) ?? label;
  }

  const options: HolidayOption[] = c.windows.map((w) => ({
    key: `opt-${isoOfDay(w.start)}-${isoOfDay(w.end)}`,
    start: isoOfDay(w.start),
    end: isoOfDay(w.end),
    days: w.days,
    leaveDays: w.leave.length,
    leaveDates: w.leave.map(isoOfDay),
    span: spanText(w.start, w.end, lang),
    pill: optionPill(w, lang),
    detail: optionDetail(hols, w, lang),
    title: lang === "ko" ? koWindowTitle(holidaysIn(hols, w)) : undefined,
  }));
  const first = options[0];

  return {
    key: `holiday-${anchorIso}`,
    label,
    short: lang === "en" ? shortLabel(label) : undefined,
    breakName,
    name,
    week,
    weekText,
    detail: first.detail,
    days: first.days,
    leave: first.leaveDates[0] ?? null,
    options,
  };
}

/* ------------------------------------------- v10.1 holiday lines (2026-12-24) */

export type HolidayLineKind = "natural" | "bridge";

export type HolidayLine = {
  kind: HolidayLineKind;
  option: HolidayOption | null;
  days: number;
  leaveDays: number;
  /** the weeks this line's window touches (1–52); empty for a fallback chip */
  weeks: number[];
};

/**
 * The at most two lines the home's unified holiday card shows for one break:
 *   1. the longest natural window (no leave) — `3일 연휴 · 2/6–9`
 *   2. the longest bridge (leave 1–3 days) that buys more days — `연차 3일 → 9일 · 2/6–14`
 * A cluster with no natural window keeps its longest bridge as its single line; a
 * country with no holiday file keeps its one season week.
 *
 * Shared by the home card and the server-side no.1 preview (`computeHolidayTops`), so
 * a line's `leaveDays` is exactly the `?leave=` its link opens on the detail page.
 */
export function holidayLines(chip: HolidayChip): HolidayLine[] {
  const opts = chip.options ?? [];
  if (!opts.length) {
    return [{ kind: "natural", option: null, days: 0, leaveDays: 0, weeks: [chip.week].filter((w) => w > 0) }];
  }
  const natural = opts.find((o) => o.leaveDays === 0) ?? null;
  const bridges = opts.filter((o) => o.leaveDays > 0).sort((a, b) => b.days - a.days || a.leaveDays - b.leaveDays);
  const longestBridge = bridges[0] ?? null;
  const lines: HolidayLine[] = [];
  if (natural) {
    lines.push({
      kind: "natural",
      option: natural,
      days: natural.days,
      leaveDays: 0,
      weeks: weeksOfSpan(natural.start, natural.end),
    });
  }
  if (longestBridge && (!natural || longestBridge.days > natural.days)) {
    lines.push({
      kind: "bridge",
      option: longestBridge,
      days: longestBridge.days,
      leaveDays: longestBridge.leaveDays,
      weeks: weeksOfSpan(longestBridge.start, longestBridge.end),
    });
  }
  if (!lines.length) {
    const o = opts[opts.length - 1];
    lines.push({ kind: "bridge", option: o, days: o.days, leaveDays: o.leaveDays, weeks: weeksOfSpan(o.start, o.end) });
  }
  return lines;
}

/* ------------------------------------------------------------ unified 3-mode card */

/**
 * One break as one of the card's three modes uses it: the chip it came from, the
 * option it takes, and the words the chips and the summary line print.
 */
export type HolidayBreak = {
  /** stable key — `${chip.key}@${option.key}` (the pure mode uses the chip key alone) */
  key: string;
  chip: HolidayChip;
  /** the option the mode uses; null for a country with no holiday file (season-week fallback) */
  option: HolidayOption | null;
  /** short name without the 연휴 suffix: 추석 · 5월 · 설날 · 부처님오신날 */
  breakName: string;
  /** compact chip label: `추석 6일` · `추석 9일(2일)` · `Chuseok 6d` */
  label: string;
  /** one-line summary under the chips: `추석 · 9/11–16 · 9/13 연차 1일 시 6일` */
  detail: string;
  days: number;
  leaveDays: number;
  /** first day of the break, YYYY-MM-DD ("" for a season-week fallback) */
  start: string;
};

/** `3일 연휴` · `3-day weekend` / `4-day break` */
function breakDaysText(days: number, lang: Lang): string {
  if (lang === "ko") return `${days}일 연휴`;
  return days === 3 ? "3-day weekend" : `${days}-day break`;
}

/**
 * The `연휴` mode — breaks taken with no leave at all (연차 0일 기준). A break only
 * counts when its first option costs no leave: 부처님 오신 날 needs one day off for a
 * 4-day break, so it belongs to `황금연휴` instead. A country with no holiday file
 * keeps its three season weeks, unchanged.
 */
export function pureHolidayBreaks(chips: HolidayChip[], lang: Lang): HolidayBreak[] {
  const out: HolidayBreak[] = [];
  for (const chip of chips) {
    const opts = chip.options ?? [];
    if (!opts.length) {
      const label = chip.short ?? chip.label;
      out.push({
        key: chip.key,
        chip,
        option: null,
        breakName: label,
        label,
        detail: chip.detail ?? `${chip.name} · ${chip.weekText}`,
        days: 0,
        leaveDays: 0,
        start: "",
      });
      continue;
    }
    const zero = opts.find((o) => o.leaveDays === 0);
    if (!zero) continue;
    // 탭 1 summary: no leave needed — `연차 없이 3일 쉴 수 있어요 · 12/25–27`
    // (EN: `3 days off, no leave needed · Dec 25–27`)
    const detail =
      lang === "ko"
        ? `연차 없이 ${zero.days}일 쉴 수 있어요 · ${zero.span}`
        : `${zero.days} days off, no leave needed · ${zero.span}`;
    out.push({
      key: chip.key,
      chip,
      option: zero,
      breakName: chip.breakName ?? chip.label,
      // KO: the row is named for the window it actually takes (`노동절` for 5/1–3, not the
      // whole cluster's `어린이날`); EN keeps the chip's pill label
      label: lang === "ko" ? zero.title ?? chip.label : chip.short ?? chip.label,
      detail,
      days: zero.days,
      leaveDays: 0,
      start: zero.start,
    });
  }
  return out;
}

/**
 * The `황금연휴` mode — the golden breaks a worker gets by spending up to N days of
 * leave (N = 1·2·3).
 *  · a break's option is the longest one costing 1..N days (a tie goes to fewer leave
 *    days — 추석's 9 days is taken with 2, never with 3);
 *  · the top three are ordered by days off (longest first), then by start date — the
 *    KR result for 1일 is 추석 6일 · 5월 5일 · 부처님오신날 4일, for 2일 is 추석 9일(2일) ·
 *    5월 5일(1일) · 부처님오신날 4일(1일), for 3일 is 설날 9일(3일) · 5월 9일(3일) ·
 *    추석 9일(2일);
 *  · the selection chips sit on one line at 360 px (2026-12-23): the longest breaks are
 *    kept while the row fits — never fewer than two, at most three. The Korean three
 *    fit for 1일·2일·3일 (measured 221 / 300 / 264 px of the 328 px card); the US row
 *    for 1–3일 (`Veterans Day 4d (+1d)` · `Thanksgiving 4d (+1d)` · `Christmas 3d`)
 *    is 393 px wide, so it keeps the two longest and their labels drop the leave count
 *    (they agree: 1 day off);
 *  · when a country has fewer than three breaks that reward leave (the US has two),
 *    the row is filled with its longest natural breaks so the row is never empty;
 *  · the label carries the leave count only when the shown rows do not agree on it
 *    (`추석 6일` when all cost 1 day · `추석 9일(2일)` when they differ).
 */
export function ptoBreaks(chips: HolidayChip[], ptoDays: number, lang: Lang): HolidayBreak[] {
  type Row = { chip: HolidayChip; option: HolidayOption; breakName: string; days: number; leaveDays: number; start: string };
  const withLeave: Row[] = [];
  for (const chip of chips) {
    const opts = chip.options ?? [];
    if (!opts.length) continue;
    let best: HolidayOption | null = null;
    for (const o of opts) {
      if (o.leaveDays < 1 || o.leaveDays > ptoDays) continue;
      if (!best || o.days > best.days || (o.days === best.days && o.leaveDays < best.leaveDays)) best = o;
    }
    if (!best) continue;
    withLeave.push({
      chip,
      option: best,
      breakName: chip.breakName ?? chip.label,
      days: best.days,
      leaveDays: best.leaveDays,
      start: best.start,
    });
  }
  const byDays = (a: Row, b: Row) => b.days - a.days || a.start.localeCompare(b.start);
  withLeave.sort(byDays);
  const top: Row[] = withLeave.slice(0, 3);
  if (top.length < 3) {
    const have = new Set(top.map((r) => r.chip.key));
    const natural: Row[] = [];
    for (const chip of chips) {
      if (have.has(chip.key)) continue;
      const z = (chip.options ?? []).find((o) => o.leaveDays === 0);
      if (!z) continue;
      natural.push({ chip, option: z, breakName: chip.breakName ?? chip.label, days: z.days, leaveDays: 0, start: z.start });
    }
    natural.sort(byDays);
    top.push(...natural.slice(0, 3 - top.length));
  }

  const labelOf = (r: Row, mixed: boolean) =>
    lang === "ko"
      ? `${r.breakName} ${r.days}일${mixed && r.leaveDays > 0 ? `(${r.leaveDays}일)` : ""}`
      : `${r.breakName} ${r.days}d${mixed && r.leaveDays > 0 ? ` (+${r.leaveDays}d)` : ""}`;

  // one line at 360 px: drop the shortest chip while the row is wider than the card
  // (the leave-count suffix depends on the set, so each candidate row is labelled first)
  let keep = top.length;
  while (keep > 2) {
    const sub = top.slice(0, keep);
    const mixed = new Set(sub.map((r) => r.leaveDays)).size > 1;
    if (chipsFitOneRow(sub.map((r) => labelOf(r, mixed)))) break;
    keep -= 1;
  }
  const kept = top.slice(0, keep);
  const mixed = new Set(kept.map((r) => r.leaveDays)).size > 1;
  return kept.map((r) => {
    const span = r.option.span;
    const list = leaveList(r.option.leaveDates.map(dayNum), lang);
    const label = labelOf(r, mixed);
    // 탭 2 summary: the leave dates, the leave it costs, and the days it buys —
    // `9/13 하루만 쓰면 추석에 6일 떠나요` (EN: `Take Sep 13 off for a 6-day break`).
    // A natural break that fills the last row (countries with fewer leave breaks) says
    // it needs no leave instead.
    const detail =
      r.leaveDays > 0
        ? lang === "ko"
          ? `${list} ${r.leaveDays === 1 ? "하루만" : `${r.leaveDays}일`} 쓰면 ${r.breakName}에 ${r.days}일 떠나요`
          : `Take ${list} off for ${enArticle(r.days)} ${r.days}-day break`
        : lang === "ko"
          ? `연차 없이 ${r.days}일 쉴 수 있어요 · ${span}`
          : `${r.days} days off, no leave needed · ${span}`;
    return {
      key: `${r.chip.key}@${r.option.key}`,
      chip: r.chip,
      option: r.option,
      breakName: r.breakName,
      label,
      detail,
      days: r.days,
      leaveDays: r.leaveDays,
      start: r.start,
    };
  });
}

/* ------------------------------------------------ 황금연휴 풀리스트 (2026-12-23) */

/** the fewest days off each leave budget has to buy: 1일→4일+, 2일→6일+, 3일→8일+ */
const PTO_MIN_DAYS: Record<number, number> = { 1: 4, 2: 6, 3: 8 };

const WEEKDAY_KO = ["일", "월", "화", "수", "목", "금", "토"];
const WEEKDAY_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** `9/13(일)~9/18(금)` · `Sep 13 (Sun)–18 (Fri)` — both ends with their real weekday */
function spanWithWeekday(startIso: string, endIso: string, lang: Lang): string {
  const s = dayNum(startIso);
  const e = dayNum(endIso);
  const sd = new Date(s * DAY_MS);
  const ed = new Date(e * DAY_MS);
  const sm = sd.getUTCMonth() + 1;
  const em = ed.getUTCMonth() + 1;
  if (lang === "ko") {
    return `${sm}/${sd.getUTCDate()}(${WEEKDAY_KO[weekdayOf(s)]})~${em}/${ed.getUTCDate()}(${WEEKDAY_KO[weekdayOf(e)]})`;
  }
  const tail =
    sm === em
      ? `${ed.getUTCDate()} (${WEEKDAY_EN[weekdayOf(e)]})`
      : `${MONTHS_EN[em - 1]} ${ed.getUTCDate()} (${WEEKDAY_EN[weekdayOf(e)]})`;
  return `${MONTHS_EN[sm - 1]} ${sd.getUTCDate()} (${WEEKDAY_EN[weekdayOf(s)]})–${tail}`;
}

/**
 * v10.2 (2026-12-24) the home card's one-line date range: `2/6(토)–9(화)` ·
 * `2/6(토)–14(일)` · `Feb 6 (Sat)–9 (Tue)`. The end repeats its month only when it
 * falls in the next month (`4/30(금)–5/2(일)`), and both ends carry their real weekday.
 */
export function spanWeekdayShort(startIso: string, endIso: string, lang: Lang): string {
  const s = dayNum(startIso);
  const e = dayNum(endIso);
  const sd = new Date(s * DAY_MS);
  const ed = new Date(e * DAY_MS);
  const sm = sd.getUTCMonth() + 1;
  const em = ed.getUTCMonth() + 1;
  if (lang === "ko") {
    const head = `${sm}/${sd.getUTCDate()}(${WEEKDAY_KO[weekdayOf(s)]})`;
    const tail =
      sm === em ? `${ed.getUTCDate()}(${WEEKDAY_KO[weekdayOf(e)]})` : `${em}/${ed.getUTCDate()}(${WEEKDAY_KO[weekdayOf(e)]})`;
    return `${head}–${tail}`;
  }
  const head = `${MONTHS_EN[sm - 1]} ${sd.getUTCDate()} (${WEEKDAY_EN[weekdayOf(s)]})`;
  const tail =
    sm === em
      ? `${ed.getUTCDate()} (${WEEKDAY_EN[weekdayOf(e)]})`
      : `${MONTHS_EN[em - 1]} ${ed.getUTCDate()} (${WEEKDAY_EN[weekdayOf(e)]})`;
  return `${head}–${tail}`;
}

/**
 * The `연차로 만드는 황금연휴` full list (2026-12-23) — every break the chosen leave
 * budget turns into a golden holiday, in calendar order (earliest start first).
 *
 *   ptoDays 1 → leave 1 day, days >= 4   (`1일 · 4일+`)
 *   ptoDays 2 → leave 1–2 days, days >= 6 (`2일 · 6일+`)
 *   ptoDays 3 → leave 1–3 days, days >= 8 (`3일 · 8일+`)
 *
 * Inside one break (chip) the longest qualifying option is kept; a tie goes to the
 * option costing fewer leave days. Unlike `ptoBreaks` (the old top-3 one-line chip
 * row, kept for compatibility), nothing is sliced away and no natural break is added:
 * the list is every golden break the rule finds, or none (the section shows its empty
 * line then). `detail` is the row's grey sub line — `9/13 하루 쓰면 · 9/11(토)~9/16(목)`
 * (EN: `Take Sep 13 off · Sep 11 (Sat)–16 (Thu)`).
 */
export function ptoBreakList(chips: HolidayChip[], ptoDays: number, lang: Lang): HolidayBreak[] {
  const budget = ptoDays <= 1 ? 1 : ptoDays === 2 ? 2 : 3;
  const minDays = PTO_MIN_DAYS[budget];
  type Row = { chip: HolidayChip; option: HolidayOption; breakName: string; days: number; leaveDays: number; start: string };
  const rows: Row[] = [];
  for (const chip of chips) {
    const opts = chip.options ?? [];
    let best: HolidayOption | null = null;
    for (const o of opts) {
      if (o.leaveDays < 1 || o.leaveDays > budget) continue;
      if (o.days < minDays) continue;
      if (!best || o.days > best.days || (o.days === best.days && o.leaveDays < best.leaveDays)) best = o;
    }
    if (!best) continue;
    rows.push({
      chip,
      option: best,
      breakName: chip.breakName ?? chip.label,
      days: best.days,
      leaveDays: best.leaveDays,
      start: best.start,
    });
  }
  // calendar order: the list reads down the year ahead
  rows.sort((a, b) => a.start.localeCompare(b.start) || b.days - a.days || a.leaveDays - b.leaveDays || a.chip.key.localeCompare(b.chip.key));

  return rows.map((r) => {
    const leave = leaveList(r.option.leaveDates.map(dayNum), lang);
    const range = spanWithWeekday(r.option.start, r.option.end, lang);
    const detail =
      lang === "ko"
        ? `${leave} ${r.leaveDays === 1 ? "하루" : `${r.leaveDays}일`} 쓰면 · ${range}`
        : `Take ${leave} off · ${range}`;
    return {
      key: `${r.chip.key}@${r.option.key}`,
      chip: r.chip,
      option: r.option,
      breakName: r.breakName,
      label: lang === "ko" ? `${r.breakName} ${r.days}일` : `${r.breakName} ${r.days}d`,
      detail,
      days: r.days,
      leaveDays: r.leaveDays,
      start: r.start,
    };
  });
}

/* ------------------------------------------------ one-line chip row at 360 px */

/** the 360 px card's inner width — the home column's px-4 on both sides */
const CHIP_ROW_WIDTH = 328;
/** a chip's own horizontal chrome: px-[9px] both sides + the 1px border each side */
const CHIP_CHROME = 20;
/** the gap-[4px] between two chips */
const CHIP_GAP = 4;

/**
 * Approximate rendered width of a chip label at text-t12 bold, measured from the app
 * font (InterVar · PretendardVar at 12 px, weight 700–800): Hangul 9.6 px, digit 7.6,
 * brackets 4.6, space 2.6, Latin capitals 8.6 (M/W 10.6) and lowercase 7.0. Deliberately
 * a touch generous on Latin so an EN row that "fits" by this measure fits the 328 px
 * card without wrapping.
 */
export function chipLabelWidth(label: string): number {
  let w = 0;
  for (const ch of label) {
    if (ch === " ") w += 2.6;
    else if (ch === "(" || ch === ")") w += 4.6;
    else if (ch === "·") w += 3.6;
    else if (ch === "+") w += 7.6;
    else if (ch >= "0" && ch <= "9") w += 7.6;
    else if (ch.charCodeAt(0) >= 0x2e80) w += 9.6;
    else if (ch === "M" || ch === "W") w += 10.6;
    else if (ch >= "A" && ch <= "Z") w += 8.6;
    else w += 7.0;
  }
  return Math.ceil(w);
}

/** do these chips sit on one row of the 328 px card? */
export function chipsFitOneRow(labels: string[]): boolean {
  const total =
    labels.reduce((sum, l) => sum + chipLabelWidth(l) + CHIP_CHROME, 0) + CHIP_GAP * Math.max(0, labels.length - 1);
  return total <= CHIP_ROW_WIDTH;
}

/**
 * Every real break in a country's holiday file over the next 12 months, in date order,
 * each with its leave options (연차 0·1·2·3일). The first three are the card's chip row;
 * the rest fill the `전체` bottom sheet. Today is 2026-12-22, so the Korean file runs
 * from Christmas through Hangul Day (11 breaks) and stops before next Christmas.
 * The same code answers both languages — the Korean home and the English home no
 * longer keep a fixed list.
 */
export const HOLIDAY_YEAR_DAYS = 365;

export function holidayChipsFromFile(file: HolidayFile | null, lang: Lang, now: Date = new Date()): HolidayChip[] {
  if (!file) return fallbackHolidayChips(lang);
  const hols = allHolidays(file);
  const todayN = dayNum(kstDay(now));
  const clusters = holidayClusters(hols, todayN).filter((c) => c.start <= todayN + HOLIDAY_YEAR_DAYS);
  const chips = clusters.map((c) => chipFromCluster(hols, c, lang));
  return chips.length >= 3 ? chips : fallbackHolidayChips(lang);
}

/* ------------------------------------------------------------------ fallback */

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

export function holidayChipsSignature(chips: HolidayChip[]): string {
  return chips
    .map(
      (c) =>
        `${c.key}@${c.week}:${c.label}:${c.breakName ?? ""}:${c.detail ?? c.weekText}:${(c.options ?? [])
          .map((o) => `${o.key}=${o.pill}`)
          .join(",")}`
    )
    .join("|");
}
