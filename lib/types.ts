export type Badge = "" | "s" | "p"; // "" none · "s" shoulder · "p" peak

export interface WeekCell {
  w: number;
  score: number;
  rain: number; // expected rainy days in the 7-day week
  mm: number; // expected rain total of the week (WMO PRCP normal, smoothed)
  rainProb: number; // probability a given day is rainy
  tmax: number;
  tmin: number;
  rh: number;
  beads: string; // 7 chars, 0 sun · 1 partly · 2 rain
  badge: Badge;
  vsPrev: number; // rain change vs previous week
  monthFirst: number; // week number of the first week of this week's month
  nextWet: { in: number; rain: number } | null;
  next: { rain: number; score: number };
  peakStart?: number;
  peakLen?: number;
  v?: [number, number, number];
}

export interface City {
  slug: string;
  en: string;
  ko: string;
  countryEn: string;
  countryKo: string;
  cc: string;
  region: string;
  lat: number;
  lon: number;
  elev: number | null;
  weeks: WeekCell[];
  best: [number, number, number][]; // [startWeek, endWeek, meanScore]
  worstWeek: number;
  bestWeek: number;
  /** TourismAPI's 12 monthly arrival indexes for the city's country, or null when uncovered */
  season: number[] | null;
}

export interface WeekRow {
  slug: string;
  score: number;
  rain: number;
  mm: number;
  tmax: number;
  tmin: number;
  rh: number;
  beads: string;
  badge: Badge;
  v?: [number, number, number]; // precomputed verdict code
}

export type Lang = "en" | "ko";
export type Unit = "c" | "f";

/** identity of a city without its 52 weeks — used for the origin picker and links */
export interface CityMetaLite {
  slug: string;
  en: string;
  ko: string;
  cEn: string;
  cKo: string;
  /** ISO-2 country code of the departure city — its public holidays are the reader's own */
  cc: string;
}

/** 52-week series of one city (index 0 = week 1), rounded for the wire */
export interface Series {
  score: number[];
  tmax: number[];
  tmin: number[];
  rain: number[];
  rh: number[];
}
