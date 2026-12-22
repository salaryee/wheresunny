"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import type { City, Lang } from "@/lib/types";
import { cityConclusion, conclusionBadges } from "@/lib/conclusion";
import { cityCopy } from "@/lib/city-copy";
import type { CompareLink } from "@/lib/cross-links";
import { withJosa } from "@/lib/v3";
import { trackGaEvent } from "@/lib/ga";
import { placeOf } from "@/lib/labels";
import { ArrowRight } from "./ArrowRight";
import { TrackLink } from "./TrackLink";
import { useUnit } from "./UnitProvider";
import { WeatherGlyph } from "./WeatherGlyph";

/**
 * The three-second answer, directly under the city name — toss-flat (2026-12-22).
 *
 * No rounded yellow box any more: a plain white block with a thin 3 px #F59E0B bar
 * on the left, the conclusion in heavy ink type, the turning line, the two measured
 * figures as plain text (no bordered capsules) and the comparisons as one quiet line
 * of text links — `방콕과 비교 · 푸켓과 비교 · 다낭과 비교` plus the picker trigger.
 *
 * Everything is computed in this render from the city's own 52 measured weeks, so the
 * sentence is in the server HTML, not added after paint.
 */
export function CityConclusionCard({
  city,
  lang,
  onCompare,
  compares,
  base = "",
  week,
}: {
  city: City;
  lang: Lang;
  /** opens the city picker — the same modal the header's compare button opens */
  onCompare?: () => void;
  /** the popular comparisons the server built for this city */
  compares?: CompareLink[];
  /** `/ko` on the Korean screen: every chip is a plain path, like the rest of the site */
  base?: string;
  /** the week selected on the screen — comparison links open that same week */
  week: number;
}) {
  const s = cityCopy(lang);
  const { unit } = useUnit();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const conclusion = useMemo(() => cityConclusion(city, lang), [city, lang]);
  // the server HTML and the hydration render print the same unit (°C on both
  // languages); the reader's °F toggle takes over once the page has mounted
  const badges = conclusionBadges(conclusion, mounted ? unit : "c", lang);
  const place = placeOf(city, lang);

  /** the other side of each comparison that names this city, at most three */
  const chips = useMemo(() => {
    if (!compares) return [];
    const list: { link: CompareLink; other: string }[] = [];
    for (const link of compares) {
      const [a, b] = link.pair.split("-vs-");
      if (a === city.slug) list.push({ link, other: lang === "ko" ? link.koB : link.enB });
      else if (b === city.slug) list.push({ link, other: lang === "ko" ? link.koA : link.enA });
      if (list.length >= 3) break;
    }
    return list;
  }, [compares, city.slug, lang]);

  return (
    <section aria-label={s.conclusionTag} className="mt-[14px] border-l-[3px] border-[#F59E0B] pl-[12px]">
      <span className="block text-t12 font-extrabold leading-none text-[#B45309]">
        {place.country ? `${place.country} · ` : ""}
        {s.conclusionTag}
      </span>
      <p className="m-0 mt-[5px] text-t22 font-extrabold leading-[1.3] text-[#0F1728] [word-break:keep-all] [text-wrap:balance]">
        {conclusion.headline}
      </p>
      <p className="m-0 mt-[4px] text-t14 font-semibold leading-[1.5] text-[#475569] [word-break:keep-all]">
        {conclusion.turning}
      </p>

      {/* the two measured figures as plain text — no capsule, no border */}
      <div className="mt-[8px] flex flex-wrap items-center gap-x-[14px] gap-y-[2px] text-t12 font-bold leading-none text-[#334155] tnum">
        <span className="inline-flex items-center gap-[4px]">
          <WeatherGlyph tone="wet" size={13} />
          {badges.rain}
        </span>
        <span className="inline-flex items-center gap-[4px]">
          <svg width="13" height="13" viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false" className="shrink-0">
            <path
              d="M12.2 11.4V4.5a2.2 2.2 0 1 0-4.4 0v6.9a3.8 3.8 0 1 0 4.4 0Z"
              fill="#FFFFFF"
              stroke="#475569"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <circle cx="10" cy="14.2" r="2" fill="#E4711B" />
            <path d="M10 8v6.2" stroke="#E4711B" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          {badges.temp}
        </span>
      </div>

      {/* 방콕과 비교 · 푸켓과 비교 · 다낭과 비교 — one quiet line of text links */}
      {chips.length ? (
        <div className="mt-[6px] flex flex-wrap items-center gap-x-[6px] gap-y-[2px] text-t12 font-bold leading-[1.4]">
          {chips.map(({ link, other }, i) => (
            <Fragment key={link.pair}>
              {i > 0 ? (
                <span aria-hidden="true" className="text-[#64748B]">
                  ·
                </span>
              ) : null}
              <TrackLink
                href={`${base}/compare/${link.pair}/w${week}`}
                event="compare_click"
                params={{ city: city.slug, target: link.pair, week, lang, source: "conclusion_chip" }}
                className="relative inline-flex min-h-[28px] items-center whitespace-nowrap text-[#B45309] no-underline after:absolute after:inset-x-0 after:top-1/2 after:h-[40px] after:-translate-y-1/2 after:content-['']"
              >
                {lang === "ko" ? s.compareChip(withJosa(other, "과", "와")) : s.compareChip(other)}
              </TrackLink>
            </Fragment>
          ))}
        </div>
      ) : null}
      {onCompare ? (
        <button
          type="button"
          onClick={() => {
            trackGaEvent("compare_click", { city: city.slug, target: "picker", week, lang, source: "conclusion_cta" });
            onCompare?.();
          }}
          className="relative mt-[2px] inline-flex min-h-[32px] items-center gap-[3px] text-t12 font-bold leading-[1.4] text-[#475569] after:absolute after:inset-x-0 after:top-1/2 after:h-[40px] after:-translate-y-1/2 after:content-[''] hover:text-[#0F1728]"
        >
          {s.compareCta}
          <ArrowRight size={11} className="shrink-0" />
        </button>
      ) : null}
    </section>
  );
}
