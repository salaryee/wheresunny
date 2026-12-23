"use client";

import { toUnit } from "@/lib/format";
import { gradeOf } from "@/lib/comfort";
import { heatIndexC, outfitTransition, tempDelta } from "@/lib/origin";
import { packTips, rainValue, weekDates, weekTitle } from "@/lib/city-week";
import { holidayNotice, holidaysInWeek, type HolidayFile } from "@/lib/holidays";
import type { CityTexts } from "@/lib/city-copy";
import type { City, Lang, Series } from "@/lib/types";
import { CountryFlag } from "./CountryFlag";
import { WeatherGlyph } from "./WeatherGlyph";

/**
 * The selected week — toss-flat + three animated mini graphs (v3 visual, 2026-12-23).
 *
 * Same numbers as before, read faster: the three figures sit over three graphs that
 * are rendered from the same 52 weekly cells and move with `transition` alone (no
 * library) when the week changes — so a tap on `±1~2주` (or a chart column) slides the
 * graphs in place:
 *
 *   · rain frequency — 7 day dots, `Math.round(rain)` of them #3B82F6, the rest gray
 *   · day / night temperature — the `tmin…tmax` range on a fixed −20…45 °C axis,
 *     blue → gold
 *   · trip comfort — a thin 0–100 gauge, mint / gold / orange by score
 *
 * Every animation is turned off under `prefers-reduced-motion`.
 */

/** fixed temperature axis (°C) — wide enough for every week in data/weekly.json
 *  (coldest measured night −19.6°, hottest day 43.6°), so a bar never leaves its track */
const AXIS_LO = -20;
const AXIS_HI = 45;

const RAIN_ON = "#3B82F6";
const RAIN_OFF = "#E5E8EB";
const TRACK = "#F2F4F6";
const TEMP_GRADIENT = "linear-gradient(90deg, #60A5FA 0%, #F59E0B 100%)";

function pctOnAxis(t: number): number {
  return ((Math.max(AXIS_LO, Math.min(AXIS_HI, t)) - AXIS_LO) / (AXIS_HI - AXIS_LO)) * 100;
}

/** comfort score colour: 75+ mint, 55–74 gold, below orange */
function comfortColor(score: number): string {
  if (score >= 75) return "#12B76A";
  if (score >= 55) return "#F59E0B";
  return "#D97706";
}

export function WeekPanel({
  city,
  lang,
  week,
  year,
  unit,
  originName,
  originSeries,
  holidayFile,
  holidayCountry,
  native,
  texts: s,
  shareText,
  onShare,
  onCopy,
  onOriginClick,
}: {
  city: City;
  lang: Lang;
  week: number;
  year: number;
  unit: "c" | "f";
  originName: string;
  originSeries: Series;
  holidayFile: HolidayFile | null;
  holidayCountry: string | null;
  native: boolean;
  texts: CityTexts;
  shareText: string;
  onShare: () => void;
  onCopy: () => void;
  onOriginClick: () => void;
}) {
  const k = city.weeks[week - 1];
  const band = gradeOf(k.rain, k.mm, k.tmax);
  const originMax = originSeries.tmax[week - 1];
  const delta = tempDelta(k.tmax, originMax, unit);
  const outfit = outfitTransition(k.tmax, originMax);
  const tips = packTips(k, lang);
  const holiday = holidayCountry ? holidayNotice(holidaysInWeek(holidayFile, year, week), lang, holidayCountry) : null;
  const chilly = k.tmax < 10;
  const deltaSentence =
    delta >= 3
      ? s.warmer(originName, delta)
      : delta <= -3
        ? s.colder(originName, -delta)
        : s.similar(originName);
  const deltaTone = "text-[#64748B]";
  // 3칸 카드 한 칸에 한 줄로 들어가는 문장인지 — 출발지가 길거나 차이가 두 자릿수면 줄바꿈 허용
  const deltaInline = originName.length <= 3 && Math.abs(delta) <= 9;
  // departure delta for the 1-line label: rainy days and NOAA heat index (T + RH)
  const originRain = originSeries.rain[week - 1];
  const rainDelta = Math.round((k.rain - originRain) * 10) / 10;
  const hiDeltaC = heatIndexC(k.tmax, k.rh) - heatIndexC(originSeries.tmax[week - 1], originSeries.rh[week - 1]);
  const hiDelta = Math.round(unit === "f" ? hiDeltaC * 1.8 : hiDeltaC);
  const signedText = (v: number, digits: number) =>
    v === 0 ? "0" : `${v > 0 ? "+" : "-"}${Math.abs(v).toFixed(digits)}`;

  // the three graphs (v3 visual) — all from the same weekly cell `k`
  const rainFilled = Math.min(7, Math.max(0, Math.round(k.rain)));
  const tempLeft = pctOnAxis(k.tmin);
  const tempWidth = Math.max(0, pctOnAxis(k.tmax) - tempLeft);
  const scorePct = Math.max(0, Math.min(100, k.score));

  return (
    <section
      data-week-panel
      data-week={week}
      aria-label={`${weekTitle(week, lang, year)} ${lang === "ko" ? "날씨" : "weather"}`}
      className="pt-[16px]"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-t12 font-extrabold uppercase text-[#B45309]">{s.panelTag}</span>
        <span className="text-t12 font-bold text-[#64748B]">{s.decade}</span>
      </div>

      <h2 data-week-title className="m-0 mt-[5px] text-t22 font-extrabold leading-[1.2] text-[#0F1728]">
        {weekTitle(week, lang, year)}
      </h2>
      <p className="mb-0 mt-[3px] text-t14 font-semibold leading-[1.4] text-[#475569] tnum">
        {weekDates(week, lang, year)}
      </p>

      <div className="mt-[8px] flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="inline-flex items-center gap-[5px] text-t14 font-bold leading-none text-[#0F1728]">
          <WeatherGlyph tone={band.tone} size={16} />
          {lang === "ko" ? band.ko : band.en}
        </span>
      </div>

      {/* the three figures and the three graphs under them — four rows so the graphs
          line up across the columns even when a value wraps on a 360 px phone */}
      <div data-week-stats className="relative mt-[10px] border-y border-[#F2F4F6] py-[12px] text-center">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-[12px] left-1/3 w-px -translate-x-1/2 bg-[#E5E8EB]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-[12px] left-2/3 w-px -translate-x-1/2 bg-[#E5E8EB]"
        />

        {/* row 1 — labels */}
        <div className="grid grid-cols-3">
          <span className="px-[4px] text-t12 font-semibold leading-[1.25] text-[#475569]">{s.rainFreq}</span>
          <span className="px-[4px] text-t12 font-semibold leading-[1.25] text-[#475569]">{s.tempRange}</span>
          <span className="px-[4px] text-t12 font-semibold leading-[1.25] text-[#475569]">{s.comfort}</span>
        </div>

        {/* row 2 — values (plain blocks, like v2: a phone wraps `낮 21° / 밤 14°` inside its column) */}
        <div className="mt-[4px] grid grid-cols-3 items-center">
          <b
            data-stat="rain"
            className="block px-[4px] text-center text-t22 font-extrabold leading-[1.15] text-[#0F1728] tnum [word-break:keep-all]"
          >
            {rainValue(k.rain, lang)}
          </b>
          <b
            data-stat="temp"
            className="block px-[4px] text-center text-t22 font-extrabold leading-[1.15] text-[#0F1728] tnum [word-break:keep-all]"
          >
            <span className="whitespace-nowrap">
              {lang === "ko" ? "낮 " : ""}
              {toUnit(k.tmax, unit)}° /
            </span>{" "}
            <span className="whitespace-nowrap">
              {lang === "ko" ? "밤 " : ""}
              {toUnit(k.tmin, unit)}°
            </span>
          </b>
          <b
            data-stat="comfort"
            className="block px-[4px] text-center text-t22 font-extrabold leading-[1.15] text-[#0F1728] tnum [word-break:keep-all]"
          >
            {s.scoreOf(k.score)}
            <span className="ml-[2px] whitespace-nowrap text-t12 font-bold text-[#64748B]">{s.scoreMax}</span>
          </b>
        </div>

        {/* row 3 — the three animated graphs */}
        <div aria-hidden="true" className="mt-[7px] grid grid-cols-3 items-center">
          {/* 1. rain frequency — 7 day dots, Math.round(rain) of them blue */}
          <div data-rain-dots className="flex h-[10px] items-center justify-center gap-[3px] px-[4px]">
            {Array.from({ length: 7 }, (_, i) => {
              const on = i < rainFilled;
              return (
                <span
                  key={i}
                  data-rain-dot={on ? "on" : "off"}
                  className="inline-block h-[9px] w-[9px] shrink-0 rounded-full transition-[background-color,transform] duration-300 ease-out motion-reduce:transition-none"
                  style={{ backgroundColor: on ? RAIN_ON : RAIN_OFF, transform: on ? "scale(1)" : "scale(0.8)" }}
                />
              );
            })}
          </div>

          {/* 2. day/night temperature — the tmin…tmax range on the fixed axis */}
          <div data-temp-track className="flex h-[10px] items-center px-[4px]">
            <div className="relative h-[8px] w-full overflow-hidden rounded-full" style={{ backgroundColor: TRACK }}>
              <span
                data-temp-bar
                className="absolute top-0 h-full rounded-full transition-[left,width] duration-[350ms] ease-out motion-reduce:transition-none"
                style={{ left: `${tempLeft}%`, width: `${tempWidth}%`, minWidth: 8, background: TEMP_GRADIENT }}
              />
            </div>
          </div>

          {/* 3. trip comfort — thin 0–100 gauge */}
          <div data-comfort-track className="flex h-[10px] items-center px-[4px]">
            <div className="relative h-[8px] w-full overflow-hidden rounded-full" style={{ backgroundColor: TRACK }}>
              <span
                data-comfort-bar
                className="absolute left-0 top-0 h-full rounded-full transition-[width] duration-[350ms] ease-out motion-reduce:transition-none"
                style={{ width: `${scorePct}%`, backgroundColor: comfortColor(k.score) }}
              />
            </div>
          </div>
        </div>

        {/* row 4 — what the figures mean: weekly mm · departure comparison */}
        <div className="mt-[5px] grid grid-cols-3">
          <span className="px-[4px] text-t12 font-semibold leading-[1.3] text-[#64748B] tnum">
            {s.avgMm(Math.round(k.mm))}
          </span>
          <span className="px-[4px] text-t12 font-semibold leading-[1.3] text-[#64748B] tnum">
            {chilly ? (
              <span className="mb-[2px] flex items-center justify-center gap-[3px] text-t12 font-bold text-[#334155]">
                <WeatherGlyph tone="cold" size={12} />
                {s.chilly}
              </span>
            ) : null}
            <span
              className={`block text-t12 [word-break:keep-all] ${deltaInline ? "min-[340px]:whitespace-nowrap" : ""} ${deltaTone}`}
            >
              {deltaSentence}
            </span>
          </span>
          <span />
        </div>
      </div>

      {/* v2: the departure moved off the top bar and sits right on the comparison
          line it changes — `[📍 출발지 서울 ⌄] 대비 · 비일수 … · 체감 …°`. It wraps
          as a whole row, so a long origin name never crowds the figures. */}
      <div className="mb-0 mt-[8px] flex flex-wrap items-center justify-center gap-x-[4px] gap-y-[2px] text-t12 font-semibold leading-[1.4] text-[#475569] tnum [word-break:keep-all]">
        <button
          type="button"
          data-origin-trigger
          aria-haspopup="dialog"
          aria-label={lang === "ko" ? "출발지 선택" : "Choose departure city"}
          onClick={onOriginClick}
          className="relative inline-flex h-[28px] max-w-[160px] shrink-0 items-center gap-[2px] rounded-chip bg-[#F2F4F6] pl-[7px] pr-[4px] text-t12 font-bold leading-none text-[#334155] transition-colors after:absolute after:inset-x-0 after:top-1/2 after:h-[40px] after:-translate-y-1/2 after:content-[''] active:bg-[#E5E8EB]"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
            <path
              d="M12 21s6.5-5.7 6.5-10.4A6.5 6.5 0 0 0 5.5 10.6C5.5 15.3 12 21 12 21Z"
              stroke="#64748B"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <circle cx="12" cy="10.4" r="2.3" stroke="#64748B" strokeWidth="1.9" />
          </svg>
          <span className="min-w-0 truncate whitespace-nowrap">
            {lang === "ko" ? `출발지 ${originName}` : `From ${originName}`}
          </span>
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
            <path d="M5.5 9.5 12 16l6.5-6.5" stroke="#64748B" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <span>
          {lang === "ko"
            ? `대비 · 비일수 ${signedText(rainDelta, 1)}일 · 체감 ${signedText(hiDelta, 0)}°`
            : `· rainy days ${signedText(rainDelta, 1)} · feels ${signedText(hiDelta, 0)}°`}
        </span>
      </div>

      {holiday ? (
        <div className="mt-[12px] flex items-start gap-[8px] border-t border-[#F2F4F6] pt-[12px]">
          <CountryFlag cc={holidayCountry ?? ""} className="mt-[2px] shrink-0 text-t16 leading-none" />
          <span className="min-w-0">
            <b className="block text-t14 font-extrabold leading-[1.3] text-[#0F1728] [word-break:keep-all]">{holiday.title}</b>
            <span className="mt-[2px] block text-t12 font-semibold leading-[1.45] text-[#475569] [word-break:keep-all]">{holiday.sub}</span>
          </span>
        </div>
      ) : null}

      <div className="mt-[12px] border-t border-[#F2F4F6] pt-[12px]">
        <div className="flex items-baseline gap-[8px]">
          <span className="shrink-0 text-t12 font-extrabold leading-[1.3] text-[#475569]">{s.outfit}</span>
          <span className="min-w-0 text-t14 font-bold leading-[1.35] text-[#0F1728] [word-break:keep-all]">
            {lang === "ko" ? outfit.ko : outfit.en}
          </span>
        </div>
        {tips.length ? (
          <div className="mt-[5px] flex items-baseline gap-[8px]">
            <span className="shrink-0 text-t12 font-extrabold leading-[1.3] text-[#475569]">{s.pack}</span>
            <span className="min-w-0 text-t12 font-bold leading-[1.45] text-[#334155] [word-break:keep-all]">
              {tips.join(" · ")}
            </span>
          </div>
        ) : null}
      </div>

      <div className="mt-[12px] border-t border-[#F2F4F6] pt-[12px]">
        {/* v2: one title line — the helper sentence that repeated the copy button's
            label is gone (`이 날짜 어때?` stays) */}
        <div className="flex flex-col items-start gap-[1px] sm:flex-row sm:items-baseline sm:justify-between sm:gap-2">
          <b className="shrink-0 text-t16 font-extrabold text-[#0F1728] [word-break:keep-all]">{s.shareTitle}</b>
        </div>
        <p className="m-0 mt-[7px] rounded-chip bg-[#F7F8FA] px-[10px] py-[8px] text-t14 font-medium leading-[1.5] text-[#334155] [word-break:keep-all]">
          {shareText}
        </p>
        <div className="mt-[8px] flex gap-[6px]">
          {native ? (
            <button
              type="button"
              onClick={onShare}
              className="inline-flex h-[40px] flex-1 items-center justify-center gap-[5px] rounded-chip border border-[#FDE68A] bg-[#FFFBEB] text-t14 font-extrabold text-[#B45309]"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 15.5V4.5M8 8.2l4-3.7 4 3.7M5.5 14v5.5h13V14" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {s.shareAction}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onCopy}
            className={`inline-flex h-[40px] flex-1 items-center justify-center gap-[5px] rounded-chip text-t14 font-extrabold ${
              native
                ? "border border-transparent bg-[#F2F4F6] text-[#334155]"
                : "border border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]"
            }`}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="8.5" y="8.5" width="11" height="11" rx="2.4" stroke="currentColor" strokeWidth="1.9" />
              <path d="M15.5 5.5H6.9A1.4 1.4 0 0 0 5.5 6.9v8.6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
            </svg>
            {s.copyAction}
          </button>
        </div>
      </div>
    </section>
  );
}
