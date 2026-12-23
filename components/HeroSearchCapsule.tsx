"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { aliasHit, normalize } from "@/lib/aliases";
import { trackGaEvent } from "@/lib/ga";
import { placeOf } from "@/lib/labels";
import { runLabel } from "@/lib/timing-words";
import type { HomeCopy } from "@/lib/home-copy";
import type { CityIndexEntry } from "@/lib/home-types";
import type { Lang } from "@/lib/types";
import { CountryFlag } from "./CountryFlag";

/**
 * The v9 global home's one search field (2026-12-24) — the Sunlit Sky capsule cut
 * down to its single job: `🔍 어디로 떠나세요?` · `🔍 Where to?`.
 *
 * v8 carried three things inside the capsule (`어디로 | 언제 (선택) | 확인 →`). The
 * month moved out to the one-line chip row right under the field (components/
 * MonthChips) and the `확인 →` button is gone: a pick reacts on the spot.
 *
 *   PC · 모바일  the same one-field white pill (rounded-full, soft shadow, 56/60 px)
 *
 * The search is the same zero-latency index the header sheet uses — all 239 cities
 * ride in the page, so typing filters memory (no request, no spinner). A row says
 * its own answer (`최적기: 2월 3주 ~ 4월 2주`).
 *
 * What a pick does is decided by the parent (HomeClient):
 *   · no month chip picked — straight to `/city/{slug}?from={from}`;
 *   · a month chip picked — stay and show the 1-second verdict card right under the
 *     chips. Enter still picks the highlighted row for keyboard readers; there is no
 *     button to press.
 */

type Row = { c: CityIndexEntry; start: boolean };

export function HeroSearchCapsule({
  lang,
  copy,
  cityIndex,
  destSlug,
  destCityName,
  resetSignal,
  onPickCity,
  onClearDest,
}: {
  lang: Lang;
  copy: HomeCopy;
  cityIndex: CityIndexEntry[];
  destSlug: string | null;
  destCityName: string | null;
  /** bumped by the parent's `다시 고르기` so the typed text clears too */
  resetSignal: number;
  onPickCity: (slug: string) => void;
  onClearDest: () => void;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  const index = useMemo(
    () => cityIndex.map((c) => ({ c, hay: [c.ko, c.en, c.cKo, c.cEn].map(normalize) })),
    [cityIndex]
  );

  const results = useMemo<Row[]>(() => {
    const needle = normalize(q);
    if (!needle) return [];
    const hits: Row[] = [];
    for (const { c, hay } of index) {
      const inName = hay.some((h) => h.includes(needle));
      if (!inName && !aliasHit(c.slug, needle)) continue;
      hits.push({ c, start: hay.some((h) => h.startsWith(needle)) });
    }
    hits.sort((a, b) => Number(b.start) - Number(a.start) || b.c.best - a.c.best);
    return hits.slice(0, 6);
  }, [q, index]);

  useEffect(() => setActive(0), [q]);

  // a selected city (quick chip, verdict link, …) writes its name into the field
  useEffect(() => {
    if (destSlug) setQ(destCityName ?? "");
  }, [destSlug, destCityName]);

  // `다시 고르기` clears the field with the verdict
  useEffect(() => {
    if (resetSignal > 0) setQ("");
  }, [resetSignal]);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open, close]);

  const pick = (slug: string, source: "search" | "enter") => {
    const c = cityIndex.find((x) => x.slug === slug);
    const name = c ? placeOf(c, lang).name : "";
    setOpen(false);
    setQ(name);
    inputRef.current?.blur();
    trackGaEvent("select_city", {
      search_term: source === "enter" ? q.trim() : "",
      city_slug: slug,
      lang,
      source: "capsule",
    });
    onPickCity(slug);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setOpen(false);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, Math.max(results.length - 1, 0)));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (results.length > 0 && q.trim()) {
        pick((results[active] ?? results[0]).c.slug, "enter");
      }
    }
  };

  const showList = open && q.trim().length > 0;

  return (
    <div ref={boxRef} className="relative" data-hero-capsule>
      <div
        data-capsule-bar
        className="rounded-full border border-[#E2E8F0] bg-white shadow-[0_12px_32px_rgba(15,23,42,0.08)] transition-colors focus-within:border-[#CBD5E1]"
      >
        {/* 어디로 — the only field (zero-latency, 239 cities in memory) */}
        <div className="flex h-[56px] min-w-0 items-center gap-[10px] pl-[18px] pr-[14px] sm:h-[60px] sm:pl-[22px] sm:pr-[18px]">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
            <circle cx="10.8" cy="10.8" r="6.4" stroke="#64748B" strokeWidth="2" />
            <path d="M15.6 15.6 20 20" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <input
            ref={inputRef}
            data-capsule-input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
              if (destSlug) onClearDest();
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            placeholder={copy.wherePlaceholder}
            aria-label={copy.wherePlaceholder}
            aria-expanded={showList}
            aria-controls="ws-capsule-results"
            aria-autocomplete="list"
            role="combobox"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className="min-w-0 flex-1 bg-transparent text-t16 font-semibold leading-[22px] text-[#0F1728] outline-none placeholder:font-medium placeholder:text-[#64748B]"
          />
          {q ? (
            <button
              type="button"
              aria-label={lang === "ko" ? "지우기" : "Clear"}
              onClick={() => {
                setQ("");
                if (destSlug) onClearDest();
                inputRef.current?.focus();
              }}
              className="grid h-[24px] w-[24px] shrink-0 place-items-center rounded-full bg-[#F2F4F6] text-[#475569]"
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          ) : null}
        </div>
      </div>

      {showList ? (
        <div
          id="ws-capsule-results"
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 max-h-[58vh] overflow-y-auto rounded-[18px] border border-[#E5E8EB] bg-white py-1 shadow-[0_12px_32px_rgba(15,23,42,0.12)]"
        >
          {results.length === 0 ? (
            <p className="m-0 px-4 py-6 text-center text-t14 font-semibold text-[#64748B]">{copy.searchEmpty}</p>
          ) : (
            results.map((r, i) => {
              const { name, country } = placeOf(r.c, lang);
              return (
                <button
                  key={r.c.slug}
                  type="button"
                  role="option"
                  data-capsule-result={r.c.slug}
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(r.c.slug, "search")}
                  className={`flex w-full items-center gap-[8px] px-[14px] py-[11px] text-left ${i === active ? "bg-[#F7F8FA]" : "bg-white"}`}
                >
                  <CountryFlag cc={r.c.cc} className="shrink-0 text-t16 leading-none" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-t16 font-extrabold leading-[1.25] text-[#0F1728]">{name}</span>
                    {country ? (
                      <span className="block truncate text-t12 font-semibold leading-[1.3] text-[#5A6678]">{country}</span>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-t12 font-semibold leading-[1.25] text-[#5A6678]">{copy.bestTime}</span>
                    <span className="block whitespace-nowrap text-t12 font-bold leading-[1.3] text-[#0F1728] tnum">
                      {runLabel(r.c.dryA, r.c.dryB, lang)}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      ) : null}
    </div>
  );
}
