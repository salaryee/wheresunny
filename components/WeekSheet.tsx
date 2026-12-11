"use client";

import { Fragment } from "react";
import { Sheet } from "./Sheet";
import { BAND_BG, BAND_LEGEND, gradeOf } from "@/lib/comfort";
import { WeatherGlyph } from "./WeatherGlyph";
import { kstMonth, monthIndex, monthsFrom, weekLabel, weekOfMonth, weekRangeShort } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { Lang, WeekCell } from "@/lib/types";

/**
 * The week picker: the whole year as a 12-month × 5-week colour grid, starting at
 * the month it is now, with the destination's own grade colours already in the cells.
 * A clear week is an orange square you can tap without reading anything.
 */
export function WeekSheet({
  open,
  onClose,
  lang,
  year,
  value,
  onPick,
  current,
  cells,
  note,
}: {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  year: number;
  value: number;
  onPick: (w: number) => void;
  current: number;
  /** 52 weekly cells of the destination (index 0 = week 1); null while loading */
  cells?: WeekCell[] | null;
  /** optional line under the grid — used on the compare page to name whose weather is shown */
  note?: string;
}) {
  const s = t(lang);
  const startMonth = kstMonth();
  const months = monthsFrom(startMonth);

  const cellWeek = new Map<string, number>();
  for (let w = 1; w <= 52; w++) {
    cellWeek.set(`${monthIndex(w, year)}-${weekOfMonth(w, year)}`, w);
  }

  const cellOf = (w: number) => (cells && cells[w - 1]) || null;
  const selected = cellOf(value);
  const selectedBand = selected ? gradeOf(selected.rain, selected.mm, selected.tmax) : null;

  return (
    <Sheet open={open} onClose={onClose} title={s.home.pickWeek} subtitle={s.home.pickWeekSub}>
      {/* the colour key comes first, so the grid below reads immediately */}
      <div className="mb-[10px] flex flex-wrap items-center gap-x-2.5 gap-y-[6px]">
        {BAND_LEGEND.map((l) => (
          <span key={l.tone} className="inline-flex items-center gap-[5px] text-[12px] font-semibold text-[#475569]">
            <i className={`grid h-[17px] w-[17px] place-items-center rounded-[4px] ${BAND_BG[l.tone]}`}>
              <WeatherGlyph tone={l.tone} size={14} />
            </i>
            {lang === "ko" ? l.ko : l.en}
          </span>
        ))}
      </div>

      {/* the week in hand, in plain words */}
      <div className="mb-[10px] flex items-center justify-between gap-2 rounded-[14px] border border-line bg-[#F7F9FC] px-[13px] py-[9px]">
        <b className="min-w-0 truncate text-[15px] font-extrabold tracking-[-0.03em] text-[#0F1728] tnum">
          {weekLabel(value, lang, year)} · {weekRangeShort(value, lang, year)}
        </b>
        {selectedBand ? (
          <span className="inline-flex shrink-0 items-center gap-[5px] text-[12.5px] font-bold text-[#334155]">
            <WeatherGlyph tone={selectedBand.tone} size={16} />
            {lang === "ko" ? selectedBand.ko : selectedBand.en}
          </span>
        ) : null}
      </div>

      <div
        className="grid items-center gap-[4px]"
        style={{ gridTemplateColumns: "34px repeat(5, minmax(0, 1fr))" }}
        role="grid"
        aria-label={lang === "ko" ? "1년 주간 날씨 고르기" : "Pick a week of the year"}
      >
        <span aria-hidden="true" />
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className="pb-[2px] text-center text-[12px] font-semibold leading-none text-[#475569]">
            {lang === "ko" ? `${n}주` : `wk ${n}`}
          </span>
        ))}

        {months.map((m) => (
          <Fragment key={m}>
            <span className="text-[12.5px] font-bold leading-none text-[#334155] whitespace-nowrap">
              {s.monthShort[m]}
            </span>
            {[1, 2, 3, 4, 5].map((col) => {
              const w = cellWeek.get(`${m}-${col}`);
              if (!w) return <span key={col} aria-hidden="true" />;
              const cell = cellOf(w);
              const band = cell ? gradeOf(cell.rain, cell.mm, cell.tmax) : null;
              const on = w === value;
              return (
                <button
                  key={col}
                  type="button"
                  onClick={() => {
                    onPick(w);
                    onClose();
                  }}
                  aria-label={`${weekLabel(w, lang, year)} · ${
                    band ? (lang === "ko" ? band.ko : band.en) : ""
                  }`}
                  aria-current={on ? "true" : undefined}
                  className={`relative h-[32px] rounded-[8px] transition-transform active:scale-95 ${
                    band ? BAND_BG[band.tone] : "animate-pulse bg-[#EDF1F7]"
                  } ${on ? "outline outline-[2.5px] outline-offset-[2px] outline-[#0F1728]" : ""}`}
                >
                  {on ? (
                    <span className="absolute inset-0 grid place-items-center text-[12px] font-extrabold leading-none text-[#0F1728]">
                      {lang === "ko" ? `${col}주` : col}
                    </span>
                  ) : band ? (
                    <span className="pointer-events-none absolute inset-0 grid place-items-center">
                      <WeatherGlyph tone={band.tone} size={15} />
                    </span>
                  ) : null}
                  {!on && w === current ? (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-[2px] left-1/2 h-[5px] w-[5px] -translate-x-1/2 rounded-full bg-white shadow-[0_0_0_1.5px_rgba(15,23,40,.55)]"
                    />
                  ) : null}
                </button>
              );
            })}
          </Fragment>
        ))}
      </div>

      <p className="mb-0 mt-[11px] text-[12px] font-semibold leading-[1.5] text-[#475569]">
        {lang === "ko"
          ? "주간을 고르면 아래 내용이 그 주로 바로 바뀌어요"
          : "Pick a week and everything below follows it"}
        {note ? ` · ${note}` : ""}
      </p>
      <div className="h-[6px]" aria-hidden="true" />
    </Sheet>
  );
}
