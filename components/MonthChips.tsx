"use client";

import { monthName } from "@/lib/timing-words";
import type { HomeCopy } from "@/lib/home-copy";
import type { Lang } from "@/lib/types";

/**
 * v9 (2026-12-24): the hero's one-line month chip row — the `언제 (선택)` dropdown
 * inside the capsule and the bottom `몇 월에 떠나세요?` section both folded into this
 * single line of chips right under the search field.
 *
 *   `전체`  `1월`  `2월`  …  `12월`   (EN `All` `Jan` … `Dec`)
 *
 * One horizontal line, overflow-x auto with the scrollbar hidden (mobile scrolls,
 * PC fits the whole year). The active chip is deep navy `#0F1728` with white text.
 * `전체` is the unfiltered state (no month picked) and the same as tapping the active
 * month again to clear it.
 *
 * Zero buttons beyond the chips themselves: a tap sets the month in HomeClient and
 * the answer (the month's two-column contrast, or the 1-second verdict when a city
 * is already picked) opens right under this row at once.
 */

export function MonthChips({
  lang,
  copy,
  value,
  onChange,
}: {
  lang: Lang;
  copy: HomeCopy;
  /** 0–11, or null for `전체` (no month picked) */
  value: number | null;
  onChange: (m: number | null) => void;
}) {
  const chip = (on: boolean) =>
    `inline-flex h-[36px] shrink-0 items-center justify-center whitespace-nowrap rounded-full border px-[11px] text-[13px] font-bold leading-none transition-colors tnum sm:px-[10px] ${
      on
        ? "border-[#0F1728] bg-[#0F1728] text-white"
        : "border-[#E2E8F0] bg-white/80 text-[#334155] hover:border-[#CBD5E1] hover:text-[#0F1728]"
    }`;

  return (
    <div data-month-chips-wrap className="-mx-4 mt-[12px] sm:mx-0">
      <div
        data-month-chips
        role="group"
        aria-label={copy.monthChipsAria}
        className="no-scrollbar overflow-x-auto px-4 pb-[2px] sm:px-0"
      >
        <div className="mx-auto flex w-max items-center gap-[5px]">
          <button
            type="button"
            data-month-chip="all"
            aria-pressed={value === null}
            onClick={() => onChange(null)}
            className={chip(value === null)}
          >
            {copy.monthAll}
          </button>
          {Array.from({ length: 12 }, (_, m) => (
            <button
              key={m}
              type="button"
              data-month-chip={String(m + 1)}
              aria-pressed={value === m}
              onClick={() => onChange(value === m ? null : m)}
              className={chip(value === m)}
            >
              {monthName(m, lang)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
