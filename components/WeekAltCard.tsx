"use client";

import Link from "next/link";
import { toUnit } from "@/lib/format";
import { weekShort } from "@/lib/city-week";
import { trackGaEvent } from "@/lib/ga";
import type { CityTexts } from "@/lib/city-copy";
import type { Lang, Unit } from "@/lib/types";
import type { WeekAlt } from "@/lib/week-alts";
import { ArrowRight } from "./ArrowRight";
import { CountryFlag } from "./CountryFlag";

/**
 * The wet-week alternatives card (v8, 2026-12-23).
 *
 * Appears directly under `±1~2주 이동` ONLY when the selected week is a rainy week
 * (`weekIsRainy`: rainy days ≥ 3.0 or grade 🌧️) — a clear or ordinary week keeps
 * the v4 screen with no card at all. It names up to two similar cities that are
 * drier THAT SAME WEEK (`lib/week-alts-server.ts` picks them from the language's
 * popularity pool), each as one compact row:
 *
 *   🇹🇭 푸켓   비 0.5일 · 낮 29°   비교하기 →
 *
 * `비교하기 →` opens the head-to-head at the same week when the pair is one of the
 * protected comparisons (`/compare/a-vs-b/w{N}`), otherwise the alternative's own
 * city page at that week (`/city/{alt}?w={N}&from={from}`).
 */
export function WeekAltCard({
  lang,
  unit,
  week,
  year,
  citySlug,
  from,
  mounted,
  base,
  rain,
  alts,
  texts: s,
}: {
  lang: Lang;
  unit: Unit;
  week: number;
  year: number;
  citySlug: string;
  from: string;
  mounted: boolean;
  base: string;
  /** the current city's weekly rainy days — the card's one-line context */
  rain: number;
  alts: WeekAlt[];
  texts: CityTexts;
}) {
  if (alts.length === 0) return null;
  const title = s.altTitle(alts.length);
  return (
    <section
      data-week-alts
      aria-label={title}
      className="mt-[12px] rounded-control border border-[#E2E8F0] bg-white px-[12px] pb-[2px] pt-[10px]"
    >
      <h2 className="m-0 text-t14 font-extrabold leading-[1.35] text-[#0F1728] [word-break:keep-all]">{title}</h2>
      <p className="mb-0 mt-[1px] text-t12 font-semibold leading-[1.4] text-[#64748B] [word-break:keep-all]">
        {s.altSub(weekShort(week, lang, year), rain.toFixed(1))}
      </p>
      <div className="mt-[4px] divide-y divide-[#F2F4F6]">
        {alts.map((a) => {
          const href = a.pair
            ? `${base}/compare/${a.pair}/w${week}`
            : mounted
              ? `${base}/city/${a.slug}?from=${from}&w=${week}`
              : `${base}/city/${a.slug}`;
          return (
            <Link
              key={a.slug}
              href={href}
              data-week-alt={a.slug}
              onClick={() =>
                trackGaEvent("week_alt_click", {
                  city: citySlug,
                  alt: a.slug,
                  week,
                  via: a.pair ? "compare" : "city",
                  lang,
                })
              }
              className="flex min-h-[48px] items-center justify-between gap-[8px] py-[8px] no-underline"
            >
              <span className="flex min-w-0 items-center gap-[7px]">
                <CountryFlag cc={a.cc} className="shrink-0 text-t16 leading-none" />
                <span className="min-w-0">
                  <span className="block truncate text-t14 font-extrabold leading-[1.3] text-[#0F1728]">{a.name}</span>
                  <span className="block whitespace-nowrap text-t12 font-semibold leading-[1.3] text-[#475569] tnum">
                    {s.altRain((a.rain10 / 10).toFixed(1))} · {s.altHi(toUnit(a.hi, unit))}
                  </span>
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-[3px] whitespace-nowrap text-t12 font-extrabold leading-none text-[#B45309]">
                {s.altCta}
                <ArrowRight size={12} className="shrink-0" />
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
