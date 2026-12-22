"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { trackGaEvent } from "@/lib/ga";
import {
  fallbackHolidayChips,
  holidayChipsFromFile,
  holidayChipsSignature,
  pickHolidayCities,
  ptoBreaks,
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
import { monthPath } from "@/lib/month-links";
import { heatIndexC, tempValue } from "@/lib/origin";
import { monthName, rainDaysText } from "@/lib/timing-words";
import type { Lang, Series } from "@/lib/types";
import {
  pickVacationCities,
  VACATION_TIERS,
  type VacationPick,
  type VacationTable,
  type VacationTier,
} from "@/lib/vacation-picks";
import { ArrowRight } from "./ArrowRight";
import { CountryFlag } from "./CountryFlag";
import { Sheet } from "./Sheet";
import { useUnit } from "./UnitProvider";
import { useHolidayFile } from "./useHolidays";

/**
 * 내 일정에 딱 맞는 가장 맑은 곳 — the home's first card, one question with three
 * ways in (토스식 통합 3-모드, 2026-12-22):
 *
 *  1. 연휴 (Holidays) — the next pure days off (연차 0일 기준): the nearest three
 *     breaks whose first option costs no leave (`크리스마스`, `새해`, `설 연휴`) plus
 *     `전체` which opens a bottom sheet listing every pure break in the next 12
 *     months, each with its base length and its widest leave option (최대 9일(연차 3일)).
 *     Summary line: `크리스마스 · 12/25–27 · 3일 연휴`.
 *  2. 연차로 최대 (Best PTO) — for the worker who spends as little leave as possible
 *     for the longest break: chips `연차 1일` · `연차 2일` · `연차 3일`, then the top
 *     three golden breaks of the year as a compact selection row — `추석 6일` ·
 *     `5월 5일` · `부처님오신날 4일` for 1일, `추석 9일(2일)` · `5월 5일(1일)` ·
 *     `부처님오신날 4일(1일)` for 2일, `설날 9일(3일)` · `5월 9일(3일)` · `추석 9일(2일)`
 *     for 3일 — with the actual leave dates in the summary line:
 *     `추석 · 9/11–16 · 9/13 연차 1일 시 6일`.
 *  3. 기간 선택 (By length) — for the reader whose days are fixed: chips `3~4일` ·
 *     `5~6일` · `7일+`, a 6×2 month grid (visual 32 px, 40 px hit area), the same
 *     vacation-picks engine the board used (`pickVacationCities`) and a footer link
 *     to the month's full ranking (`/ko/month/N` · `/best-time/{month}`).
 *
 * The three intent tabs are a Toss segmented track (`bg-[#F2F4F6]`, white pill, amber
 * dot `#E59400`); the in-tab chips keep the dark active fill `#0F1728`. Every option
 * re-ranks in place from the tables the page already carries — no request except one
 * lazy `/api/holiday-picks` fetch for a week outside the seed. The card is built to
 * end inside 360×800 on all three tabs with `scrollWidth === 360`.
 *
 * The city rows are the same Toss two-column row everywhere: flag + city/country on
 * the left; on the right the key numbers with a green `맑음`/`Sunny` badge
 * (`#ECFDF3`/`#027A48`) and a `#475569` secondary line. A break of 3–4 days stays
 * short-haul (3 near places); 5+ days gets two near and one long-haul place. The
 * departure city is never recommended (the Korean home also leaves out Korean cities).
 */

type Mode = "holiday" | "pto" | "length";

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
  /** month × region → the clearest cities (기간 선택 mode) */
  vacationTable: VacationTable;
  /** next month in Korea, 0–11 — where the month grid opens */
  month: number;
}) {
  const ko = lang === "ko";
  const { unit } = useUnit();
  const [mode, setMode] = useState<Mode>("holiday");
  const [allChips, setAllChips] = useState<HolidayChip[]>(
    initialAllChips && initialAllChips.length ? initialAllChips : initialChips
  );
  // 연휴 mode
  const [pickedKey, setPickedKey] = useState<string>(initialChips[0]?.key ?? "");
  const [sheetOpen, setSheetOpen] = useState(false);
  // 연차로 최대 mode
  const [ptoDays, setPtoDays] = useState<1 | 2 | 3>(1);
  const [pickedBreak, setPickedBreak] = useState<string>("");
  // 기간 선택 mode
  const [lenTier, setLenTier] = useState<VacationTier>("short");
  const [lenMonth, setLenMonth] = useState<number>(month);

  const [seriesBySlug, setSeriesBySlug] = useState<Record<string, Series>>({
    [initialOrigin.slug]: initialOrigin.series,
  });
  // the page carries only its first three weeks; any other week asks /api/holiday-picks once
  const [fullTable, setFullTable] = useState<HolidayTable | null>(null);
  const askedTable = useRef(false);
  const activeTable = fullTable ?? table;

  const bySlug = useMemo(() => new Map(cityIndex.map((c) => [c.slug, c])), [cityIndex]);
  const originCity = bySlug.get(from);
  const originName = originCity ? placeOf(originCity, lang).name : from;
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

  /** 연휴 mode: the pure (0-leave) breaks, nearest first */
  const pureBreaks = useMemo(() => pureHolidayBreaks(allChips, lang), [allChips, lang]);

  useEffect(() => {
    if (!pureBreaks.length) return;
    if (!pureBreaks.some((b) => b.key === pickedKey)) setPickedKey(pureBreaks[0].key);
  }, [pureBreaks, pickedKey]);

  /** the nearest three pure breaks, or the nearest two + the selected one beyond them */
  const pureTop = useMemo(() => {
    const head = pureBreaks.slice(0, 3);
    if (head.some((b) => b.key === pickedKey)) return head;
    const picked = pureBreaks.find((b) => b.key === pickedKey);
    return picked ? [...head.slice(0, 2), picked] : head;
  }, [pureBreaks, pickedKey]);

  const activePure = pureBreaks.find((b) => b.key === pickedKey) ?? pureBreaks[0] ?? null;

  /** 연차로 최대 mode: the year's top three golden breaks for the chosen leave budget */
  const ptoList = useMemo(() => ptoBreaks(allChips, ptoDays, lang), [allChips, ptoDays, lang]);
  const activePto = ptoList.find((b) => b.key === pickedBreak) ?? ptoList[0] ?? null;

  /** 기간 선택 mode: the three clearest places for the chosen month and trip length */
  const vacPicks = useMemo(
    () => pickVacationCities(vacationTable, lenMonth, lenTier, cityIndex, lang, from, originRegion),
    [vacationTable, lenMonth, lenTier, cityIndex, lang, from, originRegion]
  );

  const neededWeek =
    mode === "pto" ? (activePto?.chip.week ?? 0) : mode === "holiday" ? (activePure?.chip.week ?? 0) : 0;
  const neededDays =
    mode === "pto" ? activePto?.option?.days : mode === "holiday" ? activePure?.option?.days : undefined;

  useEffect(() => {
    if (!neededWeek || activeTable[neededWeek] || askedTable.current) return;
    askedTable.current = true;
    let live = true;
    fetch("/api/holiday-picks")
      .then((r) => (r.ok ? (r.json() as Promise<{ table: HolidayTable }>) : null))
      .then((d) => {
        if (live && d?.table) setFullTable(d.table);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [neededWeek, activeTable]);

  const holidayPicks = useMemo(
    () =>
      neededWeek && mode === "holiday" && originCity && activeTable[neededWeek]
        ? pickHolidayCities(activeTable, neededWeek, cityIndex, lang, from, originRegion, neededDays)
        : [],
    [mode, neededWeek, neededDays, activeTable, cityIndex, lang, from, originRegion, originCity]
  );
  const ptoPicks = useMemo(
    () =>
      neededWeek && mode === "pto" && originCity && activeTable[neededWeek]
        ? pickHolidayCities(activeTable, neededWeek, cityIndex, lang, from, originRegion, neededDays)
        : [],
    [mode, neededWeek, neededDays, activeTable, cityIndex, lang, from, originRegion, originCity]
  );
  const originSeries = seriesBySlug[from] ?? null;

  const modes: { id: Mode; label: string }[] = [
    { id: "holiday", label: copy.modeHoliday },
    { id: "pto", label: copy.modePto },
    { id: "length", label: copy.modeLength },
  ];

  return (
    <>
      <section
        aria-labelledby="holiday-picks"
        className="mx-auto mt-[8px] w-full max-w-2xl rounded-[18px] border border-[#F2D9A8] bg-[linear-gradient(180deg,#FFF9EC_0%,#FFFFFF_72%)] p-[12px] text-left shadow-[0_1px_2px_rgba(168,91,0,.07)] sm:mt-[14px] sm:p-[14px]"
      >
        <h2
          id="holiday-picks"
          className="m-0 text-[15.5px] font-extrabold leading-[1.3] tracking-[-0.035em] text-[#0F1728] [word-break:keep-all] sm:text-[17px]"
        >
          {copy.holidayTitle}
        </h2>

        {/* 1st-tier intent tabs — Toss segmented track: soft grey, white pill, amber dot */}
        <div
          role="group"
          aria-label={copy.modeAria}
          className="mt-[7px] flex w-full items-center gap-[2px] rounded-[12px] bg-[#F2F4F6] p-[3px]"
        >
          {modes.map((m) => {
            const on = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                data-mode={m.id}
                aria-pressed={on}
                onClick={() => {
                  setMode(m.id);
                  trackGaEvent("home_mode_tab", { mode: m.id, lang });
                }}
                className={`relative inline-flex h-[34px] flex-1 items-center justify-center gap-[4px] rounded-[9px] text-[12.5px] leading-none tracking-[-0.02em] transition-all after:absolute after:inset-0 after:content-[''] ${
                  on
                    ? "bg-white font-extrabold text-[#0F1728] shadow-[0_1px_2px_rgba(15,23,40,.10)]"
                    : "bg-transparent font-bold text-[#475569] hover:text-[#0F1728]"
                }`}
              >
                {on ? <i aria-hidden="true" className="block h-[5px] w-[5px] shrink-0 rounded-full bg-[#E59400]" /> : null}
                <span className="whitespace-nowrap">{m.label}</span>
              </button>
            );
          })}
        </div>

        {/* ------------------------------------------------------------ mode 1: 연휴 */}
        {mode === "holiday" ? (
          <>
            <div role="group" aria-label={copy.holidayChoose} className="mt-[7px] flex flex-wrap items-center gap-[4px]">
              {pureTop.map((b) => {
                const c = b.chip;
                const on = c.key === activePure?.chip.key;
                return (
                  <button
                    key={c.key}
                    type="button"
                    data-chip={c.key}
                    data-holiday-week={c.week}
                    aria-pressed={on}
                    title={c.name}
                    onClick={() => {
                      setPickedKey(c.key);
                      trackGaEvent("holiday_chip_click", { holiday: c.key, week: c.week, days: b.days, lang });
                    }}
                    className={`inline-flex h-[42px] max-w-full shrink-0 items-center justify-center rounded-full border px-[9px] text-[11.5px] leading-none tracking-[-0.02em] transition-colors tnum ${
                      on
                        ? "border-[#0F1728] bg-[#0F1728] text-white shadow-[0_2px_8px_rgba(15,23,40,.16)]"
                        : "border-[#EDD9B5] bg-white text-[#334155] hover:border-[#D9B878]"
                    }`}
                  >
                    <span className="whitespace-nowrap font-extrabold">{c.short ?? c.label}</span>
                  </button>
                );
              })}
              <button
                type="button"
                data-holiday-all
                aria-haspopup="dialog"
                aria-expanded={sheetOpen}
                title={copy.holidayAllAria}
                onClick={() => {
                  setSheetOpen(true);
                  trackGaEvent("holiday_sheet_open", {
                    holiday: activePure?.chip.key,
                    count: pureBreaks.length,
                    lang,
                  });
                }}
                className="inline-flex h-[42px] shrink-0 items-center justify-center gap-[2px] rounded-full border border-[#EDD9B5] bg-white px-[9px] text-[11.5px] font-bold leading-none tracking-[-0.02em] text-[#334155] transition-colors hover:border-[#D9B878]"
              >
                <span className="whitespace-nowrap">{copy.holidayAll}</span>
                <svg width="9" height="9" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
                  <path d="M5.5 9.5 12 16l6.5-6.5" stroke="#5A6678" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>

            <p className="m-0 mt-[5px] text-[11px] font-semibold leading-[1.3] tracking-[-0.01em] text-[#475569] tnum [word-break:keep-all]">
              {activePure?.detail}
            </p>

            <PlaceList
              picks={holidayPicks}
              week={activePure?.chip.week ?? 0}
              cityIndex={cityIndex}
              lang={lang}
              unit={unit}
              copy={copy}
              base={base}
              from={from}
              mounted={mounted}
              originSeries={originSeries}
              originName={originName}
              track={(p) => ({
                city_slug: p.slug,
                week: activePure?.chip.week,
                holiday: activePure?.chip.key,
                option: activePure?.option?.key,
                days: activePure?.days,
                mode: "holiday",
                from,
                segment: p.segment,
                lang,
              })}
            />
          </>
        ) : null}

        {/* ------------------------------------------------------ mode 2: 연차로 최대 */}
        {mode === "pto" ? (
          <>
            <div role="group" aria-label={copy.ptoChoose} className="mt-[7px] flex flex-wrap items-center gap-[4px]">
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
                      setPickedBreak("");
                      trackGaEvent("pto_chip_click", { pto: n, lang });
                    }}
                    className={`relative inline-flex h-[34px] items-center justify-center rounded-full border px-[11px] text-[12px] leading-none tracking-[-0.02em] transition-colors tnum after:absolute after:inset-x-0 after:-inset-y-[3px] after:content-[''] ${
                      on
                        ? "border-[#0F1728] bg-[#0F1728] font-extrabold text-white shadow-[0_2px_8px_rgba(15,23,40,.16)]"
                        : "border-[#EDD9B5] bg-white font-bold text-[#334155] hover:border-[#D9B878]"
                    }`}
                  >
                    <span className="whitespace-nowrap">{copy.ptoOptions[n - 1]}</span>
                  </button>
                );
              })}
            </div>

            {ptoList.length ? (
              <>
                <div
                  role="group"
                  aria-label={copy.ptoBreakAria}
                  className="mt-[6px] inline-flex max-w-full flex-wrap items-center gap-[2px] rounded-[17px] bg-[#F2F4F6] p-[2px]"
                >
                  {ptoList.map((b) => {
                    const on = b.key === activePto?.key;
                    return (
                      <button
                        key={b.key}
                        type="button"
                        data-pto-break={b.chip.key}
                        data-leave-days={b.leaveDays}
                        data-days={b.days}
                        aria-pressed={on}
                        title={b.detail}
                        onClick={() => {
                          setPickedBreak(b.key);
                          trackGaEvent("pto_break_click", {
                            pto: ptoDays,
                            break: b.chip.key,
                            week: b.chip.week,
                            days: b.days,
                            leave_days: b.leaveDays,
                            lang,
                          });
                        }}
                        className={`relative inline-flex h-[30px] max-w-full shrink-0 items-center justify-center gap-[4px] rounded-full px-[8px] text-[11px] leading-none tracking-[-0.02em] transition-all tnum after:absolute after:inset-x-0 after:-inset-y-[5px] after:content-[''] ${
                          on
                            ? "bg-white font-extrabold text-[#0F1728] shadow-[0_1px_2px_rgba(15,23,40,.10)]"
                            : "bg-transparent font-semibold text-[#475569] hover:text-[#0F1728]"
                        }`}
                      >
                        {on ? <i aria-hidden="true" className="block h-[5px] w-[5px] shrink-0 rounded-full bg-[#E59400]" /> : null}
                        <span className="whitespace-nowrap">{b.label}</span>
                      </button>
                    );
                  })}
                </div>

                <p className="m-0 mt-[5px] text-[11px] font-semibold leading-[1.3] tracking-[-0.01em] text-[#475569] tnum [word-break:keep-all]">
                  {activePto?.detail}
                </p>

                <PlaceList
                  picks={ptoPicks}
                  week={activePto?.chip.week ?? 0}
                  cityIndex={cityIndex}
                  lang={lang}
                  unit={unit}
                  copy={copy}
                  base={base}
                  from={from}
                  mounted={mounted}
                  originSeries={originSeries}
                  originName={originName}
                  track={(p) => ({
                    city_slug: p.slug,
                    week: activePto?.chip.week,
                    holiday: activePto?.chip.key,
                    option: activePto?.option?.key,
                    days: activePto?.days,
                    leave_days: activePto?.leaveDays,
                    pto: ptoDays,
                    mode: "pto",
                    from,
                    segment: p.segment,
                    lang,
                  })}
                />
              </>
            ) : (
              <p className="m-0 mt-[8px] text-[11.5px] font-semibold leading-[1.4] tracking-[-0.01em] text-[#475569] [word-break:keep-all]">
                {copy.ptoEmpty}
              </p>
            )}
          </>
        ) : null}

        {/* ------------------------------------------------------ mode 3: 기간 선택 */}
        {mode === "length" ? (
          <>
            <div role="group" aria-label={copy.vacationChooseLength} className="mt-[7px] flex flex-wrap items-center gap-[4px]">
              {VACATION_TIERS.map((id) => {
                const t = copy.vacationTiers.find((x) => x.id === id) ?? copy.vacationTiers[0];
                const on = id === lenTier;
                return (
                  <button
                    key={id}
                    type="button"
                    data-duration={id}
                    aria-pressed={on}
                    title={t.hint}
                    onClick={() => {
                      setLenTier(id);
                      trackGaEvent("vacation_duration_click", { duration: id, month: lenMonth + 1, lang });
                    }}
                    className={`relative inline-flex h-[32px] items-center justify-center rounded-full border px-[11px] text-[12px] leading-none tracking-[-0.02em] transition-colors tnum after:absolute after:inset-x-0 after:-inset-y-[4px] after:content-[''] ${
                      on
                        ? "border-[#0F1728] bg-[#0F1728] font-extrabold text-white shadow-[0_2px_8px_rgba(15,23,40,.16)]"
                        : "border-[#EDD9B5] bg-white font-bold text-[#334155] hover:border-[#D9B878]"
                    }`}
                  >
                    <span className="whitespace-nowrap">{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* 6×2 month grid — 32 px visual, ::after extends each cell to a 40 px tap target */}
            <div
              role="group"
              aria-label={copy.vacationChooseMonth}
              className="mt-[5px] grid grid-cols-6 gap-x-[4px] gap-y-[8px]"
            >
              {Array.from({ length: 12 }, (_, m) => {
                const on = m === lenMonth;
                return (
                  <button
                    key={m}
                    type="button"
                    data-month={m + 1}
                    aria-pressed={on}
                    onClick={() => {
                      setLenMonth(m);
                      trackGaEvent("month_chip_click", { month: m + 1, lang });
                    }}
                    className={`relative inline-flex h-[32px] items-center justify-center rounded-[10px] border text-[11.5px] leading-none tracking-[-0.02em] transition-colors tnum after:absolute after:inset-x-0 after:-inset-y-[4px] after:content-[''] ${
                      on
                        ? "border-[#0F1728] bg-[#0F1728] font-extrabold text-white shadow-[0_2px_8px_rgba(15,23,40,.16)]"
                        : "border-[#EADFC8] bg-white font-bold text-[#334155] hover:border-[#D9B878]"
                    }`}
                  >
                    {monthName(m, lang)}
                  </button>
                );
              })}
            </div>

            <VacationList
              picks={vacPicks}
              cityIndex={cityIndex}
              lang={lang}
              ko={ko}
              unit={unit}
              copy={copy}
              base={base}
              from={from}
              mounted={mounted}
              head={copy.vacationHead(monthName(lenMonth, lang), copy.vacationTiers.find((t) => t.id === lenTier)?.label ?? "")}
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

            <Link
              href={monthPath(lang, lenMonth)}
              onClick={() =>
                trackGaEvent("vacation_month_open", { month: lenMonth + 1, duration: lenTier, lang, source: "card" })
              }
              className="relative mt-[5px] flex h-[34px] w-full items-center justify-center gap-[4px] rounded-[11px] border border-[#E5E8EB] bg-white text-[12.5px] font-bold tracking-[-0.02em] text-[#334155] no-underline transition-colors after:absolute after:inset-x-0 after:-inset-y-[3px] after:content-[''] hover:border-[#CBD5E1] hover:text-[#0F1728]"
            >
              {copy.vacationOpen(monthName(lenMonth, lang))}
              <ArrowRight size={12} className="shrink-0 text-[#475569]" />
            </Link>
          </>
        ) : null}
      </section>

      <HolidaySheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        copy={copy}
        breaks={pureBreaks}
        pickedKey={activePure?.chip.key ?? ""}
        onPick={(b) => {
          setPickedKey(b.chip.key);
          setSheetOpen(false);
          trackGaEvent("holiday_sheet_select", {
            holiday: b.chip.key,
            week: b.chip.week,
            days: b.days,
            leave_days: 0,
            lang,
          });
        }}
      />
    </>
  );
}

/** the three city rows of a holiday / PTO break — Toss two-column row, green 맑음 badge */
function PlaceList({
  picks,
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
}: {
  picks: HolidayPick[];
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
}) {
  const ko = lang === "ko";
  return (
    <ul className="m-0 mt-[5px] grid list-none grid-cols-1 gap-[4px] p-0">
      {picks.length === 0
        ? [0, 1, 2].map((i) => (
            <li key={i} aria-hidden="true" className="h-[43px] rounded-[12px] border border-[#F3E2C4] bg-white/70" />
          ))
        : null}
      {picks.map((p) => {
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
          <li key={p.slug} data-slug={p.slug} data-segment={p.segment}>
            <Link
              href={href}
              onClick={() => trackGaEvent("holiday_city_click", track(p))}
              className="flex items-center gap-[8px] rounded-[12px] border border-[#F3E2C4] bg-white px-[10px] py-[5px] no-underline transition-colors hover:border-[#E0BF83]"
            >
              <span className="flex min-w-0 flex-1 items-center gap-[6px]">
                <CountryFlag cc={c.cc} className="shrink-0 text-[17px] leading-none" />
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-extrabold leading-[1.25] tracking-[-0.03em] text-[#0F1728]">
                    {name}
                  </span>
                  {country ? (
                    <span className="mt-[1px] block truncate text-[11px] font-semibold leading-[1.2] tracking-[-0.01em] text-[#475569]">
                      {country}
                    </span>
                  ) : null}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="flex items-center justify-end gap-[5px]">
                  <span
                    className={`whitespace-nowrap font-extrabold leading-none tracking-[-0.01em] text-[#0F1728] tnum ${
                      ko ? "text-[11.5px]" : "text-[11px] min-[390px]:text-[11.5px]"
                    }`}
                  >
                    {copy.holidayRain(p.rain)} · {copy.holidayHigh(tempValue(p.tmax, unit))}
                  </span>
                  <span className="inline-flex shrink-0 items-center rounded-[6px] bg-[#ECFDF3] px-[5px] py-[2px] text-[10px] font-bold leading-none tracking-[-0.01em] text-[#027A48]">
                    {copy.holidaySunny}
                  </span>
                </span>
                {delta ? (
                  <span className="mt-[2px] block whitespace-nowrap text-[10.5px] font-semibold leading-[1.25] tracking-[-0.01em] text-[#475569] tnum">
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

/** 기간 선택 rows — the same Toss two-column row: 쾌적도 N점 + 맑음 badge, 쾌적도/비일수 line */
function VacationList({
  picks,
  cityIndex,
  lang,
  ko,
  unit,
  copy,
  base,
  from,
  mounted,
  head,
  onTrack,
}: {
  picks: VacationPick[];
  cityIndex: CityIndexEntry[];
  lang: Lang;
  ko: boolean;
  unit: "c" | "f";
  copy: HomeCopy;
  base: string;
  from: string;
  mounted: boolean;
  head: string;
  onTrack: (p: VacationPick) => void;
}) {
  return (
    <ol aria-label={head} className="m-0 mt-[4px] grid list-none grid-cols-1 gap-[4px] p-0">
      {picks.length === 0
        ? [0, 1, 2].map((i) => (
            <li key={i} aria-hidden="true" className="h-[41px] rounded-[12px] border border-[#F3E2C4] bg-white/70" />
          ))
        : null}
      {picks.map((p) => {
        const c = cityIndex[p.idx];
        if (!c) return null;
        const { name, country } = placeOf(c, lang);
        const href = mounted ? `${base}/city/${p.slug}?w=${p.week}&from=${from}` : `${base}/city/${p.slug}`;
        return (
          <li key={p.slug} data-slug={p.slug} data-week={p.week} data-region={c.region}>
            <Link
              href={href}
              onClick={() => onTrack(p)}
              className="flex items-center gap-[8px] rounded-[12px] border border-[#F3E2C4] bg-white px-[10px] py-[3px] no-underline transition-colors hover:border-[#E0BF83]"
            >
              <span className="flex min-w-0 flex-1 items-center gap-[6px]">
                <CountryFlag cc={c.cc} className="shrink-0 text-[17px] leading-none" />
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-extrabold leading-[1.25] tracking-[-0.03em] text-[#0F1728]">
                    {name}
                  </span>
                  {country ? (
                    <span className="mt-[1px] block truncate text-[11px] font-semibold leading-[1.2] tracking-[-0.01em] text-[#475569]">
                      {country}
                    </span>
                  ) : null}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="flex items-center justify-end gap-[5px]">
                  <span className="whitespace-nowrap text-[11.5px] font-extrabold leading-none tracking-[-0.01em] text-[#0F1728] tnum">
                    {copy.vacationComfort(p.comfort)}
                  </span>
                  <span className="inline-flex shrink-0 items-center rounded-[6px] bg-[#ECFDF3] px-[5px] py-[2px] text-[10px] font-bold leading-none tracking-[-0.01em] text-[#027A48]">
                    {copy.holidaySunny}
                  </span>
                </span>
                <span className="mt-[2px] block whitespace-nowrap text-[10.5px] font-semibold leading-[1.25] tracking-[-0.01em] text-[#475569] tnum">
                  {rainDaysText(p.rain, lang)} · {ko ? "낮" : "High"} {tempValue(p.hi, unit)}°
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
 * 1년 전체 연휴 — the bottom sheet behind `전체` (`All`).
 *
 * Every pure break in the next 12 months, nearest first: the holiday's name, its base
 * date range and days off (연차 0일 기준), and the widest way to take it with leave
 * (`최대 9일(연차 3일)`). A tap selects the break, closes the sheet, and the card
 * switches to its clearest places; the selected break shows in the card's chip row,
 * filled dark.
 */
function HolidaySheet({
  open,
  onClose,
  copy,
  breaks,
  pickedKey,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  copy: HomeCopy;
  breaks: HolidayBreak[];
  pickedKey: string;
  onPick: (b: HolidayBreak) => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={copy.holidaySheetTitle} subtitle={copy.holidaySheetSub}>
      <ul aria-label={copy.holidaySheetTitle} className="m-0 list-none p-0">
        {breaks.map((b) => {
          const c = b.chip;
          // the widest way to take the break — the last option (fewest leave first)
          const opts = c.options ?? [];
          const widest = opts.length ? opts[opts.length - 1] : null;
          const hasMax = Boolean(widest && b.option && widest.days > b.option.days);
          const span = b.option?.span ?? c.weekText;
          const on = c.key === pickedKey;
          return (
            <li key={c.key} className="border-b border-[#EFF3F8] last:border-b-0">
              <button
                type="button"
                data-holiday={c.key}
                data-holiday-week={c.week}
                aria-pressed={on}
                title={b.detail}
                onClick={() => onPick(b)}
                className={`flex w-full items-center justify-between gap-3 rounded-[12px] px-2 py-[8px] text-left transition-colors ${
                  on ? "bg-[#FFF6E3]" : "hover:bg-[#F7F9FC]"
                }`}
              >
                <span className="min-w-0">
                  <span className="flex min-w-0 items-center gap-[6px]">
                    <span className="truncate text-[14.5px] font-extrabold leading-[1.3] tracking-[-0.03em] text-[#0F1728]">
                      {c.label}
                    </span>
                    {on ? <i aria-hidden="true" className="block h-[5px] w-[5px] shrink-0 rounded-full bg-[#E59400]" /> : null}
                  </span>
                  <span className="mt-[2px] block text-[12px] font-semibold leading-[1.3] tracking-[-0.01em] text-[#475569] tnum">
                    {b.option
                      ? `${span} · ${copy.holidaySheetBase(b.days)}${hasMax && widest ? ` · ${copy.holidaySheetMax(widest.days, widest.leaveDays)}` : ""}`
                      : span}
                  </span>
                </span>
                {on ? (
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#0F1728"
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
