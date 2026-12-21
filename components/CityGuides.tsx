import { guideHref, guidesForCity } from "@/lib/phase2";
import type { Lang } from "@/lib/types";
import { TrackLink } from "./TrackLink";

/**
 * "Related guides" under a Tier 1 city's key-numbers table — at most three original
 * guides that mention this city, or the evergreen three when none does. Tier 1 city
 * links only; this block never links a non-Tier 1 city page (the design memo's link
 * rule). Each link reports its click to GA4 (`guide_click`).
 */
export function CityGuides({ slug, lang }: { slug: string; lang: Lang }) {
  const ko = lang === "ko";
  const guides = guidesForCity(slug, lang, 3);
  if (!guides.length) return null;
  return (
    <nav aria-label={ko ? "관련 가이드" : "Related guides"} className="mt-7 max-w-[65ch]">
      <h2 className="m-0 text-[16px] font-extrabold leading-[1.3] tracking-[-0.035em] text-[#0F1728] sm:text-[17px]">
        {ko ? "이 도시가 나오는 가이드" : "Guides that mention this city"}
      </h2>
      <ul className="m-0 mt-2.5 grid list-none grid-cols-1 gap-2 p-0">
        {guides.map((g) => (
          <li key={g.slug}>
            <TrackLink
              href={guideHref(lang, g.slug)}
              event="guide_click"
              params={{ city: slug, guide: g.slug, lang, source: "city_guides" }}
              className="flex min-h-[44px] items-center justify-between gap-3 rounded-[14px] border border-line bg-white px-3.5 py-2.5 text-[14.5px] font-bold leading-[1.45] tracking-[-0.015em] text-[#0F1728] no-underline [word-break:keep-all] transition-colors hover:border-[#CBD5E1]"
            >
              <span className="min-w-0">{g.title}</span>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0 text-[#5A6678]">
                <path d="M5 12h13M13 6.5 18.5 12 13 17.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </TrackLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
