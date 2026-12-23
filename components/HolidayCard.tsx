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
import { tempValue } from "@/lib/origin";
import { reasonHours, recoReasonKind } from "@/lib/reco";
import { monthName } from "@/lib/timing-words";
import type { Lang } from "@/lib/types";
import {
  type VacationPick,
  type VacationTier,
  type VacationWarning,
} from "@/lib/vacation-picks";
import { CountryFlag } from "./CountryFlag";
import { MonthSheet, TierSheet } from "./MonthSheet";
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
 *      ranking-bar design). v6 (2026-12-23): only the NEAREST THREE are listed by
 *      default (KO: 크리스마스·새해·설 연휴 / EN: Christmas·New Year's·MLK Day) — the
 *      screen is cut almost in half — and a full-width `나머지 연휴 7개 보기 ⌄` button
 *      under the list toggles the remaining seven (`접기` to fold back). The old chip
 *      row (크리스마스 · 새해 · 설 연휴 · 전체) and its
 *      year sheet are gone: the whole list is already on screen, so the chips only said
 *      it twice. The first break is open on entry and the rest are closed; a tap toggles
 *      a row (one open at a time). A closed row reads `크리스마스` / `12/25–27 · 3일` on
 *      the left and the week's no.1 `1위 🇹🇭 푸켓` with a chevron on the right. An open
 *      break shows its top five cities as a ranked horizontal bar chart (v7, 2026-12-23):
 *      rank · flag · city (bold) · country / right: `비 X.X일` (`0.2d rain`, 15 px extrabold
 *      #0F1728 — the key fact first) over `종합 N점 · 낮 Y°` (`Score N · 88°`, 12 px #64748B),
 *      then a 6 px rounded bar whose length is the city's 0–100 recommendation score
 *      (`HolidayPick.score` = (0.60·W + 0.25·P) / 0.85, lib/reco.ts, 2026-12-23):
 *      track #F2F4F6, rank 1 gold #F59E0B, ranks 2–5 slate #CBD5E1, width `${score}%`.
 *      The picker already returns the five in that order (qualification guard ☀️/🌤️ &
 *      W ≥ 60 first, then the style quota — at most three of one style), so the bars
 *      descend as served. Under the city name each row carries its one-line reason tag
 *      (`인기 · 약 5.5시간` · `Popular · ~5.5h` · `비행 약 3.6시간`) — popularity, distance
 *      and style only: the weather figures already sit on the right. The heading's
 *      subtitle says the ranking blends weather, popularity and distance, and a small
 *      `기준 ⓘ` (`Ranking ⓘ`) button at the heading's right end opens a thin bottom sheet
 *      with the weights, the rainy-place guard and the flight-time estimate
 *      (progressive disclosure, 2026-12-23 final polish).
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
 *   3. 몇 월에 떠나세요? (`data-section="month"`) — one sentence-shaped selector
 *      `[1월 ⌄] 에 [3~4일 ⌄] 떠난다면` / `[Jan ⌄] for [3–4 days ⌄]` whose two gold pills
 *      open bottom sheets (a 4×3 month grid / three large trip-length rows), then a
 *      side-by-side contrast of the chosen month in one shared Toss-securities list row
 *      style: left `✓ 지금 가기 좋아요` (the 3 clearest picks, 6 after the small `더 보기`
 *      link in the heading line) and right `⚠ 이 달은 비가 잦아요` (up to three
 *      rainy-season traps with `대신 M월 →`), two columns on PC (md: grid-cols-2 gap-6)
 *      and stacked tight on mobile. A month with no trap says so in one line.
 *      v6 (2026-12-23): the month and the trip length are OWNED by HomeClient — the
 *      hero's `언제` chip writes the same month state, and the hero summary reads the
 *      same picks/warnings — and each `가기 좋은 달` row drops the repeated `쾌적도 N점`,
 *      leaving just `비 X.X일 · 낮 Y°` (14 px bold) over the mint `맑음` badge (12 px):
 *
 * Section 2 keeps the 5/6 + `더 보기` pattern: each section is its own white block
 * separated by the 10 px #F2F4F6 SectionDivider, and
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
/** 다가오는 연휴: 가까운 3개만 기본 노출, `나머지 연휴 7개 보기`로 펼침 (v6, 2026-12-23) */
const HOLIDAY_DEFAULT_VISIBLE = 3;
/** the monthly section's picks: 3 shown (three list rows), 6 after the heading's `더 보기` link */
export const MONTH_PICKS = 3;
export const MONTH_LIMIT = 6;

/**
 * 다가오는 연휴 1~5위 행 왼쪽 부제의 1줄 이유 태그 (2026-12-23 최종 다듬기).
 *
 * 오른쪽에 이미 `비 X.X일 · 낮 Y°`가 있으므로 날씨 사실(`비 X일` · `맑음`)은 뺐다.
 * 왼쪽은 왜 이 도시가 위인지만 짧게 말한다 — 인기·거리·유형 근거(lib/reco.ts
 * `recoReasonKind`)에 비행시간 `약 X시간`을 붙인 한 줄:
 *   `인기 · 약 5.5시간` · `가까운 인기 · 약 2.6시간` · `비행 약 3.6시간` ·
 *   `휴양 추천 · 약 5.5시간` · `휴양·도시 균형 · 약 X시간`
 * 자격 미달 부족분(통과 도시가 5곳 미만일 때만 나옴)은 거리 사실만 말한다.
 */
function reasonTag(p: HolidayPick, copy: HomeCopy): string {
  const hours = reasonHours(p.reco.hours);
  const kind = p.reco.qualified ? recoReasonKind(p.reco, p.slot) : "flight";
  switch (kind) {
    case "balance":
      return `${copy.holidayReason.balance} · ${copy.holidayReason.hours(hours)}`;
    case "nearPopular":
      return `${copy.holidayReason.nearPopular} · ${copy.holidayReason.hours(hours)}`;
    case "nearby":
      return `${copy.holidayReason.nearby} · ${copy.holidayReason.hours(hours)}`;
    case "popular":
      return `${copy.holidayReason.popular} · ${copy.holidayReason.hours(hours)}`;
    case "resort":
      return `${copy.holidayReason.resort} · ${copy.holidayReason.hours(hours)}`;
    case "flight":
    default:
      return copy.holidayReason.flight(hours);
  }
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
  month,
  onMonthPick,
  tier,
  onTierPick,
  picks,
  warnings,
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
  /** the shared month (v6): the hero's `언제` chip and this section read one state */
  month: number;
  onMonthPick: (m: number) => void;
  /** the shared trip length (v6) — the hero summary counts the same picks */
  tier: VacationTier;
  onTierPick: (t: VacationTier) => void;
  /** the month's clearest picks and rainy-season traps, computed in HomeClient for the shared month */
  picks: VacationPick[];
  warnings: VacationWarning[];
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
  // section 3 — 월별 날씨 좋은 곳 (month and tier are shared with the hero, v6)
  const [expVac, setExpVac] = useState(false);
  // the one-line sentence's two bottom sheets: month grid and trip length
  const [monthSheetOpen, setMonthSheetOpen] = useState(false);
  const [tierSheetOpen, setTierSheetOpen] = useState(false);
  const activeTier = copy.vacationTiers.find((x) => x.id === tier) ?? copy.vacationTiers[0];
  // a month change from the hero closes the monthly `더 보기` expansion too
  useEffect(() => {
    setExpVac(false);
  }, [month]);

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
              trackGaEvent("month_sheet_open", { month: month + 1, lang });
            }}
            className="inline-flex h-[40px] shrink-0 items-center justify-center gap-[2px] rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-[14px] text-t16 font-bold leading-none text-[#B45309] transition-colors hover:bg-[#FEF3C7] active:bg-[#FEF3C7]"
          >
            <span className="whitespace-nowrap tnum">{monthName(month, lang)}</span>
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
              trackGaEvent("duration_sheet_open", { duration: tier, month: month + 1, lang });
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
              {picks.length > MONTH_PICKS ? (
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
              picks={picks}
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
                  month: month + 1,
                  duration: tier,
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
            {warnings.length > 0 ? (
              <VacationWarnings
                warnings={warnings}
                cityIndex={cityIndex}
                lang={lang}
                copy={copy}
                base={base}
                from={from}
                mounted={mounted}
                onTrack={(w) =>
                  trackGaEvent("vacation_warn_click", {
                    city_slug: w.slug,
                    month: month + 1,
                    duration: tier,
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
        month={month}
        onPick={(m) => {
          if (m === null) return;
          onMonthPick(m);
          setExpVac(false);
          setMonthSheetOpen(false);
          trackGaEvent("month_chip_click", { month: m + 1, lang });
        }}
      />

      <TierSheet
        open={tierSheetOpen}
        onClose={() => setTierSheetOpen(false)}
        copy={copy}
        tier={tier}
        onPick={(id) => {
          onTierPick(id);
          setExpVac(false);
          setTierSheetOpen(false);
          trackGaEvent("vacation_duration_click", { duration: id, month: month + 1, lang });
        }}
      />

      {/* `기준 ⓘ` — 얇은 바텀시트: 가중치 · 자격 가드 · 비행시간 추정 3줄 (닫기 × · 바깥 클릭 · Esc) */}
      <Sheet
        open={criteriaOpen}
        onClose={() => setCriteriaOpen(false)}
        title={copy.holidayCriteriaTitle}
      >
        <ul data-holiday-criteria-list className="m-0 list-none p-0 pb-[6px]">
          <li className="border-b border-[#F2F4F6] py-[12px] text-t14 font-extrabold leading-[1.45] text-[#0F1728] [word-break:keep-all]">
            {copy.holidayCriteriaWeights}
          </li>
          <li className="border-b border-[#F2F4F6] py-[12px] text-t14 font-semibold leading-[1.45] text-[#334155] [word-break:keep-all]">
            {copy.holidayCriteriaGuard}
          </li>
          <li className="py-[12px] text-t14 font-semibold leading-[1.45] text-[#334155] [word-break:keep-all]">
            {copy.holidayCriteriaFlight}
          </li>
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
  section: "holiday" | "pto" | "month";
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
 * The ranked bar list shared by `다가오는 연휴` and an open golden break (v7, 2026-12-23).
 *
 * Each row is a toss-securities style ranking row: rank · flag · city (bold) + country,
 * the one-line reason tag under the name (`인기 · 약 5.5시간`), and on the right the key
 * fact first — `비 0.2일` (15 px extrabold #0F1728) over `종합 87점 · 낮 31°` (12 px
 * #64748B) — then a 6 px bar whose length is the 0–100 recommendation score (rank 1 gold
 * #F59E0B, ranks 2–5 slate #CBD5E1). The picker already returns the five in that order
 * (qualification guard ☀️/🌤️ & W ≥ 60 first, then the style quota), so the bars descend.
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
        const score = Math.max(0, Math.min(100, p.score));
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
                  className={`w-[12px] shrink-0 text-center text-t14 leading-none tnum ${
                    first ? "font-extrabold text-[#0F1728]" : "font-bold text-[#64748B]"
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
                    {reasonTag(p, copy)}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end">
                  <span
                    data-holiday-rain
                    className="whitespace-nowrap text-[15px] font-extrabold leading-none text-[#0F1728] tnum"
                  >
                    {copy.holidayRainShort(p.rain)}
                  </span>
                  <span
                    data-holiday-score
                    title={copy.holidayScoreTitle(Math.round(p.score))}
                    className="mt-[3px] whitespace-nowrap text-t12 font-semibold leading-none text-[#64748B] tnum"
                  >
                    {copy.holidayScoreHigh(Math.round(p.score), tempValue(p.tmax, unit))}
                  </span>
                </span>
              </span>
              <span
                data-holiday-bar
                role="img"
                aria-label={copy.holidayScoreTitle(Math.round(p.score))}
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
 * `비 X일 · 낮 Y°` on the right (14 px bold) over a mint `맑음` badge (12 px) — v6
 * (2026-12-23) dropped the repeated `쾌적도 N점` so the row answers the warning row
 * beside it 1:1. White background, thin #F2F4F6 divider, same 54 px rhythm as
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
