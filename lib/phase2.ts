import citiesJson from "@/data/phase2-cities.json";
import comparesJson from "@/data/phase2-compares.json";
import guidesJson from "@/data/phase2-guides.json";
import type { Lang } from "./types";

/**
 * Phase 2 SSR deep content (2026-12-21).
 *
 * One generator per content type wrote these three JSON files from `data/weekly.json`
 * (scripts/build_phase2_cities.py · build_phase2_compares.py · build_phase2_guides.py),
 * so every number here is a measured 10-year weekly normal — no estimates.
 *
 *   phase2-cities.json    Tier 1 (52 cities) deep body, EN/KO
 *   phase2-compares.json  protected compare pairs (16), EN/KO, at the canonical week
 *   phase2-guides.json    12 original editorial guides (EN/KO) + hub
 *
 * The city/compare blocks are rendered on the server by CityDeep / CompareDeep; the
 * guide data also feeds /guides, /ko/guides and the CityGuides strip.
 */

export type DeepTable = {
  title: string;
  caption: string;
  head: string[];
  rows: string[][];
  note: string;
};

export type DeepFaq = { q: string; a: string };

export type DeepBlock = {
  table: DeepTable;
  turningTitle: string;
  turning: string[];
  dates: { title: string; lines: string[] };
  faq: { title: string; faq: DeepFaq[] };
};

export type CityDeepFile = {
  meta: {
    generated: string;
    dataAggregation: string;
    pageReviewUpdate: string;
    tier1: string[];
  };
  cities: Record<string, { en: DeepBlock; ko: DeepBlock }>;
};

/**
 * Slimmed compare body (2026-12-21): the two-line verdict, the 10-row key-numbers
 * table, the "who should pick which" bullets and the folded data block. The
 * 1,500-character reversal essay and the two FAQs were removed.
 */
export type CompareDeepBlock = {
  verdict: { title: string; line: string; evidence: string };
  table: DeepTable;
  whoTitle: string;
  who: string[];
  dates: { title: string; lines: string[] };
};

export type CompareDeepFile = {
  meta: {
    generated: string;
    dataAggregation: string;
    pageReviewUpdate: string;
    pairs: string[];
  };
  pairs: Record<string, { a: string; b: string; week: number; en: CompareDeepBlock; ko: CompareDeepBlock }>;
};

export type GuideSection = {
  heading: string;
  paragraphs: string[];
  table?: DeepTable;
};

export type GuideLink = { href: string; label: string };

export type GuideDoc = {
  title: string;
  dek: string;
  conclusion: string[];
  intro: string[];
  sections: GuideSection[];
  dates: { title: string; lines: string[] };
  faqTitle: string;
  faq: DeepFaq[];
  relatedTitle: string;
  related: GuideLink[];
  extraLinks?: GuideLink[];
};

export type GuideRecord = {
  slug: string;
  category: string;
  cities: string[];
  en: GuideDoc;
  ko: GuideDoc;
};

export type GuidesFile = {
  meta: {
    generated: string;
    dataSource: string;
    dataAggregation: string;
    pageReviewUpdate: string;
    reviewed: string;
    published: string;
    slugs: string[];
  };
  guides: Record<string, GuideRecord>;
};

const CITY_DEEP = citiesJson as unknown as CityDeepFile;
const COMPARE_DEEP = comparesJson as unknown as CompareDeepFile;
const GUIDES = guidesJson as unknown as GuidesFile;

export const PHASE2_META = {
  generated: "2026-12-21",
  dataAggregation: "2026-01 · NASA POWER 2016–2025 · WMO 1991–2020",
  pageReviewUpdate: "2026-12",
};

export function cityDeep(slug: string, lang: Lang): DeepBlock | null {
  return CITY_DEEP.cities[slug]?.[lang] ?? null;
}

export function hasCityDeep(slug: string): boolean {
  return Boolean(CITY_DEEP.cities[slug]);
}

/** the protected compare pair's deep body — only on its canonical week (the indexed URL) */
export function compareDeep(pair: string, week: number, lang: Lang): CompareDeepBlock | null {
  const rec = COMPARE_DEEP.pairs[pair];
  if (!rec || rec.week !== week) return null;
  return rec[lang] ?? null;
}

export function compareDeepWeek(pair: string): number | null {
  return COMPARE_DEEP.pairs[pair]?.week ?? null;
}

export function allGuides(lang: Lang): { slug: string; title: string; dek: string; category: string }[] {
  return GUIDES.meta.slugs.map((slug) => {
    const g = GUIDES.guides[slug];
    return { slug, title: g[lang].title, dek: g[lang].dek, category: g.category };
  });
}

export function guideBySlug(slug: string): GuideRecord | null {
  return GUIDES.guides[slug] ?? null;
}

/** guides whose `cities` list includes this Tier 1 city (max 3), else the evergreen three */
const EVERGREEN = ["how-to-read-wheresunny", "rainy-season-vs-monsoon-vs-wet-season", "same-month-opposite-seasons"];

export function guidesForCity(citySlug: string, lang: Lang, limit = 3): { slug: string; title: string }[] {
  const hit = GUIDES.meta.slugs.filter((slug) => GUIDES.guides[slug].cities.includes(citySlug));
  const list = hit.length ? hit.slice(0, limit) : EVERGREEN;
  return list.map((slug) => ({ slug, title: GUIDES.guides[slug][lang].title }));
}

/** guide pages linked from the home hero strip: three representative guides */
const STRIP = ["us-rain-seasons-by-week", "2027-long-weekends-rainy-weeks", "how-to-read-wheresunny"];

export function guidesStrip(lang: Lang): { slug: string; title: string; dek: string }[] {
  return STRIP.map((slug) => {
    const g = GUIDES.guides[slug];
    return { slug, title: g[lang].title, dek: g[lang].dek };
  });
}

export function guideHref(lang: Lang, slug: string): string {
  return lang === "ko" ? `/ko/guides/${slug}` : `/guides/${slug}`;
}

export function guidesHubHref(lang: Lang): string {
  return lang === "ko" ? "/ko/guides" : "/guides";
}
