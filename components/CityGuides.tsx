import { guideHref, guidesForCity } from "@/lib/phase2";
import type { Lang } from "@/lib/types";
import { ArrowRight } from "./ArrowRight";
import { TrackLink } from "./TrackLink";

/**
 * "함께 읽으면 좋은 글" under a Tier 1 city's key-numbers table — toss-flat: borderless
 * rows with a hairline between, no card boxes. Tier 1 city links only; each link
 * reports its click to GA4 (`guide_click`).
 */
export function CityGuides({ slug, lang }: { slug: string; lang: Lang }) {
  const ko = lang === "ko";
  const guides = guidesForCity(slug, lang, 3);
  if (!guides.length) return null;
  return (
    <nav aria-label={ko ? "관련 가이드" : "Related guides"} className="mt-[22px] max-w-[65ch]">
      <h2 className="m-0 text-t18 font-extrabold leading-[1.3] text-[#0F1728]">
        {ko ? "함께 읽으면 좋은 글" : "Helpful guides"}
      </h2>
      <ul className="m-0 mt-[4px] grid list-none grid-cols-1 divide-y divide-[#F2F4F6] p-0">
        {guides.map((g) => (
          <li key={g.slug}>
            <TrackLink
              href={guideHref(lang, g.slug)}
              event="guide_click"
              params={{ city: slug, guide: g.slug, lang, source: "city_guides" }}
              className="flex min-h-[46px] items-center justify-between gap-3 py-[10px] text-t14 font-bold leading-[1.45] text-[#0F1728] no-underline [word-break:keep-all]"
            >
              <span className="min-w-0">{g.title}</span>
              <ArrowRight size={12} className="shrink-0 text-[#64748B]" />
            </TrackLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
