"use client";

import { highlightRuns } from "@/lib/search-cities";

/**
 * A city or country name with the typed part lit up — amber `#B45309`, extra bold
 * (v10.6, 2026-12-25). The runs come from `highlightRuns` (lib/search-cities), so
 * the box and the row agree on what counts as a hit, case ignored and regex
 * metacharacters escaped.
 *
 * The parent gives the base size and weight; a hit only changes colour and weight,
 * never the line box, so highlighting cannot shift a row while the reader types.
 */
export function SearchHighlight({ text, query }: { text: string; query: string }) {
  const runs = highlightRuns(text, query);
  return (
    <>
      {runs.map((r, i) =>
        r.hit ? (
          <span key={i} data-search-hit="1" className="font-extrabold text-[#B45309]">
            {r.text}
          </span>
        ) : (
          <span key={i}>{r.text}</span>
        )
      )}
    </>
  );
}
