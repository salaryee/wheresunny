import { compareDeep } from "@/lib/phase2";
import type { Lang } from "@/lib/types";
import { DatesDetails, Inline, SectionHeading, TableBlock } from "./DeepParts";

/**
 * Phase 2 deep body for the 16 protected comparisons at their canonical week
 * (`canonicalCompare` — the indexed URL in the sitemap): the two-line verdict, the
 * key-numbers table, the who-should-pick-which bullets, and the data/date block
 * folded into a single summary line at the very bottom, all from
 * data/phase2-compares.json.
 *
 * Slimmed on 2026-12-21 (same rule as the city pages): the three-paragraph
 * "where the winner flips" essay (~1,500 characters) and the two pair FAQs were
 * removed. The verdict repeats the selected week's call from the screen's verdict
 * card (lib/compare-verdict.ts) so the top summary and this footer cannot disagree,
 * and the 10-row table switches to one two-line card per row below `sm:` so a 360 px
 * phone has no horizontal scroller.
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
      </section>

      <section aria-labelledby="cmp-table" className="mt-8">
        <SectionHeading>
          <span id="cmp-table">{d.table.title}</span>
        </SectionHeading>
        <TableBlock table={{ ...d.table, title: "" }} lang={lang} compareCards />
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

      <DatesDetails dates={d.dates} lang={lang} />
    </div>
  );
}
