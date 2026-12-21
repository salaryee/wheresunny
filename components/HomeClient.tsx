"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { getGeo } from "@/lib/geo-client";
import { trackGaEvent } from "@/lib/ga";
import { homeCopy } from "@/lib/home-copy";
import type { HolidaySeed } from "@/lib/holiday-seed";
import type { CityIndexEntry, ReverseMonth, TimingTab } from "@/lib/home-types";
import { placeOf } from "@/lib/labels";
import { tempValue } from "@/lib/origin";
import { monthName, rainDaysText } from "@/lib/timing-words";
import type { Lang } from "@/lib/types";
import { CountryFlag } from "./CountryFlag";
import { HeroSearch } from "./HeroSearch";
import { HolidayCard } from "./HolidayCard";
import { OriginSheet } from "./OriginSheet";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { BAR, TimingCard } from "./TimingCard";
import { UnitToggle } from "./Toggles";
import { TrendingTicker, type TickerItem, tickerSignature } from "./TrendingTicker";
import { useUnit } from "./UnitProvider";
import { readFromParam } from "./visit";
import { useMounted } from "./use-mounted";

/**
 * The home screen, rebuilt around the question a reader actually arrives with:
 * "when should I go, and where?" — in that order.
 *
 *   1. header: brand, the departure city, the language
 *   2. hero: the promise in one line, then a box that answers on the first keystroke
 *      (the whole city index rides with the page; no request, no spinner)
 *   3. the holiday card: the reader's next days off, and the clearest places for them
 *   4. the timing feed: five regional tabs of twelve-bar cards, each opening the city
 *      screen on the very week it just recommended
 *   5. the reverse board: month in, driest places out, for the reader whose dates are
 *      fixed but destination is not
 *   6. the guides strip, the data note, then the footer
 *
 * Every number on the page was computed on the server from the same 52 weekly cells the
 * city screen draws, so a card and the page it opens can never disagree.
 */

type TrendingSeed = { slug: string; rank: number; views: number; showCount: boolean };
type TrendingApi = { ok: boolean; items?: TrendingSeed[] };

/**
 * The ticker's rows arrive from the server render, and the same list is asked for once
 * more from /api/trending — the endpoint the CDN holds for five minutes — so the row
 * ends up saying what the counter says now rather than what it said when the page was
 * last built. Names come from the city index the page already carries, so the late row
 * is worded exactly like the rendered one.
 */
function toTickerItems(rows: TrendingSeed[], bySlug: Map<string, CityIndexEntry>): TickerItem[] {
  return rows.flatMap((t) => {
    const c = bySlug.get(t.slug);
    if (!c) return [];
    const ko = placeOf(c, "ko");
    const en = placeOf(c, "en");
    // the ticker reads "국가 도시 · 최근 N명", where a city-state's qualifier would
    // come out as "도시국가 싱가포르" — the line wants a place, not the label rule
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

/**
 * The reverse board opens with six places and grows by six on each tap — 6 → 12 → 24 —
 * then folds back to six. Every month already arrives with its full 24 rows from the
 * server, so a tap never waits on a request.
 */
const REVERSE_FIRST = 6;
const REVERSE_SECOND = 12;

export function HomeClient({
  lang,
  month,
  tabs,
  reverse,
  cityIndex,
  trending,
  initialFrom,
  guidesStrip,
  holiday,
}: {
  lang: Lang;
  /** next month in Korea, 0–11 — where the reverse board starts */
  month: number;
  tabs: TimingTab[];
  reverse: ReverseMonth[];
  cityIndex: CityIndexEntry[];
  /** the cities opened most recently, each with its real count */
  trending: TrendingSeed[];
  initialFrom: string;
  /** Phase 2 GuidesStrip rendered on the server, dropped in above the data note */
  guidesStrip?: React.ReactNode;
  /** the holiday card's first render: chips, weekly candidate table and the default departure */
  holiday: HolidaySeed;
}) {
  const copy = homeCopy(lang);
  const ko = lang === "ko";
  const base = ko ? "/ko" : "";
  const { unit } = useUnit();
  // SSR links stay clean (no `?from=`/`?w=`); after hydration they carry them again
  const mounted = useMounted();

  const bySlug = useMemo(() => new Map(cityIndex.map((c) => [c.slug, c])), [cityIndex]);
  const [from, setFrom] = useState(initialFrom);
  const [originSheet, setOriginSheet] = useState(false);
  const [tabId, setTabId] = useState(tabs[0]?.id ?? "popular");
  const [revMonth, setRevMonth] = useState(month);
  const [revShown, setRevShown] = useState(REVERSE_FIRST);
  const picked = useRef(false);

  const originName = bySlug.has(from) ? placeOf(bySlug.get(from)!, lang).name : from;
  const tab = tabs.find((t) => t.id === tabId) ?? tabs[0];
  const rev = reverse.find((r) => r.m === revMonth) ?? reverse[0];
  const revTotal = rev?.rows.length ?? 0;
  const revRows = rev ? rev.rows.slice(0, revShown) : [];
  const revMore = revShown < revTotal;
  const revNext = revShown < REVERSE_SECOND ? REVERSE_SECOND : revTotal;

  /** a new month always starts folded to six, whatever the last one was reading */
  const pickRevMonth = (m: number) => {
    setRevMonth(m);
    setRevShown(REVERSE_FIRST);
    trackGaEvent("month_chip_click", { month: m + 1, lang });
  };

  const renderedTicker = useMemo(() => toTickerItems(trending, bySlug), [trending, bySlug]);
  const [lateTicker, setLateTicker] = useState<TickerItem[]>([]);

  // The server row is drawn at once, then a fresher one replaces it: a prerendered
  // home can be minutes old, and a rank with a count beside it is only worth reading
  // if both are the ones the counter has now. When the answer words the row exactly as
  // the render already did, it is dropped here — no state change, no re-render, and the
  // row the server drew stays put instead of fading into a copy of itself.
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

  // empty only while the request is in flight, or when it failed and the server row is
  // all there is
  const tickerItems = lateTicker.length > 0 ? lateTicker : renderedTicker;

  // The departure is never remembered. A new window or a reload asks the network where
  // the reader is and starts from that city (Vercel's IP city, else their country's
  // usual hub); the old "ws-from" key from earlier visits is cleared once here.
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
      <div className="mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6 lg:px-8">
        <SiteHeader
          lang={lang}
          wide
          segmented
          origin={{
            name: originName,
            prefix: copy.originPrefix,
            ariaLabel: copy.originAria,
            onClick: () => setOriginSheet(true),
          }}
        />

        <section className="pt-4 lg:pt-8">
          <div className="mx-auto w-full max-w-2xl text-center">
            {/* the sentence break is deliberate: "비 안 / 오는" from a balanced wrap
                reads as a typo, so the question gets its own line */}
            <h1 className="m-0 text-[26px] font-extrabold leading-[1.22] tracking-[-0.045em] text-[#0F1728] [word-break:keep-all] sm:text-[30px] lg:text-[34px]">
              <span className="block">{copy.heroTitleLead}</span>
              <span className="block">{copy.heroTitleRest}</span>
            </h1>
            <p className="m-0 mt-[9px] text-[13.5px] font-semibold leading-[1.5] tracking-[-0.015em] text-[#475569] [word-break:keep-all] [text-wrap:balance] sm:text-[14.5px]">
              {copy.heroSub}
            </p>

            <div className="mt-[16px] text-left">
              <HeroSearch lang={lang} copy={copy} cityIndex={cityIndex} base={base} from={from} />
            </div>

            {/* the ten cities readers opened most recently; a tap opens that city */}
            <TrendingTicker lang={lang} items={tickerItems} base={base} from={from} mounted={mounted} />
          </div>
        </section>

        {/* the reader's next days off, answered in one card */}
        <HolidayCard
          lang={lang}
          copy={copy}
          base={base}
          from={from}
          mounted={mounted}
          cityIndex={cityIndex}
          initialChips={holiday.chips}
          table={holiday.table}
          initialOrigin={holiday.origin}
        />

        {/* the whole year lives on the city screen; here is the shape of it */}
        {/* 20 px (was 26): the ticker and holiday pills took 12 px more for 40 px+ taps, and
            the timing heading still opens inside the 360×800 first screen in both languages */}
        <section className="mt-[20px] lg:mt-[34px]">
          {/* the subtitle and the legend said the same thing twice: one line now — */}
          {/* the three colours, what a bar is, and that a tap opens the clearest week */}
          <div className="flex items-center justify-between gap-3">
            <h2 className="m-0 min-w-0 text-[19px] font-extrabold leading-[1.3] tracking-[-0.04em] text-[#0F1728] [word-break:keep-all] sm:text-[21px]">
              {copy.timingTitle}
            </h2>
            <UnitToggle />
          </div>

          <div className="mt-[7px] flex items-center gap-x-[9px] whitespace-nowrap text-[11px] font-semibold leading-none tracking-[-0.015em] text-[#475569]">
            {copy.legend.map((label, i) => (
              <span key={label} className="inline-flex shrink-0 items-center gap-[4px]">
                <i className={`block h-[6px] w-[14px] rounded-full ${BAR[i as 0 | 1 | 2]}`} />
                {label}
              </span>
            ))}
            <span className="min-w-0 truncate text-[#64748B]">{copy.legendNote}</span>
          </div>

          {/* the tabs stay reachable while the cards scroll past them */}
          <div className="sticky top-14 z-20 -mx-4 mt-[12px] bg-[#F9FAFB]/95 px-4 py-[8px] backdrop-blur-sm sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
            <div className="no-scrollbar flex gap-[6px] overflow-x-auto lg:justify-center">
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
                    className={`inline-flex h-[44px] shrink-0 items-center rounded-full border px-[14px] text-[13px] font-bold leading-none tracking-[-0.02em] transition-colors ${
                      on
                        ? "border-[#0F1728] bg-[#0F1728] text-white shadow-[0_2px_8px_rgba(15,23,40,.16)]"
                        : "border-[#E5E8EB] bg-white text-[#334155] hover:border-[#CBD5E1]"
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-[14px] grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 lg:grid-cols-3 lg:gap-5">
            {tab?.cards.map((c) => (
              <TimingCard key={c.slug} card={c} lang={lang} copy={copy} base={base} from={from} mounted={mounted} tab={tab.id} />
            ))}
          </div>

          <Link
            href={`${base}/destinations`}
            className="mt-[14px] flex h-[48px] w-full items-center justify-center rounded-[14px] border border-[#E5E8EB] bg-white text-[13.5px] font-bold tracking-[-0.02em] text-[#334155] no-underline transition-colors hover:border-[#CBD5E1] hover:text-[#0F1728]"
          >
            {copy.places(cityIndex.length)}
          </Link>
        </section>

        {/* dates fixed, destination open */}
        <section className="mt-[34px] lg:mt-[44px]">
          <h2 className="m-0 flex items-start gap-[7px] text-[19px] font-extrabold leading-[1.3] tracking-[-0.04em] text-[#0F1728] [word-break:keep-all] sm:text-[21px]">
            {/* a calendar drawn in ink instead of the 🗓 emoji, which some systems print as a box */}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="mt-[4px] shrink-0 text-[#A85B00] sm:mt-[5px]">
              <rect x="3.5" y="5.5" width="17" height="15" rx="2.6" stroke="currentColor" strokeWidth="2" />
              <path d="M3.5 10h17M8 3.5v4M16 3.5v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span className="min-w-0">{copy.reverseTitle}</span>
          </h2>
          <p className="m-0 mt-[6px] text-[12.5px] font-semibold leading-[1.5] tracking-[-0.01em] text-[#475569] [word-break:keep-all] sm:text-[13px]">
            {copy.reverseSub}
          </p>

          <div className="mt-[14px] grid grid-cols-4 gap-2 md:grid-cols-6 lg:grid-cols-12">
            {reverse.map((r) => {
              const on = r.m === revMonth;
              return (
                <button
                  key={r.m}
                  type="button"
                  onClick={() => pickRevMonth(r.m)}
                  aria-pressed={on}
                  className={`inline-flex h-[44px] items-center justify-center rounded-[12px] border text-[13px] font-bold leading-none tracking-[-0.02em] transition-colors ${
                    on
                      ? "border-[#0F1728] bg-[#0F1728] text-white shadow-[0_2px_8px_rgba(15,23,40,.16)]"
                      : "border-[#E5E8EB] bg-white text-[#334155] hover:border-[#CBD5E1]"
                  }`}
                >
                  {monthName(r.m, lang)}
                </button>
              );
            })}
          </div>

          {rev ? (
            <div className="mt-[16px]">
              <h3 className="m-0 text-[15.5px] font-extrabold leading-[1.3] tracking-[-0.03em] text-[#0F1728] [word-break:keep-all]">
                {copy.reverseHead(monthName(rev.m, lang))}
              </h3>
              <p className="m-0 mt-[4px] text-[11.5px] font-semibold leading-[1.45] tracking-[-0.01em] text-[#64748B] [word-break:keep-all]">
                {copy.reverseHint}
              </p>

              <div className="mt-[10px] grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
                {revRows.map((row, i) => (
                  <Link
                    key={row.slug}
                    href={mounted ? `${base}/city/${row.slug}?w=${row.week}&from=${from}` : `${base}/city/${row.slug}`}
                    onClick={() =>
                      trackGaEvent("select_city", {
                        city_slug: row.slug,
                        month: rev.m + 1,
                        lang,
                        source: "reverse",
                      })
                    }
                    className="flex items-center gap-[9px] rounded-[14px] border border-[#E5E8EB] bg-white px-[11px] py-[10px] no-underline transition-colors hover:border-[#CBD5E1]"
                  >
                    <span
                      className={`w-[16px] shrink-0 text-right text-[12.5px] font-extrabold leading-none tracking-[-0.02em] tnum ${
                        i < 3 ? "text-[#A86000]" : "text-[#64748B]"
                      }`}
                    >
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex min-w-0 items-center gap-[4px]">
                        <CountryFlag cc={row.cc} className="shrink-0 text-[13px] leading-none" />
                        <span className="truncate text-[14px] font-extrabold leading-[1.25] tracking-[-0.03em] text-[#0F1728]">
                          {row.name}
                        </span>
                      </span>
                      {row.country ? (
                        <span className="mt-[2px] block truncate text-[11px] font-semibold leading-[1.2] tracking-[-0.01em] text-[#64748B]">
                          {row.country}
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block whitespace-nowrap text-[11.5px] font-bold leading-none tracking-[-0.01em] text-[#0F1728] tnum">
                        {ko ? `쾌적도 ${row.comfort}점` : `Comfort ${row.comfort}`}
                      </span>
                      <span className="mt-[3px] block whitespace-nowrap text-[11px] font-semibold leading-none tracking-[-0.01em] text-[#475569] tnum">
                        {rainDaysText(row.rain, lang)} · {ko ? "낮" : "High"} {tempValue(row.hi, unit)}°
                      </span>
                    </span>
                  </Link>
                ))}
              </div>

              {revTotal > REVERSE_FIRST ? (
                <button
                  type="button"
                  onClick={() => setRevShown(revMore ? Math.min(revTotal, revNext) : REVERSE_FIRST)}
                  aria-expanded={revShown > REVERSE_FIRST}
                  className="mt-[10px] flex h-[44px] w-full items-center justify-center gap-[5px] rounded-[14px] border border-[#E5E8EB] bg-white text-[13px] font-bold tracking-[-0.02em] text-[#334155] transition-colors hover:border-[#CBD5E1] hover:text-[#0F1728]"
                >
                  {revMore ? copy.reverseMore(revShown, revTotal) : copy.reverseLess}
                  {/* a drawn chevron, not the ▾/▴ glyphs some fonts do not carry */}
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                    className={`shrink-0 transition-transform ${revShown > REVERSE_FIRST ? "rotate-180" : ""}`}
                  >
                    <path d="M5.5 9l6.5 6.5L18.5 9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              ) : null}
            </div>
          ) : null}
        </section>

        {/* guides: close to the end of the page, beside the data note they explain */}
        {guidesStrip}

        {/* what the numbers are, and what they are not */}
        <section className="mt-[34px] lg:mt-[44px]">
          <p className="mx-auto m-0 max-w-[760px] rounded-2xl border border-[#E5E8EB] bg-white px-4 py-4 text-[11.5px] font-semibold leading-[1.65] tracking-[-0.01em] text-[#475569] [word-break:keep-all] sm:text-[12px]">
            {copy.trust}
          </p>
        </section>

        <SiteFooter lang={lang} wide note={false} className="mt-[22px]" />
      </div>

      <OriginSheet
        open={originSheet}
        onClose={() => setOriginSheet(false)}
        lang={lang}
        value={from}
        onPick={chooseOrigin}
      />
    </div>
  );
}
