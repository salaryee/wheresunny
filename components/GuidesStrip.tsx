import Link from "next/link";
import { ArrowRight } from "./ArrowRight";
import { TrackLink } from "./TrackLink";
import { guideHref, guidesHubHref, guidesStrip } from "@/lib/phase2";
import type { Lang } from "@/lib/types";

/**
 * The GuidesStrip above the data note at the end of the home screen — three
 * representative guides plus the link to the full hub. On a phone this (with the
 * footer link and the CityGuides strip on city pages) is where Guides is reached:
 * the header pill is `sm:` and up only.
 */
export function GuidesStrip({ lang }: { lang: Lang }) {
  const ko = lang === "ko";
  const items = guidesStrip(lang);
  const hub = guidesHubHref(lang);
  return (
    <section aria-labelledby="guides-strip" className="mt-[34px] w-full text-left lg:mt-[44px]">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="guides-strip" className="m-0 text-[19px] font-extrabold leading-[1.3] tracking-[-0.04em] text-[#0F1728] [word-break:keep-all] sm:text-[21px]">
          {ko ? "함께 읽으면 좋은 글" : "Helpful guides"}
        </h2>
        <Link href={hub} className="inline-flex shrink-0 items-center gap-1 text-[12.5px] font-bold text-[#1D4ED8] no-underline">
          {ko ? "전체 12편" : "All 12 guides"}
          <ArrowRight size={11} className="shrink-0" />
        </Link>
      </div>
      <ul className="m-0 mt-[12px] grid list-none grid-cols-1 gap-1.5 p-0 sm:grid-cols-3 sm:gap-2">
        {items.map((g) => (
          <li key={g.slug}>
            <TrackLink
              href={guideHref(lang, g.slug)}
              event="guide_click"
              params={{ guide: g.slug, lang, source: "home_strip" }}
              className="flex h-full flex-col rounded-[14px] border border-line bg-white px-3 py-2.5 no-underline shadow-[0_1px_2px_rgba(15,23,40,.04)] transition-colors hover:border-[#CBD5E1]"
            >
              <span className="text-[13px] font-extrabold leading-[1.35] tracking-[-0.02em] text-[#0F1728] [word-break:keep-all] sm:text-[13.5px]">
                {g.title}
              </span>
              <span className="mt-1 line-clamp-2 text-[12px] font-medium leading-[1.45] text-[#5A6678] [word-break:keep-all]">
                {g.dek}
              </span>
            </TrackLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
