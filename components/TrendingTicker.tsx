"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CountryFlag } from "./CountryFlag";
import { trackGaEvent } from "@/lib/ga";
import type { Lang } from "@/lib/types";

/**
 * The one-line strip under the home title: the destinations readers opened most in
 * the last seven days, one at a time, rising from below every three seconds.
 *
 * toss-flat (2026-12-22): a single light strip (`#F7F8FA`, radius 10) — a gold
 * sparkle + 인기 / Hot label on the left, then `1 🇹🇭 방콕 · 15명 확인 ›` on the right.
 * No black rank pills, no borders: the rank is a tabular number, the city is bold ink
 * and the count is muted. The animation and the 180 ms server-refresh swap are unchanged.
 *
 * v2 (2026-12-22): in English the ticker says `Hot` and the count is the short
 * `15 checked`; the city/country is the part that truncates while `· 15 checked` stays
 * whole.
 *
 * v10.2 (2026-12-24, 필님 확정) — readability pass:
 *   · the bar is 46 px tall (was 40); the `인기` / `Hot` tag is 13 px and the row
 *     (rank · flag · city · count · chevron) is 14 px;
 *   · Korean drops the country in front of the city and shortens the tail to
 *     `${views}명 확인` → `1 🇹🇭 방콕 · 15명 확인 ›`, which fits a 360 px phone whole;
 *   · English keeps `${views} checked` at the same 14 px; the `, Country` part only
 *     shows from sm (640 px) up, so `Bangkok · 15 checked` fits a 360 px phone whole
 *     (`Bangkok, Thailand · 15 checked` was 123 px in a 118 px slot at 14 px).
 * v10.6 (2026-12-25): a weekly count under 10 is not printed — the tail reads
 * `· 맑은 시기 보기` / `· See best time` instead (`showCount` from lib/trending.ts).
 */

export type TickerItem = {
  slug: string;
  rank: number;
  views: number;
  showCount: boolean;
  ko: string;
  en: string;
  cKo: string;
  cEn: string;
  cc: string;
};

const STEP_MS = 3000;
const SLIDE_MS = 460;
/** how long the server row takes to hand over to a fresher one — a fade, not a jump */
const SWAP_MS = 180;

/**
 * What the row actually says. Two lists with the same signature word the same line,
 * so the second one is not worth a re-render, a fade or a restarted animation.
 */
export function tickerSignature(items: TickerItem[]): string {
  return items.map((i) => `${i.slug}:${i.rank}:${i.views}:${i.showCount ? 1 : 0}`).join("|");
}

export function TrendingTicker({
  lang,
  items,
  base,
  from,
  mounted,
}: {
  lang: Lang;
  items: TickerItem[];
  base: string;
  from: string;
  /** false on SSR and the hydration render: the anchor is a clean URL until then */
  mounted: boolean;
}) {
  const [slide, setSlide] = useState<{ cur: number; prev: number | null }>({ cur: 0, prev: null });
  const [paused, setPaused] = useState(false);
  const count = items.length;

  const sig = tickerSignature(items);
  const sigRef = useRef(sig);
  const listRef = useRef(items);
  const [swap, setSwap] = useState<{ from: TickerItem[] } | null>(null);

  useEffect(() => {
    if (sig === sigRef.current) return;
    const from = listRef.current;
    listRef.current = items;
    sigRef.current = sig;
    setSwap({ from });
    const t = setTimeout(() => setSwap(null), SWAP_MS);
    return () => clearTimeout(t);
  }, [sig, items]);

  useEffect(() => {
    if (count < 2 || paused) return;
    const t = setInterval(() => {
      setSlide((s) => ({ cur: (s.cur + 1) % count, prev: s.cur }));
    }, STEP_MS);
    return () => clearInterval(t);
  }, [count, paused]);

  // the outgoing row exists only for as long as its slide lasts
  useEffect(() => {
    if (slide.prev === null) return;
    const t = setTimeout(() => setSlide((s) => ({ cur: s.cur, prev: null })), SLIDE_MS);
    return () => clearTimeout(t);
  }, [slide]);

  if (!count) return null;
  const cur = slide.cur % count;
  const current = items[cur] ?? items[0];

  const label = lang === "ko" ? "최근 가장 많이 찾은 여행지" : "Most-viewed destinations recently";
  const tag = lang === "ko" ? "인기" : "Hot";

  return (
    <div
      className="mt-[12px] flex h-[46px] w-full items-center gap-[6px] overflow-hidden rounded-chip bg-[#F7F8FA] pl-[12px] pr-[6px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      aria-label={label}
      role="group"
    >
      <span className="inline-flex shrink-0 items-center gap-[4px] text-[13px] font-extrabold leading-none text-[#0F1728]">
        {/* the sparkle is drawn, not the ✨ emoji: some systems print emoji as a box */}
        <svg width="14" height="14" viewBox="0 0 24 24" fill="#F59E0B" aria-hidden="true" className="shrink-0">
          <path d="M12 1.8l1.9 6.6 6.6 1.9-6.6 1.9L12 18.8l-1.9-6.6L3.5 10.3l6.6-1.9z" />
          <path d="M19.4 15.2l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z" opacity=".75" />
        </svg>
        {tag}
      </span>
      <span aria-hidden="true" className="h-[14px] w-px shrink-0 bg-[#DDE2E8]" />
      <div className="relative h-full min-w-0 flex-1 overflow-hidden">
        {swap && swap.from[cur % swap.from.length] ? (
          <Row
            key={`swap-out-${sig}`}
            item={swap.from[cur % swap.from.length]}
            lang={lang}
            base={base}
            from={from}
            mounted={mounted}
            className="ticker-swap-out"
            outgoing
          />
        ) : null}
        {slide.prev !== null && slide.prev !== cur ? (
          <Row key={`out-${slide.prev}`} item={items[slide.prev]} lang={lang} base={base} from={from} mounted={mounted} className="ticker-out" outgoing />
        ) : null}
        <Row key={`in-${cur}`} item={current} lang={lang} base={base} from={from} mounted={mounted} className={swap ? "ticker-swap-in" : "ticker-in"} />
      </div>
    </div>
  );
}

function Row({
  item,
  lang,
  base,
  from,
  mounted,
  className,
  outgoing,
}: {
  item: TickerItem;
  lang: Lang;
  base: string;
  from: string;
  mounted: boolean;
  className?: string;
  outgoing?: boolean;
}) {
  const city = lang === "ko" ? item.ko : item.en;
  const country = lang === "ko" ? item.cKo : item.cEn;
  const views = item.views.toLocaleString(lang === "ko" ? "ko-KR" : "en-US");
  // v10.6 (2026-12-25): from 50 weekly views the row prints the count (`85명 확인`);
  // under 50 the seat stays but the tail becomes what the tap is for instead.
  const tail = item.showCount
    ? lang === "ko"
      ? `${views}명 확인`
      : `${views} checked`
    : lang === "ko"
      ? "맑은 시기 보기"
      : "See best time";
  const hasCountry = Boolean(country) && country !== city;
  const top = item.rank === 1;
  return (
    <Link
      href={mounted && from ? `${base}/city/${item.slug}?from=${from}` : `${base}/city/${item.slug}`}
      tabIndex={outgoing ? -1 : undefined}
      aria-hidden={outgoing ? "true" : undefined}
      onClick={
        outgoing
          ? undefined
          : () =>
              trackGaEvent("ticker_click", {
                city_slug: item.slug,
                rank: item.rank,
                views: item.views,
                lang,
              })
      }
      className={`absolute inset-0 flex items-center gap-[5px] no-underline ${className ?? ""}`}
    >
      <span className={`shrink-0 text-t14 font-extrabold leading-none tnum ${top ? "text-[#B45309]" : "text-[#0F1728]"}`}>
        {item.rank}
      </span>
      <CountryFlag cc={item.cc} className="shrink-0 text-t14" />
      {/* v10.2: Korean names the city only (`방콕 · 15명 확인`); the place truncates, the count stays whole */}
      <span className="flex min-w-0 flex-1 items-baseline gap-[4px] whitespace-nowrap text-t14 leading-[1.2]">
        <span className="min-w-0 truncate">
          <span className="font-extrabold text-[#0F1728]">{city}</span>
          {hasCountry && lang === "en" ? <span className="hidden font-semibold text-[#5A6678] sm:inline">{`, ${country}`}</span> : null}
        </span>
        <span className="shrink-0 font-medium text-[#475569]">{`· ${tail}`}</span>
      </span>
      <svg className="shrink-0 text-[#5A6678]" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M9.5 5.5 16 12l-6.5 6.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </Link>
  );
}
