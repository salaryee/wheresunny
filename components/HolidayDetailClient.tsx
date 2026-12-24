"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getGeo } from "@/lib/geo-client";
import { homeCopy } from "@/lib/home-copy";
import { trackGaEvent } from "@/lib/ga";
import type { HolidayDetailData, HolidayDetailPick } from "@/lib/holiday-detail";
import type { CityIndexEntry } from "@/lib/home-types";
import { placeOf } from "@/lib/labels";
import { tempValue } from "@/lib/origin";
import { reasonHours } from "@/lib/reco";
import type { Lang } from "@/lib/types";
import { CountryFlag } from "./CountryFlag";
import { Sheet } from "./Sheet";
import { ToneMiniIcon } from "./ToneMiniIcon";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { useUnit } from "./UnitProvider";

/**
 * v10 연휴 상세 (2026-12-24) — `/ko/holiday/{key}` · `/holiday/{key}`.
 *
 * One question: "이 연휴 기간에 여행가기 좋은 도시는 어디지?" The page answers with
 * up to 20 places and re-answers the moment either control changes:
 *
 *   · 출발지 — the reader's IP city from /api/geo on entry (KO default 서울 · 대한민국),
 *     and a country → city dropdown in a bottom sheet; changing it refetches the picks
 *     from that departure (`/api/holiday-detail`) and the URL keeps `?from=`.
 *   · 연차 옵션 탭 — every worthwhile way to take the break (`5/1–3 (3일)` ·
 *     `5/1–5 (연차 1일 · 5일)` …); a tap swaps the list for that window.
 *
 * Every row keeps the Toss-flat value rules of the home card: bold rank (1 amber,
 * the rest light grey) · flag · city + country, left sub-line
 * `비행 X.X시간 · 왕복 비중 XX% · XX°`, right `비 X.X일` over a 12 px inline SVG and
 * one weather word. `기준 ⓘ` opens the thin sheet with the three axes.
 */

type Props = {
  lang: Lang;
  data: HolidayDetailData;
  initialLeaveDays: number;
  initialPicks: HolidayDetailPick[];
  initialFrom: string;
  cityIndex: CityIndexEntry[];
};

type ApiRes = { ok: boolean; picks?: HolidayDetailPick[] };

export function HolidayDetailClient({ lang, data, initialLeaveDays, initialPicks, initialFrom, cityIndex }: Props) {
  const ko = lang === "ko";
  const base = ko ? "/ko" : "";
  const { unit } = useUnit();

  const [originSlug, setOriginSlug] = useState(initialFrom);
  const [leaveDays, setLeaveDays] = useState(initialLeaveDays);
  const [picks, setPicks] = useState<HolidayDetailPick[]>(initialPicks);
  const [loading, setLoading] = useState(false);
  const [originOpen, setOriginOpen] = useState(false);
  const [criteriaOpen, setCriteriaOpen] = useState(false);
  const userPicked = useRef(false);
  const reqId = useRef(0);

  const bySlug = useMemo(() => new Map(cityIndex.map((c) => [c.slug, c])), [cityIndex]);
  const origin = bySlug.get(originSlug);
  const originLabel = origin
    ? `${placeOf(origin, lang).name}${placeOf(origin, lang).country ? ` · ${placeOf(origin, lang).country}` : ""}`
    : originSlug;

  const option = data.options.find((o) => o.leaveDays === leaveDays) ?? data.options[0];

  const fetchPicks = useCallback(
    (leave: number, from: string) => {
      const id = ++reqId.current;
      setLoading(true);
      fetch(`/api/holiday-detail?key=${encodeURIComponent(data.key)}&leave=${leave}&from=${encodeURIComponent(from)}&lang=${lang}`)
        .then((r) => (r.ok ? (r.json() as Promise<ApiRes>) : null))
        .then((d) => {
          if (id !== reqId.current) return;
          if (d?.ok && Array.isArray(d.picks)) setPicks(d.picks);
          setLoading(false);
        })
        .catch(() => {
          if (id === reqId.current) setLoading(false);
        });
    },
    [data.key, lang]
  );

  // the reader's IP city from /api/geo (Vercel headers) — only when the URL did not name one
  useEffect(() => {
    let live = true;
    getGeo().then((g) => {
      if (!live || userPicked.current || !g.slug) return;
      if (g.slug === originSlug || !bySlug.has(g.slug)) return;
      setOriginSlug(g.slug);
      fetchPicks(leaveDays, g.slug);
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bySlug]);

  const chooseLeave = (leave: number) => {
    if (leave === leaveDays) return;
    setLeaveDays(leave);
    trackGaEvent("holiday_option_click", { holiday: data.key, leave_days: leave, from: originSlug, lang });
    fetchPicks(leave, originSlug);
  };

  const chooseOrigin = (slug: string) => {
    if (slug === originSlug) {
      setOriginOpen(false);
      return;
    }
    userPicked.current = true;
    setOriginSlug(slug);
    setOriginOpen(false);
    trackGaEvent("origin_change", { holiday: data.key, from: originSlug, to: slug, lang, source: "holiday_detail" });
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("from", slug);
      window.history.replaceState(null, "", url.toString());
    } catch {
      /* private mode */
    }
    fetchPicks(leaveDays, slug);
  };

  const optionPill = (o: HolidayDetailData["options"][number]) =>
    ko
      ? o.leaveDays === 0
        ? `${o.span} (${o.days}일)`
        : `${o.span} (연차 ${o.leaveDays}일 · ${o.days}일)`
      : o.leaveDays === 0
        ? `${o.span} (${o.days}d)`
        : `${o.span} (+${o.leaveDays}d · ${o.days}d)`;

  // v10.5 (2026-12-24): year comes from option.start (_not_ hardcoded), and the header
  // drops the repeated `N일` — the headline right below already carries the day count.
  const optionYear = option ? option.start.slice(0, 4) : "";
  const activeText = option
    ? ko
      ? `${optionYear}년 ${option.span} · ${option.leaveDays === 0 ? "연차 없이" : `연차 ${option.leaveDays}일`}`
      : `${optionYear} ${option.span} · ${option.leaveDays === 0 ? "No PTO" : `+${option.leaveDays}d PTO`}`
    : "";

  const originName = origin ? placeOf(origin, lang).name : originSlug;
  const headline = ko
    ? `${originName} 출발 ${option?.days ?? 0}일, 비 걱정 없는 ${picks.length}곳`
    : `${option?.days ?? 0} days from ${originName}, ${picks.length} sunny picks`;

  return (
    <div className="home-bg min-h-screen">
      <div className="mx-auto w-full max-w-[680px] px-4 pb-8 sm:px-6">
        <SiteHeader lang={lang} wide />

        <div className="mt-[4px]">
          <div className="flex items-center gap-[2px]">
            <Link
              href={base || "/"}
              aria-label={ko ? "뒤로" : "Back"}
              className="-ml-[10px] grid h-[44px] w-[40px] shrink-0 place-items-center text-[#0F1728]"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M14.5 5.5 8 12l6.5 6.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
            <h1 className="m-0 min-w-0 flex-1 truncate text-hero font-extrabold leading-none tracking-[-0.04em] text-[#0F1728] [word-break:keep-all]">
              {data.label}
            </h1>
          </div>

          {/* 1. 한 줄 요약 + 지금 고른 연차 옵션 */}
          <section data-holiday-detail-head className="mt-[8px] border-l-[3px] border-[#F59E0B] pl-[12px]">
            <p
              data-holiday-detail-active
              className="m-0 text-t12 font-extrabold leading-[1.4] text-[#B45309] tnum [word-break:keep-all]"
            >
              {activeText}
            </p>
            <p
              data-holiday-detail-headline
              className="m-0 mt-[4px] text-t22 font-extrabold leading-[1.28] tracking-[-0.03em] text-[#0F1728] [word-break:keep-all] tnum"
            >
              {headline}
            </p>
            <div className="mt-[8px] flex items-center gap-[8px]">
              <button
                type="button"
                data-origin-trigger
                aria-haspopup="dialog"
                aria-expanded={originOpen}
                onClick={() => setOriginOpen(true)}
                className="inline-flex h-[36px] max-w-full items-center gap-[4px] rounded-full border border-[#E2E8F0] bg-white px-[12px] text-[13px] font-bold leading-none text-[#0F1728] transition-colors hover:border-[#CBD5E1] active:bg-[#F2F4F6]"
              >
                <span className="shrink-0 text-t12 font-semibold text-[#64748B]">{ko ? "출발" : "From"}</span>
                <span data-origin-name className="min-w-0 truncate">{originLabel}</span>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0 text-[#64748B]">
                  <path d="M5.5 9.5 12 16l6.5-6.5" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
          </section>

          {/* 2. 연차 옵션 탭 — 0일 / 1일 / 2일 / 3일 (그 클러스터에 있는 만큼).
              v10.5: an option-less holiday (a single way to take the break, e.g. 3·1절) hides
              the pill row — there is nothing to choose, so the page reads straight down. */}
          {data.options.length > 1 ? (
            <section aria-label={ko ? "연차 옵션" : "Leave options"} className="mt-[14px]">
              <div
                role="group"
                aria-label={ko ? "연차 옵션 선택" : "Choose leave days"}
                data-leave-tabs
                className="flex flex-wrap gap-[6px]"
              >
                {data.options.map((o) => {
                  const on = o.leaveDays === leaveDays;
                  return (
                    <button
                      key={o.key}
                      type="button"
                      data-leave-tab={o.leaveDays}
                      aria-pressed={on}
                      onClick={() => chooseLeave(o.leaveDays)}
                      className={`inline-flex h-[36px] shrink-0 items-center whitespace-nowrap rounded-chip border px-[11px] text-t12 leading-none tracking-[-0.01em] transition-colors tnum ${
                        on
                          ? "border-[#FDE68A] bg-[#FFFBEB] font-extrabold text-[#B45309]"
                          : "border-transparent bg-[#F2F4F6] font-bold text-[#475569] hover:text-[#0F1728]"
                      }`}
                    >
                      {optionPill(o)}
                    </button>
                  );
                })}
              </div>
            </section>
          ) : null}

          {/* 3. 추천 순위 — 최대 20곳 */}
          <section aria-labelledby="holiday-detail-picks" className={data.options.length > 1 ? "mt-[16px]" : "mt-[14px]"}>
            <div className="flex items-center justify-between gap-[8px]">
              <h2
                id="holiday-detail-picks"
                data-holiday-pick-count
                className="m-0 min-w-0 text-t18 font-extrabold leading-[1.3] text-[#0F1728] [word-break:keep-all] tnum"
              >
                {ko ? `날씨 좋은 곳 ${picks.length}곳` : `${picks.length} sunny places`}
              </h2>
              <button
                type="button"
                data-holiday-criteria
                aria-haspopup="dialog"
                aria-expanded={criteriaOpen}
                onClick={() => setCriteriaOpen(true)}
                className="inline-flex h-[28px] shrink-0 items-center gap-[3px] rounded-full px-[8px] text-t12 font-bold leading-none text-[#475569] transition-colors hover:bg-[#F2F4F6] hover:text-[#0F1728]"
              >
                <span className="whitespace-nowrap">{ko ? "기준" : "Ranking"}</span>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
                  <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
                  <path d="M12 11v5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  <circle cx="12" cy="7.5" r="1.2" fill="currentColor" />
                </svg>
              </button>
            </div>
            <p
              data-holiday-detail-sub
              className="m-0 mt-[4px] text-[13px] font-semibold leading-[1.45] text-[#64748B] [word-break:keep-all]"
            >
              {ko
                ? "왕복 비행시간 비중을 반영했어요 · 비 N일은 주당(7일) 평균이에요."
                : "Factored in round-trip flight share · Rainy days are weekly (7-day) averages."}
            </p>

            <ol
              aria-label={ko ? "연휴 추천 도시 순위" : "Holiday picks"}
              data-holiday-pick-list
              data-loading={loading ? "true" : "false"}
              className={`m-0 mt-[6px] list-none p-0 transition-opacity ${loading ? "opacity-50" : "opacity-100"}`}
            >
              {picks.map((p, i) => {
                const c = cityIndex[p.idx] ?? bySlug.get(p.slug);
                if (!c) return null;
                const { name, country } = placeOf(c, lang);
                const first = i === 0;
                const toneWord = ko
                  ? { ideal: "아주 맑음", clear: "대체로 맑음", mixed: "맑다 흐렸다", wet: "비 잦음" }[p.tone]
                  : { ideal: "Very sunny", clear: "Mostly sunny", mixed: "Mixed", wet: "Rainy" }[p.tone];
                const href = `${base}/city/${p.slug}?w=${p.week}${originSlug ? `&from=${originSlug}` : ""}`;
                const rainText = ko
                  ? `비 ${p.rain.toFixed(1).replace(/\.0$/, "")}일`
                  : `${p.rain.toFixed(1).replace(/\.0$/, "")}d rain`;
                const sub = ko
                  ? `비행 ${reasonHours(p.hours)}시간 · 왕복 비중 ${p.sharePct}% · 낮 ${tempValue(p.tmax, unit)}°`
                  : `${reasonHours(p.hours)}h flight · ${p.sharePct}% round trip · High ${tempValue(p.tmax, unit)}°`;
                return (
                  <li
                    key={p.slug}
                    data-holiday-pick={p.slug}
                    data-rank={i + 1}
                    data-score={p.score}
                    data-hours={p.hours}
                    data-share={p.sharePct}
                    data-qualified={p.qualified ? "true" : "false"}
                    className="border-b border-[#F2F4F6] last:border-b-0"
                  >
                    <Link
                      href={href}
                      onClick={() =>
                        trackGaEvent("holiday_city_click", {
                          holiday: data.key,
                          option: option?.key,
                          leave_days: leaveDays,
                          days: option?.days,
                          slug: p.slug,
                          rank: i + 1,
                          score: p.score,
                          mode: "holiday_detail",
                          from: originSlug,
                          lang,
                        })
                      }
                      className="block rounded-control px-[2px] py-[9px] no-underline transition-colors hover:bg-[#F7F8FA] active:bg-[#F2F4F6]"
                    >
                      <span className="flex items-center gap-[8px]">
                        <span
                          data-holiday-rank
                          className={`w-[18px] shrink-0 text-center text-t14 leading-none tnum ${
                            first ? "font-extrabold text-[#B45309]" : "font-semibold text-[#94A3B8]"
                          }`}
                        >
                          {i + 1}
                        </span>
                        <CountryFlag cc={c.cc} className="shrink-0 text-t18 leading-none" />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="flex min-w-0 items-baseline gap-[5px]">
                            <span className="truncate text-t14 font-extrabold leading-[1.25] text-[#0F1728]">{name}</span>
                            {country ? (
                              <span className="truncate text-t12 font-semibold leading-[1.2] text-[#64748B]">{country}</span>
                            ) : null}
                          </span>
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-[4px]">
                          <span
                            data-holiday-rain
                            className="whitespace-nowrap text-[15px] font-extrabold leading-none text-[#0F1728] tnum"
                          >
                            {rainText}
                          </span>
                          <span
                            data-holiday-state={p.tone}
                            className="inline-flex items-center gap-[3px] whitespace-nowrap text-t12 font-semibold leading-none text-[#64748B]"
                          >
                            <ToneMiniIcon tone={p.tone} />
                            <span>{toneWord}</span>
                          </span>
                        </span>
                      </span>
                      <span
                        data-holiday-reason
                        className="mt-[5px] block pl-[26px] text-t12 font-semibold leading-[1.3] text-[#475569] tnum"
                      >
                        {sub}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
            {picks.length === 0 && !loading ? (
              <p data-holiday-pick-empty className="m-0 mt-[10px] text-t14 font-semibold text-[#64748B]">
                {ko ? "이 기간에 추천할 곳을 찾지 못했어요. 다른 연차 옵션을 골라 보세요." : "No picks for this window. Try another option."}
              </p>
            ) : null}
          </section>
        </div>
      </div>

      <SiteFooter lang={lang} column="max-w-[680px]" />

      <OriginPickerSheet
        open={originOpen}
        onClose={() => setOriginOpen(false)}
        lang={lang}
        value={originSlug}
        cityIndex={cityIndex}
        onPick={chooseOrigin}
      />

      {/* v10.4: the same 3 axes as the home card — one source (`homeCopy(lang).holidayCriteriaAxes`) */}
      <Sheet open={criteriaOpen} onClose={() => setCriteriaOpen(false)} title={homeCopy(lang).holidayCriteriaTitle}>
        <ul data-holiday-criteria-list className="m-0 list-none p-0 pb-[6px]">
          {homeCopy(lang).holidayCriteriaAxes.map((axis) => (
            <li key={axis.title} className="border-b border-[#F2F4F6] py-[12px] last:border-b-0 [word-break:keep-all]">
              <span className="block text-t14 font-extrabold leading-[1.4] text-[#0F1728]">{axis.title}</span>
              <span className="mt-[2px] block text-t12 font-semibold leading-[1.45] text-[#475569]">{axis.desc}</span>
            </li>
          ))}
        </ul>
      </Sheet>
    </div>
  );
}

/**
 * 출발 국가 → 도시 드롭다운 (bottom sheet). A native country `<select>` on top and the
 * cities of that country as plain list buttons below; a tap recalculates the picks
 * immediately (the parent fetches /api/holiday-detail and updates `?from=`).
 */
function OriginPickerSheet({
  open,
  onClose,
  lang,
  value,
  cityIndex,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  value: string;
  cityIndex: CityIndexEntry[];
  onPick: (slug: string) => void;
}) {
  const ko = lang === "ko";
  const bySlug = useMemo(() => new Map(cityIndex.map((c) => [c.slug, c])), [cityIndex]);
  const countries = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of cityIndex) {
      if (!map.has(c.cc)) map.set(c.cc, c.cKo || c.cEn || c.cc);
    }
    return [...map.entries()].map(([cc, label]) => ({ cc, label })).sort((a, b) => a.label.localeCompare(b.label));
  }, [cityIndex]);

  const [country, setCountry] = useState<string>(() => bySlug.get(value)?.cc ?? "KR");
  useEffect(() => {
    if (open) setCountry(bySlug.get(value)?.cc ?? "KR");
  }, [open, value, bySlug]);

  const cities = useMemo(
    () => cityIndex.filter((c) => c.cc === country).sort((a, b) => placeOf(a, lang).name.localeCompare(placeOf(b, lang).name)),
    [cityIndex, country, lang]
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={ko ? "출발지 변경" : "Change departure"}
      subtitle={ko ? "국가를 고르고 도시를 누르면 바로 다시 계산해요." : "Pick a country, then a city — the list recalculates at once."}
    >
      <div className="sticky top-0 z-10 -mx-5 bg-white px-5 pb-2 pt-1">
        <label className="block">
          <span className="mb-[4px] block text-t12 font-extrabold text-[#475569]">{ko ? "출발 국가" : "Country"}</span>
          <select
            data-origin-country
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="h-[44px] w-full rounded-control border border-[#E2E8F0] bg-white px-[12px] text-t14 font-bold text-[#0F1728] outline-none focus:border-[#0F1728]"
          >
            {countries.map((c) => (
              <option key={c.cc} value={c.cc}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <ul data-origin-city-list className="m-0 list-none p-0">
        {cities.map((c) => {
          const on = c.slug === value;
          const { name, country: cname } = placeOf(c, lang);
          return (
            <li key={c.slug} className="border-b border-[#F2F4F6] last:border-b-0">
              <button
                type="button"
                data-origin-city={c.slug}
                onClick={() => onPick(c.slug)}
                aria-pressed={on}
                className={`flex w-full items-center justify-between gap-[8px] px-[2px] py-[11px] text-left transition-colors ${
                  on ? "bg-[#FFFBEB]" : "hover:bg-[#F7F8FA] active:bg-[#F2F4F6]"
                }`}
              >
                <span className="flex min-w-0 items-center gap-[8px]">
                  <CountryFlag cc={c.cc} className="shrink-0 text-t18 leading-none" />
                  <span className="min-w-0">
                    <span className={`block truncate text-t14 font-extrabold leading-[1.3] ${on ? "text-[#B45309]" : "text-[#0F1728]"}`}>
                      {name}
                    </span>
                    {cname ? <span className="block truncate text-t12 font-semibold leading-[1.3] text-[#64748B]">{cname}</span> : null}
                  </span>
                </span>
                {on ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#B45309" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4.6 12.4l4.6 4.6L19.4 6.8" />
                  </svg>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
