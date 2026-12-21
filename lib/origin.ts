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

/**
 * NOAA heat index in °C from air temperature and relative humidity — the Rothfusz
 * regression above 80 °F, and the NWS simple formula below it, so the number stays
 * close to the air temperature in cool air and turns into the "feels like" figure
 * where humidity matters. Used only for the departure-vs-destination delta line.
 */
export function heatIndexC(tC: number, rh: number): number {
  const t = (tC * 9) / 5 + 32;
  const r = Math.max(0, Math.min(100, rh));
  let hi = 0.5 * (t + 61 + (t - 68) * 1.2 + r * 0.094);
  if ((hi + t) / 2 >= 80) {
    hi =
      -42.379 +
      2.04901523 * t +
      10.14333127 * r -
      0.22475541 * t * r -
      6.83783e-3 * t * t -
      5.481717e-2 * r * r +
      1.22874e-3 * t * t * r +
      8.5282e-4 * t * r * r -
      1.99e-6 * t * t * r * r;
    if (r < 13 && t >= 80 && t <= 112) hi -= ((13 - r) / 4) * Math.sqrt((17 - Math.abs(t - 95)) / 17);
    if (r > 85 && t >= 80 && t <= 87) hi += ((r - 85) / 10) * ((87 - t) / 5);
  }
  return ((hi - 32) * 5) / 9;
}

/** what the destination itself asks for, in one short phrase */
export function outfitLayer(lang: Lang, tmaxC: number): string {
  const key = outfitLayerKey(tmaxC);
  if (lang === "ko") return LAYER_WORD.ko[key];
  return LAYER_WORD.en[key].replace(/^a /, "").replace(/^an /, "");
}
