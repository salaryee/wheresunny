"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { getGeo } from "@/lib/geo-client";
import { trackGaEvent } from "@/lib/ga";
import { homeCopy } from "@/lib/home-copy";
import type { HolidaySeed } from "@/lib/holiday-seed";
import type { CityIndexEntry, TimingTab } from "@/lib/home-types";
import { monthPath } from "@/lib/month-links";
import { placeOf } from "@/lib/labels";
import { monthName } from "@/lib/timing-words";
import type { Lang } from "@/lib/types";
import type { VacationTable } from "@/lib/vacation-picks";
import { ArrowRight } from "./ArrowRight";
import { HolidayCard } from "./HolidayCard";
import { HomeSearchOverlay } from "./HomeSearchOverlay";
import { OriginSheet } from "./OriginSheet";
import { SectionDivider } from "./SectionDivider";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { BAR, TimingCard } from "./TimingCard";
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
 *      · 연차로 만드는 황금연휴 — `1일 쓰면 · 2일 쓰면 · 3일 쓰면` + break chips;
 *      · 월별 날씨 좋은 곳 — `3~4일 · 5~6일 · 7일+` + 6×2 month grid;
 *      each separated by the 10 px #F2F4F6 band, each with its own `더 보기` toggle.
 *   5. 1년 날씨 타이밍 — underline region tabs, 6 borderless destination rows with
 *      12 bars each, then a full-width 더 보기 row
 *   6. 월별 전체 순위 보기 — 1~12월 plain text links (the monthly landing pages'
 *      internal links stay)
 *   7. guides as three plain rows, one-line data notice, minimal footer with the
 *      `🌐 한국어 · °C` row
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
  tabs,
  vacationTable,
  cityIndex,
  trending,
  initialFrom,
  guidesStrip,
  holiday,
}: {
  lang: Lang;
  /** next month in Korea, 0–11 — where the monthly board starts */
  month: number;
  tabs: TimingTab[];
  /** month × region → the clearest cities (월별 tab) */
  vacationTable: VacationTable;
  cityIndex: CityIndexEntry[];
  /** the cities opened most recently, each with its real count */
  trending: TrendingSeed[];
  initialFrom: string;
  /** Phase 2 GuidesStrip rendered on the server, dropped in near the foot */
  guidesStrip?: React.ReactNode;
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
  const [tabId, setTabId] = useState(tabs[0]?.id ?? "popular");
  const picked = useRef(false);

  const originName = bySlug.has(from) ? placeOf(bySlug.get(from)!, lang).name : from;
  const tab = tabs.find((t) => t.id === tabId) ?? tabs[0];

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

        <SectionDivider className="mt-[22px]" />

        {/* 4. 1년 날씨 타이밍 — underline region tabs, 12-bar rows, full-width 더 보기 */}
        <section className="pt-[18px]">
          <h2 className="m-0 text-t18 font-extrabold leading-[1.3] text-[#0F1728] [word-break:keep-all]">
            {copy.timingTitle}
          </h2>

          <div className="mt-[7px] flex items-center gap-x-[9px] whitespace-nowrap text-t12 font-semibold leading-none text-[#475569]">
            {copy.legend.map((label, i) => (
              <span key={label} className="inline-flex shrink-0 items-center gap-[4px]">
                <i className={`block h-[6px] w-[14px] rounded-full ${BAR[i as 0 | 1 | 2]}`} />
                {label}
              </span>
            ))}
            <span className="min-w-0 truncate text-[#64748B]">{copy.legendNote}</span>
          </div>

          {/* the tabs stay reachable while the rows scroll past them */}
          <div className="sticky top-14 z-20 -mx-4 mt-[10px] bg-white/95 px-4 backdrop-blur-sm sm:-mx-6 sm:px-6">
            {/* v2: 6 px side padding and no gap between tabs so all five EN tabs
                (Popular · SE Asia · Japan · Europe · Americas) fit inside 360 px
                without clipping Americas; the trailing spacer keeps air on the right
                if a longer label ever has to scroll. */}
            <div className="no-scrollbar flex overflow-x-auto border-b border-[#E5E8EB]">
              {tabs.map((t) => {
                const on = t.id === tab?.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTabId(t.id);
                      trackGaEvent("region_tab_click", { tab: t.id, lang });
                    }}
                    aria-pressed={on}
                    className={`-mb-px inline-flex h-[44px] shrink-0 items-center border-b-2 px-[6px] text-t14 leading-none transition-colors ${
                      on
                        ? "border-[#0F1728] font-extrabold text-[#0F1728]"
                        : "border-transparent font-bold text-[#64748B] hover:text-[#0F1728]"
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
              <span aria-hidden="true" className="w-[4px] shrink-0" />
            </div>
          </div>

          <div className="mt-[2px]">
            {tab?.cards.map((c, i) => (
              <TimingCard key={c.slug} card={c} rank={i + 1} lang={lang} copy={copy} base={base} from={from} mounted={mounted} tab={tab.id} />
            ))}
          </div>

          <Link
            href={`${base}/destinations`}
            className="mt-[4px] flex h-[46px] w-full items-center justify-center gap-[3px] border-t border-[#F2F4F6] text-t14 font-bold text-[#475569] no-underline transition-colors hover:text-[#0F1728]"
          >
            {copy.places(cityIndex.length)}
            <ArrowRight size={12} className="shrink-0" />
          </Link>
        </section>

        <SectionDivider className="mt-[18px]" />

        {/* 5. 월별 전체 순위 보기 — 1~12월 plain links to the monthly landing pages */}
        <section aria-labelledby="month-rank-title" className="pt-[18px]">
          <h2
            id="month-rank-title"
            className="m-0 text-t16 font-extrabold leading-[1.3] text-[#0F1728] [word-break:keep-all]"
          >
            {copy.monthRankTitle}
          </h2>
          <div className="mt-[4px] grid grid-cols-6">
            {Array.from({ length: 12 }, (_, m) => (
              <Link
                key={m}
                href={monthPath(lang, m)}
                onClick={() => trackGaEvent("vacation_month_open", { month: m + 1, lang, source: "month_row" })}
                className="flex h-[40px] items-center justify-center text-t14 font-bold text-[#334155] no-underline transition-colors tnum hover:text-[#0F1728] active:bg-[#F2F4F6]"
              >
                {monthName(m, lang)}
              </Link>
            ))}
          </div>
        </section>

        {/* 6. guides close to the foot, then one-line data notice and the footer */}
        {guidesStrip}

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
