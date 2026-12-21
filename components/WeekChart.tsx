"use client";

import { useMemo, useRef, useState } from "react";
import { MONTHS_EN, MONTHS_KO, monthIndex, toUnit } from "@/lib/format";
import { barTone } from "@/lib/timing";
import { rainDaysText } from "@/lib/timing-words";
import { rainValue, weekDatesShort, weekShort } from "@/lib/city-week";
import type { CityTexts } from "@/lib/city-copy";
import type { City, Lang, Unit } from "@/lib/types";

/**
 * The year as 52 real calendar weeks.
 *
 * The colour is the same two-axis grade the rest of the site uses — how many days
 * it rains *and* how much falls — so a week of three downpours is blue even when it
 * only rains on three days. The two lines above are the week's daytime high and
 * night low, which is how a dry-but-freezing January reads as "dry" and not "go now".
 *
 * The holidays the reader's own country celebrates are the dots along the top: a
 * long weekend at home is when flights and hotels fill up, so it is worth seeing on
 * the same axis as the weather.
 *
 * A phone's 52 columns are about 6 px wide, so taps are read from the whole plot:
 * press anywhere and the week under the finger opens, and a drag scrubs through the
 * year. Arrow keys do the same for the keyboard.
 */

const BAR: Record<0 | 1 | 2, string> = {
  0: "#10B981",
  1: "#D1D5DB",
  2: "#3B82F6",
};
const HIGH = "#E4711B";
const LOW = "#4E7FB8";

export function WeekChart({
  city,
  lang,
  week,
  year,
  unit,
  onPick,
  onCommit,
  holidayWeeks,
  holidayLabel,
  texts,
}: {
  city: City;
  lang: Lang;
  week: number;
  year: number;
  unit: Unit;
  onPick: (w: number) => void;
  /** one call per finished interaction (a tap, a drag, a key) — for GA4, never per drag step */
  onCommit?: (week: number, via: "pointer" | "keyboard", fromWeek: number) => void;
  holidayWeeks: Set<number>;
  holidayLabel: string;
  texts: CityTexts;
}) {
  const plotRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  /** the week the current tap/drag started on */
  const gestureStart = useRef<number | null>(null);
  const [hover, setHover] = useState<{ w: number; x: number } | null>(null);

  const weeks = city.weeks;

  const scale = useMemo(() => {
    const all = weeks.flatMap((k) => [k.tmax, k.tmin]);
    const lo = Math.floor(Math.min(...all) - 2);
    const hi = Math.ceil(Math.max(...all) + 2);
    return { lo, hi, span: Math.max(1, hi - lo) };
  }, [weeks]);

  const y = (t: number) => 100 - ((t - scale.lo) / scale.span) * 100;
  const line = (pick: (k: City["weeks"][number]) => number) =>
    weeks.map((k, i) => `${i + 0.5},${y(pick(k)).toFixed(2)}`).join(" ");

  const tones = useMemo(() => weeks.map((k) => barTone(k.rain, k.mm)), [weeks]);

  /** the first week of each month, for the axis under the bars */
  const ticks = useMemo(
    () =>
      Array.from({ length: 12 }, (_, m) => {
        const w = weeks.find((k) => monthIndex(k.w, year) === m)?.w;
        if (!w) return null;
        const x = ((w - 0.5) / 52) * 100;
        // the first label starts at the left edge, the last ends at the right one, so
        // neither is cut off and Nov/Dec never print on top of each other
        if (m === 0) return { m, x: 0, shift: 0 };
        if (m === 11) return { m, x: 100, shift: -100 };
        return { m, x, shift: -50 };
      }).filter(Boolean) as { m: number; x: number; shift: number }[],
    [weeks, year]
  );

  const weekAt = (clientX: number): number | null => {
    const el = plotRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width <= 0) return null;
    const ratio = (clientX - r.left) / r.width;
    return Math.min(52, Math.max(1, Math.floor(ratio * 52) + 1));
  };

  const xFor = (w: number) => ((w - 0.5) / 52) * 100;

  const move = (clientX: number) => {
    const w = weekAt(clientX);
    if (w && w !== week) onPick(w);
  };

  const onKey = (e: React.KeyboardEvent) => {
    const step = e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : 0;
    let next = 0;
    if (step) next = ((week - 1 + step + 52) % 52) + 1;
    else if (e.key === "Home") next = 1;
    else if (e.key === "End") next = 52;
    else if (e.key === "PageDown") next = ((week - 1 + 4) % 52) + 1;
    else if (e.key === "PageUp") next = ((week - 1 - 4 + 52) % 52) + 1;
    if (!next) return;
    e.preventDefault();
    if (next !== week) onCommit?.(next, "keyboard", week);
    onPick(next);
  };

  const shown = hover?.w ?? week;
  const shownK = weeks[shown - 1];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          {texts.legend.map((l) => (
            <span key={l.tone} className="inline-flex items-center gap-[5px] text-[11.5px] font-semibold text-[#475569]">
              <i
                aria-hidden="true"
                className="inline-block h-[9px] w-[9px] rounded-[2px]"
                style={{ backgroundColor: BAR[l.tone === "dry" ? 0 : l.tone === "mid" ? 1 : 2] }}
              />
              {l.label}
            </span>
          ))}
          {holidayWeeks.size > 0 ? (
            <span className="inline-flex items-center gap-[5px] text-[11.5px] font-semibold text-[#475569]">
              <i aria-hidden="true" className="inline-block h-[6px] w-[6px] rounded-full bg-[#EF4444]" />
              {holidayLabel || texts.holidayLegend}
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-x-3 text-[11.5px] font-semibold text-[#475569]">
          <span className="inline-flex items-center gap-[5px]">
            <i aria-hidden="true" className="inline-block h-[2px] w-[12px] rounded-full" style={{ backgroundColor: HIGH }} />
            {texts.lineHigh}
          </span>
          <span className="inline-flex items-center gap-[5px]">
            <i aria-hidden="true" className="inline-block h-[2px] w-[12px] rounded-full" style={{ backgroundColor: LOW }} />
            {texts.lineLow}
          </span>
        </div>
      </div>

      <div className="relative mt-3">
        <div className="no-scrollbar overflow-x-auto">
          <div
            ref={plotRef}
            role="slider"
            tabIndex={0}
            aria-label={texts.chartAria(`${weekShort(week, lang, year)}`)}
            aria-valuemin={1}
            aria-valuemax={52}
            aria-valuenow={week}
            aria-valuetext={texts.readout(
              week,
              weekDatesShort(week, lang, year),
              rainDaysText(weeks[week - 1].rain, lang),
              toUnit(weeks[week - 1].tmax, unit),
              toUnit(weeks[week - 1].tmin, unit)
            )}
            onPointerDown={(e) => {
              dragging.current = true;
              gestureStart.current = week;
              e.currentTarget.setPointerCapture?.(e.pointerId);
              move(e.clientX);
            }}
            onPointerMove={(e) => {
              if (dragging.current) {
                move(e.clientX);
                return;
              }
              if (e.pointerType !== "mouse") return;
              const w = weekAt(e.clientX);
              setHover(w ? { w, x: xFor(w) } : null);
            }}
            onPointerUp={(e) => {
              if (dragging.current) {
                const w = weekAt(e.clientX);
                const from = gestureStart.current;
                if (w && from !== null && w !== from) onCommit?.(w, "pointer", from);
              }
              dragging.current = false;
              gestureStart.current = null;
            }}
            onPointerCancel={() => {
              dragging.current = false;
              gestureStart.current = null;
            }}
            onPointerLeave={() => {
              dragging.current = false;
              gestureStart.current = null;
              setHover(null);
            }}
            onKeyDown={onKey}
            className="relative w-full cursor-crosshair touch-pan-y select-none outline-none focus-visible:ring-2 focus-visible:ring-[#0F1728]/25 focus-visible:ring-offset-4"
          >
            {/* the reader's own public holidays, on the same week axis as the weather */}
            <div aria-hidden="true" className="flex h-[10px] items-end">
              {weeks.map((k) => (
                <div key={k.w} className="flex flex-1 justify-center">
                  {holidayWeeks.has(k.w) ? <i className="block h-[5px] w-[5px] rounded-full bg-[#EF4444]" /> : null}
                </div>
              ))}
            </div>

            {/* daytime high / night low */}
            <div className="relative mt-[3px] h-[58px]">
              <div
                aria-hidden="true"
                className="absolute top-0 bottom-0 rounded-[3px] bg-[#0F1728]/[0.06]"
                style={{ left: `${xFor(week) - 100 / 52 / 2}%`, width: `${100 / 52}%` }}
              />
              <svg viewBox="0 0 52 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
                <polyline points={line((k) => k.tmax)} fill="none" stroke={HIGH} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                <polyline points={line((k) => k.tmin)} fill="none" stroke={LOW} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              </svg>
            </div>

            {/* one bar per week: height is rainy days, colour is the two-axis grade */}
            <div className="relative mt-[6px] flex h-[76px] items-end border-b border-[#E6EBF2]">
              <div
                aria-hidden="true"
                className="absolute top-0 bottom-0 rounded-[3px] bg-[#0F1728]/[0.06]"
                style={{ left: `${xFor(week) - 100 / 52 / 2}%`, width: `${100 / 52}%` }}
              />
              {weeks.map((k, i) => (
                <div key={k.w} className="flex h-full flex-1 items-end justify-center">
                  <span
                    className="block w-[70%] rounded-[2px]"
                    style={{ height: `${Math.max(6, Math.min(100, (k.rain / 7) * 100))}%`, backgroundColor: BAR[tones[i]] }}
                  />
                </div>
              ))}
            </div>

            <div className="relative mt-[6px] h-[13px]">
              {ticks.map((t) => (
                <span
                  key={t.m}
                  className="absolute top-0 whitespace-nowrap text-[9.5px] font-semibold leading-none tracking-[-0.02em] text-[#5A6678] sm:text-[10px]"
                  style={{ left: `${t.x}%`, transform: `translateX(${t.shift}%)` }}
                >
                  {lang === "ko" ? MONTHS_KO[t.m] : MONTHS_EN[t.m]}
                </span>
              ))}
            </div>

            {hover ? (
              <div
                className="pointer-events-none absolute top-[2px] z-20 -translate-x-1/2 whitespace-nowrap rounded-[10px] bg-[#0F1728] px-[10px] py-[8px] text-[11px] font-semibold leading-[1.5] text-white shadow-[0_10px_24px_-12px_rgba(15,23,40,.7)]"
                style={{ left: `${Math.min(88, Math.max(12, hover.x))}%` }}
              >
                <b className="block text-[11.5px] font-extrabold">
                  {weekShort(shown, lang, year)} · {weekDatesShort(shown, lang, year)}
                </b>
                <span className="block text-white/85">
                  {rainDaysText(shownK.rain, lang)} · {Math.round(shownK.mm)}mm
                </span>
                <span className="block text-white/85 tnum">
                  {lang === "ko" ? "낮" : "High"} {toUnit(shownK.tmax, unit)}° / {lang === "ko" ? "밤" : "Low"}{" "}
                  {toUnit(shownK.tmin, unit)}°
                </span>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* the selected week, in words — the phone's only readout of the tap */}
      <p className="mb-0 mt-[10px] border-t border-line-soft pt-[9px] text-[12px] font-semibold leading-[1.5] text-[#334155] tnum">
        <span className="flex items-start gap-[6px]">
          <i aria-hidden="true" className="mt-[5px] inline-block h-[6px] w-[6px] shrink-0 rounded-full bg-[#0F1728]" />
          <span className="min-w-0">
            <span className="block sm:inline">
              {lang === "ko" ? `${week}주차` : `Week ${week}`} · {weekDatesShort(week, lang, year)}
            </span>
            <span className="block sm:ml-1.5 sm:inline">
              {rainValue(weeks[week - 1].rain, lang)} · {lang === "ko" ? "낮" : "High"} {toUnit(weeks[week - 1].tmax, unit)}° /{" "}
              {lang === "ko" ? "밤" : "Low"} {toUnit(weeks[week - 1].tmin, unit)}°
            </span>
          </span>
        </span>
      </p>
    </div>
  );
}
