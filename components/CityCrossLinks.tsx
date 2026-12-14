import Link from "next/link";
import { REGION_LABEL } from "@/lib/data-regions";
import type { CityCrossLinks } from "@/lib/cross-links";
import { rainDaysText } from "@/lib/timing-words";
import type { Lang } from "@/lib/types";

/**
 * The two link blocks under a city's FAQ.
 *
 * Same card as the summary above it (white, `line`, 18px) so the foot of the page
 * reads as one thing, and every row is a 40px target with the value on the right —
 * the shape a reader already scans on the explorer. Both blocks are plain paths:
 * `/city/chicago` and `/compare/a-vs-b/w34`, never `?from=` or `?w=`, so a crawl
 * spends its next request on a page that is prerendered and listed in the sitemap.
 */
export function CityCrossLinks({
  links,
  city,
  lang,
}: {
  links: CityCrossLinks;
  city: { en: string; ko: string };
  lang: Lang;
}) {
  const ko = lang === "ko";
  const base = ko ? "/ko" : "";
  const region = REGION_LABEL[links.region] ?? { en: links.region, ko: links.region };
  const name = ko ? city.ko : city.en;

  return (
    <div className="mt-3 space-y-3">
      {links.cities.length ? (
        <section className="overflow-hidden rounded-[18px] border border-line bg-white px-4 pb-1 pt-3.5">
          <h2 className="m-0 text-[13px] font-bold leading-[1.4] tracking-[-0.015em] text-[#334155]">
            {ko ? `${region.ko}의 다른 추천 여행지` : `More sunny destinations in ${region.en}`}
          </h2>
          <p className="mb-1 mt-[3px] text-[11.5px] font-semibold leading-[1.4] text-[#5A6678]">
            {ko ? "건기에 비가 가장 적은 곳부터" : "Driest dry season first"}
          </p>
          <ul className="m-0 list-none border-t border-line-soft p-0">
            {links.cities.map((c) => (
              <li key={c.slug} className="border-b border-line-soft last:border-b-0">
                <Link
                  href={`${base}/city/${c.slug}`}
                  className="flex min-h-[40px] items-center justify-between gap-3 py-2 no-underline"
                >
                  <span className="min-w-0 truncate text-[12.5px] font-bold tracking-[-0.015em] text-[#334155]">
                    {ko ? c.ko : c.en}
                  </span>
                  <span className="shrink-0 whitespace-nowrap text-[11.5px] font-semibold text-[#5A6678] tnum">
                    {rainDaysText(c.rain, lang)}
                    <span className="ml-1.5 text-[#475569]">
                      {c.hi}°
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {links.compares.length ? (
        <section className="overflow-hidden rounded-[18px] border border-line bg-white px-4 pb-1 pt-3.5">
          <h2 className="m-0 text-[13px] font-bold leading-[1.4] tracking-[-0.015em] text-[#334155]">
            {ko ? `${name} 인기 날씨 비교` : `Popular weather comparisons`}
          </h2>
          <p className="mb-1 mt-[3px] text-[11.5px] font-semibold leading-[1.4] text-[#5A6678]">
            {ko ? "같은 주에 어느 쪽이 더 맑은지" : "Same week, which one is drier"}
          </p>
          <ul className="m-0 list-none border-t border-line-soft p-0">
            {links.compares.map((c) => {
              const a = ko ? c.koA : c.enA;
              const b = ko ? c.koB : c.enB;
              const dry = c.drier === "a" ? a : c.drier === "b" ? b : null;
              return (
                <li key={c.pair} className="border-b border-line-soft last:border-b-0">
                  <Link
                    href={`${base}/compare/${c.pair}/w${c.week}`}
                    className="flex min-h-[40px] items-center justify-between gap-3 py-2 no-underline"
                  >
                    <span className="min-w-0 truncate text-[12.5px] font-bold tracking-[-0.015em] text-[#334155]">
                      {a} <span className="font-semibold text-[#5A6678]">vs</span> {b}
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-[11.5px] font-semibold text-[#5A6678]">
                      {dry ? (ko ? `${dry} 더 맑음` : `${dry} drier`) : ko ? "비슷" : "similar"}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
