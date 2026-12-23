"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { trackGaEvent } from "@/lib/ga";
import {
  fallbackHolidayChips,
  holidayChipsFromFile,
  holidayChipsSignature,
  pickHolidayCities,
  ptoBreakList,
  pureHolidayBreaks,
  type HolidayBreak,
  type HolidayChip,
  type HolidayPick,
  type HolidayTable,
} from "@/lib/holiday-picks";
import { HOLIDAY_FILE_MISSING } from "@/lib/holidays";
import type { HomeCopy } from "@/lib/home-copy";
import type { CityIndexEntry } from "@/lib/home-types";
import { placeOf } from "@/lib/labels";
import { heatIndexC, tempValue } from "@/lib/origin";
import { monthName } from "@/lib/timing-words";
import type { Lang, Series } from "@/lib/types";
import {
  pickVacationCities,
  pickVacationWarnings,
  VACATION_TIERS,
  type VacationPick,
  type VacationTable,
  type VacationTier,
  type VacationWarning,
} from "@/lib/vacation-picks";
import { ArrowRight } from "./ArrowRight";
import { CountryFlag } from "./CountryFlag";
import { SectionDivider } from "./SectionDivider";
import { Sheet } from "./Sheet";
import { useUnit } from "./UnitProvider";
import { useHolidayFile } from "./useHolidays";

/**
 * 세 개의 독립 섹션 (standalone sections, 2026-12-23): the home's three answers to
 * "when should I go?" laid out as three Toss-securities style feed blocks instead of
 * one tabbed card. There is no tab bar and no `언제 가세요?` heading any more:
 *
 *   1. 다가오는 연휴 (`data-section="holiday"`) — every pure days off break (연차 0일) in
 *      the next 12 months, in calendar order, as one accordion (2026-12-23 holiday
 *      ranking-bar design). The old chip row (크리스마스 · 새해 · 설 연휴 · 전체) and its
 *      year sheet are gone: the whole list is already on screen, so the chips only said
 *      it twice. The first break is open on entry and the rest are closed; a tap toggles
 *      a row (one open at a time). A closed row reads `크리스마스` / `12/25–27 · 3일` on
 *      the left and the week's no.1 `1위 🇹🇭 푸켓` with a chevron on the right. An open
 *      break shows its top five cities as a ranked horizontal bar chart:
 *      rank · flag · city (bold) · country / score (bold) · `비 X.X일 · 낮 Y°`, then a
 *      6 px rounded bar whose length is the city's 0–100 weather score (`HolidayPick.score`,
 *      the weekly `clear_score` comfort value the monthly section already calls 쾌적도):
 *      track #F2F4F6, rank 1 gold #F59E0B, ranks 2–5 slate #CBD5E1, width `${score}%`.
 *      The five are re-ranked by that score (highest first, so the bars always descend).
 *      A row opens `/city/{slug}?w={week}&from={departure}`. The departure is not chosen
 *      here: v5 (2026-12-23) removed the `서울 출발 ⌄` button beside this heading; the only
 *      departure picker on the page is the hero sentence card at the top.
 *   2. 연차로 만드는 황금연휴 (`data-section="pto"`) — one line of leave-budget chips
 *      (`1일 · 4일+` · `2일 · 6일+` · `3일 · 8일+`) and every golden break that budget
 *      buys as a toss-securities style flat accordion list — closed on entry. Each
 *      row: bold `추석 · 6일 휴가`, grey `9/13 하루 쓰면 · 9/11(토)~9/16(목)`, right `6일 ⌄`.
 *      Tapping a row opens its week's recommended cities beneath it (5 rows mobile /
 *      3×2 tiles PC, `더 보기` → 12); only one row is open at a time.
 *   3. 몇 월에 떠나세요? (`data-section="month"`) — one sentence-shaped selector
 *      `[1월 ⌄] 에 [3~4일 ⌄] 떠난다면` / `[Jan ⌄] for [3–4 days ⌄]` whose two gold pills
 *      open bottom sheets (a 4×3 month grid / three large trip-length rows), then a
 *      side-by-side contrast of the chosen month in one shared Toss-securities list row
 *      style: left `✓ 지금 가기 좋아요` (the 3 clearest picks, 6 after the small `더 보기`
 *      link in the heading line) and right `⚠ 이 달은 비가 잦아요` (up to three
 *      rainy-season traps with `대신 M월 →`), two columns on PC (md: grid-cols-2 gap-6)
 *      and stacked tight on mobile. A month with no trap says so in one line.
 *
 * Section 2 keeps the 5/6 + `더 보기` pattern: each section is its own white block
 * separated by the 10 px #F2F4F6 SectionDivider, and
 *    · mobile (360 px) — the first 5 rows;
 *    · PC (sm: 1280) — the first 6 tiles in a 3×2 grid, no gaps;
 *    · `더 보기` — a full-width border-t text button (same tone as `1년 날씨 타이밍`'s
 *      footer button) that expands the section to 12 picks and toggles back to `접기`.
 * The sixth row is hidden on mobile with `hidden sm:block` and picks 7–12 are hidden
 * until expanded, so the default view is 5 (mobile) / 6 (PC) without measuring JS.
 * Section 1 no longer uses that pattern: every break is a row and an open break always
 * shows exactly its top five bars (HOLIDAY_RANKING_SIZE).
 *
 * Every section re-ranks in place from the tables the page carries: the holiday table
 * now keeps HOLIDAY_TOP 10 per region and the monthly table VACATION_TOP 10, so
 * `pickHolidayCities(..., limit 12)` / `pickVacationCities(..., limit 12)` can fill the
 * expanded list (3–4 day breaks stay short-haul; 5+ days keeps two near : one
 * long-haul — 8 + 4 at 12). The departure city is never recommended (the Korean home
 * also leaves out Korean cities), and the same 5°C–35.5°C guard applies.
 */

/** how many cities the holiday / PTO lists hold at the most (default 5/6 + `더 보기`) */
const SECTION_LIMIT = 12;
/** 다가오는 연휴의 가로 막대 순위 — 고정 5위 (2026-12-23 holiday ranking-bar design) */
const HOLIDAY_RANKING_SIZE = 5;
/** the monthly section's picks: 3 shown (three list rows), 6 after the heading's `더 보기` link */
const MONTH_PICKS = 3;
const MONTH_LIMIT = 6;

export function HolidayCard({
  lang,
  copy,
  base,
  from,
  mounted,
  cityIndex,
  initialChips,
  initialAllChips,
  table,
  initialOrigin,
  vacationTable,
  month,
  originName,
}: {
  lang: Lang;
  copy: HomeCopy;
  base: string;
  from: string;
  mounted: boolean;
  cityIndex: CityIndexEntry[];
  /** the nearest breaks — the first render of the chip row */
  initialChips: HolidayChip[];
  /** every break in the next 12 months — the `전체` sheet (defaults to initialChips) */
  initialAllChips?: HolidayChip[];
  table: HolidayTable;
  initialOrigin: { slug: string; series: Series };
  /** month × region → the clearest cities (월별 section) */
  vacationTable: VacationTable;
  /** next month in Korea, 0–11 — where the month grid opens */
  month: number;
  /** the chosen departure city's name, printed in the `…보다 비 덜 오고` delta line */
  originName: string;
}) {
  const { unit } = useUnit();
  const [allChips, setAllChips] = useState<HolidayChip[]>(
    initialAllChips && initialAllChips.length ? initialAllChips : initialChips
  );
  // section 1 — 다가오는 연휴 (time-ordered accordion: the first pure break opens on entry)
  const [openHolidayKey, setOpenHolidayKey] = useState<string>(() => {
    const first = initialChips.find((c) => !(c.options ?? []).length || (c.options ?? []).some((o) => o.leaveDays === 0));
    return first?.key ?? initialChips[0]?.key ?? "";
  });
  // section 2 — 연차로 만드는 황금연휴 (flat accordion: every golden break, the tapped one opens)
  const [ptoDays, setPtoDays] = useState<1 | 2 | 3>(1);
  const [openPtoKey, setOpenPtoKey] = useState<string>("");
  const [expPto, setExpPto] = useState(false);
  // section 3 — 월별 날씨 좋은 곳
  const [lenTier, setLenTier] = useState<VacationTier>("short");
  const [lenMonth, setLenMonth] = useState<number>(month);
  const [expVac, setExpVac] = useState(false);
  // the one-line sentence's two bottom sheets: month grid and trip length
  const [monthSheetOpen, setMonthSheetOpen] = useState(false);
  const [tierSheetOpen, setTierSheetOpen] = useState(false);
  const activeTier = copy.vacationTiers.find((x) => x.id === lenTier) ?? copy.vacationTiers[0];

  const [seriesBySlug, setSeriesBySlug] = useState<Record<string, Series>>({
    [initialOrigin.slug]: initialOrigin.series,
  });
  // the page carries only its first weeks; any other week asks /api/holiday-picks once
  const [fullTable, setFullTable] = useState<HolidayTable | null>(null);
  const askedTable = useRef(false);
  const activeTable = fullTable ?? table;

  const bySlug = useMemo(() => new Map(cityIndex.map((c) => [c.slug, c])), [cityIndex]);
  const originCity = bySlug.get(from);
  const originRegion = originCity?.region ?? "";
  const originCc = originCity?.cc ?? null;

  // English chips follow the departure country's public holidays (Korean ones are fixed)
  const holidayFile = useHolidayFile(lang === "en" && originCc ? originCc : null);
  useEffect(() => {
    if (lang !== "en" || !originCc) return;
    const next = HOLIDAY_FILE_MISSING.has(originCc)
      ? fallbackHolidayChips("en")
      : holidayFile && holidayFile.code === originCc
        ? holidayChipsFromFile(holidayFile, "en", new Date())
        : null;
    if (!next || !next.length) return;
    setAllChips((prev) => (holidayChipsSignature(prev) === holidayChipsSignature(next) ? prev : next));
  }, [lang, originCc, holidayFile]);

  // another departure's 52-week series — fetched once per slug, /api/series is CDN-cached
  useEffect(() => {
    if (seriesBySlug[from]) return;
    let live = true;
    fetch(`/api/series/${from}`)
      .then((r) => (r.ok ? (r.json() as Promise<{ slug: string; series: Series }>) : null))
      .then((d) => {
        if (!live || !d?.series) return;
        setSeriesBySlug((prev) => (prev[from] ? prev : { ...prev, [from]: d.series }));
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [from, seriesBySlug]);

  /** section 1: every pure (0-leave) break in the next 12 months, in calendar order */
  const pureBreaks = useMemo(() => pureHolidayBreaks(allChips, lang), [allChips, lang]);

  // another departure country's holiday file can replace the list — never leave the
  // open key pointing at a break that is no longer there (an empty key = all closed)
  useEffect(() => {
    if (!pureBreaks.length) return;
    if (openHolidayKey && !pureBreaks.some((b) => b.key === openHolidayKey)) setOpenHolidayKey(pureBreaks[0].key);
  }, [pureBreaks, openHolidayKey]);

  /** section 2: every golden break the chosen leave budget buys, in calendar order */
  const ptoList = useMemo(() => ptoBreakList(allChips, ptoDays, lang), [allChips, ptoDays, lang]);
  const openPto = ptoList.find((b) => b.key === openPtoKey) ?? null;

  /** section 3: the clearest places for the chosen month and trip length (3 shown, 6 after `더 보기`) */
  const vacPicks = useMemo(
    () => pickVacationCities(vacationTable, lenMonth, lenTier, cityIndex, lang, from, originRegion, MONTH_LIMIT),
    [vacationTable, lenMonth, lenTier, cityIndex, lang, from, originRegion]
  );
  /** section 3: the month's rainy-season traps in the same reach, never a city already picked */
  const vacWarnings = useMemo(
    () =>
      pickVacationWarnings(
        vacationTable,
        lenMonth,
        lenTier,
        cityIndex,
        lang,
        from,
        originRegion,
        new Set(vacPicks.map((p) => p.idx))
      ),
    [vacationTable, lenMonth, lenTier, cityIndex, lang, from, originRegion, vacPicks]
  );

  // every pure break's week (the accordion's 1위 previews) plus the open golden break
  const ptoWeek = openPto?.chip.week ?? 0;
  const missingWeek =
    [...pureBreaks.map((b) => b.chip.week), ptoWeek].find((w) => w > 0 && !activeTable[w]) ?? 0;

  useEffect(() => {
    if (!missingWeek || askedTable.current) return;
    askedTable.current = true;
    let live = true;
    fetch(`/api/holiday-picks?lang=${lang}`)
      .then((r) => (r.ok ? (r.json() as Promise<{ table: HolidayTable }>) : null))
      .then((d) => {
        if (live && d?.table) setFullTable(d.table);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [missingWeek, activeTable, lang]);

  /**
   * section 1: each pure break's top five places by weather score.
   *
   * The week's picks come from the same picker as before (fewest rainy days → least
   * rain → comfort, short-haul only inside a 3–4 day break); here the shortlist is
   * re-ranked by the real 0–100 score it carries (`HolidayPick.score` = the weekly
   * `clear_score`: 100 × (0.60 dryness + 0.27 temperature comfort + 0.13 humidity
   * comfort)), so rank 1 is always the highest number and the bars descend. Ties keep
   * the clearer week first. Eight candidates per break feed the top five.
   */
  const pureRanked = useMemo(() => {
    const out: Record<string, HolidayPick[]> = {};
    if (!originCity) return out;
    for (const b of pureBreaks) {
      const w = b.chip.week;
      if (!w || !activeTable[w]) continue;
      const picks = pickHolidayCities(activeTable, w, cityIndex, lang, from, originRegion, b.option?.days, SECTION_LIMIT);
      picks.sort((a, z) => z.score - a.score || a.rain - z.rain || a.mm - z.mm || a.idx - z.idx);
      out[b.key] = picks.slice(0, HOLIDAY_RANKING_SIZE);
    }
    return out;
  }, [pureBreaks, activeTable, cityIndex, lang, from, originRegion, originCity]);

  const toggleHoliday = (b: HolidayBreak) => {
    const willOpen = openHolidayKey !== b.key;
    setOpenHolidayKey(willOpen ? b.key : "");
    if (willOpen) {
      trackGaEvent("holiday_chip_click", { holiday: b.chip.key, week: b.chip.week, days: b.days, lang });
    }
  };

  const ptoPicks = useMemo(
    () =>
      ptoWeek && originCity && openPto && activeTable[ptoWeek]
        ? pickHolidayCities(
            activeTable,
            ptoWeek,
            cityIndex,
            lang,
            from,
            originRegion,
            openPto.option?.days,
            SECTION_LIMIT
          )
        : [],
    [ptoWeek, openPto, activeTable, cityIndex, lang, from, originRegion, originCity]
  );
  const originSeries = seriesBySlug[from] ?? null;

  const togglePto = (b: HolidayBreak) => {
    const willOpen = openPtoKey !== b.key;
    setOpenPtoKey(willOpen ? b.key : "");
    setExpPto(false);
    if (willOpen) {
      trackGaEvent("pto_break_click", {
        pto: ptoDays,
        break: b.chip.key,
        week: b.chip.week,
        days: b.days,
        leave_days: b.leaveDays,
        lang,
      });
    }
  };

  return (
    <>
      {/* ------------------------------------------------ 1. 다가오는 연휴 */}
      <section
        aria-labelledby="holiday-picks"
        data-section="holiday"
        className="mt-[18px] w-full text-left"
      >
        {/* No departure button here any more (v5, 2026-12-23): the departure is chosen
            only in the hero sentence card at the top of the page, and every section
            re-ranks from the same `from`. */}
        <h2
          id="holiday-picks"
          className="m-0 min-w-0 text-t18 font-extrabold leading-[1.3] text-[#0F1728] [word-break:keep-all]"
        >
          {copy.sectionHolidayTitle}
        </h2>
        <p className="m-0 mt-[4px] text-[13px] font-semibold leading-[1.45] text-[#64748B] [word-break:keep-all]">
          {copy.sectionHolidaySub}
        </p>

        {/* 시간순 전체 연휴 아코디언 (2026-12-23): every pure break in the next 12 months, nearest
            first. The first is open on entry and the others are closed; a tap toggles a row. */}
        <ul aria-label={copy.holidayListAria} data-holiday-list className="m-0 mt-[8px] list-none p-0">
          {pureBreaks.map((b) => {
            const open = b.key === openHolidayKey;
            const panelId = `holiday-panel-${b.chip.key}`;
            const ranked = pureRanked[b.key] ?? [];
            const top = ranked[0];
            const topCity = top ? cityIndex[top.idx] : undefined;
            const title = lang === "ko" ? b.chip.label : b.breakName;
            return (
              <li
                key={b.key}
                data-holiday-break={b.chip.key}
                data-holiday-week={b.chip.week}
                data-days={b.days}
                data-open={open ? "true" : "false"}
                className="border-b border-[#F2F4F6] last:border-b-0"
              >
                <button
                  type="button"
                  data-holiday-row={b.chip.key}
                  aria-expanded={open}
                  aria-controls={panelId}
                  title={b.detail}
                  onClick={() => toggleHoliday(b)}
                  className="flex w-full items-center justify-between gap-[8px] py-[11px] text-left transition-colors active:bg-[#F2F4F6]"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-t14 font-extrabold leading-[1.3] text-[#0F1728]">
                      {title}
                    </span>
                    <span className="mt-[2px] block truncate text-t12 font-semibold leading-[1.35] text-[#64748B] tnum">
                      {copy.holidayRowMeta(b.option?.span ?? b.chip.weekText, b.days)}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-[5px]">
                    {topCity ? (
                      <span data-holiday-top={top.slug} className="flex items-center gap-[4px]">
                        <span className="whitespace-nowrap text-t12 font-bold leading-none text-[#64748B]">
                          {copy.holidayTopRank}
                        </span>
                        <CountryFlag cc={topCity.cc} className="shrink-0 text-[13px] leading-none" />
                        <span className="max-w-[104px] truncate text-[13px] font-extrabold leading-none text-[#0F1728]">
                          {placeOf(topCity, lang).name}
                        </span>
                      </span>
                    ) : null}
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      aria-hidden="true"
                      className={`shrink-0 text-[#64748B] transition-transform ${open ? "rotate-180" : ""}`}
                    >
                      <path d="M5.5 9.5 12 16l6.5-6.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </button>

                {open ? (
                  <div id={panelId} data-holiday-panel={b.chip.key} className="accordion-panel pb-[6px]">
                    {ranked.length ? (
                      <ol
                        aria-label={copy.holidayBarsAria(title)}
                        data-holiday-bars={b.chip.key}
                        className="m-0 list-none p-0"
                      >
                        {ranked.map((p, i) => {
                          const c = cityIndex[p.idx];
                          if (!c) return null;
                          const { name, country } = placeOf(c, lang);
                          const href = mounted
                            ? `${base}/city/${p.slug}?w=${b.chip.week}${from ? `&from=${from}` : ""}`
                            : `${base}/city/${p.slug}`;
                          const first = i === 0;
                          const score = Math.max(0, Math.min(100, p.score));
                          return (
                            <li
                              key={p.slug}
                              data-slug={p.slug}
                              data-rank={i + 1}
                              data-score={p.score}
                              className="border-b border-[#F2F4F6] last:border-b-0"
                            >
                              <Link
                                href={href}
                                onClick={() =>
                                  trackGaEvent("holiday_city_click", {
                                    city_slug: p.slug,
                                    week: b.chip.week,
                                    holiday: b.chip.key,
                                    option: b.option?.key,
                                    days: b.days,
                                    rank: i + 1,
                                    score: p.score,
                                    mode: "holiday",
                                    from,
                                    segment: p.segment,
                                    lang,
                                  })
                                }
                                className="block rounded-control px-[2px] py-[9px] no-underline transition-colors hover:bg-[#F7F8FA] active:bg-[#F2F4F6]"
                              >
                                <span className="flex items-center gap-[8px]">
                                  <span
                                    className={`w-[12px] shrink-0 text-center text-t14 leading-none tnum ${
                                      first ? "font-extrabold text-[#0F1728]" : "font-bold text-[#64748B]"
                                    }`}
                                  >
                                    {i + 1}
                                  </span>
                                  <CountryFlag cc={c.cc} className="shrink-0 text-t18 leading-none" />
                                  <span className="flex min-w-0 flex-1 items-baseline gap-[5px]">
                                    <span className="truncate text-t14 font-extrabold leading-[1.25] text-[#0F1728]">
                                      {name}
                                    </span>
                                    {country ? (
                                      <span className="truncate text-t12 font-semibold leading-[1.2] text-[#64748B]">
                                        {country}
                                      </span>
                                    ) : null}
                                  </span>
                                  <span className="flex shrink-0 flex-col items-end">
                                    <span
                                      title={copy.holidayScoreTitle(p.score)}
                                      className="whitespace-nowrap text-t14 font-extrabold leading-none text-[#0F1728] tnum"
                                    >
                                      {copy.holidayScore(p.score)}
                                    </span>
                                    <span className="mt-[3px] whitespace-nowrap text-t12 font-semibold leading-none text-[#64748B] tnum">
                                      {copy.holidayRain(p.rain)} · {copy.holidayHigh(tempValue(p.tmax, unit))}
                                    </span>
                                  </span>
                                </span>
                                <span
                                  data-holiday-bar
                                  role="img"
                                  aria-label={copy.holidayScoreTitle(p.score)}
                                  className="mt-[8px] block h-[6px] w-full overflow-hidden rounded-full bg-[#F2F4F6]"
                                >
                                  <span
                                    className="block h-full rounded-full"
                                    style={{ width: `${score}%`, backgroundColor: first ? "#F59E0B" : "#CBD5E1" }}
                                  />
                                </span>
                              </Link>
                            </li>
                          );
                        })}
                      </ol>
                    ) : (
                      <div aria-hidden="true">
                        {[0, 1, 2, 3, 4].map((i) => (
                          <div key={i} data-skeleton className="h-[58px] border-b border-[#F2F4F6] last:border-b-0" />
                        ))}
                      </div>
                    )}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>

      <SectionDivider className="mt-[18px]" />

      {/* ------------------------------------------------ 2. 연차로 만드는 황금연휴 */}
      <section aria-labelledby="holiday-pto-title" data-section="pto" className="pt-[18px] text-left">
        <h2
          id="holiday-pto-title"
          className="m-0 text-t18 font-extrabold leading-[1.3] text-[#0F1728] [word-break:keep-all]"
        >
          {copy.sectionPtoTitle}
        </h2>
        <p className="m-0 mt-[4px] text-[13px] font-semibold leading-[1.45] text-[#64748B] [word-break:keep-all]">
          {copy.sectionPtoSub}
        </p>

        {/* one line at 360 px: 1일 · 4일+ / 2일 · 6일+ / 3일 · 8일+ */}
        <div role="group" aria-label={copy.ptoChoose} className="mt-[7px] flex items-center gap-[4px]">
          {([1, 2, 3] as const).map((n) => {
            const on = ptoDays === n;
            return (
              <button
                key={n}
                type="button"
                data-pto={n}
                aria-pressed={on}
                onClick={() => {
                  setPtoDays(n);
                  setOpenPtoKey("");
                  setExpPto(false);
                  trackGaEvent("pto_chip_click", { pto: n, lang });
                }}
                className={`relative inline-flex h-[36px] shrink-0 items-center justify-center whitespace-nowrap rounded-chip border px-[10px] text-t12 leading-none transition-colors tnum after:absolute after:inset-x-0 after:inset-y-[-2px] after:content-[''] ${
                  on
                    ? "border-[#FDE68A] bg-[#FFFBEB] font-extrabold text-[#B45309]"
                    : "border-transparent bg-[#F2F4F6] font-bold text-[#475569] hover:text-[#0F1728]"
                }`}
              >
                <span className="whitespace-nowrap">{copy.ptoOptions[n - 1]}</span>
              </button>
            );
          })}
        </div>

        {ptoList.length ? (
          <ul aria-label={copy.ptoBreakAria} data-pto-list className="m-0 mt-[4px] list-none p-0">
            {ptoList.map((b) => {
              const open = b.key === openPto?.key;
              const panelId = `pto-panel-${b.chip.key}`;
              return (
                <li
                  key={b.key}
                  data-pto-break={b.chip.key}
                  data-leave-days={b.leaveDays}
                  data-days={b.days}
                  data-week={b.chip.week}
                  data-open={open ? "true" : "false"}
                  className="border-b border-[#F2F4F6] last:border-b-0"
                >
                  <button
                    type="button"
                    data-pto-row={b.key}
                    aria-expanded={open}
                    aria-controls={panelId}
                    title={b.option?.detail ?? b.detail}
                    onClick={() => togglePto(b)}
                    className="flex w-full items-center justify-between gap-[8px] py-[11px] text-left transition-colors active:bg-[#F2F4F6]"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-t14 font-extrabold leading-[1.3] text-[#0F1728]">
                        {copy.ptoRowTitle(b.breakName, b.days)}
                      </span>
                      <span className="mt-[3px] block truncate text-t12 font-semibold leading-[1.35] text-[#475569] tnum">
                        {b.detail}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-[3px]">
                      <span className="whitespace-nowrap text-t14 font-extrabold leading-none text-[#0F1728] tnum">
                        {copy.ptoRowDays(b.days)}
                      </span>
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                        className={`shrink-0 text-[#64748B] transition-transform ${open ? "rotate-180" : ""}`}
                      >
                        <path d="M5.5 9.5 12 16l6.5-6.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                  </button>

                  {open ? (
                    <div id={panelId} data-pto-panel={b.chip.key} className="accordion-panel pb-[8px]">
                      <PlaceList
                        picks={ptoPicks}
                        expanded={expPto}
                        week={ptoWeek}
                        cityIndex={cityIndex}
                        lang={lang}
                        unit={unit}
                        copy={copy}
                        base={base}
                        from={from}
                        mounted={mounted}
                        originSeries={originSeries}
                        originName={originName}
                        skeletons={ptoWeek > 0 && !activeTable[ptoWeek] ? 1 : 6}
                        track={(p) => ({
                          city_slug: p.slug,
                          week: b.chip.week,
                          holiday: b.chip.key,
                          option: b.option?.key,
                          days: b.days,
                          leave_days: b.leaveDays,
                          pto: ptoDays,
                          mode: "pto",
                          from,
                          segment: p.segment,
                          lang,
                        })}
                      />
                      {ptoPicks.length > 6 ? (
                        <MoreButton
                          section="pto"
                          open={expPto}
                          copy={copy}
                          onToggle={() => {
                            setExpPto((v) => !v);
                            trackGaEvent("section_more_click", { section: "pto", open: !expPto, lang });
                          }}
                        />
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p
            data-pto-empty
            className="m-0 mt-[10px] text-t12 font-semibold leading-[1.45] text-[#475569] [word-break:keep-all]"
          >
            {copy.ptoEmptyFor(ptoDays, ptoDays === 1 ? 4 : ptoDays === 2 ? 6 : 8)}
          </p>
        )}
      </section>

      <SectionDivider className="mt-[18px]" />

      {/* ------------------------------------------------ 3. 몇 월에 떠나세요? */}
      <section aria-labelledby="holiday-month-title" data-section="month" className="pt-[18px] text-left">
        <h2
          id="holiday-month-title"
          className="m-0 text-t18 font-extrabold leading-[1.3] text-[#0F1728] [word-break:keep-all]"
        >
          {copy.sectionMonthTitle}
        </h2>
        <p className="m-0 mt-[4px] text-[13px] font-semibold leading-[1.45] text-[#64748B] [word-break:keep-all]">
          {copy.sectionMonthSub}
        </p>

        {/* 한 줄 문장형 선택 — `[ 1월 ⌄ ] 에 [ 3~4일 ⌄ ] 떠난다면` · `[ Jan ⌄ ] for [ 3–4 days ⌄ ]`.
            Each chip is a gold-tint pill that opens its own bottom sheet (month grid /
            trip length), so the old 3 + 12 pill buttons collapse to one readable sentence. */}
        <div
          role="group"
          aria-label={copy.vacationChoose}
          data-month-sentence
          className="mt-[11px] flex flex-wrap items-center gap-x-[5px] gap-y-[6px]"
        >
          <button
            type="button"
            data-month-trigger
            aria-haspopup="dialog"
            aria-expanded={monthSheetOpen}
            title={copy.vacationChooseMonth}
            onClick={() => {
              setMonthSheetOpen(true);
              trackGaEvent("month_sheet_open", { month: lenMonth + 1, lang });
            }}
            className="inline-flex h-[40px] shrink-0 items-center justify-center gap-[2px] rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-[14px] text-t16 font-bold leading-none text-[#B45309] transition-colors hover:bg-[#FEF3C7] active:bg-[#FEF3C7]"
          >
            <span className="whitespace-nowrap tnum">{monthName(lenMonth, lang)}</span>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
              <path d="M5.5 9.5 12 16l6.5-6.5" stroke="#B45309" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <span className="text-t16 font-bold leading-none text-[#0F1728] [word-break:keep-all]">
            {copy.vacationSentenceAfterMonth}
          </span>
          <button
            type="button"
            data-duration-trigger
            aria-haspopup="dialog"
            aria-expanded={tierSheetOpen}
            title={activeTier.hint}
            onClick={() => {
              setTierSheetOpen(true);
              trackGaEvent("duration_sheet_open", { duration: lenTier, month: lenMonth + 1, lang });
            }}
            className="inline-flex h-[40px] shrink-0 items-center justify-center gap-[2px] rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-[14px] text-t16 font-bold leading-none text-[#B45309] transition-colors hover:bg-[#FEF3C7] active:bg-[#FEF3C7]"
          >
            <span className="whitespace-nowrap tnum">{activeTier.label}</span>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
              <path d="M5.5 9.5 12 16l6.5-6.5" stroke="#B45309" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          {copy.vacationSentenceTail ? (
            <span className="text-t16 font-bold leading-none text-[#0F1728] [word-break:keep-all]">
              {copy.vacationSentenceTail}
            </span>
          ) : null}
        </div>

        {/* 좌우 대조 (2026-12-23): one shared Toss-securities list style for both halves —
            left `✓ 지금 가기 좋아요` · right `⚠ 이 달은 비가 잦아요`. PC (md+) puts the two
            columns side by side (grid-cols-2 gap-6) so they are compared without scrolling;
            mobile stacks them tight, with `더 보기` moved into the left heading line so it
            never sits between the two groups. */}
        <div
          data-month-contrast
          className="mt-[12px] grid grid-cols-1 gap-y-[14px] md:grid-cols-2 md:gap-x-[24px] md:gap-y-0"
        >
          <div data-month-col="good">
            <div className="flex h-[18px] items-center justify-between gap-[8px]">
              <h3 className="m-0 flex items-center text-[13px] font-extrabold leading-none text-[#047857]">
                {copy.monthWarnGood}
              </h3>
              {vacPicks.length > MONTH_PICKS ? (
                <button
                  type="button"
                  data-more="month"
                  aria-expanded={expVac}
                  onClick={() => {
                    setExpVac((v) => !v);
                    trackGaEvent("section_more_click", { section: "month", open: !expVac, lang });
                  }}
                  className="inline-flex shrink-0 items-center gap-[2px] text-t12 font-bold leading-none text-[#475569] transition-colors hover:text-[#0F1728]"
                >
                  <span>{expVac ? copy.showLess : copy.showMore}</span>
                  <svg
                    width="9"
                    height="9"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                    className={`shrink-0 transition-transform ${expVac ? "rotate-180" : ""}`}
                  >
                    <path d="M5.5 9.5 12 16l6.5-6.5" stroke="#475569" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              ) : null}
            </div>
            <VacationList
              picks={vacPicks}
              expanded={expVac}
              cityIndex={cityIndex}
              lang={lang}
              unit={unit}
              copy={copy}
              base={base}
              from={from}
              mounted={mounted}
              ariaLabel={copy.monthWarnGood}
              onTrack={(p) =>
                trackGaEvent("vacation_city_click", {
                  city_slug: p.slug,
                  month: lenMonth + 1,
                  duration: lenTier,
                  week: p.week,
                  from,
                  lang,
                })
              }
            />
          </div>

          <div data-month-col="warn">
            <div className="flex h-[18px] items-center">
              <h3 className="m-0 flex items-center text-[13px] font-extrabold leading-none text-[#B45309]">
                {copy.monthWarnBad}
              </h3>
            </div>
            {vacWarnings.length > 0 ? (
              <VacationWarnings
                warnings={vacWarnings}
                cityIndex={cityIndex}
                lang={lang}
                copy={copy}
                base={base}
                from={from}
                mounted={mounted}
                onTrack={(w) =>
                  trackGaEvent("vacation_warn_click", {
                    city_slug: w.slug,
                    month: lenMonth + 1,
                    duration: lenTier,
                    best_month: w.bestMonth + 1,
                    week: w.bestWeek,
                    from,
                    lang,
                  })
                }
              />
            ) : (
              <p
                data-month-warn-empty
                className="m-0 mt-[4px] flex min-h-[54px] items-center border-b border-[#F2F4F6] text-t12 font-semibold leading-[1.4] text-[#64748B] [word-break:keep-all]"
              >
                {copy.monthWarnNone}
              </p>
            )}
          </div>
        </div>
      </section>

      <MonthSheet
        open={monthSheetOpen}
        onClose={() => setMonthSheetOpen(false)}
        copy={copy}
        lang={lang}
        month={lenMonth}
        onPick={(m) => {
          setLenMonth(m);
          setExpVac(false);
          setMonthSheetOpen(false);
          trackGaEvent("month_chip_click", { month: m + 1, lang });
        }}
      />

      <TierSheet
        open={tierSheetOpen}
        onClose={() => setTierSheetOpen(false)}
        copy={copy}
        tier={lenTier}
        onPick={(id) => {
          setLenTier(id);
          setExpVac(false);
          setTierSheetOpen(false);
          trackGaEvent("vacation_duration_click", { duration: id, month: lenMonth + 1, lang });
        }}
      />
    </>
  );
}

/**
 * `더 보기` / `접기` — the full-width footer toggle of one section, the same tone and
 * height as `1년 날씨 타이밍`'s footer button (`border-t border-[#F2F4F6] text-t14
 * font-bold text-[#475569]`, 46 px). Collapsed: 더 보기 + chevron down; expanded: 접기
 * + chevron up.
 */
function MoreButton({
  section,
  open,
  copy,
  onToggle,
}: {
  section: "holiday" | "pto" | "month";
  open: boolean;
  copy: HomeCopy;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      data-more={section}
      aria-expanded={open}
      onClick={onToggle}
      className="mt-[4px] flex h-[46px] w-full items-center justify-center gap-[3px] border-t border-[#F2F4F6] text-t14 font-bold text-[#475569] transition-colors hover:text-[#0F1728]"
    >
      <span>{open ? copy.showLess : copy.showMore}</span>
      <svg
        width="11"
        height="11"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
      >
        <path d="M5.5 9.5 12 16l6.5-6.5" stroke="#475569" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

/**
 * Item visibility of one section list: mobile shows the first 5 rows, PC (sm+) the
 * first 6 tiles (3×2), and `expanded` shows all picks (up to 12). The sixth item is
 * hidden below sm only, the rest hidden until expanded — pure CSS, no layout measuring.
 */
function itemClass(i: number, expanded: boolean, total: number): string {
  if (expanded) return "";
  if (i < 5) return "";
  if (i === 5) return total > 6 ? "hidden sm:block" : "";
  return "hidden";
}

/** the city rows of a holiday / PTO break — Toss two-column row, green 맑음 badge */
function PlaceList({
  picks,
  expanded,
  week,
  cityIndex,
  lang,
  unit,
  copy,
  base,
  from,
  mounted,
  originSeries,
  originName,
  track,
  skeletons = 6,
}: {
  picks: HolidayPick[];
  expanded: boolean;
  week: number;
  cityIndex: CityIndexEntry[];
  lang: Lang;
  unit: "c" | "f";
  copy: HomeCopy;
  base: string;
  from: string;
  mounted: boolean;
  originSeries: Series | null;
  originName: string;
  track: (p: HolidayPick) => Record<string, string | number | boolean | undefined>;
  /** placeholder rows while a week's table is not here yet (1 line for a late week fetch) */
  skeletons?: number;
}) {
  const skeletonRows = Array.from({ length: skeletons }, (_, i) => i);
  return (
    <ul className="m-0 mt-[2px] grid list-none grid-cols-1 divide-y divide-[#F2F4F6] p-0 sm:mt-[10px] sm:grid-cols-3 sm:gap-[8px] sm:divide-y-0">
      {picks.length === 0
        ? skeletonRows.map((i) => (
            <li
              key={i}
              aria-hidden="true"
              data-skeleton
              className={`h-[52px] border-b border-[#F2F4F6] sm:h-[98px] sm:rounded-control sm:border-b-0 sm:bg-[#F7F8FA] ${itemClass(i, expanded, 6)}`}
            />
          ))
        : null}
      {picks.map((p, i) => {
        const c = cityIndex[p.idx];
        const { name, country } = placeOf(c, lang);
        const ok = originSeries && week > 0 && originSeries.tmax[week - 1] !== undefined;
        const rainDelta = ok ? Math.round((p.rain - originSeries!.rain[week - 1]) * 10) / 10 : 0;
        const hiDeltaC = ok
          ? heatIndexC(p.tmax, p.rh) - heatIndexC(originSeries!.tmax[week - 1], originSeries!.rh[week - 1])
          : 0;
        const hiDelta = ok ? Math.round(unit === "f" ? hiDeltaC * 1.8 : hiDeltaC) : 0;
        const delta = ok ? copy.holidayDelta(originName, rainDelta, hiDelta) : "";
        const href = mounted ? `${base}/city/${p.slug}?w=${week}${from ? `&from=${from}` : ""}` : `${base}/city/${p.slug}`;
        return (
          <li key={p.slug} data-slug={p.slug} data-segment={p.segment} className={itemClass(i, expanded, picks.length)}>
            {/* 360px: the Toss two-column row. PC (sm+): one of three flat #F7F8FA tiles —
                rank + flag + city on top, then the numbers and the `서울보다` line beneath,
                so the row never stretches a name across 400px of white space. */}
            <Link
              href={href}
              onClick={() => trackGaEvent("holiday_city_click", track(p))}
              className="flex items-center gap-[8px] py-[9px] no-underline transition-colors active:bg-[#F2F4F6] sm:h-full sm:flex-col sm:items-stretch sm:gap-[8px] sm:rounded-control sm:bg-[#F7F8FA] sm:px-[12px] sm:py-[12px] sm:hover:bg-[#F2F4F6] sm:active:bg-[#F7F8FA]"
            >
              <span className="flex min-w-0 flex-1 items-center gap-[8px] sm:flex-none">
                <span className="w-[14px] shrink-0 text-center text-t14 font-extrabold leading-none text-[#0F1728] tnum">
                  {i + 1}
                </span>
                <span className="flex min-w-0 flex-1 items-center gap-[7px]">
                  <CountryFlag cc={c.cc} className="shrink-0 text-t18 leading-none" />
                  <span className="min-w-0">
                    <span className="block truncate text-t14 font-extrabold leading-[1.25] text-[#0F1728]">
                      {name}
                    </span>
                    {country ? (
                      <span className="mt-[1px] block truncate text-t12 font-semibold leading-[1.2] text-[#475569]">
                        {country}
                      </span>
                    ) : null}
                  </span>
                </span>
              </span>
              <span className="shrink-0 text-right sm:text-left">
                <span className="flex items-center justify-end gap-[5px] sm:justify-start">
                  <span className="whitespace-nowrap text-t12 font-extrabold leading-none text-[#0F1728] tnum">
                    {copy.holidayRain(p.rain)} · {copy.holidayHigh(tempValue(p.tmax, unit))}
                  </span>
                  <span className="whitespace-nowrap text-t12 font-bold leading-none text-[#027A48]">
                    {copy.holidaySunny}
                  </span>
                </span>
                {delta ? (
                  <span className="mt-[2px] block text-t12 font-semibold leading-[1.25] text-[#475569] tnum sm:mt-[5px] sm:whitespace-normal">
                    {delta}
                  </span>
                ) : null}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The monthly picks' visibility: 3 shown (three list rows), 6 after the small `더 보기`
 * link in the heading line — pure CSS, no layout measuring.
 */
function monthItemClass(i: number, expanded: boolean): string {
  if (expanded || i < MONTH_PICKS) return "";
  return "hidden";
}

/**
 * 月별 추천 rows — the shared Toss-securities list row of the `몇 월에 떠나세요?` contrast:
 * flag + city (bold) + country (light) on the left, the one key figure line
 * `비 X일 · 낮 Y°` on the right, a mint `맑음` badge and the comfort score as quiet
 * secondary text beneath. White background, thin #F2F4F6 divider, same 54 px rhythm as
 * the warning rows beside it.
 */
function VacationList({
  picks,
  expanded,
  cityIndex,
  lang,
  unit,
  copy,
  base,
  from,
  mounted,
  ariaLabel,
  onTrack,
}: {
  picks: VacationPick[];
  expanded: boolean;
  cityIndex: CityIndexEntry[];
  lang: Lang;
  unit: "c" | "f";
  copy: HomeCopy;
  base: string;
  from: string;
  mounted: boolean;
  ariaLabel: string;
  onTrack: (p: VacationPick) => void;
}) {
  const skeletons = [0, 1, 2];
  return (
    <ol aria-label={ariaLabel} className="m-0 mt-[4px] list-none p-0">
      {picks.length === 0
        ? skeletons.map((i) => (
            <li
              key={i}
              aria-hidden="true"
              className={`h-[54px] border-b border-[#F2F4F6] last:border-b-0 ${monthItemClass(i, expanded)}`}
            />
          ))
        : null}
      {picks.map((p, i) => {
        const c = cityIndex[p.idx];
        if (!c) return null;
        const { name, country } = placeOf(c, lang);
        const href = mounted ? `${base}/city/${p.slug}?w=${p.week}&from=${from}` : `${base}/city/${p.slug}`;
        return (
          <li
            key={p.slug}
            data-slug={p.slug}
            data-week={p.week}
            data-region={c.region}
            className={`border-b border-[#F2F4F6] last:border-b-0 ${monthItemClass(i, expanded)}`}
          >
            <Link
              href={href}
              onClick={() => onTrack(p)}
              className="flex min-h-[54px] items-center justify-between gap-[8px] py-[8px] no-underline transition-colors hover:bg-[#F7F8FA] active:bg-[#F2F4F6]"
            >
              <span className="flex min-w-0 flex-1 items-center gap-[8px]">
                <CountryFlag cc={c.cc} className="shrink-0 text-t18 leading-none" />
                <span className="min-w-0">
                  <span className="block truncate text-t14 font-extrabold leading-[1.25] text-[#0F1728]">
                    {name}
                  </span>
                  {country ? (
                    <span className="mt-[1px] block truncate text-t12 font-semibold leading-[1.2] text-[#64748B]">
                      {country}
                    </span>
                  ) : null}
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end text-right">
                <span className="whitespace-nowrap text-t14 font-extrabold leading-[1.25] text-[#0F1728] tnum">
                  {copy.holidayRain(p.rain)} · {copy.holidayHigh(tempValue(p.hi, unit))}
                </span>
                <span className="mt-[3px] flex h-[16px] items-center gap-[5px]">
                  <span className="inline-flex shrink-0 items-center rounded-full bg-[#ECFDF3] px-[6px] py-[2px] text-t12 font-bold leading-none text-[#027A48]">
                    {copy.holidaySunny}
                  </span>
                  <span className="whitespace-nowrap text-t12 font-semibold leading-none text-[#64748B] tnum">
                    {copy.vacationComfort(p.comfort)}
                  </span>
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * `⚠ 이 달은 비가 잦아요` — up to three rainy-season traps as plain white list rows in
 * the same rhythm as the picks beside them (no amber box any more): flag + city (bold) +
 * country (light) on the left, the key figure `비 4.3일` in #B45309 and the clearer-month
 * link `대신 9월 →` on the right. The row opens the city at its clearest week of the month
 * it recommends.
 */
function VacationWarnings({
  warnings,
  cityIndex,
  lang,
  copy,
  base,
  from,
  mounted,
  onTrack,
}: {
  warnings: VacationWarning[];
  cityIndex: CityIndexEntry[];
  lang: Lang;
  copy: HomeCopy;
  base: string;
  from: string;
  mounted: boolean;
  onTrack: (w: VacationWarning) => void;
}) {
  return (
    <ul aria-label={copy.monthWarnBad} data-month-warn className="m-0 mt-[4px] list-none p-0">
      {warnings.map((w) => {
        const c = cityIndex[w.idx];
        if (!c) return null;
        const { name, country } = placeOf(c, lang);
        const href = mounted
          ? `${base}/city/${w.slug}?w=${w.bestWeek}&from=${from}`
          : `${base}/city/${w.slug}`;
        return (
          <li
            key={w.slug}
            data-slug={w.slug}
            data-week={w.bestWeek}
            data-best-month={w.bestMonth + 1}
            className="border-b border-[#F2F4F6] last:border-b-0"
          >
            <Link
              href={href}
              onClick={() => onTrack(w)}
              className="flex min-h-[54px] items-center justify-between gap-[8px] py-[8px] no-underline transition-colors hover:bg-[#FFFBEB] active:bg-[#FEF3C7]"
            >
              <span className="flex min-w-0 flex-1 items-center gap-[8px]">
                <CountryFlag cc={c.cc} className="shrink-0 text-t18 leading-none" />
                <span className="min-w-0">
                  <span className="block truncate text-t14 font-extrabold leading-[1.25] text-[#0F1728]">
                    {name}
                  </span>
                  {country ? (
                    <span className="mt-[1px] block truncate text-t12 font-semibold leading-[1.2] text-[#64748B]">
                      {country}
                    </span>
                  ) : null}
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end text-right">
                <span className="whitespace-nowrap text-t14 font-extrabold leading-[1.25] text-[#B45309] tnum">
                  {copy.monthWarnDays(w.rain)}
                </span>
                <span className="mt-[3px] flex h-[16px] items-center whitespace-nowrap text-t12 font-bold leading-none text-[#B45309] tnum">
                  {copy.monthWarnAlt(monthName(w.bestMonth, lang))}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * `1월 ⌄` — the month bottom sheet behind the sentence's first chip.
 *
 * A clean 4×3 grid of the twelve months. A tap selects the month, closes the sheet,
 * and the sentence and both blocks below re-rank for that month at once.
 */
function MonthSheet({
  open,
  onClose,
  copy,
  lang,
  month,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  copy: HomeCopy;
  lang: Lang;
  month: number;
  onPick: (m: number) => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={copy.monthSheetTitle} subtitle={copy.monthSheetSub}>
      <div role="group" aria-label={copy.vacationChooseMonth} className="grid grid-cols-4 gap-[8px] pb-[2px]">
        {Array.from({ length: 12 }, (_, m) => {
          const on = m === month;
          return (
            <button
              key={m}
              type="button"
              data-month-option={m + 1}
              aria-pressed={on}
              onClick={() => onPick(m)}
              className={`inline-flex h-[48px] items-center justify-center rounded-control border text-t16 leading-none transition-colors tnum ${
                on
                  ? "border-[#FDE68A] bg-[#FFFBEB] font-extrabold text-[#B45309]"
                  : "border-transparent bg-[#F2F4F6] font-bold text-[#334155] hover:bg-[#E5E8EB] active:bg-[#E5E8EB]"
              }`}
            >
              {monthName(m, lang)}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}

/**
 * `3~4일 ⌄` — the trip-length bottom sheet behind the sentence's second chip.
 *
 * Three large selectable rows: `3~4일 (단거리 추천)` · `5~6일 (근·중거리)` ·
 * `7일+ (장거리 포함)` with the existing hint line. A tap selects, closes, and the
 * sentence and picks update immediately.
 */
function TierSheet({
  open,
  onClose,
  copy,
  tier,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  copy: HomeCopy;
  tier: VacationTier;
  onPick: (id: VacationTier) => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={copy.tierSheetTitle} subtitle={copy.tierSheetSub}>
      <ul aria-label={copy.vacationChooseLength} className="m-0 list-none p-0">
        {VACATION_TIERS.map((id) => {
          const t = copy.vacationTiers.find((x) => x.id === id) ?? copy.vacationTiers[0];
          const on = id === tier;
          return (
            <li key={id} className="border-b border-line-soft last:border-b-0">
              <button
                type="button"
                data-duration-option={id}
                aria-pressed={on}
                title={t.hint}
                onClick={() => onPick(id)}
                className={`flex w-full items-center justify-between gap-3 rounded-control px-[10px] py-[12px] text-left transition-colors ${
                  on ? "bg-[#FFFBEB]" : "hover:bg-[#F2F4F6] active:bg-[#F2F4F6]"
                }`}
              >
                <span className="min-w-0">
                  <span className="flex min-w-0 flex-wrap items-baseline gap-x-[4px]">
                    <span className="text-t16 font-extrabold leading-[1.3] text-[#0F1728]">
                      {t.label}
                    </span>
                    <span className={`text-t14 font-bold leading-[1.3] ${on ? "text-[#B45309]" : "text-[#64748B]"}`}>
                      ({t.desc})
                    </span>
                  </span>
                  <span className="mt-[2px] block text-t12 font-semibold leading-[1.35] text-[#475569]">
                    {t.hint}
                  </span>
                </span>
                {on ? (
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#B45309"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="shrink-0"
                  >
                    <path d="M4.6 12.4l4.6 4.6L19.4 6.8" />
                  </svg>
                ) : (
                  <ArrowRight size={12} className="shrink-0 text-[#475569]" />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
