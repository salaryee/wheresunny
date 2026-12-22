"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { MONTHS_EN, MONTHS_KO, monthIndex } from "@/lib/format";
import { CITY_COUNT } from "@/lib/data";
import { tempValue } from "@/lib/origin";
import { rainDaysText, monthSpan } from "@/lib/timing-words";
import { monthNav, monthPath } from "@/lib/month-links";
import { homeCopy } from "@/lib/home-copy";
import { v3 } from "@/lib/v3";
import { WeatherGlyph } from "./WeatherGlyph";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { CountryFlag } from "./CountryFlag";
import { useUnit } from "./UnitProvider";
import { readFromParam } from "./visit";
import { useMounted } from "./use-mounted";
import type { ExploreItem } from "@/lib/explore";
import type { Lang } from "@/lib/types";

/**
 * The whole directory — every destination the site serves, all of them in the first
 * paint so a crawler (and a reader who searches with the browser's own find) can reach
 * all of them.
 *
 * Three ways to read the same list: the search box narrows by city or country as you
 * type, the region chips say how many places each holds, and the sort decides the
 * order — popularity (how widely the destination is booked), the current month's sky,
 * or A–Z. Nothing is paginated and nothing is fetched later: filtering is local, so a
 * keystroke never waits on the network.
 */

const REGION_GROUPS: { id: string; ko: string; en: string; regions: string[] | null }[] = [
  { id: "all", ko: "전체", en: "All", regions: null },
  {
    id: "asia",
    ko: "아시아",
    en: "Asia",
    regions: ["southeast-asia", "east-asia", "south-asia", "middle-east"],
  },
  { id: "europe", ko: "유럽", en: "Europe", regions: ["europe"] },
  { id: "americas", ko: "미주", en: "Americas", regions: ["north-america", "latin-america", "caribbean"] },
  { id: "oceania", ko: "오세아니아", en: "Oceania", regions: ["oceania"] },
  { id: "africa", ko: "아프리카", en: "Africa", regions: ["africa"] },
];

type Sort = "popular" | "month" | "alpha";

/** a month's sky, ranked for "clearest first" (a freezing month is dry, not ideal) */
const TONE_RANK: Record<string, number> = { ideal: 4, clear: 3, cold: 2, mixed: 1, wet: 0 };

function norm(s: string): string {
  return s.toLowerCase().replace(/\s+/g, "");
}

function monthLabel(m: number, lang: Lang): string {
  return lang === "ko" ? MONTHS_KO[m] : MONTHS_EN[m];
}

export function DestinationList({
  lang,
  initialFrom,
  items,
  month,
}: {
  lang: Lang;
  initialFrom: string;
  items: ExploreItem[];
  /** the current month in Korea, resolved on the server so server and client agree */
  month: number;
}) {
  const s = v3(lang);
  const copy = homeCopy(lang);
  const { unit } = useUnit();
  // SSR links stay clean (no `?from=`); after hydration they carry the departure again
  const mounted = useMounted();
  const base = lang === "ko" ? "/ko" : "";

  // the departure a link named rides in the address bar, not in the page
  const [from, setFrom] = useState(initialFrom);
  useEffect(() => {
    const named = readFromParam();
    if (named && items.some((it) => it.slug === named)) setFrom(named);
  }, [items]);

  const [q, setQ] = useState("");
  const [region, setRegion] = useState("all");
  const [sort, setSort] = useState<Sort>("popular");

  const counts = useMemo(() => {
    const out: Record<string, number> = { all: items.length };
    for (const g of REGION_GROUPS) {
      if (!g.regions) continue;
      out[g.id] = items.filter((it) => g.regions!.includes(it.region)).length;
    }
    return out;
  }, [items]);

  const filtered = useMemo(() => {
    const needle = norm(q.trim());
    const regions = REGION_GROUPS.find((r) => r.id === region)?.regions ?? null;
    const pool = items.filter((it) => {
      if (regions && !regions.includes(it.region)) return false;
      if (!needle) return true;
      return (
        norm(it.ko).includes(needle) ||
        norm(it.en).includes(needle) ||
        norm(it.cKo).includes(needle) ||
        norm(it.cEn).includes(needle)
      );
    });
    const alpha = (a: ExploreItem, b: ExploreItem) =>
      lang === "ko" ? a.ko.localeCompare(b.ko, "ko") : a.en.localeCompare(b.en);
    if (sort === "month") {
      return [...pool].sort((a, b) => {
        const ma = a.months[month];
        const mb = b.months[month];
        return (
          TONE_RANK[mb.tone] - TONE_RANK[ma.tone] ||
          ma.rain - mb.rain ||
          b.fame - a.fame ||
          alpha(a, b)
        );
      });
    }
    if (sort === "alpha") return [...pool].sort(alpha);
    return [...pool].sort((a, b) => b.fame - a.fame || alpha(a, b));
  }, [items, q, region, sort, month, lang]);

  const card = (it: ExploreItem) => {
    const cityName = lang === "ko" ? it.ko : it.en;
    const country = lang === "ko" ? it.cKo : it.cEn;
    const span = monthSpan(it.bestStart, it.bestEnd, lang);
    // the same branch the home timing card takes: a year with a green month says
    // "가장 맑음 / Sunniest", a year without one (London, Paris) says the only thing
    // its bars prove — "비 가장 적음 / Driest" — and drops the sun with the claim
    const sunny = it.hasSunnyMonth;
    const cold = it.hi <= 10;
    return (
      <Link
        key={it.slug}
        href={mounted && from ? `${base}/city/${it.slug}?from=${from}` : `${base}/city/${it.slug}`}
        aria-label={`${cityName} · ${country} · ${s.explore.recommended(monthLabel(monthIndex(it.bestStart, 2027), lang), monthLabel(monthIndex(it.bestEnd, 2027), lang))}`}
        className="flex min-w-0 flex-col gap-[7px] rounded-[14px] border border-line bg-white px-[12px] py-[11px] no-underline shadow-[0_1px_2px_rgba(15,23,40,.04)] transition-colors hover:border-[#CBD5E1]"
      >
        <span className="flex min-w-0 items-start justify-between gap-[8px]">
          <span className="flex min-w-0 items-center gap-[5px]">
            <CountryFlag cc={it.cc} className="shrink-0 text-[15px] leading-none" />
            <span className="min-w-0">
              <span className="block truncate text-[14.5px] font-extrabold leading-[1.25] tracking-[-0.03em] text-[#0F1728]">
                {cityName}
              </span>
              {country && country !== cityName ? (
                <span className="block truncate text-[11.5px] font-semibold leading-[1.3] text-[#64748B]">{country}</span>
              ) : null}
            </span>
          </span>
          <span
            className={`inline-flex shrink-0 items-center gap-[2px] whitespace-nowrap rounded-full px-[6px] py-[2px] text-[11.5px] font-bold leading-[1.2] ${
              sunny ? "bg-[#ECFDF5] text-[#047857]" : "bg-[#F1F5F9] text-[#475569]"
            }`}
          >
            {sunny ? <WeatherGlyph tone="ideal" size={11} /> : null}
            {sunny ? copy.dryBadge(span) : copy.leastRainBadge(span)}
          </span>
        </span>
        <span className="flex min-w-0 items-center justify-between gap-[8px] text-[11.5px] font-semibold leading-none tracking-[-0.01em] tnum">
          <span className="whitespace-nowrap text-[#334155]">{rainDaysText(it.rain, lang)}</span>
          <span className="whitespace-nowrap text-[#475569]">
            {lang === "ko" ? "낮" : "High"} {tempValue(it.hi, unit)}° / {lang === "ko" ? "밤" : "Low"} {tempValue(it.lo, unit)}°
            {cold ? (
              <span className="ml-[4px] inline-flex items-center gap-[3px] align-[-1px] text-[11.5px] font-bold text-[#2C5F94]">
                <WeatherGlyph tone="cold" size={12} />
                {s.explore.cold}
              </span>
            ) : null}
          </span>
        </span>
      </Link>
    );
  };

  const sortButton = (id: Sort, label: string) => {
    const on = sort === id;
    return (
      <button
        key={id}
        type="button"
        onClick={() => setSort(id)}
        aria-pressed={on}
        className={`h-[36px] shrink-0 rounded-full border px-[12px] text-[12.5px] font-bold leading-none tracking-[-0.02em] transition-colors ${
          on ? "border-[#0F1728] bg-[#0F1728] text-white" : "border-line bg-white text-[#334155] hover:border-[#CBD5E1]"
        }`}
      >
        {label}
      </button>
    );
  };

  return (
    <div className="page-bg min-h-screen">
      <div className="mx-auto w-full max-w-6xl px-4 pb-10 sm:px-6 lg:px-8">
        <SiteHeader lang={lang} wide segmented />

        <div className="pt-4 lg:pt-6">
          <h1 className="m-0 max-w-[42rem] text-[24px] font-extrabold leading-[1.2] tracking-[-0.045em] text-[#0F1728] [word-break:keep-all] [text-wrap:balance] sm:text-[30px]">
            {s.explore.title(CITY_COUNT)}
          </h1>
          <p className="mb-0 mt-2 max-w-[42rem] text-[13.5px] font-semibold leading-[1.5] tracking-[-0.015em] text-[#475569] [word-break:keep-all]">
            {s.explore.sub(CITY_COUNT)}
          </p>
        </div>

        {/* search + sort, then the region chips with their counts */}
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
          <label className="flex h-[48px] w-full items-center gap-[8px] rounded-[14px] border border-line bg-white px-[13px] shadow-[0_1px_2px_rgba(15,23,40,.04)] sm:max-w-[420px]">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="10.8" cy="10.8" r="6.4" stroke="#64748B" strokeWidth="2" />
              <path d="M15.6 15.6 20 20" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={s.explore.search}
              aria-label={s.explore.search}
              className="min-w-0 flex-1 bg-transparent text-[16px] font-medium tracking-[-0.015em] text-[#0F1728] outline-none placeholder:text-[#64748B]"
            />
            {q ? (
              <button
                type="button"
                onClick={() => setQ("")}
                aria-label={lang === "ko" ? "검색어 지우기" : "Clear search"}
                className="shrink-0 text-[#64748B]"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                </svg>
              </button>
            ) : null}
          </label>

          <div className="flex items-center gap-[5px] sm:ml-auto">
            <span className="sr-only">{s.explore.sortLabel}</span>
            {sortButton("popular", s.explore.sortPopular)}
            {sortButton("month", s.explore.sortMonth)}
            {sortButton("alpha", s.explore.sortAlpha)}
          </div>
        </div>

        <div className="no-scrollbar -mx-4 mt-[10px] flex gap-[5px] overflow-x-auto px-4 pb-[2px] sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          {REGION_GROUPS.map((r) => {
            const on = r.id === region;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setRegion(r.id)}
                aria-pressed={on}
                className={`inline-flex h-[38px] shrink-0 items-center gap-[5px] rounded-full border px-[13px] text-[12.5px] font-bold leading-none tracking-[-0.02em] transition-colors ${
                  on ? "border-[#0F1728] bg-[#0F1728] text-white" : "border-line bg-white text-[#334155] hover:border-[#CBD5E1]"
                }`}
              >
                {lang === "ko" ? r.ko : r.en}
                <span className={`text-[11px] font-bold tnum ${on ? "text-white/70" : "text-[#64748B]"}`}>{counts[r.id] ?? 0}</span>
              </button>
            );
          })}
        </div>

        <p className="mb-0 mt-[12px] text-[12.5px] font-semibold leading-[1.4] text-[#475569]">
          {s.explore.count(filtered.length)}
          {sort === "month" ? ` · ${s.explore.sortedByMonth(monthLabel(month, lang))}` : ""}
        </p>

        {filtered.length === 0 ? (
          <div className="mt-4 rounded-[16px] border border-line bg-white px-4 py-6 text-center">
            <p className="m-0 text-[13.5px] font-semibold text-[#334155]">{s.explore.empty}</p>
            <button
              type="button"
              onClick={() => {
                setQ("");
                setRegion("all");
                setSort("popular");
              }}
              className="mt-3 h-[40px] rounded-full border border-line bg-white px-4 text-[13px] font-bold text-[#334155]"
            >
              {s.explore.reset}
            </button>
          </div>
        ) : (
          <div className="mt-[10px] grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
            {filtered.map(card)}
          </div>
        )}

        <section className="mt-8">
          <h2 className="m-0 text-[15px] font-extrabold leading-[1.3] tracking-[-0.03em] text-[#0F1728]">{s.explore.monthsTitle}</h2>
          <p className="mb-0 mt-1 text-[12.5px] font-semibold leading-[1.5] text-[#475569]">{s.explore.monthsSub}</p>
          <div className="mt-2 flex flex-wrap gap-[6px]">
            {monthNav(lang).map((m) => (
              <Link
                key={m.month}
                href={monthPath(lang, m.month)}
                className="inline-flex h-[36px] items-center rounded-full border border-line bg-white px-[13px] text-[12.5px] font-bold leading-none tracking-[-0.02em] text-[#334155] no-underline transition-colors hover:border-[#CBD5E1]"
              >
                {m.label}
              </Link>
            ))}
          </div>
        </section>

        <SiteFooter lang={lang} wide className="mt-8" />
      </div>
    </div>
  );
}
