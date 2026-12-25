import type { Metadata } from "next";
import { CITY_COUNT } from "@/lib/data";
import { DocCard, DocPage, DocSection, InLink, OutLink, P, UL } from "@/components/DocPage";
import { ArrowRight } from "@/components/ArrowRight";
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
    `Why WhereSunny splits the year into 52 weeks instead of monthly averages, what the ${CITY_COUNT}-destination guide can and cannot tell you, where the photographs come from, and how to reach us.`,
  alternates: { canonical: "/about", languages: { en: "/about", ko: "/ko/about", "x-default": "/about" } },
};

export default function About() {
  const groups = photoGroups("en");
  return (
    <DocPage
      lang="en"
      title="Not the monthly average — the week the rain stops"
      lede="Weather sites tell you “October averages 21°C”. But the first week of October and the fourth week can be completely different trips. WhereSunny splits the year into 52 weeks so you can pick the exact week the rain stops — before peak season crowds arrive."
    >
      <DocSection id="why" title="Why it exists">
        <P>
          Almost every travel-weather page answers the wrong question. “What is Bali like in January?” is a monthly average,
          and a monthly average hides the thing that decides a trip: whether the seven days you booked are the wet ones.
          Monsoon coasts swing from five rainy days a week to none inside the same month, and the dry window moves by a few
          weeks from year to year.
        </P>
        <P>
          So the site is built the other way around. Every destination is drawn as 52 real calendar weeks, each one a
          10-year normal, and the screen asks the two questions a traveller actually has: <b>when should I go</b> (a city,
          its driest weeks) and <b>where should I go in the month I have</b> (the reverse board). It is free, has no
          accounts, and is an independent project — not affiliated with WMO, NOAA or NASA.
        </P>
      </DocSection>

      <DocSection id="features" title="What you can do">
        <DocCard>
          <UL>
            <li>
              <b>Search any of the {CITY_COUNT} destinations</b> and land on its clearest week in the month you have.
            </li>
            <li>
              <b>See the whole year at once</b> — a 52-week grid, the clearest two weeks, the wet season to avoid, and a
              quieter shoulder week just before the crowds.
            </li>
            <li>
              <b>Start from a month instead of a place</b> — the monthly board ranks the destinations that are clear *that
              month*, not the deserts that are dry all year.
            </li>
            <li>
              <b>Compare two cities week for week</b> — rainy days, temperature and the weather score side by side, on the same seven
              days.
            </li>
            <li>
              <b>Know the season</b> — each country’s arrival index says whether your week is peak, average or quiet.
            </li>
          </UL>
        </DocCard>
      </DocSection>

      <DocSection id="how" title="How the numbers are built">
        <P>
          Rainy-day levels come from the WMO 1991–2020 climate normals (days with ≥ 1 mm, submitted by national weather
          services and distributed by NOAA NCEI); week-to-week shape, temperature and humidity are weekly averages of NASA
          POWER daily data from 2016–2025. The two rain axes — how often it rains and how much falls — decide the four
          grades, and a 0–100 weather score ranks the weeks. The full method, the thresholds, the score formula and
          the update schedule are on the <InLink href="/data">data page</InLink>.
        </P>
      </DocSection>

      <DocSection id="limits" title="What it can and cannot promise">
        <P>
          WhereSunny is a <b>historical probability guide, not a forecast</b>. A week that reads ☀️ 아주 맑음 still carries a
          small chance of rain; the site tells you which week of the year is least likely to be rained out, not that your
          holiday will be dry. NASA’s grid is coarse (~55 × 69 km) and a normals station sits a few kilometres from the city,
          so coastal and inland microclimates are not resolved. Prices are not part of the model: the season index counts
          arrivals, so airfares can move differently.
        </P>
      </DocSection>

      <DocSection id="photos" title="Photos">
        <P>
          Every travel card and share image uses a photograph from <OutLink href="https://commons.wikimedia.org/">Wikimedia Commons</OutLink>,
          cropped to 1200×630 and resized — nothing added, nothing painted over. CC BY and CC BY-SA photos need their author
          named, so they are listed below with the licence and a link to the original file. CC0 and public-domain photos need
          no credit and are left out of the list.
        </P>
        <ul className="columns-1 gap-x-8 text-[11.5px] font-medium leading-[1.55] text-[#475569] sm:columns-2">
          {groups.map((g) => (
            <li key={`${g.artist}-${g.license}`} className="mb-1 break-inside-avoid">
              <span className="font-semibold text-ink2">{g.artist}</span>
              {" — "}
              {g.items.map((it, i) => (
                <span key={it.source}>
                  {i > 0 ? ", " : ""}
                  <OutLink href={it.source}>{it.name}</OutLink>
                </span>
              ))}
              {" · "}
              {g.licenseUrl ? <OutLink href={g.licenseUrl}>{g.license}</OutLink> : g.license}
            </li>
          ))}
        </ul>
      </DocSection>

      <DocSection id="contact" title="Contact">
        <P>
          Questions about the service, a data correction, or partnership:{" "}
          <a href="mailto:wheresunnyapp@gmail.com" className="font-semibold text-sky underline underline-offset-2">
            wheresunnyapp@gmail.com
          </a>
          . We usually reply within 2–3 days.
        </P>
        <P className="text-[12.5px] font-semibold leading-[1.7] text-[#475569]">
          Data: WMO Climate Normals 1991–2020 (via <OutLink href="https://www.ncei.noaa.gov/products/wmo-climate-normals">NOAA NCEI</OutLink>) +
          NASA POWER (public domain) + Nager.Date public holidays. Attribution follows the WMO Unified Data Policy (2021).
        </P>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] font-semibold">
          <InLink href="/data">Data &amp; sources</InLink>
          <InLink href="/privacy">Privacy policy</InLink>
          <InLink href="/ko/about">한국어로 보기
            <ArrowRight size={11} className="ml-[2px] inline-block align-[-1px]" />
          </InLink>
        </div>
      </DocSection>
    </DocPage>
  );
}
