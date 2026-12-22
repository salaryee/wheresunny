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
 * toss-flat (2026-12-22): a borderless Toss-securities style list row —
 * `순위 · 국기 · 도시` on the left, the `가장 맑음` status as plain green text (no
 * green capsule), then the twelve bars and the two run lines. Rows are separated by a
 * hairline (#F2F4F6); there is no card border, shadow or radius.
 *
 * The twelve bars are still the whole point: i bar = 1 month, coloured on the two
 * axes the site grades on — how often it rains *and* how much falls.
 */

/** 맑음 · 보통 · 비 잦음 — the three levels home-types' `tone` encodes */
export const BAR: Record<0 | 1 | 2, string> = {
  0: "bg-[#10B981]",
  1: "bg-[#D1D5DB]",
  2: "bg-[#3B82F6]",
};

export function TimingCard({
  card,
  rank = 1,
  lang,
  copy,
  base,
  from,
  mounted,
  tab,
}: {
  card: Card;
  /** 1-based position in the feed tab — the tabular rank at the left of the row */
  rank?: number;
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
  // a year with no green month (London, Paris) has no "sunniest" to point at: the row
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
      className="group block border-b border-[#F2F4F6] py-[14px] no-underline last:border-b-0 active:bg-[#FAFBFC]"
    >
      <div className="flex items-start gap-[7px]">
        <span className="mt-[3px] w-[14px] shrink-0 text-center text-t14 font-extrabold leading-none text-[#0F1728] tnum">
          {rank}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="m-0 flex min-w-0 items-center gap-[5px]">
                <CountryFlag cc={card.cc} className="shrink-0 text-t16 leading-none" />
                <span className="truncate text-t16 font-extrabold leading-[1.2] text-[#0F1728]">{card.name}</span>
              </p>
              {card.country ? (
                <p className="m-0 mt-[1px] truncate pl-[21px] text-t12 font-semibold leading-[1.25] text-[#64748B]">{card.country}</p>
              ) : null}
            </div>
            <span
              className={`inline-flex shrink-0 items-center gap-[3px] whitespace-nowrap text-t12 font-bold leading-none ${
                hasSunnyMonth ? "text-[#027A48]" : "text-[#475569]"
              }`}
            >
              {hasSunnyMonth ? <WeatherGlyph tone="ideal" size={12} /> : null}
              <span>{hasSunnyMonth ? copy.dryBadge(span) : copy.leastRainBadge(span)}</span>
            </span>
          </div>

          {/* twelve months, one bar each — colour carries rain days and volume together */}
          <div className="mt-[10px] flex items-center gap-[2px]" aria-hidden="true">
            {card.months.map((m) => (
              <div key={m.m} className="group/seg relative flex flex-1 items-center py-[8px]">
                <span className={`block h-[6px] w-full rounded-full ${BAR[m.tone]}`} />
                <span
                  className={`pointer-events-none absolute bottom-full z-30 mb-[1px] hidden whitespace-nowrap rounded-chip bg-[#0F1728] px-[8px] py-[6px] text-t12 font-semibold leading-none text-white shadow-card lg:block lg:opacity-0 lg:transition-opacity lg:duration-100 lg:group-hover/seg:opacity-100 ${
                    m.m <= 1 ? "left-0" : m.m >= 10 ? "right-0" : "left-1/2 -translate-x-1/2"
                  }`}
                >
                  {monthName(m.m, lang)} · {rainDaysText(m.rain, lang)} · {ko ? "낮" : "High"} {tempValue(m.hi, unit)}° /{" "}
                  {ko ? "밤" : "Low"} {tempValue(m.lo, unit)}°
                </span>
              </div>
            ))}
          </div>
          <div className="-mt-[3px] flex justify-between text-t12 font-semibold leading-none text-[#64748B]">
            <span>{monthName(0, lang)}</span>
            <span>{monthName(11, lang)}</span>
          </div>

          <div className="mt-[10px] flex flex-col gap-[4px]">
            <div className="flex items-baseline gap-[6px]">
              <span className="w-[52px] shrink-0 text-t12 font-bold leading-none text-[#027A48]">{copy.dry}</span>
              <span className="min-w-0 flex-1 truncate text-t14 font-extrabold leading-none text-[#0F1728] tnum">
                {runLabel(card.dry.a, card.dry.b, lang)}
              </span>
              <span className="shrink-0 text-t12 font-semibold leading-none text-[#475569] tnum">
                {rainDaysText(card.dry.rain, lang)}
              </span>
            </div>
            <div className="flex items-baseline gap-[6px]">
              {card.even ? (
                <span className="min-w-0 truncate text-t12 font-semibold leading-none text-[#475569]">
                  {copy.even(rainBandText(card.minRain, card.maxRain, lang))}
                </span>
              ) : (
                <>
                  <span className="w-[52px] shrink-0 text-t12 font-bold leading-none text-[#475569]">{copy.wet}</span>
                  <span className="min-w-0 flex-1 truncate text-t14 font-extrabold leading-none text-[#0F1728] tnum">
                    {runLabel(card.wet.a, card.wet.b, lang)}
                  </span>
                  <span className="shrink-0 text-t12 font-semibold leading-none text-[#475569] tnum">{wetBand}</span>
                </>
              )}
            </div>
          </div>

          <div className="mt-[9px] flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-[4px] text-t12 font-bold leading-none tnum ${
                cold ? "text-[#475569]" : "text-[#334155]"
              }`}
            >
              {cold ? <WeatherGlyph tone="cold" size={13} /> : null}
              {ko ? "낮" : "High"} {tempValue(card.dry.hi, unit)}° / {ko ? "밤" : "Low"} {tempValue(card.dry.lo, unit)}°
            </span>
            <span className="inline-flex shrink-0 items-center gap-[2px] whitespace-nowrap text-t12 font-semibold leading-none text-[#64748B] transition-colors tnum group-hover:text-[#0F1728]">
              {copy.seeDetail}
              <ArrowRight size={11} className="shrink-0" />
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
