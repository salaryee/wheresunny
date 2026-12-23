"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { getGeo } from "@/lib/geo-client";
import { trackGaEvent } from "@/lib/ga";
import { homeCopy } from "@/lib/home-copy";
import type { HolidaySeed } from "@/lib/holiday-seed";
import type { CityIndexEntry, VerdictFact } from "@/lib/home-types";
import { placeOf } from "@/lib/labels";
import type { Lang } from "@/lib/types";
import {
  pickVacationCities,
  pickVacationWarnings,
  type VacationTier,
} from "@/lib/vacation-picks";
import type { VacationTable } from "@/lib/vacation-picks";
import { bestOf, verdictOf } from "@/lib/hero-verdict";
import { HolidayCard } from "./HolidayCard";
import { HeroSearchCapsule } from "./HeroSearchCapsule";
import { HeroVerdict, type HeroVerdictData } from "./HeroVerdict";
import { HomeSearchOverlay } from "./HomeSearchOverlay";
import { MonthChips } from "./MonthChips";
import { MonthContrast } from "./MonthContrast";
import { OriginSheet } from "./OriginSheet";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { TrendingTicker, type TickerItem, tickerSignature } from "./TrendingTicker";
import { useUnit } from "./UnitProvider";
import { readFromParam } from "./visit";
import { useMounted } from "./use-mounted";

/**
 * The home screen — global v9 `instant` (2026-12-24), on top of v8 `Sunlit Sky`.
 *
 * One white column (#FFFFFF), sections separated only by a 10 px #F2F4F6 band:
 *
 *   1. header: WhereSunny · search icon, full-bleed sticky so the sky canvas runs behind it
 *   2. hero — the Sunlit Sky band only (linear #EFF6FF → #FFFFFF + one soft top-right glow):
 *      the two-line headline (`비 오는 주간 피해, / 가장 맑을 때 떠나요.`), the one-line
 *      promise, then ONE field: the white search bar (components/HeroSearchCapsule,
 *      `🔍 어디로 떠나세요?` · `🔍 Where to?`) — no `언제 (선택)` dropdown and no `확인 →`
 *      button any more (v9). Right under the field one horizontal line of month chips
 *      (components/MonthChips: `전체` · `1월` … `12월`, scrollbar hidden). Zero buttons,
 *      0 ms reactions:
 *        · city only (chips on `전체`) — straight to `/city/{slug}?from={from}`;
 *        · month chip only (e.g. `2월`) — the month's two-column contrast (components/
 *          MonthContrast: `✓ 지금 가기 좋아요` 3곳 | `⚠ 이 달은 비가 잦아요` 최대 3곳)
 *          opens right under the chips; tapping the same chip again closes it back to `전체`;
 *        · month chip + city (e.g. `2월` + `발리 스미냑`) — the `1초 판정` card (components/
 *          HeroVerdict, rainy amber · good mint · ordinary grey) replaces the contrast right
 *          there, with the city's real monthly average.
 *      Under the answer: the four quick city chips (`방콕 · 다낭 · 발리 스미냑 · 도쿄` /
 *      `Bangkok · Tokyo · Bali · Paris`), the small `출발: 서울 ⌄` (`From: New York ⌄`)
 *      origin button, then the popular ticker in its DOM slot (`[data-hero-ticker]`).
 *      A hairline divider labelled `아직 갈 곳을 못 정하셨나요?` separates the hero from
 *      the exploration below.
 *   3. 두 개의 독립 섹션 (no tab bar): 다가오는 연휴 (nearest 3 open-by-list + `나머지 연휴
 *      7개 보기 ⌄`) and 연차로 만드는 황금연휴. The old bottom `몇 월에 떠나세요?` section is
 *      gone (v9): the month chip row above absorbed it 100%.
 *   4. one-line data notice, then the minimal footer.
 *
 * Every number is still computed on the server from the same weekly cells the rest of the
 * site draws, and nothing is rounded up or made up.
 */

type TrendingSeed = { slug: string; rank: number; views: number; showCount: boolean };
type TrendingApi = { ok: boolean; items?: TrendingSeed[] };

/** v9: the month contrast always answers for a short trip (3~4일) — the tier selector left with the old section */
const VACATION_TIER: VacationTier = "short";
/** `✓ 지금 가기 좋아요` shows exactly 3 places (MonthContrast slices the same 3) */
const MONTH_PICK_COUNT = 3;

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
  vacationTable,
  cityIndex,
  trending,
  initialFrom,
  holiday,
  verdictFacts,
}: {
  lang: Lang;
  /** next month in Korea, 0–11 — kept for the page contract; v9 opens on the `전체` chip */
  month: number;
  /** month × region → the clearest cities (the month chip's contrast) */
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
  const picked = useRef(false);

  // v9: `전체` (null) on entry — no month picked, so a city tap navigates straight to its page
  const [pickMonth, setPickMonth] = useState<number | null>(null);
  const [destSlug, setDestSlug] = useState<string | null>(null);
  /** bumped by `다시 고르기` so the capsule clears its typed city too */
  const [resetSignal, setResetSignal] = useState(0);

  const originName = bySlug.has(from) ? placeOf(bySlug.get(from)!, lang).name : from;
  const originRegion = bySlug.get(from)?.region ?? "";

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

  /** the month chip's two lists — the contrast under the chips reads these; nothing is computed on `전체` */
  const vacPicks = useMemo(
    () =>
      pickMonth === null
        ? []
        : pickVacationCities(
            vacationTable,
            pickMonth,
            VACATION_TIER,
            cityIndex,
            lang,
            from,
            originRegion,
            MONTH_PICK_COUNT
          ),
    [vacationTable, pickMonth, cityIndex, lang, from, originRegion]
  );
  const vacWarnings = useMemo(
    () =>
      pickMonth === null
        ? []
        : pickVacationWarnings(
            vacationTable,
            pickMonth,
            VACATION_TIER,
            cityIndex,
            lang,
            from,
            originRegion,
            new Set(vacPicks.map((p) => p.idx))
          ),
    [vacationTable, pickMonth, cityIndex, lang, from, originRegion, vacPicks]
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

  /**
   * v9 month chip — zero buttons:
   *   · a month (`2월`) → the contrast opens right under the chips at once;
   *   · the same month again, or `전체` → back to no month (contrast closes);
   *   · with a city already picked, the verdict follows the new month (or closes on `전체`).
   */
  const chooseMonth = (m: number | null) => {
    setPickMonth(m);
    trackGaEvent("month_chip_click", { month: m === null ? 0 : m + 1, from, lang });
  };

  /**
   * v9 search-field / quick-chip pick — the only two behaviours:
   *   · month chip picked → stay and show the 1-second verdict card right under the chips;
   *   · no month (`전체`) → go straight to the city page at the reader's departure.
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

  return (
    <div className="home-bg relative min-h-screen">
      {/* header spans the viewport (sticky) so the Sunlit Sky canvas can run behind it */}
      <SiteHeader
        lang={lang}
        full
        onSearch={() => setSearchOpen(true)}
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

            {/* v9: ONE white search field — `🔍 어디로 떠나세요?` · `🔍 Where to?` (no when, no 확인) */}
            <div className="mt-[18px]" role="group" aria-label={copy.capsuleAria}>
              <HeroSearchCapsule
                lang={lang}
                copy={copy}
                cityIndex={cityIndex}
                destSlug={destSlug}
                destCityName={destCityName}
                resetSignal={resetSignal}
                onPickCity={chooseCity}
                onClearDest={() => setDestSlug(null)}
              />
            </div>

            {/* v9: one line of month chips — `전체` · `1월` … `12월` (the whole month question lives here) */}
            <MonthChips lang={lang} copy={copy} value={pickMonth} onChange={chooseMonth} />

            {/* the chip's answer, right under the chips:
                · month + city → 1-second verdict card (rainy amber · good mint · mid grey)
                · month only   → the two-column contrast (가기 좋아요 3곳 | 비가 잦아요 최대 3곳) */}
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
            ) : pickMonth !== null ? (
              <MonthContrast
                lang={lang}
                copy={copy}
                base={base}
                from={from}
                mounted={mounted}
                cityIndex={cityIndex}
                unit={unit}
                month={pickMonth}
                tier={VACATION_TIER}
                picks={vacPicks}
                warnings={vacWarnings}
              />
            ) : null}

            {/* 빠른 선택 칩 — one line right under the chips, a tap picks the city */}
            <div data-quick-chips className="mt-[14px] flex flex-wrap items-center justify-center gap-[6px]">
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
                    className={`inline-flex h-[36px] items-center rounded-full border px-[14px] text-t14 font-bold leading-none transition-colors ${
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

            {/* the departure city lives here — a small button under the chips */}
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

        {/* 3. 두 개의 독립 섹션 — 다가오는 연휴 · 연차로 만드는 황금연휴 (v9: 몇 월에 떠나세요? 삭제) */}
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
