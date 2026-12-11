"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { MONTHS_EN, MONTHS_KO, monthIndex } from "@/lib/format";
import { REGION_LABEL } from "@/lib/data-regions";
import { tempValue } from "@/lib/origin";
import { v3 } from "@/lib/v3";
import { WeatherGlyph, type GlyphTone } from "./WeatherGlyph";
import { SiteHeader } from "./SiteHeader";
import { CountryFlag } from "./CountryFlag";
import { useUnit } from "./UnitProvider";
import type { ExploreItem, ExploreMonth } from "@/lib/explore";
import type { Lang } from "@/lib/types";

/**
 * The 246-city explorer.
 *
 * Two ways to read it, both built from the same weekly cells as the city pages:
 *  · pick a month — the cities are ranked by that month's sky (☀️ → 🌤️ → ⛅ → 🌧️,
 *    then fewest rainy days), each card showing that month's icon, state and high,
 *    and a tap opens the clearest week inside that month;
 *  · leave it on 전체 — the list is grouped by region and each card carries the
 *    city's clearest 2 weeks of the year ("1~3월 추천") with the same icon.
 *
 * Search matches both the city and its country (Korean or English), and a region
 * chip narrows the pool the same way the home board's tabs do.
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
];

const REGION_ORDER = [
  "east-asia",
  "southeast-asia",
  "south-asia",
  "middle-east",
  "europe",
  "north-america",
  "latin-america",
  "caribbean",
  "oceania",
  "africa",
];

/** a month's sky, ranked for "clearest first" (a freezing month is dry, not ideal) */
const TONE_RANK: Record<string, number> = { ideal: 4, clear: 3, cold: 2, mixed: 1, wet: 0 };

const TONE_TEXT: Record<string, { ko: string; en: string }> = {
  ideal: { ko: "아주 맑음", en: "Ideal" },
  clear: { ko: "대체로 맑음", en: "Mostly clear" },
  mixed: { ko: "맑다 흐렸다", en: "Mixed skies" },
  wet: { ko: "비 잦음", en: "Rainy" },
  cold: { ko: "추위 대비", en: "Cold" },
};

function norm(s: string): string {
  return s.toLowerCase().replace(/\s+/g, "");
}

function monthLabel(m: number, lang: Lang): string {
  return lang === "ko" ? MONTHS_KO[m] : MONTHS_EN[m];
}

function bestWindowLabel(item: ExploreItem, lang: Lang): string {
  const a = monthLabel(monthIndex(item.bestStart, 2027), lang);
  const b = monthLabel(monthIndex(item.bestEnd, 2027), lang);
  return v3(lang).explore.recommended(a, b);
}

export function DestinationList({ lang, from, items }: { lang: Lang; from: string; items: ExploreItem[] }) {
  const s = v3(lang);
  const { unit } = useUnit();
  const base = lang === "ko" ? "/ko" : "";

  const [q, setQ] = useState("");
  const [region, setRegion] = useState("all");
  const [month, setMonth] = useState<number | null>(null);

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

    if (month !== null) {
      return [...pool].sort((a, b) => {
        const ma = a.months[month];
        const mb = b.months[month];
        return (
          TONE_RANK[mb.tone] - TONE_RANK[ma.tone] ||
          ma.rain - mb.rain ||
          (lang === "ko" ? a.ko.localeCompare(b.ko, "ko") : a.en.localeCompare(b.en))
        );
      });
    }
    return [...pool].sort(
      (a, b) =>
        REGION_ORDER.indexOf(a.region) - REGION_ORDER.indexOf(b.region) ||
        (lang === "ko" ? a.ko.localeCompare(b.ko, "ko") : a.en.localeCompare(b.en))
    );
  }, [items, q, region, month, lang]);

  const groups = useMemo(() => {
    if (month !== null || region !== "all") return null;
    const out: { region: string; label: string; items: ExploreItem[] }[] = [];
    for (const it of filtered) {
      const last = out[out.length - 1];
      if (last && last.region === it.region) last.items.push(it);
      else out.push({ region: it.region, label: REGION_LABEL[it.region]?.[lang] ?? it.region, items: [it] });
    }
    return out;
  }, [filtered, month, region, lang]);

  const card = (it: ExploreItem) => {
    const cityName = lang === "ko" ? it.ko : it.en;
    const country = lang === "ko" ? it.cKo : it.cEn;
    const m: ExploreMonth | null = month !== null ? it.months[month] : null;
    const tone: GlyphTone = m ? m.tone : it.bestTone;
    const label = m
      ? `${lang === "ko" ? TONE_TEXT[m.tone].ko : TONE_TEXT[m.tone].en} · ${tempValue(m.hi, unit)}°`
      : bestWindowLabel(it, lang);
    const href = m
      ? `${base}/city/${it.slug}?w=${m.week}&from=${from}`
      : `${base}/city/${it.slug}?from=${from}`;
    return (
      <Link
        key={it.slug}
        href={href}
        aria-label={
          m
            ? s.explore.openMonth(cityName, monthLabel(month!, lang))
            : `${cityName} · ${label}`
        }
        className="flex min-h-[74px] flex-col justify-between rounded-[13px] border border-line bg-white px-[10px] py-[9px] no-underline shadow-[0_1px_2px_rgba(15,23,40,.03)]"
      >
        <span className="block">
          <span className="flex items-start gap-[4px]">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14.5px] font-bold leading-[1.25] tracking-[-0.025em] text-[#0F1728]">
                {cityName}
              </span>
            </span>
            <span className="mt-[1px] shrink-0">
              <WeatherGlyph tone={tone} size={19} />
            </span>
          </span>
          {/* the country sits under the whole card, not in the city's column, so a long
              name like "United Arab Emirates" keeps the width the icon used to take */}
          <span className="mt-[1px] flex min-w-0 items-center gap-[3px]">
            <CountryFlag cc={it.cc} className="shrink-0 text-[12px] leading-none" />
            {country !== cityName ? (
              <span className="min-w-0 truncate text-[12px] font-semibold leading-[1.25] text-[#475569]">{country}</span>
            ) : null}
          </span>
        </span>
        <span className="mt-[6px] block truncate text-[12px] font-semibold leading-[1.3] text-[#334155] tnum">
          {label}
        </span>
      </Link>
    );
  };

  return (
    <div className="page-bg min-h-screen">
      <div className="mx-auto w-full max-w-screen px-5 pb-10">
        <SiteHeader lang={lang} />

        <div className="pt-4">
          <h1 className="m-0 text-[24px] font-extrabold leading-[1.2] tracking-[-0.045em] text-[#0F1728] [word-break:keep-all] [text-wrap:balance]">
            {s.explore.title}
          </h1>
          <p className="mb-0 mt-2 text-[13.5px] font-semibold leading-[1.5] tracking-[-0.015em] text-[#475569] [word-break:keep-all]">
            {s.explore.sub}
          </p>
        </div>

        <label className="mt-4 flex h-[46px] items-center gap-[8px] rounded-[14px] border border-line bg-white px-[13px] shadow-[0_1px_2px_rgba(15,23,40,.04)]">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="10.8" cy="10.8" r="6.4" stroke="#64748B" strokeWidth="2" />
            <path d="M15.6 15.6 20 20" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={s.explore.search}
            aria-label={s.explore.search}
            className="min-w-0 flex-1 bg-transparent text-[14px] font-medium tracking-[-0.015em] text-[#0F1728] outline-none placeholder:text-[#64748B]"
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

        {/* region */}
        <div className="mt-[13px] flex w-full items-center gap-[3px]">
          {REGION_GROUPS.map((r) => {
            const on = r.id === region;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setRegion(r.id)}
                aria-pressed={on}
                className={`flex h-[32px] min-w-0 flex-1 items-center justify-center rounded-full border px-[2px] text-[12.5px] font-bold leading-none tracking-[-0.03em] ${
                  on ? "border-[#0F1728] bg-[#0F1728] text-white shadow-[0_2px_6px_rgba(15,23,40,.18)]" : "border-line bg-white text-[#334155]"
                }`}
              >
                {lang === "ko" ? r.ko : r.en}
              </button>
            );
          })}
        </div>

        {/* month */}
        <div className="mt-[14px]">
          <span className="text-[12.5px] font-bold tracking-[-0.02em] text-[#475569]">{s.explore.when}</span>
          <div className="no-scrollbar -mx-5 mt-[7px] flex gap-[5px] overflow-x-auto px-5 pb-[2px]">
            <button
              type="button"
              onClick={() => setMonth(null)}
              aria-pressed={month === null}
              className={`h-[32px] shrink-0 rounded-full border px-[12px] text-[12.5px] font-bold leading-none tracking-[-0.02em] ${
                month === null ? "border-[#0F1728] bg-[#0F1728] text-white" : "border-line bg-white text-[#334155]"
              }`}
            >
              {s.explore.allMonths}
            </button>
            {Array.from({ length: 12 }, (_, m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMonth(m)}
                aria-pressed={month === m}
                aria-label={monthLabel(m, lang)}
                className={`h-[32px] shrink-0 rounded-full border px-[12px] text-[12.5px] font-bold leading-none tracking-[-0.02em] tnum ${
                  month === m ? "border-[#0F1728] bg-[#0F1728] text-white" : "border-line bg-white text-[#334155]"
                }`}
              >
                {monthLabel(m, lang)}
              </button>
            ))}
          </div>
        </div>

        <p className="mb-0 mt-[13px] text-[12.5px] font-semibold leading-[1.4] text-[#475569]">
          {s.explore.count(filtered.length)}
          {month !== null ? ` · ${s.explore.sortedByMonth(monthLabel(month, lang))}` : ""}
        </p>

        {filtered.length === 0 ? (
          <div className="mt-4 rounded-[16px] border border-line bg-white px-4 py-6 text-center">
            <p className="m-0 text-[13.5px] font-semibold text-[#334155]">{s.explore.empty}</p>
            <button
              type="button"
              onClick={() => {
                setQ("");
                setRegion("all");
                setMonth(null);
              }}
              className="mt-3 h-[38px] rounded-full border border-line bg-white px-4 text-[13px] font-bold text-[#334155]"
            >
              {s.explore.reset}
            </button>
          </div>
        ) : groups ? (
          groups.map((g) => (
            <section key={g.region} className="mt-6">
              <h2 className="m-0 text-[17px] font-extrabold tracking-[-0.035em] text-[#0F1728]">{g.label}</h2>
              <div className="mt-2 grid grid-cols-2 gap-[6px]">{g.items.map(card)}</div>
            </section>
          ))
        ) : (
          <div className="mt-2 grid grid-cols-2 gap-[6px]">{filtered.map(card)}</div>
        )}

        <div className="mt-8 flex justify-center gap-4 text-[12px] font-semibold text-[#475569]">
          <a href={base ? `${base}/about` : "/about"} className="text-[#475569] no-underline">
            {s.about}
          </a>
          <a href={`${base ? `${base}/about` : "/about"}#data`} className="text-[#475569] no-underline">
            {s.data}
          </a>
          <a href={base ? `${base}/privacy` : "/privacy"} className="text-[#475569] no-underline">
            {s.privacy}
          </a>
        </div>
      </div>
    </div>
  );
}
