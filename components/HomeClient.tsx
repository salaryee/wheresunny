"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { MONTHS_EN_LONG, MONTHS_KO } from "@/lib/format";
import { tempValue } from "@/lib/origin";
import { BANDS, type Tone } from "@/lib/comfort";
import { getGeo } from "@/lib/geo-client";
import { shortCityName, v3 } from "@/lib/v3";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { CountryFlag } from "./CountryFlag";
import { WeatherGlyph, type GlyphTone } from "./WeatherGlyph";
import { useUnit } from "./UnitProvider";
import { SearchOverlay, type CityMeta, type OutlookMap } from "./SearchOverlay";
import { TrendingTicker, type TickerItem } from "./TrendingTicker";
import { OriginSheet } from "./OriginSheet";
import { readFromParam } from "./visit";
import type { BoardRow, BoardTab, DemandTone } from "@/lib/region-board";
import type { Lang } from "@/lib/types";

/**
 * One question, no settings: where are you going? Everything that used to sit
 * under it (week toggle, "no dates yet", the CTA) is gone — a tap on a chip, a
 * search result or a popular row opens that city's screen directly. A popular row
 * opens the clearest week of the month the board is talking about, not the 52-week
 * overview, so the tap lands on the answer the row just promised.
 */

const DEMAND_CLASS: Record<DemandTone, string> = {
  max: "bg-[#FFF1D6] text-[#7A4700]",
  peak: "bg-[#FFF6E6] text-[#8A5200]",
  normal: "bg-[#F1F4F9] text-[#475569]",
  off: "bg-[#EDF3F9] text-[#35597F]",
  none: "bg-[#F3F5F9] text-[#5A6678]",
};

const TONE_CLASS: Record<Tone | "cold", string> = {
  ideal: "text-[#A86000]",
  clear: "text-[#0C7C58]",
  mixed: "text-[#5A6678]",
  wet: "text-[#3F6C93]",
  cold: "text-[#35597F]",
};

/** the drawn glyph takes the row's own ink colour, so it reads as part of the label */
const ROW_INK: Record<Tone | "cold", string> = {
  ideal: "text-[#3D1F00]",
  clear: "text-[#5A3200]",
  mixed: "text-[#2F4A63]",
  wet: "text-[#0E2C42]",
  cold: "text-[#1B4A63]",
};

/** the month's rain in the row's own words: "비 거의 없음" · "주당 비 3일" · "주당 70mm" */
function rainSay(rain: number, mm: number, lang: Lang): string {
  if (rain < 0.35) return lang === "ko" ? "비 거의 없음" : "barely any rain";
  if (rain >= 6.5) return lang === "ko" ? "거의 매일 비" : "rain almost daily";
  // a month graded 🌧️ because of how much falls, not how often: name the amount,
  // otherwise the row reads "비 잦음 · 주당 비 2일" and contradicts itself
  if (rain < 3 && mm >= 36) return lang === "ko" ? `주당 ${Math.round(mm)}mm` : `${Math.round(mm)} mm`;
  const n = Math.round(rain);
  // "wet days" rather than "rainy days": the row has to hold a rank, a city, a country
  // and this line at 360 px without pushing anything out. "per week" lives in the
  // section subtitle so the row keeps its width.
  return lang === "ko" ? `주당 비 ${n}일` : `~${n} wet ${n === 1 ? "day" : "days"}`;
}

/**
 * The ticker's rows arrive from the server render; when that render had nothing to
 * say (a prerendered page can be built while the table is unreachable, and nothing on
 * it is re-run per reader), the same list is asked for once from /api/trending — the
 * JSON endpoint the CDN holds for five minutes — and drawn as soon as it lands.
 *
 * The names come from the city index this page already carries, so the fallback row is
 * worded exactly like the rendered one: short English name, country, flag.
 */
type TrendingSeed = {
  slug: string;
  rank: number;
  views: number;
  showCount: boolean;
  ko?: string;
  en?: string;
  countryKo?: string;
  countryEn?: string;
  cc?: string;
};

/** one row of `/api/trending` — the endpoint answers with names already resolved */
type TrendingApi = { ok: boolean; items?: TrendingSeed[] };

function toTickerItems(rows: TrendingSeed[], bySlug: Map<string, CityMeta>): TickerItem[] {
  return rows.flatMap((t) => {
    const c = bySlug.get(t.slug);
    const ko = c?.ko ?? t.ko ?? "";
    const enFull = c?.en ?? t.en ?? "";
    if (!ko && !enFull) return [];
    const cKo = c?.cKo ?? t.countryKo ?? "";
    const cEn = c?.cEn ?? t.countryEn ?? "";
    return [
      {
        slug: t.slug,
        rank: t.rank,
        views: t.views,
        showCount: t.showCount,
        ko,
        en: shortCityName(enFull, cEn, "en"),
        cKo,
        cEn,
        cc: c?.cc ?? t.cc ?? "",
      },
    ];
  });
}

export function HomeClient({
  lang,
  month,
  cityIndex,
  board,
  outlooks,
  trending,
  initialFrom,
}: {
  lang: Lang;
  /** next month in Korea, 0–11 */
  month: number;
  cityIndex: CityMeta[];
  board: BoardTab[];
  outlooks: OutlookMap;
  /** the ten cities opened most in the last 30 days, each with its real count */
  trending: { slug: string; rank: number; views: number; showCount: boolean }[];
  initialFrom: string;
}) {
  const s = v3(lang);
  const router = useRouter();
  const { unit } = useUnit();
  const [originSheet, setOriginSheet] = useState(false);
  const [search, setSearch] = useState(false);
  const [from, setFrom] = useState(initialFrom);
  /** a tap on the origin chip already answered where this reader starts — geo must not undo it */
  const picked = useRef(false);
  const [tabId, setTabId] = useState(board[0]?.id ?? "popular");

  const bySlug = useMemo(() => new Map(cityIndex.map((c) => [c.slug, c])), [cityIndex]);
  const originName = bySlug.get(from) ? (lang === "ko" ? bySlug.get(from)!.ko : bySlug.get(from)!.en) : from;
  const base = lang === "ko" ? "/ko" : "";
  const monthName = lang === "ko" ? MONTHS_KO[month] : MONTHS_EN_LONG[month];
  const tab = board.find((t) => t.id === tabId) ?? board[0];

  const renderedTicker = useMemo(() => toTickerItems(trending, bySlug), [trending, bySlug]);
  const [lateTicker, setLateTicker] = useState<TickerItem[]>([]);

  useEffect(() => {
    if (trending.length > 0) return;
    let live = true;
    fetch("/api/trending")
      .then((r) => (r.ok ? (r.json() as Promise<TrendingApi>) : null))
      .then((d) => {
        if (!live || !d?.items?.length) return;
        setLateTicker(toTickerItems(d.items, bySlug));
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [trending.length, bySlug]);

  const tickerItems = renderedTicker.length > 0 ? renderedTicker : lateTicker;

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

  /** a pick lasts for this tab's journey only: it rides in the links (?from=), never in storage */
  const chooseOrigin = (slug: string) => {
    picked.current = true;
    setFrom(slug);
  };

  /** the clearest week of the month on the board, not the 52-week overview */
  const rowHref = (r: BoardRow) => `${base}/city/${r.slug}?w=${r.week}&from=${from}`;

  const row = (r: BoardRow, rank: number) => {
    const c = bySlug.get(r.slug);
    if (!c) return null;
    const band = r.tone === "cold" ? { label: s.coldSay } : { label: lang === "ko" ? BANDS[r.tone].ko : BANDS[r.tone].en };
    const tone = r.tone as GlyphTone;
    const country = lang === "ko" ? c.cKo : c.cEn;
    const cityName = shortCityName(lang === "ko" ? c.ko : c.en, country, lang);
    return (
      <Link
        key={r.slug}
        href={rowHref(r)}
        className="flex items-center gap-[8px] py-[11px] no-underline [&+&]:border-t [&+&]:border-line-soft"
      >
        {/* ranks 1–3 carry the warm ink, 4–10 stay quiet grey — contrast ≥4.5:1 on white for both */}
        <span
          className={`w-[18px] shrink-0 text-right text-[13px] leading-none tracking-[-0.02em] tnum ${
            rank <= 3 ? "font-extrabold text-[#A85B00]" : "font-bold text-[#64748B]"
          }`}
        >
          {rank}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16.5px] font-extrabold leading-[1.2] tracking-[-0.035em] text-[#0F1728]">
            {cityName}
          </span>
          <span className="mt-[4px] flex min-w-0 items-center gap-[4px]">
            <span
              className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-[6px] px-[3px] py-[2px] text-[12px] font-bold leading-[1.3] tracking-[-0.01em] ${
                DEMAND_CLASS[r.badge.tone]
              }`}
            >
              {lang === "ko" ? r.badge.ko : r.badge.en}
            </span>
            {/* The flag rides inside the country text so the line costs one glyph, not a
                column: at 360 px "🇵🇭 Philippines" is what has to fit. It stays even when
                the country name is hidden (Guam, Singapore), because the city name above
                already says the country and the flag just marks it. */}
            {country && country !== cityName ? (
              <span className="min-w-0 truncate text-[12px] font-medium leading-[1.3] tracking-[-0.02em] text-[#475569]">
                <CountryFlag cc={c.cc} className="mr-[3px] align-[-1px] text-[12px]" />
                {country}
              </span>
            ) : (
              <CountryFlag cc={c.cc} className="shrink-0 text-[12px] leading-none" />
            )}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span
            className={`block whitespace-nowrap text-[13px] font-extrabold leading-[1.2] tracking-[-0.02em] ${
              TONE_CLASS[r.tone]
            }`}
          >
            <span className={`mr-[3px] inline-flex translate-y-[2px] items-center ${ROW_INK[r.tone]}`}>
              <WeatherGlyph tone={tone} size={18} />
            </span>
            {band.label}
          </span>
          <span className="mt-[4px] block whitespace-nowrap text-[12px] font-semibold leading-[1.2] text-[#475569] tnum">
            {rainSay(r.rain, r.mm, lang)} · {tempValue(r.hi, unit)}°
          </span>
        </span>
        <svg className="shrink-0 text-[#8A97A8]" width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M9.5 5.5 16 12l-6.5 6.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </Link>
    );
  };

  return (
    <div className="page-bg min-h-screen">
      <div className="mx-auto w-full max-w-screen px-5 pb-[30px]">
        <SiteHeader lang={lang} />

        <section className="pt-1">
          <button
            type="button"
            onClick={() => setOriginSheet(true)}
            className="inline-flex h-[36px] items-center gap-[5px] rounded-full border border-line bg-white pl-[11px] pr-[13px] text-[14px] font-bold text-[#334155] shadow-[0_1px_2px_rgba(15,23,40,.04)]"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M12 21s6.5-5.7 6.5-10.4A6.5 6.5 0 0 0 5.5 10.6C5.5 15.3 12 21 12 21Z"
                stroke="#5A6678"
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="10.4" r="2.3" stroke="#5A6678" strokeWidth="1.9" />
            </svg>
            {s.originChip(originName)}
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M5.5 9.5 12 16l6.5-6.5" stroke="#5A6678" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          <h1 className="mb-0 mt-4 text-[27px] font-extrabold leading-[1.18] tracking-[-0.045em] [word-break:keep-all]">{s.q}</h1>
          <p className="mb-0 mt-[7px] text-[14px] font-semibold leading-[1.45] tracking-[-0.015em] text-[#475569] [word-break:keep-all]">
            {s.tagline}
          </p>

          <button
            type="button"
            onClick={() => setSearch(true)}
            className="mt-[15px] flex h-[52px] w-full items-center gap-[9px] rounded-[15px] border border-line bg-white px-[15px] text-left shadow-[0_1px_2px_rgba(15,23,40,.04)]"
          >
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="10.8" cy="10.8" r="6.4" stroke="#64748B" strokeWidth="2" />
              <path d="M15.6 15.6 20 20" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span className="truncate text-[15px] font-medium tracking-[-0.015em] text-[#475569]">{s.search}</span>
          </button>

          {/* the ten cities readers opened most last month; a tap opens that city */}
          <TrendingTicker lang={lang} items={tickerItems} base={base} from={from} />
        </section>

        {/* the whole year lives on the city screen; here is the month people are booking */}
        <section className="mt-[30px]">
          <h2 className="m-0 text-[19px] font-extrabold leading-[1.3] tracking-[-0.038em] [word-break:keep-all] [text-wrap:balance]">
            {s.popularTitle(monthName)}
          </h2>
          <p className="mb-0 mt-[5px] text-[13.5px] font-semibold leading-[1.45] tracking-[-0.015em] text-[#475569] [word-break:keep-all]">
            {s.popularSub}
          </p>

          {/* five equal tabs: at 360 px “Oceania” ends before the edge, so nothing is clipped */}
          <div className="mt-[13px] flex w-full items-center gap-[3px]">
            {board.map((t) => {
              const on = t.id === tab.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTabId(t.id)}
                  aria-pressed={on}
                  className={`flex h-[34px] min-w-0 flex-1 items-center justify-center truncate rounded-full border px-[2px] text-[12.5px] font-bold leading-none tracking-[-0.03em] ${
                    on
                      ? "border-[#0F1728] bg-[#0F1728] text-white shadow-[0_2px_6px_rgba(15,23,40,.18)]"
                      : "border-line bg-white text-[#334155]"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="mt-[12px] rounded-[20px] border border-line bg-white px-[9px] pb-[10px] pt-[2px] shadow-[0_1px_2px_rgba(15,23,40,.04)]">
            {tab.rows.map((r, i) => row(r, i + 1))}
            <p className="m-0 mt-[2px] border-t border-line-soft pb-[2px] pt-[10px] text-[12px] font-semibold leading-[1.4] tracking-[-0.01em] text-[#5A6678]">
              {s.popularHint}
            </p>
          </div>

          <Link
            href={`${base}/destinations`}
            className="mt-3 flex h-[48px] w-full items-center justify-center rounded-[14px] border border-line bg-white text-[14px] font-bold tracking-[-0.02em] text-[#334155] no-underline"
          >
            {s.allPlaces(cityIndex.length)}
          </Link>
        </section>

        <SiteFooter lang={lang} className="mt-[26px]" />
      </div>

      <OriginSheet open={originSheet} onClose={() => setOriginSheet(false)} lang={lang} value={from} onPick={chooseOrigin} />

      <SearchOverlay
        open={search}
        onClose={() => setSearch(false)}
        lang={lang}
        cityIndex={cityIndex}
        outlooks={outlooks}
        onPick={(slug) => router.push(`${base}/city/${slug}?from=${from}`)}
      />
    </div>
  );
}
