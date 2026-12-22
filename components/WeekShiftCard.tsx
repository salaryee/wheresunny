"use client";

import { useMemo } from "react";
import { monthIndex, toUnit, weekYear } from "@/lib/format";
import { gradeOf, gradeToneClass } from "@/lib/comfort";
import { weekShort } from "@/lib/city-week";
import { seasonFor } from "@/lib/seasons";
import { holidaysInWeek, holidayShortName, type HolidayFile } from "@/lib/holidays";
import { CountryFlag } from "./CountryFlag";
import { WeatherGlyph } from "./WeatherGlyph";
import type { CityTexts } from "@/lib/city-copy";
import type { City, Lang, Unit } from "@/lib/types";

/**
 * TOP 1 — what the week before and after the selected week actually change.
 *
 * Five rows (−2, −1, the selected week, +1, +2) from the same 52 weekly cells the
 * chart draws: rainy days, mm, day/night temperature and the grade. Each row is a
 * button that selects that week. The reader's own holiday weeks (their departure
 * country's public holidays) and the destination's holidays, where the holiday file
 * exists, sit as small badges on the row they fall on; the month's season index
 * (TourismAPI arrivals, data/seasons.json) is a badge on the header.
 *
 * Under the rows, one line says the useful thing in a choice, not an order:
 * "연휴 겹침 · 1주 뒤로 옮기면 비 -0.5일". Nothing is estimated — every number is
 * the 10-year weekly normal the rest of the screen shows.
 */

const OFFSETS = [-2, -1, 0, 1, 2] as const;

function wrapWeek(w: number): number {
  return ((w - 1 + 52) % 52) + 1;
}

function rainDeltaText(v: number, lang: Lang): string {
  const r = Math.round(v * 10) / 10;
  if (r === 0) return lang === "ko" ? "0일" : "0 d";
  return lang === "ko" ? `${r > 0 ? "+" : "-"}${Math.abs(r).toFixed(1)}일` : `${r > 0 ? "+" : "-"}${Math.abs(r).toFixed(1)} d`;
}

function tempDeltaText(v: number): string {
  if (v === 0) return "0°";
  return `${v > 0 ? "+" : "-"}${Math.abs(v)}°`;
}

type Row = {
  off: number;
  w: number;
  year: number;
  rain: number;
  mm: number;
  tmax: number;
  tmin: number;
  tone: ReturnType<typeof gradeOf>["tone"];
  bandKo: string;
  bandEn: string;
  originHol: { name: string; long: boolean } | null;
  destHol: { name: string; long: boolean } | null;
  rainDiff: number;
  hiDiff: number;
};

export function WeekShiftCard({
  city,
  week,
  year,
  lang,
  unit,
  texts: s,
  originHoliday,
  originCode,
  destHoliday,
  destCode,
  onPick,
}: {
  city: City;
  week: number;
  year: number;
  lang: Lang;
  unit: Unit;
  texts: CityTexts;
  originHoliday: HolidayFile | null;
  originCode: string | null;
  destHoliday: HolidayFile | null;
  destCode: string;
  onPick: (w: number, off: number) => void;
}) {
  const ko = lang === "ko";
  const cur = city.weeks[week - 1];

  const rows = useMemo<Row[]>(() => {
    return OFFSETS.map((off) => {
      const w = wrapWeek(week + off);
      const wy = weekYear(w);
      const k = city.weeks[w - 1];
      const band = gradeOf(k.rain, k.mm, k.tmax);
      const oh = holidaysInWeek(originHoliday, wy, w);
      const dh = destHoliday ? holidaysInWeek(destHoliday, wy, w) : [];
      return {
        off,
        w,
        year: wy,
        rain: k.rain,
        mm: k.mm,
        tmax: k.tmax,
        tmin: k.tmin,
        tone: band.tone,
        bandKo: band.ko,
        bandEn: band.en,
        originHol: holidayShortName(oh, lang, originCode ?? ""),
        destHol: destCode !== (originCode ?? "") ? holidayShortName(dh, lang, destCode) : null,
        rainDiff: k.rain - cur.rain,
        hiDiff: toUnit(k.tmax, unit) - toUnit(cur.tmax, unit),
      };
    });
    // cur is city.weeks[week-1]; the dependency on week covers it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city, week, unit, lang, originHoliday, destHoliday, originCode, destCode]);

  const current = rows[2];

  /** the move among ±1, ±2 with the fewest rainy days (ties go to the nearer week) */
  const bestMove = useMemo(() => {
    let best: Row | null = null;
    for (const r of rows) {
      if (r.off === 0) continue;
      if (
        best === null ||
        r.rain < best.rain - 1e-9 ||
        (Math.abs(r.rain - best.rain) < 1e-9 && Math.abs(r.off) < Math.abs(best.off))
      ) {
        best = r;
      }
    }
    return best;
  }, [rows]);

  const isMin = useMemo(() => rows.every((r) => r.rain >= current.rain - 1e-9), [rows, current.rain]);

  /** a nearby holiday worth naming in the comment line: the nearest long one, else any */
  const nearHol = useMemo(() => {
    const cands = rows
      .filter((r) => r.off !== 0 && r.originHol)
      .sort((a, b) => Number(b.originHol?.long ?? false) - Number(a.originHol?.long ?? false) || Math.abs(a.off) - Math.abs(b.off));
    return cands[0] ?? null;
  }, [rows]);

  const state = seasonFor(city.season, monthIndex(week, year));
  const seasonText = state
    ? state.state === "peak"
      ? s.seasonPeak
      : state.state === "off"
        ? s.seasonOff
        : s.seasonNormal
    : null;
  const seasonClass =
    state?.state === "peak"
      ? "bg-[#FFF1D6] text-[#7A4700]"
      : state?.state === "off"
        ? "bg-[#EAF2FE] text-[#2C5F94]"
        : "bg-[#F1F5F9] text-[#475569]";

  const moveText =
    bestMove && bestMove.rainDiff <= -0.2
      ? s.shiftMove(
          s.shiftOffset(bestMove.off),
          rainDeltaText(bestMove.rainDiff, lang),
          bestMove.hiDiff === 0 ? s.shiftTempSame : tempDeltaText(bestMove.hiDiff)
        )
      : isMin
        ? s.shiftBest
        : s.shiftSimilar;

  const prefix = current.originHol
    ? { kind: "here" as const, text: s.shiftHolidayOverlap(current.originHol.name), cc: originCode }
    : nearHol?.originHol
      ? { kind: "near" as const, text: s.shiftHolidayNear(s.shiftOffset(nearHol.off), nearHol.originHol.name), cc: originCode }
      : null;

  return (
    <section
      aria-label={s.shiftTitle}
      className="rounded-[18px] border border-line bg-white px-[14px] pb-[13px] pt-[12px] shadow-[0_1px_2px_rgba(15,23,40,.04)] sm:px-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="m-0 min-w-0 text-[15px] font-extrabold leading-[1.3] tracking-[-0.035em] text-[#0F1728] [word-break:keep-all] sm:text-[16px]">
          {s.shiftTitle}
        </h2>
        {seasonText ? (
          <span
            className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-[8px] py-[3px] text-[11px] font-extrabold tracking-[-0.01em] ${seasonClass}`}
          >
            {seasonText}
          </span>
        ) : null}
      </div>
      <p className="mb-0 mt-[1px] text-[11.5px] font-semibold leading-[1.35] tracking-[-0.01em] text-[#475569] [word-break:keep-all]">
        {s.shiftSub}
      </p>

      <div className="mt-[7px] overflow-hidden rounded-[14px] border border-line-soft">
        {rows.map((r) => {
          const active = r.off === 0;
          const diffShown = !active && Math.abs(r.rainDiff) >= 0.05;
          return (
            <button
              key={r.off}
              type="button"
              onClick={() => {
                if (!active) onPick(r.w, r.off);
              }}
              aria-pressed={active}
              aria-label={active ? undefined : s.shiftAria(`${s.shiftOffset(r.off)} · ${weekShort(r.w, lang, r.year)}`)}
              className={`block w-full border-b border-line-soft px-[10px] py-[3px] text-left last:border-b-0 ${
                active ? "bg-[#F4F8FE]" : "bg-white"
              }`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-[5px]">
                  <span
                    className={`inline-flex h-[18px] shrink-0 items-center whitespace-nowrap rounded-full px-[6px] text-[11px] font-extrabold tracking-[-0.01em] ${
                      active ? "bg-[#0F1728] text-white" : "bg-[#F1F5F9] text-[#334155]"
                    }`}
                  >
                    {s.shiftOffset(r.off)}
                  </span>
                  <b className="min-w-0 truncate text-[12.5px] font-extrabold tracking-[-0.02em] text-[#0F1728]">
                    {weekShort(r.w, lang, r.year)}
                  </b>
                </span>
                <span
                  className={`inline-flex shrink-0 items-center gap-[4px] whitespace-nowrap text-[11.5px] font-bold tracking-[-0.01em] ${gradeToneClass(
                    r.rain,
                    r.mm,
                    r.tmax
                  )}`}
                >
                  <WeatherGlyph tone={r.tone} size={13} />
                  {ko ? r.bandKo : r.bandEn}
                </span>
              </span>

              <span className="mt-[1px] flex items-center justify-between gap-2 whitespace-nowrap text-[11.5px] font-semibold leading-[1.25] tracking-[-0.01em] text-[#475569] tnum">
                <span className="min-w-0">
                  {ko ? "비" : "Rain"} {r.rain.toFixed(1)}
                  {ko ? "일" : " d"}
                  {diffShown ? (
                    <b className={`font-extrabold ${r.rainDiff < 0 ? "text-[#0C7C58]" : "text-[#8A5200]"}`}>
                      {" "}({rainDeltaText(r.rainDiff, lang)})
                    </b>
                  ) : null}
                  <span className="text-[#5A6678]"> · {Math.round(r.mm)}mm</span>
                </span>
                <span className="shrink-0">
                  {ko ? "낮" : "High"} {toUnit(r.tmax, unit)}° · {ko ? "밤" : "Low"} {toUnit(r.tmin, unit)}°
                </span>
              </span>

              {r.originHol || r.destHol ? (
                <span className="mt-[2px] flex flex-wrap items-center gap-[4px]">
                  {r.originHol ? (
                    <span className="inline-flex max-w-full items-center gap-[3px] rounded-full bg-[#FFF1D6] px-[6px] py-[1px] text-[11px] font-bold leading-[1.25] text-[#7A4700]">
                      {originCode ? <CountryFlag cc={originCode} className="shrink-0 text-[11px] leading-none" /> : null}
                      <span className="min-w-0 [word-break:keep-all]">{r.originHol.name}</span>
                    </span>
                  ) : null}
                  {r.destHol ? (
                    <span className="inline-flex max-w-full items-center gap-[3px] rounded-full bg-[#EAF2FE] px-[6px] py-[1px] text-[11px] font-bold leading-[1.25] text-[#2C5F94]">
                      <CountryFlag cc={destCode} className="shrink-0 text-[11px] leading-none" />
                      <span className="min-w-0 [word-break:keep-all]">
                        {s.shiftLocal} · {r.destHol.name}
                      </span>
                    </span>
                  ) : null}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <p className="mb-0 mt-[7px] flex items-start gap-[5px] rounded-[12px] bg-[#F8FAFC] px-[10px] py-[5px] text-[11.5px] font-bold leading-[1.4] tracking-[-0.015em] text-[#334155] [word-break:keep-all]">
        <svg
          width="14"
          height="14"
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
          focusable="false"
          className="mt-[1px] shrink-0"
        >
          <path
            d="M10 2.5a5 5 0 0 0-3 9c.6.5 1 1.2 1 2h4c0-.8.4-1.5 1-2a5 5 0 0 0-3-9Z"
            fill="#FEF3C7"
            stroke="#B45309"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M8.2 16h3.6M8.8 18h2.4" stroke="#B45309" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
        <span className="min-w-0">
          {prefix ? (
            <>
              {prefix.cc ? <CountryFlag cc={prefix.cc} className="mr-[3px] inline-block align-[-1px] text-[12px] leading-none" /> : null}
              {prefix.text}
              {" · "}
            </>
          ) : null}
          {moveText}
        </span>
      </p>
    </section>
  );
}
