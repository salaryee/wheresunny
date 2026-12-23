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
 * The home's search, opened by the plain magnifier in the header (toss-flat,
 * 2026-12-22). The big always-visible search box is gone from the page; the same
 * zero-latency index (all 239 cities ride in the page, no request, no spinner) now
 * answers inside this full-screen white sheet.
 *
 * One underline field at the top, the hint below it, then borderless rows:
 * `순위 · 국기 · 도시/국가` on the left and `최적기 · 주간` (plain text, no green
 * capsule) on the right. An empty query lists the popular cities from the home copy.
 * ↑ ↓ move, Enter opens, Esc closes. A tap hands the slug to `onPick`: the home
 * decides what it means (v6, 2026-12-23) — with no month chosen yet it still goes
 * straight to `/city/{slug}?from={from}`; with a month chosen (`언제`) it stays on the
 * page and shows the hero's 1-second verdict card for that city and month.
 */
export function HomeSearchOverlay({
  open,
  onClose,
  lang,
  copy,
  cityIndex,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  copy: HomeCopy;
  cityIndex: CityIndexEntry[];
  onPick: (slug: string) => void;
}) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const index = useMemo(
    () => cityIndex.map((c) => ({ c, hay: [c.ko, c.en, c.cKo, c.cEn].map(normalize) })),
    [cityIndex]
  );

  const results = useMemo(() => {
    const needle = normalize(q);
    if (!needle) return [];
    const hits: { c: CityIndexEntry; start: boolean }[] = [];
    for (const { c, hay } of index) {
      const inName = hay.some((h) => h.includes(needle));
      if (!inName && !aliasHit(c.slug, needle)) continue;
      hits.push({ c, start: hay.some((h) => h.startsWith(needle)) });
    }
    hits.sort((a, b) => Number(b.start) - Number(a.start) || b.c.best - a.c.best);
    return hits.slice(0, 8).map((h) => h.c);
  }, [q, index]);

  const popular = useMemo(
    () =>
      copy.chips
        .map((chip) => cityIndex.find((c) => c.slug === chip.slug))
        .filter((c): c is CityIndexEntry => Boolean(c)),
    [copy.chips, cityIndex]
  );

  const list = q.trim() ? results : popular;

  useEffect(() => {
    if (!open) return;
    setQ("");
    setActive(0);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const id = window.setTimeout(() => inputRef.current?.focus(), 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.clearTimeout(id);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  useEffect(() => setActive(0), [q]);

  const pick = useCallback(
    (slug: string, source: "search" | "popular") => {
      const term = source === "search" ? q.trim() : "";
      trackGaEvent("select_city", { search_term: term, city_slug: slug, lang, source });
      onPick(slug);
    },
    [q, lang, onPick]
  );

  if (!open) return null;

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, Math.max(list.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      const hit = list[active] ?? list[0];
      if (hit) {
        e.preventDefault();
        pick(hit.slug, q.trim() ? "search" : "popular");
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-white"
      role="dialog"
      aria-modal="true"
      aria-label={copy.searchPlaceholder}
    >
      <div className="mx-auto w-full max-w-[680px] px-4 pb-10 sm:px-6">
        <div className="sticky top-0 z-10 -mx-4 bg-white px-4 pb-2 pt-3 sm:-mx-6 sm:px-6">
          <div className="flex h-[48px] items-center gap-[4px] border-b-2 border-[#0F1728]">
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === "ko" ? "검색 닫기" : "Close search"}
              className="-ml-2 grid h-[40px] w-[40px] shrink-0 place-items-center text-[#0F1728]"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M14.5 5.5 8 12l6.5 6.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={copy.searchPlaceholder}
              aria-label={copy.searchPlaceholder}
              aria-autocomplete="list"
              aria-controls="ws-search-results"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent text-t16 font-bold leading-[22px] text-[#0F1728] outline-none placeholder:font-semibold placeholder:text-[#5A6678]"
            />
            {q ? (
              <button
                type="button"
                aria-label={lang === "ko" ? "지우기" : "Clear"}
                onClick={() => {
                  setQ("");
                  inputRef.current?.focus();
                }}
                className="grid h-[32px] w-[32px] shrink-0 place-items-center text-[#475569]"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            ) : null}
          </div>
          <p className="m-0 mt-[8px] text-t12 font-semibold leading-[1.4] text-[#5A6678]">{copy.searchHint}</p>
        </div>

        {q.trim() && results.length === 0 ? (
          <p className="m-0 py-10 text-center text-t14 font-semibold text-[#5A6678]">{copy.searchEmpty}</p>
        ) : (
          <ul id="ws-search-results" role="listbox" className="m-0 mt-[4px] list-none divide-y divide-[#F2F4F6] p-0">
            {!q.trim() ? (
              <li className="border-0 pb-[2px] pt-[8px] text-t12 font-extrabold text-[#475569]">
                {lang === "ko" ? "인기 도시" : "Popular cities"}
              </li>
            ) : null}
            {list.map((c, i) => {
              const { name, country } = placeOf(c, lang);
              return (
                <li key={c.slug}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={i === active}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => pick(c.slug, q.trim() ? "search" : "popular")}
                    className={`flex w-full items-center gap-[8px] py-[11px] text-left ${i === active && q.trim() ? "bg-[#F7F8FA]" : ""}`}
                  >
                    <span className="w-[14px] shrink-0 text-center text-t12 font-extrabold leading-none text-[#5A6678] tnum">
                      {i + 1}
                    </span>
                    <CountryFlag cc={c.cc} className="shrink-0 text-t18 leading-none" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-t16 font-extrabold leading-[1.25] text-[#0F1728]">{name}</span>
                      {country ? (
                        <span className="block truncate text-t12 font-semibold leading-[1.3] text-[#5A6678]">{country}</span>
                      ) : null}
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-t12 font-semibold leading-[1.25] text-[#5A6678]">{copy.bestTime}</span>
                      <span className="block whitespace-nowrap text-t12 font-bold leading-[1.3] text-[#0F1728] tnum">
                        {runLabel(c.dryA, c.dryB, lang)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
