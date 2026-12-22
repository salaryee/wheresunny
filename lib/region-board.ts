import { CITIES } from "./data";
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
 * season index nudges it by at most ±0.15: a famous city in its quiet season can be
 * passed by a slightly less famous one at its peak, but fame still leads, so the
 * list never fills up with places nobody is actually booking.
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

/**
 * The pool, in priority order within each fame tier: the bigger the number, the more
 * the destination is actually booked. 3.0 is a global icon and a top Korean outbound
 * pick, 2.7 a well-known holiday name, 2.3 a name travellers recognise, 1.9 a
 * secondary stop. Order inside a tier is the tie-break when two rows score the same.
 */
const POPULAR: [string, number][] = [
  /* ---------------------------------------------------------------- Asia */
  ["bali-seminyak", 3.05],
  ["bangkok", 3.0],
  ["da-nang", 3.0],
  ["osaka", 3.0],
  ["tokyo", 2.95],
  ["singapore", 2.9],
  ["dubai", 2.9],
  ["istanbul", 2.9],
  ["hong-kong", 2.85],
  ["phuket", 2.8],
  ["cebu", 2.8],
  ["boracay", 2.75],
  ["fukuoka", 2.75],
  ["kyoto", 2.7],
  ["naha-okinawa", 2.7],
  ["taipei", 2.7],
  ["sapporo", 2.7],
  ["beijing", 2.65],
  ["shanghai", 2.65],
  ["kuala-lumpur", 2.6],
  ["hanoi", 2.6],
  ["ho-chi-minh-city", 2.6],
  ["nha-trang", 2.55],
  ["phu-quoc", 2.5],
  ["chiang-mai", 2.55],
  ["krabi", 2.5],
  ["male", 2.5],
  ["delhi", 2.5],
  ["antalya", 2.5],
  ["kota-kinabalu", 2.45],
  ["el-nido", 2.4],
  ["cappadocia-urgup", 2.4],
  ["petra-wadi-musa", 2.4],
  ["mumbai", 2.4],
  ["abu-dhabi", 2.35],
  ["goa-panaji", 2.35],
  ["manila", 2.3],
  ["jakarta", 2.3],
  ["doha", 2.3],
  ["amman", 2.3],
  ["tel-aviv", 2.3],
  ["kathmandu", 2.3],
  ["pokhara", 2.3],
  ["sanya", 2.25],
  ["koh-samui", 2.2],
  ["penang", 2.2],
  ["lombok", 2.2],
  ["yogyakarta", 2.2],
  ["guilin", 2.2],
  ["chengdu", 2.2],
  ["xian", 2.2],
  ["colombo", 2.2],
  ["jaipur", 2.4],
  ["langkawi", 2.15],
  ["tbilisi", 2.15],
  ["ishigaki", 2.1],
  ["hakone", 2.1],
  ["lijiang", 2.1],
  ["baku", 2.1],
  ["chiang-rai", 2.0],
  ["hiroshima", 2.0],
  ["kanazawa", 2.0],
  ["siargao", 2.0],
  ["baguio", 1.95],
  ["kuching", 1.9],
  ["labuan-bajo", 1.9],
  /* --------------------------------------------------------------- Europe */
  ["paris", 3.0],
  ["london", 3.0],
  ["rome", 3.0],
  ["barcelona", 3.0],
  ["amsterdam", 2.8],
  ["prague", 2.8],
  ["lisbon", 2.75],
  ["vienna", 2.7],
  ["milan", 2.7],
  ["venice", 2.7],
  ["madrid", 2.65],
  ["santorini", 2.65],
  ["athens", 2.6],
  ["interlaken", 2.6],
  ["berlin", 2.6],
  ["florence", 2.6],
  ["zurich", 2.55],
  ["munich", 2.55],
  ["nice", 2.5],
  ["dubrovnik", 2.5],
  ["edinburgh", 2.5],
  ["dublin", 2.5],
  ["copenhagen", 2.5],
  ["budapest", 2.5],
  ["reykjavik", 2.45],
  ["krakow", 2.4],
  ["brussels", 2.4],
  ["bruges", 2.4],
  ["porto", 2.4],
  ["seville", 2.4],
  ["salzburg", 2.4],
  ["positano", 2.4],
  ["naples", 2.4],
  ["malaga", 2.35],
  ["mallorca-palma", 2.35],
  ["tenerife", 2.35],
  ["zermatt", 2.35],
  ["split", 2.35],
  ["mykonos", 2.35],
  ["gran-canaria", 2.3],
  ["granada", 2.3],
  ["palermo", 2.3],
  ["crete-chania", 2.3],
  ["rhodes", 2.3],
  ["lyon", 2.3],
  ["marseille", 2.3],
  ["bordeaux", 2.3],
  ["stockholm", 2.3],
  ["moscow", 2.3],
  ["malta-valletta", 2.25],
  ["warsaw", 2.25],
  ["st-petersburg", 2.25],
  ["lanzarote", 2.25],
  ["madeira-funchal", 2.2],
  ["kotor", 2.2],
  ["bled", 2.2],
  ["san-sebastian", 2.2],
  ["valencia", 2.2],
  ["oslo", 2.2],
  ["cortina", 2.2],
  ["cagliari", 2.25],
  ["helsinki", 2.15],
  ["limassol", 2.15],
  ["paphos", 2.15],
  ["ljubljana", 2.15],
  ["tallinn", 2.1],
  ["gdansk", 2.1],
  ["bucharest", 2.1],
  ["belgrade", 2.1],
  ["zagreb", 2.1],
  ["cologne", 2.1],
  ["bergen", 2.1],
  ["tromso", 2.1],
  ["riga", 2.0],
  ["vilnius", 2.0],
  ["azores-ponta-delgada", 2.0],
  ["cesky-krumlov", 2.0],
  ["sarajevo", 1.9],
  ["gothenburg", 1.9],
  ["kyiv", 1.9],
  ["lviv", 1.8],
  /* ------------------------------------------------------------- Americas */
  ["new-york", 3.0],
  ["cancun", 2.9],
  ["las-vegas", 2.85],
  ["miami", 2.85],
  ["los-angeles", 2.85],
  ["san-francisco", 2.75],
  ["orlando", 2.75],
  ["honolulu", 2.9],
  ["rio-de-janeiro", 2.8],
  ["mexico-city", 2.7],
  ["vancouver", 2.65],
  ["chicago", 2.6],
  ["toronto", 2.6],
  ["boston", 2.55],
  ["seattle", 2.55],
  ["washington-dc", 2.5],
  ["san-diego", 2.5],
  ["maui", 2.5],
  ["buenos-aires", 2.5],
  ["cusco", 2.5],
  ["lima", 2.4],
  ["cartagena", 2.4],
  ["medellin", 2.35],
  ["santiago", 2.35],
  ["punta-cana", 2.35],
  ["havana", 2.3],
  ["bogota", 2.3],
  ["los-cabos", 2.3],
  ["tulum", 2.3],
  ["montreal", 2.3],
  ["new-orleans", 2.3],
  ["banff", 2.25],
  ["nassau", 2.2],
  ["aruba-oranjestad", 2.2],
  ["san-juan", 2.15],
  ["quebec-city", 2.1],
  ["oaxaca", 2.05],
  ["curacao-willemstad", 2.0],
  ["st-lucia", 2.0],
  ["barbados-bridgetown", 2.0],
  ["montego-bay", 2.0],
  ["denver", 2.0],
  ["galapagos", 2.0],
  ["iguazu-falls", 2.0],
  ["antigua-guatemala", 1.95],
  ["guanajuato", 1.9],
  ["sao-paulo", 1.9],
  ["quito", 1.85],
  ["san-pedro-belize", 1.85],
  ["kauai", 1.85],
  ["austin", 1.8],
  ["sedona", 1.75],
  ["jackson-hole", 1.7],
  ["el-calafate", 1.7],
  ["ushuaia", 1.65],
  ["salvador", 1.6],
  ["florianopolis", 1.6],
  /* -------------------------------------------------------------- Oceania */
  ["sydney", 2.9],
  ["guam", 2.85],
  ["melbourne", 2.6],
  ["auckland", 2.55],
  ["queenstown", 2.5],
  ["bora-bora", 2.45],
  ["saipan", 2.4],
  ["cairns", 2.35],
  ["gold-coast", 2.35],
  ["nadi-fiji", 2.3],
  ["brisbane", 2.25],
  ["uluru", 2.2],
  ["christchurch", 2.2],
  ["palau-koror", 2.15],
  ["papeete", 2.1],
  ["wellington", 2.1],
  ["perth", 2.05],
  ["rotorua", 2.0],
  ["noumea", 1.95],
  ["hobart", 1.9],
  ["apia-samoa", 1.8],
  ["adelaide", 1.7],
  ["byron-bay", 1.7],
  /* --------------------------------------------------------------- Africa */
  ["cape-town", 2.8],
  ["marrakech", 2.6],
  ["cairo", 2.5],
  ["zanzibar-stone-town", 2.2],
  ["luxor", 2.2],
  ["nairobi", 2.1],
  ["serengeti", 2.1],
  ["hurghada", 2.0],
  ["mauritius-port-louis", 2.0],
  ["seychelles-victoria", 1.95],
  ["victoria-falls", 1.9],
  ["essaouira", 1.8],
  ["kigali", 1.6],
];

const FAME = new Map<string, number>();
const PRIORITY = new Map<string, number>();
for (const [slug, fame] of POPULAR) {
  if (FAME.has(slug)) continue;
  FAME.set(slug, fame);
  PRIORITY.set(slug, PRIORITY.size);
}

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

/** fame leads; the month's season index only nudges it, by at most half a fame step */
function demandBonus(months: number[] | null, month: number): number {
  if (!months) return 0;
  const index = months[month];
  return Math.max(-0.15, Math.min(0.15, (index - 100) / 60));
}

export type Entry = { city: City; score: number; order: number };

/** the pool's booking weight for one slug — 0 for a city outside the curated pool */
export function fameOf(slug: string): number {
  return FAME.get(slug) ?? 0;
}

/**
 * The curated leisure pool, fame-first, outbound only (a reader departs from Korea).
 * Exported because the home timing feed and the reverse-destination board both draw
 * from the same shortlist the popular board does — one definition, three screens.
 *
 * `minFame` narrows the pool to the fame tiers at or above the cut. The full pool is
 * 233 of the 239 cities (POPULAR lists every city outside Korea — everything from a 3.0
 * global icon down to a 1.6 secondary stop), which is fine for the boards that sort by
 * fame but is no shortlist for a screen that ranks by weather alone (the holiday card).
 * A caller that needs "the places people actually book" passes the tier cut:
 * 3.0 global icon · 2.7 well-known holiday name · 2.3 recognised name · 1.9 secondary.
 */
export function popularPool(minFame = 0): Entry[] {
  const out: Entry[] = [];
  for (const city of CITIES) {
    const fame = FAME.get(city.slug);
    if (fame === undefined || fame <= 0) continue;
    if (fame < minFame) continue;
    if (city.cc === "KR") continue; // the reader departs from here; keep the board outbound
    out.push({ city, score: fame, order: PRIORITY.get(city.slug) ?? 999 });
  }
  return out;
}

function poolFor(regions: string[] | null): Entry[] {
  const all = popularPool();
  return regions ? all.filter((e) => regions.includes(e.city.region)) : all;
}

export function regionBoard(lang: Lang, month: number): BoardTab[] {
  const pools = TABS.map((tab) => poolFor(tab.regions));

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
