import type { Metadata } from "next";
import { CITY_COUNT, EXCLUDED_CITIES, REGIONAL_CITIES, STATION_CITIES } from "@/lib/data";
import { DocCard, DocPage, DocSection, InLink, OutLink, P, StatRow, UL } from "@/components/DocPage";

export const metadata: Metadata = {
  title: "Data & sources — NASA POWER, WMO normals, GeoNames",
  description:
    `Where the ${CITY_COUNT} destinations' 52 weeks come from: NASA POWER daily data (2016–2025), WMO 1991–2020 climate normals, the 1.0 mm rainy-day rule, the days × millimetres grade, the trip comfort score, and the yearly update cycle.`,
  alternates: { canonical: "/data", languages: { en: "/data", ko: "/ko/data", "x-default": "/data" } },
};

export default function DataPage() {
  return (
    <DocPage
      lang="en"
      title="Data & sources"
      lede="Every number on WhereSunny comes from public climate data. This page says exactly which datasets, how a week is calculated, what the grades and the comfort score mean, and when it is refreshed."
      meta="Updated January 2026 · next scheduled rebuild January 2027"
    >
      <StatRow
        items={[
          { value: String(CITY_COUNT), label: "destinations" },
          { value: "52", label: "weeks a year" },
          { value: "2016–2025", label: "NASA POWER daily data" },
          { value: "1991–2020", label: "WMO climate normals" },
        ]}
      />

      <DocSection id="weeks" title="1. A week is a real calendar week">
        <P>
          The year is split into 52 bins: week 1 is <b>1–7 January</b>, week 2 is 8–14 January, and week 52 is{" "}
          <b>24–31 December</b>. Weeks are never renumbered into “four per month”, so a label such as “9월 2주” on a card
          and the seven days the city screen draws are the same seven days.
        </P>
        <P>
          Each weekly value is the average of about <b>70 days</b> (10 years × 7 days). The rain, temperature and humidity
          curves are then smoothed with the weeks either side (0.25 · previous + 0.50 · week + 0.25 · next, wrapping at
          New Year) so a single noisy week does not break the shape of the season.
        </P>
      </DocSection>

      <DocSection id="rainy-days" title="2. What counts as a rainy day: 1.0 mm">
        <P>
          A day is a rainy day when <b>1.0 mm or more</b> of precipitation falls — the same threshold the WMO uses for its
          “days with precipitation ≥ 1 mm” normal (DP01). Drizzle below that is not counted as a lost day of travel.
        </P>
        <P>
          How many of a month’s days are rainy comes from the city’s WMO normal, not from a raw model count: NASA POWER
          over-counts rainy days by a median 39% (Manila ×2.4, Bangkok ×1.8). The normal sets the monthly share, × 7 gives
          the week, and the NASA daily series decides <i>which</i> week of that month is the wetter one. On screen the
          number is written as a count of days in your week (“주당 비 1일”, “~1 rainy day/wk”), never as a decimal.
        </P>
      </DocSection>

      <DocSection id="grade" title="3. How much falls — and the squall rule">
        <P>
          Rainy days alone are not enough. Three wet days that each bring 3 mm are not the same trip as three wet days in a
          monsoon downpour, so the second axis is the week’s total in millimetres (PRCP, from the same station and period
          as the days). The four grades read both axes:
        </P>
        <DocCard>
          <UL>
            <li>
              <b>☀️ Ideal</b> — 1.5 rainy days or fewer <i>and</i> 25 mm or less in the week
            </li>
            <li>
              <b>🌤️ Mostly clear</b> — 2.5 days or fewer <i>and</i> 50 mm or less
            </li>
            <li>
              <b>🌧️ Rainy</b> — 4.5 days or more, <i>or</i> 2+ rainy days whose days × mm reaches 90 (a few days that
              bring a lot)
            </li>
            <li>
              <b>⛅ Mixed</b> — everything else
            </li>
          </UL>
        </DocCard>
        <P>
          A week whose daytime high is 36°C or above, or under 5°C, is capped at 🌤️ — an extreme week is never sold as
          the clearest sky. Millimetres are used to decide the grade; they are not printed on the home screen.
        </P>
      </DocSection>

      <DocSection id="comfort" title="4. The trip comfort score (0–100)">
        <P>
          Each week also carries one score, used to rank weeks and to order the monthly “where is it dry” board. It is a
          weighted blend of three things a traveller feels:
        </P>
        <DocCard>
          <UL>
            <li>
              <b>60% dryness</b> — 1 − the week’s rain probability
            </li>
            <li>
              <b>27% temperature</b> — comfort peaks at a mean of 23.5°C and falls away on a bell curve (σ 9.5°C)
            </li>
            <li>
              <b>13% humidity</b> — full marks at 55% or below, falling away above it (σ 26 points)
            </li>
          </UL>
        </DocCard>
        <P>
          The result is rounded and clamped to 1–100. A week scoring 96 is drier and more comfortable than one scoring 82
          in the same city; the score never claims a week will be rain-free, and it is not a forecast.
        </P>
      </DocSection>

      <DocSection id="sources" title="5. The sources">
        <div className="grid gap-2 sm:grid-cols-2">
          <DocCard>
            <b className="block text-[13.5px] font-extrabold tracking-[-0.02em] text-[#0F1728]">NASA POWER</b>
            <span className="mt-[4px] block text-[12.5px] font-medium leading-[1.6] text-[#475569]">
              Daily <code className="text-[11.5px]">T2M_MAX</code>, <code className="text-[11.5px]">T2M_MIN</code>,{" "}
              <code className="text-[11.5px]">PRECTOTCORR</code> and <code className="text-[11.5px]">RH2M</code> for 10
              complete years (2016–2025), at a 0.5° × 0.625° grid (~55 × 69 km). Public domain. It supplies the
              week-to-week shape, the temperatures and the humidity.
            </span>
          </DocCard>
          <DocCard>
            <b className="block text-[13.5px] font-extrabold tracking-[-0.02em] text-[#0F1728]">WMO climate normals</b>
            <span className="mt-[4px] block text-[12.5px] font-medium leading-[1.6] text-[#475569]">
              1991–2020 monthly normals — days with ≥ 1 mm (DP01) and precipitation total (PRCP) — submitted by national
              weather services to WMO and distributed by NOAA NCEI. {STATION_CITIES} destinations use their own station
              (within 150 km); {REGIONAL_CITIES} take a region × month correction from neighbouring normals stations.
            </span>
          </DocCard>
          <DocCard>
            <b className="block text-[13.5px] font-extrabold tracking-[-0.02em] text-[#0F1728]">TourismAPI season index</b>
            <span className="mt-[4px] block text-[12.5px] font-medium leading-[1.6] text-[#475569]">
              Monthly international arrival indexes for 125 countries (100 = an average month, data through late 2025).
              Used only for the peak / quiet season label; countries the API does not cover show no season claim.
            </span>
          </DocCard>
          <DocCard>
            <b className="block text-[13.5px] font-extrabold tracking-[-0.02em] text-[#0F1728]">GeoNames (CC BY 4.0)</b>
            <span className="mt-[4px] block text-[12.5px] font-medium leading-[1.6] text-[#475569]">
              Place names, country codes and city-centre coordinates, used to check the destination list and to point the
              NASA request at the right grid cell. Licensed{" "}
              <OutLink href="https://www.geonames.org/">CC BY 4.0</OutLink>.
            </span>
          </DocCard>
          <DocCard>
            <b className="block text-[13.5px] font-extrabold tracking-[-0.02em] text-[#0F1728]">Nager.Date</b>
            <span className="mt-[4px] block text-[12.5px] font-medium leading-[1.6] text-[#475569]">
              Public holidays by country, so a week can name a holiday that changes the price or the crowds.
            </span>
          </DocCard>
          <DocCard>
            <b className="block text-[13.5px] font-extrabold tracking-[-0.02em] text-[#0F1728]">Photographs</b>
            <span className="mt-[4px] block text-[12.5px] font-medium leading-[1.6] text-[#475569]">
              Wikimedia Commons, cropped to 1200×630. CC BY / CC BY-SA authors are credited by name on the{" "}
              <InLink href="/about#photos">About page</InLink>.
            </span>
          </DocCard>
        </div>
      </DocSection>

      <DocSection id="excluded" title="6. Destinations we leave out">
        <P>
          {EXCLUDED_CITIES.length} destinations are held out of the site: where the nearest normals station sits hundreds of
          kilometres away in a different climate, the region correction can paint a real wet season as clear. Checking
          the twelve monthly rainfall values against published climate tables, these cities (
          {EXCLUDED_CITIES.map((c) => c.en).join(", ")}) showed their wettest months as “mostly clear”, so they are not
          sold as sunny. Cities the correction gets right — Da Nang, Bali, Mumbai — stay.
        </P>
      </DocSection>

      <DocSection id="schedule" title="7. When it updates">
        <P>
          The dataset is rebuilt <b>once a year, in January</b>, from the last 10 complete years of NASA daily data, and
          every page is regenerated from that build. The WMO normals stay fixed until the next WMO normal period, so the
          rainy-day levels do not drift between rebuilds. The season index is refreshed with the build; tourism data
          usually runs a couple of months behind.
        </P>
      </DocSection>

      <DocSection id="limits" title="8. What it is not">
        <UL>
          <li>
            <b>Not a forecast.</b> Every figure is a long-term normal — a probability, not a promise about your dates. A
            clear week can still rain.
          </li>
          <li>
            <b>Not street-level.</b> NASA’s grid cell is about 55 × 69 km and a normals station usually sits a few
            kilometres from the city, so coastal versus inland microclimates are not resolved. Islands (Bali, Lombok, Phu
            Quoc) sometimes rely on a station across the water and carry a larger error.
          </li>
          <li>
            <b>Not about prices.</b> The season index counts arrivals, not airfares or room rates.
          </li>
        </UL>
      </DocSection>

      <DocSection id="corrections" title="9. Corrections">
        <P>
          If a figure looks wrong for a city you know, tell us with the city and the week and we will check it against the
          station normals:{" "}
          <a href="mailto:wheresunnyapp@gmail.com" className="font-semibold text-sky underline underline-offset-2">
            wheresunnyapp@gmail.com
          </a>
          . WhereSunny is an independent project, not affiliated with WMO, NOAA or NASA.
        </P>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] font-semibold">
          <InLink href="/about">About</InLink>
          <InLink href="/privacy">Privacy policy</InLink>
          <InLink href="/ko/data">한국어로 보기 →</InLink>
        </div>
      </DocSection>
    </DocPage>
  );
}
