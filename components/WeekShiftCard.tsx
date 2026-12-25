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
  // one neutral status tone for every season state — colour is reserved for the page's
  // single highlighted conclusion block and the small sunny badge
  const seasonClass = "text-[#5A6678]";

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
      data-shift-card
      aria-label={s.shiftTitle}
      /* attached right under the selected-week panel: the same hairline the panel
         draws between its own blocks, so the two read as one block */
      className="mt-[12px] border-t border-[#F2F4F6] pt-[12px]"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="m-0 min-w-0 text-t18 font-extrabold leading-[1.3] text-[#0F1728] [word-break:keep-all]">
          {s.shiftTitle}
        </h2>
        {seasonText ? (
          <span
            className={`inline-flex shrink-0 items-center whitespace-nowrap text-t12 font-extrabold ${seasonClass}`}
          >
            {seasonText}
          </span>
        ) : null}
      </div>
      <p className="mb-0 mt-[1px] text-t12 font-semibold leading-[1.35] text-[#475569] [word-break:keep-all]">
        {s.shiftSub}
      </p>

      <div className="mt-[8px] divide-y divide-[#F2F4F6]">
        {rows.map((r) => {
          const active = r.off === 0;
          const diffShown = !active && Math.abs(r.rainDiff) >= 0.05;
          return (
            <button
              key={r.off}
              type="button"
              data-shift-row={r.off}
              onClick={() => {
                if (!active) onPick(r.w, r.off);
              }}
              aria-pressed={active}
              aria-label={active ? undefined : s.shiftAria(`${s.shiftOffset(r.off)} · ${weekShort(r.w, lang, r.year)}`)}
              className={`block w-full px-[8px] py-[7px] text-left ${
                active ? "rounded-[8px] bg-[#F2F4F6]" : "bg-white"
              }`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-[5px]">
                  <span
                    className={`inline-flex h-[20px] shrink-0 items-center whitespace-nowrap text-t12 leading-none ${
                      ko ? "w-[42px]" : "w-[68px]"
                    } ${active ? "font-extrabold text-[#0F1728]" : "font-bold text-[#5A6678]"}`}
                  >
                    {s.shiftOffset(r.off)}
                  </span>
                  <b className="min-w-0 truncate text-t14 font-extrabold text-[#0F1728]">
                    {weekShort(r.w, lang, r.year)}
                  </b>
                </span>
                <span
                  className={`inline-flex shrink-0 items-center gap-[4px] whitespace-nowrap text-t12 font-bold ${gradeToneClass(
                    r.rain,
                    r.mm,
                    r.tmax
                  )}`}
                >
                  <WeatherGlyph tone={r.tone} size={13} />
                  {ko ? r.bandKo : r.bandEn}
                </span>
              </span>

              <span className="mt-[1px] flex items-center justify-between gap-2 whitespace-nowrap text-t12 font-semibold leading-[1.25] text-[#475569] tnum">
                <span className="min-w-0">
                  {ko ? "비" : "Rain"} {r.rain.toFixed(1)}
                  {ko ? "일" : " d"}
                  {diffShown ? (
                    <b className={`font-extrabold ${r.rainDiff < 0 ? "text-[#027A48]" : "text-[#334155]"}`}>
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
                <span data-shift-hol-row={r.off} className="mt-[3px] flex flex-wrap items-center gap-[4px]">
                  {r.originHol ? (
                    <span
                      data-shift-hol="origin"
                      className="inline-flex max-w-full items-center gap-[3px] rounded-chip border border-[#FDE68A] bg-[#FFFBEB] px-[6px] py-[2px] text-t12 font-bold leading-[1.25] text-[#B45309]"
                    >
                      {originCode ? <CountryFlag cc={originCode} className="shrink-0 text-t12 leading-none" /> : null}
                      <span className="min-w-0 [word-break:keep-all]">{r.originHol.name}</span>
                    </span>
                  ) : null}
                  {r.destHol ? (
                    <span
                      data-shift-hol="dest"
                      className="inline-flex max-w-full items-center gap-[3px] rounded-chip border border-[#E5E8EB] bg-[#F7F8FA] px-[6px] py-[2px] text-t12 font-bold leading-[1.25] text-[#475569]"
                    >
                      <CountryFlag cc={destCode} className="shrink-0 text-t12 leading-none" />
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

      <p className="mb-0 mt-[8px] flex items-start gap-[5px] text-t12 font-bold leading-[1.4] text-[#B45309] [word-break:keep-all]">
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
              {prefix.cc ? <CountryFlag cc={prefix.cc} className="mr-[3px] inline-block align-[-1px] text-t12 leading-none" /> : null}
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
