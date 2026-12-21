"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CountryFlag } from "./CountryFlag";
import { trackGaEvent } from "@/lib/ga";
import type { Lang } from "@/lib/types";

/**
 * The line under the search box: the ten destinations readers opened most in the
 * last seven days, one at a time, rising from below every three seconds.
 *
 * It is not a second search box: no card, no border — a bare 40 px row on the page
 * background (a full-size tap target), with a small rank chip at the left and a `›` at the right so it reads
 * as something to tap. The three parts sit together in the middle rather than spread to
 * the edges: a row whose chip is at one end and its city at the other makes the eye
 * travel the whole width to read one line. At 360–390 px a long sentence fills the width
 * and the tail is cut with an ellipsis rather than wrapped; a second line would push the
 * board down.
 *
 * Every city with even one view appears, with its number; when nothing has been opened
 * yet the row is not drawn at all, so the search box is never followed by an empty strip.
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

  /*
   * The row on screen came from the server render; the home screen asks /api/trending
   * once and may come back with a fresher count. When it does, the old row fades out
   * under the new one for 180 ms instead of the number changing under the reader's eye.
   * Only opacity moves, both rows are absolutely placed in a fixed-height box, so
   * nothing is laid out again and the board below never shifts (CLS 0).
   */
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

  return (
    <div
      className="relative mt-[10px] h-[40px] min-h-[40px] w-full overflow-hidden"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      aria-label={label}
      role="group"
    >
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
  // every seat has at least one view, so the sentence always carries the number
  const tail = lang === "ko" ? `최근 ${views}명이 확인했어요` : `${views} checked recently`;
  const hasCountry = Boolean(country) && country !== city;
  // only the top seat gets the flame (drawn, not the 🔥 emoji, which some systems print as a box)
  const top = lang === "ko" && item.rank === 1;
  const rankText = lang === "ko" ? `${item.rank}위` : `#${item.rank}`;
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
      className={`absolute inset-0 flex items-center justify-center gap-[6px] no-underline ${className ?? ""}`}
    >
      <span
        className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-[6px] px-[5px] py-[2px] text-[11px] font-extrabold leading-none tracking-[-0.02em] tnum ${
          item.rank <= 3 ? "bg-[#FFF1D9] text-[#A85B00]" : "bg-[#F1F4F9] text-[#5A6678]"
        }`}
      >
        {top ? (
          <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="mr-[2px] shrink-0">
            <path d="M12.6 2.2c.5 3-1.3 4.4-2.6 6-1 1.2-1.8 2.5-1.8 4.1a5.8 5.8 0 0 0 11.6 0c0-2.4-1.2-4.3-2.7-5.7-.3 1.2-.9 2-1.8 2.5.4-2.6-.4-5.2-2.7-6.9z" />
          </svg>
        ) : null}
        {rankText}
      </span>
      <span className="min-w-0 truncate whitespace-nowrap text-[12.5px] font-semibold leading-[1.2] tracking-[-0.02em] text-[#334155]">
        <CountryFlag cc={item.cc} className="mr-[3px] text-[12px]" />
        {hasCountry && lang === "ko" ? <span className="font-semibold text-[#5A6678]">{`${country} `}</span> : null}
        <span className="font-extrabold text-[#0F1728]">{city}</span>
        {hasCountry && lang === "en" ? <span className="font-semibold text-[#5A6678]">{`, ${country}`}</span> : null}
        <span className="font-medium text-[#475569]">{` · ${tail}`}</span>
      </span>
      <svg className="shrink-0 text-[#A3ADBB]" width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M9.5 5.5 16 12l-6.5 6.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </Link>
  );
}
