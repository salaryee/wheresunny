import Link from "next/link";
import { ArrowRight } from "./ArrowRight";
import { TrackLink } from "./TrackLink";
import { guideHref, guidesHubHref, guidesStrip } from "@/lib/phase2";
import type { Lang } from "@/lib/types";

/**
 * "함께 읽으면 좋은 글" near the end of the home screen — toss-flat (2026-12-22):
 * three borderless list rows (title + arrow, hairline between) instead of card boxes,
 * plus the link to the full hub. The links are the same as before (SEO internal links
 * kept), only the chrome is gone.
 */
export function GuidesStrip({ lang }: { lang: Lang }) {
  const ko = lang === "ko";
  const items = guidesStrip(lang);
  const hub = guidesHubHref(lang);
  return (
    <section aria-labelledby="guides-strip" className="mt-[22px] w-full text-left">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="guides-strip" className="m-0 text-t16 font-extrabold leading-[1.3] text-[#0F1728] [word-break:keep-all]">
          {ko ? "함께 읽으면 좋은 글" : "Helpful guides"}
        </h2>
        <Link href={hub} className="inline-flex shrink-0 items-center gap-1 text-t12 font-bold text-[#475569] no-underline">
          {ko ? "전체 12편" : "All 12 guides"}
          <ArrowRight size={11} className="shrink-0" />
        </Link>
      </div>
      <ul className="m-0 mt-[4px] grid list-none grid-cols-1 divide-y divide-[#F2F4F6] p-0">
        {items.map((g) => (
          <li key={g.slug}>
            <TrackLink
              href={guideHref(lang, g.slug)}
              event="guide_click"
              params={{ guide: g.slug, lang, source: "home_strip" }}
              className="flex min-h-[46px] items-center justify-between gap-3 py-[10px] no-underline"
            >
              <span className="min-w-0 text-t14 font-bold leading-[1.4] text-[#0F1728] [word-break:keep-all]">{g.title}</span>
              <ArrowRight size={12} className="shrink-0 text-[#64748B]" />
            </TrackLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
