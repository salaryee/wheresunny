"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { aliasHit, normalize } from "@/lib/aliases";
import { trackGaEvent } from "@/lib/ga";
import { placeOf } from "@/lib/labels";
import { runLabel } from "@/lib/timing-words";
import type { HomeCopy } from "@/lib/home-copy";
import type { CityIndexEntry } from "@/lib/home-types";
import type { Lang } from "@/lib/types";
import { CountryFlag } from "./CountryFlag";
import { WeatherGlyph } from "./WeatherGlyph";

/**
 * The one box that has to answer in zero time.
 *
 * The whole city index (names in both languages, country names, the week pair of the
 * driest run) arrives with the page, so typing filters memory — no request, no spinner,
 * no debounce. Every row carries its own answer (`최적기: 2월 3주 ~ 4월 2주`), because a
 * reader who searched a destination is asking exactly that and should not have to open
 * the city page to get it.
 *
 * Keyboard: ↑ ↓ move, Enter opens, Esc closes. On a desktop `/` puts the caret here
 * from anywhere on the page.
 */

type Row = { c: CityIndexEntry; hay: string[]; start: boolean };

export function HeroSearch({
  lang,
  copy,
  cityIndex,
  base,
  from,
}: {
  lang: Lang;
  copy: HomeCopy;
  cityIndex: CityIndexEntry[];
  base: string;
  from: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  // normalised once per page, not once per keystroke
  const index = useMemo(
    () =>
      cityIndex.map((c) => ({
        c,
        hay: [c.ko, c.en, c.cKo, c.cEn].map(normalize),
      })),
    [cityIndex]
  );

  const results = useMemo(() => {
    const needle = normalize(q);
    if (!needle) return [];
    const hits: Row[] = [];
    for (const { c, hay } of index) {
      const inName = hay.some((h) => h.includes(needle));
      if (!inName && !aliasHit(c.slug, needle)) continue;
      hits.push({ c, hay, start: hay.some((h) => h.startsWith(needle)) });
    }
    hits.sort((a, b) => Number(b.start) - Number(a.start) || b.c.best - a.c.best);
    return hits.slice(0, 8);
  }, [q, index]);

  useEffect(() => setActive(0), [q]);

  const close = useCallback(() => setOpen(false), []);

  // a click anywhere else closes the list; Esc does the same from the keyboard
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open, close]);

  // `/` focuses the box from anywhere (never while typing in another field)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || el?.isContentEditable) return;
      e.preventDefault();
      inputRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const pick = (slug: string, source: "search" | "chip") => {
    trackGaEvent("select_city", {
      search_term: source === "search" ? q.trim() : "",
      city_slug: slug,
      lang,
      source,
    });
    setOpen(false);
    setQ("");
    inputRef.current?.blur();
    router.push(`${base}/city/${slug}?from=${from}`);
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
      const hit = results[active] ?? results[0];
      if (hit) {
        e.preventDefault();
        pick(hit.c.slug, "search");
      }
    }
  };

  const row = (r: Row, i: number) => {
    const { name, country } = placeOf(r.c, lang);
    return (
      <button
        key={r.c.slug}
        type="button"
        role="option"
        aria-selected={i === active}
        onMouseEnter={() => setActive(i)}
        onClick={() => pick(r.c.slug, "search")}
        className={`flex w-full items-center gap-2 px-3 py-[12px] text-left ${
          i === active ? "bg-[#F2F6FC]" : "bg-white"
        }`}
      >
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-[5px]">
            <CountryFlag cc={r.c.cc} className="shrink-0 text-[14px] leading-none" />
            <span className="truncate text-[15px] font-extrabold leading-[1.25] tracking-[-0.03em] text-[#0F1728]">
              {name}
            </span>
            {country ? (
              <span className="min-w-0 truncate text-[12.5px] font-semibold tracking-[-0.01em] text-[#526071]">
                · {country}
              </span>
            ) : null}
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-[3px] rounded-full bg-[#ECFDF5] px-[7px] py-[3px] text-[11.5px] font-bold leading-none tracking-[-0.01em] text-[#047857]">
          <WeatherGlyph tone="ideal" size={11} />
          <span className="whitespace-nowrap">
            {copy.bestTime}: {runLabel(r.c.dryA, r.c.dryB, lang)}
          </span>
        </span>
      </button>
    );
  };

  const showList = open && q.trim().length > 0;

  return (
    <div ref={boxRef} className="relative mx-auto w-full max-w-2xl">
      <div
        className={`flex h-[52px] items-center gap-[9px] rounded-[15px] border bg-white px-[13px] transition-shadow ${
          showList
            ? "border-[#0F1728] shadow-[0_0_0_3px_rgba(15,23,40,.06)]"
            : "border-[#E5E8EB] shadow-[0_1px_2px_rgba(15,23,40,.04)] hover:border-[#CBD5E1]"
        }`}
      >
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
          <circle cx="10.8" cy="10.8" r="6.4" stroke="#64748B" strokeWidth="2" />
          <path d="M15.6 15.6 20 20" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={copy.searchPlaceholder}
          aria-label={copy.searchPlaceholder}
          aria-expanded={showList}
          aria-controls="ws-hero-results"
          aria-autocomplete="list"
          role="combobox"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className="min-w-0 flex-1 bg-transparent text-[16px] font-semibold leading-[22px] tracking-[-0.015em] text-[#0F1728] outline-none placeholder:font-medium placeholder:text-[#64748B]"
        />
        {q ? (
          <button
            type="button"
            aria-label={lang === "ko" ? "지우기" : "Clear"}
            onClick={() => {
              setQ("");
              inputRef.current?.focus();
            }}
            className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full bg-[#E9EEF5] text-[#475569]"
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        ) : (
          <kbd className="hidden shrink-0 rounded-[6px] border border-[#E5E8EB] px-[6px] py-[2px] text-[11px] font-bold leading-none text-[#64748B] md:block">
            /
          </kbd>
        )}
      </div>

      {showList ? (
        <div
          id="ws-hero-results"
          role="listbox"
          className="absolute left-0 right-0 top-[58px] z-40 max-h-[62vh] overflow-y-auto rounded-2xl border border-[#E5E8EB] bg-white py-1 shadow-[0_18px_44px_-22px_rgba(15,23,40,.34)]"
        >
          {results.length === 0 ? (
            <p className="m-0 px-4 py-6 text-center text-[13px] font-semibold text-[#64748B]">{copy.searchEmpty}</p>
          ) : (
            results.map(row)
          )}
        </div>
      ) : null}

      <p className="mt-[8px] text-center text-[11.5px] font-semibold tracking-[-0.01em] text-[#64748B]">{copy.searchHint}</p>

      <div className="mt-[12px] flex flex-wrap items-center justify-center gap-[7px]">
        {copy.chips.map((chip) => (
          <button
            key={chip.slug}
            type="button"
            onClick={() => pick(chip.slug, "chip")}
            className="h-[44px] rounded-full border border-[#E5E8EB] bg-white px-[15px] text-[13.5px] font-bold tracking-[-0.02em] text-[#334155] shadow-[0_1px_2px_rgba(15,23,40,.03)] transition-colors hover:border-[#CBD5E1] hover:text-[#0F1728]"
          >
            {chip.label}
          </button>
        ))}
      </div>
    </div>
  );
}
