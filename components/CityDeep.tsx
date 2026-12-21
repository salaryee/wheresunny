import { cityDeep } from "@/lib/phase2";
import type { Lang } from "@/lib/types";
import { BookingSlot } from "./BookingSlot";
import { CityGuides } from "./CityGuides";
import { BodyParagraphs, DatesBlock, FaqList, SectionHeading, TableBlock } from "./DeepParts";

/**
 * The Phase 2 deep body on a Tier 1 city page (52 cities, EN/KO), rendered on the
 * server right after the 52-week screen and before the footer: the key-numbers table
 * at the page's own driest week, three turning-point paragraphs, the data/date block,
 * the city's own three FAQs, the "Before you book" checklist (affiliate OFF → a plain
 * four-line list with no link) and related guides.
 *
 * The text is written by scripts/build_phase2_cities.py from data/weekly.json — every
 * figure is a measured 10-year weekly normal. Non-Tier 1 cities keep CitySummary.
 */
export function CityDeep({ slug, lang }: { slug: string; lang: Lang }) {
  const d = cityDeep(slug, lang);
  if (!d) return null;
  const ko = lang === "ko";
  return (
    <div className="mt-8">
      <section aria-labelledby="deep-numbers" className="max-w-[65ch]">
        <SectionHeading>
          <span id="deep-numbers">{d.table.title}</span>
        </SectionHeading>
        <TableBlock table={{ ...d.table, title: "" }} lang={lang} />
      </section>

      <section aria-labelledby="deep-turning" className="mt-8">
        <SectionHeading>
          <span id="deep-turning">{d.turningTitle}</span>
        </SectionHeading>
        <BodyParagraphs paragraphs={d.turning} lang={lang} />
      </section>

      <DatesBlock dates={d.dates} lang={lang} />

      <FaqList title={d.faq.title} faq={d.faq.faq} lang={lang} />

      <BookingSlot lang={lang} />

      <CityGuides slug={slug} lang={lang} />
    </div>
  );
}
