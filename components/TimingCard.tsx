"use client";

import Link from "next/link";
import { trackGaEvent } from "@/lib/ga";
import { tempValue } from "@/lib/origin";
import { monthName, rainBandText, rainDaysText, runLabel, monthSpan } from "@/lib/timing-words";
import type { HomeCopy } from "@/lib/home-copy";
import type { TimingCard as Card } from "@/lib/home-types";
import type { Lang } from "@/lib/types";
import { ArrowRight } from "./ArrowRight";
import { CountryFlag } from "./CountryFlag";
import { WeatherGlyph } from "./WeatherGlyph";
import { useUnit } from "./UnitProvider";

/**
 * One destination's year, on the home feed.
 *
 * The twelve bars are the whole point: a reader who already picked a destination sees,
 * in one glance, which months are green and which are blue, then reads the two runs
 * underneath. The bars are coloured on the two axes the site grades on — how often it
 * rains *and* how much falls — so a month of three downpours (Singapore in November)
 * is blue even though it only rains on three days a week.
 *
 * Temperature never leaves the card: a dry December in Tokyo is dry and 10°, and a
 * reader must not read "가장 맑음" as "go now". Mobile shows the dry run's high and low,
 * desktop adds every month's pair on hover.
 */

/** 맑음 · 보통 · 비 잦음 — the three levels home-types' `tone` encodes */
export const BAR: Record<0 | 1 | 2, string> = {
  0: "bg-[#10B981]",
  1: "bg-[#D1D5DB]",
  2: "bg-[#3B82F6]",
};

export function TimingCard({
  card,
  lang,
  copy,
  base,
  from,
  mounted,
  tab,
}: {
  card: Card;
  lang: Lang;
  copy: HomeCopy;
  base: string;
  from: string;
  /** false on SSR and the hydration render: the anchor is a clean URL until then */
  mounted: boolean;
  /** which feed tab the card was drawn under — the GA click event names it */
  tab?: string;
}) {
  const { unit } = useUnit();
  const ko = lang === "ko";
  const span = monthSpan(card.dry.a, card.dry.b, lang);
  // a dry run that sits in winter says so before the reader books it
  const cold = card.dry.hi < 12;
  // a year with no green month (London, Paris) has no "sunniest" to point at: the badge
  // then names the one thing the bars do say — that it rains least there.
  const hasSunnyMonth = card.months.some((m) => m.tone === 0);
  const href = mounted
    ? `${base}/city/${card.slug}?w=${card.week}${from ? `&from=${from}` : ""}`
    : `${base}/city/${card.slug}`;
  const wetBand = rainBandText(card.wet.minRain, card.wet.maxRain, lang);

  return (
    <Link
      href={href}
      onClick={() =>
        trackGaEvent("timing_card_click", {
          city_slug: card.slug,
          week: card.week,
          tab: tab ?? "",
          lang,
          source: "home_feed",
        })
      }
      className="group flex flex-col rounded-2xl border border-[#E5E8EB] bg-white p-4 no-underline shadow-[0_1px_2px_rgba(15,23,40,.04)] transition-shadow hover:border-[#D7DEE8] hover:shadow-[0_10px_28px_-20px_rgba(15,23,40,.45)]"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="m-0 flex min-w-0 items-center gap-[5px]">
            <CountryFlag cc={card.cc} className="shrink-0 text-[15px] leading-none" />
            <span className="truncate text-[16.5px] font-extrabold leading-[1.2] tracking-[-0.035em] text-[#0F1728]">
              {card.name}
            </span>
          </p>
          {card.country ? (
            <p className="m-0 mt-[2px] truncate text-[12px] font-semibold leading-[1.3] tracking-[-0.01em] text-[#64748B]">
              {card.country}
            </p>
          ) : null}
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-[3px] rounded-full px-[8px] py-[4px] text-[11.5px] font-bold leading-none tracking-[-0.01em] ${
            hasSunnyMonth ? "bg-[#ECFDF3] text-[#027A48]" : "bg-[#F1F5F9] text-[#475569]"
          }`}
        >
          {hasSunnyMonth ? <WeatherGlyph tone="ideal" size={12} /> : null}
          <span className="whitespace-nowrap">{hasSunnyMonth ? copy.dryBadge(span) : copy.leastRainBadge(span)}</span>
        </span>
      </div>

      {/* twelve months, one bar each — colour carries rain days and volume together */}
      <div className="mt-[13px] flex items-center gap-[2px]" aria-hidden="true">
        {card.months.map((m) => (
          <div key={m.m} className="group/seg relative flex flex-1 items-center py-[8px]">
            <span className={`block h-[6px] w-full rounded-full ${BAR[m.tone]}`} />
            <span
              className={`pointer-events-none absolute bottom-full z-30 mb-[1px] hidden whitespace-nowrap rounded-[8px] bg-[#0F1728] px-[8px] py-[6px] text-[11px] font-semibold leading-none tracking-[-0.01em] text-white shadow-[0_8px_20px_-10px_rgba(15,23,40,.6)] lg:block lg:opacity-0 lg:transition-opacity lg:duration-100 lg:group-hover/seg:opacity-100 ${
                m.m <= 1 ? "left-0" : m.m >= 10 ? "right-0" : "left-1/2 -translate-x-1/2"
              }`}
            >
              {monthName(m.m, lang)} · {rainDaysText(m.rain, lang)} · {ko ? "낮" : "High"} {tempValue(m.hi, unit)}° /{" "}
              {ko ? "밤" : "Low"} {tempValue(m.lo, unit)}°
            </span>
          </div>
        ))}
      </div>
      <div className="-mt-[3px] flex justify-between text-[10px] font-semibold leading-none tracking-[-0.01em] text-[#64748B]">
        <span>{monthName(0, lang)}</span>
        <span>{monthName(11, lang)}</span>
      </div>

      <div className="mt-[11px] flex flex-col gap-[5px]">
        <div className="flex items-baseline gap-[6px]">
          <span className="shrink-0 text-[11.5px] font-bold leading-none tracking-[-0.01em] text-[#A86000]">
            {copy.dry}
          </span>
          <span className="min-w-0 flex-1 truncate text-[13px] font-extrabold leading-none tracking-[-0.02em] text-[#0F1728] tnum">
            {runLabel(card.dry.a, card.dry.b, lang)}
          </span>
          <span className="shrink-0 text-[11.5px] font-semibold leading-none tracking-[-0.01em] text-[#475569] tnum">
            {rainDaysText(card.dry.rain, lang)}
          </span>
        </div>
        <div className="flex items-baseline gap-[6px]">
          {card.even ? (
            <span className="min-w-0 truncate text-[12px] font-semibold leading-none tracking-[-0.01em] text-[#475569]">
              {copy.even(rainBandText(card.minRain, card.maxRain, lang))}
            </span>
          ) : (
            <>
              <span className="shrink-0 text-[11.5px] font-bold leading-none tracking-[-0.01em] text-[#3F6C93]">
                {copy.wet}
              </span>
              <span className="min-w-0 flex-1 truncate text-[13px] font-extrabold leading-none tracking-[-0.02em] text-[#0F1728] tnum">
                {runLabel(card.wet.a, card.wet.b, lang)}
              </span>
              <span className="shrink-0 text-[11.5px] font-semibold leading-none tracking-[-0.01em] text-[#475569] tnum">
                {wetBand}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="mt-[11px] flex items-center justify-between gap-2 border-t border-[#F1F4F9] pt-[9px]">
        <span
          className={`inline-flex items-center gap-[4px] text-[12.5px] font-bold leading-none tracking-[-0.02em] tnum ${
            cold ? "text-[#35597F]" : "text-[#334155]"
          }`}
        >
          {cold ? <WeatherGlyph tone="cold" size={13} /> : null}
          {ko ? "낮" : "High"} {tempValue(card.dry.hi, unit)}° / {ko ? "밤" : "Low"} {tempValue(card.dry.lo, unit)}°
        </span>
        <span className="inline-flex shrink-0 items-center gap-[2px] whitespace-nowrap text-[11.5px] font-semibold leading-none tracking-[-0.01em] text-[#64748B] transition-colors tnum group-hover:text-[#0F1728]">
          {copy.seeDetail}
          <ArrowRight size={11} className="shrink-0" />
        </span>
      </div>
    </Link>
  );
}
