"use client";

import { Sheet } from "./Sheet";
import { monthIndex, weekLabel, weekRangeShort, weekOfMonth } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { Lang } from "@/lib/types";

export function WeekSheet({
  open,
  onClose,
  lang,
  year,
  value,
  onPick,
  current,
}: {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  year: number;
  value: number;
  onPick: (w: number) => void;
  current: number;
}) {
  const s = t(lang);
  const months: { m: number; weeks: number[] }[] = [];
  for (let w = 1; w <= 52; w++) {
    const m = monthIndex(w, year);
    const last = months[months.length - 1];
    if (last && last.m === m) last.weeks.push(w);
    else months.push({ m, weeks: [w] });
  }

  return (
    <Sheet open={open} onClose={onClose} title={s.home.pickWeek} subtitle={s.home.pickWeekSub}>
      <button
        type="button"
        onClick={() => {
          onPick(current);
          onClose();
        }}
        className="mb-4 w-full rounded-xl border border-line bg-[#F7F9FC] py-[10px] text-[13px] font-[680] text-sky"
      >
        {s.home.thisWeek} · {weekLabel(current, lang, year)}
      </button>
      <div className="space-y-4 pb-4">
        {months.map(({ m, weeks }) => (
          <div key={m} className="flex gap-3">
            <div className="w-9 shrink-0 pt-[9px] text-[11px] font-bold uppercase tracking-[0.06em] text-muted2">
              {s.monthShort[m]}
            </div>
            <div className="grid flex-1 grid-cols-2 gap-[6px]">
              {weeks.map((w) => {
                const on = w === value;
                return (
                  <button
                    key={w}
                    type="button"
                    onClick={() => {
                      onPick(w);
                      onClose();
                    }}
                    className={`rounded-xl border px-[10px] py-[7px] text-left transition-colors ${
                      on ? "border-sky bg-[#EAF2FE]" : "border-line bg-white hover:bg-[#FAFBFD]"
                    }`}
                  >
                    <span className={`block text-[12.5px] font-[680] tracking-[-0.01em] ${on ? "text-sky" : "text-ink2"}`}>
                      {lang === "ko" ? `${weekOfMonth(w, year)}주` : `Week ${weekOfMonth(w, year)}`}
                    </span>
                    <span className="block truncate text-[10.5px] font-medium text-muted2">{weekRangeShort(w, lang, year)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </Sheet>
  );
}
