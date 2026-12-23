"use client";

import type { HomeCopy } from "@/lib/home-copy";
import { monthName } from "@/lib/timing-words";
import type { Lang } from "@/lib/types";
import { VACATION_TIERS, type VacationTier } from "@/lib/vacation-picks";
import { ArrowRight } from "./ArrowRight";
import { Sheet } from "./Sheet";

/**
 * The month bottom sheet — shared by the hero's `언제` chip and the `몇 월에 떠나세요?`
 * section's `[1월 ⌄]` chip (v6, 2026-12-23). Both read and write the same month state,
 * so picking a month in either place moves both.
 *
 * A clean 4×3 grid of the twelve months. With `allowUnset` (the hero's `언제`) a
 * full-width `미정` row sits above the grid: a reader who has not settled on a month
 * says so and the verdict card goes away, while the section keeps showing its default
 * next month. A tap selects, closes the sheet, and the sentence and both blocks below
 * re-rank for that month at once.
 */
export function MonthSheet({
  open,
  onClose,
  copy,
  lang,
  month,
  onPick,
  allowUnset = false,
  title,
  subtitle,
}: {
  open: boolean;
  onClose: () => void;
  copy: HomeCopy;
  lang: Lang;
  /** the selected month, or null when the hero's `언제` is still 미정 */
  month: number | null;
  onPick: (m: number | null) => void;
  /** hero variant: add the `미정` row above the 4×3 grid */
  allowUnset?: boolean;
  title?: string;
  subtitle?: string;
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title ?? copy.monthSheetTitle}
      subtitle={subtitle ?? copy.monthSheetSub}
    >
      {allowUnset ? (
        <button
          type="button"
          data-month-option="none"
          aria-pressed={month === null}
          onClick={() => onPick(null)}
          className={`mb-[8px] inline-flex h-[44px] w-full items-center justify-center rounded-control border text-t16 leading-none transition-colors ${
            month === null
              ? "border-[#FDE68A] bg-[#FFFBEB] font-extrabold text-[#B45309]"
              : "border-transparent bg-[#F2F4F6] font-bold text-[#334155] hover:bg-[#E5E8EB] active:bg-[#E5E8EB]"
          }`}
        >
          {copy.whenUnset}
        </button>
      ) : null}
      <div role="group" aria-label={copy.vacationChooseMonth} className="grid grid-cols-4 gap-[8px] pb-[2px]">
        {Array.from({ length: 12 }, (_, m) => {
          const on = m === month;
          return (
            <button
              key={m}
              type="button"
              data-month-option={m + 1}
              aria-pressed={on}
              onClick={() => onPick(m)}
              className={`inline-flex h-[48px] items-center justify-center rounded-control border text-t16 leading-none transition-colors tnum ${
                on
                  ? "border-[#FDE68A] bg-[#FFFBEB] font-extrabold text-[#B45309]"
                  : "border-transparent bg-[#F2F4F6] font-bold text-[#334155] hover:bg-[#E5E8EB] active:bg-[#E5E8EB]"
              }`}
            >
              {monthName(m, lang)}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}

/**
 * `3~4일 ⌄` — the trip-length bottom sheet behind the monthly sentence's second chip.
 *
 * Three large selectable rows: `3~4일 (단거리 추천)` · `5~6일 (근·중거리)` ·
 * `7일+ (장거리 포함)` with the existing hint line. A tap selects, closes, and the
 * sentence and picks update immediately.
 */
export function TierSheet({
  open,
  onClose,
  copy,
  tier,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  copy: HomeCopy;
  tier: VacationTier;
  onPick: (id: VacationTier) => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={copy.tierSheetTitle} subtitle={copy.tierSheetSub}>
      <ul aria-label={copy.vacationChooseLength} className="m-0 list-none p-0">
        {VACATION_TIERS.map((id) => {
          const t = copy.vacationTiers.find((x) => x.id === id) ?? copy.vacationTiers[0];
          const on = id === tier;
          return (
            <li key={id} className="border-b border-line-soft last:border-b-0">
              <button
                type="button"
                data-duration-option={id}
                aria-pressed={on}
                title={t.hint}
                onClick={() => onPick(id)}
                className={`flex w-full items-center justify-between gap-3 rounded-control px-[10px] py-[12px] text-left transition-colors ${
                  on ? "bg-[#FFFBEB]" : "hover:bg-[#F2F4F6] active:bg-[#F2F4F6]"
                }`}
              >
                <span className="min-w-0">
                  <span className="flex min-w-0 flex-wrap items-baseline gap-x-[4px]">
                    <span className="text-t16 font-extrabold leading-[1.3] text-[#0F1728]">
                      {t.label}
                    </span>
                    <span className={`text-t14 font-bold leading-[1.3] ${on ? "text-[#B45309]" : "text-[#64748B]"}`}>
                      ({t.desc})
                    </span>
                  </span>
                  <span className="mt-[2px] block text-t12 font-semibold leading-[1.35] text-[#475569]">
                    {t.hint}
                  </span>
                </span>
                {on ? (
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#B45309"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="shrink-0"
                  >
                    <path d="M4.6 12.4l4.6 4.6L19.4 6.8" />
                  </svg>
                ) : (
                  <ArrowRight size={12} className="shrink-0 text-[#475569]" />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
