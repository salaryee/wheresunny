"use client";

import { useEffect, useMemo, useState } from "react";
import type { City, Lang } from "@/lib/types";
import { cityConclusion, conclusionBadges } from "@/lib/conclusion";
import { cityCopy } from "@/lib/city-copy";
import type { CompareLink } from "@/lib/cross-links";
import { withJosa } from "@/lib/v3";
import { trackGaEvent } from "@/lib/ga";
import { ArrowRight } from "./ArrowRight";
import { TrackLink } from "./TrackLink";
import { useUnit } from "./UnitProvider";
import { WeatherGlyph } from "./WeatherGlyph";

/**
 * The three-second answer, directly under the city name.
 *
 * Everything on it is computed in this render, from the city's own 52 measured weeks —
 * no `useEffect`, no client-side fetch — because the sentence is the page's reason to
 * exist for a reader arriving from a search result, and it has to be in the HTML the
 * server sends, not added after paint.
 *
 * The two badges are the numbers behind the sentence: how often it rains a week in that
 * window, and how warm the afternoons are. The server prints the language's own unit
 * (°F on the English page, °C on the Korean one) and the reader's toggle takes over
 * once the page has mounted, so the first paint never disagrees with the HTML.
 *
 * Under the badges sits the page's second question. A reader who has just read "go in
 * November" usually has one more: "than where?" — so the comparison is one tap away
 * here, at the moment the answer lands, instead of only in the header. The chips are
 * the comparisons this city already has a page for (`lib/cross-links`): a real
 * `/compare/{pair}/w{week}` every time, never a pair the site would 404 on, and only
 * the ones that actually name this city — a chip that says "vs Phuket" has to open
 * this city against Phuket, not two other places.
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
  /** the week selected on the screen — comparison chips open that same week */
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
  // languages, matching the monthly table and the timeline); the reader's °F
  // toggle / US geo default takes over once the page has mounted
  const badges = conclusionBadges(conclusion, mounted ? unit : "c", lang);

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
    <section
      aria-label={s.conclusionTag}
      className="mt-[14px] rounded-[18px] border border-[#DCE6F2] bg-[linear-gradient(180deg,#F6FAFF_0%,#FFFFFF_64%)] px-[14px] py-[13px] shadow-[0_1px_2px_rgba(15,23,40,.04)] sm:px-4"
    >
      <span className="block text-[11px] font-extrabold uppercase tracking-[0.06em] text-[#2C6DB5]">{s.conclusionTag}</span>
      <p className="m-0 mt-[5px] text-[18px] font-extrabold leading-[1.32] tracking-[-0.04em] text-[#0F1728] [word-break:keep-all] [text-wrap:balance] sm:text-[19px]">
        {conclusion.headline}
      </p>
      <p className="m-0 mt-[4px] text-[12.5px] font-semibold leading-[1.5] tracking-[-0.012em] text-[#475569] [word-break:keep-all]">
        {conclusion.turning}
      </p>
      <div className="mt-[9px] flex flex-wrap gap-[5px]">
        <span className="inline-flex items-center gap-[5px] whitespace-nowrap rounded-full border border-[#E1E9F3] bg-white px-[9px] py-[4px] text-[11.5px] font-bold tracking-[-0.01em] text-[#334155] tnum">
          <WeatherGlyph tone="wet" size={13} />
          {badges.rain}
        </span>
        <span className="inline-flex items-center gap-[5px] whitespace-nowrap rounded-full border border-[#E1E9F3] bg-white px-[9px] py-[4px] text-[11.5px] font-bold tracking-[-0.01em] text-[#334155] tnum">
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

      {onCompare ? (
        <div className="mt-[11px] border-t border-[#F1F5F9] pt-[9px]">
          <button
            type="button"
            onClick={() => {
              trackGaEvent("compare_click", { city: city.slug, target: "picker", week, lang, source: "conclusion_cta" });
              onCompare?.();
            }}
            className="inline-flex min-h-[24px] items-center gap-[3px] text-[12.5px] font-[700] tracking-[-0.02em] text-[#1D4ED8]"
          >
            {s.compareCta}
            <ArrowRight size={12} className="shrink-0" />
          </button>
          {chips.length ? (
            <div className="mt-[6px] -mb-[1px] flex flex-wrap items-center gap-[5px]">
              {chips.map(({ link, other }) => (
                <TrackLink
                  key={link.pair}
                  href={`${base}/compare/${link.pair}/w${week}`}
                  event="compare_click"
                  params={{ city: city.slug, target: link.pair, week, lang, source: "conclusion_chip" }}
                  className="relative inline-flex items-center whitespace-nowrap rounded-full border border-[#E1E9F3] bg-white px-[9px] py-[4px] text-[11.5px] font-[650] tracking-[-0.01em] text-[#334155] no-underline after:absolute after:inset-x-0 after:top-1/2 after:h-[40px] after:-translate-y-1/2 after:content-['']"
                >
                  {lang === "ko" ? s.compareChip(withJosa(other, "과", "와")) : s.compareChip(other)}
                </TrackLink>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
