import { CITIES } from "./data";
import { fameOf, POPULAR_EN, PRIORITY } from "./fame";
import { monthIndex } from "./format";
import { monthOutlook, roundTemp } from "./signal";
import { gradeOf, gradeRank, type Tone } from "./comfort";
import type { City, Lang } from "./types";

/**
 * The home board, "where everyone goes in {month} — is it dry?".
 *
 * Two measured things meet here, and neither is estimated:
 *  · demand — TourismAPI's monthly arrivals index for the city's country. It says
 *    whether this is that destination's busiest month, a peak month, a normal one
 *    or its quiet season. Countries the API does not cover carry no season claim.
 *  · the sky — the same 52 weekly cells every other screen draws, averaged over the
 *    weeks of that month, so a row can never disagree with the city page it opens.
 *
 * The candidate pool is a curated list of representative leisure destinations, not
 * every one of the 246 — a "popular" board has to be a shortlist, not a ranking of
 * the whole catalogue. Within that pool fame decides the order, and the month's
 * season index nudges it by at most ±0.15. Since 2026-12-24 fame is the 4-tier table
 * (lib/fame.ts: S 3.0 · A 2.3 · B 1.6 · C 1.0, separate per language) with 0.7 between
 * tiers, so the nudge can no longer cross a tier boundary — it only reorders cities
 * inside one tier. The order is therefore tier first, then the month's season, then
 * the language's own table order (priorityIn) — the list never fills up with places
 * nobody is actually booking.
 */

/** demand state of the month, with the wording the row badge shows */
export type DemandTone = "max" | "peak" | "normal" | "off" | "none";
export type DemandBadge = { ko: string; en: string; tone: DemandTone };

export type BoardRow = {
  slug: string;
  badge: DemandBadge;
  /** the sky of the month; "cold" when the month's daytime high stays under 5°C */
  tone: Tone | "cold";
  /** rainy days in a 7-day week, averaged over the month */
  rain: number;
  /** rain total of a week (mm), averaged over the month */
  mm: number;
  /** daytime high of the month */
  hi: number;
  /** the clearest week inside that month — where the row links */
  week: number;
};

export type BoardTab = { id: string; label: string; rows: BoardRow[] };

type TabDef = { id: string; ko: string; en: string; regions: string[] | null; take: number };

/**
 * The five tabs, in the order they are shown; "전체 인기" is the default.
 * Every tab is a working list now: up to ten rows (as many as the tab's pool can
 * give), so switching tabs never changes how much of the board is visible.
 */
const TABS: TabDef[] = [
  { id: "popular", ko: "전체 인기", en: "Popular", regions: null, take: 10 },
  { id: "asia", ko: "아시아", en: "Asia", regions: ["southeast-asia", "east-asia", "south-asia", "middle-east"], take: 10 },
  { id: "europe", ko: "유럽", en: "Europe", regions: ["europe"], take: 10 },
  { id: "americas", ko: "미주", en: "Americas", regions: ["north-america", "latin-america", "caribbean"], take: 10 },
  { id: "oceania", ko: "오세아니아", en: "Oceania", regions: ["oceania"], take: 10 },
];

/** the same reference year the season index and the 52-week grid are binned on */
const REF_YEAR = 2027;

/** sky rank first (the site's grade), then weather fit, then the drier week */
function weekRank(rain: number, mm: number, tmax: number, score: number): [number, number, number] {
  return [gradeRank(rain, mm, tmax), score, -rain];
}

/** the clearest week whose start falls in `month` — the row's one-tap destination */
export function clearestWeekInMonth(city: City, month: number): number {
  let week = 1;
  let best: [number, number, number] = [-1, -1, -1];
  for (let w = 1; w <= 52; w++) {
    if (monthIndex(w, REF_YEAR) !== month) continue;
    const k = city.weeks[w - 1];
    const rank = weekRank(k.rain, k.mm, k.tmax, k.score);
    if (rank[0] > best[0] || (rank[0] === best[0] && rank[1] > best[1]) || (rank[0] === best[0] && rank[1] === best[1] && rank[2] > best[2])) {
      best = rank;
      week = w;
    }
  }
  return week;
}

/** the month's demand, as the badge a row carries */
function demandOf(city: City, month: number, lang: Lang): DemandBadge {
  const ko = lang === "ko";
  const m = ko ? `${month + 1}월` : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][month];
  const months = city.season;
  if (!months) {
    // no arrivals data for this country — the row keeps its popularity, claims no season
    return { ko: "인기 여행지", en: "Popular", tone: "none" };
  }
  const index = months[month];
  const busiest = Math.max(...months);
  // "busiest month" only when the month is also well above the country's own average:
  // in a flat year every month is somebody's maximum, and that says nothing
  // English chips drop the month: the board is already "where everyone goes in {month}",
  // and the row needs the width for the country name at 360 px.
  if (index >= 110 && index >= busiest) return { ko: `${m} 방문객 최다`, en: "Busiest", tone: "max" };
  if (index >= 110) return { ko: `${m} 성수기`, en: "Peak", tone: "peak" };
  if (index <= 90) return { ko: `${m}은 비수기`, en: "Quiet", tone: "off" };
  return { ko: `${m}은 보통`, en: "Average", tone: "normal" };
}

/** fame leads; the month's season index only nudges it, by at most ±0.15 — well under the 0.7 gap between fame tiers */
function demandBonus(months: number[] | null, month: number): number {
  if (!months) return 0;
  const index = months[month];
  return Math.max(-0.15, Math.min(0.15, (index - 100) / 60));
}

export type Entry = { city: City; score: number; order: number };

export { fameOf } from "./fame";

/** the EN table's own order inside a tier — the KO one is PRIORITY in lib/fame.ts */
const PRIORITY_EN = new Map<string, number>(POPULAR_EN.map(([slug], i) => [slug, i]));

/** the language's table order for a slug (lower = earlier); unknown → last */
function priorityIn(slug: string, lang: Lang): number {
  return (lang === "en" ? PRIORITY_EN : PRIORITY).get(slug) ?? 999;
}

/**
 * The curated leisure pool, fame-first, outbound only (a reader departs from Korea).
 * Exported because the home timing feed and the reverse-destination board both draw
 * from the same shortlist the popular board does — one definition, three screens.
 *
 * `minFame` narrows the pool to the fame tiers at or above the cut, and `lang` picks
 * the language's 4-tier table (lib/fame.ts, 2026-12-24) and its own tie-break order.
 * The full pool is 233 of the 239 cities (the table carries every city outside Korea —
 * everything from the 3.0 global icon down to the 1.0 niche tail), which is fine for
 * the boards that sort by fame but is no shortlist for a screen that ranks by weather
 * alone (the holiday card). A caller that needs "the places people actually book"
 * passes the tier cut: 3.0 S global icon · 2.3 A well-known leisure destination ·
 * 1.6 B recognised secondary · 1.0 C niche.
 */
export function popularPool(minFame = 0, lang: Lang = "ko"): Entry[] {
  const out: Entry[] = [];
  for (const city of CITIES) {
    const fame = fameOf(city.slug, lang);
    if (fame <= 0) continue;
    if (fame < minFame) continue;
    if (city.cc === "KR") continue; // the reader departs from here; keep the board outbound
    out.push({ city, score: fame, order: priorityIn(city.slug, lang) });
  }
  return out;
}

function poolFor(regions: string[] | null, lang: Lang): Entry[] {
  const all = popularPool(0, lang);
  return regions ? all.filter((e) => regions.includes(e.city.region)) : all;
}

export function regionBoard(lang: Lang, month: number): BoardTab[] {
  const pools = TABS.map((tab) => poolFor(tab.regions, lang));

  return TABS.map((tab, i) => {
    const ranked = pools[i]
      .map((e) => ({ ...e, score: e.score + demandBonus(e.city.season, month) }))
      .sort((a, b) => b.score - a.score || a.order - b.order);

    const rows: BoardRow[] = [];
    for (const { city } of ranked) {
      if (rows.length >= tab.take) break;
      const o = monthOutlook(city, month);
      if (!o) continue;
      const tone: Tone | "cold" = o.tmax <= 5 ? "cold" : gradeOf(o.rain, o.mm, o.tmax).tone;
      rows.push({
        slug: city.slug,
        badge: demandOf(city, month, lang),
        tone,
        rain: Math.round(o.rain * 10) / 10,
        mm: Math.round(o.mm),
        hi: roundTemp(o.tmax),
        week: clearestWeekInMonth(city, month),
      });
    }
    return { id: tab.id, label: lang === "ko" ? tab.ko : tab.en, rows };
  });
}
