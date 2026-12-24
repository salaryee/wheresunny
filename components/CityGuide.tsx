"use client";

import { useMemo } from "react";
import { toUnit } from "@/lib/format";
import { gradeOf } from "@/lib/comfort";
import { placeOf } from "@/lib/labels";
import { monthRanking, weekRanking, weekRangeCompact, type MonthRankRow } from "@/lib/month-rank";
import type { City, Lang, Unit } from "@/lib/types";
import { ToneMiniIcon } from "./ToneMiniIcon";

/**
 * v10 (2026-12-24) 도시 상세 상단 — 두 진입 모드를 하나의 화면으로 묶는 안내판.
 *
 *   · 모드 A (목적지 + 월, `/ko/city/{slug}?m=2` 또는 `/w/{week}`) —
 *     "이 달은 여행하기 좋은 날씨인가?" → 한 줄 요약 + `비 X.X일 · 낮 XX° · 등급`,
 *     "그 달 중 가장 좋은 주는?" → 아래 1~5주 주차 순위.
 *   · 모드 B (목적지만, `/ko/city/{slug}`) —
 *     "1년 중 여행하기 좋은 달은?" → 가장 좋은 달(1위) 강조 + 12개월 순위,
 *     "그중 가장 좋은 주는?" → 1위 달의 주차 순위가 기본으로 열린다.
 *
 * 12개월 순위의 한 줄을 누르면 그 달로 즉시 바뀌고(요약·주차 순위 갱신), 주차
 * 순위의 한 줄을 누르면 아래 `선택한 주간` 패널이 그 주로 바뀐다. 숫자는 모두
 * 도시가 이미 갖고 있는 52주 셀의 월 평균(`lib/month-rank.ts`)이라 다른 화면과
 * 어긋나지 않는다.
 */

type Props = {
  city: City;
  lang: Lang;
  unit: Unit;
  /** 0–11 — 지금 화면이 고른 달 */
  month: number;
  /** 그 달로 열린 화면인지(모드 A) · 목적지만 고른 화면인지(모드 B) */
  mode: "month" | "year";
  /** 지금 고른 주 (1–52) — 주차 순위에서 강조 */
  week: number;
  onPickMonth: (m: number, week: number) => void;
  onPickWeek: (w: number) => void;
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

export function CityGuide({ city, lang, unit, month, mode, week, onPickMonth, onPickWeek }: Props) {
  const ko = lang === "ko";
  const name = placeOf(city, lang).name;
  const ranking = useMemo(() => monthRanking(city), [city]);
  const best = ranking[0];
  const current = ranking.find((r) => r.m === month) ?? best;
  const weeks = useMemo(() => weekRanking(city, current.m), [city, current.m]);
  const top = current.rank === 1;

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
      className="mt-[10px]"
    >
      {/* 1. 한눈에 읽히는 요약 한 줄 + 핵심 근거 */}
      <div data-city-guide-head className="border-l-[3px] border-[#F59E0B] pl-[12px]">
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
            ko ? (
              <>
                <b className="font-extrabold text-[#B45309]">가장 좋은 달 1위</b> · {monthLabel(best.m, lang)} ·{" "}
                {rainText(best.rain, lang)} · {ko ? "낮" : "High"} {toUnit(best.tmax, unit)}°
              </>
            ) : (
              <>
                <b className="font-extrabold text-[#B45309]">#1 best month</b> · {monthLabel(best.m, lang)} ·{" "}
                {rainText(best.rain, lang)} · High {toUnit(best.tmax, unit)}°
              </>
            )
          ) : ko ? (
            <>
              <b className="font-extrabold text-[#B45309]">12개월 중 {current.rank}위</b> · 여행하기 좋은 달 순위
              {top ? " · 1위" : ""}
            </>
          ) : (
            <>
              <b className="font-extrabold text-[#B45309]">#{current.rank} of 12</b> · best months to visit
            </>
          )}
        </p>
      </div>

      {/* 2. 1~12월 전체 여행하기 좋은 달 순위 — 누르면 그 달로 즉시 전환 */}
      <div data-month-rank-block className="mt-[14px]">
        <div className="flex items-baseline justify-between gap-[8px]">
          <h2 className="m-0 text-t18 font-extrabold leading-[1.3] text-[#0F1728] [word-break:keep-all]">
            {ko ? "여행하기 좋은 달 순위" : "Best months to visit"}
          </h2>
          <span className="shrink-0 text-t12 font-semibold leading-none text-[#64748B]">
            {ko ? "누르면 그 달로 바뀌어요" : "Tap to switch"}
          </span>
        </div>
        <ol aria-label={ko ? "12개월 순위" : "12-month ranking"} data-month-rank className="m-0 mt-[6px] list-none p-0">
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
                    className={`w-[38px] shrink-0 text-t14 font-extrabold leading-none ${
                      on ? "text-[#B45309]" : "text-[#0F1728]"
                    }`}
                  >
                    {monthLabel(r.m, lang)}
                  </b>
                  <ToneMiniIcon tone={rb.tone} />
                  <span className="min-w-0 flex-1 truncate text-t12 font-semibold leading-[1.25] text-[#475569]">
                    {ko ? rb.ko : rb.en}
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

      {/* 3. 선택한 달 안에서의 주차 순위 — 누르면 아래 선택한 주간 패널이 그 주로 바뀐다 */}
      <div data-week-rank-block className="mt-[16px]">
        <div className="flex items-baseline justify-between gap-[8px]">
          <h2
            data-week-rank-title
            className="m-0 text-t18 font-extrabold leading-[1.3] text-[#0F1728] [word-break:keep-all]"
          >
            {ko ? `${monthLabel(current.m, lang)} 주차 순위` : `${monthLabel(current.m, lang)} week ranking`}
          </h2>
          <span className="shrink-0 text-t12 font-semibold leading-none text-[#64748B]">
            {ko ? "일정 잡기 좋은 주부터" : "Clearest week first"}
          </span>
        </div>
        <ol aria-label={ko ? "이 달의 주차 순위" : "Week ranking in this month"} data-week-rank className="m-0 mt-[6px] list-none p-0">
          {weeks.map((r) => {
            const on = r.w === week;
            const rb = gradeOf(r.rain, r.mm, r.tmax);
            return (
              <li key={r.w} data-week-rank-item={r.w} data-rank={r.rank} className="border-b border-[#F2F4F6] last:border-b-0">
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => onPickWeek(r.w)}
                  className={`flex w-full items-center gap-[8px] rounded-control px-[6px] py-[9px] text-left transition-colors ${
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
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex min-w-0 items-baseline gap-[5px]">
                      <b className="truncate text-t14 font-extrabold leading-[1.25] text-[#0F1728]">
                        {ko ? `${monthLabel(current.m, lang)} ${r.k}주` : `${monthLabel(current.m, lang)} W${r.k}`}
                      </b>
                      <span className="shrink-0 whitespace-nowrap text-t12 font-semibold leading-none text-[#64748B] tnum">
                        {weekRangeCompact(r.w, lang)}
                      </span>
                    </span>
                    <span className="mt-[2px] inline-flex items-center gap-[3px] whitespace-nowrap text-t12 font-semibold leading-[1.3] text-[#64748B]">
                      <ToneMiniIcon tone={rb.tone} />
                      <span>{ko ? rb.ko : rb.en}</span>
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-[3px]">
                    <span className="whitespace-nowrap text-t14 font-extrabold leading-none text-[#0F1728] tnum">
                      {rainText(r.rain, lang)}
                    </span>
                    <span className="whitespace-nowrap text-t12 font-semibold leading-none text-[#475569] tnum">
                      {ko ? "낮" : "High"} {toUnit(r.tmax, unit)}°
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
