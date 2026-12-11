import type { City, Lang, Series, Unit } from "./types";

/** Default departure city per language. The user can change it at any time. */
export const ORIGIN_DEFAULT: Record<Lang, string> = { ko: "seoul", en: "new-york" };

/** Six quick chips under the hero search. */
export const POPULAR: Record<Lang, string[]> = {
  ko: ["bangkok", "osaka", "da-nang", "bali-seminyak", "jeju", "paris"],
  en: ["bangkok", "osaka", "da-nang", "bali-seminyak", "jeju", "paris"],
};

/** Origins listed first in the picker — real departure hubs for each language. */
export const COMMON_ORIGINS: Record<Lang, string[]> = {
  ko: [
    "seoul",
    "busan",
    "jeju",
    "tokyo",
    "osaka",
    "new-york",
    "los-angeles",
    "london",
    "bangkok",
    "singapore",
    "taipei",
    "sydney",
  ],
  en: [
    "new-york",
    "los-angeles",
    "san-francisco",
    "seattle",
    "chicago",
    "london",
    "seoul",
    "tokyo",
    "toronto",
    "miami",
    "paris",
    "sydney",
  ],
};

export function defaultOrigin(lang: Lang): string {
  return ORIGIN_DEFAULT[lang];
}

/** `?from=` wins when it names a real city; otherwise the language default. */
export function resolveOriginSlug(token: string | undefined, lang: Lang, isCity: (slug: string) => boolean): string {
  const t = (token || "").trim().toLowerCase();
  if (t && isCity(t)) return t;
  return defaultOrigin(lang);
}

export function seriesOf(city: City): Series {
  return {
    score: city.weeks.map((k) => k.score),
    tmax: city.weeks.map((k) => Math.round(k.tmax * 10) / 10),
    tmin: city.weeks.map((k) => Math.round(k.tmin * 10) / 10),
    rain: city.weeks.map((k) => Math.round(k.rain * 10) / 10),
    rh: city.weeks.map((k) => k.rh),
  };
}

export function tempValue(c: number, unit: Unit): number {
  return unit === "c" ? Math.round(c) : Math.round(c * 1.8 + 32);
}

/** difference between the two temperatures as the user sees them (rounded first) */
export function tempDelta(destC: number, originC: number, unit: Unit): number {
  return tempValue(destC, unit) - tempValue(originC, unit);
}

export function deltaText(d: number): string {
  return d > 0 ? `+${d}°` : d < 0 ? `${d}°` : "0°";
}

export type DeltaTone = "warm" | "cool" | "same";

export function deltaTone(d: number): DeltaTone {
  return d >= 3 ? "warm" : d <= -3 ? "cool" : "same";
}

type Outfit = { ko: string; en: string };

/** Five clothing layers, keyed off the temperature people actually feel in the afternoon. */
export type OutfitLayer = "tee" | "lightLong" | "lightJacket" | "warmCoat" | "padded";

/**
 * The destination's own absolute temperature decides the layer.
 * This is the rule the old guide missed: a +8° jump into a 12° afternoon is not "반팔".
 */
export function outfitLayerKey(tmaxC: number): OutfitLayer {
  const t = Math.round(tmaxC);
  if (t >= 27) return "tee";
  if (t >= 20) return "lightLong";
  if (t >= 12) return "lightJacket";
  if (t >= 4) return "warmCoat";
  return "padded";
}

const LAYER_WORD: Record<Lang, Record<OutfitLayer, string>> = {
  ko: { tee: "반팔", lightLong: "얇은 긴팔", lightJacket: "가벼운 겉옷", warmCoat: "따뜻한 겉옷", padded: "패딩" },
  en: { tee: "tees", lightLong: "a light long sleeve", lightJacket: "a light jacket", warmCoat: "a warm coat", padded: "a heavy coat" },
};

/** the destination's layer in one word — "반팔", "패딩" */
export function outfitWord(lang: Lang, tmaxC: number): string {
  return LAYER_WORD[lang][outfitLayerKey(tmaxC)];
}

/**
 * The one line that makes the trip physical: what to wear at the airport vs. on landing.
 * Both ends use their own 10-year weekly normal, so the advice can never contradict the
 * destination temperature shown in the same card.
 */
export function outfitTransition(destMaxC: number, originMaxC: number): Outfit {
  const depKey = outfitLayerKey(originMaxC);
  const arrKey = outfitLayerKey(destMaxC);
  const ko = LAYER_WORD.ko;
  const en = LAYER_WORD.en;
  if (depKey === arrKey) {
    return { ko: `출발지도 도착지도 ${ko[arrKey]}`, en: `Same layers both ends: ${en[arrKey]}` };
  }
  return {
    ko: `공항까지 ${ko[depKey]}, 도착해선 ${ko[arrKey]}`,
    en: `From ${en[depKey]} at home to ${en[arrKey]} on landing`,
  };
}

/** what the destination itself asks for, in one short phrase */
export function outfitLayer(lang: Lang, tmaxC: number): string {
  const key = outfitLayerKey(tmaxC);
  if (lang === "ko") return LAYER_WORD.ko[key];
  return LAYER_WORD.en[key].replace(/^a /, "").replace(/^an /, "");
}
