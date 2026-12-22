"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { getGeo } from "@/lib/geo-client";
import { trackGaEvent } from "@/lib/ga";
import { homeCopy } from "@/lib/home-copy";
import type { HolidaySeed } from "@/lib/holiday-seed";
import type { CityIndexEntry } from "@/lib/home-types";
import { placeOf } from "@/lib/labels";
import type { Lang } from "@/lib/types";
import type { VacationTable } from "@/lib/vacation-picks";
import { HolidayCard } from "./HolidayCard";
import { HomeSearchOverlay } from "./HomeSearchOverlay";
import { OriginSheet } from "./OriginSheet";
import { SectionDivider } from "./SectionDivider";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { TrendingTicker, type TickerItem, tickerSignature } from "./TrendingTicker";
import { readFromParam } from "./visit";
import { useMounted } from "./use-mounted";

/**
 * The home screen — toss-flat (2026-12-22).
 *
 * One white column (#FFFFFF), sections separated only by a 10 px #F2F4F6 band:
 *
 *   1. header: WhereSunny · search icon (the only two things in the bar; KO/EN ·
 *      °C/°F moved to the footer)
 *   2. h1 in one line, the promise in one short line under it, then the hero's
 *      sentence card — `[서울 ⌄] 에서 [도시 검색 🔍] 떠난다면` / `From [New York ⌄] to
 *      [Search city ⌄]` (v5, 2026-12-23): the gold departure chip opens the
 *      OriginSheet (the one place the departure is chosen on the whole page) and the
 *      gold destination chip opens HomeSearchOverlay; picking a city there goes
 *      straight to `/city/{slug}?from={departure}`. A 10 px #F2F4F6 divider closes
 *      the hero block.
 *   3. realtime strip: ✨ 인기 · 1 방콕 · 15명 확인 › (one 40 px row)
 *   4. 세 개의 독립 섹션 (2026-12-23, no tab bar, no `언제 가세요?`):
 *      · 다가오는 연휴 — gold-tint chips, 5 rows (mobile) / 3×2 tiles (PC 6),
 *        `더 보기` → 12; (its own `서울 출발 ⌄` button was removed — the departure
 *        lives only in the hero sentence card);
 *      · 연차로 만드는 황금연휴 — `1일 · 4일+` / `2일 · 6일+` / `3일 · 8일+` filter and the
 *        flat accordion list of every golden break (closed; a tap opens its week's cities);
 *      · 몇 월에 떠나세요? — the one-line sentence selector `[1월 ⌄] 에 [3~4일 ⌄] 떠난다면`
 *        (month and trip length in bottom sheets), then the month's `✓ 지금 가기 좋아요`
 *        picks and `⚠ 이 달은 비 잦아요` rainy-season traps;
 *      each separated by the 10 px #F2F4F6 band, each with its own `더 보기` toggle.
 *   5. one-line data notice, then the minimal footer with `월별 날씨 · 여행 가이드`
 *      text links beside the `🌐 한국어 · °C` row (the monthly landing pages and the
 *      guides hub keep their internal links there — the old `1년 날씨 타이밍`,
 *      `월별 비 덜 오는 도시` list and `함께 읽으면 좋은 글` sections were cut, 2026-12-23).
 *
 * Everything cut here was AdSense length-padding: the two-line promo headline, the
 * always-open search box, the eight city pill chips, the nested grey/white cards.
 * Every number is still computed on the server from the same 52 weekly cells.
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
}: {
  lang: Lang;
  /** next month in Korea, 0–11 — where the monthly board starts */
  month: number;
  /** month × region → the clearest cities (월별 tab) */
  vacationTable: VacationTable;
  cityIndex: CityIndexEntry[];
  /** the cities opened most recently, each with its real count */
  trending: TrendingSeed[];
  initialFrom: string;
  /** the holiday card's first render: chips, weekly candidate table and the default departure */
  holiday: HolidaySeed;
}) {
  const copy = homeCopy(lang);
  const ko = lang === "ko";
  const base = ko ? "/ko" : "";
  // SSR links stay clean (no `?from=`/`?w=`); after hydration they carry them again
  const mounted = useMounted();

  const bySlug = useMemo(() => new Map(cityIndex.map((c) => [c.slug, c])), [cityIndex]);
  const [from, setFrom] = useState(initialFrom);
  const [originSheet, setOriginSheet] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const picked = useRef(false);

  const originName = bySlug.has(from) ? placeOf(bySlug.get(from)!, lang).name : from;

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

  return (
    <div className="home-bg min-h-screen">
      <div className="mx-auto w-full max-w-[680px] px-4 pb-8 sm:px-6">
        <SiteHeader lang={lang} wide onSearch={() => setSearchOpen(true)} />

        {/* 1. one concise question, one short line of promise, then the destination
            sentence card — `[서울 ⌄] 에서 [도시 검색 🔍] 떠난다면` (v5, 2026-12-23). The
            two gold chips keep the exact style of `몇 월에 떠나세요?`'s sentence pills
            (rounded-full · #FFFBEB · #FDE68A border · #B45309 bold · 40 px). */}
        <section className="pt-[16px]" data-section="hero">
          <h1 className="m-0 text-t22 font-extrabold leading-[1.3] tracking-[-0.04em] text-[#0F1728] [word-break:keep-all]">
            {copy.heroTitleLead}
          </h1>
          <p className="m-0 mt-[2px] text-[13px] font-semibold leading-[1.45] text-[#64748B] [word-break:keep-all]">
            {copy.heroTitleRest}
          </p>

          <div
            role="group"
            aria-label={copy.destSentenceAria}
            data-dest-sentence
            className="mt-[11px] flex flex-nowrap items-center gap-x-[5px] whitespace-nowrap"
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
              className="inline-flex h-[40px] min-w-0 shrink items-center justify-center gap-[2px] rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-[12px] text-t16 font-bold leading-none text-[#B45309] transition-colors hover:bg-[#FEF3C7] active:bg-[#FEF3C7]"
            >
              <span className="min-w-0 truncate whitespace-nowrap tnum">{originName}</span>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
                <path d="M5.5 9.5 12 16l6.5-6.5" stroke="#B45309" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <span className="shrink-0 text-t16 font-bold leading-none text-[#0F1728]">
              {copy.destSentenceThen}
            </span>
            <button
              type="button"
              data-dest-search
              aria-haspopup="dialog"
              aria-expanded={searchOpen}
              aria-label={copy.destSearchAria}
              onClick={() => {
                setSearchOpen(true);
                trackGaEvent("dest_search_open", { from, lang, source: "hero" });
              }}
              className="inline-flex h-[40px] shrink-0 items-center justify-center gap-[3px] rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-[12px] text-t16 font-bold leading-none text-[#B45309] transition-colors hover:bg-[#FEF3C7] active:bg-[#FEF3C7]"
            >
              <span className="whitespace-nowrap">{copy.destSearchLabel}</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
                <circle cx="11" cy="11" r="6.5" stroke="#B45309" strokeWidth="2.4" />
                <path d="M16 16l4.5 4.5" stroke="#B45309" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
            </button>
            {copy.destSentenceTail ? (
              <span className="shrink-0 text-t16 font-bold leading-none text-[#0F1728]">
                {copy.destSentenceTail}
              </span>
            ) : null}
          </div>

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
          initialOrigin={holiday.origin}
          vacationTable={vacationTable}
          month={month}
          originName={originName}
        />

        <p className="m-0 mt-[18px] text-t12 font-semibold leading-[1.55] text-[#64748B] [word-break:keep-all]">
          {copy.trustShort}
        </p>

        <SiteFooter lang={lang} wide note={false} className="mt-[12px]" />
      </div>

      <OriginSheet
        open={originSheet}
        onClose={() => setOriginSheet(false)}
        lang={lang}
        value={from}
        onPick={chooseOrigin}
      />

      <HomeSearchOverlay
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        lang={lang}
        copy={copy}
        cityIndex={cityIndex}
        base={base}
        from={from}
      />
    </div>
  );
}
