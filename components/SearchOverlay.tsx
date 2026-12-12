"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { t } from "@/lib/i18n";
import { v3 } from "@/lib/v3";
import { CITY_COUNT } from "@/lib/data";
import { tempValue } from "@/lib/origin";
import { POPULAR } from "@/lib/origin";
import { trackGaEvent } from "@/lib/ga";
import { useUnit } from "./UnitProvider";
import { CountryFlag } from "./CountryFlag";
import { SignalTag } from "./Signal";
import type { SignalKey } from "@/lib/signal";
import type { Lang } from "@/lib/types";

export type CityMeta = { slug: string; en: string; ko: string; cEn: string; cKo: string; cc: string; lat: number; best: number };

/** next month's outlook per city: the same signal the home board shows */
export type OutlookMap = Record<string, { k: SignalKey; hi: number; lo: number }>;

export function SearchOverlay({
  open,
  onClose,
  lang,
  cityIndex,
  outlooks,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  cityIndex: CityMeta[];
  outlooks: OutlookMap;
  onPick: (slug: string) => void;
}) {
  const s = t(lang);
  const vs = v3(lang);
  const { unit } = useUnit();
  const [q, setQ] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQ("");
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const id = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => {
      document.body.style.overflow = prev;
      window.clearTimeout(id);
    };
  }, [open]);

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return [];
    const hit = (c: CityMeta) =>
      c.en.toLowerCase().includes(needle) ||
      c.ko.includes(needle) ||
      c.cEn.toLowerCase().includes(needle) ||
      c.cKo.includes(needle);
    return cityIndex
      .filter(hit)
      .sort((a, b) => {
        const pa = a.en.toLowerCase().startsWith(needle) || a.ko.startsWith(needle) ? 0 : 1;
        const pb = b.en.toLowerCase().startsWith(needle) || b.ko.startsWith(needle) ? 0 : 1;
        return pa - pb || b.best - a.best;
      })
      .slice(0, 8);
  }, [q, cityIndex]);

  const popular = useMemo(
    () => POPULAR[lang].map((slug) => cityIndex.find((c) => c.slug === slug)).filter((c): c is CityMeta => Boolean(c)),
    [cityIndex, lang]
  );

  if (!open) return null;

  const pick = (slug: string) => {
    // what was typed travels with the tap, so a search that ends in a city can be read back;
    // a tap on a popular row is not a search and says so
    const term = q.trim();
    trackGaEvent("select_city", {
      search_term: term,
      city_slug: slug,
      lang,
      source: term ? "search" : "popular",
    });
    onPick(slug);
    onClose();
  };

  const row = (c: CityMeta) => {
    const o = outlooks[c.slug];
    return (
      <button
        key={c.slug}
        type="button"
        onClick={() => pick(c.slug)}
        className="flex w-full items-center gap-[10px] px-[13px] py-[12px] text-left hover:bg-[#F7F9FC] [&+&]:border-t [&+&]:border-line-soft"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-bold leading-[1.25] tracking-[-0.03em] text-[#0F1728]">
            {lang === "ko" ? c.ko : c.en}
          </span>
          <span className="mt-[3px] flex min-w-0 items-center gap-[4px]">
            <CountryFlag cc={c.cc} className="shrink-0 text-[13px] leading-none" />
            <span className="min-w-0 truncate text-[12.5px] font-semibold tracking-[-0.01em] text-[#475569]">
              {lang === "ko" ? c.cKo : c.cEn}
            </span>
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-[4px]">
          {o ? (
            <>
              <span className="whitespace-nowrap text-[15px] font-bold leading-none tracking-[-0.03em] text-[#334155] tnum">
                {tempValue(o.hi, unit)}° / {tempValue(o.lo, unit)}°
              </span>
              <SignalTag k={o.k} lang={lang} />
            </>
          ) : null}
        </span>
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-white">
      <div className="mx-auto w-full max-w-screen px-5 pb-10">
        <div className="sticky top-0 z-10 -mx-5 bg-white px-5 pb-2">
          <div className="flex items-center gap-[10px] pb-[6px] pt-3">
            <label className="flex h-[46px] min-w-0 flex-1 items-center gap-2 rounded-[12px] border-[1.5px] border-[#D7E6FB] bg-white px-3 shadow-[0_0_0_3px_rgba(11,111,232,.08)]">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#475569" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <circle cx="11" cy="11" r="6.5" />
                <path d="M16 16l4.5 4.5" />
              </svg>
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && results[0]) pick(results[0].slug);
                  if (e.key === "Escape") onClose();
                }}
                placeholder={s.hero.search}
                aria-label={s.hero.search}
                className="min-w-0 flex-1 bg-transparent text-[15px] font-[650] tracking-[-0.015em] text-ink outline-none placeholder:font-[500] placeholder:text-[#475569]"
              />
              {q ? (
                <button
                  type="button"
                  onClick={() => {
                    setQ("");
                    inputRef.current?.focus();
                  }}
                  aria-label={s.search.cancel}
                  className="grid h-[22px] w-[22px] place-items-center rounded-full bg-[#E7EDF5] text-[#475569]"
                >
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              ) : null}
            </label>
            <button type="button" onClick={onClose} className="shrink-0 py-2 text-[13.5px] font-[650] tracking-[-0.012em] text-sky">
              {s.search.cancel}
            </button>
          </div>
          <div className="px-[2px] text-[12.5px] font-semibold tracking-[-0.008em] text-[#475569]">
            {vs.searchHint(CITY_COUNT)}
          </div>
        </div>

        {q ? (
          results.length === 0 ? (
            <p className="mt-8 text-center text-[13.5px] font-[550] text-muted">{s.search.empty}</p>
          ) : (
            <div className="mt-3 overflow-hidden rounded-[18px] border border-line bg-white shadow-card">{results.map(row)}</div>
          )
        ) : (
          <div className="mt-4">
            <div className="mb-[10px] flex items-baseline justify-between">
              <h2 className="m-0 text-[17px] font-bold tracking-[-0.035em] text-[#0F1728]">{s.search.popular}</h2>
            </div>
            <div className="overflow-hidden rounded-[18px] border border-line bg-white shadow-card">{popular.map(row)}</div>
          </div>
        )}
      </div>
    </div>
  );
}
