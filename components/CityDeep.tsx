import { cityDeep } from "@/lib/phase2";
import type { Lang } from "@/lib/types";
import { CityGuides } from "./CityGuides";
import { DatesDetails, SectionHeading, TableBlock } from "./DeepParts";

/**
 * The Phase 2 deep body on a Tier 1 city page (52 cities, EN/KO), rendered on the
 * server and placed at the foot of the city screen inside the closed
 * `<details data-deep-details>` accordion (CityClient) — same SSR DOM for crawlers:
 * the key-numbers table at the page's own driest week, the related guides, and the
 * data/date block folded into a single summary line at the very bottom.
 *
 * The 1,000-character turning-point essay, the three FAQ items (and their FAQPage
 * JSON-LD), and the "Before you book" checklist were removed on 2026-12-21: the city
 * screen now carries the ±1–2-week shift card and the same-week alternatives instead,
 * and the foot of the page is short enough to read in one scroll.
 */
export function CityDeep({ slug, lang }: { slug: string; lang: Lang }) {
  const d = cityDeep(slug, lang);
  if (!d) return null;
  return (
    <div>
      <section aria-labelledby="deep-numbers" className="max-w-[65ch] sm:max-w-[640px]">
        <SectionHeading>
          <span id="deep-numbers">{d.table.title}</span>
        </SectionHeading>
        <TableBlock table={{ ...d.table, title: "" }} lang={lang} mobileCards />
      </section>

      <CityGuides slug={slug} lang={lang} />

      <DatesDetails dates={d.dates} lang={lang} />
    </div>
  );
}
