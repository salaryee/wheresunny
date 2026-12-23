"use client";

import { Brand } from "./Brand";
import type { Lang } from "@/lib/types";

/**
 * The top bar on every page — toss-flat v2 (2026-12-22).
 *
 * Global mobile web (Airbnb, Stripe, Linear) keeps the top bar for the two things
 * every reader uses and leaves the rest to the page: on the left the WhereSunny
 * brand (a tap goes home), on the right a single search icon. The departure city
 * lives beside the `언제 가세요?` heading on the home and beside the comparison line
 * on a city screen; KO/EN and °C/°F live in the footer (components/FooterSettings).
 * A hairline #F2F4F6 under the bar is the only border.
 */
export function SiteHeader({
  lang,
  wide = false,
  full = false,
  onSearch,
}: {
  lang: Lang;
  /** align to the page's container instead of the 440 px page frame */
  wide?: boolean;
  /** the v8 home bar: the header spans the whole viewport (sticky) with the 680 px
   *  column inside it, so the Sunlit Sky canvas can run behind it edge to edge */
  full?: boolean;
  /** opens the city search overlay — the one control on the right of the bar.
   *  Omit it where the page already carries that search: the home (v9.1) keeps its
   *  header to the brand alone because the hero capsule right below is the search. */
  onSearch?: () => void;
}) {
  const gutter = wide ? "-mx-4 px-4 sm:-mx-6 sm:px-6" : "-mx-5 px-5";
  const controls = (
    <>
      <Brand lang={lang} />
      {onSearch ? (
        <button
          type="button"
          onClick={onSearch}
          aria-label={lang === "ko" ? "도시 검색" : "Search cities"}
          className="grid h-[40px] w-[40px] shrink-0 place-items-center text-[#0F1728]"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="10.8" cy="10.8" r="6.4" stroke="currentColor" strokeWidth="2" />
            <path d="M15.6 15.6 20 20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      ) : (
        <span aria-hidden="true" className="h-[40px] w-[40px] shrink-0" />
      )}
    </>
  );
  if (full) {
    return (
      <header className="sticky top-0 z-30 border-b border-[#F2F4F6] bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-[680px] items-center justify-between gap-[6px] px-4 sm:px-6">
          {controls}
        </div>
      </header>
    );
  }
  return (
    <header
      className={`sticky top-0 z-30 flex h-14 items-center justify-between gap-[6px] border-b border-[#F2F4F6] bg-white/95 backdrop-blur-md ${gutter}`}
    >
      {controls}
    </header>
  );
}
