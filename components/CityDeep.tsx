import { cityDeep } from "@/lib/phase2";
import type { Lang } from "@/lib/types";
import { CityGuides } from "./CityGuides";
import { SectionHeading, TableBlock } from "./DeepParts";

/**
 * The Phase 2 deep body on a Tier 1 city page (52 cities, EN/KO), rendered on the
 * server right after the 52-week screen and before the footer: the key-numbers table
 * at the page's own driest week, the related guides, and the data/date block folded
 * into a single summary line at the very bottom.
 *
 * The 1,000-character turning-point essay, the three FAQ items (and their FAQPage
 * JSON-LD), and the "Before you book" checklist were removed on 2026-12-21: the city
 * screen now carries the ±1–2-week shift card and the same-week alternatives instead,
 * and the foot of the page is short enough to read in one scroll.
 */
export function CityDeep({ slug, lang }: { slug: string; lang: Lang }) {
  const d = cityDeep(slug, lang);
  if (!d) return null;
  const ko = lang === "ko";
  return (
    <div className="mt-8">
      <section aria-labelledby="deep-numbers" className="max-w-[65ch] sm:max-w-[640px]">
        <SectionHeading>
          <span id="deep-numbers">{d.table.title}</span>
        </SectionHeading>
        <TableBlock table={{ ...d.table, title: "" }} lang={lang} mobileCards />
      </section>

      <CityGuides slug={slug} lang={lang} />

      <details className="group mt-6 max-w-[65ch] rounded-[14px] border border-line-soft bg-[#F8FAFC] px-3.5">
        <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 py-[10px] text-[12.5px] font-bold leading-[1.45] tracking-[-0.01em] text-[#475569] [word-break:keep-all] [&::-webkit-details-marker]:hidden">
          <span className="min-w-0">
            {ko ? `${d.dates.title} · 2026-01 집계` : `${d.dates.title} · 2026-01 data`}
          </span>
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0 text-[#5A6678] transition-transform group-open:rotate-180"
          >
            <path d="M5.5 9.5 12 16l6.5-6.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </summary>
        <div className="border-t border-line-soft pb-3 pt-2">
          {d.dates.lines.map((l, i) => (
            <p
              key={i}
              className={`m-0 mt-1.5 text-[12.5px] font-medium leading-[1.6] text-[#475569] tnum ${ko ? "[word-break:keep-all]" : ""}`}
            >
              {l}
            </p>
          ))}
        </div>
      </details>
    </div>
  );
}
