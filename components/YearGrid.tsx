"use client";

import { Fragment } from "react";
import { MONTHS_EN, MONTHS_KO, kstMonth, monthIndex, monthsFrom, weekOfMonth } from "@/lib/format";
import { BAND_BG, BAND_LEGEND, gradeOf } from "@/lib/comfort";
import { seasonFor, seasonDotClass } from "@/lib/seasons";
import { WeatherGlyph } from "./WeatherGlyph";
import type { City, Lang } from "@/lib/types";

/**
 * The whole year on one screen: 12 month rows × 5 week-of-month columns,
 * in Korean words rather than a W1–W4 axis. The rows start at the month it is now,
 * so the coming weeks are the first thing you see. Tap a cell to move to that week.
 *
 * Each cell carries its grade colour and a mini weather icon, so the grid reads
 * without the legend. A dot beside a month name is that country's season: orange
 * when arrivals peak, blue when the month is quiet.
 *
 * A week that overlaps the reader's own public holidays turns the whole cell into
 * the pale red of a calendar holiday (wash #FFE8EA, 1px #FCA5A5 edge) instead of
 * carrying a 6px dot: the dot was easy to miss at 26px and told you nothing about
 * which weeks to plan around. The grade still reads from the icon — every glyph
 * outline clears 4:1 on the wash (#C2410C 4.43:1, #64748B 4.08:1, #475569 6.49:1,
 * #2563EB 4.43:1), checked in the same contrast pass as the normal cells.
 *
 * `large` is the city screen's version: the grid is the main way into a week there,
 * so the squares and the month names grow, while the home/compare version stays compact.
 */
export function YearGrid({
  city,
  lang,
  year,
  week,
  onPick,
  large = false,
  holidayWeeks,
  holidayLabel = "",
}: {
  city: City;
  lang: Lang;
  year: number;
  week: number;
  onPick: (w: number) => void;
  large?: boolean;
  /** weeks that overlap the reader's own public holidays */
  holidayWeeks?: Set<number>;
  holidayLabel?: string;
}) {
  const cells = new Map<string, { w: number; tone: keyof typeof BAND_BG; label: string }>();
  for (let w = 1; w <= 52; w++) {
    const m = monthIndex(w, year);
    const col = weekOfMonth(w, year);
    const band = gradeOf(city.weeks[w - 1].rain, city.weeks[w - 1].mm, city.weeks[w - 1].tmax);
    cells.set(`${m}-${col}`, { w, tone: band.tone, label: lang === "ko" ? band.ko : band.en });
  }
  const ordered = monthsFrom(kstMonth());
  const monthName = (m: number) => (lang === "ko" ? MONTHS_KO[m] : MONTHS_EN[m]);
  const hasSeason = Array.isArray(city.season);

  return (
    <div>
      <div className={`flex flex-wrap items-center gap-x-2.5 gap-y-2 ${large ? "mb-3.5" : "mb-3"}`}>
        {BAND_LEGEND.map((l) => (
          <span
            key={l.tone}
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#475569]"
          >
            <i
              className={`grid place-items-center rounded-[4px] ${BAND_BG[l.tone]} ${
                large ? "h-[18px] w-[18px]" : "h-[16px] w-[16px]"
              }`}
            >
              <WeatherGlyph tone={l.tone} size={large ? 15 : 14} />
            </i>
            {lang === "ko" ? l.ko : l.en}
          </span>
        ))}
        {holidayWeeks && holidayWeeks.size > 0 && holidayLabel ? (
          <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#475569]">
            <i
              aria-hidden="true"
              className={`inline-block rounded-[4px] border border-[#FCA5A5] bg-[#FFE8EA] ${
                large ? "h-[15px] w-[15px]" : "h-[14px] w-[14px]"
              }`}
            />
            {holidayLabel}
          </span>
        ) : null}
      </div>

      <div
        className={`grid items-center ${large ? "gap-x-[6px] gap-y-[7px]" : "gap-x-[5px] gap-y-[5px]"}`}
        style={{ gridTemplateColumns: `${hasSeason ? (large ? 46 : 40) : large ? 40 : 34}px repeat(5, minmax(0, 1fr))` }}
        role="grid"
        aria-label={lang === "ko" ? "1년 주간 날씨 한눈에 보기" : "The year's weekly weather at a glance"}
      >
        <span aria-hidden="true" />
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className="text-center text-[12px] font-semibold leading-none text-[#475569]">
            {lang === "ko" ? `${n}주` : `wk ${n}`}
          </span>
        ))}
        {ordered.map((month) => {
          const season = seasonFor(city.season, month);
          return (
            <Fragment key={month}>
              <span
                className={`flex items-center gap-[3px] whitespace-nowrap font-bold leading-none text-[#334155] ${
                  large ? "text-[13.5px]" : "text-[13px]"
                }`}
              >
                {monthName(month)}
                {season && season.state !== "normal" ? (
                  <i
                    aria-hidden="true"
                    title={`${monthName(month)} ${lang === "ko" ? (season.state === "peak" ? "성수기" : "비수기") : season.state === "peak" ? "peak season" : "off season"}`}
                    className={`inline-block h-[5px] w-[5px] shrink-0 rounded-full ${seasonDotClass(season.state)}`}
                  />
                ) : null}
              </span>
              {[1, 2, 3, 4, 5].map((col) => {
                const cell = cells.get(`${month}-${col}`);
                if (!cell) return <span key={col} aria-hidden="true" />;
                const on = cell.w === week;
                return (
                  <button
                    key={col}
                    type="button"
                    onClick={() => onPick(cell.w)}
                    aria-label={`${monthName(month)} ${lingua(lang, col)} · ${cell.label}${
                      holidayWeeks?.has(cell.w) ? (lang === "ko" ? " · 내 나라 공휴일" : " · your holiday") : ""
                    }`}
                    aria-current={on ? "true" : undefined}
                    className={`relative grid place-items-center ${
                      holidayWeeks?.has(cell.w)
                        ? "border border-[#FCA5A5] bg-[#FFE8EA]"
                        : `border border-transparent ${BAND_BG[cell.tone]}`
                    } ${large ? "h-[34px] rounded-[9px]" : "h-[26px] rounded-[7px]"} ${
                      on ? "outline outline-2 outline-offset-1 outline-[#0F1728]" : ""
                    }`}
                  >
                    <WeatherGlyph tone={cell.tone} size={large ? 19 : 16} />
                  </button>
                );
              })}
            </Fragment>
          );
        })}
      </div>

      {hasSeason ? (
        <p className="mb-0 mt-[11px] flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-semibold text-[#475569]">
          <span className="inline-flex items-center gap-[5px]">
            <i className="inline-block h-[5px] w-[5px] rounded-full bg-[#D97706]" />
            {lang === "ko" ? "성수기" : "Peak season"}
          </span>
          <span className="inline-flex items-center gap-[5px]">
            <i className="inline-block h-[5px] w-[5px] rounded-full bg-[#7FA6CC]" />
            {lang === "ko" ? "비수기" : "Off season"}
          </span>
          <span>{lang === "ko" ? "월별 · 국가 방문객 지수" : "by month · country arrivals"}</span>
        </p>
      ) : null}
    </div>
  );
}

function lingua(lang: Lang, col: number): string {
  return lang === "ko" ? `${col}주` : `week ${col}`;
}
