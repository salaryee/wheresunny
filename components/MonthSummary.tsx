"use client";

import { MONTHS_EN, MONTHS_KO, monthIndex, toUnit } from "@/lib/format";
import { monthLines } from "@/lib/city-faq";
import { yearSummary } from "@/lib/v3";
import { rainValue } from "@/lib/city-week";
import { WeatherGlyph } from "./WeatherGlyph";
import type { CityTexts } from "@/lib/city-copy";
import type { City, Lang, Unit } from "@/lib/types";

/**
 * The year cut into twelve months, under the week chart.
 *
 * Each month is the average of the weeks that start inside it — the same cells the
 * chart draws — so the summary can never disagree with the bar above it. The month
 * that holds the selected week is ringed, which is how a reader who picked week 8
 * finds February in the year at a glance.
 */
export function MonthSummary({
  city,
  lang,
  unit,
  week,
  year,
  texts,
}: {
  city: City;
  lang: Lang;
  unit: Unit;
  week: number;
  year: number;
  texts: CityTexts;
}) {
  const months = monthLines(city, lang);
  const picked = monthIndex(week, year);

  return (
    <section aria-label={texts.monthsTitle}>
      <h2 className="m-0 text-t18 font-extrabold text-[#0F1728]">{texts.monthsTitle}</h2>
      <p className="mb-0 mt-[5px] text-t14 font-semibold leading-[1.5] text-[#475569] [word-break:keep-all]">
        {yearSummary(city, lang)}
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {months.map((m) => {
          const on = m.m - 1 === picked;
          return (
            <div
              key={m.m}
              className={`rounded-control border px-[11px] py-[10px] ${
                on ? "border-[#0F1728] bg-white ring-1 ring-[#0F1728]/10" : "border-line bg-white"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <b className="text-t14 font-extrabold leading-none text-[#0F1728]">
                  {lang === "ko" ? MONTHS_KO[m.m - 1] : MONTHS_EN[m.m - 1]}
                </b>
                <WeatherGlyph tone={m.tone} size={16} />
              </div>
              <p className="mb-[3px] mt-[5px] truncate text-t12 font-semibold leading-none text-[#475569]">{m.label}</p>
              <p className="m-0 text-t14 font-bold leading-[1.3] text-[#0F1728]">
                {rainValue(m.rain, lang)}
              </p>
              <p className="m-0 mt-[1px] text-t12 font-semibold leading-[1.3] text-[#64748B] tnum">
                {lang === "ko" ? "낮" : "High"} {toUnit(m.tmax, unit)}° / {lang === "ko" ? "밤" : "Low"} {toUnit(m.tmin, unit)}°
              </p>
            </div>
          );
        })}
      </div>

      <p className="mb-0 mt-[10px] text-t12 font-medium leading-[1.5] text-[#64748B] [word-break:keep-all]">
        {texts.chartNote}
      </p>
    </section>
  );
}
