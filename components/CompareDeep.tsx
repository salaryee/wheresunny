import { compareDeep } from "@/lib/phase2";
import type { Lang } from "@/lib/types";
import { BodyParagraphs, DatesBlock, FaqList, Inline, SectionHeading, TableBlock } from "./DeepParts";

/**
 * Phase 2 deep body for the 16 protected comparisons at their canonical week
 * (`canonicalCompare` — the indexed URL in the sitemap). Two-line verdict, the
 * key-numbers table, the week-by-week reversal notes, who-should-pick-which bullets,
 * the data/date block and two pair-specific FAQs, all from data/phase2-compares.json.
 */
export function CompareDeep({ pair, week, lang }: { pair: string; week: number; lang: Lang }) {
  const d = compareDeep(pair, week, lang);
  if (!d) return null;
  return (
    <div className="mt-8">
      <section aria-labelledby="cmp-verdict" className="max-w-[65ch]">
        <SectionHeading>
          <span id="cmp-verdict">{d.verdict.title}</span>
        </SectionHeading>
        <p className="m-0 mt-3 text-[17px] font-extrabold leading-[1.5] tracking-[-0.025em] text-[#0F1728] [word-break:keep-all] sm:text-[18px]">
          {d.verdict.line}
        </p>
        <p className="m-0 mt-1 text-[15.5px] font-semibold leading-[1.6] tracking-[-0.012em] text-[#334155] tnum [word-break:keep-all] sm:text-[16px]">
          {d.verdict.evidence}
        </p>
        <p className="m-0 mt-3 text-[15.5px] font-medium leading-[1.75] tracking-[-0.012em] text-[#334155] tnum [word-break:keep-all] sm:text-[16.5px]">
          {d.verdict.detail}
        </p>
      </section>

      <section aria-labelledby="cmp-table" className="mt-8">
        <SectionHeading>
          <span id="cmp-table">{d.table.title}</span>
        </SectionHeading>
        <TableBlock table={{ ...d.table, title: "" }} lang={lang} />
      </section>

      <section aria-labelledby="cmp-reversal" className="mt-8">
        <SectionHeading>
          <span id="cmp-reversal">{d.reversalTitle}</span>
        </SectionHeading>
        <BodyParagraphs paragraphs={d.reversal} lang={lang} />
      </section>

      <section aria-labelledby="cmp-who" className="mt-8">
        <SectionHeading>
          <span id="cmp-who">{d.whoTitle}</span>
        </SectionHeading>
        <ul className="m-0 mt-3 grid max-w-[65ch] list-none grid-cols-1 gap-2.5 p-0">
          {d.who.map((line, i) => (
            <li
              key={i}
              className="flex items-start gap-2.5 text-[15.5px] font-medium leading-[1.7] tracking-[-0.012em] text-[#334155] tnum [word-break:keep-all] sm:text-[16px]"
            >
              <span aria-hidden="true" className="mt-[10px] h-[5px] w-[5px] shrink-0 rounded-full bg-[#8A97A8]" />
              <span className="min-w-0">
                <Inline text={line} />
              </span>
            </li>
          ))}
        </ul>
      </section>

      <DatesBlock dates={d.dates} lang={lang} />

      <FaqList title={d.faq.title} faq={d.faq.faq} lang={lang} />
    </div>
  );
}
