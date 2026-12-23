"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { aliasHit, normalize } from "@/lib/aliases";
import { trackGaEvent } from "@/lib/ga";
import { placeOf } from "@/lib/labels";
import { monthName, runLabel } from "@/lib/timing-words";
import type { HomeCopy } from "@/lib/home-copy";
import type { CityIndexEntry } from "@/lib/home-types";
import type { Lang } from "@/lib/types";
import { ArrowRight } from "./ArrowRight";
import { CountryFlag } from "./CountryFlag";

/**
 * The v8 global home's one search capsule (2026-12-23) — replaces the
 * `[서울] 에서 [언제] [어디로] 떠난다면` sentence.
 *
 * One white capsule directly under the hero copy:
 *   PC   `[ 🔍 어디로 떠나세요?  |  📅 언제 (선택)  ( 확인 → ) ]` — a single pill row
 *   모바일 a two-row white card (where on top, when + 확인 below)
 * The departure city is not a field here: a small `출발: 서울 ⌄` button sits
 * under the capsule (HomeClient) and opens the same origin sheet.
 *
 * The search is the same zero-latency index the header sheet uses — all 239
 * cities ride in the page, so typing filters memory (no request, no spinner).
 * A row says its own answer (`최적기: 2월 3주 ~ 4월 2주`).
 *
 * What a pick does is decided by the parent (HomeClient): with a month chosen
 * it shows the 1-second verdict card right under the capsule; without one it
 * goes straight to `/city/{slug}?from={from}`.
 */

type Row = { c: CityIndexEntry; start: boolean };

export function HeroSearchCapsule({
  lang,
  copy,
  cityIndex,
  destSlug,
  destCityName,
  pickMonth,
  resetSignal,
  onPickCity,
  onClearDest,
  onOpenMonth,
  onGo,
}: {
  lang: Lang;
  copy: HomeCopy;
  cityIndex: CityIndexEntry[];
  destSlug: string | null;
  destCityName: string | null;
  pickMonth: number | null;
  /** bumped by the parent's `다시 고르기` so the typed text clears too */
  resetSignal: number;
  onPickCity: (slug: string) => void;
  onClearDest: () => void;
  onOpenMonth: () => void;
  onGo: () => void;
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

  const pick = (slug: string, source: "search" | "enter" | "go") => {
    const c = cityIndex.find((x) => x.slug === slug);
    const name = c ? placeOf(c, lang).name : "";
    setOpen(false);
    setQ(name);
    inputRef.current?.blur();
    trackGaEvent("select_city", {
      search_term: source === "search" || source === "enter" ? q.trim() : "",
      city_slug: slug,
      lang,
      source: "capsule",
    });
    onPickCity(slug);
  };

  const confirm = () => {
    const trimmed = q.trim();
    if (trimmed && results.length > 0) {
      const hit = results[active] ?? results[0];
      pick(hit.c.slug, "go");
      return;
    }
    if (destSlug) onGo();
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
      } else {
        confirm();
      }
    }
  };

  const showList = open && q.trim().length > 0;
  const canGo = Boolean(q.trim()) || Boolean(destSlug);
  const whenText = pickMonth === null ? copy.whenOptional : monthName(pickMonth, lang);

  return (
    <div ref={boxRef} className="relative" data-hero-capsule>
      <div className="rounded-[20px] border border-[#E2E8F0] bg-white shadow-[0_12px_32px_rgba(15,23,42,0.08)] sm:rounded-full">
        <div className="flex flex-col sm:flex-row sm:items-center">
          {/* 어디로 — the search input (zero-latency, 239 cities in memory) */}
          <div className="flex h-[54px] min-w-0 items-center gap-[9px] border-b border-[#F1F5F9] px-[16px] sm:h-[60px] sm:flex-1 sm:border-b-0 sm:pl-[20px] sm:pr-[10px]">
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

          {/* 언제 (선택) + 확인 — the right half of the pill, the bottom row on a phone */}
          <div className="flex h-[52px] items-center gap-[4px] pl-[8px] pr-[6px] sm:h-auto sm:gap-[6px] sm:pl-0 sm:pr-[7px]">
            <span aria-hidden="true" className="hidden h-[24px] w-px shrink-0 bg-[#E2E8F0] sm:block" />
            <button
              type="button"
              data-when-trigger
              aria-haspopup="dialog"
              aria-expanded={false}
              aria-label={copy.whenAria}
              onClick={() => {
                onOpenMonth();
                trackGaEvent("when_sheet_open", { month: pickMonth === null ? 0 : pickMonth + 1, lang, source: "capsule" });
              }}
              className={`inline-flex h-[42px] min-w-0 flex-1 items-center justify-center gap-[6px] rounded-full px-[10px] text-t14 leading-none transition-colors hover:bg-[#F8FAFC] sm:min-w-[148px] sm:flex-none sm:px-[14px] ${
                pickMonth === null ? "font-bold text-[#64748B]" : "font-extrabold text-[#0F1728]"
              }`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
                <rect x="3.5" y="5" width="17" height="15.5" rx="3" stroke={pickMonth === null ? "#64748B" : "#0F1728"} strokeWidth="1.9" />
                <path d="M3.5 9.5h17M8 3v4M16 3v4" stroke={pickMonth === null ? "#64748B" : "#0F1728"} strokeWidth="1.9" strokeLinecap="round" />
              </svg>
              <span className="min-w-0 truncate whitespace-nowrap tnum">{whenText}</span>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
                <path d="M5.5 9.5 12 16l6.5-6.5" stroke={pickMonth === null ? "#64748B" : "#0F1728"} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <button
              type="button"
              data-capsule-go
              onClick={confirm}
              disabled={!canGo}
              className="inline-flex h-[42px] shrink-0 items-center gap-[4px] rounded-full bg-[#0F1728] px-[16px] text-t14 font-bold leading-none text-white transition-colors hover:bg-[#1E293B] disabled:bg-[#E2E8F0] disabled:text-[#94A3B8] sm:h-[46px] sm:px-[18px]"
            >
              <span className="whitespace-nowrap">{copy.searchGo}</span>
              <ArrowRight size={13} className="shrink-0" />
            </button>
          </div>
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
