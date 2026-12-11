import { NextResponse } from "next/server";
import GEO from "@/data/geo-cities.json";

/**
 * Where the reader is coming from — read from Vercel's IP headers, never stored.
 *
 * Vercel adds `x-vercel-ip-country` (ISO-2) and `x-vercel-ip-city` (the city name,
 * URL-encoded) to every request. This route turns them into the one thing the app
 * needs on first load: which of the 246 departure cities to preselect and whether
 * the reader expects °F. Nothing is written to a log or a database, and the answer
 * is never cached, because it belongs to the reader in front of us.
 *
 *   KR + "Busan"        → { slug: "busan",  unit: "c", korean: true }
 *   US + "Los Angeles"  → { slug: "los-angeles", unit: "f" }
 *   FR + "Lyon"         → { slug: "lyon",   unit: "c" }
 *   XX + unknown city   → { slug: null,     unit: "c" }   (client keeps its default)
 */

export const runtime = "nodejs";

/** name → slug, built by scripts/build_weekly_data.py (same normalisation below) */
const NAME_TO_SLUG = GEO as Record<string, string>;

/** countries whose readers think in Fahrenheit (the US and its territories, plus a few) */
const FAHRENHEIT = new Set(["US", "GU", "PR", "VI", "AS", "MP", "BS", "BZ", "PW", "FM", "MH", "LR", "MM"]);

/** a country without a matching city still gets a sensible departure hub */
const COUNTRY_CITY: Record<string, string> = {
  KR: "seoul",
  JP: "tokyo",
  US: "new-york",
  GB: "london",
  IE: "dublin",
  FR: "paris",
  DE: "berlin",
  NL: "amsterdam",
  BE: "brussels",
  ES: "madrid",
  PT: "porto",
  IT: "rome",
  GR: "athens",
  CH: "zurich",
  AT: "vienna",
  CZ: "prague",
  HU: "budapest",
  PL: "warsaw",
  SE: "stockholm",
  NO: "oslo",
  DK: "copenhagen",
  FI: "helsinki",
  TR: "istanbul",
  AE: "dubai",
  QA: "doha",
  IL: "tel-aviv",
  EG: "cairo",
  ZA: "cape-town",
  IN: "delhi",
  TH: "bangkok",
  VN: "ho-chi-minh-city",
  PH: "manila",
  ID: "jakarta",
  MY: "kuala-lumpur",
  SG: "singapore",
  CN: "beijing",
  TW: "taipei",
  HK: "hong-kong",
  AU: "sydney",
  NZ: "auckland",
  CA: "toronto",
  BR: "rio-de-janeiro",
  MX: "mexico-city",
  AR: "buenos-aires",
  RU: "moscow",
};

/** lower-case, accents folded, every non-letter/number a space — the build uses the same rule */
function norm(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

const SUFFIXES = [" metropolitan city", " special city", " city", " si", " gun", " gu", " do", " province", " prefecture"];

function matchCity(raw: string): string | null {
  if (!raw) return null;
  let key = norm(raw);
  if (!key) return null;
  if (NAME_TO_SLUG[key]) return NAME_TO_SLUG[key];
  for (const suffix of SUFFIXES) {
    if (key.endsWith(suffix)) {
      key = key.slice(0, -suffix.length).trim();
      if (NAME_TO_SLUG[key]) return NAME_TO_SLUG[key];
    }
  }
  // "Seogwipo-si" → "seogwipo", "Jeju City Hall-ish" → "jeju": the first word is
  // usually the city itself
  const head = key.split(" ")[0];
  if (head && NAME_TO_SLUG[head]) return NAME_TO_SLUG[head];
  return null;
}

export async function GET(request: Request) {
  const headers = new Headers(request.headers);
  const country = (headers.get("x-vercel-ip-country") || "").toUpperCase().slice(0, 2);

  let rawCity = headers.get("x-vercel-ip-city") || "";
  try {
    rawCity = decodeURIComponent(rawCity);
  } catch {
    /* a malformed header is just an unknown city */
  }

  const slug = matchCity(rawCity) ?? COUNTRY_CITY[country] ?? null;

  return NextResponse.json(
    {
      country: country || null,
      city: rawCity || null,
      slug,
      unit: FAHRENHEIT.has(country) ? "f" : "c",
      korean: country === "KR",
    },
    { headers: { "cache-control": "private, no-store, max-age=0", vary: "x-vercel-ip-country, x-vercel-ip-city" } }
  );
}
