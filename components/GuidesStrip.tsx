import Link from "next/link";
import { ArrowRight } from "./ArrowRight";
import { guideHref, guidesHubHref, guidesStrip } from "@/lib/phase2";
import type { Lang } from "@/lib/types";

/**
 * The GuidesStrip under the home hero — three representative guides plus the link to
 * the full hub. On a phone this (with the footer link and the CityGuides strip on
 * city pages) is where Guides is reached: the header pill is `sm:` and up only.
 */
export function GuidesStrip({ lang }: { lang: Lang }) {
  const ko = lang === "ko";
  const items = guidesStrip(lang);
  const hub = guidesHubHref(lang);
  return (
    <section aria-labelledby="guides-strip" className="mx-auto mt-[22px] w-full max-w-2xl text-left lg:mt-[26px]">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="guides-strip" className="m-0 text-[15px] font-extrabold tracking-[-0.03em] text-[#0F1728] [word-break:keep-all] sm:text-[16px]">
          {ko ? "가이드" : "Guides"}
        </h2>
        <Link href={hub} className="inline-flex shrink-0 items-center gap-1 text-[12.5px] font-bold text-[#1D4ED8] no-underline">
          {ko ? "전체 12편" : "All 12 guides"}
          <ArrowRight size={11} className="shrink-0" />
        </Link>
      </div>
      <ul className="m-0 mt-2 grid list-none grid-cols-1 gap-1.5 p-0 sm:grid-cols-3 sm:gap-2">
        {items.map((g) => (
          <li key={g.slug}>
            <Link
              href={guideHref(lang, g.slug)}
              className="flex h-full flex-col rounded-[14px] border border-line bg-white px-3 py-2.5 no-underline shadow-[0_1px_2px_rgba(15,23,40,.04)] transition-colors hover:border-[#CBD5E1]"
            >
              <span className="text-[13px] font-extrabold leading-[1.35] tracking-[-0.02em] text-[#0F1728] [word-break:keep-all] sm:text-[13.5px]">
                {g.title}
              </span>
              <span className="mt-1 line-clamp-2 text-[12px] font-medium leading-[1.45] text-[#5A6678] [word-break:keep-all]">
                {g.dek}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
