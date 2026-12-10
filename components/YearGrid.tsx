"use client";

import { MONTHS_EN, MONTHS_KO, monthIndex, weekOfMonth } from "@/lib/format";
import { comfortBand } from "@/lib/comfort";
import type { City, Lang } from "@/lib/types";

const CELL: Record<"ideal" | "clear" | "mixed" | "wet", string> = {
  ideal: "bg-[#F2A33A]",
  clear: "bg-[#F8CE8C]",
  mixed: "bg-[#DFE8F2]",
  wet: "bg-[#9BB7D2]",
};

const LEGEND: { tone: keyof typeof CELL; ko: string; en: string }[] = [
  { tone: "ideal", ko: "아주 맑음", en: "Ideal" },
  { tone: "clear", ko: "대체로 맑음", en: "Mostly clear" },
  { tone: "mixed", ko: "맑다 흐렸다", en: "Mixed" },
  { tone: "wet", ko: "비 잦음", en: "Rainy" },
];

/**
 * The whole year on one screen: 12 month rows × 5 week-of-month columns,
 * in Korean words rather than a W1–W4 axis. Tap a cell to move to that week.
 */
export function YearGrid({
  city,
  lang,
  year,
  week,
  onPick,
}: {
  city: City;
  lang: Lang;
  year: number;
  week: number;
  onPick: (w: number) => void;
}) {
  const cells = new Map<string, { w: number; tone: keyof typeof CELL; label: string }>();
  for (let w = 1; w <= 52; w++) {
    const m = monthIndex(w, year);
    const col = weekOfMonth(w, year);
    const band = comfortBand(city.weeks[w - 1].score);
    cells.set(`${m}-${col}`, { w, tone: band.tone, label: lang === "ko" ? band.ko : band.en });
  }
  const months = lang === "ko" ? MONTHS_KO : MONTHS_EN;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        {LEGEND.map((l) => (
          <span key={l.tone} className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#475569]">
            <i className={`inline-block h-[11px] w-[11px] rounded-[3.5px] ${CELL[l.tone]}`} />
            {lang === "ko" ? l.ko : l.en}
          </span>
        ))}
      </div>

      <div
        className="grid items-center gap-x-[5px] gap-y-[5px]"
        style={{ gridTemplateColumns: "34px repeat(5, minmax(0, 1fr))" }}
        role="grid"
        aria-label={lang === "ko" ? "52주 날씨 한눈에 보기" : "52-week weather grid"}
      >
        <span aria-hidden="true" />
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className="text-center text-[12px] font-semibold leading-none text-[#475569]">
            {lang === "ko" ? `${n}주` : `wk ${n}`}
          </span>
        ))}
        {months.map((name, m) => (
          <FragmentRow key={name} name={name} month={m} cells={cells} week={week} onPick={onPick} lang={lang} />
        ))}
      </div>
    </div>
  );
}

function FragmentRow({
  name,
  month,
  cells,
  week,
  onPick,
  lang,
}: {
  name: string;
  month: number;
  cells: Map<string, { w: number; tone: keyof typeof CELL; label: string }>;
  week: number;
  onPick: (w: number) => void;
  lang: Lang;
}) {
  return (
    <>
      <span className="text-[13px] font-bold leading-none text-[#334155]">{name}</span>
      {[1, 2, 3, 4, 5].map((col) => {
        const cell = cells.get(`${month}-${col}`);
        if (!cell) return <span key={col} aria-hidden="true" />;
        const on = cell.w === week;
        return (
          <button
            key={col}
            type="button"
            onClick={() => onPick(cell.w)}
            aria-label={`${name} ${lingua(lang, col)} · ${cell.label}`}
            aria-current={on ? "true" : undefined}
            className={`h-[22px] rounded-[6px] ${CELL[cell.tone]} ${
              on ? "outline outline-2 outline-offset-1 outline-[#0F1728]" : ""
            }`}
          />
        );
      })}
    </>
  );
}

function lingua(lang: Lang, col: number): string {
  return lang === "ko" ? `${col}주` : `week ${col}`;
}
