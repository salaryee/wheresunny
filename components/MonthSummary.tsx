"use client";

import { MONTHS_EN, MONTHS_KO, monthIndex, toUnit } from "@/lib/format";
import { monthLines } from "@/lib/city-faq";
import { yearSummary } from "@/lib/v3";
import { rainValue } from "@/lib/city-week";
import { WeatherGlyph } from "./WeatherGlyph";
import type { CityTexts } from "@/lib/city-copy";
import type { City, Lang, Unit } from "@/lib/types";

/**
 * The year cut into twelve months — toss-flat (2026-12-22).
 *
 * Under the `월별 요약` underline tab: a borderless list of twelve rows
 * (`1월 · ☀️ 아주 맑음` left, `주당 비 N일` + `낮 22° / 밤 25°` right), the month that
 * holds the selected week on a light #F2F4F6 fill. No bordered cards.
 *
 * `compact` drops the section's own heading and keeps one summary line, because the
 * underline tab above already names the section.
 */
export function MonthSummary({
  city,
  lang,
  unit,
  week,
  year,
  texts,
  compact = false,
}: {
  city: City;
  lang: Lang;
  unit: Unit;
  week: number;
  year: number;
  texts: CityTexts;
  compact?: boolean;
}) {
  const months = monthLines(city, lang);
  const picked = monthIndex(week, year);

  return (
    <section aria-label={texts.monthsTitle}>
      {compact ? null : (
        <h2 className="m-0 text-t18 font-extrabold text-[#0F1728]">{texts.monthsTitle}</h2>
      )}
      <p className={`m-0 ${compact ? "" : "mt-[5px] "}text-t12 font-semibold leading-[1.5] text-[#475569] [word-break:keep-all]`}>
        {yearSummary(city, lang)}
      </p>

      <ul className="m-0 mt-[4px] grid list-none grid-cols-1 divide-y divide-[#F2F4F6] p-0">
        {months.map((m) => {
          const on = m.m - 1 === picked;
          return (
            <li
              key={m.m}
              className={`flex items-center gap-[8px] px-[6px] py-[7px] ${on ? "rounded-[8px] bg-[#F2F4F6]" : ""}`}
            >
              <b className="w-[32px] shrink-0 text-t14 font-extrabold leading-none text-[#0F1728]">
                {lang === "ko" ? MONTHS_KO[m.m - 1] : MONTHS_EN[m.m - 1]}
              </b>
              <WeatherGlyph tone={m.tone} size={16} />
              <span className="min-w-0 flex-1 truncate text-t12 font-semibold leading-none text-[#475569]">{m.label}</span>
              <span className="shrink-0 text-right">
                <span className="block whitespace-nowrap text-t12 font-extrabold leading-[1.25] text-[#0F1728] tnum">
                  {rainValue(m.rain, lang)}
                </span>
                <span className="block whitespace-nowrap text-t12 font-semibold leading-[1.25] text-[#5A6678] tnum">
                  {lang === "ko" ? "낮" : "High"} {toUnit(m.tmax, unit)}° / {lang === "ko" ? "밤" : "Low"} {toUnit(m.tmin, unit)}°
                </span>
              </span>
            </li>
          );
        })}
      </ul>

      <p className="mb-0 mt-[8px] text-t12 font-medium leading-[1.5] text-[#5A6678] [word-break:keep-all]">
        {texts.chartNote}
      </p>
    </section>
  );
}
