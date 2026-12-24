"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { trackGaEvent } from "@/lib/ga";
import {
  fallbackHolidayChips,
  holidayChipsFromFile,
  holidayChipsSignature,
  holidayLines,
  pickHolidayCitiesSpan,
  type HolidayChip,
  type HolidayLine,
  type HolidayTable,
} from "@/lib/holiday-picks";
import { HOLIDAY_FILE_MISSING } from "@/lib/holidays";
import type { HomeCopy } from "@/lib/home-copy";
import type { CityIndexEntry } from "@/lib/home-types";
import { placeOf } from "@/lib/labels";
import type { Lang } from "@/lib/types";
import { CountryFlag } from "./CountryFlag";
import { Sheet } from "./Sheet";
import { useHolidayFile } from "./useHolidays";

/**
 * v10 (2026-12-24) 연휴 통합 카드 — the home's one holiday block.
 *
 * The v9 pair (`다가오는 연휴` = natural breaks only, `연차로 만드는 황금연휴` = a
 * separate PTO list) became ONE list: every public-holiday cluster in the next 12
 * months, in calendar order, with its bridge options folded into the same row.
 *
 *   · one cluster = one holiday (설 연휴 · 어린이날 연휴 · 추석 연휴 · 크리스마스 …),
 *     written as its name, followed by at most TWO lines:
 *       1. the natural line — the longest window that costs no leave (`3일 연휴 · 2/6–9`)
 *       2. the longest bridge line — the longest option that spends leave
 *          (`연차 3일 → 9일 · 2/6–14`); dropped when it buys no extra day
 *     A cluster with no natural window (부처님오신날 needs a day off) keeps its
 *     longest bridge as its single line.
 *   · each line is the link to the v10 holiday detail page
 *     `/ko/holiday/{key}?leave={0..3}` — the page that answers "이 연휴에 어디로
 *     갈까요?" with up to 20 cities from the whole 239-city set, re-ranked by the
 *     round-trip flight share of the break.
 *   · the first 5 clusters are listed on a phone (the 6th joins on sm+), and the
 *     full-width `1년치 전체 보기` toggle under the list opens the rest of the year.
 *   · the right end of every line is the no.1 preview (`1위 🇹🇭 치앙마이`), and since
 *     v10.1 it comes from the SAME calculation as the holiday detail page
 *     (`lib/holiday-detail.ts` `computeHolidayPicks`: 239 cities, the span mean over
 *     every week the window touches, the round-trip flight-share penalty). The server
 *     seed carries the default departure's tops (`computeHolidayTops`); another
 *     departure fetches /api/holiday-tops. A line's top therefore matches the first
 *     row of the detail page its link opens.
 *   · `기준 ⓘ` at the heading opens the thin bottom sheet with the three axes.
 *
 * Toss-flat rules are unchanged: rank/ink type, hairline #F2F4F6 dividers, no
 * score, no bar, no OS emoji.
 */

/** clusters listed on a phone before `1년치 전체 보기` (the 6th joins on sm+) */
const HOLIDAY_MOBILE_CLUSTERS = 5;
const HOLIDAY_DEFAULT_CLUSTERS = 6;

type HolidayCluster = {
  chip: HolidayChip;
  lines: HolidayLine[];
};

/** at most 2 lines per cluster: natural first, then the longest bridge that buys more days */
function clustersOf(chips: HolidayChip[]): HolidayCluster[] {
  return chips.map((chip) => ({ chip, lines: holidayLines(chip) }));
}

/** the no.1 preview city a line shows: only the slug and its cityIndex position */
type TopPreview = { slug: string; idx: number };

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
  tops,
  seedFrom,
}: {
  lang: Lang;
  copy: HomeCopy;
  base: string;
  from: string;
  mounted: boolean;
  cityIndex: CityIndexEntry[];
  /** the nearest breaks — kept for the page contract (v10 uses allChips for the list) */
  initialChips: HolidayChip[];
  /** every break in the next 12 months */
  initialAllChips?: HolidayChip[];
  table: HolidayTable;
  /** v10.1: `${chip.key}|${leaveDays}` → no.1 slug from the seed's departure (`seedFrom`) */
  tops?: Record<string, string>;
  /** the departure the server seed's tops were computed from */
  seedFrom?: string;
}) {
  const [allChips, setAllChips] = useState<HolidayChip[]>(
    initialAllChips && initialAllChips.length ? initialAllChips : initialChips
  );
  const [showAll, setShowAll] = useState(false);
  const [criteriaOpen, setCriteriaOpen] = useState(false);

  // the page carries only its first weeks; any other week asks /api/holiday-picks once
  const [fullTable, setFullTable] = useState<HolidayTable | null>(null);
  const askedTable = useRef(false);
  const activeTable = fullTable ?? table;

  // v10.1: another departure than the seed's asks /api/holiday-tops — the same
  // computeHolidayPicks the detail page runs, so the preview stays in agreement
  const [remoteTops, setRemoteTops] = useState<Record<string, string> | null>(null);
  const remoteFrom = useRef<string | null>(null);
  useEffect(() => {
    if (!seedFrom || from === seedFrom) {
      setRemoteTops(null);
      remoteFrom.current = null;
      return;
    }
    if (remoteFrom.current === from) return;
    let live = true;
    fetch(`/api/holiday-tops?lang=${lang}&from=${encodeURIComponent(from)}`)
      .then((r) => (r.ok ? (r.json() as Promise<{ ok: boolean; from: string; tops?: Record<string, string> }>) : null))
      .then((d) => {
        if (!live || !d?.tops) return;
        remoteFrom.current = d.from;
        setRemoteTops(d.tops);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [from, lang, seedFrom]);
  /** the tops for this departure: the seed's, the fetched ones, or null while they load */
  const activeTops: Record<string, string> | null = useMemo(() => {
    if (!seedFrom || from === seedFrom) return tops ?? {};
    return remoteFrom.current === from ? remoteTops : null;
  }, [from, seedFrom, tops, remoteTops]);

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

  /** every cluster in the next 12 months, in calendar order, at most 2 lines each */
  const clusters = useMemo(() => clustersOf(allChips), [allChips]);

  /** every week the visible lines touch — one missing week fetches the full table */
  const missingWeek =
    clusters
      .flatMap((c) => c.lines.flatMap((l) => l.weeks))
      .find((w) => w > 0 && !activeTable[w]) ?? 0;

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
   * each line's no.1 preview city — v10.1: the detail page's own calculation
   * (`computeHolidayTops`, keyed by the link's `leaveDays`). Only while another
   * departure's tops are in flight (or for a fallback chip with no option) does the
   * older table picker stand in.
   */
  const previews = useMemo(() => {
    const out: Record<string, TopPreview | undefined> = {};
    if (!originCity) return out;
    for (const c of clusters) {
      for (const line of c.lines) {
        const key = `${c.chip.key}|${line.leaveDays}`;
        const slug = activeTops?.[key];
        if (slug) {
          const idx = cityIndex.findIndex((x) => x.slug === slug);
          if (idx >= 0) {
            out[key] = { slug, idx };
            continue;
          }
        }
        // the tops for this departure are in hand: a missing key is a fallback chip
        if (activeTops && line.option) continue;
        if (!line.weeks.length) continue;
        const picks = pickHolidayCitiesSpan(
          activeTable,
          line.weeks,
          cityIndex,
          lang,
          from,
          originRegion,
          line.days || undefined,
          1
        );
        const p = picks[0];
        if (p) out[key] = { slug: p.slug, idx: p.idx };
      }
    }
    return out;
  }, [clusters, activeTable, activeTops, cityIndex, lang, from, originRegion, originCity]);

  const hiddenCount = Math.max(0, clusters.length - HOLIDAY_DEFAULT_CLUSTERS);
  const toggleAll = () => {
    setShowAll((v) => !v);
    trackGaEvent("holiday_more_click", { open: !showAll, total: clusters.length, lang });
  };

  return (
    <>
      <section aria-labelledby="holiday-picks" data-section="holiday" data-holiday-unified className="mt-[18px] w-full text-left">
        <div className="flex items-center justify-between gap-[8px]">
          <h2
            id="holiday-picks"
            className="m-0 min-w-0 text-t18 font-extrabold leading-[1.3] text-[#0F1728] [word-break:keep-all]"
          >
            {copy.sectionHolidayTitle}
          </h2>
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

        <ul aria-label={copy.holidayListAria} data-holiday-list className="m-0 mt-[8px] list-none p-0">
          {clusters.map((c, ci) => {
            const hiddenWhenCollapsed =
              showAll ? "" : ci >= HOLIDAY_DEFAULT_CLUSTERS ? "hidden" : ci === HOLIDAY_DEFAULT_CLUSTERS - 1 ? "hidden sm:block" : "";
            const chipTitle = lang === "ko" ? c.chip.label : c.chip.label;
            return (
              <li
                key={c.chip.key}
                data-holiday-cluster={c.chip.key}
                data-lines={c.lines.length}
                data-week={c.chip.week}
                className={`border-b border-[#F2F4F6] pb-[2px] pt-[9px] last:border-b-0 ${hiddenWhenCollapsed}`}
              >
                <h3
                  data-holiday-cluster-title
                  className="m-0 px-[2px] text-t14 font-extrabold leading-[1.3] text-[#0F1728] [word-break:keep-all]"
                >
                  {chipTitle}
                </h3>
                <ul data-holiday-lines className="m-0 list-none p-0">
                  {c.lines.map((line) => {
                    const option = line.option;
                    const top = previews[`${c.chip.key}|${line.leaveDays}`];
                    const topCity = top ? cityIndex[top.idx] : undefined;
                    const naturalTitle =
                      option?.title && option.title !== c.chip.label
                        ? option.title
                        : line.days
                          ? copy.holidayBreakDays(line.days)
                          : c.chip.short ?? c.chip.label;
                    const title = line.kind === "natural" ? naturalTitle : copy.holidayBridgeLine(line.leaveDays, line.days);
                    const meta = option
                      ? line.kind === "natural"
                        ? copy.holidayRowMeta(option.span, line.days)
                        : copy.holidayBridgeMeta(option.span, line.leaveDays)
                      : c.chip.detail ?? c.chip.weekText;
                    const href = mounted
                      ? `${base}/holiday/${c.chip.key}?leave=${line.leaveDays}${from ? `&from=${from}` : ""}`
                      : `${base}/holiday/${c.chip.key}?leave=${line.leaveDays}`;
                    return (
                      <li key={`${c.chip.key}-${line.kind}`} data-holiday-line={line.kind} data-leave-days={line.leaveDays} data-days={line.days}>
                        <Link
                          href={href}
                          data-holiday-link={c.chip.key}
                          data-option={option?.key ?? ""}
                          onClick={() =>
                            trackGaEvent("holiday_city_click", {
                              holiday: c.chip.key,
                              option: option?.key,
                              leave_days: line.leaveDays,
                              days: line.days,
                              week: line.weeks[0] ?? c.chip.week,
                              mode: "holiday_detail",
                              from,
                              lang,
                            })
                          }
                          title={option?.detail ?? c.chip.detail}
                          className="flex w-full items-center justify-between gap-[8px] rounded-control px-[2px] py-[8px] text-left no-underline transition-colors hover:bg-[#F7F8FA] active:bg-[#F2F4F6]"
                        >
                          <span className="flex min-w-0 flex-1 flex-col">
                            <span
                              data-holiday-line-title
                              className="block truncate text-t14 font-bold leading-[1.3] text-[#0F1728]"
                            >
                              {title}
                            </span>
                            <span
                              data-holiday-line-meta
                              className="mt-[2px] block truncate text-t12 font-semibold leading-[1.35] text-[#64748B] tnum"
                            >
                              {meta}
                            </span>
                          </span>
                          <span className="flex shrink-0 items-center gap-[5px]">
                            {topCity ? (
                              <span data-holiday-top={top?.slug} className="flex items-center gap-[4px]">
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
                              className="shrink-0 text-[#64748B]"
                            >
                              <path d="M9 5.5 15.5 12 9 18.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </li>
            );
          })}
        </ul>

        {clusters.length > HOLIDAY_DEFAULT_CLUSTERS ? (
          <button
            type="button"
            data-more="holiday"
            aria-expanded={showAll}
            onClick={toggleAll}
            className="mt-[4px] flex h-[46px] w-full items-center justify-center gap-[3px] border-t border-[#F2F4F6] text-t14 font-bold text-[#475569] transition-colors hover:text-[#0F1728]"
          >
            <span>{showAll ? copy.showLess : copy.holidayShowAllYear}</span>
            <svg
              width="11"
              height="11"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className={`shrink-0 transition-transform ${showAll ? "rotate-180" : ""}`}
            >
              <path d="M5.5 9.5 12 16l6.5-6.5" stroke="#475569" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        ) : null}
        <span data-holiday-hidden-count className="sr-only" aria-hidden="true">
          {hiddenCount}
        </span>
      </section>

      {/* `기준 ⓘ` — 얇은 바텀시트: 가중치 · 자격 가드 · 비행시간 추정 3줄 (닫기 × · 바깥 클릭 · Esc) */}
      <Sheet open={criteriaOpen} onClose={() => setCriteriaOpen(false)} title={copy.holidayCriteriaTitle}>
        <ul data-holiday-criteria-list className="m-0 list-none p-0 pb-[6px]">
          {copy.holidayCriteriaAxes.map((axis) => (
            <li key={axis.title} className="border-b border-[#F2F4F6] py-[12px] last:border-b-0 [word-break:keep-all]">
              <span className="block text-t14 font-extrabold leading-[1.4] text-[#0F1728]">{axis.title}</span>
              <span className="mt-[2px] block text-t12 font-semibold leading-[1.45] text-[#475569]">{axis.desc}</span>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}

export { ToneMiniIcon } from "./ToneMiniIcon";
