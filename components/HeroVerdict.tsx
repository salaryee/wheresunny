"use client";

import Link from "next/link";
import type { HomeCopy } from "@/lib/home-copy";
import { tempValue } from "@/lib/origin";
import type { Lang, Unit } from "@/lib/types";
import { monthName } from "@/lib/timing-words";
import { VERDICT_GOOD, VERDICT_WARN, type VerdictClass } from "@/lib/hero-verdict";
import { ArrowRight } from "./ArrowRight";

/**
 * The hero's `1초 판정 결과 카드` (v6, 2026-12-23).
 *
 * Shown directly under the hero sentence as soon as the reader has BOTH a month
 * (`언제`) and a destination (`어디로`) — no navigation. Three flat, thin tinted cards:
 *
 *   · rainy  (⚠, #FFFBEB · #B45309) — the month reaches the 3.0 rainy-days bar; the
 *     link offers the city's clearest month instead (`대신 9월 추천 (비 1.3일) →`) and
 *     opens it at that month's clearest week;
 *   · good   (✓, #ECFDF3 · #027A48) — the month grades ideal; the link opens the
 *     chosen month at its clearest week (`2월 상세 보기 →`);
 *   · mid    (•, #F2F4F6 · #334155) — everything else; the link compares the clearest
 *     month (`가장 맑은 9월 비교 →`).
 *
 * Every figure is the city's real monthly average from the same NASA POWER weekly
 * cells the city page draws — nothing is rounded up or made up. A small `다시 고르기`
 * button on the top right resets the month and destination.
 */

export type HeroVerdictData = {
  slug: string;
  /** the city name as this page's language says it */
  name: string;
  /** 0–11 */
  month: number;
  cls: VerdictClass;
  /** rainy days per 7-day week in the chosen month (one decimal) */
  rain: number;
  /** daytime high °C in the chosen month */
  hi: number;
  /** clearest week of the chosen month — the `{M}월 상세 보기` target */
  week: number;
  best: { month: number; week: number; rain: number };
};

const TONES: Record<"rainy" | "good" | "mid", { card: string; ink: string; prefix: string }> = {
  rainy: { card: "bg-[#FFFBEB]", ink: "text-[#B45309]", prefix: "⚠" },
  good: { card: "bg-[#ECFDF3]", ink: "text-[#027A48]", prefix: "✓" },
  mid: { card: "bg-[#F2F4F6]", ink: "text-[#334155]", prefix: "•" },
};

export function HeroVerdict({
  lang,
  copy,
  base,
  from,
  mounted,
  unit,
  data,
  onReset,
  onTrack,
}: {
  lang: Lang;
  copy: HomeCopy;
  base: string;
  from: string;
  mounted: boolean;
  unit: Unit;
  data: HeroVerdictData;
  onReset: () => void;
  onTrack: (kind: string) => void;
}) {
  const kind: "rainy" | "good" | "mid" = data.cls === VERDICT_WARN ? "rainy" : data.cls === VERDICT_GOOD ? "good" : "mid";
  const tone = TONES[kind];
  const mName = monthName(data.month, lang);
  const bestName = monthName(data.best.month, lang);

  const title =
    kind === "rainy"
      ? copy.verdictRainyTitle(data.name, mName)
      : kind === "good"
        ? copy.verdictGoodTitle(data.name, mName)
        : copy.verdictMidTitle(data.name, mName);
  const linkText =
    kind === "rainy"
      ? copy.verdictRainyAlt(bestName, data.best.rain.toFixed(1))
      : kind === "good"
        ? copy.verdictGoodLink(mName)
        : copy.verdictMidLink(bestName);
  const linkWeek = kind === "good" ? data.week : data.best.week;
  const href = mounted ? `${base}/city/${data.slug}?w=${linkWeek}&from=${from}` : `${base}/city/${data.slug}`;
  /** v8: the rainy card keeps the `대신 N월 추천` hint and adds `상세 보기 →` for the chosen month itself */
  const detailHref = mounted
    ? `${base}/city/${data.slug}?w=${data.week}&from=${from}`
    : `${base}/city/${data.slug}`;
  const stats = copy.verdictStats(data.rain.toFixed(1), String(tempValue(data.hi, unit)));

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={copy.verdictAria}
      data-hero-verdict={kind}
      data-verdict-slug={data.slug}
      data-verdict-month={data.month + 1}
      className={`mt-[10px] rounded-control px-[12px] py-[10px] ${tone.card}`}
    >
      <div className="flex items-start justify-between gap-[8px]">
        <div className="min-w-0">
          <p className={`m-0 text-t14 font-extrabold leading-[1.3] [word-break:keep-all] ${tone.ink}`}>
            <span aria-hidden="true">{tone.prefix}</span> {title}
          </p>
          <p className="m-0 mt-[3px] text-[13px] font-semibold leading-[1.35] text-[#475569] tnum">{stats}</p>
        </div>
        <button
          type="button"
          data-verdict-reset
          onClick={onReset}
          aria-label={copy.verdictReset}
          className="inline-flex shrink-0 items-center gap-[2px] rounded-full px-[4px] py-[2px] text-t12 font-bold leading-none text-[#475569] transition-colors hover:text-[#0F1728]"
        >
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
            <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
          <span className="whitespace-nowrap">{copy.verdictReset}</span>
        </button>
      </div>
      <div className="mt-[6px] flex flex-wrap items-center gap-x-[12px] gap-y-[2px]">
        <Link
          href={href}
          data-verdict-link
          onClick={() => onTrack(kind)}
          className={`inline-flex max-w-full items-center gap-[4px] rounded-chip py-[2px] text-[13px] font-extrabold leading-[1.35] no-underline transition-opacity hover:opacity-80 ${tone.ink}`}
        >
          <span className="min-w-0 [word-break:keep-all]">{linkText}</span>
          <ArrowRight size={12} className="shrink-0" />
        </Link>
        {kind === "rainy" ? (
          <Link
            href={detailHref}
            data-verdict-detail
            onClick={() => onTrack("detail")}
            className="inline-flex shrink-0 items-center gap-[3px] whitespace-nowrap rounded-chip py-[2px] text-[13px] font-bold leading-[1.35] text-[#475569] no-underline transition-colors hover:text-[#0F1728]"
          >
            <span>{copy.verdictDetailLink}</span>
            <ArrowRight size={12} className="shrink-0" />
          </Link>
        ) : null}
      </div>
    </div>
  );
}
