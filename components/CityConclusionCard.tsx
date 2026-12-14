"use client";

import { useEffect, useMemo, useState } from "react";
import type { City, Lang } from "@/lib/types";
import { cityConclusion, conclusionBadges } from "@/lib/conclusion";
import { cityCopy } from "@/lib/city-copy";
import { useUnit } from "./UnitProvider";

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
 */
export function CityConclusionCard({ city, lang }: { city: City; lang: Lang }) {
  const s = cityCopy(lang);
  const { unit } = useUnit();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const conclusion = useMemo(() => cityConclusion(city, lang), [city, lang]);
  const badges = conclusionBadges(conclusion, mounted ? unit : lang === "en" ? "f" : "c", lang);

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
          <span aria-hidden="true">🌧</span>
          {badges.rain}
        </span>
        <span className="inline-flex items-center gap-[5px] whitespace-nowrap rounded-full border border-[#E1E9F3] bg-white px-[9px] py-[4px] text-[11.5px] font-bold tracking-[-0.01em] text-[#334155] tnum">
          <span aria-hidden="true">🌡️</span>
          {badges.temp}
        </span>
      </div>
    </section>
  );
}
