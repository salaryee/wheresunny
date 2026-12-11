"use client";

import { Fragment } from "react";
import { MONTHS_EN, MONTHS_KO, kstMonth, monthIndex, monthsFrom, weekOfMonth } from "@/lib/format";
import { BAND_BG, BAND_LEGEND, comfortBand } from "@/lib/comfort";
import type { City, Lang } from "@/lib/types";

/**
 * The whole year on one screen: 12 month rows × 5 week-of-month columns,
 * in Korean words rather than a W1–W4 axis. The rows start at the month it is now,
 * so the coming weeks are the first thing you see. Tap a cell to move to that week.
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
}: {
  city: City;
  lang: Lang;
  year: number;
  week: number;
  onPick: (w: number) => void;
  large?: boolean;
}) {
  const cells = new Map<string, { w: number; tone: keyof typeof BAND_BG; label: string }>();
  for (let w = 1; w <= 52; w++) {
    const m = monthIndex(w, year);
    const col = weekOfMonth(w, year);
    const band = comfortBand(city.weeks[w - 1].score);
    cells.set(`${m}-${col}`, { w, tone: band.tone, label: lang === "ko" ? band.ko : band.en });
  }
  const ordered = monthsFrom(kstMonth());
  const monthName = (m: number) => (lang === "ko" ? MONTHS_KO[m] : MONTHS_EN[m]);

  return (
    <div>
      <div className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 ${large ? "mb-3.5" : "mb-3"}`}>
        {BAND_LEGEND.map((l) => (
          <span
            key={l.tone}
            className={`inline-flex items-center gap-1.5 font-semibold text-[#475569] ${large ? "text-[12.5px]" : "text-[12px]"}`}
          >
            <i
              className={`inline-block rounded-[3.5px] ${BAND_BG[l.tone]} ${large ? "h-[12px] w-[12px]" : "h-[11px] w-[11px]"}`}
            />
            {lang === "ko" ? l.ko : l.en}
          </span>
        ))}
      </div>

      <div
        className={`grid items-center ${large ? "gap-x-[6px] gap-y-[6px]" : "gap-x-[5px] gap-y-[5px]"}`}
        style={{ gridTemplateColumns: `${large ? 40 : 34}px repeat(5, minmax(0, 1fr))` }}
        role="grid"
        aria-label={lang === "ko" ? "1년 주간 날씨 한눈에 보기" : "The year's weekly weather at a glance"}
      >
        <span aria-hidden="true" />
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className="text-center text-[12px] font-semibold leading-none text-[#475569]">
            {lang === "ko" ? `${n}주` : `wk ${n}`}
          </span>
        ))}
        {ordered.map((month) => (
          <Fragment key={month}>
            <span
              className={`whitespace-nowrap font-bold leading-none text-[#334155] ${
                large ? "text-[13.5px]" : "text-[13px]"
              }`}
            >
              {monthName(month)}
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
                  aria-label={`${monthName(month)} ${lingua(lang, col)} · ${cell.label}`}
                  aria-current={on ? "true" : undefined}
                  className={`${BAND_BG[cell.tone]} ${
                    large ? "h-[28px] rounded-[8px]" : "h-[22px] rounded-[6px]"
                  } ${on ? "outline outline-2 outline-offset-1 outline-[#0F1728]" : ""}`}
                />
              );
            })}
          </Fragment>
        ))}
      </div>
    </div>
  );
}

function lingua(lang: Lang, col: number): string {
  return lang === "ko" ? `${col}주` : `week ${col}`;
}
