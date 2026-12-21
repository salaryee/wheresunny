"use client";

import { REGION_LABEL } from "@/lib/data-regions";
import type { CityCrossLinks as CrossLinks, SameWeekRegion } from "@/lib/cross-links";
import { weekShort } from "@/lib/city-week";
import { cityCopy } from "@/lib/city-copy";
import type { Lang, Unit } from "@/lib/types";
import { TrackLink } from "./TrackLink";

/**
 * The bottom of a city screen — TOP 2, the same-week alternatives — and the popular
 * comparisons under it.
 *
 * The first block answers "if not here this week, where in the region?" from the same
 * 52-week cells: the three other cities in the region with the fewest rainy days in
 * the week selected on the screen, each with the trade-off against this city
 * ("비 -1.4일 덜 옴 · 낮 +2.2° 더움"), and the city's own rank in its region that week
 * ("동남아시아 5위/24 · 상위 21%") as the block's one-line subtitle.
 *
 * The comparison rows follow the same selected week: the link is
 * `/compare/{pair}/w{week}` and the "drier" label is read from that week's cells, not
 * from the pair's canonical dry-run week. Every link reports its click to GA4.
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
    <div className="mt-3 space-y-3">
      {alts.length ? (
        <section className="overflow-hidden rounded-[18px] border border-line bg-white px-4 pb-3 pt-3.5">
          <h2 className="m-0 text-[14px] font-extrabold leading-[1.35] tracking-[-0.025em] text-[#0F1728] [word-break:keep-all]">
            {s.altTitle(weekShort(week, lang, year))}
          </h2>
          {rank > 0 && total > 1 ? (
            <p className="mb-0 mt-[3px] text-[12px] font-bold leading-[1.4] tracking-[-0.01em] text-[#1D4ED8] tnum [word-break:keep-all]">
              {s.altRank(ko ? region.ko : region.en, rank, total, pct)}
            </p>
          ) : null}
          <ul className="m-0 mt-2 list-none border-t border-line-soft p-0">
            {alts.map((a) => {
              const dRain = a.rain - curRain;
              const rawTemp = unit === "c" ? a.tmax - curTmax : (a.tmax - curTmax) * 1.8;
              const dTemp = Math.round(rawTemp * 10) / 10;
              const rainTxt = dRain <= -0.05 ? s.altRainLess(fmt1(dRain)) : dRain >= 0.05 ? s.altRainMore(fmt1(dRain)) : s.altRainSame;
              const tempTxt = dTemp >= 0.05 ? s.altTempWarmer(fmt1(dTemp)) : dTemp <= -0.05 ? s.altTempCooler(fmt1(dTemp)) : s.altTempSame;
              return (
                <li key={a.slug} className="border-b border-line-soft last:border-b-0">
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
                    className="flex min-h-[46px] flex-col justify-center gap-[1px] py-[8px] no-underline"
                  >
                    <span className="flex min-w-0 items-baseline justify-between gap-2">
                      <span className="min-w-0 truncate text-[13px] font-extrabold tracking-[-0.02em] text-[#0F1728]">
                        {ko ? a.ko : a.en}
                      </span>
                      <span className="shrink-0 whitespace-nowrap text-[11.5px] font-semibold text-[#5A6678] tnum">
                        {ko ? "비" : "Rain"} {a.rain.toFixed(1)}
                        {ko ? "일" : " d"} · {ko ? "낮" : "High"} {Math.round(unit === "c" ? a.tmax : a.tmax * 1.8 + 32)}°
                      </span>
                    </span>
                    <span className="block text-[11.5px] font-bold leading-[1.35] tracking-[-0.01em] text-[#334155] tnum [word-break:keep-all]">
                      {rainTxt} · {tempTxt}
                    </span>
                  </TrackLink>
                </li>
              );
            })}
          </ul>
          <p className="mb-0 mt-2 text-[11.5px] font-medium leading-[1.4] text-[#5A6678] [word-break:keep-all]">
            {s.altNote}
          </p>
        </section>
      ) : null}

      {links.compares.length ? (
        <section className="overflow-hidden rounded-[18px] border border-line bg-white px-4 pb-1 pt-3.5">
          <h2 className="m-0 text-[13px] font-bold leading-[1.4] tracking-[-0.015em] text-[#334155]">
            {ko ? `${name} 인기 날씨 비교` : `Popular weather comparisons`}
          </h2>
          <p className="mb-1 mt-[3px] text-[12px] font-semibold leading-[1.4] text-[#5A6678] [word-break:keep-all]">
            {s.compareSubWeek(weekShort(week, lang, year))}
          </p>
          <ul className="m-0 list-none border-t border-line-soft p-0">
            {links.compares.map((c) => {
              const a = ko ? c.koA : c.enA;
              const b = ko ? c.koB : c.enB;
              const drier = c.drierWeek?.[week - 1] ?? null;
              const dry = drier === "a" ? a : drier === "b" ? b : null;
              return (
                <li key={c.pair} className="border-b border-line-soft last:border-b-0">
                  <TrackLink
                    href={`${base}/compare/${c.pair}/w${week}`}
                    event="compare_click"
                    params={{ city: city.slug, target: c.pair, week, lang, source: "compare_list" }}
                    className="flex min-h-[40px] items-center justify-between gap-3 py-2 no-underline"
                  >
                    <span className="min-w-0 text-[12.5px] font-bold leading-[1.35] tracking-[-0.015em] text-[#334155]">
                      {a} <span className="font-semibold text-[#5A6678]">vs</span> {b}
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-[12px] font-semibold text-[#5A6678]">
                      {dry ? (ko ? `${dry} 더 맑음` : `${dry} drier`) : ko ? "비슷" : "similar"}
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
