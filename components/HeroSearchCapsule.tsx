"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { trackGaEvent } from "@/lib/ga";
import { placeOf } from "@/lib/labels";
import { prepareCitySearch, searchCities } from "@/lib/search-cities";
import { runLabel } from "@/lib/timing-words";
import type { HomeCopy } from "@/lib/home-copy";
import type { CityIndexEntry } from "@/lib/home-types";
import type { Lang } from "@/lib/types";
import { CountryFlag } from "./CountryFlag";
import { SearchHighlight } from "./SearchHighlight";

/**
 * The v9.1 global home's asymmetric one-line capsule (2026-12-24) — a pure white
 * rounded-full pill split by one thin hairline into two unequal parts:
 *
 *   `서울 ⌄`  │  `🔍 어디로 떠나세요?`          (EN `New York ⌄` │ `🔍 Where to?`)
 *   ~24 %        ~76 %
 *   (mobile      (the main search field: zero-latency over the 239 cities in
 *    76 px)        memory; no `확인 →` button, only the `×` clear when typed)
 *
 * v9 made the field one job (`어디로`); v9.1 folds the departure (`출발: 서울 ⌄`, the
 * row that used to sit under the quick chips) into the capsule's left segment, so the
 * 1-second verdict always knows where the reader leaves from and the hero is one
 * clean block: title → capsule → month chips → answer.
 *
 *   PC 1280 · mobile 360  always ONE line (h 56/60 px, rounded-full, soft shadow)
 *
 * The left segment is a prefilled select button — a click opens the origin sheet
 * (components/OriginSheet, owned by HomeClient).
 *
 * The search is the same zero-latency index the header sheet uses — all 239 cities
 * ride in the page, so typing filters memory (no request, no spinner). A row says
 * its own answer (`최적기: 2월 3주 ~ 4월 2주`).
 *
 * v10.6 (2026-12-25) — the dropdown reads like a small table:
 *   · one faint header line at the top (`도시` / `최적기`, EN `City` / `Best time`) labels
 *     the two columns once — the per-row `최적기` caption is gone and the week range
 *     sits right-aligned on the row's single line;
 *   · the typed part of the city and country name is lit in amber (#B45309, extrabold);
 *   · rows are `py-[10.5px]` and the panel is opaque white with a deeper
 *     `0 16px 40px rgba(15,23,42,0.16)` shadow, so six results end on a clean edge —
 *     the panel bottom (~602 px) clears the `새해` date line behind it and lands in the
 *     white band above `설 연휴` (v10.6.1 follow-up);
 *   · the order comes from lib/search-cities.ts (prefix → fame → weather score),
 *     shared with the header sheet and the old hero box: `프` → 파리 first.
 *
 * What a pick does is decided by the parent (HomeClient):
 *   · no month chip picked — straight to `/city/{slug}?from={from}`;
 *   · a month chip picked — stay and show the 1-second verdict card right under the
 *     chips. Enter still picks the highlighted row for keyboard readers; there is no
 *     button to press.
 */

/** v10.6: the capsule shows six rows — one per finding, under the `도시 · 최적기` header */
const MAX_RESULTS = 6;

export function HeroSearchCapsule({
  lang,
  copy,
  cityIndex,
  destSlug,
  destCityName,
  originName,
  originOpen,
  onOpenOrigin,
  resetSignal,
  onPickCity,
  onClearDest,
}: {
  lang: Lang;
  copy: HomeCopy;
  cityIndex: CityIndexEntry[];
  destSlug: string | null;
  destCityName: string | null;
  /** the departure city's display name for the capsule's left segment (`서울` · `New York`) */
  originName: string;
  /** true while the origin sheet is open (aria-expanded on the left segment) */
  originOpen: boolean;
  onOpenOrigin: () => void;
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

  const index = useMemo(() => prepareCitySearch(cityIndex), [cityIndex]);

  const results = useMemo<CityIndexEntry[]>(() => searchCities(index, q, MAX_RESULTS, lang), [q, index, lang]);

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
        pick((results[active] ?? results[0]).slug, "enter");
      }
    }
  };

  const showList = open && q.trim().length > 0;

  return (
    <div ref={boxRef} className="relative" data-hero-capsule>
      <div
        data-capsule-bar
        className="flex h-[56px] items-center rounded-full border border-[#E2E8F0] bg-white shadow-[0_12px_32px_rgba(15,23,42,0.08)] transition-colors focus-within:border-[#CBD5E1] sm:h-[60px]"
      >
        {/* 좌측 ~24% (모바일 76px 고정): 출발지 — 값이 채워진 보조 선택 버튼, 누르면 출발지 시트 */}
        <button
          type="button"
          data-origin-trigger
          data-capsule-origin
          aria-haspopup="dialog"
          aria-expanded={originOpen}
          aria-label={copy.originAria}
          onClick={onOpenOrigin}
          className="flex h-full shrink-0 basis-[76px] items-center justify-center gap-[2px] rounded-l-full pl-[6px] pr-[3px] text-[13px] font-bold leading-none text-[#0F1728] transition-colors hover:bg-[#F7F8FA] sm:basis-[24%] sm:gap-[4px] sm:pl-[16px] sm:pr-[10px] sm:text-t14"
        >
          <span data-capsule-origin-name className="min-w-0 truncate whitespace-nowrap">
            {originName}
          </span>
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0 text-[#64748B]">
            <path d="M5.5 9.5 12 16l6.5-6.5" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        {/* 얇은 세로선 — 비대칭 분할 */}
        <span
          aria-hidden="true"
          data-capsule-divider
          className="h-[20px] w-px shrink-0 self-center bg-[#E2E8F0] sm:h-[24px]"
        />

        {/* 우측 ~76%: 메인 검색 입력창 (zero-latency, 239 cities in memory) */}
        <div data-capsule-search className="flex h-full min-w-0 flex-1 items-center gap-[7px] pl-[9px] pr-[10px] sm:gap-[10px] sm:pl-[14px] sm:pr-[16px]">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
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
          className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 max-h-[58vh] overflow-y-auto rounded-[18px] border border-[#E5E8EB] bg-white py-1 shadow-[0_16px_40px_rgba(15,23,42,0.16)]"
        >
          {results.length === 0 ? (
            <p className="m-0 px-4 py-6 text-center text-t14 font-semibold text-[#64748B]">{copy.searchEmpty}</p>
          ) : (
            <>
              {/* v10.6: one header line labels both columns once — `도시` | `최적기` */}
              <div
                data-capsule-header
                aria-hidden="true"
                className="flex items-center justify-between gap-[8px] px-[14px] pb-[4px] pt-[6px] text-[11px] font-bold leading-none text-[#94A3B8]"
              >
                <span>{copy.searchColCity}</span>
                <span>{copy.bestTime}</span>
              </div>
              {results.map((c, i) => {
                const { name, country } = placeOf(c, lang);
                return (
                  <button
                    key={c.slug}
                    type="button"
                    role="option"
                    data-capsule-result={c.slug}
                    aria-selected={i === active}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => pick(c.slug, "search")}
                    className={`flex w-full items-center gap-[8px] px-[14px] py-[10.5px] text-left ${i === active ? "bg-[#F7F8FA]" : "bg-white"}`}
                  >
                    <CountryFlag cc={c.cc} className="shrink-0 text-t16 leading-none" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-t16 font-extrabold leading-[1.25] text-[#0F1728]">
                        <SearchHighlight text={name} query={q} />
                      </span>
                      {country ? (
                        <span className="block truncate text-t12 font-semibold leading-[1.3] text-[#5A6678]">
                          <SearchHighlight text={country} query={q} />
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-right text-t12 font-bold leading-[1.3] text-[#0F1728] tnum">
                      {runLabel(c.dryA, c.dryB, lang)}
                    </span>
                  </button>
                );
              })}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
