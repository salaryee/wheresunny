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
 *   1. header: WhereSunny · search icon (v2: the only two things in the bar; the
 *      departure moved next to `언제 가세요?`, KO/EN · °C/°F moved to the footer)
 *   2. h1 in one line, the promise in one short line under it
 *   3. realtime strip: ✨ 인기 · 1 방콕 · 15명 확인 › (one 40 px row)
 *   4. 세 개의 독립 섹션 (2026-12-23, no tab bar, no `언제 가세요?`):
 *      · 다가오는 연휴 — departure button at the right of its heading, gold-tint
 *        chips, 5 rows (mobile) / 3×2 tiles (PC 6), `더 보기` → 12;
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

        {/* 1. one concise question, one short line of promise */}
        <section className="pt-[16px]">
          <h1 className="m-0 text-t22 font-extrabold leading-[1.3] tracking-[-0.04em] text-[#0F1728] [word-break:keep-all]">
            {copy.heroTitleLead}
          </h1>
          <p className="m-0 mt-[2px] text-t14 font-semibold leading-[1.45] text-[#475569] [word-break:keep-all]">
            {copy.heroTitleRest}
          </p>

          {/* 2. realtime strip — ✨ 인기 · 1 방콕 · 15명 확인 › */}
          <TrendingTicker lang={lang} items={tickerItems} base={base} from={from} mounted={mounted} />
        </section>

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
          onOriginClick={() => setOriginSheet(true)}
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
