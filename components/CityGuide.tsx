"use client";

import { useMemo } from "react";
import { toUnit } from "@/lib/format";
import { gradeOf } from "@/lib/comfort";
import { placeOf } from "@/lib/labels";
import { monthRanking, weekRanking, weekRangeCompact, type MonthRankRow } from "@/lib/month-rank";
import type { City, Lang, Unit } from "@/lib/types";
import { ToneMiniIcon } from "./ToneMiniIcon";

/**
 * v10.1 (2026-12-24) 도시 상세 상단 — 토스식 정보 위계로 다시 쓴 세 조각.
 *
 *   · CityGuideSummary — 지금 화면의 한 줄 답 + 근거(`비 X일 · 낮 XX° · 등급`) + 순위.
 *       모드 A (목적지+월): `도쿄 2월, 여행하기 딱 좋아요` · `12개월 중 3위`
 *       모드 B (목적지만):  `도쿄는 1월이 가장 좋아요` · `가장 좋은 달 1위`
 *   · CityMonthRanking — 1~12월 여행하기 좋은 달 순위. 한 줄을 누르면 그 달로 즉시 전환.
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

/** the one-line verdict of a month */
function verdictLine(cityName: string, row: MonthRankRow, lang: Lang): string {
  if (lang === "ko") {
    if (row.tmax < 5) return `${cityName} ${monthLabel(row.m, lang)}, 추운 달이에요`;
    if (row.tone === "ideal") return `${cityName} ${monthLabel(row.m, lang)}, 여행하기 딱 좋아요`;
    if (row.tone === "clear") return `${cityName} ${monthLabel(row.m, lang)}, 여행하기 좋아요`;
    if (row.tone === "wet") return `${cityName} ${monthLabel(row.m, lang)}, 비가 잦아요`;
    return `${cityName} ${monthLabel(row.m, lang)}, 무난해요`;
  }
  if (row.tmax < 5) return `${cityName} in ${monthLabel(row.m, lang)} is cold`;
  if (row.tone === "ideal") return `${cityName} in ${monthLabel(row.m, lang)} is ideal`;
  if (row.tone === "clear") return `${cityName} in ${monthLabel(row.m, lang)} is a great month`;
  if (row.tone === "wet") return `${cityName} in ${monthLabel(row.m, lang)} is rainy`;
  return `${cityName} in ${monthLabel(row.m, lang)} is okay`;
}

function yearLine(cityName: string, best: MonthRankRow, lang: Lang): string {
  return lang === "ko"
    ? `${cityName}는 ${monthLabel(best.m, lang)}이 가장 좋아요`
    : `Best month in ${cityName}: ${monthLabel(best.m, lang)}`;
}

function rainText(rain: number, lang: Lang): string {
  const n = rain.toFixed(1).replace(/\.0$/, "");
  return lang === "ko" ? `비 ${n}일` : `${n}d rain`;
}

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
  const facts = `${rainText(current.rain, lang)} · ${ko ? "낮" : "High"} ${toUnit(current.tmax, unit)}° · ${ko ? band.ko : band.en}`;

  return (
    <section
      aria-label={ko ? "여행하기 좋은 달과 주" : "Best months and weeks"}
      data-city-guide
      data-city-mode={mode}
      data-guide-month={current.m + 1}
      data-guide-best={best.m + 1}
      data-guide-rank={current.rank}
      className="border-l-[3px] border-[#F59E0B] pl-[12px]"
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
          <b className="font-extrabold text-[#B45309]">{ko ? "가장 좋은 달 1위" : "#1 best month"}</b>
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

  return (
    <div data-month-rank-block className={className}>
      <div className="flex items-baseline justify-between gap-[8px]">
        <h2 className="m-0 text-t18 font-extrabold leading-[1.3] text-[#0F1728] [word-break:keep-all]">
          {ko ? "여행하기 좋은 달 순위" : "Best months to visit"}
        </h2>
        <span className="shrink-0 whitespace-nowrap text-t12 font-semibold leading-none text-[#64748B]">
          {ko ? "1~12월 · 눌러서 전환" : "1–12 · tap to switch"}
        </span>
      </div>
      <ol aria-label={ko ? "12개월 순위" : "12-month ranking"} data-month-rank className="m-0 mt-[4px] list-none p-0">
        {ranking.map((r) => {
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
          {ko ? `${monthLabel(current.m, lang)} 주차 순위` : `${monthLabel(current.m, lang)} week ranking`}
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
