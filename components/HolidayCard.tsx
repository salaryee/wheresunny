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
import { gradeOf } from "@/lib/comfort";
import { tempValue } from "@/lib/origin";
import { reasonHours } from "@/lib/reco";
import type { Lang } from "@/lib/types";
import { CountryFlag } from "./CountryFlag";
import { SectionDivider } from "./SectionDivider";
import { Sheet } from "./Sheet";
import { useUnit } from "./UnitProvider";
import { useHolidayFile } from "./useHolidays";

/**
 * 두 개의 독립 섹션 (standalone sections, 2026-12-24 v9): the home's answers below the
 * hero — 다가오는 연휴 and 연차로 만드는 황금연휴 — laid out as Toss-securities style feed
 * blocks separated by the 10 px #F2F4F6 SectionDivider. There is no tab bar and no
 * `언제 가세요?` heading any more. v9 (2026-12-24) removed the third block,
 * `몇 월에 떠나세요?` (`data-section="month"`): the hero's one-line month chip row now
 * owns the month (components/MonthChips + MonthContrast expand right under the chips),
 * so the same question is no longer asked twice.
 *
 *   1. 다가오는 연휴 (`data-section="holiday"`) — every pure days off break (연차 0일) in
 *      the next 12 months, in calendar order, as one accordion (2026-12-23 holiday
 *      ranking-bar design). v6 (2026-12-23): only the NEAREST THREE are listed by
 *      default (KO: 크리스마스·새해·설 연휴 / EN: Christmas·New Year's·MLK Day) — the
 *      screen is cut almost in half — and a full-width `나머지 연휴 7개 보기 ⌄` button
 *      under the list toggles the remaining seven (`접기` to fold back). The old chip
 *      row (크리스마스 · 새해 · 설 연휴 · 전체) and its
 *      year sheet are gone: the whole list is already on screen, so the chips only said
 *      it twice. The first break is open on entry and the rest are closed; a tap toggles
 *      a row (one open at a time). A closed row reads `크리스마스` / `12/25–27 · 3일` on
 *      the left and the week's no.1 `1위 🇹🇭 푸켓` with a chevron on the right. An open
 *      break shows its top five places as value-first rows (2026-12-24 value redesign):
 *      rank (1 amber, 2–5 light grey) · flag · city (bold) · country, with the left
 *      sub-line the same one-rule fact for every row — `비행 5.7시간 · 도시 · 31°`
 *      (`5.7h flight · City · 31°`; 휴양/Beach when lib/city-style.ts says resort). On
 *      the right the conclusion: bold `비 0.2일` (`0.2d rain`, 15 px extrabold #0F1728)
 *      over a 12 px inline SVG mini weather icon + one word (`아주 맑음` · `대체로 맑음`
 *      · `맑다 흐렸다` · `비 잦음`, lib/comfort.ts gradeOf; no OS emoji). The hidden score
 *      (`종합 N점`) and the score-proportional bar are gone. The heading's subtitle is
 *      `비 걱정 없이 떠날 곳만 골랐어요.` and a small `기준 ⓘ` (`Ranking ⓘ`) button at
 *      the heading's right end opens a thin bottom sheet with the three axes (날씨 60%
 *      · 인기 25% · 거리 15%).
 *      A row opens `/city/{slug}?w={week}&from={departure}`. The departure is not chosen
 *      here: v5 (2026-12-23) removed the `서울 출발 ⌄` button beside this heading; the only
 *      departure picker on the page is the hero sentence card at the top.
 *   2. 연차로 만드는 황금연휴 (`data-section="pto"`) — one line of leave-budget chips
 *      (v7: `연차 1일 → 4일+` · `연차 2일 → 6일+` · `연차 3일 → 8일+` · EN `+1d → 4d+` … —
 *      three equal columns at 360 px, compact pills on PC) and every golden break that
 *      budget buys as a toss-securities style flat accordion list — closed on entry. Each
 *      row: bold `추석 · 6일 휴가`, grey `9/13 하루 쓰면 · 9/11(토)~9/16(목)`, right the same
 *      no.1 preview as `다가오는 연휴` (`1위 🇻🇳 다낭 ⌄` · `#1 🇺🇸 Los Angeles ⌄`) from the
 *      60/25/15 + guard picker. Tapping a row opens its week's cities in the same
 *      RankedBars list (5 rows mobile / 6 PC, `더 보기` → 12); only one row is open at a time.
 *
 * Section 2 keeps the 5/6 + `더 보기` pattern:
 *    · mobile (360 px) — the first 5 rows;
 *    · PC (sm: 1280) — the first 6 rows;
 *    · `더 보기` — a full-width border-t text button (same tone as `1년 날씨 타이밍`'s
 *      footer button) that expands the section to 12 picks and toggles back to `접기`.
 * The sixth row is hidden on mobile with `hidden sm:block` and picks 7–12 are hidden
 * until expanded, so the default view is 5 (mobile) / 6 (PC) without measuring JS.
 * Section 1 no longer uses that pattern: every break is a row and an open break always
 * shows exactly its top five bars (HOLIDAY_RANKING_SIZE).
 *
 * Every section re-ranks in place from the tables the page carries: the holiday table
 * keeps HOLIDAY_TOP 10 per region, so `pickHolidayCities(..., limit 12)` can fill the
 * expanded list (3–4 day breaks stay short-haul; 5+ days keeps two near : one
 * long-haul — 8 + 4 at 12). The departure city is never recommended (the Korean home
 * also leaves out Korean cities), and the same 5°C–35.5°C guard applies.
 */

/** how many cities the holiday / PTO lists hold at the most (default 5/6 + `더 보기`) */
const SECTION_LIMIT = 12;
/** 다가오는 연휴의 가로 막대 순위 — 고정 5위 (2026-12-23 holiday ranking-bar design) */
const HOLIDAY_RANKING_SIZE = 5;
/** 다가오는 연휴: 가까운 3개만 기본 노출, `나머지 연휴 7개 보기`로 펼침 (v6, 2026-12-23) */
const HOLIDAY_DEFAULT_VISIBLE = 3;

/**
 * 12px 미니 날씨 아이콘 (2026-12-24 가치 중심 개편).
 *
 * OS 이모지(☀️·🌤️·⛅·🌧️)는 기기마다 그림이 달라서, 12px 인라인 SVG로 같은
 * 실루엣을 그린다 — 국기 옆에 놓여도 어수선하지 않게 색을 절제했다(앰버 해 ·
 * 흰 구름 + 슬레이트 선 · 비는 파란 획 3개). tone은 lib/comfort.ts의 4등급.
 */
function ToneMiniIcon({ tone }: { tone: "ideal" | "clear" | "mixed" | "wet" }) {
  const cloud = "M3.4 9.6c-.9 0-1.6-.7-1.6-1.5 0-.8.6-1.4 1.4-1.5C3.5 5.5 4.6 4.6 6 4.6c1.3 0 2.4.8 2.7 2 .2-.1.5-.1.7-.1 1 0 1.8.8 1.8 1.7 0 .9-.7 1.4-1.6 1.4z";
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
      focusable="false"
      data-holiday-icon={tone}
      className="shrink-0"
      style={{ display: "block" }}
    >
      {tone === "ideal" ? (
        <>
          <circle cx="6" cy="6" r="2.4" fill="#F59E0B" />
          <g stroke="#D97706" strokeWidth="1.1" strokeLinecap="round">
            <path d="M6 1.1v1.2M6 9.7v1.2M1.1 6h1.2M9.7 6h1.2" />
            <path d="M2.5 2.5l.9.9M8.6 8.6l.9.9M9.5 2.5l-.9.9M3.4 8.6l-.9.9" />
          </g>
        </>
      ) : null}
      {tone === "clear" ? (
        <>
          <circle cx="8.3" cy="3.9" r="1.8" fill="#F59E0B" />
          <path d="M8.3 1v.7M11 3.9h-.7M10.2 2l-.5.5" stroke="#D97706" strokeWidth="1" strokeLinecap="round" />
          <g transform="translate(-0.6 0.9) scale(0.92)">
            <path d={cloud} fill="#FFFFFF" stroke="#64748B" strokeWidth="1.1" strokeLinejoin="round" />
          </g>
        </>
      ) : null}
      {tone === "mixed" ? (
        <g transform="translate(0 0.4)">
          <path d={cloud} fill="#E2E8F0" stroke="#64748B" strokeWidth="1.05" strokeLinejoin="round" />
        </g>
      ) : null}
      {tone === "wet" ? (
        <>
          <g transform="translate(0 -0.5) scale(1 0.86)">
            <path d={cloud} fill="#CBD5E1" stroke="#475569" strokeWidth="1.1" strokeLinejoin="round" />
          </g>
          <g stroke="#3B82F6" strokeWidth="1.1" strokeLinecap="round">
            <path d="M4.2 9.4l-.4 1.4M6.3 9.4l-.4 1.4M8.4 9.4l-.4 1.4" />
          </g>
        </>
      ) : null}
    </svg>
  );
}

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
}) {
  const { unit } = useUnit();
  const [allChips, setAllChips] = useState<HolidayChip[]>(
    initialAllChips && initialAllChips.length ? initialAllChips : initialChips
  );
  // section 1 — 다가오는 연휴 (time-ordered accordion: the first pure break opens on entry;
  // only the nearest three are listed until `나머지 연휴 7개 보기` is tapped, v6)
  const [showAllHolidays, setShowAllHolidays] = useState(false);
  // `기준 ⓘ` — 점진적 공개: 점수 공식·자격 가드·비행시간 추정을 얇은 바텀시트로 연다
  const [criteriaOpen, setCriteriaOpen] = useState(false);
  const [openHolidayKey, setOpenHolidayKey] = useState<string>(() => {
    const first = initialChips.find((c) => !(c.options ?? []).length || (c.options ?? []).some((o) => o.leaveDays === 0));
    return first?.key ?? initialChips[0]?.key ?? "";
  });
  // section 2 — 연차로 만드는 황금연휴 (flat accordion: every golden break, the tapped one opens)
  const [ptoDays, setPtoDays] = useState<1 | 2 | 3>(1);
  const [openPtoKey, setOpenPtoKey] = useState<string>("");
  const [expPto, setExpPto] = useState(false);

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

  /** section 1: the breaks on screen — the nearest three by default, all after `나머지 연휴 N개 보기` */
  const visibleBreaks = showAllHolidays ? pureBreaks : pureBreaks.slice(0, HOLIDAY_DEFAULT_VISIBLE);
  const hiddenBreaks = Math.max(0, pureBreaks.length - HOLIDAY_DEFAULT_VISIBLE);
  const toggleAllHolidays = () => {
    setShowAllHolidays((v) => {
      const next = !v;
      if (!next && !pureBreaks.slice(0, HOLIDAY_DEFAULT_VISIBLE).some((b) => b.key === openHolidayKey)) {
        // collapsing hides the open row — open the first nearest one instead of nothing
        setOpenHolidayKey(pureBreaks[0]?.key ?? "");
      }
      return next;
    });
    trackGaEvent("holiday_more_click", { open: !showAllHolidays, total: pureBreaks.length, lang });
  };

  // every pure break's week (the accordion's 1위 previews) plus every golden break's week (v7:
  // closed golden rows now show their no.1 city too, so all of them need the table)
  const ptoWeek = openPto?.chip.week ?? 0;
  const missingWeek =
    [...pureBreaks.map((b) => b.chip.week), ...ptoList.map((b) => b.chip.week)].find(
      (w) => w > 0 && !activeTable[w]
    ) ?? 0;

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
   * section 1: each pure break's top five places, in recommendation order.
   *
   * `pickHolidayCities` now returns the whole reachable pool already ranked by the
   * 60/25/15 score (lib/reco.ts): qualification guard (☀️/🌤️ and W ≥ 60) first, a
   * shortfall filled in clear_score order, then the style quota (at most three of one
   * style in the top five), the rest behind. The card no longer re-sorts — the five
   * are the picker's first five and the bars descend with them.
   */
  const pureRanked = useMemo(() => {
    const out: Record<string, HolidayPick[]> = {};
    if (!originCity) return out;
    for (const b of pureBreaks) {
      const w = b.chip.week;
      if (!w || !activeTable[w]) continue;
      const picks = pickHolidayCities(activeTable, w, cityIndex, lang, from, originRegion, b.option?.days, SECTION_LIMIT);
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

  /**
   * section 2: each golden break's ranked places (v7, 2026-12-23) — the same 60/25/15
   * picker and qualification guard as `다가오는 연휴`. Every closed row previews its no.1
   * city (`1위 🇻🇳 다낭`) and the open row shows the bar ranking beneath it.
   */
  const ptoRanked = useMemo(() => {
    const out: Record<string, HolidayPick[]> = {};
    if (!originCity) return out;
    for (const b of ptoList) {
      const w = b.chip.week;
      if (!w || !activeTable[w]) continue;
      out[b.key] = pickHolidayCities(activeTable, w, cityIndex, lang, from, originRegion, b.option?.days, SECTION_LIMIT);
    }
    return out;
  }, [ptoList, activeTable, cityIndex, lang, from, originRegion, originCity]);
  const ptoPicks = openPto ? ptoRanked[openPto.key] ?? [] : [];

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
        <div className="flex items-center justify-between gap-[8px]">
          <h2
            id="holiday-picks"
            className="m-0 min-w-0 text-t18 font-extrabold leading-[1.3] text-[#0F1728] [word-break:keep-all]"
          >
            {copy.sectionHolidayTitle}
          </h2>
          {/* 점진적 공개 (2026-12-23): 점수 공식은 길게 설명하지 않고 `기준 ⓘ` 뒤에 둔다 */}
          <button
            type="button"
            data-holiday-criteria
            aria-haspopup="dialog"
            aria-expanded={criteriaOpen}
            aria-label={copy.holidayCriteriaAria}
            title={copy.holidayCriteriaAria}
            onClick={() => {
              setCriteriaOpen(true);
              trackGaEvent("holiday_criteria_open", { lang });
            }}
            className="inline-flex h-[28px] shrink-0 items-center gap-[3px] rounded-full px-[8px] text-t12 font-bold leading-none text-[#475569] transition-colors hover:bg-[#F2F4F6] hover:text-[#0F1728] active:bg-[#F2F4F6]"
          >
            <span className="whitespace-nowrap">{copy.holidayCriteriaButton}</span>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
              <path d="M12 11v5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <circle cx="12" cy="7.5" r="1.2" fill="currentColor" />
            </svg>
          </button>
        </div>
        <p className="m-0 mt-[4px] text-[13px] font-semibold leading-[1.45] text-[#64748B] [word-break:keep-all]">
          {copy.sectionHolidaySub}
        </p>

        {/* 시간순 전체 연휴 아코디언 (2026-12-23): every pure break in the next 12 months, nearest
            first. The first is open on entry and the others are closed; a tap toggles a row. */}
        <ul aria-label={copy.holidayListAria} data-holiday-list className="m-0 mt-[8px] list-none p-0">
          {visibleBreaks.map((b) => {
            const open = b.key === openHolidayKey;
            const panelId = `holiday-panel-${b.chip.key}`;
            const ranked = pureRanked[b.key] ?? [];
            const top = ranked[0];
            const topCity = top ? cityIndex[top.idx] : undefined;
            // KO: the name of the window this row actually takes (`노동절` 5/1–3 · `어린이날 연휴` 5/1–5/5)
            const title = lang === "ko" ? b.label : b.breakName;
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
                    <RankedBars
                      barKey={b.chip.key}
                      week={b.chip.week}
                      picks={ranked}
                      skeletons={HOLIDAY_RANKING_SIZE}
                      cityIndex={cityIndex}
                      lang={lang}
                      unit={unit}
                      copy={copy}
                      base={base}
                      from={from}
                      mounted={mounted}
                      label={title}
                      onTrack={(p, rank) => ({
                        city_slug: p.slug,
                        week: b.chip.week,
                        holiday: b.chip.key,
                        option: b.option?.key,
                        days: b.days,
                        rank,
                        score: p.score,
                        mode: "holiday",
                        from,
                        segment: p.segment,
                        lang,
                      })}
                    />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
        {hiddenBreaks > 0 ? (
          <MoreButton
            section="holiday"
            open={showAllHolidays}
            copy={copy}
            label={showAllHolidays ? copy.showLess : copy.holidayShowMore(hiddenBreaks)}
            onToggle={toggleAllHolidays}
          />
        ) : null}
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

        {/* one line at 360 px (v7): 연차 1일 → 4일+ / 연차 2일 → 6일+ / 연차 3일 → 8일+ —
            three equal columns on mobile, compact pills on PC */}
        <div role="group" aria-label={copy.ptoChoose} className="mt-[7px] grid grid-cols-3 gap-[4px] sm:flex sm:items-center">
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
                className={`relative inline-flex h-[36px] w-full min-w-0 items-center justify-center whitespace-nowrap rounded-chip border px-[2px] text-t12 leading-none tracking-[-0.01em] transition-colors tnum after:absolute after:inset-x-0 after:inset-y-[-2px] after:content-[''] sm:w-auto sm:shrink-0 sm:px-[10px] sm:tracking-normal ${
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
              const top = ptoRanked[b.key]?.[0];
              const topCity = top ? cityIndex[top.idx] : undefined;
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
                      <span className="mt-[3px] block text-t12 font-semibold leading-[1.35] text-[#475569] [overflow-wrap:anywhere] tnum">
                        {b.detail}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-[5px]">
                      {topCity ? (
                        <span data-pto-top={top.slug} className="flex items-center gap-[4px]">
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
                    <div id={panelId} data-pto-panel={b.chip.key} className="accordion-panel pb-[8px]">
                      <RankedBars
                        barKey={b.chip.key}
                        week={b.chip.week}
                        picks={ptoPicks}
                        skeletons={ptoWeek > 0 && !activeTable[ptoWeek] ? 1 : 6}
                        expanded={expPto}
                        cityIndex={cityIndex}
                        lang={lang}
                        unit={unit}
                        copy={copy}
                        base={base}
                        from={from}
                        mounted={mounted}
                        label={copy.ptoRowTitle(b.breakName, b.days)}
                        onTrack={(p, rank) => ({
                          city_slug: p.slug,
                          week: b.chip.week,
                          holiday: b.chip.key,
                          option: b.option?.key,
                          days: b.days,
                          leave_days: b.leaveDays,
                          pto: ptoDays,
                          rank,
                          score: p.score,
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

      {/* `기준 ⓘ` — 얇은 바텀시트: 가중치 · 자격 가드 · 비행시간 추정 3줄 (닫기 × · 바깥 클릭 · Esc) */}
      <Sheet
        open={criteriaOpen}
        onClose={() => setCriteriaOpen(false)}
        title={copy.holidayCriteriaTitle}
      >
        <ul data-holiday-criteria-list className="m-0 list-none p-0 pb-[6px]">
          {copy.holidayCriteriaAxes.map((axis) => (
            <li
              key={axis.title}
              className="border-b border-[#F2F4F6] py-[12px] last:border-b-0 [word-break:keep-all]"
            >
              <span className="block text-t14 font-extrabold leading-[1.4] text-[#0F1728]">{axis.title}</span>
              <span className="mt-[2px] block text-t12 font-semibold leading-[1.45] text-[#475569]">{axis.desc}</span>
            </li>
          ))}
        </ul>
      </Sheet>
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
  label,
}: {
  section: "holiday" | "pto";
  open: boolean;
  copy: HomeCopy;
  onToggle: () => void;
  /** override the default `더 보기` / `접기` wording (the holiday list says `나머지 연휴 7개 보기`) */
  label?: string;
}) {
  return (
    <button
      type="button"
      data-more={section}
      aria-expanded={open}
      onClick={onToggle}
      className="mt-[4px] flex h-[46px] w-full items-center justify-center gap-[3px] border-t border-[#F2F4F6] text-t14 font-bold text-[#475569] transition-colors hover:text-[#0F1728]"
    >
      <span>{label ?? (open ? copy.showLess : copy.showMore)}</span>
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

/**
 * The value-first rank list shared by `다가오는 연휴` and an open golden break
 * (2026-12-24 value redesign).
 *
 * Each row: rank (1 amber #B45309, 2–5 light grey #94A3B8) · flag · city (bold) + country,
 * the same one-rule fact line under the name (`비행 5.7시간 · 도시 · 31°`), and on the
 * right the conclusion — `비 0.2일` (15 px extrabold #0F1728) over the 12 px mini SVG icon
 * + one word (`아주 맑음`/`대체로 맑음`/`맑다 흐렸다`/`비 잦음`). No score, no bar. The
 * picker still returns the five in 60/25/15 order (qualification guard ☀️/🌤️ & W ≥ 60
 * first, then the style quota) — display only.
 * `expanded=false` keeps the section's 5 (mobile) / 6 (PC) row default until `더 보기`.
 */
function RankedBars({
  barKey,
  week,
  picks,
  skeletons = 0,
  expanded = true,
  cityIndex,
  lang,
  unit,
  copy,
  base,
  from,
  mounted,
  label,
  onTrack,
}: {
  barKey: string;
  week: number;
  picks: HolidayPick[];
  /** placeholder rows while a week's table is not here yet */
  skeletons?: number;
  /** false = the 5/6 row default (mobile/PC); `더 보기` sets true */
  expanded?: boolean;
  cityIndex: CityIndexEntry[];
  lang: Lang;
  unit: "c" | "f";
  copy: HomeCopy;
  base: string;
  from: string;
  mounted: boolean;
  label: string;
  onTrack: (p: HolidayPick, rank: number) => Record<string, string | number | boolean | undefined>;
}) {
  const total = picks.length || skeletons;
  return (
    <ol aria-label={copy.holidayBarsAria(label)} data-holiday-bars={barKey} className="m-0 list-none p-0">
      {picks.length === 0
        ? Array.from({ length: skeletons }, (_, i) => (
            <li
              key={i}
              aria-hidden="true"
              data-skeleton
              className={`h-[58px] border-b border-[#F2F4F6] last:border-b-0 ${itemClass(i, expanded, total)}`}
            />
          ))
        : null}
      {picks.map((p, i) => {
        const c = cityIndex[p.idx];
        if (!c) return null;
        const { name, country } = placeOf(c, lang);
        const href = mounted ? `${base}/city/${p.slug}?w=${week}${from ? `&from=${from}` : ""}` : `${base}/city/${p.slug}`;
        const first = i === 0;
        const tone = gradeOf(p.rain, p.mm, p.tmax).tone;
        return (
          <li
            key={p.slug}
            data-slug={p.slug}
            data-rank={i + 1}
            data-score={p.score}
            data-weather={p.weather}
            data-reco-slot={p.slot}
            className={`border-b border-[#F2F4F6] last:border-b-0 ${itemClass(i, expanded, total)}`}
          >
            <Link
              href={href}
              onClick={() => trackGaEvent("holiday_city_click", onTrack(p, i + 1))}
              className="block rounded-control px-[2px] py-[9px] no-underline transition-colors hover:bg-[#F7F8FA] active:bg-[#F2F4F6]"
            >
              <span className="flex items-center gap-[8px]">
                <span
                  data-holiday-rank
                  className={`w-[12px] shrink-0 text-center text-t14 leading-none tnum ${
                    first ? "font-extrabold text-[#B45309]" : "font-semibold text-[#94A3B8]"
                  }`}
                >
                  {i + 1}
                </span>
                <CountryFlag cc={c.cc} className="shrink-0 text-t18 leading-none" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex min-w-0 items-baseline gap-[5px]">
                    <span className="truncate text-t14 font-extrabold leading-[1.25] text-[#0F1728]">{name}</span>
                    {country ? (
                      <span className="truncate text-t12 font-semibold leading-[1.2] text-[#64748B]">{country}</span>
                    ) : null}
                  </span>
                  <span
                    data-holiday-reason
                    className="mt-[2px] block truncate text-t12 font-semibold leading-[1.3] text-[#475569] tnum"
                  >
                    {copy.holidayFlightMeta(reasonHours(p.reco.hours), p.reco.style, tempValue(p.tmax, unit))}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-[4px]">
                  <span
                    data-holiday-rain
                    className="whitespace-nowrap text-[15px] font-extrabold leading-none text-[#0F1728] tnum"
                  >
                    {copy.holidayRainShort(p.rain)}
                  </span>
                  <span
                    data-holiday-state={tone}
                    className="inline-flex items-center gap-[3px] whitespace-nowrap text-t12 font-semibold leading-none text-[#64748B]"
                  >
                    <ToneMiniIcon tone={tone} />
                    <span>{copy.holidayTone[tone]}</span>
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