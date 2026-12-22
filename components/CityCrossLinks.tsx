"use client";

import { REGION_LABEL } from "@/lib/data-regions";
import type { CityCrossLinks as CrossLinks, SameWeekRegion } from "@/lib/cross-links";
import { weekShort } from "@/lib/city-week";
import { cityCopy } from "@/lib/city-copy";
import type { Lang, Unit } from "@/lib/types";
import { TrackLink } from "./TrackLink";

/**
 * The bottom of a city screen — the same-week alternatives and the popular
 * comparisons — toss-flat (2026-12-22): two white sections separated by hairlines,
 * borderless rows like the rest of the page (no bordered cards, no grey canvas).
 *
 * The first block answers "if not here this week, where in the region?" from the same
 * 52-week cells: the three other cities in the region with the fewest rainy days in
 * the week selected on the screen, each with the trade-off against this city, and the
 * city's own rank in its region that week as the section's one-line subtitle.
 */
export function CityCrossLinks({
  links,
  sameWeek,
  city,
  lang,
  week,
  year,
  unit,
  originSlug,
  curRain,
  curTmax,
}: {
  links: CrossLinks;
  sameWeek?: SameWeekRegion;
  city: { slug: string; en: string; ko: string };
  lang: Lang;
  week: number;
  year: number;
  unit: Unit;
  originSlug?: string;
  /** the selected week's rainy days and daytime high of this city — the trade-off base */
  curRain: number;
  curTmax: number;
}) {
  const ko = lang === "ko";
  const base = ko ? "/ko" : "";
  const s = cityCopy(lang);
  const name = ko ? city.ko : city.en;

  const regionKey = sameWeek?.region ?? links.region;
  const region = REGION_LABEL[regionKey] ?? { en: regionKey, ko: regionKey };
  const rank = sameWeek?.rank?.[week - 1] ?? 0;
  const total = sameWeek?.total ?? 0;
  const pct = rank > 0 && total > 0 ? Math.round((rank / total) * 100) : 0;

  const alts = (sameWeek?.alts?.[week - 1] ?? [])
    .map(([idx, r10, t10]) => {
      const p = sameWeek!.pool[idx];
      return { slug: p.slug, ko: p.ko, en: p.en, rain: r10 / 10, tmax: t10 / 10 };
    })
    .filter((a) => a.slug !== originSlug)
    .slice(0, 3);

  const fmt1 = (x: number) => {
    const r = Math.round(Math.abs(x) * 10) / 10;
    return r.toFixed(1);
  };

  const fromParam = originSlug ? `&from=${originSlug}` : "";

  return (
    <div className="divide-y divide-[#F2F4F6]">
      {alts.length ? (
        <section className="pt-[16px]">
          <h2 className="m-0 text-t18 font-extrabold leading-[1.35] text-[#0F1728] [word-break:keep-all]">
            {s.altTitle(weekShort(week, lang, year))}
          </h2>
          {rank > 0 && total > 1 ? (
            <p className="mb-0 mt-[2px] text-t12 font-bold leading-[1.4] text-[#B45309] tnum [word-break:keep-all]">
              {s.altRank(ko ? region.ko : region.en, rank, total, pct)}
            </p>
          ) : null}
          <ul className="m-0 mt-[4px] list-none divide-y divide-[#F2F4F6] p-0">
            {alts.map((a, i) => {
              const dRain = a.rain - curRain;
              const rawTemp = unit === "c" ? a.tmax - curTmax : (a.tmax - curTmax) * 1.8;
              const dTemp = Math.round(rawTemp * 10) / 10;
              const rainTxt = dRain <= -0.05 ? s.altRainLess(fmt1(dRain)) : dRain >= 0.05 ? s.altRainMore(fmt1(dRain)) : s.altRainSame;
              const tempTxt = dTemp >= 0.05 ? s.altTempWarmer(fmt1(dTemp)) : dTemp <= -0.05 ? s.altTempCooler(fmt1(dTemp)) : s.altTempSame;
              return (
                <li key={a.slug}>
                  <TrackLink
                    href={`${base}/city/${a.slug}?w=${week}${fromParam}`}
                    event="alt_city_click"
                    params={{
                      city: city.slug,
                      alt_city: a.slug,
                      week,
                      rain_delta: Math.round(dRain * 10) / 10,
                      temp_delta: dTemp,
                      lang,
                    }}
                    className="flex min-h-[52px] flex-col justify-center gap-[1px] py-[9px] no-underline"
                  >
                    <span className="flex min-w-0 items-baseline justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-[6px]">
                        <span className="w-[14px] shrink-0 text-center text-t14 font-extrabold leading-none text-[#0F1728] tnum">
                          {i + 1}
                        </span>
                        <span className="min-w-0 truncate text-t14 font-extrabold text-[#0F1728]">{ko ? a.ko : a.en}</span>
                      </span>
                      <span className="shrink-0 whitespace-nowrap text-t12 font-semibold text-[#64748B] tnum">
                        {ko ? "비" : "Rain"} {a.rain.toFixed(1)}
                        {ko ? "일" : " d"} · {ko ? "낮" : "High"} {Math.round(unit === "c" ? a.tmax : a.tmax * 1.8 + 32)}°
                      </span>
                    </span>
                    <span className="block pl-[20px] text-t12 font-bold leading-[1.35] tnum [word-break:keep-all]">
                      <span className={dRain <= -0.05 ? "text-[#027A48]" : "text-[#334155]"}>{rainTxt}</span>
                      <span className="text-[#475569]"> · {tempTxt}</span>
                    </span>
                  </TrackLink>
                </li>
              );
            })}
          </ul>
          <p className="mb-0 mt-[4px] text-t12 font-medium leading-[1.4] text-[#64748B] [word-break:keep-all]">
            {s.altNote}
          </p>
        </section>
      ) : null}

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
