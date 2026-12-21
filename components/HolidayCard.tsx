"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { trackGaEvent } from "@/lib/ga";
import {
  fallbackHolidayChips,
  holidayChipsFromFile,
  holidayChipsSignature,
  pickHolidayCities,
  type HolidayChip,
  type HolidayTable,
} from "@/lib/holiday-picks";
import { HOLIDAY_FILE_MISSING } from "@/lib/holidays";
import type { HomeCopy } from "@/lib/home-copy";
import type { CityIndexEntry } from "@/lib/home-types";
import { placeOf } from "@/lib/labels";
import { heatIndexC, tempValue } from "@/lib/origin";
import type { Lang, Series } from "@/lib/types";
import { ArrowRight } from "./ArrowRight";
import { CountryFlag } from "./CountryFlag";
import { useUnit } from "./UnitProvider";
import { useHolidayFile } from "./useHolidays";

/**
 * 다음 연휴에 가장 맑은 곳 — the hero's follow-up question: "the holiday is set,
 * where do I go?"
 *
 * Three holiday chips over three rows: two short-haul places and one long-haul place,
 * picked from the same 52-week cells every other screen draws (lib/holiday-table.ts).
 * One row is one conclusion line (the city) and one key-number line (rainy days · high ·
 * feels-like against the reader's departure), the same shape in Korean and English.
 * Pills and rows never print an internal week number: the chips say 설 연휴 / Early Feb.
 *
 * The calendar is the reader's own: the Korean home keeps its three fixed holidays
 * (설 · 5월 · 추석 from KR.json); the English home reads the departure country's
 * holiday file after geo resolves and falls back to three season weeks when the
 * country has none. Everything is computed from props that already rode with the
 * page — no request on a chip tap.
 */
export function HolidayCard({
  lang,
  copy,
  base,
  from,
  mounted,
  cityIndex,
  initialChips,
  table,
  initialOrigin,
}: {
  lang: Lang;
  copy: HomeCopy;
  base: string;
  from: string;
  mounted: boolean;
  cityIndex: CityIndexEntry[];
  initialChips: HolidayChip[];
  table: HolidayTable;
  initialOrigin: { slug: string; series: Series };
}) {
  const ko = lang === "ko";
  const { unit } = useUnit();
  const [chips, setChips] = useState<HolidayChip[]>(initialChips);
  const [pickedKey, setPickedKey] = useState<string>(initialChips[0]?.key ?? "");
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
    setChips((prev) => (holidayChipsSignature(prev) === holidayChipsSignature(next) ? prev : next));
    setPickedKey((prev) => (next.some((c) => c.key === prev) ? prev : next[0].key));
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

  const chip = chips.find((c) => c.key === pickedKey) ?? chips[0];
  const week = chip?.week ?? 0;

  useEffect(() => {
    if (!week || activeTable[week] || askedTable.current) return;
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
  }, [week, activeTable]);

  const picks = useMemo(
    () =>
      week && originCity && activeTable[week]
        ? pickHolidayCities(activeTable, week, cityIndex, lang, from, originRegion)
        : [],
    [activeTable, week, cityIndex, lang, from, originRegion, originCity]
  );
  const originSeries = seriesBySlug[from] ?? null;

  if (!chip) return null;

  return (
    <section
      aria-labelledby="holiday-picks"
      className="mx-auto mt-[14px] w-full max-w-2xl rounded-[18px] border border-[#F2D9A8] bg-[linear-gradient(180deg,#FFF9EC_0%,#FFFFFF_72%)] p-[12px] text-left shadow-[0_1px_2px_rgba(168,91,0,.07)] sm:p-[14px]"
    >
      <h2
        id="holiday-picks"
        className="m-0 text-[15.5px] font-extrabold leading-[1.3] tracking-[-0.035em] text-[#0F1728] [word-break:keep-all] sm:text-[17px]"
      >
        {copy.holidayTitle}
      </h2>

      {/* 42 px pills — a thumb-sized tap that still leaves the whole card inside 360×800.
          The pill reads only the holiday's name: no internal week code (w6, W19) on screen. */}
      <div role="group" aria-label={ko ? "연휴 선택" : "Choose a holiday"} className="mt-[8px] flex flex-wrap gap-[5px]">
        {chips.map((c) => {
          const on = c.key === chip.key;
          return (
            <button
              key={c.key}
              type="button"
              aria-pressed={on}
              title={c.name}
              onClick={() => {
                setPickedKey(c.key);
                trackGaEvent("holiday_chip_click", { holiday: c.key, week: c.week, lang });
              }}
              className={`inline-flex h-[42px] max-w-full shrink-0 items-center justify-center rounded-full border px-[10px] text-[11.5px] leading-none tracking-[-0.02em] transition-colors tnum ${
                on
                  ? "border-[#0F1728] bg-[#0F1728] text-white shadow-[0_2px_8px_rgba(15,23,40,.16)]"
                  : "border-[#EDD9B5] bg-white text-[#334155] hover:border-[#D9B878]"
              }`}
            >
              {/* no ellipsis: a long public-holiday name wraps the pill row, never clips the word */}
              <span className="whitespace-nowrap font-extrabold">{c.label}</span>
            </button>
          );
        })}
      </div>

      <p className="m-0 mt-[6px] text-[11px] font-semibold leading-[1.3] tracking-[-0.01em] text-[#8A6413] tnum [word-break:keep-all]">
        {chip.name} · {chip.weekText}
      </p>

      <ul className="m-0 mt-[6px] grid list-none grid-cols-1 gap-[5px] p-0">
        {picks.length === 0
          ? [0, 1, 2].map((i) => (
              <li
                key={i}
                aria-hidden="true"
                className="h-[49px] rounded-[12px] border border-[#F3E2C4] bg-white/70"
              />
            ))
          : null}
        {picks.map((p) => {
          const c = cityIndex[p.idx];
          const { name, country } = placeOf(c, lang);
          const ok = originSeries && week > 0 && originSeries.tmax[week - 1] !== undefined;
          const rainDelta = ok ? Math.round((p.rain - originSeries!.rain[week - 1]) * 10) / 10 : 0;
          const hiDelta = ok
            ? Math.round(heatIndexC(p.tmax, p.rh) - heatIndexC(originSeries!.tmax[week - 1], originSeries!.rh[week - 1]))
            : 0;
          const delta = ok ? copy.holidayDelta(originName, rainDelta, hiDelta) : "";
          const href = mounted
            ? `${base}/city/${p.slug}?w=${week}${from ? `&from=${from}` : ""}`
            : `${base}/city/${p.slug}`;
          return (
            <li key={p.slug}>
              <Link
                href={href}
                onClick={() =>
                  trackGaEvent("holiday_city_click", {
                    city_slug: p.slug,
                    week,
                    holiday: chip.key,
                    from,
                    segment: p.segment,
                    lang,
                  })
                }
                className="flex flex-col rounded-[12px] border border-[#F3E2C4] bg-white px-[10px] py-[6px] no-underline transition-colors hover:border-[#E0BF83]"
              >
                {/* conclusion line: the city (the answer); the arrow sits here so the number
                    line below gets the full card width in both languages */}
                <span className="flex min-w-0 items-center gap-[5px]">
                  <CountryFlag cc={c.cc} className="shrink-0 text-[15px] leading-none" />
                  <span className="min-w-0 shrink truncate text-[14px] font-extrabold leading-[1.3] tracking-[-0.03em] text-[#0F1728]">
                    {name}
                  </span>
                  {ko && country ? (
                    <span className="min-w-0 shrink truncate text-[11px] font-semibold leading-[1.3] tracking-[-0.01em] text-[#64748B]">
                      {country}
                    </span>
                  ) : null}
                  <ArrowRight size={11} className="ml-auto shrink-0 self-center text-[#A3ADBB]" />
                </span>
                {/* key numbers line: rainy days · high · feels-like vs the departure — one
                    line for both languages (EN steps down 0.5 px at 360 so Los Angeles fits) */}
                <span
                  className={`mt-[2px] flex flex-wrap items-center gap-x-[3px] font-semibold leading-[1.35] tracking-[-0.01em] text-[#334155] tnum ${
                    ko ? "text-[11.5px]" : "text-[11px] min-[390px]:text-[11.5px]"
                  }`}
                >
                  <span className="whitespace-nowrap font-extrabold text-[#0F1728]">{copy.holidayRain(p.rain)}</span>
                  <i aria-hidden="true" className="block h-[3px] w-[3px] shrink-0 rounded-full bg-[#94A3B8]" />
                  <span className="whitespace-nowrap font-extrabold text-[#0F1728]">
                    {copy.holidayHigh(tempValue(p.tmax, unit))}
                  </span>
                  {delta ? (
                    <>
                      <i aria-hidden="true" className="block h-[3px] w-[3px] shrink-0 rounded-full bg-[#94A3B8]" />
                      <span className="whitespace-nowrap text-[#475569]">{delta}</span>
                    </>
                  ) : null}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
