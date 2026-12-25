"use client";

import { useMemo, useState } from "react";
import { toUnit } from "@/lib/format";
import { gradeOf } from "@/lib/comfort";
import { placeOf } from "@/lib/labels";
import { monthRanking, weekRanking, weekRangeCompact, type MonthRankRow } from "@/lib/month-rank";
import { cityInsights } from "@/lib/city-insights";
import type { City, Lang, Unit } from "@/lib/types";
import { ToneMiniIcon } from "./ToneMiniIcon";
import { InsightNote } from "./InsightNote";

/**
 * v10.1 (2026-12-24) 도시 상세 상단 — 토스식 정보 위계로 다시 쓴 세 조각.
 *
 *   · CityGuideSummary — 지금 화면의 한 줄 답 + 근거(`비 X일 · 낮 XX° · 등급`) + 순위.
 *       v10.2 (2026-12-24) 가치 중심 문구:
 *       모드 A (목적지+월): 아주 맑음/대체로 맑음 `도쿄 2월, 비 걱정 없이 다녀오기 좋아요`
 *                          맑다 흐렸다 `… , 대체로 무난하게 다녀올 수 있어요`
 *                          비 잦음/우기 `… , 비가 잦아 다른 곳을 추천해요`
 *       모드 B (목적지만):  `도쿄는 1월에 가야 가장 맑아요`
 *   · CityMonthRanking — 1~12월 여행하기 좋은 달 순위. 한 줄을 누르면 그 달로 즉시 전환.
 *       v10.3 (2026-12-25) 제목 행 아래 12개월 미니 세로 막대(`data-rain-minibar`).
 *       절대 스케일 `max = 7일/주` 고정 — 도시를 바꿔도 같은 높이가 같은 비의 양이라는 뜻이고,
 *       달력순 1→12월 고정(순위순/월순 토글과 무관).
 *       막대 영역 안 `1.5일/주` 위치에 가로 점선 참고선 1줄(라벨 없음, 막대 뒤).
 *       막대 하나(컬럼 전체)가 `<button>` 하나라 탭하면 그 달로 전환된다.
 *       v10.4 (2026-12-25) 미니 막대 v2 — 색은 '비의 양'만 뜻하고 선택과는 분리한다:
 *       · 막대 위 한 줄 마이크로 라벨(`data-rain-minibar-meta`) — 좌측 캡션, 우측 1.5일 점선 범례.
 *       · 막대 색 = 비 양 고정. 주 1.5일 이하 `#FCD34D`(연한 앰버) · 1.5일 초과 `#CBD5E1`(쿨 슬레이트).
 *         클릭·선택 여부와 무관하게 바뀌지 않는다(호버로도 바뀌지 않음).
 *       · 선택 달은 막대 색이 아니라 하단 월 숫자 `#191F28` extrabold + 2px 밑줄(`data-rain-sel-line`)로
 *         표시한다. 비선택 숫자는 semibold `#64748B`, 밑줄 자리는 투명하게 남겨 세로 정렬을 유지한다.
 *   · CityWeekRanking — 고른 달의 주차 순위. 한 줄을 누르면 아래 주간 상세가 그 주로 바뀐다.
 *
 * 화면 순서는 진입 질문에 따라 CityClient가 조립한다:
 *   모드 A 요약 → 주차 순위 → 주간 상세 → (± 대안 도시) → 1~2주 이동 → 달 순위
 *   모드 B 요약 → 달 순위 → 주차 순위 → 주간 상세 → (± 대안 도시) → 1~2주 이동
 *
 * 숫자는 모두 도시가 이미 갖고 있는 52주 셀의 월 평균(`lib/month-rank.ts`)이라
 * 다른 화면과 어긋나지 않는다. 반복 단어를 줄이려고 주차 순위 행의 달 이름은 덜어냈다
 * (제목이 `2월 주차 순위`를 말한다).
 */

type BaseProps = {
  city: City;
  lang: Lang;
  unit: Unit;
  /** 0–11 — 지금 화면이 고른 달 */
  month: number;
};

const KO_MONTHS = ["1월", "2월", "3월", "4월", "5월", "6월", "7월", "8월", "9월", "10월", "11월", "12월"];
const EN_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function monthLabel(m: number, lang: Lang): string {
  return lang === "ko" ? KO_MONTHS[m] : EN_MONTHS[m];
}

/** the one-line verdict of a month — v10.2 value-first sentences, by the month's grade */
function verdictLine(cityName: string, row: MonthRankRow, lang: Lang): string {
  const head = lang === "ko" ? `${cityName} ${monthLabel(row.m, lang)}` : `${cityName} in ${monthLabel(row.m, lang)}`;
  if (lang === "ko") {
    if (row.tone === "wet") return `${head}, 비가 잦아 다른 곳을 추천해요`;
    if (row.tone === "mixed") return `${head}, 대체로 무난하게 다녀올 수 있어요`;
    return `${head}, 비 걱정 없이 다녀오기 좋아요`;
  }
  if (row.tone === "wet") return `${head}: often rainy, try somewhere else`;
  if (row.tone === "mixed") return `${head}: mostly an easy trip`;
  return `${head}: go without rain worries`;
}

function yearLine(cityName: string, best: MonthRankRow, lang: Lang): string {
  return lang === "ko"
    ? `${cityName}는 ${monthLabel(best.m, lang)}에 가야 가장 맑아요`
    : `${cityName} is clearest in ${monthLabel(best.m, lang)}`;
}

function rainText(rain: number, lang: Lang): string {
  const n = rain.toFixed(1).replace(/\.0$/, "");
  return lang === "ko" ? `비 ${n}일` : `${n}d rain`;
}

/** the summary's weekly figure — `비 0.5일/주` · `0.5d/wk` — so the per-week unit is explicit */
function rainWeekText(rain: number, lang: Lang): string {
  const n = rain.toFixed(1).replace(/\.0$/, "");
  return lang === "ko" ? `비 ${n}일/주` : `${n}d/wk`;
}

/** v10.3 rain minibar — absolute scale: 7 rainy days/week fills the bar, every city on the same ruler */
const RAIN_BAR_MAX = 7;
/** v10.3.1 참고선 — 1.5일/주(비 적음 참고선) 위치. 보장선이 아니라 가이드라 순수 점선만 둔다 */
const RAIN_LOW_GUIDE_DAYS = 1.5;
const RAIN_LOW_GUIDE_PCT = (RAIN_LOW_GUIDE_DAYS / RAIN_BAR_MAX) * 100;

/** compact grade word for a ranking row — EN long labels (`Mostly clear`) clip at 360px */
function gradeWord(tone: MonthRankRow["tone"], lang: Lang, full: string): string {
  if (lang === "ko") return full;
  return tone === "ideal" ? "Ideal" : tone === "clear" ? "Clear" : tone === "mixed" ? "Mixed" : "Rainy";
}

/* ------------------------------------------------------------------ 1. summary */

export function CityGuideSummary({
  city,
  lang,
  unit,
  month,
  mode,
}: BaseProps & {
  /** "month" = 목적지+월 진입(모드 A) · "year" = 목적지만 진입(모드 B) */
  mode: "month" | "year";
}) {
  const ko = lang === "ko";
  const name = placeOf(city, lang).name;
  const ranking = useMemo(() => monthRanking(city), [city]);
  const best = ranking[0];
  const current = ranking.find((r) => r.m === month) ?? best;
  const band = gradeOf(current.rain, current.mm, current.tmax);
  const facts = `${rainWeekText(current.rain, lang)} · ${ko ? "낮" : "High"} ${toUnit(current.tmax, unit)}° · ${ko ? band.ko : band.en}`;

  return (
    <section
      aria-label={ko ? "여행하기 좋은 달과 주" : "Best months and weeks"}
      data-city-guide
      data-city-mode={mode}
      data-guide-month={current.m + 1}
      data-guide-best={best.m + 1}
      data-guide-rank={current.rank}
    >
      <p
        data-city-guide-summary
        className="m-0 text-t22 font-extrabold leading-[1.28] tracking-[-0.03em] text-[#0F1728] [word-break:keep-all]"
      >
        {mode === "year" ? yearLine(name, best, lang) : verdictLine(name, current, lang)}
      </p>
      <p
        data-city-guide-facts
        className="m-0 mt-[5px] flex flex-wrap items-center gap-x-[6px] gap-y-[2px] text-t14 font-bold leading-[1.35] text-[#475569] tnum"
      >
        <span>{facts}</span>
        <span data-guide-tone={band.tone} className="inline-flex items-center gap-[3px]">
          <ToneMiniIcon tone={band.tone} />
        </span>
      </p>
      <p
        data-city-guide-rankline
        className="m-0 mt-[6px] text-t12 font-semibold leading-[1.4] text-[#64748B] [word-break:keep-all] tnum"
      >
        {mode === "year" ? (
          <b className="font-extrabold text-[#B45309]">{ko ? "연중 가장 맑은 달 1위" : "#1 clearest month"}</b>
        ) : (
          <b className="font-extrabold text-[#B45309]">{ko ? `12개월 중 ${current.rank}위` : `#${current.rank} of 12`}</b>
        )}
      </p>
    </section>
  );
}

/* ------------------------------------------------------------ 2. 12-month ranking */

export function CityMonthRanking({
  city,
  lang,
  unit,
  month,
  onPickMonth,
  className = "mt-[16px]",
}: BaseProps & {
  onPickMonth: (m: number, week: number) => void;
  className?: string;
}) {
  const ko = lang === "ko";
  const ranking = useMemo(() => monthRanking(city), [city]);
  const current = ranking.find((r) => r.m === month) ?? ranking[0];
  /* [순위순] default (clearest month first) · [월순] January → December */
  const [order, setOrder] = useState<"rank" | "month">("rank");
  const rows = order === "month" ? [...ranking].sort((a, b) => a.m - b.m) : ranking;
  /* v10.3 rain minibar — always January → December, absolute scale (7 rainy days/week = full bar) */
  const calendar = [...ranking].sort((a, b) => a.m - b.m);
  const barH = (rain: number) => Math.min(100, Math.max(0, (rain / RAIN_BAR_MAX) * 100));

  return (
    <div data-month-rank-block className={className}>
      <div className="flex items-center justify-between gap-[8px]">
        <h2 className="m-0 min-w-0 text-t18 font-extrabold leading-[1.3] text-[#0F1728] [word-break:keep-all]">
          {ko ? "언제 가면 가장 맑을까요?" : "When is it clearest?"}
        </h2>
        <div
          role="group"
          aria-label={ko ? "월별 정렬" : "Sort months"}
          data-month-rank-sort={order}
          className="inline-flex shrink-0 items-center gap-[2px] rounded-chip border border-[#E5E8EB] bg-[#F2F4F6] p-[2px]"
        >
          {(["rank", "month"] as const).map((key) => {
            const on = order === key;
            return (
              <button
                key={key}
                type="button"
                data-month-sort-tab={key}
                aria-pressed={on}
                onClick={() => setOrder(key)}
                className={`inline-flex h-[26px] items-center rounded-[8px] px-[8px] text-t12 leading-none transition-colors ${
                  on ? "bg-white font-extrabold text-[#0F1728] shadow-[0_1px_1px_rgba(15,23,40,.06)]" : "font-bold text-[#64748B]"
                }`}
              >
                {key === "rank" ? (ko ? "순위순" : "Rank") : ko ? "월순" : "Month"}
              </button>
            );
          })}
        </div>
      </div>
      {/* v10.4 마이크로 라벨 — 무엇을 보는 그래프인지 + 점선의 뜻(주 1.5일 이하 = 비 적음) */}
      <div
        data-rain-minibar-meta
        className="mt-[8px] flex items-center justify-between gap-[8px]"
      >
        <span
          data-rain-minibar-caption
          className="whitespace-nowrap text-[11px] font-medium leading-none text-[#64748B]"
        >
          {ko ? "주당 비 오는 날 · 낮을수록 맑음" : "Rainy days/wk · Lower is clearer"}
        </span>
        <span
          data-rain-minibar-legend
          className="flex shrink-0 items-center gap-[4px] whitespace-nowrap text-[11px] leading-none text-[#64748B]"
        >
          <span aria-hidden="true" className="inline-block w-[12px] shrink-0 border-t border-dashed border-[#94A3B8]" />
          {ko ? "비 적음 1.5일" : "Low 1.5d"}
        </span>
      </div>
      <div
        role="group"
        aria-label={
          ko
            ? "1~12월 주당 비 오는 날 막대 그래프 · 연한 앰버=주 1.5일 이하 비 적음, 슬레이트=1.5일 초과 · 비 적음 참고선: 주 1.5일"
            : "Rainy days per week by month · light amber = 1.5d/wk or less, slate = more · low-rain guide: 1.5d/wk"
        }
        data-rain-minibar
        className="mt-[4px] flex items-stretch"
      >
        {calendar.map((r) => {
          const on = r.m === current.m;
          /* v10.4 막대 색 = 비의 양 고정(선택과 무관) — 1.5일/주 이하면 연한 앰버, 넘으면 쿨 슬레이트 */
          const lowRain = r.rain <= RAIN_LOW_GUIDE_DAYS;
          const label = `${monthLabel(r.m, lang)} · ${rainWeekText(r.rain, lang)}`;
          return (
            <button
              key={r.m}
              type="button"
              data-rain-bar={r.m + 1}
              data-rain-val={r.rain}
              data-rain-on={on ? "1" : "0"}
              data-rain-low={lowRain ? "1" : "0"}
              aria-pressed={on}
              aria-label={label}
              title={label}
              onClick={() => onPickMonth(r.m, r.week)}
              className="flex h-[60px] min-w-0 flex-1 flex-col items-stretch pt-[2px]"
            >
              <span className="relative flex h-[36px] w-full shrink-0 items-end justify-center border-b border-[#E5E8EB]">
                {/* 1.5일/주 참고선 — 막대 뒤(z-0) 1px 점선, 라벨 없음 */}
                <span
                  aria-hidden="true"
                  data-rain-guide
                  className="pointer-events-none absolute inset-x-0 z-0 border-t border-dashed border-[#CBD5E1]"
                  style={{ bottom: `${RAIN_LOW_GUIDE_PCT}%` }}
                />
                <span
                  data-rain-bar-fill
                  className={`relative z-[1] block w-[56%] max-w-[14px] rounded-[4px] ${
                    lowRain ? "bg-[#FCD34D]" : "bg-[#CBD5E1]"
                  }`}
                  style={{ height: `${barH(r.rain)}%`, minHeight: 3 }}
                />
              </span>
              <span
                data-rain-month
                className={`mt-[4px] block h-[14px] shrink-0 text-center text-t12 leading-[14px] tnum ${
                  on ? "font-extrabold text-[#191F28]" : "font-semibold text-[#64748B]"
                }`}
              >
                {r.m + 1}
              </span>
              {/* 선택 표시 — 숫자 아래 2px 밑줄. 비선택도 같은 자리를 투명하게 차지해 세로 정렬 유지 */}
              <span
                aria-hidden="true"
                data-rain-sel-line={on ? "1" : "0"}
                className={`mx-auto mt-[2px] block h-[2px] w-[10px] shrink-0 rounded-full ${
                  on ? "bg-[#191F28]" : "bg-transparent"
                }`}
              />
            </button>
          );
        })}
      </div>
      {/* '실질 판단 근거' — 1~12월 미니 막대 바로 아래, 조건이 맞을 때만 1~2문장 */}
      <InsightNote lines={cityInsights(city, lang)} lang={lang} scope="city" className="mt-[10px]" />
      <ol
        aria-label={ko ? "12개월 순위" : "12-month ranking"}
        data-month-rank
        data-month-rank-order={order}
        className="m-0 mt-[4px] list-none p-0"
      >
        {rows.map((r) => {
          const on = r.m === current.m;
          const rb = gradeOf(r.rain, r.mm, r.tmax);
          return (
            <li key={r.m} data-month-rank-item={r.m + 1} data-rank={r.rank} className="border-b border-[#F2F4F6] last:border-b-0">
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onPickMonth(r.m, r.week)}
                className={`flex w-full items-center gap-[8px] rounded-control px-[6px] py-[8px] text-left transition-colors ${
                  on ? "bg-[#FFFBEB]" : "hover:bg-[#F7F8FA] active:bg-[#F2F4F6]"
                }`}
              >
                <span
                  data-month-rank-no
                  className={`w-[18px] shrink-0 text-center text-t14 leading-none tnum ${
                    r.rank === 1 ? "font-extrabold text-[#B45309]" : "font-semibold text-[#94A3B8]"
                  }`}
                >
                  {r.rank}
                </span>
                <b
                  className={`w-[34px] shrink-0 text-t14 font-extrabold leading-none ${
                    on ? "text-[#B45309]" : "text-[#0F1728]"
                  }`}
                >
                  {monthLabel(r.m, lang)}
                </b>
                <span className="flex min-w-0 flex-1 items-center gap-[3px] text-t12 font-semibold leading-[1.25] text-[#475569]">
                  <ToneMiniIcon tone={rb.tone} />
                  <span className="truncate">{gradeWord(rb.tone, lang, ko ? rb.ko : rb.en)}</span>
                </span>
                <span className="shrink-0 whitespace-nowrap text-t12 font-bold leading-none text-[#334155] tnum">
                  {rainText(r.rain, lang)} · {ko ? "낮" : "High"} {toUnit(r.tmax, unit)}°
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ----------------------------------------------------------------- 3. week ranking */

export function CityWeekRanking({
  city,
  lang,
  unit,
  month,
  week,
  onPickWeek,
  className = "mt-[16px]",
}: BaseProps & {
  /** 지금 고른 주 (1–52) — 주차 순위에서 강조 */
  week: number;
  onPickWeek: (w: number) => void;
  className?: string;
}) {
  const ko = lang === "ko";
  const ranking = useMemo(() => monthRanking(city), [city]);
  const current = ranking.find((r) => r.m === month) ?? ranking[0];
  const weeks = useMemo(() => weekRanking(city, current.m), [city, current.m]);

  return (
    <div data-week-rank-block className={className}>
      <div className="flex items-baseline justify-between gap-[8px]">
        <h2
          data-week-rank-title
          className="m-0 text-t18 font-extrabold leading-[1.3] text-[#0F1728] [word-break:keep-all]"
        >
          {ko ? `${monthLabel(current.m, lang)}엔 이 주가 가장 맑아요` : `Clearest week in ${monthLabel(current.m, lang)}`}
        </h2>
        <span className="shrink-0 whitespace-nowrap text-t12 font-semibold leading-none text-[#64748B]">
          {ko ? "일정 잡기 좋은 주부터" : "Clearest week first"}
        </span>
      </div>
      <ol aria-label={ko ? "이 달의 주차 순위" : "Week ranking in this month"} data-week-rank className="m-0 mt-[4px] list-none p-0">
        {weeks.map((r) => {
          const on = r.w === week;
          const rb = gradeOf(r.rain, r.mm, r.tmax);
          return (
            <li key={r.w} data-week-rank-item={r.w} data-rank={r.rank} className="border-b border-[#F2F4F6] last:border-b-0">
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onPickWeek(r.w)}
                className={`flex w-full items-center gap-[7px] rounded-control px-[6px] py-[10px] text-left transition-colors ${
                  on ? "bg-[#F2F4F6]" : "hover:bg-[#F7F8FA] active:bg-[#F2F4F6]"
                }`}
              >
                <span
                  className={`w-[16px] shrink-0 text-center text-t14 leading-none tnum ${
                    r.rank === 1 ? "font-extrabold text-[#B45309]" : "font-semibold text-[#94A3B8]"
                  }`}
                >
                  {r.rank}
                </span>
                <b className="w-[24px] shrink-0 whitespace-nowrap text-t14 font-extrabold leading-none text-[#0F1728]">
                  {ko ? `${r.k}주` : `W${r.k}`}
                </b>
                <span className="shrink-0 whitespace-nowrap text-t12 font-semibold leading-none text-[#64748B] tnum">
                  {weekRangeCompact(r.w, lang)}
                </span>
                <span className="flex min-w-0 flex-1 items-center gap-[3px] text-t12 font-semibold leading-none text-[#64748B]">
                  <ToneMiniIcon tone={rb.tone} />
                  <span className="truncate">{gradeWord(rb.tone, lang, ko ? rb.ko : rb.en)}</span>
                </span>
                <span className="shrink-0 whitespace-nowrap text-t12 font-bold leading-none text-[#334155] tnum">
                  {rainText(r.rain, lang)} · {ko ? "낮" : "High"} {toUnit(r.tmax, unit)}°
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
