"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CountryFlag } from "./CountryFlag";
import type { Lang } from "@/lib/types";

/**
 * The line under the search box: the ten destinations readers opened most in the
 * last month, one at a time, rising from below every three seconds. It is a single
 * 38 px row at 390 px, so the sentence has to be the whole width and the tail is
 * cut with an ellipsis rather than wrapped — a second line would push the board down.
 *
 * A number only appears once it is worth reading: a city with fewer than ten views
 * says "요즘 많이 찾는 여행지" instead, and a seat taken from the popular list never
 * pretends to have a count at all.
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

export function TrendingTicker({ lang, items, base, from }: { lang: Lang; items: TickerItem[]; base: string; from: string }) {
  const [slide, setSlide] = useState<{ cur: number; prev: number | null }>({ cur: 0, prev: null });
  const [paused, setPaused] = useState(false);
  const count = items.length;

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

  const label = lang === "ko" ? "최근 한 달 가장 많이 찾은 여행지" : "Most-viewed destinations this month";

  return (
    <div
      className="relative mt-[10px] h-[38px] w-full overflow-hidden rounded-[12px] border border-line bg-white shadow-[0_1px_2px_rgba(15,23,40,.04)]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      aria-label={label}
      role="group"
    >
      {slide.prev !== null && slide.prev !== cur ? (
        <Row key={`out-${slide.prev}`} item={items[slide.prev]} lang={lang} base={base} from={from} className="ticker-out" outgoing />
      ) : null}
      <Row key={`in-${cur}`} item={current} lang={lang} base={base} from={from} className="ticker-in" />
    </div>
  );
}

function Row({
  item,
  lang,
  base,
  from,
  className,
  outgoing,
}: {
  item: TickerItem;
  lang: Lang;
  base: string;
  from: string;
  className?: string;
  outgoing?: boolean;
}) {
  const city = lang === "ko" ? item.ko : item.en;
  const country = lang === "ko" ? item.cKo : item.cEn;
  const views = item.views.toLocaleString(lang === "ko" ? "ko-KR" : "en-US");
  const tail = item.showCount
    ? lang === "ko"
      ? `최근 한 달 ${views}명이 찾아봤어요`
      : `${views} views this month`
    : lang === "ko"
      ? "요즘 많이 찾는 여행지"
      : "Trending destination";

  return (
    <Link
      href={`${base}/city/${item.slug}?from=${from}`}
      tabIndex={outgoing ? -1 : undefined}
      aria-hidden={outgoing ? "true" : undefined}
      className={`absolute inset-0 flex items-center gap-[5px] px-[10px] no-underline ${className ?? ""}`}
    >
      <span
        className={`shrink-0 text-[12px] leading-none tracking-[-0.02em] tnum ${
          item.rank <= 3 ? "font-extrabold text-[#A85B00]" : "font-bold text-[#64748B]"
        }`}
      >
        {lang === "ko" ? `${item.rank}위` : `#${item.rank}`}
      </span>
      <span className="min-w-0 flex-1 truncate whitespace-nowrap text-[12.5px] font-semibold leading-[1.2] tracking-[-0.02em] text-[#334155]">
        <CountryFlag cc={item.cc} className="mr-[3px] align-[-1px] text-[12px]" />
        <span className="font-extrabold text-[#0F1728]">{city}</span>
        {country && country !== city ? <span className="font-semibold text-[#5A6678]">{` · ${country}`}</span> : null}
        <span className="font-medium text-[#475569]">{` · ${tail}`}</span>
      </span>
    </Link>
  );
}
