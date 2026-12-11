import type { Metadata } from "next";
import { CITY_COUNT, EXCLUDED_CITIES, REGIONAL_CITIES, STATION_CITIES } from "@/lib/data";
import { SiteHeader } from "@/components/SiteHeader";
import credits from "@/data/og-credits.json";

type Photo = { slug: string; en: string; ko: string; artist: string; license: string; licenseUrl: string; source: string };

/** photographers grouped by author + licence, so 239 photos read as ~200 lines */
function photoGroups(lang: "en" | "ko") {
  const map = new Map<string, { artist: string; license: string; licenseUrl: string; items: { name: string; source: string }[] }>();
  for (const p of credits.photos as Photo[]) {
    if (!p.license || p.license === "CC0" || p.license === "Public domain") continue;
    const key = `${p.artist}|${p.license}`;
    const g = map.get(key) ?? { artist: p.artist || "Wikimedia Commons", license: p.license, licenseUrl: p.licenseUrl, items: [] };
    g.items.push({ name: lang === "ko" ? p.ko : p.en, source: p.source });
    map.set(key, g);
  }
  return [...map.values()].sort((a, b) => a.artist.localeCompare(b.artist));
}

export const metadata: Metadata = {
  title: "About WhereSunny",
  description:
    `How WhereSunny builds 52 weeks of rainy-day data for ${CITY_COUNT} destinations from WMO 1991–2020 climate normals and 10 years of NASA POWER daily data, where the photographs come from, and what we do not collect.`,
  alternates: { canonical: "/about", languages: { en: "/about", ko: "/ko/about" } },
};

export default function About() {
  const groups = photoGroups("en");
  return (
    <div className="page-bg min-h-screen">
      <div className="mx-auto w-full max-w-screen px-5 pb-14">
        <SiteHeader lang="en" />

        <h1 className="mt-4 text-[28px] font-[770] leading-[1.15] tracking-[-0.038em]">Not the monthly average — the week the rain stops</h1>
        <p className="mt-3 text-[13.5px] leading-[1.6] text-ink2">
          Weather sites tell you “October averages 21°C”. But the first week of October and the fourth week of October
          can be completely different trips. WhereSunny splits the year into 52 weeks so you can pick the exact week the
          rain stops — before peak season crowds arrive.
        </p>

        <h2 id="data" className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">
          Data &amp; method
        </h2>
        <ul className="mt-2 space-y-2 pl-4 text-[13px] leading-[1.6] text-ink2">
          <li>
            <b>Rainy-day levels — WMO 1991–2020 climate normals:</b> each city’s monthly “days with ≥1 mm of
            precipitation”, as submitted by national weather services to WMO and distributed by NOAA NCEI. They match
            the published national figures (Tokyo 102.5 days, Seoul 79.7). {STATION_CITIES} of the {CITY_COUNT} destinations
            take the normal from a station within 150 km; the other {REGIONAL_CITIES} (station too far, or a broken
            station row) take the region × month correction measured at neighbouring normals stations, applied to NASA.
          </li>
          <li>
            <b>How much falls — the same station's WMO precipitation normal (PRCP):</b> the month's total precipitation
            is divided by the month's days and summed over the week, then smoothed with the same 3-week kernel as the
            rainy-day axis. Both axes come from the same station and period, so they cannot describe two different
            climates; the {REGIONAL_CITIES} far-station cities take the same region × month correction on both axes (Mumbai keeps a
            monsoon, not a desert station's 250 mm a year).
          </li>
          <li>
            <b>Week-to-week shape, temperature and humidity — NASA POWER:</b> <code className="text-[12px]">T2M_MAX</code>,{" "}
            <code className="text-[12px]">T2M_MIN</code>, <code className="text-[12px]">PRECTOTCORR</code>,{" "}
            <code className="text-[12px]">RH2M</code> daily values for 10 complete years (2016–2025), {CITY_COUNT} destinations.
            NASA over-counts rainy days by a median 39% (Manila ×2.4, Bangkok ×1.8), so only the monthly rainy-day
            count is set by the normals; the wet days that remain are the city’s own wettest days, which keeps the
            weekly rise and fall and the day-of-week pattern intact. NASA decides which week is clearer; the normals
            decide how many rainy days a month really has.
          </li>
          <li>
            <b>Cities we leave out — {EXCLUDED_CITIES.length}:</b> where the nearest normals station sits hundreds of
            kilometres away in a different climate (Cusco’s is in the Chilean desert; Galápagos takes an Andean
            station), the region correction still paints a real wet season as clear. Checking the twelve monthly
            rainfall values against the published climate tables, {EXCLUDED_CITIES.length} cities
            ({EXCLUDED_CITIES.map((c) => c.en).join(", ")}) show their wettest months as “mostly clear”, so they are
            held out of the list instead of being sold as sunny. Cities the correction gets right — Da Nang, Bali,
            Mumbai — stay.
          </li>
          <li>
            <b>Weeks:</b> week 1 = Jan 1–7, week 52 = Dec 24–31. Every weekly value is the average of ~70 days (10
            years × 7 days).
          </li>
          <li>
            <b>Rainy days:</b> the month’s share of days with at least 1 mm of rain, set to the WMO normal, multiplied
            by 7 — “how many of your seven days are likely rained out”. On screen we say it plainly (“~1 of 7 days”),
            never decimals.
          </li>
          <li>
            <b>The four grades read two axes — how often it rains and how much falls:</b> ☀️ Ideal is 1.5 rainy days or
            fewer <i>and</i> 25 mm or less in the week; 🌤️ Mostly clear is 2.5 days or fewer and 50 mm or less. 🌧️ Rainy is
            rain almost daily (4.5+ days) <i>or</i> a few days that bring a lot (2+ days and days × mm ≥ 90); anything
            else is ⛅ Mixed. A week whose high is 36°C+ or under 5°C is capped at 🌤️, so an extreme week is never sold
            as the clearest sky.
          </li>

          <li>
            <b>3-week smoothing:</b> each week’s rain, temperature and humidity are blended with the weeks either side
            (0.25 · previous + 0.50 · week + 0.25 · next, wrapping at New Year). Over 2016–2025 it tracked the following
            years better than the unsmoothed 10-year mean in 225 of the 246 cities tested.
          </li>
          <li>
            <b>The clearest 2 weeks:</b> the two-week window whose weaker week has the highest grade — when two
            windows tie, the drier and more comfortable pair wins — so the answer on top never contradicts the colours
            in the grid.
          </li>
          <li>
            <b>Peak and off season:</b> each country’s 12 monthly arrival indexes (TourismAPI, 100 = an average month).
            110 and up is peak season, 90 and below is quiet. It counts international arrivals, not airfares, so prices
            can move differently; countries the index does not cover show no season.
          </li>
          <li>
            <b>“Where everyone goes”:</b> the home shortlist shows up to 10 numbered rows per tab from a pool of 240
            representative leisure destinations chosen ahead
            of time, not a ranking of every city. Order is how widely known the place is, plus or minus 0.15 for that
            month’s arrival index — so Paris in its quiet month can sit below a similar city at its peak, but an
            unknown name never climbs above a famous one. Countries without arrivals data show “popular pick” and no
            season claim.
          </li>
          <li>
            <b>Shoulder season:</b> the first and last three weeks of the year’s dry window (weeks with ≤2 rainy days)
            — still clear, but before the crowds and prices of peak season. We use it to suggest a quieter alternative
            week.
          </li>
          <li>
            <b>Limits:</b> NASA POWER is a 0.5° × 0.625° grid (~55 × 69 km), so neighbouring resorts can share a cell,
            and a normals station usually sits a few kilometres from the city. Coastal versus inland microclimates are
            not resolved. Islands (Bali, Lombok, Phu Quoc) sometimes rely on a station across the water, so their error
            runs larger than mainland cities in the same climate.
          </li>
        </ul>

        <h2 id="photos" className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">
          Photos
        </h2>
        <p className="mt-2 text-[13px] leading-[1.6] text-ink2">
          Every travel card and share image uses a photograph from{" "}
          <a
            href="https://commons.wikimedia.org/"
            className="text-sky underline underline-offset-2"
            rel="noopener"
          >
            Wikimedia Commons
          </a>
          , cropped to 1200×630 and resized — nothing added, nothing painted over. CC BY and CC BY-SA photos need their
          author named, so they are listed below with the licence and a link to the original file. CC0 and public-domain
          photos need no credit and are left out of the list.
        </p>
        <ul className="mt-3 columns-1 gap-x-8 text-[11.5px] leading-[1.55] text-[#475569] sm:columns-2">
          {groups.map((g) => (
            <li key={`${g.artist}-${g.license}`} className="mb-1 break-inside-avoid">
              <span className="font-semibold text-ink2">{g.artist}</span>
              {" — "}
              {g.items.map((it, i) => (
                <span key={it.source}>
                  {i > 0 ? ", " : ""}
                  <a href={it.source} className="text-sky underline underline-offset-2" rel="noopener">
                    {it.name}
                  </a>
                </span>
              ))}
              {" · "}
              {g.licenseUrl ? (
                <a href={g.licenseUrl} className="text-sky underline underline-offset-2" rel="noopener">
                  {g.license}
                </a>
              ) : (
                g.license
              )}
            </li>
          ))}
        </ul>

        <h2 id="privacy" className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">
          Privacy
        </h2>
        <p className="mt-2 text-[13px] leading-[1.6] text-ink2">
          No accounts, no sign-up, no cookies, no analytics profiles. The only things stored are °C/°F and your departure
          city, kept in your own browser’s local storage. Ads, where shown, are clearly labelled.
        </p>

        <h2 id="contact" className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">
          Contact
        </h2>
        <p className="mt-2 text-[13px] leading-[1.65] text-ink2">
          Questions about the service, a data correction, or partnership:{" "}
          <a href="mailto:todayoung2022@gmail.com" className="font-semibold text-sky underline underline-offset-2">
            todayoung2022@gmail.com
          </a>
          . We usually reply within 2–3 days.
        </p>

        <p className="mt-8 text-[12.5px] font-semibold leading-[1.7] text-[#475569]">
          Data: WMO Climate Normals 1991–2020 (submitted by national weather services, distributed by{" "}
          <a
            href="https://www.ncei.noaa.gov/products/wmo-climate-normals"
            className="text-sky underline underline-offset-2"
            rel="noopener"
          >
            NOAA NCEI
          </a>
          ) + NASA POWER (public domain) + Nager.Date public holidays. Attribution follows the WMO Unified Data
          Policy (2021). WhereSunny is an independent project — not affiliated with WMO, NOAA or NASA.
        </p>

        <div className="mt-4 flex gap-4 text-[12.5px] font-semibold">
          <a href="/privacy" className="text-sky">
            Privacy Policy
          </a>
          <a href="/ko/about" className="text-sky">
            한국어로 보기 →
          </a>
        </div>
      </div>
    </div>
  );
}
