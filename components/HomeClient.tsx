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
import { HeroSearchCapsule } from "./HeroSearchCapsule";
import { HeroVerdict, type HeroVerdictData } from "./HeroVerdict";
import { HomeSearchOverlay } from "./HomeSearchOverlay";
import { MonthSheet } from "./MonthSheet";
import { OriginSheet } from "./OriginSheet";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { TrendingTicker, type TickerItem, tickerSignature } from "./TrendingTicker";
import { useUnit } from "./UnitProvider";
import { readFromParam } from "./visit";
import { useMounted } from "./use-mounted";

/**
 * The home screen — global v8 `Sunlit Sky` (2026-12-23), on top of toss-flat.
 *
 * One white column (#FFFFFF), sections separated only by a 10 px #F2F4F6 band:
 *
 *   1. header: WhereSunny · search icon, full-bleed sticky so the sky canvas runs behind it
 *   2. hero — the Sunlit Sky band only (linear #EFF6FF → #FFFFFF + one soft top-right glow):
 *      the two-line headline (`비 오는 주간 피해, / 가장 맑을 때 떠나요.`), the one-line
 *      promise, then ONE white search capsule (components/HeroSearchCapsule):
 *        PC     `[ 🔍 어디로 떠나세요? | 📅 언제 (선택) | 확인 ]`
 *        모바일  a two-row white card
 *      The departure city is not a field: a small `출발: 서울 ⌄` button under the capsule
 *      opens the origin sheet (`From: New York ⌄` in EN). Quick chips right under the
 *      capsule pick a city (`방콕 · 다낭 · 발리 스미냑 · 도쿄` / `Bangkok · Tokyo · Bali · Paris`).
 *      What a pick does depends on what the reader already chose:
 *        · city only — straight to `/city/{slug}?from={from}`;
 *        · month only — the `몇 월에 떠나세요?` section below re-ranks at once and the
 *          one-line summary (`{M}월 가기 좋은 곳 {n}곳 · 비 잦은 곳 {m}곳 보기 ⌄`) scrolls to it;
 *        · both — no navigation: the `1초 판정` card (components/HeroVerdict) appears right
 *          under the capsule (rainy amber · good mint · ordinary grey) with the city's real
 *          monthly average.
 *      The popular ticker sits in the same DOM slot under the verdict card, then a hairline
 *      divider labelled `아직 갈 곳을 못 정하셨나요?` separates the hero from the secondary
 *      exploration below.
 *   3. 세 개의 독립 섹션 (no tab bar): 다가오는 연휴 (nearest 3 open-by-list + `나머지 연휴
 *      7개 보기 ⌄`), 연차로 만드는 황금연휴, 몇 월에 떠나세요? — unchanged from v7/v6.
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
  /** bumped by `다시 고르기` so the capsule clears its typed city too */
  const [resetSignal, setResetSignal] = useState(0);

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

  /**
   * v8 capsule / quick-chip pick — the only two behaviours:
   *   · month chosen (`언제`) → stay and show the 1-second verdict card;
   *   · no month → go straight to the city page at the reader's departure.
   */
  const chooseCity = (slug: string) => {
    if (pickMonth !== null) {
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

  /** header search overlay pick — always navigates (it is a plain city lookup) */
  const pickDestination = (slug: string) => {
    setSearchOpen(false);
    router.push(`${base}/city/${slug}?from=${from}`);
  };

  const resetVerdict = () => {
    trackGaEvent("hero_verdict_reset", { from, len: destSlug ? 1 : 0, month: pickMonth === null ? 0 : pickMonth + 1, lang });
    setDestSlug(null);
    setPickMonth(null);
    setResetSignal((n) => n + 1);
  };

  const scrollToMonth = () => {
    const el = document.querySelector('[data-section="month"]');
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - 64;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }
    trackGaEvent("month_summary_click", { month: pickMonth === null ? 0 : pickMonth + 1, from, lang });
  };

  return (
    <div className="home-bg relative min-h-screen">
      {/* header spans the viewport (sticky) so the Sunlit Sky canvas can run behind it */}
      <SiteHeader
        lang={lang}
        full
        onSearch={() => {
          setSearchIntent("header");
          setSearchOpen(true);
        }}
      />

      {/* 1. Sunlit Sky canvas (v8, 2026-12-23) — the hero band ONLY carries the sky tint:
          linear-gradient(180deg, #EFF6FF → #FFFFFF) plus one soft sunlight glow at the
          top right. The band is pulled up 56 px behind the translucent header. Every
          section below is pure #FFFFFF until the #F2F4F6 footer. */}
      <div
        data-hero-sky
        className="relative -mt-14"
        style={{
          background: "linear-gradient(180deg, #EFF6FF 0%, #FFFFFF 100%)",
        }}
      >
        {/* the one soft sunlight glow at the top right — masked to fade out before the
            band's bottom edge so the white section below starts with no seam */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 88% 12%, rgba(254, 243, 199, 0.72), transparent 52%)",
            WebkitMaskImage: "linear-gradient(180deg, #000 0%, #000 40%, transparent 88%)",
            maskImage: "linear-gradient(180deg, #000 0%, #000 40%, transparent 88%)",
          }}
        />
        <div className="relative mx-auto w-full max-w-[680px] px-4 sm:px-6">
          <section className="pb-[6px] pt-[72px]" data-section="hero">
            <h1 className="m-0 text-t22 font-extrabold leading-[1.26] tracking-[-0.04em] text-[#0F1728] [word-break:keep-all] sm:text-t28">
              <span className="block">{copy.heroTitleLine1}</span>
              <span className="block">{copy.heroTitleLine2}</span>
            </h1>
            <p className="m-0 mt-[4px] text-[13px] font-semibold leading-[1.45] text-[#64748B] [word-break:keep-all]">
              {copy.heroSub}
            </p>

            {/* the one white search capsule: [ 🔍 어디로 떠나세요? | 📅 언제 (선택) | 확인 ] */}
            <div className="mt-[18px]" role="group" aria-label={copy.capsuleAria}>
              <HeroSearchCapsule
                lang={lang}
                copy={copy}
                cityIndex={cityIndex}
                destSlug={destSlug}
                destCityName={destCityName}
                pickMonth={pickMonth}
                resetSignal={resetSignal}
                onPickCity={chooseCity}
                onClearDest={() => setDestSlug(null)}
                onOpenMonth={() => setWhenSheetOpen(true)}
                onGo={() => {
                  if (destSlug) chooseCity(destSlug);
                }}
              />
            </div>

            {/* 1-second verdict card (both chosen) — or the one-line pointer when only a month is chosen */}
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
                className="mt-[10px] inline-flex max-w-full items-center gap-[3px] text-left text-[13px] font-bold leading-[1.35] text-[#475569] transition-colors hover:text-[#0F1728]"
              >
                <span className="min-w-0 [word-break:break-word]">
                  {copy.monthSummary(monthName(summary.month, lang), summary.good, summary.warn)}
                </span>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
                  <path d="M5.5 9.5 12 16l6.5-6.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            ) : null}

            {/* 빠른 선택 칩 — one line right under the capsule, a tap picks the city */}
            <div data-quick-chips className="mt-[12px] flex flex-wrap items-center justify-center gap-[6px]">
              {copy.quickChips.map((chip) => {
                const on = destSlug === chip.slug;
                return (
                  <button
                    key={chip.slug}
                    type="button"
                    data-quick-chip={chip.slug}
                    aria-pressed={on}
                    onClick={() => {
                      trackGaEvent("quick_chip_click", {
                        city_slug: chip.slug,
                        month: pickMonth === null ? 0 : pickMonth + 1,
                        from,
                        lang,
                      });
                      chooseCity(chip.slug);
                    }}
                    className={`inline-flex h-[38px] items-center rounded-full border px-[14px] text-t14 font-bold leading-none transition-colors ${
                      on
                        ? "border-[#0F1728] bg-[#0F1728] text-white"
                        : "border-[#E2E8F0] bg-white/80 text-[#334155] hover:border-[#CBD5E1] hover:text-[#0F1728]"
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>

            {/* the departure city lives here — a small button under the capsule */}
            <div className="mt-[10px] flex justify-center">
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
                className="inline-flex h-[32px] max-w-full items-center gap-[4px] rounded-full px-[12px] text-t12 font-bold leading-none text-[#475569] transition-colors hover:bg-white hover:text-[#0F1728]"
              >
                <span className="min-w-0 truncate whitespace-nowrap tnum">{copy.originShort(originName)}</span>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
                  <path d="M5.5 9.5 12 16l6.5-6.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>

            {/* 2. realtime strip — ✨ 인기 · 1 방콕 · 15명 확인했어요 › (DB empty locally: kept in the same DOM spot) */}
            <div data-hero-ticker>
              <TrendingTicker lang={lang} items={tickerItems} base={base} from={from} mounted={mounted} />
            </div>
          </section>
        </div>
      </div>

      {/* the rest of the page: pure white, the secondary exploration under the labelled divider */}
      <div className="mx-auto w-full max-w-[680px] px-4 pb-8 sm:px-6">
        <div data-hero-divider className="flex items-center gap-[10px] pt-[18px]">
          <span aria-hidden="true" className="h-px flex-1 bg-[#E2E8F0]" />
          <span className="shrink-0 text-t12 font-bold leading-none text-[#64748B] [word-break:keep-all]">
            {copy.heroSkyDivider}
          </span>
          <span aria-hidden="true" className="h-px flex-1 bg-[#E2E8F0]" />
        </div>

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
