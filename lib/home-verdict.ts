import { CITIES } from "./data";
import { clearestWeekInMonth } from "./region-board";
import { bestMonthFor } from "./month-warnings";
import { monthOutlook, signalFor, type MonthOutlook } from "./signal";
import { VACATION_WARN_MIN_RAIN } from "./vacation-picks";
import type { VerdictFact } from "./home-types";
import { VERDICT_GOOD, VERDICT_MID, VERDICT_WARN, packVerdictMonth, type VerdictClass } from "./hero-verdict";

/**
 * The 1-second verdict table for the hero (v6, 2026-12-23) — server-only.
 *
 * One entry per city, in the same order as `cityIndex()` (both walk CITIES), so the
 * browser can look a city up by its index without shipping a second key. Everything
 * comes from the same monthly averages as the rest of the home:
 *
 *   · rainy month (VERDICT_WARN) — rounded weekly rainy days reach the same 3.0 bar
 *     `이 달은 비가 잦아요` uses (VACATION_WARN_MIN_RAIN, lib/month-warnings.ts);
 *   · good month (VERDICT_GOOD) — not rainy and the month grades `ideal` the way the
 *     city board grades it (lib/signal.ts `signalFor`: ☀️ ideal, or 🌤️ clear with a
 *     78+ comfort score, never a freezing or 36°C+ month — Bangkok in January is ideal,
 *     Seoul in January is cold and stays neutral);
 *   · everything else is the neutral middle.
 *
 * The best month is `bestMonthFor` (fewest rainy days → least rain → highest comfort
 * under the 5–35.5°C guard) — the same month the `대신 {M}월 →` warnings already
 * recommend, and its clearest week is where the verdict link opens.
 */

const WARN_RAIN10 = Math.round(VACATION_WARN_MIN_RAIN * 10);

function classOf(o: MonthOutlook): VerdictClass {
  if (Math.round(o.rain * 10) >= WARN_RAIN10) return VERDICT_WARN;
  if (signalFor(o) === "ideal") return VERDICT_GOOD;
  return VERDICT_MID;
}

const CACHE: Partial<Record<"v", VerdictFact[]>> = {};

export function verdictFacts(): VerdictFact[] {
  if (CACHE.v) return CACHE.v;
  const out: VerdictFact[] = CITIES.map((city) => {
    const m: number[] = [];
    for (let month = 0; month < 12; month += 1) {
      const o = monthOutlook(city, month);
      if (!o) {
        m.push(...packVerdictMonth(0, 200, 1, VERDICT_MID));
        continue;
      }
      const rain10 = Math.round(o.rain * 10);
      const hi10 = Math.round(o.tmax * 10);
      const week = clearestWeekInMonth(city, month);
      m.push(...packVerdictMonth(rain10, hi10, week, classOf(o)));
    }
    const best = bestMonthFor(city);
    const bo = monthOutlook(city, best.month);
    return {
      best: best.month,
      bestWeek: best.week,
      bestRain10: bo ? Math.round(bo.rain * 10) : 0,
      m,
    };
  });
  CACHE.v = out;
  return out;
}
