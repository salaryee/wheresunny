"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Brand } from "./Brand";
import { LangToggle, UnitToggle } from "./Toggles";
import type { Lang } from "@/lib/types";

/**
 * The same fixed header on every page: the sun logo (a tap goes home), then the
 * controls that page needs.
 *
 * On the wide home layout the header spans `max-w-6xl` like the cards under it and
 * carries the departure city, so the reader can change it without hunting for a chip
 * further down; on the narrow detail pages it keeps its old 440 px frame and the
 * °C/°F switch, so nothing there moves.
 */
export function SiteHeader({
  lang,
  wide = false,
  segmented = false,
  origin,
  showUnit = true,
}: {
  lang: Lang;
  /** align to the home's `max-w-6xl` container instead of the 440 px page frame */
  wide?: boolean;
  /** draw KO · EN as a two-segment switch instead of a single link */
  segmented?: boolean;
  /** the departure picker, shown in place of the unit switch when the page has one */
  origin?: { name: string; prefix: string; ariaLabel: string; onClick: () => void };
  /** false when the page puts its own °C/°F switch in a control row just below */
  showUnit?: boolean;
}) {
  const gutter = wide ? "-mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8" : "-mx-5 px-5";
  const pathname = usePathname() ?? "";
  const guidesHref = lang === "ko" ? "/ko/guides" : "/guides";
  const guidesActive = pathname === guidesHref || pathname.startsWith(`${guidesHref}/`);
  return (
    <header
      className={`sticky top-0 z-30 flex h-14 items-center justify-between gap-[10px] border-b border-line/60 bg-bg/85 backdrop-blur-md ${gutter}`}
    >
      <Brand lang={lang} />
      <div className="flex min-w-0 items-center gap-[8px]">
        {/* Phase 2: Guides pill — sm and up only (at 360px the header has no room for
            it; phones reach Guides from the home GuidesStrip, the footer link and the
            CityGuides list under a city FAQ). */}
        <Link
          href={guidesHref}
          aria-current={guidesActive ? "page" : undefined}
          className={`hidden h-[32px] shrink-0 items-center rounded-full border px-[11px] text-[12.5px] font-bold tracking-[-0.02em] no-underline shadow-[0_1px_2px_rgba(15,23,40,.04)] sm:inline-flex ${
            guidesActive
              ? "border-[#0F1728] bg-[#0F1728] text-white"
              : "border-line bg-white text-[#334155]"
          }`}
        >
          {lang === "ko" ? "가이드" : "Guides"}
        </Link>
        {origin ? (
          <button
            type="button"
            onClick={origin.onClick}
            aria-label={origin.ariaLabel}
            className="inline-flex h-[38px] max-w-[146px] min-w-0 items-center gap-[3px] rounded-full border border-line bg-white pl-[8px] pr-[6px] text-[12.5px] font-bold tracking-[-0.02em] text-[#334155] shadow-[0_1px_2px_rgba(15,23,40,.04)] sm:gap-[4px] sm:pl-[9px] sm:pr-[8px]"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
              <path
                d="M12 21s6.5-5.7 6.5-10.4A6.5 6.5 0 0 0 5.5 10.6C5.5 15.3 12 21 12 21Z"
                stroke="#5A6678"
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="10.4" r="2.3" stroke="#5A6678" strokeWidth="1.9" />
            </svg>
            {/* English drops "From: " below sm: at 360 px the header's right group has
                110 px for this button and "From: New York" needs 93 px of text alone, so
                the word (not the city) was the 30 px that got clipped. The pin and the
                aria-label still say this is the departure; Korean "출발: 뉴욕" fits. */}
            <span className="min-w-0 truncate">
              {lang === "en" ? (
                <>
                  <span className="hidden sm:inline">{origin.prefix}: </span>
                  {origin.name}
                </>
              ) : (
                `${origin.prefix}: ${origin.name}`
              )}
            </span>
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
              <path d="M5.5 9.5 12 16l6.5-6.5" stroke="#5A6678" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        ) : showUnit ? (
          <UnitToggle />
        ) : null}
        <LangToggle lang={lang} segmented={segmented} />
      </div>
    </header>
  );
}
