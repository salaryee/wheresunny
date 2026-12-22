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
 * toss-flat (2026-12-22): one white line — brand · search icon (home) · departure ·
 * KO/EN — with no bordered boxes, grey tracks or black pills. A hairline #F2F4F6
 * under it is the only border.
 */
export function SiteHeader({
  lang,
  wide = false,
  segmented = false,
  origin,
  showUnit = true,
  onSearch,
}: {
  lang: Lang;
  /** align to the page's container instead of the 440 px page frame */
  wide?: boolean;
  /** draw KO · EN as a two-part switch instead of a single link */
  segmented?: boolean;
  /** the departure picker, shown in place of the unit switch when the page has one */
  origin?: { name: string; prefix: string; ariaLabel: string; onClick: () => void };
  /** false when the page puts its own °C/°F switch in a control row just below */
  showUnit?: boolean;
  /** opens the home search overlay — drawn as a plain magnifier between brand and departure */
  onSearch?: () => void;
}) {
  const gutter = wide ? "-mx-4 px-4 sm:-mx-6 sm:px-6" : "-mx-5 px-5";
  const pathname = usePathname() ?? "";
  const guidesHref = lang === "ko" ? "/ko/guides" : "/guides";
  const guidesActive = pathname === guidesHref || pathname.startsWith(`${guidesHref}/`);
  return (
    <header
      className={`sticky top-0 z-30 flex h-14 items-center justify-between gap-[6px] border-b border-[#F2F4F6] bg-white/95 backdrop-blur-md ${gutter}`}
    >
      <Brand lang={lang} />
      <div className="flex min-w-0 items-center gap-[2px] sm:gap-[6px]">
        {/* Guides stays a plain text link at sm and up (phones reach it from the home
            strip, the footer and CityGuides) */}
        <Link
          href={guidesHref}
          aria-current={guidesActive ? "page" : undefined}
          className={`hidden h-[40px] shrink-0 items-center px-[6px] text-t12 no-underline sm:inline-flex ${
            guidesActive ? "font-extrabold text-[#0F1728]" : "font-bold text-[#475569]"
          }`}
        >
          {lang === "ko" ? "가이드" : "Guides"}
        </Link>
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
        ) : null}
        {origin ? (
          <button
            type="button"
            onClick={origin.onClick}
            aria-label={origin.ariaLabel}
            className="inline-flex h-[40px] max-w-[124px] min-w-0 items-center gap-[2px] px-[2px] text-t12 font-bold text-[#334155] sm:px-[4px]"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
              <path
                d="M12 21s6.5-5.7 6.5-10.4A6.5 6.5 0 0 0 5.5 10.6C5.5 15.3 12 21 12 21Z"
                stroke="#64748B"
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="10.4" r="2.3" stroke="#64748B" strokeWidth="1.9" />
            </svg>
            {/* English drops "From: " below sm: at 360 px the header has no room for it;
                the pin and the aria-label still say this is the departure. */}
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
              <path d="M5.5 9.5 12 16l6.5-6.5" stroke="#64748B" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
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
