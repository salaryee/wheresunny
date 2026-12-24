"use client";

import Link from "next/link";
import { trackGaEvent } from "@/lib/ga";
import type { HomeCopy } from "@/lib/home-copy";
import type { CityIndexEntry } from "@/lib/home-types";
import { placeOf } from "@/lib/labels";
import { tempValue } from "@/lib/origin";
import { monthName } from "@/lib/timing-words";
import type { Lang } from "@/lib/types";
import type { VacationPick, VacationTier, VacationWarning } from "@/lib/vacation-picks";
import { CountryFlag } from "./CountryFlag";

/**
 * v9 (2026-12-24): a month chip's answer, expanded in place right under the chip row.
 *
 * It is the v8 `몇 월에 떠나세요?` contrast moved out of the bottom section and up
 * under the month chips — the same two-column Toss-securities list style:
 *
 *   left  `✓ 지금 가기 좋아요`  — the month's 3 clearest places (rain · high · 맑음)
 *   right `⚠ 이 달은 비가 잦아요` — up to 3 rainy-season traps (`대신 M월 →`)
 *
 * PC (md+) puts the columns side by side (grid-cols-2) so they compare without
 * scrolling; mobile stacks them tight. A month with no trap says so in one line.
 * The rows sit on a thin white card so they read clearly on the Sunlit Sky band.
 * No `더 보기`: the answer is exactly 3 places against up to 3 traps.
 */

const MONTH_PICKS = 3;

export function MonthContrast({
  lang,
  copy,
  base,
  from,
  mounted,
  cityIndex,
  unit,
  month,
  tier,
  picks,
  warnings,
}: {
  lang: Lang;
  copy: HomeCopy;
  base: string;
  from: string;
  mounted: boolean;
  cityIndex: CityIndexEntry[];
  unit: "c" | "f";
  /** 0–11 */
  month: number;
  tier: VacationTier;
  /** the month's clearest places (HomeClient: pickVacationCities, limit 3) */
  picks: VacationPick[];
  /** up to 3 rainy-season traps (pickVacationWarnings) */
  warnings: VacationWarning[];
}) {
  const mName = monthName(month, lang);
  return (
    <div
      data-month-contrast
      data-month={month + 1}
      aria-label={`${mName} ${copy.monthWarnGood} / ${copy.monthWarnBad}`}
      className="mt-[10px] rounded-card border border-[#E2E8F0] bg-white px-[14px] pb-[4px] pt-[13px] shadow-[0_8px_24px_rgba(15,23,42,0.06)]"
    >
      <div className="grid grid-cols-1 gap-y-[12px] md:grid-cols-2 md:gap-x-[22px] md:gap-y-0">
        <div data-month-col="good">
          <div className="flex h-[18px] items-center justify-between gap-[8px]">
            <h3 className="m-0 flex items-center text-[13px] font-extrabold leading-none text-[#047857]">
              {copy.monthWarnGood}
            </h3>
          </div>
          <VacationList
            picks={picks.slice(0, MONTH_PICKS)}
            cityIndex={cityIndex}
            lang={lang}
            unit={unit}
            copy={copy}
            base={base}
            from={from}
            mounted={mounted}
            ariaLabel={copy.monthWarnGood}
            month={month}
            onTrack={(p) =>
              trackGaEvent("vacation_city_click", {
                city_slug: p.slug,
                month: month + 1,
                duration: tier,
                week: p.week,
                from,
                lang,
              })
            }
          />
        </div>

        <div data-month-col="warn">
          <div className="flex h-[18px] items-center">
            <h3 className="m-0 flex items-center text-[13px] font-extrabold leading-none text-[#B45309]">
              {copy.monthWarnBad}
            </h3>
          </div>
          {warnings.length > 0 ? (
            <VacationWarnings
              warnings={warnings}
              cityIndex={cityIndex}
              lang={lang}
              copy={copy}
              base={base}
              from={from}
              mounted={mounted}
              onTrack={(w) =>
                trackGaEvent("vacation_warn_click", {
                  city_slug: w.slug,
                  month: month + 1,
                  duration: tier,
                  best_month: w.bestMonth + 1,
                  week: w.bestWeek,
                  from,
                  lang,
                })
              }
            />
          ) : (
            <p
              data-month-warn-empty
              className="m-0 mt-[4px] flex min-h-[54px] items-center border-b border-[#F2F4F6] text-t12 font-semibold leading-[1.4] text-[#64748B] [word-break:keep-all]"
            >
              {copy.monthWarnNone}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * 月별 추천 rows — the shared Toss-securities list row of the contrast:
 * flag + city (bold) + country (light) on the left, the one key figure line
 * `비 X일 · 낮 Y°` on the right (14 px bold) over a mint `맑음` badge (12 px).
 * White background, thin #F2F4F6 divider, 54 px rhythm shared with the warning rows.
 */
function VacationList({
  month,
  picks,
  cityIndex,
  lang,
  unit,
  copy,
  base,
  from,
  mounted,
  ariaLabel,
  onTrack,
}: {
  /** v10: a pick opens the city guide in mode A (destination + month) */
  month: number;
  picks: VacationPick[];
  cityIndex: CityIndexEntry[];
  lang: Lang;
  unit: "c" | "f";
  copy: HomeCopy;
  base: string;
  from: string;
  mounted: boolean;
  ariaLabel: string;
  onTrack: (p: VacationPick) => void;
}) {
  const skeletons = [0, 1, 2];
  return (
    <ol aria-label={ariaLabel} className="m-0 mt-[4px] list-none p-0">
      {picks.length === 0
        ? skeletons.map((i) => (
            <li key={i} aria-hidden="true" className="h-[54px] border-b border-[#F2F4F6] last:border-b-0" />
          ))
        : null}
      {picks.map((p) => {
        const c = cityIndex[p.idx];
        if (!c) return null;
        const { name, country } = placeOf(c, lang);
        const href = mounted ? `${base}/city/${p.slug}?m=${month + 1}&from=${from}` : `${base}/city/${p.slug}`;
        return (
          <li key={p.slug} data-slug={p.slug} data-week={p.week} data-region={c.region} className="border-b border-[#F2F4F6] last:border-b-0">
            <Link
              href={href}
              onClick={() => onTrack(p)}
              className="flex min-h-[54px] items-center justify-between gap-[8px] py-[8px] no-underline transition-colors hover:bg-[#F7F8FA] active:bg-[#F2F4F6]"
            >
              <span className="flex min-w-0 flex-1 items-center gap-[8px]">
                <CountryFlag cc={c.cc} className="shrink-0 text-t18 leading-none" />
                <span className="min-w-0">
                  <span className="block truncate text-t14 font-extrabold leading-[1.25] text-[#0F1728]">{name}</span>
                  {country ? (
                    <span className="mt-[1px] block truncate text-t12 font-semibold leading-[1.2] text-[#64748B]">{country}</span>
                  ) : null}
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end text-right">
                <span className="whitespace-nowrap text-t14 font-extrabold leading-[1.25] text-[#0F1728] tnum">
                  {copy.holidayRain(p.rain)} · {copy.holidayHigh(tempValue(p.hi, unit))}
                </span>
                <span className="mt-[3px] flex h-[16px] items-center gap-[5px]">
                  <span className="inline-flex shrink-0 items-center rounded-full bg-[#ECFDF3] px-[6px] py-[2px] text-t12 font-bold leading-none text-[#027A48]">
                    {copy.holidaySunny}
                  </span>
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * `⚠ 이 달은 비가 잦아요` — up to three rainy-season traps as plain white list rows in
 * the same rhythm as the picks beside them: flag + city (bold) + country (light) on the
 * left, the key figure `비 4.3일` in #B45309 and the clearer-month link `대신 9월 →` on
 * the right. The row opens the city at its clearest week of the month it recommends.
 */
function VacationWarnings({
  warnings,
  cityIndex,
  lang,
  copy,
  base,
  from,
  mounted,
  onTrack,
}: {
  warnings: VacationWarning[];
  cityIndex: CityIndexEntry[];
  lang: Lang;
  copy: HomeCopy;
  base: string;
  from: string;
  mounted: boolean;
  onTrack: (w: VacationWarning) => void;
}) {
  return (
    <ul aria-label={copy.monthWarnBad} data-month-warn className="m-0 mt-[4px] list-none p-0">
      {warnings.map((w) => {
        const c = cityIndex[w.idx];
        if (!c) return null;
        const { name, country } = placeOf(c, lang);
        const href = mounted ? `${base}/city/${w.slug}?m=${w.bestMonth + 1}&from=${from}` : `${base}/city/${w.slug}`;
        return (
          <li
            key={w.slug}
            data-slug={w.slug}
            data-week={w.bestWeek}
            data-best-month={w.bestMonth + 1}
            className="border-b border-[#F2F4F6] last:border-b-0"
          >
            <Link
              href={href}
              onClick={() => onTrack(w)}
              className="flex min-h-[54px] items-center justify-between gap-[8px] py-[8px] no-underline transition-colors hover:bg-[#FFFBEB] active:bg-[#FEF3C7]"
            >
              <span className="flex min-w-0 flex-1 items-center gap-[8px]">
                <CountryFlag cc={c.cc} className="shrink-0 text-t18 leading-none" />
                <span className="min-w-0">
                  <span className="block truncate text-t14 font-extrabold leading-[1.25] text-[#0F1728]">{name}</span>
                  {country ? (
                    <span className="mt-[1px] block truncate text-t12 font-semibold leading-[1.2] text-[#64748B]">{country}</span>
                  ) : null}
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end text-right">
                <span className="whitespace-nowrap text-t14 font-extrabold leading-[1.25] text-[#B45309] tnum">
                  {copy.monthWarnDays(w.rain)}
                </span>
                <span className="mt-[3px] flex h-[16px] items-center whitespace-nowrap text-t12 font-bold leading-none text-[#B45309] tnum">
                  {copy.monthWarnAlt(monthName(w.bestMonth, lang))}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
