"use client";

import { monthIndex, scoreColor, weekLabel } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { City, Lang } from "@/lib/types";

export type Mark = { weeks: [number, number]; kind: "peak" | "alt" };

export type HeatLegend = { peak?: string; alt?: string; now?: string };

/**
 * 52 weeks as a 13 × 4 grid. Used both on the week screen (the selected week
 * gets a ring) and on the best-time screen (peak / alternative windows are boxed
 * and "now" is a single dot).
 */
export function Heatmap({
  city,
  lang,
  year,
  selected,
  onSelect,
  marks = [],
  legend,
  nowWeek,
  footLeft,
  footRight,
}: {
  city: City;
  lang: Lang;
  year: number;
  selected?: number;
  onSelect?: (w: number) => void;
  marks?: Mark[];
  legend?: HeatLegend;
  nowWeek?: number;
  footLeft?: React.ReactNode;
  footRight?: React.ReactNode;
}) {
  const s = t(lang);
  const columns = 13;
  const marked = new Map<number, "peak" | "alt">();
  for (const m of marks) {
    const a = ((m.weeks[0] - 1 + 52) % 52) + 1;
    const b = ((m.weeks[1] - 1 + 52) % 52) + 1;
    marked.set(a, m.kind);
    marked.set(b, m.kind);
  }

  return (
    <div className="card px-3 pb-3 pt-3">
      <div className="grid gap-[2px]" style={{ gridTemplateColumns: `14px repeat(${columns}, 1fr)` }}>
        <div />
        {Array.from({ length: columns }).map((_, c) => {
          const w = 4 * c + 1;
          const m = monthIndex(w, year);
          const same = c > 0 && monthIndex(4 * (c - 1) + 1, year) === m;
          return (
            <div key={`m${c}`} className="pb-1 text-center text-[8.5px] font-[700] uppercase tracking-[0.02em] text-[#A9B5C4]">
              {same ? "" : s.monthShort[m].replace("월", "")}
            </div>
          );
        })}
      </div>
      <div className="grid gap-[2px]" style={{ gridTemplateColumns: `14px repeat(${columns}, 1fr)` }}>
        {[0, 1, 2, 3].map((r) => (
          <div
            key={`r${r}`}
            style={{ gridColumn: 1, gridRow: r + 1 }}
            className="flex items-center text-[7.5px] font-[700] tracking-[0.02em] text-[#B6C1CE]"
          >
            W{r + 1}
          </div>
        ))}
        {Array.from({ length: 52 }).map((_, i) => {
          const w = i + 1;
          const c = Math.floor((w - 1) / 4);
          const r = (w - 1) % 4;
          const cell = city.weeks[w - 1];
          const on = w === selected;
          const mark = marked.get(w);
          const isNow = w === nowWeek;
          return (
            <button
              key={w}
              type="button"
              onClick={onSelect ? () => onSelect(w) : undefined}
              aria-label={weekLabel(w, lang, year)}
              aria-current={on ? "true" : undefined}
              className="relative h-[24px] rounded-[5px] transition-transform active:scale-95"
              style={{
                gridColumn: c + 2,
                gridRow: r + 1,
                background: scoreColor(cell.score),
                boxShadow: on
                  ? "0 0 0 2px #fff, 0 0 0 3.6px #0B1220"
                  : mark === "peak"
                  ? "inset 0 0 0 2px #0B1220"
                  : mark === "alt"
                  ? "inset 0 0 0 2px #0E8A63"
                  : undefined,
              }}
            >
              {isNow ? (
                <span className="pointer-events-none absolute left-1/2 top-1/2 h-[6px] w-[6px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_1.5px_#0B1220]" />
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 px-0.5">
        <span className="text-[9px] font-[650] uppercase tracking-[0.1em] text-muted2">{s.city.rainy}</span>
        <div className="h-[6px] flex-1 rounded-full bg-[linear-gradient(90deg,#4C7EA8_0%,#CFDCE8_38%,#EDEFF2_58%,#FADCA6_78%,#F5A524_100%)]" />
        <span className="text-[9px] font-[650] uppercase tracking-[0.1em] text-muted2">{s.city.clear}</span>
      </div>

      {legend ? (
        <div className="mt-[9px] flex flex-wrap items-center gap-x-[10px] gap-y-1 px-0.5 text-[9.5px] font-[650] tracking-[-0.005em] text-muted2">
          {legend.peak ? (
            <span className="inline-flex items-center">
              <i className="mr-[4px] inline-block h-[9px] w-[9px] rounded-[3px] bg-white shadow-[inset_0_0_0_2px_#0B1220]" />
              {legend.peak}
            </span>
          ) : null}
          {legend.alt ? (
            <span className="inline-flex items-center">
              <i className="mr-[4px] inline-block h-[9px] w-[9px] rounded-[3px] bg-white shadow-[inset_0_0_0_2px_#0E8A63]" />
              {legend.alt}
            </span>
          ) : null}
          {legend.now ? (
            <span className="inline-flex items-center">
              <i className="mr-[4px] inline-block h-[8px] w-[8px] rounded-full bg-white shadow-[0_0_0_1.5px_#0B1220]" />
              {legend.now}
            </span>
          ) : null}
        </div>
      ) : null}

      {footLeft || footRight ? (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-[3px] border-t border-line-soft pt-2.5 text-[10.5px]">
          <span className="font-[600] text-ink2">{footLeft}</span>
          <span className="text-right font-[600] text-muted2">{footRight}</span>
        </div>
      ) : null}
    </div>
  );
}
