"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import type { City, Lang } from "@/lib/types";
import { cityConclusion, conclusionBadges, type ConclusionTimelineTone } from "@/lib/conclusion";
import { cityCopy } from "@/lib/city-copy";
import { monthIndex } from "@/lib/format";
import { TIMING_YEAR, monthName } from "@/lib/timing-words";
import type { CompareLink } from "@/lib/cross-links";
import { withJosa } from "@/lib/v3";
import { placeOf } from "@/lib/labels";
import { TrackLink } from "./TrackLink";
import { useUnit } from "./UnitProvider";
import { WeatherGlyph } from "./WeatherGlyph";

/**
 * The three-second answer, directly under the city name — toss-flat + data visual (v3,
 * 2026-12-23).
 *
 * One scan line instead of a paragraph: the best stretch in heavy ink (`12월 4주 ~
 * 1월 3주`) with its one short phrase beside it (`가장 맑아요`), the year as a 52-week
 * mini timeline (gold = best window, gray = ordinary, blue = rainy week), and a ▼
 * marker on the selected week that slides when the week changes — so a tap on `±1~2주`
 * moves the marker without leaving the block. Two measured figures stay as compact
 * text (`비 1일/주 · 낮 21°`), and the comparisons are one quiet line of text links.
 * (The old `다른 도시와 날씨 비교하기 →` button is gone: the header ⇄ button already
 * opens the same picker.)
 *
 * Everything is computed in this render from the city's own 52 measured weeks, so the
 * headline and the timeline are in the server HTML, not added after paint.
 */

const TONE_BG: Record<ConclusionTimelineTone, string> = {
  best: "#F59E0B",
  mid: "#E5E8EB",
  wet: "#60A5FA",
};

export function CityConclusionCard({
  city,
  lang,
  compares,
  base = "",
  week,
}: {
  city: City;
  lang: Lang;
  /** the popular comparisons the server built for this city */
  compares?: CompareLink[];
  /** `/ko` on the Korean screen: every chip is a plain path, like the rest of the site */
  base?: string;
  /** the week selected on the screen — the ▼ marker sits on it and slides to the next */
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

  /** where June starts on the same 52-week axis the weeks are numbered on */
  const junePct = useMemo(() => {
    const w = city.weeks.find((k) => monthIndex(k.w, TIMING_YEAR) === 5)?.w ?? 23;
    return ((w - 0.5) / 52) * 100;
  }, [city.weeks]);

  const markerPct = ((Math.min(52, Math.max(1, week)) - 0.5) / 52) * 100;

  return (
    <section aria-label={s.conclusionTag} className="mt-[14px] border-l-[3px] border-[#F59E0B] pl-[12px]">
      <span className="block text-t12 font-extrabold leading-none text-[#B45309]">
        {place.country ? `${place.country} · ` : ""}
        {s.conclusionTag}
      </span>

      {/* one scan line: the best stretch, then its short phrase beside (or under) it */}
      <div className="mt-[6px] flex flex-wrap items-baseline gap-x-[8px] gap-y-[1px]">
        <p
          data-conclusion-span
          className="m-0 text-t18 font-extrabold leading-[1.3] tracking-[-0.025em] text-[#0F1728] tnum [word-break:keep-all]"
        >
          {conclusion.span}
        </p>
        <span data-conclusion-short className="text-t14 font-bold leading-none text-[#B45309] [word-break:keep-all]">
          {conclusion.short}
        </span>
      </div>

      {/* the year in 52 measured weeks — gold best window · gray ordinary · blue rainy */}
      <div
        data-timeline
        role="img"
        aria-label={`${s.timelineAria(conclusion.span)}`}
        className="mt-[9px]"
      >
        <div className="relative h-[9px]" aria-hidden="true">
          <span
            data-timeline-marker
            data-week={week}
            className="absolute top-0 -translate-x-1/2 transition-[left] duration-[350ms] ease-out motion-reduce:transition-none"
            style={{ left: `${markerPct}%` }}
          >
            <svg width="10" height="8" viewBox="0 0 10 8" fill="none" aria-hidden="true" focusable="false" className="block">
              <path d="M0.5 0.5h9L5 7.5 0.5 0.5Z" fill="#0F1728" />
            </svg>
          </span>
        </div>
        <div data-timeline-bar className="flex h-[10px] w-full overflow-hidden rounded-full bg-[#E5E8EB]">
          {conclusion.timeline.map((tone, i) => (
            <span
              key={i}
              data-timeline-cell
              data-tone={tone}
              className="h-full min-w-0 flex-1"
              style={{ backgroundColor: TONE_BG[tone] }}
            />
          ))}
        </div>
        {/* month ticks under the bar, on the same axis: 1월 at the left edge, 6월 where June starts, 12월 at the right */}
        <div
          aria-hidden="true"
          className="relative mt-[4px] h-[12px] text-t12 font-semibold leading-none text-[#64748B] tnum"
        >
          <span className="absolute left-0 top-0">{monthName(0, lang)}</span>
          <span className="absolute top-0 -translate-x-1/2" style={{ left: `${junePct}%` }}>
            {monthName(5, lang)}
          </span>
          <span className="absolute right-0 top-0">{monthName(11, lang)}</span>
        </div>
      </div>

      {/* ● 최적 · ● 무난 · ● 비 잦음 — the three colours, one quiet line */}
      <div className="mt-[5px] flex flex-wrap items-center gap-x-[12px] gap-y-[2px] text-t12 font-semibold leading-none text-[#475569]">
        {(["best", "mid", "wet"] as const).map((tone) => (
          <span key={tone} className="inline-flex items-center gap-[5px]">
            <i
              aria-hidden="true"
              className="inline-block h-[8px] w-[8px] rounded-full"
              style={{ backgroundColor: TONE_BG[tone] }}
            />
            {s.timelineLegend[tone]}
          </span>
        ))}
      </div>

      {/* the two measured figures, compact — `비 1일/주 · 낮 21°` */}
      <div className="mt-[8px] flex flex-wrap items-center gap-x-[14px] gap-y-[2px] text-t12 font-bold leading-none text-[#334155] tnum">
        <span className="inline-flex items-center gap-[4px] whitespace-nowrap">
          <WeatherGlyph tone="wet" size={13} />
          {badges.rain}
        </span>
        <span className="inline-flex items-center gap-[4px] whitespace-nowrap">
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
    </section>
  );
}
