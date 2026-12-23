"use client";

import type { CityCrossLinks as CrossLinks } from "@/lib/cross-links";
import { weekShort } from "@/lib/city-week";
import { cityCopy } from "@/lib/city-copy";
import type { Lang } from "@/lib/types";
import { TrackLink } from "./TrackLink";

/**
 * The bottom of a city screen — the popular comparisons — toss-flat (2026-12-22): a
 * white section with borderless rows like the rest of the page (no bordered cards, no
 * grey canvas). The same-week region alternatives that used to sit above it were
 * removed as duplicates of the header compare icon and the three comparison chips.
 */
export function CityCrossLinks({
  links,
  city,
  lang,
  week,
  year,
}: {
  links: CrossLinks;
  city: { slug: string; en: string; ko: string };
  lang: Lang;
  week: number;
  year: number;
}) {
  const ko = lang === "ko";
  const base = ko ? "/ko" : "";
  const s = cityCopy(lang);
  const name = ko ? city.ko : city.en;

  return (
    <div className="divide-y divide-[#F2F4F6]">
      {links.compares.length ? (
        <section className="pt-[16px]">
          <h2 className="m-0 text-t18 font-extrabold leading-[1.4] text-[#0F1728]">
            {ko ? `${name} 인기 날씨 비교` : `Popular weather comparisons`}
          </h2>
          <p className="mb-0 mt-[2px] text-t12 font-semibold leading-[1.4] text-[#64748B] [word-break:keep-all]">
            {s.compareSubWeek(weekShort(week, lang, year))}
          </p>
          <ul className="m-0 mt-[4px] list-none divide-y divide-[#F2F4F6] p-0">
            {links.compares.map((c) => {
              const a = ko ? c.koA : c.enA;
              const b = ko ? c.koB : c.enB;
              const drier = c.drierWeek?.[week - 1] ?? null;
              const dry = drier === "a" ? a : drier === "b" ? b : null;
              return (
                <li key={c.pair}>
                  <TrackLink
                    href={`${base}/compare/${c.pair}/w${week}`}
                    event="compare_click"
                    params={{ city: city.slug, target: c.pair, week, lang, source: "compare_list" }}
                    className="flex min-h-[44px] items-center justify-between gap-3 py-[9px] no-underline"
                  >
                    <span className="min-w-0 text-t14 font-bold leading-[1.35] text-[#334155]">
                      {a} <span className="font-semibold text-[#64748B]">vs</span> {b}
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-t12 font-bold text-[#027A48]">
                      {dry ? (ko ? `${dry} 더 맑음` : `${dry} drier`) : <span className="text-[#64748B]">{ko ? "비슷" : "similar"}</span>}
                    </span>
                  </TrackLink>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
