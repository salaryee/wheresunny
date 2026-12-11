import type { City, Lang } from "./types";
import { weekLabel } from "./format";
import { rainOf7, rainShort } from "./rain";

export type Seg = { text: string; bold?: boolean };
export type Verdict = { icon: "down" | "check"; segs: Seg[] };

/** weeks from `w` forward to `target` on a 52-week circle */
function weeksUntil(w: number, target: number): number {
  return (target - w + 52) % 52;
}

/**
 * The finder card line. `v` is precomputed by scripts/build_weekly_data.py on the
 * same two-axis sky rank the grid draws:
 *   [0, 0|1|2|3, _] rainy-day count (clear / mostly dry / mixed / rainy)
 *   [1, pct, week] rain drops X% vs that week
 *   [2, n, _]      clear now, rain returns in n weeks
 *   [3, n, _]      dry and warm, n weeks before peak season
 *   [4, %, _]      rain drops X% vs last week
 */
export function verdictSegs(v: [number, number, number] | undefined, lang: Lang, year: number, rain: number): Verdict {
  const [code, a, b] = v ?? [0, 1, 0];

  if (code === 1) {
    return {
      icon: "down",
      segs: lang === "ko"
        ? [{ text: `${weekLabel(b, lang, year)}보다 비 ` }, { text: `${a}%`, bold: true }, { text: " 줄어요" }]
        : [{ text: "Rain drops " }, { text: `${a}%`, bold: true }, { text: ` vs ${weekLabel(b, lang, year)}` }],
    };
  }
  if (code === 4) {
    return {
      icon: "down",
      segs: lang === "ko"
        ? [{ text: "지난주보다 비 " }, { text: `${a}%`, bold: true }, { text: " 줄었어요" }]
        : [{ text: "Rain drops " }, { text: `${a}%`, bold: true }, { text: " vs last week" }],
    };
  }
  if (code === 2) {
    return {
      icon: "check",
      segs: lang === "ko"
        ? [{ text: "지금이 맑아요 — " }, { text: `${a}주 뒤 다시 비`, bold: true }]
        : [{ text: "Clear now — " }, { text: `the rain returns in ${a} weeks`, bold: true }],
    };
  }
  if (code === 3) {
    return {
      icon: "check",
      segs: lang === "ko"
        ? [{ text: "건조하고 따뜻해요 — 성수기 " }, { text: `${a}주`, bold: true }, { text: " 전" }]
        : [{ text: "Dry and warm — " }, { text: `${a} weeks`, bold: true }, { text: " before peak season" }],
    };
  }
  const tail =
    a === 0
      ? lang === "ko"
        ? " — 맑은 한 주"
        : " — a clear week"
      : a === 1
        ? lang === "ko"
          ? " — 대체로 건조"
          : " — mostly dry"
        : a === 2
          ? lang === "ko"
            ? " — 오락가락"
            : " — showers on and off"
          : lang === "ko"
            ? " — 비 잦음"
            : " — a rainy week";
  return {
    icon: "check",
    segs: [
      { text: "" },
      { text: lang === "ko" ? `비는 ${rainShort(rain, lang)}` : rainOf7(rain, lang), bold: true },
      { text: tail },
    ],
  };
}

/** the one-line story at the top of a city page */
export function weekStory(city: City, w: number, lang: Lang, year: number): Seg[] {
  const k = city.weeks[w - 1];
  const rain = rainShort(k.rain, lang);
  const rain7 = rainOf7(k.rain, lang);
  const label = weekLabel(w, lang, year);
  const month = label.replace(/ Week \d+$/, "").replace(/\s\d주차$/, "");
  const bestW = city.best[0];
  const bestLabel = weekLabel(bestW[0], lang, year);
  const [code, a, b] = k.v ?? [0, 1, 0];

  if (code === 1) {
    return lang === "ko"
      ? [
          { text: `“${month}”로만 고르지 마세요. ` },
          { text: label, bold: true },
          { text: "는 비는 " },
          { text: rain, bold: true },
          { text: `, ${weekLabel(b, lang, year)}보다 ${a}% 적어요.` },
        ]
      : [
          { text: `Don’t just pick “${month}”. ` },
          { text: label, bold: true },
          { text: " cuts rain to " },
          { text: rain7, bold: true },
          { text: `, ${a}% less than ${weekLabel(b, lang, year)}.` },
        ];
  }

  if (code === 3) {
    return lang === "ko"
      ? [
          { text: "지금이 어깨 시즌이에요 — " },
          { text: `비는 ${rain}`, bold: true },
          { text: `, 성수기 ${a}주 전.` },
        ]
      : [
          { text: "Shoulder season right now — " },
          { text: rain7, bold: true },
          { text: `, ${a} weeks before peak season.` },
        ];
  }

  if (code === 2) {
    return lang === "ko"
      ? [
          { text: "비의 틈이에요 — " },
          { text: `비는 ${rain}`, bold: true },
          { text: `, ${a}주 뒤 다시 비가 와요.` },
        ]
      : [
          { text: "A break in the rain — " },
          { text: rain7, bold: true },
          { text: `, back in ${a} weeks.` },
        ];
  }

  if (k.score >= bestW[2] - 1) {
    return lang === "ko"
      ? [
          { text: "이번 주가 이 도시의 최고 주간이에요 — " },
          { text: `비는 ${rain}`, bold: true },
          { text: `, ${Math.round(k.tmax)}°/${Math.round(k.tmin)}°.` },
        ]
      : [
          { text: "This is the clearest week of the year here — " },
          { text: rain7, bold: true },
          { text: `, ${Math.round(k.tmax)}°/${Math.round(k.tmin)}°.` },
        ];
  }

  return lang === "ko"
    ? [
        { text: label },
        { text: "는 비는 " },
        { text: rain, bold: true },
        { text: "이에요. 가장 맑은 주간은 " },
        { text: bestLabel, bold: true },
        { text: `(${bestW[2]}점)이에요.` },
      ]
    : [
        { text: label },
        { text: " brings " },
        { text: rain7, bold: true },
        { text: ". The clearest stretch here is " },
        { text: bestLabel, bold: true },
        { text: ` (${bestW[2]}).` },
      ];
}

export function packingChips(city: City, w: number, lang: Lang): string[] {
  const k = city.weeks[w - 1];
  const out: string[] = [];
  const tmax = Math.round(k.tmax);
  const tmin = Math.round(k.tmin);

  if (tmax >= 31) out.push(lang === "ko" ? "강한 햇빛 · 모자" : "Sun cover");
  else if (tmax >= 25) out.push(lang === "ko" ? "린넨 · 반팔" : "Light linen");
  else if (tmax >= 18) out.push(lang === "ko" ? "얇은 겉옷" : "Light layers");
  else if (tmax >= 10) out.push(lang === "ko" ? "따뜻한 겉옷" : "Warm layers");
  else out.push(lang === "ko" ? "패딩 · 방한" : "Winter layers");

  if (k.rain <= 1) out.push(lang === "ko" ? "우산 거의 불필요" : "Low rain risk");
  else if (k.rain <= 3) out.push(lang === "ko" ? "작은 우산" : "Pack a rain shell");
  else out.push(lang === "ko" ? "방수 신발 필수" : "Rain gear essential");

  if (k.rh >= 78) out.push(lang === "ko" ? `높은 습도 ${k.rh}%` : `Humid ${k.rh}%`);
  if (tmin <= 8) out.push(lang === "ko" ? `아침 ${tmin}° 쌀쌀` : `Cool evenings ${tmin}°`);
  if (tmax - tmin >= 12) out.push(lang === "ko" ? "일교차 큼" : "Big day–night swing");

  return out.slice(0, 3);
}
