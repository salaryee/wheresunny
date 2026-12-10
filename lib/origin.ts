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

/**
 * The one line that makes the temperature difference physical:
 * what to wear at the airport vs. what to wear on landing.
 * Based on 10-year weekly normals, rounded as displayed.
 */
export function outfitTransition(destMaxC: number, originMaxC: number): Outfit {
  const dest = Math.round(destMaxC);
  const origin = Math.round(originMaxC);
  const diff = dest - origin;

  if (origin <= 8 && dest >= 25) {
    return {
      ko: "공항까지는 두꺼운 패딩, 도착해선 반팔만 입으세요",
      en: "Coat for the airport, tees for landing.",
    };
  }
  if (origin <= 15 && dest >= 22) {
    return {
      ko: "출발할 땐 겉옷, 도착하면 반팔이면 충분해요",
      en: "Jacket out, tees on at landing.",
    };
  }
  if (origin >= 22 && dest <= 12) {
    return {
      ko: "출발할 땐 반팔, 도착하면 두꺼운 겉옷을 꺼내세요",
      en: "Tees out, coat on at landing.",
    };
  }
  if (diff >= 8) {
    return {
      ko: "한 겹, 두 겹 가볍게 — 도착하면 반팔이 편해요",
      en: "Two layers lighter on landing.",
    };
  }
  if (diff >= 4) {
    return {
      ko: "한 겹 가볍게 — 도착하면 반팔이 편해요",
      en: "One layer lighter on landing.",
    };
  }
  if (diff <= -8) {
    return {
      ko: "도착지가 훨씬 서늘해요 — 두꺼운 겉옷을 챙기세요",
      en: "Much colder there — pack a real coat.",
    };
  }
  if (diff <= -4) {
    return {
      ko: "한 겹 더 — 도착하면 겉옷을 챙기세요",
      en: "One layer warmer on landing.",
    };
  }
  return {
    ko: "두 곳 기온이 비슷해요 — 입고 가는 옷 그대로면 돼요",
    en: "Same weather both ends — wear what you're wearing.",
  };
}

/** what the destination itself asks for, in one short phrase */
export function outfitLayer(lang: Lang, tmaxC: number, tminC: number): string {
  const tmax = Math.round(tmaxC);
  const tmin = Math.round(tminC);
  const swing = tmax - tmin >= 10;
  if (lang === "ko") {
    if (tmax >= 30) return "린넨 · 반팔";
    if (tmax >= 25) return swing ? "반팔 + 얇은 겉옷" : "반팔";
    if (tmax >= 18) return "얇은 겉옷";
    if (tmax >= 10) return "따뜻한 겉옷";
    return "패딩 · 방한";
  }
  if (tmax >= 30) return "Linen, tees";
  if (tmax >= 25) return swing ? "Tees + light layer" : "Tees";
  if (tmax >= 18) return "Light layer";
  if (tmax >= 10) return "Warm layer";
  return "Winter coat";
}

/** the destination line under the best-time hero beads */
export function outfitLine(lang: Lang, tmaxC: number, tminC: number): string {
  const tmax = Math.round(tmaxC);
  const tmin = Math.round(tminC);
  const layer = outfitLayer(lang, tmaxC, tminC);
  if (lang === "ko") {
    if (tmax - tmin >= 10) return `${layer} — 낮 ${tmax}°, 저녁 ${tmin}°라 겉옷 하나면 충분해요`;
    return `${layer} — 낮 ${tmax}°, 저녁 ${tmin}°예요`;
  }
  if (tmax - tmin >= 10) return `${layer} — ${tmax}° days, ${tmin}° evenings. One extra layer does it.`;
  return `${layer} — ${tmax}° days, ${tmin}° evenings.`;
}

/** "출발지 패딩 · 방한" chip added to smart packing when the origin is much colder */
export function originPackingChip(lang: Lang, originMaxC: number): string | null {
  const tmax = Math.round(originMaxC);
  if (tmax <= 8) return lang === "ko" ? "출발지 패딩 · 방한" : "Coat for departure";
  if (tmax <= 15) return lang === "ko" ? "출발지 따뜻한 겉옷" : "Warm layer for departure";
  if (tmax >= 28) return lang === "ko" ? "출발지 반팔" : "Tees for departure";
  return null;
}
