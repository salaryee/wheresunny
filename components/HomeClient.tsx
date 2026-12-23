"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { getGeo } from "@/lib/geo-client";
import { trackGaEvent } from "@/lib/ga";
import { homeCopy } from "@/lib/home-copy";
import type { HolidaySeed } from "@/lib/holiday-seed";
import type { CityIndexEntry, VerdictFact } from "@/lib/home-types";
import { placeOf } from "@/lib/labels";
import { monthName } from "@/lib/timing-words";
import type { Lang } from "@/lib/types";
import {
  pickVacationCities,
  pickVacationWarnings,
  type VacationTier,
} from "@/lib/vacation-picks";
import type { VacationTable } from "@/lib/vacation-picks";
import { bestOf, verdictOf } from "@/lib/hero-verdict";
import { HolidayCard, MONTH_LIMIT, MONTH_PICKS } from "./HolidayCard";
import { HeroVerdict, type HeroVerdictData } from "./HeroVerdict";
import { HomeSearchOverlay } from "./HomeSearchOverlay";
import { MonthSheet } from "./MonthSheet";
import { OriginSheet } from "./OriginSheet";
import { SectionDivider } from "./SectionDivider";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { TrendingTicker, type TickerItem, tickerSignature } from "./TrendingTicker";
import { useUnit } from "./UnitProvider";
import { readFromParam } from "./visit";
import { useMounted } from "./use-mounted";

/**
 * The home screen — v6 `4대 타깃 집중` (2026-12-23), on top of toss-flat.
 *
 * One white column (#FFFFFF), sections separated only by a 10 px #F2F4F6 band:
 *
 *   1. header: WhereSunny · search icon (the only two things in the bar; KO/EN ·
 *      °C/°F moved to the footer)
 *   2. hero — h1 in one line, the promise in one short line, then the integrated
 *      sentence card (v6):
 *        `[서울 ⌄] 에서 [언제 ⌄] [어디로 ⌄] 떠난다면`
 *        EN: `From [New York ⌄] [When ⌄] to [Where ⌄]`
 *      The gold `언제` chip opens the month sheet (`미정 / 1월~12월`, 4×3) and writes the
 *      SAME month state the `몇 월에 떠나세요?` section reads, so the two never disagree.
 *      The gold `어디로` chip opens HomeSearchOverlay; what a pick does depends on what
 *      the reader already knows:
 *        · ① month not chosen — straight to `/city/{slug}?from={from}` (as before);
 *        · ② month chosen, destination not — the month section below re-ranks at once
 *          and a one-line summary under the hero (`{M}월 가기 좋은 곳 {n}곳 · 비 잦은
 *          곳 {m}곳 보기 ⌄`) scrolls down to it;
 *        · ③ both chosen — no navigation: the `1초 판정` card (components/HeroVerdict)
 *          appears right under the sentence with the city's real monthly average
 *          (rainy · good · ordinary) and a link to the right week.
 *      The popular ticker sits under the verdict card / summary line.
 *   3. 세 개의 독립 섹션 (no tab bar): 다가오는 연휴 (nearest 3 open-by-list + `나머지
 *      연휴 7개 보기 ⌄`), 연차로 만드는 황금연휴, 몇 월에 떠나세요? (one sentence, month
 *      and trip length in sheets, `✓ 지금 가기 좋아요` rows without the repeated comfort
 *      score, `⚠ 이 달은 비가 잦아요`).
 *   4. one-line data notice, then the minimal footer.
 *
 * Everything cut here was AdSense length-padding. Every number is still computed on
 * the server from the same 52 weekly cells.
 */

type TrendingSeed = { slug: string; rank: number; views: number; showCount: boolean };
type TrendingApi = { ok: boolean; items?: TrendingSeed[] };

function toTickerItems(rows: TrendingSeed[], bySlug: Map<string, CityIndexEntry>): TickerItem[] {
  return rows.flatMap((t) => {
    const c = bySlug.get(t.slug);
    if (!c) return [];
    const ko = placeOf(c, "ko");
    const en = placeOf(c, "en");
    const bare = QUALIFIER_CC.has(c.cc);
    return [
      {
        slug: t.slug,
        rank: t.rank,
        views: t.views,
        showCount: t.showCount,
        ko: ko.name,
        en: en.name,
        cKo: bare ? "" : ko.country,
        cEn: bare ? "" : en.country,
        cc: c.cc,
      },
    ];
  });
}

/** places whose country column is a qualifier beside the name, not a country (see lib/labels) */
const QUALIFIER_CC = new Set(["SG", "GU", "HK", "MO"]);

export function HomeClient({
  lang,
  month,
  vacationTable,
  cityIndex,
  trending,
  initialFrom,
  holiday,
  verdictFacts,
}: {
  lang: Lang;
  /** next month in Korea, 0–11 — where the monthly board starts when `언제` is 미정 */
  month: number;
  /** month × region → the clearest cities (월별 section) */
  vacationTable: VacationTable;
  cityIndex: CityIndexEntry[];
  /** the cities opened most recently, each with its real count */
  trending: TrendingSeed[];
  initialFrom: string;
  /** the holiday card's first render: chips, weekly candidate table and the default departure */
  holiday: HolidaySeed;
  /** per city (same order as cityIndex): 12-month averages for the hero's 1초 판정 */
  verdictFacts: VerdictFact[];
}) {
  const copy = homeCopy(lang);
  const ko = lang === "ko";
  const base = ko ? "/ko" : "";
  // SSR links stay clean (no `?from=`/`?w=`); after hydration they carry them again
  const mounted = useMounted();
  const router = useRouter();
  const { unit } = useUnit();

  const bySlug = useMemo(() => new Map(cityIndex.map((c) => [c.slug, c])), [cityIndex]);
  const idxBySlug = useMemo(() => new Map(cityIndex.map((c, i) => [c.slug, i])), [cityIndex]);
  const [from, setFrom] = useState(initialFrom);
  const [originSheet, setOriginSheet] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchIntent, setSearchIntent] = useState<"where" | "header">("header");
  const picked = useRef(false);

  // hero sentence state (v6) — shared with `몇 월에 떠나세요?` so both chips move together
  const [pickMonth, setPickMonth] = useState<number | null>(null);
  const [whenSheetOpen, setWhenSheetOpen] = useState(false);
  const [lenTier, setLenTier] = useState<VacationTier>("short");
  const [destSlug, setDestSlug] = useState<string | null>(null);

  const originName = bySlug.has(from) ? placeOf(bySlug.get(from)!, lang).name : from;
  const originRegion = bySlug.get(from)?.region ?? "";
  const sectionMonth = pickMonth ?? month;

  const renderedTicker = useMemo(() => toTickerItems(trending, bySlug), [trending, bySlug]);
  const [lateTicker, setLateTicker] = useState<TickerItem[]>([]);

  // The server row is drawn at once, then a fresher one replaces it: a prerendered
  // home can be minutes old, and a rank with a count beside it is only worth reading
  // if both are the ones the counter has now.
  useEffect(() => {
    let live = true;
    fetch("/api/trending")
      .then((r) => (r.ok ? (r.json() as Promise<TrendingApi>) : null))
      .then((d) => {
        if (!live || !d?.items?.length) return;
        const next = toTickerItems(d.items, bySlug);
        if (tickerSignature(next) === tickerSignature(renderedTicker)) return;
        setLateTicker(next);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [bySlug, renderedTicker]);

  const tickerItems = lateTicker.length > 0 ? lateTicker : renderedTicker;

  // The departure is never remembered. A new window or a reload asks the network where
  // the reader is and starts from that city; the old "ws-from" key is cleared once here.
  useEffect(() => {
    try {
      localStorage.removeItem("ws-from");
    } catch {
      /* private mode */
    }
  }, []);

  // a link can name the departure (`?from=`); the address bar is the only place it
  // lives, so it is read here and wins over the IP city
  useEffect(() => {
    const named = readFromParam();
    if (named && bySlug.has(named)) {
      picked.current = true;
      setFrom(named);
    }
  }, [bySlug]);

  useEffect(() => {
    let live = true;
    getGeo().then((d) => {
      if (live && !picked.current && d.slug && bySlug.has(d.slug)) setFrom(d.slug);
    });
    return () => {
      live = false;
    };
  }, [bySlug]);

  /** a pick lasts for this visit only: it rides in the links (?from=), never in storage */
  const chooseOrigin = (slug: string) => {
    if (slug !== from) trackGaEvent("origin_change", { from, to: slug, lang, source: "home" });
    picked.current = true;
    setFrom(slug);
  };

  /** the monthly section's lists for the shared month — the hero summary reads the same ones */
  const vacPicks = useMemo(
    () =>
      pickVacationCities(vacationTable, sectionMonth, lenTier, cityIndex, lang, from, originRegion, MONTH_LIMIT),
    [vacationTable, sectionMonth, lenTier, cityIndex, lang, from, originRegion]
  );
  const vacWarnings = useMemo(
    () =>
      pickVacationWarnings(
        vacationTable,
        sectionMonth,
        lenTier,
        cityIndex,
        lang,
        from,
        originRegion,
        new Set(vacPicks.map((p) => p.idx))
      ),
    [vacationTable, sectionMonth, lenTier, cityIndex, lang, from, originRegion, vacPicks]
  );

  /** ③ both chosen — the 1-second verdict for the destination + month, from real averages */
  const verdict = useMemo<HeroVerdictData | null>(() => {
    if (pickMonth === null || !destSlug) return null;
    const idx = idxBySlug.get(destSlug);
    if (idx === undefined) return null;
    const c = cityIndex[idx];
    const fact = verdictFacts[idx];
    if (!c || !fact) return null;
    const v = verdictOf(fact, pickMonth);
    return {
      slug: c.slug,
      name: placeOf(c, lang).name,
      month: pickMonth,
      cls: v.cls,
      rain: v.rain,
      hi: v.hi,
      week: v.week,
      best: bestOf(fact),
    };
  }, [pickMonth, destSlug, idxBySlug, cityIndex, verdictFacts, lang]);

  const destCityName =
    destSlug && bySlug.has(destSlug) ? placeOf(bySlug.get(destSlug)!, lang).name : null;

  /** ② month chosen, no destination yet — the one-line pointer to the monthly section */
  const summary =
    pickMonth !== null && !destSlug
      ? { month: pickMonth, good: Math.min(vacPicks.length, MONTH_PICKS), warn: vacWarnings.length }
      : null;

  /** `언제` sheet → the shared month. `미정` clears both the month and any verdict city. */
  const chooseMonth = (m: number | null) => {
    setWhenSheetOpen(false);
    if (m === null) {
      setDestSlug(null);
      setPickMonth(null);
    } else {
      setPickMonth(m);
    }
    trackGaEvent("when_chip_click", { month: m === null ? 0 : m + 1, from, lang });
  };

  /** `어디로` / header search pick — ① navigates, ③ stays and shows the verdict */
  const pickDestination = (slug: string) => {
    setSearchOpen(false);
    if (searchIntent === "where" && pickMonth !== null) {
      setDestSlug(slug);
      const idx = idxBySlug.get(slug);
      // the verdict table and cityIndex walk the same CITIES list, but a pick must
      // never crash the page if the table is ever short (a missing fact reads as -1)
      const fact = idx !== undefined ? verdictFacts[idx] : undefined;
      const cls = fact ? verdictOf(fact, pickMonth).cls : -1;
      trackGaEvent("hero_verdict_shown", {
        city_slug: slug,
        month: pickMonth + 1,
        verdict: cls === 2 ? "rainy" : cls === 1 ? "good" : "mid",
        from,
        lang,
      });
    } else {
      router.push(`${base}/city/${slug}?from=${from}`);
    }
  };

  const resetVerdict = () => {
    trackGaEvent("hero_verdict_reset", { from, len: destSlug ? 1 : 0, month: pickMonth === null ? 0 : pickMonth + 1, lang });
    setDestSlug(null);
    setPickMonth(null);
  };

  const scrollToMonth = () => {
    const el = document.querySelector('[data-section="month"]');
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - 64;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }
    trackGaEvent("month_summary_click", { month: pickMonth === null ? 0 : pickMonth + 1, from, lang });
  };

  const goldChip =
    "inline-flex h-[40px] shrink-0 items-center justify-center gap-[2px] rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-[12px] text-t16 font-bold leading-none text-[#B45309] transition-colors hover:bg-[#FEF3C7] active:bg-[#FEF3C7]";

  return (
    <div className="home-bg min-h-screen">
      <div className="mx-auto w-full max-w-[680px] px-4 pb-8 sm:px-6">
        <SiteHeader
          lang={lang}
          wide
          onSearch={() => {
            setSearchIntent("header");
            setSearchOpen(true);
          }}
        />

        {/* 1. hero — the integrated sentence card `[서울 ⌄] 에서 [언제 ⌄] [어디로 ⌄] 떠난다면`
            (v6, 2026-12-23). All three chips keep the same gold pill
            (rounded-full · #FFFBEB · #FDE68A border · #B45309 bold · 40 px). */}
        <section className="pt-[16px]" data-section="hero">
          <h1 className="m-0 text-t22 font-extrabold leading-[1.3] tracking-[-0.04em] text-[#0F1728] [word-break:keep-all]">
            <span className="block">{copy.heroTitleLine1}</span>
            <span className="block">{copy.heroTitleLine2}</span>
          </h1>
          <p className="m-0 mt-[4px] text-[13px] font-semibold leading-[1.45] text-[#64748B] [word-break:keep-all]">
            {copy.heroSub}
          </p>

          <div
            role="group"
            aria-label={copy.destSentenceAria}
            data-dest-sentence
            className="mt-[11px] flex flex-wrap items-center gap-x-[5px] gap-y-[6px]"
          >
            {copy.destSentenceFrom ? (
              <span className="shrink-0 text-t16 font-bold leading-none text-[#0F1728]">
                {copy.destSentenceFrom}
              </span>
            ) : null}
            <button
              type="button"
              data-origin-trigger
              aria-haspopup="dialog"
              aria-expanded={originSheet}
              aria-label={copy.originAria}
              onClick={() => {
                setOriginSheet(true);
                trackGaEvent("origin_sheet_open", { from, lang, source: "hero" });
              }}
              className={`${goldChip} min-w-0 shrink`}
            >
              <span className="min-w-0 truncate whitespace-nowrap tnum">{originName}</span>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
                <path d="M5.5 9.5 12 16l6.5-6.5" stroke="#B45309" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            {ko ? (
              <span className="shrink-0 text-t16 font-bold leading-none text-[#0F1728]">
                {copy.destSentenceThen}
              </span>
            ) : null}
            <button
              type="button"
              data-when-trigger
              aria-haspopup="dialog"
              aria-expanded={whenSheetOpen}
              aria-label={copy.whenAria}
              onClick={() => {
                setWhenSheetOpen(true);
                trackGaEvent("when_sheet_open", { month: pickMonth === null ? 0 : pickMonth + 1, from, lang });
              }}
              className={goldChip}
            >
              <span className="whitespace-nowrap tnum">
                {pickMonth === null ? copy.whenChipLabel : monthName(pickMonth, lang)}
              </span>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
                <path d="M5.5 9.5 12 16l6.5-6.5" stroke="#B45309" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            {!ko ? (
              <span className="inline-flex shrink-0 items-center gap-x-[5px]">
                <span className="shrink-0 text-t16 font-bold leading-none text-[#0F1728]">
                  {copy.destSentenceThen}
                </span>
                <button
                  type="button"
                  data-dest-search
                  aria-haspopup="dialog"
                  aria-expanded={searchOpen}
                  aria-label={copy.whereAria}
                  onClick={() => {
                    setSearchIntent("where");
                    setSearchOpen(true);
                    trackGaEvent("dest_search_open", { from, lang, source: "hero", month: pickMonth === null ? 0 : pickMonth + 1 });
                  }}
                  className={`${goldChip} ${destCityName ? "min-w-0 max-w-[180px]" : ""}`}
                >
                  <span className="min-w-0 truncate whitespace-nowrap">{destCityName ?? copy.whereChipLabel}</span>
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
                    <path d="M5.5 9.5 12 16l6.5-6.5" stroke="#B45309" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                {copy.destSentenceTail ? (
                  <span className="-ml-[5px] whitespace-nowrap text-t16 font-bold leading-none text-[#0F1728]">
                    {copy.destSentenceTail}
                  </span>
                ) : null}
              </span>
            ) : (
              <button
                type="button"
                data-dest-search
                aria-haspopup="dialog"
                aria-expanded={searchOpen}
                aria-label={copy.whereAria}
                onClick={() => {
                  setSearchIntent("where");
                  setSearchOpen(true);
                  trackGaEvent("dest_search_open", { from, lang, source: "hero", month: pickMonth === null ? 0 : pickMonth + 1 });
                }}
                className={`${goldChip} ${destCityName ? "min-w-0 max-w-[180px]" : ""}`}
              >
                <span className="min-w-0 truncate whitespace-nowrap">{destCityName ?? copy.whereChipLabel}</span>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
                  <path d="M5.5 9.5 12 16l6.5-6.5" stroke="#B45309" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            )}
            {ko && copy.destSentenceTail ? (
              <span className="min-w-0 text-t16 font-bold leading-[1.35] text-[#0F1728] [word-break:keep-all]">
                {copy.destSentenceTail}
              </span>
            ) : null}
          </div>

          {/* ③ 1초 판정 card (both chosen) — or ② the one-line pointer to the month section */}
          {verdict ? (
            <HeroVerdict
              lang={lang}
              copy={copy}
              base={base}
              from={from}
              mounted={mounted}
              unit={unit}
              data={verdict}
              onReset={resetVerdict}
              onTrack={(kind) =>
                trackGaEvent("hero_verdict_click", {
                  city_slug: verdict.slug,
                  month: verdict.month + 1,
                  verdict: kind,
                  from,
                  lang,
                })
              }
            />
          ) : summary ? (
            <button
              type="button"
              data-month-summary
              onClick={scrollToMonth}
              className="mt-[9px] inline-flex max-w-full items-center gap-[3px] text-left text-[13px] font-bold leading-[1.35] text-[#475569] transition-colors hover:text-[#0F1728]"
            >
              <span className="min-w-0 [word-break:keep-all]">
                {copy.monthSummary(monthName(summary.month, lang), summary.good, summary.warn)}
              </span>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
                <path d="M5.5 9.5 12 16l6.5-6.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          ) : null}

          {/* 2. realtime strip — ✨ 인기 · 1 방콕 · 15명 확인 › */}
          <TrendingTicker lang={lang} items={tickerItems} base={base} from={from} mounted={mounted} />
        </section>

        <SectionDivider className="mt-[18px]" />

        {/* 3. 세 개의 독립 섹션 — 다가오는 연휴 · 연차로 만드는 황금연휴 · 월별 날씨 좋은 곳 */}
        <HolidayCard
          lang={lang}
          copy={copy}
          base={base}
          from={from}
          mounted={mounted}
          cityIndex={cityIndex}
          initialChips={holiday.chips}
          initialAllChips={holiday.allChips}
          table={holiday.table}
          month={sectionMonth}
          onMonthPick={(m) => setPickMonth(m)}
          tier={lenTier}
          onTierPick={(t) => setLenTier(t)}
          picks={vacPicks}
          warnings={vacWarnings}
        />

      </div>

      <SiteFooter lang={lang} column="max-w-[680px]" className="mt-[6px]" />

      <OriginSheet
        open={originSheet}
        onClose={() => setOriginSheet(false)}
        lang={lang}
        value={from}
        onPick={chooseOrigin}
      />

      <MonthSheet
        open={whenSheetOpen}
        onClose={() => setWhenSheetOpen(false)}
        copy={copy}
        lang={lang}
        month={pickMonth}
        onPick={chooseMonth}
        allowUnset
        title={copy.whenSheetTitle}
        subtitle={copy.whenSheetSub}
      />

      <HomeSearchOverlay
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        lang={lang}
        copy={copy}
        cityIndex={cityIndex}
        onPick={pickDestination}
      />
    </div>
  );
}
